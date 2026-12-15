'use strict';
/**
 * Spot the Opportunity: live game server (everyone in one room, everyone answers individually).
 * The server owns the answers, the grading, the speed bonus, the timers and who sees what.
 * Browsers only send "I pick option X". Correct answers never leave the server until a reveal scene.
 */
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');
const C = require('./content');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'games.json');
const MAX_PLAYERS = Number(process.env.MAX_PLAYERS || 200), MAX_GAMES = 200, GAME_TTL_MS = 24 * 3600 * 1000;
const TIME_SCALE = Number(process.env.TIME_SCALE || 1);   // tests only: shrinks round timers

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const token = () => crypto.randomBytes(24).toString('hex');
const rid = () => crypto.randomBytes(6).toString('hex');
const safeEq = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const clean = (v, max) => String(v == null ? '' : v).normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROUNDS = ['r1', 'r2', 'r2b', 'r3'];

const games = new Map();
const runtime = new Map();
const rt = (c) => { if (!runtime.has(c)) runtime.set(c, { conns: new Set(), timeout: null, bcast: null }); return runtime.get(c); };

function newGame() {
  let code; do { code = Array.from({ length: 6 }, () => CODE_ALPHA[crypto.randomInt(CODE_ALPHA.length)]).join(''); } while (games.has(code));
  const hostToken = token();
  const g = { code, hostHash: sha(hostToken), createdAt: Date.now(), updatedAt: Date.now(), scene: 0, players: {}, timer: { duration: 0, running: false, endsAt: 0, left: 0 }, roundStart: {} };
  games.set(code, g);
  return { g, hostToken };
}
const newPlayer = (name, tk) => ({ id: rid(), name, key: name.toLowerCase(), tokenHash: sha(tk), joinedAt: Date.now(), ans: { r1: [], r2: [], r2b: [], r3: [] }, lastAt: {} });

