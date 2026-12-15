'use strict';
const { spawn } = require('child_process'); const path = require('path'), fs = require('fs'), os = require('os');
const WebSocket = require('ws');
const ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  PASS' : '  FAIL', m); };
let port = 5200 + Math.floor(Math.random() * 400);

async function boot(env, dir) {
  const p = port++; dir = dir || fs.mkdtempSync(path.join(os.tmpdir(), 'gl-'));
  const proc = spawn('node', ['server.js'], { cwd: ROOT, env: Object.assign({}, process.env, { PORT: p, DATA_DIR: dir }, env) });
  await new Promise((r) => proc.stdout.on('data', (d) => String(d).includes('live server') && r()));
  return { p, dir, base: 'http://127.0.0.1:' + p, ws: 'ws://127.0.0.1:' + p + '/ws', stop: () => new Promise((r) => { proc.once('exit', r); proc.kill('SIGTERM'); }) };
}
class C {
  constructor(s, name) { this.s = s; this.name = name; this.st = null; this.msgs = []; }
  async connect() { await new Promise((res, rej) => { this.ws = new WebSocket(this.s.ws); this.ws.on('open', res); this.ws.on('error', rej); this.ws.on('message', (raw) => { const m = JSON.parse(raw); m._at = Date.now(); this.msgs.push(m); if (m.t === 'state') this.st = m; if (m.t === 'joined') this.token = m.playerToken; }); }); return this; }
  send(o) { this.ws.send(JSON.stringify(o)); }
  hello(code, extra) { this.code = code; this.send(Object.assign({ t: 'hello', code }, extra)); }
  async until(pred, ms = 5000, what = '') { const t0 = Date.now(); while (Date.now() - t0 < ms) { const h = this.msgs.find((m) => !m._seen && pred(m)); if (h) { h._seen = true; return h; } await sleep(15); } throw new Error(this.name + ' timeout: ' + what); }
  async state(pred = () => true, ms) { const t0 = Date.now(); while (Date.now() - t0 < (ms || 5000)) { if (this.st && pred(this.st)) return this.st; await sleep(15); } throw new Error(this.name + ' state timeout'); }
  close() { try { this.ws.close(); } catch {} }
}
async function create(s) { const r = await fetch(s.base + '/api/games', { method: 'POST' }); return r.json(); }
async function player(s, code, name) { const c = await new C(s, name).connect(); c.hello(code); await c.until((m) => m.t === 'state'); c.send({ t: 'join', name }); await c.until((m) => m.t === 'joined'); return c; }

