'use strict';
/**
 * Spot the Opportunity: live multiplayer server.
 * The server owns everything that matters: the scene, the round timers (server deadlines),
 * who may type (team captains, only while a round is open), scoring, and who sees what.
 * Browsers only send intentions.
 */
const http = require('http');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STATE_FILE = path.join(DATA_DIR, 'games.json');
const MAX_PLAYERS = 120, MAX_GAMES = 200, GAME_TTL_MS = 24 * 3600 * 1000;
const TIME_SCALE = Number(process.env.TIME_SCALE || 1);   // tests only: shrink round timers

// ---- game constants (match the slide deck) ----
const SCENES = 15;
const TASK = { 3: 'r1', 6: 'r2', 7: 'r2b', 11: 'r3' };            // scene -> answer kind
const DUR = { 3: 150, 6: 180, 7: 60, 11: 120 };                     // seconds
const REVEAL = { r1: 4, r2b: 8, r2: 9, r3: 12 };                    // first scene where a kind's results are shown
const NOT_COMMIT = [1, 3, 5, 6];                                    // promise-check statements that are NOT commitments
const OPP_COUNT = 7;

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
const token = () => crypto.randomBytes(24).toString('hex');
const rid = () => crypto.randomBytes(6).toString('hex');
const safeEq = (a, b) => { const x = Buffer.from(a, 'hex'), y = Buffer.from(b, 'hex'); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const clean = (v, max) => String(v == null ? '' : v).normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const CODE_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const games = new Map();
const runtime = new Map();   // code -> { conns:Set, timeout, bcast }
const rt = (c) => { if (!runtime.has(c)) runtime.set(c, { conns: new Set(), timeout: null, bcast: null }); return runtime.get(c); };

function newGame() {
  let code; do { code = Array.from({ length: 6 }, () => CODE_ALPHA[crypto.randomInt(CODE_ALPHA.length)]).join(''); } while (games.has(code));
  const T = (f) => [0, 1, 2].map(f);
  const hostToken = token();
  const g = {
    code, hostHash: sha(hostToken), createdAt: Date.now(), updatedAt: Date.now(), scene: 0, teamCount: 3,
    teams: T((i) => ({ name: 'Team ' + (i + 1) })), players: {}, captains: [null, null, null],
    timer: { duration: 0, running: false, endsAt: 0, left: 0 },
    answers: {
      r1: T(() => ({ items: [] })),
      r2: T(() => ({ rows: Array.from({ length: 5 }, () => ({ p: '', proc: '', owner: '', date: '' })), touch: '' })),
      r2b: T(() => ({ picks: [] })),
      r3: T(() => ({ align: '', ask: '', assure: '', next: '' }))
    },
    awards: {
      r1: T(() => []),
      r2: T(() => ({ rows: [false, false, false, false, false], touch: false })),
      r3: T(() => ({ align: false, ask: false, assure: false, touch: false }))
    },
    adj: T(() => [0, 0, 0])
  };
  games.set(code, g);
  return { g, hostToken };
}

// ---- scoring ----
function caught(g, t) { return g.answers.r2b[t].picks.filter((i) => NOT_COMMIT.includes(i)).length; }
function scoreOf(g, t) {
  const r1 = 2 * g.awards.r1[t].length;
  const a2 = g.awards.r2[t], r2 = 3 * a2.rows.filter(Boolean).length + 2 * caught(g, t) + (a2.touch ? 3 : 0);
  const a3 = g.awards.r3[t], r3 = (a3.align ? 1 : 0) + (a3.ask ? 1 : 0) + (a3.assure ? 1 : 0) + (a3.touch ? 3 : 0);
  return [r1, r2, r3].map((v, k) => Math.max(0, v + g.adj[t][k]));
}

// ---- persistence ----
let saveT = null;
const touch = (g) => { g.updatedAt = Date.now(); if (!saveT) saveT = setTimeout(() => { saveT = null; saveNow(); }, 300); };
function saveNow() {
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); const tmp = STATE_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ games: [...games.values()] })); fs.renameSync(tmp, STATE_FILE); } catch (e) { console.error('save failed', e.message); }
}
function loadState() {
  try {
    for (const g of JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')).games || []) if (Date.now() - g.updatedAt < GAME_TTL_MS) games.set(g.code, g);
    for (const g of games.values()) armTimer(g);
    console.log('restored', games.size, 'game(s)');
  } catch (e) { if (e.code !== 'ENOENT') console.error('load failed', e.message); }
}

// ---- timer ----
const remaining = (g) => (g.timer.running ? Math.max(0, g.timer.endsAt - Date.now()) : g.timer.left);
function armTimer(g) {
  const r = rt(g.code); clearTimeout(r.timeout); r.timeout = null;
  if (!g.timer.running) return;
  const wait = g.timer.endsAt - Date.now();
  if (wait <= 0) { g.timer.running = false; g.timer.left = 0; return; }
  r.timeout = setTimeout(() => { if (g.timer.running && Date.now() < g.timer.endsAt) return armTimer(g); g.timer.running = false; g.timer.left = 0; touch(g); broadcast(g); }, wait + 5);
}
function setScene(g, n) {
  g.scene = Math.max(0, Math.min(SCENES - 1, n));
  const d = Math.round((DUR[g.scene] || 0) * 1000 / TIME_SCALE);
  g.timer = { duration: d, running: false, endsAt: 0, left: d };
  armTimer(g); touch(g);
}
const taskOpen = (g) => TASK[g.scene] && g.timer.running && Date.now() < g.timer.endsAt;

// ---- views: what each connection may see ----
const online = (g, pid) => { for (const w of rt(g.code).conns) if (w.meta.playerId === pid) return true; return false; };
function teamMembers(g, t) { return Object.values(g.players).filter((p) => p.teamId === t); }
function mineFor(g, t) {
  const rev = (k) => g.scene >= REVEAL[k];
  const out = { answers: { r1: g.answers.r1[t], r2: g.answers.r2[t], r2b: g.answers.r2b[t], r3: g.answers.r3[t] }, awards: {} };
  if (rev('r1')) out.awards.r1 = g.awards.r1[t];
  if (rev('r2b')) out.caught = caught(g, t);
  if (rev('r2')) out.awards.r2 = g.awards.r2[t];
  if (rev('r3')) out.awards.r3 = g.awards.r3[t];
  return out;
}
function viewFor(g, ws) {
  const m = ws.meta, host = m.role === 'host';
  const me = m.playerId ? g.players[m.playerId] : null;
  const teams = g.teams.slice(0, g.teamCount).map((t, i) => ({
    id: i, name: t.name, members: teamMembers(g, i).map((p) => ({ id: p.id, name: p.name, online: online(g, p.id), captain: g.captains[i] === p.id }))
  }));
  const all = [0, 1, 2].map((t) => scoreOf(g, t));
  const vis = [g.scene >= 5, g.scene >= 10, g.scene >= 13];
  const scores = all.map((row) => row.map((v, k) => (host || vis[k] ? v : 0)));
  const v = {
    t: 'state', code: g.code, serverNow: Date.now(), role: host ? 'host' : m.role, scene: g.scene, teamCount: g.teamCount, teams,
    timer: { duration: g.timer.duration, running: g.timer.running, endsAt: g.timer.endsAt, left: g.timer.left }, scores,
    me: me ? { id: me.id, name: me.name, teamId: me.teamId, captain: me.teamId != null && g.captains[me.teamId] === me.id } : null,
    unassigned: host ? Object.values(g.players).filter((p) => p.teamId == null).map((p) => ({ id: p.id, name: p.name, online: online(g, p.id) })) : undefined
  };
  if (me && me.teamId != null && me.teamId < g.teamCount) v.mine = mineFor(g, me.teamId);
  if (host) {
    v.full = g.teams.slice(0, g.teamCount).map((t, i) => ({
      id: i, name: t.name, answers: { r1: g.answers.r1[i], r2: g.answers.r2[i], r2b: g.answers.r2b[i], r3: g.answers.r3[i] },
      awards: { r1: g.awards.r1[i], r2: g.awards.r2[i], r3: g.awards.r3[i] }, caught: caught(g, i), adj: g.adj[i]
    }));
    v.joined = Object.keys(g.players).length;
  }
  return v;
}
const send = (ws, o) => { if (ws.readyState === 1) ws.send(JSON.stringify(o)); };
function broadcast(g) { const r = rt(g.code); if (r.bcast) { clearTimeout(r.bcast); r.bcast = null; } for (const w of r.conns) send(w, viewFor(g, w)); }
function queue(g, ms = 120) { const r = rt(g.code); if (r.bcast) return; r.bcast = setTimeout(() => { r.bcast = null; broadcast(g); }, ms); }

// ---- answer validation ----
function applyAnswer(g, t, kind, d) {
  d = d && typeof d === 'object' ? d : {};
  if (kind === 'r1') {
    const items = (Array.isArray(d.items) ? d.items : []).slice(0, 15).map((x) => clean(x, 140)).filter(Boolean);
    g.answers.r1[t] = { items };
  } else if (kind === 'r2') {
    const rows = Array.from({ length: 5 }, (_, i) => { const r = (Array.isArray(d.rows) && d.rows[i]) || {}; return { p: clean(r.p, 90), proc: clean(r.proc, 90), owner: clean(r.owner, 60), date: clean(r.date, 40) }; });
    g.answers.r2[t] = { rows, touch: clean(d.touch, 200) };
  } else if (kind === 'r2b') {
    const picks = [...new Set((Array.isArray(d.picks) ? d.picks : []).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 6))].sort();
    g.answers.r2b[t] = { picks };
  } else if (kind === 'r3') {
    g.answers.r3[t] = { align: clean(d.align, 400), ask: clean(d.ask, 400), assure: clean(d.assure, 400), next: clean(d.next, 300) };
  }
}

