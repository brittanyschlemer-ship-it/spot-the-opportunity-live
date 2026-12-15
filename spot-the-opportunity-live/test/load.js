'use strict';
const { spawn } = require('child_process'); const WebSocket = require('ws'); const fs = require('fs'), os = require('os'), path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const port = 6500 + Math.floor(Math.random() * 200);
  const proc = spawn('node', ['server.js'], { cwd: path.join(__dirname, '..'), env: Object.assign({}, process.env, { PORT: port, DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'ld-')) }) });
  await new Promise((r) => proc.stdout.on('data', (d) => String(d).includes('live server') && r()));
  const g = await (await fetch(`http://127.0.0.1:${port}/api/games`, { method: 'POST' })).json();
  const host = new WebSocket(`ws://127.0.0.1:${port}/ws`); await new Promise((r) => host.on('open', r));
  let hs; host.on('message', (m) => { const d = JSON.parse(m); if (d.t === 'state') hs = d; });
  host.send(JSON.stringify({ t: 'hello', code: g.code, role: 'host', hostToken: g.hostToken }));
  const t0 = Date.now(); const clients = [];
  await Promise.all(Array.from({ length: 60 }, (_, i) => new Promise((res) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws`); const c = { ws, st: null }; clients.push(c);
    ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', code: g.code })); ws.send(JSON.stringify({ t: 'join', name: 'P' + i })); });
    ws.on('message', (m) => { const d = JSON.parse(m); if (d.t === 'state') { c.st = d; if (d.me && d.me.teamId == null && !c.sent) { c.sent = true; ws.send(JSON.stringify({ t: 'team', teamId: i % 3 })); } if (d.me && d.me.teamId != null && !c.done) { c.done = true; res(); } } });
  })));
  await sleep(600);
  const caps = clients.filter((c) => c.st.me.captain);
  console.log('joined in', Date.now() - t0, 'ms | host sees', hs.joined, 'trainers | captains:', caps.length);
  host.send(JSON.stringify({ t: 'host', hostToken: g.hostToken, action: 'scene', n: 3 })); await sleep(300);
  host.send(JSON.stringify({ t: 'host', hostToken: g.hostToken, action: 'timer', op: 'start' })); await sleep(300);
  caps.forEach((c, i) => c.ws.send(JSON.stringify({ t: 'answer', kind: 'r1', data: { items: ['opp ' + i] } }))); await sleep(800);
  const mates = clients.filter((c) => !c.st.me.captain && c.st.mine.answers.r1.items.length === 1).length;
  const ok = hs.joined === 60 && caps.length === 3 && mates === 57 && hs.full.every((f) => f.answers.r1.items.length === 1);
  console.log('teammates seeing their captain\'s answer:', mates, '/ 57');
  console.log(ok ? 'PASS load: 60 trainers, 3 captains, live answers reach every teammate' : 'FAIL load');
  proc.kill(); process.exit(ok ? 0 : 1);
})();