(async () => {
  console.log('\n[Live gameshow server]');
  let s = await boot({ TIME_SCALE: 50 });   // 150s round -> 3s
  const g = await create(s);
  ok(/^[A-Z2-9]{6}$/.test(g.code) && g.hostToken, 'host can create a game and receives a secret host token');
  const host = await new C(s, 'host').connect(); host.hello(g.code, { role: 'host', hostToken: g.hostToken });
  ok((await host.until((m) => m.t === 'state')).role === 'host', 'host token is accepted');
  const bad = await new C(s, 'bad').connect(); bad.hello(g.code, { role: 'host', hostToken: 'nope' });
  ok((await bad.until((m) => m.t === 'state')).role === 'player', 'a wrong host token gets only a player view');

  const ann = await player(s, g.code, 'Ann'), cy = await player(s, g.code, 'Cy'), ben = await player(s, g.code, 'Ben'), di = await player(s, g.code, 'Di');
  ann.send({ t: 'team', teamId: 0 }); await ann.state((x) => x.me.teamId === 0);
  cy.send({ t: 'team', teamId: 0 }); ben.send({ t: 'team', teamId: 1 }); di.send({ t: 'team', teamId: 1 });
  await di.state((x) => x.me.teamId === 1); await sleep(100);
  ok(ann.st.me.captain && !cy.st.me.captain && ben.st.me.captain && !di.st.me.captain, 'first player on each team becomes captain');
  ok(host.st.teams[0].members.length === 2 && host.st.teams[1].members.length === 2, 'host sees the live roster');

  // permissions
  ann.send({ t: 'host', action: 'scene', hostToken: 'x', n: 3 }); ann.send({ t: 'host', action: 'scene', n: 3 });
  await sleep(150); ok(host.st.scene === 0, 'players cannot change the scene (host token enforced)');
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 3 }); await ann.state((x) => x.scene === 3);
  ok(ann.st.timer.duration === 3000 && !ann.st.timer.running, 'Round 1 opens with its timer ready but not running');
  ann.send({ t: 'answer', kind: 'r1', data: { items: ['night guard'] } });
  ok((await ann.until((m) => m.t === 'rejected')).reason === 'closed', 'answers are rejected until the host starts the timer');

  host.send({ t: 'host', action: 'timer', hostToken: g.hostToken, op: 'start' }); await ann.state((x) => x.timer.running);
  ok(ann.st.timer.endsAt - ann.st.serverNow > 2000 && ann.st.timer.endsAt - ann.st.serverNow <= 3000, 'server supplies the round deadline');
  const items = Array.from({ length: 20 }, (_, i) => (i === 0 ? '<b>night guard</b> ' + 'x'.repeat(300) : 'item ' + i));
  ann.send({ t: 'answer', kind: 'r1', data: { items } }); await ann.until((m) => m.t === 'saved');
  await cy.state((x) => x.mine && x.mine.answers.r1.items.length === 15);
  ok(cy.st.mine.answers.r1.items.length === 15 && cy.st.mine.answers.r1.items[0].length <= 140, 'captain answers save, are length-limited, and teammates see them live');
  cy.send({ t: 'answer', kind: 'r1', data: { items: ['hack'] } });
  ok((await cy.until((m) => m.t === 'rejected')).reason === 'not_captain', 'only the captain can submit');
  ann.send({ t: 'answer', kind: 'r2', data: {} });
  ok((await ann.until((m) => m.t === 'rejected')).reason === 'wrong_round', 'answers for the wrong round are rejected');
  ok(!ben.st.mine.answers.r1.items.length && !ben.st.full, 'other teams cannot see your answers during the round');
  ok(ben.st.scores.flat().every((v) => v === 0) && host.st.full[0].answers.r1.items.length === 15, 'scores hidden from players, host sees every team');
  cy.send({ t: 'team', teamId: 1 }); ok((await cy.until((m) => m.t === 'error')).error.includes('locked'), 'team changes are locked while a round runs');
  await ann.state((x) => !x.timer.running, 6000);
  ann.send({ t: 'answer', kind: 'r1', data: { items: ['late'] } });
  ok((await ann.until((m) => m.t === 'rejected')).reason === 'closed' && ann.st.mine.answers.r1.items[0] !== 'late', 'answers lock when the server deadline passes');

  // captain takeover
  cy.send({ t: 'captain' }); await cy.state((x) => x.me.captain); await ann.state((x) => !x.me.captain);
  ok(cy.st.me.captain && !ann.st.me.captain, 'a teammate can take over as captain');

  // scoring
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 4 }); await sleep(100);
  for (let o = 0; o < 7; o++) host.send({ t: 'host', action: 'awardOpp', hostToken: g.hostToken, team: 0, opp: o, value: true });
  host.send({ t: 'host', action: 'awardOpp', hostToken: g.hostToken, team: 0, opp: 99, value: true }); await sleep(150);
  ok(host.st.full[0].awards.r1.length === 7, 'host awards opportunities (invalid ones ignored)');
  ok(ben.st.scores[0][0] === 0, 'players still cannot see scores before the scoreboard');
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 5 }); await sleep(120);
  ok(ben.st.scores[0][0] === 14 && ben.st.scores[0][1] === 0, 'scoreboard reveals Round 1 only (7 x 2 = 14)');
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 7 }); host.send({ t: 'host', action: 'timer', hostToken: g.hostToken, op: 'start' });
  await cy.state((x) => x.timer.running && x.scene === 7);
  cy.send({ t: 'answer', kind: 'r2b', data: { picks: [1, 3, 5, 6, 2, 2, 9] } }); await cy.until((m) => m.t === 'saved'); await host.state((x) => x.full[0].caught === 4);
  ok(host.st.full[0].caught === 4 && !cy.st.mine.caught && cy.st.mine.answers.r2b.picks.length === 5, 'promise check scores itself (4 caught) and is hidden from players until the reveal');
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 8 }); await cy.state((x) => x.scene === 8);
  ok(cy.st.mine.caught === 4, 'players see their promise-check result on the reveal');
  for (let r = 0; r < 5; r++) host.send({ t: 'host', action: 'awardRow', hostToken: g.hostToken, team: 0, row: r, value: true });
  host.send({ t: 'host', action: 'awardFlag', hostToken: g.hostToken, team: 0, round: 2, key: 'touch', value: true });
  for (const k of ['align', 'ask', 'assure', 'touch']) host.send({ t: 'host', action: 'awardFlag', hostToken: g.hostToken, team: 0, round: 3, key: k, value: true });
  host.send({ t: 'host', action: 'scene', hostToken: g.hostToken, n: 13 }); await sleep(150);
  ok(JSON.stringify(ben.st.scores[0]) === '[14,26,6]', 'a perfect team scores 14 + 26 + 6 = 46 (rubric check)');
  host.send({ t: 'host', action: 'adj', hostToken: g.hostToken, team: 1, round: 1, value: 500 }); await sleep(100);
  ok(host.st.full[1].adj[0] === 30, 'manual adjustments are clamped');

  // display role and persistence
  const disp = await new C(s, 'disp').connect(); disp.hello(g.code, { role: 'display', hostToken: g.hostToken });
  const ds = await disp.until((m) => m.t === 'state'); ok(ds.role === 'display' && !ds.full, 'presenter window gets a safe public view');
  const tokens = { ann: ann.token, ben: ben.token, cy: cy.token };
  [host, ann, cy, ben, di, disp, bad].forEach((c) => c.close()); const dir = s.dir; await s.stop();
  s = await boot({ TIME_SCALE: 50 }, dir);
  const ann2 = await new C(s, 'ann2').connect(); ann2.hello(g.code, { playerToken: tokens.ann }); const a2 = await ann2.until((m) => m.t === 'state');
  ok(a2.scene === 13 && a2.me && a2.me.name === 'Ann' && a2.me.teamId === 0 && a2.scores[0][0] === 14, 'after a server restart players keep their identity, team and the game state');
  const h2 = await new C(s, 'h2').connect(); h2.hello(g.code, { role: 'host', hostToken: g.hostToken }); ok((await h2.until((m) => m.t === 'state')).full[0].awards.r1.length === 7, 'host control and scoring survive a restart');
  [ann2, h2].forEach((c) => c.close()); await s.stop();

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL (exception)', e.message); process.exit(1); });