// ---- HTTP ----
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

// ---- WebSocket ----
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16384 });
const hostOk = (g, t) => typeof t === 'string' && t.length > 0 && t.length < 200 && safeEq(sha(t), g.hostHash);
function detach(ws) {
  const code = ws.meta && ws.meta.code; if (!code) return;
  const r = runtime.get(code); if (r) r.conns.delete(ws);
  ws.meta.code = null; const g = games.get(code); if (g) queue(g, 200);
}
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
    const g = games.get(String(m.code || '').toUpperCase());
    if (!g) return send(ws, { t: 'nogame' });
    if (ws.meta.code) detach(ws);
    ws.meta.code = g.code;
    const isHost = (m.role === 'host' || m.role === 'display') && hostOk(g, m.hostToken);
    ws.meta.role = isHost ? m.role : 'player';
    ws.meta.playerId = null;
    if (!isHost && typeof m.playerToken === 'string' && m.playerToken.length < 200) {
      const h = sha(m.playerToken); const p = Object.values(g.players).find((x) => safeEq(x.tokenHash, h)); if (p) ws.meta.playerId = p.id;
    }
    rt(g.code).conns.add(ws); send(ws, viewFor(g, ws)); queue(g, 60); return;
  }
  const g = ws.meta.code && games.get(ws.meta.code); if (!g) return send(ws, { t: 'error', error: 'Not in a game' });
  const me = ws.meta.playerId && g.players[ws.meta.playerId];

  switch (m.t) {
    case 'join': {
      if (me) return send(ws, viewFor(g, ws));
      if (ws.meta.role !== 'player') return;
      if (Object.keys(g.players).length >= MAX_PLAYERS) return send(ws, { t: 'error', code: 'full', error: 'This game is full.' });
      const name = clean(m.name, 24); if (!name) return send(ws, { t: 'error', code: 'name', error: 'Enter your name.' });
      const tk = token(), id = rid();
      g.players[id] = { id, name, tokenHash: sha(tk), teamId: null, joinedAt: Date.now() };
      ws.meta.playerId = id; touch(g);
      send(ws, { t: 'joined', playerToken: tk }); send(ws, viewFor(g, ws)); queue(g, 40); return;
    }
    case 'team': {
      if (!me) return;
      const t = Number(m.teamId);
      if (!Number.isInteger(t) || t < 0 || t >= g.teamCount) return;
      if (taskOpen(g)) return send(ws, { t: 'error', error: 'Teams are locked while a round is running.' });
      const old = me.teamId; if (old === t) return;
      if (old != null && g.captains[old] === me.id) g.captains[old] = null;
      me.teamId = t; if (!g.captains[t]) g.captains[t] = me.id;
      // if the team left behind has no captain, promote someone
      if (old != null && !g.captains[old]) { const n = teamMembers(g, old)[0]; if (n) g.captains[old] = n.id; }
      touch(g); return broadcast(g);
    }
    case 'captain': {
      if (!me || me.teamId == null) return;
      g.captains[me.teamId] = me.id; touch(g); return broadcast(g);
    }
    case 'answer': {
      if (!me || me.teamId == null) return send(ws, { t: 'rejected', reason: 'no_team' });
      if (g.captains[me.teamId] !== me.id) return send(ws, { t: 'rejected', reason: 'not_captain' });
      const kind = TASK[g.scene];
      if (!kind || kind !== m.kind) return send(ws, { t: 'rejected', reason: 'wrong_round' });
      if (!taskOpen(g)) return send(ws, { t: 'rejected', reason: 'closed' });
      applyAnswer(g, me.teamId, kind, m.data); touch(g); send(ws, { t: 'saved', kind }); queue(g, 150); return;
    }
    case 'host': {
      if (ws.meta.role !== 'host' || !hostOk(g, m.hostToken)) return send(ws, { t: 'error', code: 'forbidden', error: 'Only the host can do that.' });
      return hostAction(g, ws, m);
    }
  }
}