// ---------- questions, per-player shuffle, grading ----------
function seeded(seed) {
  let h = parseInt(sha(seed).slice(0, 8), 16) || 1;
  return () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
}
function shuffled(arr, seed) { const r = seeded(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const qOf = (round, i) => C.QUESTIONS[round][i];
const isOrder = (q) => q.type === 'order';
function optionsFor(g, p, q) {
  let o = shuffled(q.options, g.code + ':' + p.id + ':' + q.id);
  if (isOrder(q) && o.map((x) => x.id).join() === q.correctOrder.join()) o = o.slice(1).concat(o[0]);   // never start in the right order
  return o;
}
function grade(q, choice) {
  if (isOrder(q)) return Array.isArray(choice) && choice.length === q.correctOrder.length && choice.every((v, i) => v === q.correctOrder[i]);
  return choice === 'a';
}
function validChoice(q, choice) {
  const ids = q.options.map((o) => o.id);
  if (isOrder(q)) return Array.isArray(choice) && choice.length === ids.length && new Set(choice).size === ids.length && choice.every((c) => ids.includes(c));
  return typeof choice === 'string' && ids.includes(choice);
}
const points = (ok, ms, q) => (ok ? C.BASE + Math.round(C.BONUS * Math.max(0, 1 - ms / ((q.window || 20) * 1000))) : 0);
function correctText(q) { return isOrder(q) ? q.correctOrder.map((id, i) => (i + 1) + '. ' + q.options.find((o) => o.id === id).text) : q.options[0].text; }
const choiceText = (q, c) => (isOrder(q) ? (Array.isArray(c) ? c.map((id, i) => (i + 1) + '. ' + (q.options.find((o) => o.id === id) || {}).text) : []) : (q.options.find((o) => o.id === c) || {}).text);

// ---------- timers ----------
const remaining = (g) => (g.timer.running ? Math.max(0, g.timer.endsAt - Date.now()) : g.timer.left);
function armTimer(g) {
  const r = rt(g.code); clearTimeout(r.timeout); r.timeout = null;
  if (!g.timer.running) return;
  const wait = g.timer.endsAt - Date.now();
  if (wait <= 0) { g.timer.running = false; g.timer.left = 0; return; }
  r.timeout = setTimeout(() => { if (g.timer.running && Date.now() < g.timer.endsAt) return armTimer(g); g.timer.running = false; g.timer.left = 0; touch(g); broadcast(g); }, wait + 5);
}
function setScene(g, n) {
  g.scene = Math.max(0, Math.min(C.SCENES - 1, n));
  const d = Math.round((C.DUR[g.scene] || 0) * 1000 / TIME_SCALE);
  g.timer = { duration: d, running: false, endsAt: 0, left: d };
  armTimer(g); touch(g);
}
const roundOpen = (g) => C.TASK[g.scene] && g.timer.running && Date.now() < g.timer.endsAt;

// ---------- persistence ----------
let saveT = null;
const touch = (g) => { g.updatedAt = Date.now(); if (!saveT) saveT = setTimeout(() => { saveT = null; saveNow(); }, 300); };
function saveNow() { try { fs.mkdirSync(DATA_DIR, { recursive: true }); const tmp = STATE_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ games: [...games.values()] })); fs.renameSync(tmp, STATE_FILE); } catch (e) { console.error('save failed', e.message); } }
function loadState() {
  try { for (const g of JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')).games || []) { const okShape = g && g.players && !g.teams && Object.values(g.players).every((p) => p && p.ans && p.ans.r1); if (okShape && Date.now() - g.updatedAt < GAME_TTL_MS) { g.roundStart = g.roundStart || {}; games.set(g.code, g); } } for (const g of games.values()) armTimer(g); console.log('restored', games.size, 'game(s)'); }
  catch (e) { if (e.code !== 'ENOENT') console.error('load failed', e.message); }
}

// ---------- scoring and standings ----------
function totals(p) {
  let pts = 0, correct = 0, ms = 0, n = 0;
  for (const r of ROUNDS) for (const a of p.ans[r]) { pts += a.pts; if (a.ok) correct++; ms += a.ms; n++; }
  return { points: pts, correct, ms, answered: n };
}
function standings(g) {
  const list = Object.values(g.players).map((p) => Object.assign({ id: p.id, name: p.name }, totals(p)));
  list.sort((a, b) => b.points - a.points || a.ms - b.ms || a.name.localeCompare(b.name));
  list.forEach((x, i) => { x.rank = i + 1; x.avgMs = x.answered ? Math.round(x.ms / x.answered) : null; });
  return list;
}
const online = (g, pid) => { for (const w of rt(g.code).conns) if (w.meta.playerId === pid) return true; return false; };
function roundStats(g, round) {
  const qs = C.QUESTIONS[round];
  return qs.map((q, i) => { let n = 0, ok = 0; for (const p of Object.values(g.players)) { const a = p.ans[round][i]; if (a) { n++; if (a.ok) ok++; } } return { n, ok, pct: n ? Math.round(100 * ok / n) : null }; });
}
function revealItems(g, round) {
  const st = roundStats(g, round);
  return C.QUESTIONS[round].map((q, i) => ({ id: q.id, text: q.text, short: q.short, correct: correctText(q), why: q.why, order: isOrder(q), pct: st[i].pct, n: st[i].n, plan: q.plan ? q.options[0].text.split('\n') : undefined, detail: q.detail, context: q.detail ? q.context : undefined }));
}

// ---------- views ----------
function viewFor(g, ws) {
  const m = ws.meta, role = m.role, host = role === 'host';
  const me = m.playerId ? g.players[m.playerId] : null;
  const round = C.TASK[g.scene] || null;
  const v = { t: 'state', code: g.code, serverNow: Date.now(), role, scene: g.scene, timer: { duration: g.timer.duration, running: g.timer.running, endsAt: g.timer.endsAt, left: g.timer.left }, joined: Object.keys(g.players).length };
  // progress for the current task round (counts only, no names or answers)
  if (round) {
    const total = C.QUESTIONS[round].length, ps = Object.values(g.players);
    v.progress = { round, total, finished: ps.filter((p) => p.ans[round].length >= total).length, started: ps.filter((p) => p.ans[round].length > 0).length, online: ps.filter((p) => online(g, p.id)).length };
  }
  // revealed rounds (answers + how the room did). Never before the reveal scene.
  v.revealed = {};
  for (const r of ROUNDS) if (g.scene >= C.REVEAL[r]) v.revealed[r] = revealItems(g, r);
  if (g.scene >= C.FINAL_SCENE) { v.final = standings(g).slice(0, 10).map((x) => ({ rank: x.rank, name: x.name, points: x.points, correct: x.correct, avgMs: x.avgMs })); v.finalCount = Object.keys(g.players).length; }
  if (me) {
    v.me = { id: me.id, name: me.name };
    if (round) {
      const total = C.QUESTIONS[round].length, idx = me.ans[round].length;
      v.rinfo = { round, total, answered: idx, open: !!roundOpen(g) };
      if (roundOpen(g) && idx < total) {
        const q = qOf(round, idx);
        v.cur = { round, index: idx, total, q: { id: q.id, type: q.type || 'mc', text: q.text, context: q.scenario ? C.SCENARIO : (q.context || []), scenario: !!q.scenario, plan: !!q.plan, options: optionsFor(g, me, q) } };
      }
    }
    v.results = {};
    for (const r of ROUNDS) if (g.scene >= C.REVEAL[r]) v.results[r] = C.QUESTIONS[r].map((q, i) => { const a = me.ans[r][i]; return a ? { ok: a.ok, mine: choiceText(q, a.choice) } : { ok: false, mine: null }; });
    if (g.scene >= C.FINAL_SCENE) { const s = standings(g).find((x) => x.id === me.id); v.result = s ? { rank: s.rank, of: Object.keys(g.players).length, points: s.points, correct: s.correct, avgMs: s.avgMs, answered: s.answered } : null; }
  }
  if (host) {
    v.hostContent = Object.assign({ name: C.NAMES[g.scene], notes: '', key: '', cheat: '' }, C.HOST[g.scene]);
    v.names = C.NAMES;
    v.roster = Object.values(g.players).map((p) => { const t = totals(p); return { id: p.id, name: p.name, online: online(g, p.id), r1: p.ans.r1.length, r2: p.ans.r2.length, r2b: p.ans.r2b.length, r3: p.ans.r3.length, points: t.points, correct: t.correct }; });
    v.standings = standings(g).slice(0, 15);
    v.totals = { r1: C.QUESTIONS.r1.length, r2: C.QUESTIONS.r2.length, r2b: C.QUESTIONS.r2b.length, r3: C.QUESTIONS.r3.length };
  }
  return v;
}
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
function broadcast(g) { const r = rt(g.code); if (r.bcast) { clearTimeout(r.bcast); r.bcast = null; } for (const w of r.conns) send(w, viewFor(g, w)); }
function queue(g, ms = 150) { const r = rt(g.code); if (r.bcast) return; r.bcast = setTimeout(() => { r.bcast = null; broadcast(g); }, ms); }

// ---------- HTTP ----------
const app = express();
app.disable('x-powered-by'); app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; script-src 'self'; frame-ancestors 'none'");
  next();
});
app.use(express.json({ limit: '2kb' }));
const hits = new Map();
const limit = (max, ms) => (req, res, next) => { const k = req.ip + req.path, n = Date.now(), a = (hits.get(k) || []).filter((t) => n - t < ms); if (a.length >= max) return res.status(429).json({ error: 'Too many requests. Try again in a minute.' }); a.push(n); hits.set(k, a); next(); };
app.get('/api/health', (req, res) => res.json({ ok: true, games: games.size }));
app.get('/api/games/:code', (req, res) => { const g = games.get(String(req.params.code).toUpperCase()); if (!g) return res.status(404).json({ error: 'Game not found' }); res.json({ exists: true, players: Object.keys(g.players).length }); });
app.post('/api/games', limit(10, 60000), (req, res) => {
  if (games.size >= MAX_GAMES) return res.status(503).json({ error: 'Server is full. Try again later.' });
  const { g, hostToken } = newGame(); touch(g); res.json({ code: g.code, hostToken });
});
const pub = path.join(__dirname, 'public');
app.use(express.static(pub, { extensions: ['html'], maxAge: '5m' }));
app.get('/g/:code', (req, res) => res.sendFile(path.join(pub, 'index.html')));

