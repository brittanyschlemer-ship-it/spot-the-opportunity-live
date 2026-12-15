(function () {
  'use strict';
  const esc = GS.esc;
  const app = document.getElementById('app'), toastEl = document.getElementById('toast');
  const pm = location.pathname.match(/^\/g\/([A-Za-z0-9]{4,10})/);
  const code = ((pm && pm[1]) || new URLSearchParams(location.search).get('g') || '').toUpperCase();
  const KEY = 'gs-player-' + code;
  const $ = (id) => document.getElementById(id);
  let st = null, conn = null, built = null, status = 'connecting', notFound = false, kicked = false, toastT = null;
  let sel = null, pending = false;           // current selection for the question on screen
  const FACTS = ['Mostly crowns and fillings', 'An anterior crown patient is coming in two weeks, and they grind their teeth', 'About eight hygiene visits this week', 'Two crown patients are scheduled five weeks out', 'The doctor is on vacation next week'];
  const toast = (t) => { toastEl.textContent = t; toastEl.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { toastEl.style.display = 'none'; }, 3000); };

  // ---------------- home (no code in the URL) ----------------
  if (!code) {
    app.innerHTML = `<div class="wrap hero"><span class="pill">DANDY TRAINING OPS</span><h1>Spot the Opportunity</h1><p class="muted">The Launch Trainer Gameshow. Your facilitator will send you a link. Or enter the game code here.</p>
      <div class="card"><label class="f" for="gc">Game code</label><div class="row"><input id="gc" type="text" maxlength="8" autocapitalize="characters" autocomplete="off" placeholder="ABC123" style="text-transform:uppercase;letter-spacing:4px;font-weight:700"><button id="go" class="alt">Join</button></div></div>
      <div class="card mint"><h3>FACILITATOR?</h3><p style="margin:0 0 10px">Start a new game and get a link to send to your trainers.</p><button id="mk">Host a new game</button><p id="mkerr" class="no"></p></div></div>`;
    $('go').onclick = () => { const c = $('gc').value.trim().toUpperCase(); if (c.length >= 4) location.href = '/g/' + c; };
    $('gc').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('go').click(); });
    $('mk').onclick = async () => {
      $('mk').disabled = true;
      try { const r = await fetch('/api/games', { method: 'POST' }); const j = await r.json(); if (!r.ok) throw new Error(j.error || 'Could not create a game.'); localStorage.setItem('gs-host-' + j.code, j.hostToken); location.href = '/host.html?g=' + j.code; }
      catch (e) { $('mkerr').textContent = e.message; $('mk').disabled = false; }
    };
    return;
  }

  // ---------------- connection ----------------
  conn = GS.connect({
    hello: () => ({ t: 'hello', role: 'player', code, playerToken: localStorage.getItem(KEY) || undefined }),
    onStatus: (s) => { status = s; paintConn(); },
    onMsg: (m) => {
      if (m.t === 'state') { st = m; notFound = false; kicked = false; render(); }
      else if (m.t === 'nogame') { notFound = true; render(); }
      else if (m.t === 'joined') localStorage.setItem(KEY, m.playerToken);
      else if (m.t === 'kicked') { localStorage.removeItem(KEY); kicked = true; st = null; render(); }
      else if (m.t === 'recorded') { pending = false; sel = null; }
      else if (m.t === 'rejected') { pending = false; if (m.reason === 'closed') toast('Time is up. That round is closed.'); else if (m.reason !== 'wrong_question') toast('That answer could not be saved.'); if (st) { built = null; render(); } }
      else if (m.t === 'error') { if (['name', 'taken', 'full'].includes(m.code)) { const e = $('jerr'); if (e) e.textContent = m.error; } else toast(m.error || 'Something went wrong.'); }
    }
  });
  function paintConn() { let e = $('conn'); if (status !== 'online' && st) { if (!e) { e = document.createElement('div'); e.id = 'conn'; e.className = 'conn'; e.textContent = 'Reconnecting\u2026'; document.body.appendChild(e); } } else if (e) e.remove(); }

  // ---------------- timer bar ----------------
  const live = () => st && st.timer.running && GS.now() < st.timer.endsAt;
  function timerBar() {
    const t = st.timer; if (!t.duration) return '';
    const rem = GS.remaining(t), o = live();
    const cls = o ? (rem <= 10000 ? 'warn' : '') : (rem === 0 && !t.running ? 'done' : 'idle');
    const label = o ? 'Go! Right and fast earns the most.' : (rem === 0 && !t.running ? 'Time is up.' : 'Waiting for the facilitator to start the timer.');
    return `<div class="timer ${cls}"><b>${rem === 0 && !t.running ? 'TIME!' : GS.fmt(rem)}</b><span>${label}</span></div>`;
  }
  function paintTimer() { const tb = $('timerbar'); if (!tb || !st) return; const h = timerBar(); if (tb._h !== h) { tb.innerHTML = h; tb._h = h; } }
  setInterval(paintTimer, 250);

  // ---------------- render dispatch ----------------
  function render() {
    paintConn();
    if (notFound) return shell('<div class="wrap hero"><h1>Game not found</h1><p class="muted">Check the link with your facilitator.</p></div>');
    if (kicked) return shell('<div class="wrap hero"><h1>You were removed</h1><p class="muted">Ask your facilitator if this was a mistake.</p></div>');
    if (!st) return shell('<div class="wrap hero"><h1>Connecting\u2026</h1></div>');
    if (!st.me) { if (built !== 'join') { built = 'join'; app.innerHTML = joinHtml(); bindJoin(); } return; }
    const key = ['g', st.scene, st.cur ? st.cur.q.id : (st.rinfo ? (st.rinfo.answered >= st.rinfo.total ? 'done' : st.rinfo.open ? 'open' : st.timer.left === 0 && !st.timer.running && st.timer.duration ? 'over' : 'wait') : 'x'), st.joined >= 0 && st.scene <= 2 ? st.joined : ''].join(':');
    if (built !== key) { built = key; sel = null; pending = false; app.innerHTML = `<div class="top"><span class="brand">Spot the Opportunity</span><span class="tag">${esc(st.me.name)}</span></div><div id="timerbar"></div><div class="wrap" id="body">${sceneHtml()}</div>${st.cur ? '<div class="lockbar"><button id="lock" class="alt block" disabled>Lock in my answer</button></div>' : ''}`; bindScene(); }
    paintTimer();
  }
  function shell(html) { built = null; app.innerHTML = html; }

  // ---------------- join ----------------
  const joinHtml = () => `<div class="wrap hero"><span class="pill">SPOT THE OPPORTUNITY</span><h1>Join the gameshow</h1><p class="muted">Everyone plays in the same room, on their own device. Enter your name so the group can see the final leaderboard.</p>
    <div class="card"><label class="f" for="nm">Your name</label><input id="nm" type="text" maxlength="24" autocomplete="given-name" placeholder="First name and last initial"><button id="jn" class="alt block" style="margin-top:12px">Join</button><p id="jerr" class="no"></p></div></div>`;
  function bindJoin() {
    const go = () => { const v = $('nm').value.trim(); if (!v) { $('jerr').textContent = 'Enter your name to join.'; return; } conn.send({ t: 'join', name: v }); };
    $('jn').onclick = go; $('nm').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); setTimeout(() => $('nm').focus(), 60);
  }

  // ---------------- scenes ----------------
  function sceneHtml() {
    const s = st.scene;
    if (st.rinfo) return taskHtml();
    switch (s) {
      case 0: return `<h1>Welcome, ${esc(st.me.name)}!</h1><div class="card dk"><h3>THE LAUNCH TRAINER GAMESHOW</h3><p class="big" style="margin:6px 0">Three rounds. One practice. Everyone answers on their own. Most points wins.</p></div><p class="muted">${st.joined} in the room. Waiting for the facilitator to start. Keep this page open.</p>`;
      case 1: return `<h2>How to play</h2><div class="card mint"><p><b>1. Answer.</b> Every question has answer choices. Tap one, then press <b>Lock in</b>. Answers are final.</p><p><b>2. Be right, and quick.</b> 1,000 points for each correct answer, plus up to 500 for speed.</p><p style="margin:0"><b>3. Scores stay hidden</b> until the final leaderboard. After each round you will see the right answers.</p></div>`;
      case 2: return `<h2>Meet Lakeside Family Dental</h2><div class="card mint"><h3>WHAT YOU LEARNED IN DISCOVERY</h3><ul style="margin:0 0 0 18px">${FACTS.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div><div class="card dk"><h3>THE PRACTICE SAYS</h3><p class="quote" style="margin:0">\u201cWe don\u2019t have patients.\u201d</p></div><p class="muted">Would you stop there, or keep looking?</p>`;
      case 4: return resultsHtml('r1', 'Round 1 answers');
      case 5: return recapHtml(['r1'], 'Round 1: how the room did');
      case 8: return resultsHtml('r2b', 'Commitment or promise?');
      case 9: return resultsHtml('r2', 'Round 2: the correct plan');
      case 10: return recapHtml(['r2', 'r2b'], 'Round 2: how the room did');
      case 12: return resultsHtml('r3', 'Round 3 answers');
      case 13: return finalHtml();
      case 14: return `<h2>Take this to your next launch</h2>${[['Discover first', 'Understand why there are \u201cno patients\u201d before you suggest anything.'], ['Identify opportunities', 'Schedule, hygiene, open plans, patients who could come in sooner, other product lines.'], ['Secure commitments', 'Live patients first, scanning habit second. Patient, procedure, owner, date.'], ['Apply AAA', 'Align, Ask, Assure when they keep hesitating.'], ['Recap owners and dates', 'Say it back and set the next touchpoint.']].map((t, i) => `<div class="card mint"><div class="clue" style="display:flex;gap:10px;margin:0"><span class="num">${i + 1}</span><span><b>${esc(t[0])}</b><br>${esc(t[1])}</span></div></div>`).join('')}`;
    }
    return '';
  }
  const ROUND_TITLE = { r1: 'Round 1: Find the hidden opportunities', r2: 'Round 2: Build the five-case plan', r2b: 'Round 2: Commitment or just a promise?', r3: 'Round 3: The curveball' };
  function taskHtml() {
    const ri = st.rinfo;
    const head = `<h2>${ROUND_TITLE[ri.round]}</h2>`;
    if (st.cur) return questionHtml(st.cur);
    if (ri.answered >= ri.total) return head + `<div class="card lime"><b>All ${ri.total} answers are in.</b> Nice work. Waiting for the rest of the room. Answers and scores come later.</div>${ri.round === 'r1' ? scnHtml() : ''}`;
    if (!ri.open && st.timer.duration && st.timer.left === 0 && !st.timer.running) return head + `<div class="card"><b>Time is up.</b> You answered ${ri.answered} of ${ri.total}. The right answers come next.</div>`;
    return head + `<div class="card mint"><b>Get ready.</b> The facilitator will start the timer. You will answer ${ri.total} question${ri.total > 1 ? 's' : ''}, one at a time. Tap an answer, then lock it in.</div>${ri.round === 'r1' ? scnHtml() : ''}`;
  }
  const planHtml = (text) => text.split('\n').map((l) => { const x = l.replace(/^\d+\.\s*/, '').split(' \u00b7 '); return `<div class="pr"><b>${esc(x[0])}</b><div>${esc(x[1] || '')}<br><span class="muted">Owner:</span> ${esc(x[2] || '')} \u00b7 <span class="muted">Date:</span> ${esc(x[3] || '')}</div></div>`; }).join('');
  const scnHtml = () => `<div class="scn"><b>LAKESIDE FAMILY DENTAL</b><ul>${FACTS.map((f) => `<li>${esc(f)}</li>`).join('')}</ul></div>`;
  function questionHtml(c) {
    const q = c.q, pct = Math.round(100 * c.index / c.total);
    let h = `<p class="small muted" style="margin:14px 0 0"><b>Question ${c.index + 1} of ${c.total}</b></p><div class="prog"><i style="width:${pct}%"></i></div>`;
    if (q.scenario) h += scnHtml();
    else if (q.context && q.context.length) h += `<div class="ctx">${q.context.map((x) => `<p>${esc(x)}</p>`).join('')}</div>`;
    h += `<div class="qtext">${esc(q.text)}</div>`;
    if (q.type === 'order') h += `<p class="small muted">Tap the steps in the order you would use them. Tap a placed step to remove it.</p><div id="slots"></div><div id="pool"></div>`;
    else h += q.options.map((o, i) => `<button class="opt ${q.plan ? 'plan' : ''}" data-o="${o.id}" data-txt="${esc(o.text)}"><span class="l">${'ABCD'[i]}</span><span>${q.plan ? planHtml(o.text) : esc(o.text)}</span></button>`).join('');
    return h + '<div style="height:90px"></div>';
  }

  // ---------------- interaction for the question on screen ----------------
  function bindScene() {
    const lock = $('lock'); if (!lock || !st.cur) return;
    const c = st.cur, q = c.q;
    const setLock = () => { lock.disabled = pending || (q.type === 'order' ? !(sel && sel.length === q.options.length) : !sel) || !live(); };
    if (q.type === 'order') {
      sel = [];
      const draw = () => {
        $('slots').innerHTML = q.options.map((_, i) => { const id = sel[i], o = id && q.options.find((x) => x.id === id); return `<div class="slot ${o ? 'f' : ''}" ${o ? `data-rm="${i}"` : ''}><span class="n">${i + 1}</span><span>${o ? esc(o.text) : 'Tap a step below'}</span></div>`; }).join('');
        $('pool').innerHTML = q.options.filter((o) => !sel.includes(o.id)).map((o) => `<button class="opt" data-add="${o.id}"><span>${esc(o.text)}</span></button>`).join('');
        $('pool').querySelectorAll('[data-add]').forEach((b) => { b.onclick = () => { sel.push(b.getAttribute('data-add')); draw(); setLock(); }; });
        $('slots').querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { sel.splice(Number(b.getAttribute('data-rm')), 1); draw(); setLock(); }; });
      };
      draw();
    } else {
      document.querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => { sel = b.getAttribute('data-o'); document.querySelectorAll('[data-o]').forEach((x) => x.classList.toggle('on', x === b)); setLock(); }; });
    }
    lock.onclick = () => { if (lock.disabled) return; pending = true; lock.disabled = true; lock.textContent = 'Locked in\u2026'; conn.send({ t: 'answer', round: c.round, qid: q.id, choice: sel }); };
    setLock(); const iv = setInterval(() => { if (!$('lock')) return clearInterval(iv); setLock(); }, 400);
  }

  // ---------------- reveals ----------------
  function resultsHtml(r, title) {
    const items = (st.revealed && st.revealed[r]) || [], res = (st.results && st.results[r]) || [];
    const right = res.filter((x) => x.ok).length;
    return `<h2>${esc(title)}</h2><div class="card lime"><b>You got ${right} of ${items.length} right.</b> <span class="small">Scores are revealed at the end.</span></div>` + items.map((it, i) => {
      const mine = res[i], ok = mine && mine.ok, ans = mine && mine.mine;
      const youTxt = Array.isArray(ans) ? ans.join(' \u2192 ') : ans;
      return `<div class="res ${ok ? 'good' : 'bad'}"><span class="m ${ok ? 'ok' : 'no'}">${ok ? '\u2713' : '\u2715'}</span><div><b>${esc(it.text)}</b>${youTxt ? `<div class="small"><span class="muted">You:</span> ${esc(youTxt)}</div>` : '<div class="small muted">No answer</div>'}${ok ? '' : `<div class="small"><span class="ok">Best answer:</span> <span style="white-space:pre-line">${esc(it.correct)}</span></div>`}<div class="small muted" style="margin-top:4px">${esc(it.why)}</div></div></div>`;
    }).join('');
  }
  function recapHtml(rs, title) {
    const items = rs.flatMap((r) => (st.revealed && st.revealed[r]) || []);
    return `<h2>${esc(title)}</h2><p class="muted">Share of trainers who got each question right.</p><div class="card">${items.map((x) => `<div class="small" style="margin-top:8px"><b>${esc(x.short)}</b></div><div class="bar2"><div class="t"><i style="width:${x.pct || 0}%"></i></div><b>${x.pct == null ? '\u2013' : x.pct + '%'}</b></div>`).join('')}</div>`;
  }
  function finalHtml() {
    const r = st.result, f = st.final || [];
    const ms = (v) => (v == null ? '\u2013' : (v / 1000).toFixed(1) + 's');
    return `<h2>Final results</h2>${r ? `<div class="card dk bigscore"><h3>YOU FINISHED</h3><div class="n" style="color:#B7E65A">#${r.rank}</div><p style="margin:6px 0 0">of ${r.of} \u00b7 ${r.points.toLocaleString('en-US')} points</p><p class="small" style="margin:4px 0 0;color:#C9D8CF">${r.correct} correct \u00b7 average ${ms(r.avgMs)} per answer</p></div>` : ''}
      <div class="card"><h3>TOP OF THE LEADERBOARD</h3>${f.map((x) => `<div class="lb ${st.me && x.name === st.me.name ? 'me' : ''}"><b class="r">${x.rank}</b><span class="nm">${esc(x.name)}</span><span class="small muted">${x.correct} correct</span><b>${x.points.toLocaleString('en-US')}</b></div>`).join('')}</div>`;
  }
  render();
})();