function hostAction(g, ws, m) {
  const tIdx = Number(m.team);
  const validTeam = Number.isInteger(tIdx) && tIdx >= 0 && tIdx < g.teamCount;
  switch (m.action) {
    case 'scene': setScene(g, Number(m.n)); return broadcast(g);
    case 'timer': {
      const tm = g.timer;
      if (m.op === 'start' && tm.duration && !tm.running && tm.left > 0 && TASK[g.scene]) { tm.endsAt = Date.now() + tm.left; tm.running = true; armTimer(g); }
      else if (m.op === 'pause' && tm.running) { tm.left = remaining(g); tm.running = false; armTimer(g); }
      else if (m.op === 'reset') { tm.running = false; tm.endsAt = 0; tm.left = tm.duration; armTimer(g); }
      else if (m.op === 'plus' && tm.duration) { if (tm.running) { tm.endsAt += 30000; armTimer(g); } else tm.left += 30000; }
      else if (m.op === 'close') { tm.running = false; tm.left = 0; armTimer(g); }
      touch(g); return broadcast(g);
    }
    case 'awardOpp': {   // round 1: toggle an opportunity for a team
      if (!validTeam) return; const o = Number(m.opp); if (!Number.isInteger(o) || o < 0 || o >= OPP_COUNT) return;
      const a = g.awards.r1[tIdx], i = a.indexOf(o); if (m.value && i < 0) a.push(o); else if (!m.value && i >= 0) a.splice(i, 1);
      a.sort(); touch(g); return broadcast(g);
    }
    case 'awardRow': { if (!validTeam) return; const r = Number(m.row); if (!Number.isInteger(r) || r < 0 || r > 4) return; g.awards.r2[tIdx].rows[r] = !!m.value; touch(g); return broadcast(g); }
    case 'awardFlag': {
      if (!validTeam) return;
      if (m.round === 2 && m.key === 'touch') g.awards.r2[tIdx].touch = !!m.value;
      else if (m.round === 3 && ['align', 'ask', 'assure', 'touch'].includes(m.key)) g.awards.r3[tIdx][m.key] = !!m.value;
      else return;
      touch(g); return broadcast(g);
    }
    case 'adj': { if (!validTeam) return; const k = Number(m.round) - 1; if (![0, 1, 2].includes(k)) return; g.adj[tIdx][k] = Math.max(-30, Math.min(30, Math.round(Number(m.value)) || 0)); touch(g); return broadcast(g); }
    case 'teams': {
      if (m.count === 2 || m.count === 3) g.teamCount = m.count;
      if (Array.isArray(m.names)) m.names.slice(0, 3).forEach((n, i) => { const c = clean(n, 24); if (c) g.teams[i].name = c; });
      for (const p of Object.values(g.players)) if (p.teamId != null && p.teamId >= g.teamCount) p.teamId = null;
      g.captains.forEach((c, i) => { if (i >= g.teamCount) g.captains[i] = null; });
      touch(g); return broadcast(g);
    }
    case 'move': {
      const p = g.players[String(m.playerId)]; if (!p) return;
      const t = m.teamId === null ? null : Number(m.teamId); if (t !== null && !(Number.isInteger(t) && t >= 0 && t < g.teamCount)) return;
      const old = p.teamId; if (old != null && g.captains[old] === p.id) g.captains[old] = null;
      p.teamId = t; if (t != null && !g.captains[t]) g.captains[t] = p.id;
      if (old != null && !g.captains[old]) { const n = teamMembers(g, old)[0]; if (n) g.captains[old] = n.id; }
      touch(g); return broadcast(g);
    }
    case 'setCaptain': { const p = g.players[String(m.playerId)]; if (!p || p.teamId == null) return; g.captains[p.teamId] = p.id; touch(g); return broadcast(g); }
    case 'kick': {
      const p = g.players[String(m.playerId)]; if (!p) return;
      if (p.teamId != null && g.captains[p.teamId] === p.id) g.captains[p.teamId] = null;
      const old = p.teamId; delete g.players[p.id];
      if (old != null && !g.captains[old]) { const n = teamMembers(g, old)[0]; if (n) g.captains[old] = n.id; }
      for (const w of rt(g.code).conns) if (w.meta.playerId === p.id) { w.meta.playerId = null; send(w, { t: 'kicked' }); }
      touch(g); return broadcast(g);
    }
    case 'reset': {   // new game, same players and teams
      const fresh = newGame(); games.delete(fresh.g.code);
      g.scene = 0; g.timer = { duration: 0, running: false, endsAt: 0, left: 0 }; armTimer(g);
      g.answers = fresh.g.answers; g.awards = fresh.g.awards; g.adj = fresh.g.adj; touch(g); return broadcast(g);
    }
  }
}

setInterval(() => { for (const w of wss.clients) { if (!w.isAlive) { w.terminate(); continue; } w.isAlive = false; w.ping(); } }, 25000).unref();
setInterval(() => {
  const n = Date.now();
  for (const [c, g] of games) if (n - g.updatedAt > GAME_TTL_MS) { const r = runtime.get(c); if (r) { clearTimeout(r.timeout); for (const w of r.conns) w.close(); } runtime.delete(c); games.delete(c); }
  for (const [k, a] of hits) if (!a.some((t) => n - t < 60000)) hits.delete(k);
}, 600000).unref();
const shutdown = () => { if (saveT) clearTimeout(saveT); saveNow(); process.exit(0); };
process.on('SIGTERM', shutdown); process.on('SIGINT', shutdown);

if (require.main === module) { loadState(); server.listen(PORT, () => console.log('Spot the Opportunity live server on :' + PORT)); }
module.exports = { server };