// ---------- WebSocket ----------
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });
const hostOk = (g, t) => typeof t === 'string' && t.length > 0 && t.length < 200 && safeEq(sha(t), g.hostHash);
function detach(ws) { const code = ws.meta && ws.meta.code; if (!code) return; const r = runtime.get(code); if (r) r.conns.delete(ws); ws.meta.code = null; const g = games.get(code); if (g) queue(g, 250); }
wss.on('connection', (ws) => {
  ws.meta = { code: null, role: 'player', playerId: null, n: 0, w: Date.now() }; ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('message', (raw) => {
    const now = Date.now(); if (now - ws.meta.w > 1000) { ws.meta.w = now; ws.meta.n = 0; } if (++ws.meta.n > 40) return;
    let m; try { m = JSON.parse(raw.toString()); } catch { return; } if (!m || typeof m !== 'object') return;
    try { handle(ws, m); } catch (e) { console.error('handler error', e); send(ws, { t: 'error', error: 'Server error' }); }
  });
  ws.on('close', () => detach(ws)); ws.on('error', () => detach(ws));
});

function handle(ws, m) {
  if (m.t === 'ping') return send(ws, { t: 'pong', id: m.id, serverNow: Date.now() });
  if (m.t === 'hello') {
    const g = games.get(String(m.code || '').toUpperCase()); if (!g) return send(ws, { t: 'nogame' });
    if (ws.meta.code) detach(ws);
    ws.meta.code = g.code; const isHost = (m.role === 'host' || m.role === 'display') && hostOk(g, m.hostToken);
    ws.meta.role = isHost ? m.role : 'player'; ws.meta.playerId = null;
    if (!isHost && typeof m.playerToken === 'string' && m.playerToken.length < 200) { const h = sha(m.playerToken); const p = Object.values(g.players).find((x) => safeEq(x.tokenHash, h)); if (p) ws.meta.playerId = p.id; }
    rt(g.code).conns.add(ws); send(ws, viewFor(g, ws)); queue(g, 80); return;
  }
  const g = ws.meta.code && games.get(ws.meta.code); if (!g) return send(ws, { t: 'error', error: 'Not in a game' });
  const me = ws.meta.playerId && g.players[ws.meta.playerId];
  if (m.t === 'join') {
    if (me) return send(ws, viewFor(g, ws)); if (ws.meta.role !== 'player') return;
    if (Object.keys(g.players).length >= MAX_PLAYERS) return send(ws, { t: 'error', code: 'full', error: 'This game is full.' });
    const name = clean(m.name, 24); if (!name) return send(ws, { t: 'error', code: 'name', error: 'Enter your name.' });
    if (Object.values(g.players).some((p) => p.key === name.toLowerCase())) return send(ws, { t: 'error', code: 'taken', error: `"${name}" is already taken. Add your last initial.` });
    const tk = token(), p = newPlayer(name, tk); g.players[p.id] = p; ws.meta.playerId = p.id; touch(g);
    send(ws, { t: 'joined', playerToken: tk }); send(ws, viewFor(g, ws)); queue(g, 60); return;
  }
  if (m.t === 'answer') {
    if (!me) return send(ws, { t: 'rejected', reason: 'not_joined' });
    const round = C.TASK[g.scene];
    if (!round || round !== m.round) return send(ws, { t: 'rejected', reason: 'wrong_round' });
    if (!roundOpen(g)) return send(ws, { t: 'rejected', reason: 'closed' });
    const idx = me.ans[round].length, q = qOf(round, idx);
    if (!q) return send(ws, { t: 'rejected', reason: 'done' });
    if (m.qid !== q.id) return send(ws, { t: 'rejected', reason: 'wrong_question' });
    if (!validChoice(q, m.choice)) return send(ws, { t: 'rejected', reason: 'invalid' });
    const at = Date.now(), base = Math.max(g.roundStart[round] || 0, me.lastAt[round] || 0, me.joinedAt), ms = Math.max(0, at - base);
    const ok = grade(q, m.choice);
    me.ans[round].push({ qid: q.id, choice: m.choice, ok, ms, pts: points(ok, ms, q), at }); me.lastAt[round] = at;
    touch(g); send(ws, { t: 'recorded', round, index: idx, done: me.ans[round].length >= C.QUESTIONS[round].length }); send(ws, viewFor(g, ws)); queue(g, 300); return;
  }
  if (m.t === 'host') {
    if (ws.meta.role !== 'host' || !hostOk(g, m.hostToken)) return send(ws, { t: 'error', code: 'forbidden', error: 'Only the host can do that.' });
    return hostAction(g, ws, m);
  }
}

