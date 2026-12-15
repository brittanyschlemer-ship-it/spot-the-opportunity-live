'use strict';
const { spawn } = require('child_process'); const path = require('path'), fs = require('fs'), os = require('os');
const WebSocket = require('ws'); const C = require('../content');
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
class Cl {
  constructor(s, name) { this.s = s; this.name = name; this.st = null; this.msgs = []; }
  async connect() { await new Promise((res, rej) => { this.ws = new WebSocket(this.s.ws); this.ws.on('open', res); this.ws.on('error', rej); this.ws.on('message', (raw) => { const m = JSON.parse(raw); m._at = Date.now(); this.msgs.push(m); if (m.t === 'state') this.st = m; if (m.t === 'joined') this.token = m.playerToken; }); }); return this; }
  send(o) { this.ws.send(JSON.stringify(o)); }
  hello(code, extra) { this.code = code; this.send(Object.assign({ t: 'hello', code }, extra)); }
  async until(pred, ms = 5000, what = '') { const t0 = Date.now(); while (Date.now() - t0 < ms) { const h = this.msgs.find((m) => !m._seen && pred(m)); if (h) { h._seen = true; return h; } await sleep(15); } throw new Error(this.name + ' timeout: ' + what); }
  async state(pred = () => true, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (this.st && pred(this.st)) return this.st; await sleep(15); } throw new Error(this.name + ' state timeout'); }
  close() { try { this.ws.close(); } catch {} }
}
const create = async (s) => (await fetch(s.base + '/api/games', { method: 'POST' })).json();
async function player(s, code, name) { const c = await new Cl(s, name).connect(); c.hello(code); await c.until((m) => m.t === 'state'); c.send({ t: 'join', name }); await c.until((m) => m.t === 'joined'); await c.state((x) => x.me); return c; }
const hostSend = (h, g, o) => h.send(Object.assign({ t: 'host', hostToken: g.hostToken }, o));
// pick the option the content file says is correct, from the (shuffled) options a player sees
function correctChoice(round, idx, cur) {
  const q = C.QUESTIONS[round][idx];
  if (q.type === 'order') return q.correctOrder;
  return cur.q.options.find((o) => o.text === q.options[0].text).id;
}
async function playRound(p, round, { wrongAt = [], delay = 0 } = {}) {
  const n = C.QUESTIONS[round].length;
  for (let i = 0; i < n; i++) {
    const st = await p.state((x) => x.cur && x.cur.index === i && x.cur.round === round, 4000);
    if (delay) await sleep(delay);
    let choice = correctChoice(round, i, st.cur);
    if (wrongAt.includes(i)) choice = C.QUESTIONS[round][i].type === 'order' ? C.QUESTIONS[round][i].correctOrder.slice().reverse() : st.cur.q.options.find((o) => o.text !== C.QUESTIONS[round][i].options[0].text).id;
    p.send({ t: 'answer', round, qid: st.cur.q.id, choice }); await p.until((m) => m.t === 'recorded' || m.t === 'rejected', 3000, 'recorded');
  }
}

