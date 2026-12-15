(function () {
  'use strict';
  const SL = window.SLIDES, esc = GS.esc;
  const code = (new URLSearchParams(location.search).get('g') || '').toUpperCase();
  const hostToken = localStorage.getItem('gs-host-' + code);
  const $ = (id) => document.getElementById(id);
  const TASKS = { 3: 'r1', 6: 'r2', 7: 'r2b', 11: 'r3' };
  let st = null, conn = null;
  if (!code || !hostToken) { document.body.innerHTML = '<div style="padding:40px;font:20px Arial">This browser does not have host access to this game. Start a new game from the home page.<br><br><a href="/">Go to the home page</a></div>'; return; }
  const send = (o) => conn.send(Object.assign({ t: 'host', hostToken }, o));
  conn = GS.connect({
    hello: () => ({ t: 'hello', role: 'host', code, hostToken }),
    onStatus: (s) => { $('conn').textContent = s === 'online' ? 'live' : 'reconnecting\u2026'; },
    onMsg: (m) => { if (m.t === 'state') { st = m; render(); } else if (m.t === 'nogame') document.body.innerHTML = '<p style="padding:40px;font:20px Arial">Game not found. It may have expired.</p>'; else if (m.t === 'error') alert(m.error); }
  });

  function render() {
    const hc = st.hostContent;
    $('link').value = location.origin + '/g/' + code; $('gcode').textContent = code; $('joined').textContent = st.joined;
    GS.renderSlide($('pvcur'), st);
    $('nowname').textContent = (st.scene + 1) + ' / ' + SL.length + '  ' + hc.name;
    $('nextname').textContent = st.scene + 1 < SL.length ? 'Next: ' + st.names[st.scene + 1] : 'This is the last slide';
    $('prev').disabled = st.scene === 0; $('next').disabled = st.scene === SL.length - 1;
    $('notes').textContent = hc.notes; $('cheat').textContent = hc.cheat || '';
    $('key').innerHTML = hc.key || '<span class="hint">No answer key on this slide. Answers appear on the reveal slides.</span>';
    $('thint').textContent = TASKS[st.scene] ? 'Press Start when you finish reading the task. Everyone\u2019s phone shows the first question, and answers lock at zero.' : 'No timer on this slide.';
    const list = $('slist');
    if (!list.children.length) st.names.forEach((n, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = (i + 1) + '. ' + n; b.onclick = () => send({ action: 'scene', n: i }); li.appendChild(b); list.appendChild(li); });
    [...list.children].forEach((li, i) => li.classList.toggle('on', i === st.scene));
    tick(); renderLive(); renderStand(); renderRoster();
  }
  function tick() {
    if (!st) return; const t = st.timer, rem = GS.remaining(t);
    $('tdisp').textContent = !t.duration ? '\u2013' : (rem === 0 ? 'TIME!' : GS.fmt(rem));
    const b = $('tstart'); b.textContent = t.running ? 'Pause' : (rem > 0 && rem < t.duration ? 'Resume' : 'Start'); b.disabled = !TASKS[st.scene] || (!t.running && rem === 0);
    $('treset').disabled = !t.duration; $('tplus').disabled = !t.duration; $('tclose').disabled = !t.duration || (!t.running && rem === 0);
    GS.tick($('pvcur'), t);
  }
  setInterval(tick, 200);

  function renderLive() {
    const r = TASKS[st.scene], box = $('live');
    if (!r) { box.innerHTML = '<p class="hint">Live progress appears on the four question slides (Rounds 1, 2, 2 check and 3).</p>'; return; }
    const total = st.totals[r], rows = st.roster.slice().sort((a, b) => b[r] - a[r] || a.name.localeCompare(b.name));
    const finished = rows.filter((x) => x[r] >= total).length, started = rows.filter((x) => x[r] > 0).length;
    box.innerHTML = `<div class="stat"><div><b>${finished}</b>finished all ${total}</div><div><b>${started}</b>started</div><div><b>${st.joined}</b>in the room</div></div><div class="pbar"><i style="width:${st.joined ? Math.round(100 * finished / st.joined) : 0}%"></i></div>`
      + rows.map((x) => `<div class="mrow"><span class="${x.online ? 'dotg' : 'dotx'}">&#9679;</span><span class="n">${esc(x.name)}</span><small>${x[r]} / ${total}</small></div>`).join('');
  }
  function renderStand() {
    $('stand').innerHTML = st.standings.length ? '<table class="sbt" style="width:100%;font-size:14px;border-collapse:collapse"><tr><th align="left">#</th><th align="left">Trainer</th><th align="right">Correct</th><th align="right">Points</th></tr>' + st.standings.map((x) => `<tr><td>${x.rank}</td><td><b>${esc(x.name)}</b></td><td align="right">${x.correct}</td><td align="right"><b>${x.points.toLocaleString('en-US')}</b></td></tr>`).join('') + '</table>' : '<p class="hint">No one has joined yet.</p>';
  }
  function renderRoster() {
    const html = st.roster.length ? st.roster.map((x) => `<div class="mrow"><span class="${x.online ? 'dotg' : 'dotx'}">&#9679;</span><span class="n">${esc(x.name)}</span><small>${x.correct} correct</small><button class="gh" data-kick="${x.id}" style="padding:4px 10px;font-size:12px">Remove</button></div>`).join('') : '<p class="hint">Waiting for trainers to join with your link.</p>';
    const box = $('roster'); if (box._h === html) return; box._h = html; box.innerHTML = html;
    box.querySelectorAll('[data-kick]').forEach((b) => { b.onclick = () => { if (confirm('Remove this trainer from the game?')) send({ action: 'kick', playerId: b.getAttribute('data-kick') }); }; });
  }

  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('link').value); } catch (e) { $('link').select(); document.execCommand('copy'); } $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1600); };
  $('prev').onclick = () => send({ action: 'scene', n: st.scene - 1 }); $('next').onclick = () => send({ action: 'scene', n: st.scene + 1 });
  $('open').onclick = () => window.open('/present.html?g=' + code, 'gs-present', 'width=1280,height=720');
  $('tstart').onclick = () => send({ action: 'timer', op: st.timer.running ? 'pause' : 'start' });
  $('treset').onclick = () => send({ action: 'timer', op: 'reset' }); $('tplus').onclick = () => send({ action: 'timer', op: 'plus' }); $('tclose').onclick = () => send({ action: 'timer', op: 'close' });
  $('resetall').onclick = () => { if (confirm('Reset the game? This clears all answers and scores and returns to slide 1. Trainers stay.')) send({ action: 'reset' }); };
  document.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || !st) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); send({ action: 'scene', n: st.scene + 1 }); } else if (e.key === 'ArrowLeft') { e.preventDefault(); send({ action: 'scene', n: st.scene - 1 }); }
  });
})();