function hostAction(g, ws, m) {
  switch (m.action) {
    case 'scene': setScene(g, Number(m.n)); return broadcast(g);
    case 'timer': {
      const tm = g.timer, round = C.TASK[g.scene];
      if (m.op === 'start' && tm.duration && !tm.running && tm.left > 0 && round) { tm.endsAt = Date.now() + tm.left; tm.running = true; if (!g.roundStart[round]) g.roundStart[round] = Date.now(); armTimer(g); }
      else if (m.op === 'pause' && tm.running) { tm.left = remaining(g); tm.running = false; armTimer(g); }
      else if (m.op === 'reset') { tm.running = false; tm.endsAt = 0; tm.left = tm.duration; armTimer(g); }
      else if (m.op === 'plus' && tm.duration) { if (tm.running) { tm.endsAt += 30000; armTimer(g); } else tm.left += 30000; }
      else if (m.op === 'close') { tm.running = false; tm.left = 0; armTimer(g); }
      touch(g); return broadcast(g);
    }
    case 'kick': {
      const p = g.players[String(m.playerId)]; if (!p) return; delete g.players[p.id];
      for (const w of rt(g.code).conns) if (w.meta.playerId === p.id) { w.meta.playerId = null; send(w, { t: 'kicked' }); }
      touch(g); return broadcast(g);
    }
    case 'reset': {   // new game, same trainers
      g.scene = 0; g.timer = { duration: 0, running: false, endsAt: 0, left: 0 }; g.roundStart = {}; armTimer(g);
      for (const p of Object.values(g.players)) { p.ans = { r1: [], r2: [], r2b: [], r3: [] }; p.lastAt = {}; }
      touch(g); return broadcast(g);
    }
  }
}

setInterval(() => { for (const w of wss.clients) { if (!w.isAlive) { w.terminate(); continue; } w.isAlive = false; w.ping(); } }, 25000).unref();
setInterval(() => { const n = Date.now(); for (const [c, g] of games) if (n - g.updatedAt > GAME_TTL_MS) { const r = runtime.get(c); if (r) { clearTimeout(r.timeout); for (const w of r.conns) w.close(); } runtime.delete(c); games.delete(c); } for (const [k, a] of hits) if (!a.some((t) => n - t < 60000)) hits.delete(k); }, 600000).unref();
const shutdown = () => { if (saveT) clearTimeout(saveT); saveNow(); process.exit(0); };
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);
if (require.main === module) { loadState(); server.listen(PORT, () => console.log('Spot the Opportunity live server on :' + PORT)); }
module.exports = { server };
