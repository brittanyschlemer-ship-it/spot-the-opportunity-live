'use strict';
// 80 trainers in one room, all playing Round 1 at once.
const { spawn } = require('child_process'); const WebSocket = require('ws'); const fs = require('fs'), os = require('os'), path = require('path'); const C = require('../content');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const port = 6500 + Math.floor(Math.random() * 200);
  const proc = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ld-')) }) });
  await new Promise((r) => proc.stdout.on('data', (d) => String(d).includes('live server') && r()));
  const g = await (await fetch(`http://127.0.0.1:${port}/api/games`, { method: 'POST' })).json();
  const host = new WebSocket(`ws://127.0.0.1:${port}/ws`); await new Promise((r) => host.on('open', r)); let hs;
  host.on('message', (m) => { const d = JSON.parse(m); if (d.t === 'state') hs = d; });
  const H = (o) => host.send(JSON.stringify(Object.assign({ t: 'host', hostToken: g.hostToken }, o)));
  host.send(JSON.stringify({ t: 'hello', code: g.code, role: 'host', hostToken: g.hostToken }));
  const N = 80, clients = []; const t0 = Date.now();
  await Promise.all(Array.from({ length: N }, (_, i) => new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); const c = { ws, st: null, i }; clients.push(c);
    ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', code: g.code })); ws.send(JSON.stringify({ t: 'join', name: 'P' + i })); });
    ws.on('message', (m) => { const d = JSON.parse(m); if (d.t === 'state') { c.st = d; if (d.me && !c.ok) { c.ok = true; res(); } } });
  })));
  console.log('80 joined in', Date.now() - t0, 'ms');
  H({ action: 'scene', n: 3 }); await sleep(300); H({ action: 'timer', op: 'start' }); await sleep(400);
  const t1 = Date.now();
  await Promise.all(clients.map(async (c) => {
    for (let q = 0; q < 6; q++) {
      const cur = await new Promise((res) => { const iv = setInterval(() => { if (c.st.cur && c.st.cur.index === q) { clearInterval(iv); res(c.st.cur); } }, 10); });
      const want = C.QUESTIONS.r1[q].options[0].text, id = cur.q.options.find((o) => o.text === want).id;
      const right = c.i % 4 !== 0 || q > 2;          // every 4th player misses the first 3
      const pick = right ? id : cur.q.options.find((o) => o.id !== id).id;
      c.ws.send(JSON.stringify({ t: 'answer', round: 'r1', qid: cur.q.id, choice: pick }));
      await sleep(5 + (c.i % 7) * 20);
    }
  }));
  await sleep(1000); console.log('all answered in', Date.now() - t1, 'ms');
  const done = hs.roster.filter((r) => r.r1 === 6).length;
  H({ action: 'scene', n: 13 }); await sleep(600);
  const f = clients[1].st.final, pts = hs.standings.map((x) => x.points);
  const sorted = pts.every((v, i) => i === 0 || pts[i - 1] >= v);
  const ok = done === N && f.length === 10 && sorted && hs.standings[0].correct === 6 && clients[0].st.result && clients[0].st.result.of === N;
  console.log('finished:', done, '/', N, '| leaderboard top:', f[0].name, f[0].points, '| sorted:', sorted);
  console.log(ok ? 'PASS load: 80 trainers, every answer graded, leaderboard consistent' : 'FAIL load');
  proc.kill(); process.exit(ok ? 0 : 1);
})();