(async () => {
  console.log('\n[Live gameshow server: everyone in one room]');
  let s = await boot({ TIME_SCALE: 50 });
  const g = await create(s);
  ok(/^[A-Z2-9]{6}$/.test(g.code) && g.hostToken, 'host can create a game and receives a secret host token');
  const host = await new Cl(s, 'host').connect(); host.hello(g.code, { role: 'host', hostToken: g.hostToken });
  ok((await host.until((m) => m.t === 'state')).role === 'host', 'host token is accepted');
  const ann = await player(s, g.code, 'Ann'), ben = await player(s, g.code, 'Ben'), cy = await player(s, g.code, 'Cy'), di = await player(s, g.code, 'Di');
  const dup = await new Cl(s, 'dup').connect(); dup.hello(g.code); await dup.until((m) => m.t === 'state'); dup.send({ t: 'join', name: ' ann ' });
  ok((await dup.until((m) => m.t === 'error')).code === 'taken', 'duplicate names are rejected');
  await sleep(150); ok(host.st.joined === 4 && host.st.roster.length === 4, 'host sees everyone who joined');

  ann.send({ t: 'host', action: 'scene', n: 3 }); ann.send({ t: 'host', hostToken: 'x', action: 'scene', n: 3 }); await sleep(150);
  ok(host.st.scene === 0, 'players cannot change the scene (host token enforced)');
  hostSend(host, g, { action: 'scene', n: 3 }); await ann.state((x) => x.scene === 3);
  ok(ann.st.timer.duration === 3000 && !ann.st.cur, 'Round 1 opens with its timer ready; no question is shown until the host starts');
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: 'a' }); ok((await ann.until((m) => m.t === 'rejected')).reason === 'closed', 'answers are rejected before the timer starts');
  hostSend(host, g, { action: 'timer', op: 'start' }); await ann.state((x) => x.cur);
  const a1 = ann.st.cur, b1 = ben.st.cur || (await ben.state((x) => x.cur)).cur;
  ok(a1.q.id === 'r1q1' && a1.q.options.length === 4 && a1.q.context.length === 5 && a1.q.scenario, 'Round 1 question 1 shows the Lakeside scenario');
  ok(JSON.stringify(a1.q.options.map((o) => o.id)) !== JSON.stringify(b1.q.options.map((o) => o.id)) || JSON.stringify(a1.q.options) !== JSON.stringify(cy.st.cur.q.options) || JSON.stringify(a1.q.options.map((o) => o.id)) !== JSON.stringify(di.st.cur.q.options.map((o) => o.id)), 'answer choices are shuffled differently for different players');
  const leak = JSON.stringify(ann.st);
  ok(!/"why"|"correct"|night guard evaluation to the crown visit.*correct/.test(leak) && !ann.st.revealed.r1 && !ann.st.result && !ann.st.final, 'no correct answers, explanations or scores are sent before the reveal');
  ok(ann.st.standings === undefined && ann.st.roster === undefined, 'players never receive standings or other players');

  // answering rules
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q2', choice: 'a' }); ok((await ann.until((m) => m.t === 'rejected')).reason === 'wrong_question', 'cannot skip ahead to another question');
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: 'z' }); ok((await ann.until((m) => m.t === 'rejected')).reason === 'invalid', 'invalid choices are rejected');
  const t0 = Date.now(); const aOpt = correctChoice('r1', 0, a1);
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: aOpt }); await ann.until((m) => m.t === 'recorded');
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: aOpt }); ok((await ann.until((m) => m.t === 'rejected')).reason === 'wrong_question', 'an answer is final (no second attempt)');
  await ann.state((x) => x.cur && x.cur.index === 1);
  ok(!JSON.stringify(ann.st).includes('"ok"'), 'the player is not told whether the answer was right');
  // speed: Cy answers q1 correctly but 900ms later; Ben answers wrong
  await sleep(900); cy.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: correctChoice('r1', 0, cy.st.cur) }); await cy.until((m) => m.t === 'recorded');
  ben.send({ t: 'answer', round: 'r1', qid: 'r1q1', choice: ben.st.cur.q.options.find((o) => o.text !== C.QUESTIONS.r1[0].options[0].text).id }); await ben.until((m) => m.t === 'recorded');
  await sleep(500);
  const R = Object.fromEntries(host.st.standings.map((x) => [x.name, x]));
  ok(R.Ann.points > R.Cy.points && R.Cy.points >= 1000 && R.Ann.points <= 1500 && R.Ben.points === 0, `correct = 1,000 + speed bonus; faster correct answer scores higher (Ann ${R.Ann.points}, Cy ${R.Cy.points}, Ben ${R.Ben.points})`);
  ok(host.st.standings[0].name === 'Ann', 'host sees live standings');

  // round locks at the deadline
  await ann.state((x) => !x.timer.running, 6000);
  ann.send({ t: 'answer', round: 'r1', qid: 'r1q2', choice: 'a' }); ok((await ann.until((m) => m.t === 'rejected')).reason === 'closed', 'answers lock when the server deadline passes');
  ok(ann.st.cur === undefined, 'no question is shown after time is up');

  // reveal gating
  hostSend(host, g, { action: 'scene', n: 4 }); await ann.state((x) => x.scene === 4 && x.revealed.r1);
  const rv = ann.st.revealed.r1;
  ok(rv.length === 6 && rv[0].correct.includes('night guard') && rv[0].why && rv[0].pct === 67, 'reveal scene shows correct answers, explanations and how the room did (2 of 3 right = 67%)');
  ok(ann.st.results.r1[0].ok === true && ben.st.results.r1[0].ok === false && ben.st.results.r1[1].mine === null, 'each player sees their own result on the reveal (unanswered shows as missed)');
  ok(!ann.st.final && !ann.st.result, 'scores are still hidden after a reveal');

  // Round 2 and 3, perfect player + order question
  hostSend(host, g, { action: 'scene', n: 6 }); hostSend(host, g, { action: 'timer', op: 'start' });
  await di.state((x) => x.cur && x.cur.round === 'r2');
  ok(di.st.cur.q.plan && di.st.cur.q.options.length === 4 && di.st.cur.q.options.every((o) => o.text.split('\n').length === 5), 'Round 2 asks "which five-case plan is correct?" with four full plans to choose from');
  await playRound(di, 'r2');
  hostSend(host, g, { action: 'scene', n: 7 }); hostSend(host, g, { action: 'timer', op: 'start' }); await playRound(di, 'r2b');
  hostSend(host, g, { action: 'scene', n: 11 }); await di.state((x) => x.scene === 11);
  ok(di.st.timer.duration === 6000, 'Round 3 timer is 5 minutes (300s, scaled to 6s in this test)');
  hostSend(host, g, { action: 'timer', op: 'start' }); await di.state((x) => x.cur && x.cur.q.type === 'order');
  const ord = di.st.cur.q; ok(ord.options.length === 4 && ord.options.map((o) => o.id).join() !== 'align,ask,assure,recap', 'the ordering question never starts in the right order');
  di.send({ t: 'answer', round: 'r3', qid: ord.id, choice: ['align', 'ask'] }); ok((await di.until((m) => m.t === 'rejected')).reason === 'invalid', 'an incomplete ordering is rejected');
  await playRound(di, 'r3');
  hostSend(host, g, { action: 'scene', n: 1 }); hostSend(host, g, { action: 'scene', n: 11 });  // no re-open without start
  await sleep(100);
  const di1 = host.st.roster.find((x) => x.name === 'Di'); ok(di1.r2 === 2 && di1.r2b === 2 && di1.r3 === 5, 'a player can complete every round');

  // final
  hostSend(host, g, { action: 'scene', n: 13 }); await ann.state((x) => x.scene === 13 && x.final);
  const top = ann.st.final;
  ok(top[0].name === 'Di' && top[0].correct === 9 && top[0].points > 9000 && top[0].points <= 9 * 1500, `the player with the most correct answers wins (Di: ${top[0].points} pts, 9 correct of the 9 they played)`);
  ok(top.map((x) => x.rank).join() === '1,2,3,4' && ann.st.result.rank === 2 && ann.st.result.of === 4, 'the final leaderboard ranks everyone and each player sees their own rank');
  for (let i = 1; i < top.length; i++) if (top[i - 1].points < top[i].points) ok(false, 'leaderboard ordered by points');
  ok(true, 'leaderboard is ordered by points');

  // reconnect mid-game + persistence
  const tokens = { ann: ann.token, di: di.token };
  [host, ann, ben, cy, di, dup].forEach((c) => c.close()); const dir = s.dir; await s.stop();
  s = await boot({ TIME_SCALE: 50 }, dir);
  const ann2 = await new Cl(s, 'ann2').connect(); ann2.hello(g.code, { playerToken: tokens.ann }); const a2 = await ann2.until((m) => m.t === 'state');
  ok(a2.scene === 13 && a2.me.name === 'Ann' && a2.result.rank === 2, 'after a server restart players keep their name, progress and score');
  const h2 = await new Cl(s, 'h2').connect(); h2.hello(g.code, { role: 'host', hostToken: g.hostToken }); const hs2 = await h2.until((m) => m.t === 'state');
  ok(hs2.role === 'host' && hs2.standings.length === 4, 'host control survives a restart');

  // late joiner + tie-break + reset
  hostSend(h2, g, { action: 'scene', n: 3 }); hostSend(h2, g, { action: 'timer', op: 'start' });
  const eve = await player(s, g.code, 'Eve'); await eve.state((x) => x.cur);
  ok(eve.st.cur.q.id === 'r1q1', 'a trainer who joins mid-round can still play');
  hostSend(h2, g, { action: 'reset' }); await sleep(200);
  ok(h2.st.scene === 0 && h2.st.standings.every((x) => x.points === 0) && h2.st.joined === 5, 'Reset clears all answers and scores but keeps the trainers');
  [ann2, h2, eve].forEach((c) => c.close());

  // a perfect run of all 15 questions stays within the published maximum
  const g2 = await create(s); const h3 = await new Cl(s, 'h3').connect(); h3.hello(g2.code, { role: 'host', hostToken: g2.hostToken }); await h3.until((m) => m.t === 'state');
  const pro = await player(s, g2.code, 'Pro');
  for (const [scene, round] of [[3, 'r1'], [6, 'r2'], [7, 'r2b'], [11, 'r3']]) { hostSend(h3, g2, { action: 'scene', n: scene }); hostSend(h3, g2, { action: 'timer', op: 'start' }); await pro.state((x) => x.cur && x.cur.round === round); await playRound(pro, round); }
  hostSend(h3, g2, { action: 'scene', n: 13 }); await pro.state((x) => x.result);
  ok(pro.st.result.correct === 15 && pro.st.result.points > 21500 && pro.st.result.points <= 22500, `a perfect run of all 15 questions scores ${pro.st.result.points} of a possible 22,500`);
  [h3, pro].forEach((c) => c.close()); await s.stop();

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('FAIL (exception)', e.message); process.exit(1); });
