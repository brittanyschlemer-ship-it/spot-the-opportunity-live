(function () {
  'use strict';
  const D = window.GAME_DATA, esc = GS.esc;
  const app = document.getElementById('app'), toastEl = document.getElementById('toast');
  const pm = location.pathname.match(/^\/g\/([A-Za-z0-9]{4,10})/);
  const code = ((pm && pm[1]) || new URLSearchParams(location.search).get('g') || '').toUpperCase();
  const KEY = 'gs-player-' + code;
  let st = null, conn = null, built = null, choosing = false, local = {}, status = 'connecting', notFound = false, kicked = false, timerT = null;

  const toast = (t) => { toastEl.textContent = t; toastEl.style.display = 'block'; clearTimeout(timerT); timerT = setTimeout(() => { toastEl.style.display = 'none'; }, 2800); };
  const $ = (id) => document.getElementById(id);
  const TEAMCLR = ['t0', 't1', 't2'];

  // ---------------- home (no code) ----------------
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
      else if (m.t === 'saved') { const e = $('saved'); if (e) { e.textContent = 'Saved \u2713'; clearTimeout(e._t); e._t = setTimeout(() => { e.textContent = ''; }, 1500); } }
      else if (m.t === 'rejected') { if (m.reason === 'closed') toast('The round is closed. Time is up or the host has not started it.'); else if (m.reason === 'not_captain') toast('Only your captain can type. Tap "Take over as captain" to switch.'); }
      else if (m.t === 'error') toast(m.error || 'Something went wrong.');
    }
  });
  function paintConn() { let e = $('conn'); if (status !== 'online' && st) { if (!e) { e = document.createElement('div'); e.id = 'conn'; e.className = 'conn'; e.textContent = 'Reconnecting\u2026'; document.body.appendChild(e); } } else if (e) e.remove(); }
  const open = () => st && st.timer.running && GS.now() < st.timer.endsAt;

  // ---------------- render dispatch ----------------
  function render() {
    paintConn();
    if (notFound) return shell('<div class="wrap hero"><h1>Game not found</h1><p class="muted">Check the link with your facilitator.</p></div>');
    if (kicked) return shell('<div class="wrap hero"><h1>You were removed</h1><p class="muted">Ask your facilitator if this was a mistake.</p></div>');
    if (!st) return shell('<div class="wrap hero"><h1>Connecting\u2026</h1></div>');
    if (!st.me) return screen('join', joinHtml, bindJoin);
    if (st.me.teamId == null || choosing) return screen('team', teamHtml, bindTeam);
    const team = st.teams[st.me.teamId];
    const key = ['g', st.scene, st.me.teamId, st.me.captain ? 'c' : 'v', st.teamCount].join(':');
    if (built !== key) { built = key; local = {}; app.innerHTML = frame(team) + '<div class="wrap" id="body">' + sceneHtml(team) + '</div>'; bindScene(team); }
    updateDynamic(team);
  }
  function shell(html) { built = null; app.innerHTML = html; }
  function screen(k, htmlFn, bind) {
    if (built !== k) { built = k; app.innerHTML = htmlFn(); bind(); return; }
    if (k === 'team') {   // update member lists in place so a tap never lands on a replaced button
      st.teams.forEach((t) => { const b = document.querySelector('[data-t="' + t.id + '"]'); if (!b) return; const h = teamBtnInner(t); if (b._h !== h) { b.innerHTML = h; b._h = h; } });
    }
  }

  // ---------------- join + team ----------------
  const joinHtml = () => `<div class="wrap hero"><span class="pill">SPOT THE OPPORTUNITY</span><h1>Join the gameshow</h1><p class="muted">Enter your name so your team knows who you are.</p>
    <div class="card"><label class="f" for="nm">Your name</label><input id="nm" type="text" maxlength="24" autocomplete="given-name" placeholder="First name"><button id="jn" class="alt block" style="margin-top:12px">Join</button><p id="jerr" class="no"></p></div></div>`;
  function bindJoin() {
    const go = () => { const v = $('nm').value.trim(); if (!v) { $('jerr').textContent = 'Enter your name to join.'; return; } conn.send({ t: 'join', name: v }); };
    $('jn').onclick = go; $('nm').addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); }); setTimeout(() => $('nm').focus(), 60);
  }
  const teamHtml = () => `<div class="wrap hero"><span class="pill">HI ${esc(st.me.name.toUpperCase())}</span><h1>Pick your team</h1><p class="muted">Sit with your teammates, then tap your team. The first person on a team becomes captain and does the typing. Everyone else watches the answers live and helps decide.</p>
    ${st.teams.map((t) => `<button class="teamb ${TEAMCLR[t.id]}" data-t="${t.id}">${teamBtnInner(t)}</button>`).join('')}</div>`;
  const teamBtnInner = (t) => `<span>${esc(t.name)}<small>${t.members.length ? t.members.map((m) => esc(m.name)).join(', ') : 'No one yet'}</small></span><span>${t.members.length}</span>`;
  function bindTeam() { document.querySelectorAll('[data-t]').forEach((b) => { b.onclick = () => { choosing = false; conn.send({ t: 'team', teamId: Number(b.getAttribute('data-t')) }); built = null; render(); }; }); }

  // ---------------- game frame ----------------
  function frame(team) {
    const canSwitch = st.scene <= 2;
    return `<div class="top"><span class="brand">Spot the Opportunity</span><span class="tag ${st.me.captain ? 'cap' : ''}" id="teamtag">${esc(team.name)}${st.me.captain ? ' \u00b7 captain' : ''}</span>${canSwitch ? '<button class="link" id="chg">Change team</button>' : ''}</div><div id="timerbar"></div>`;
  }
  function timerBar() {
    const t = st.timer; if (!t.duration) return '';
    const rem = GS.remaining(t); const o = t.running && rem > 0;
    const cls = o ? (rem <= 10000 ? 'warn' : '') : (rem === 0 ? 'done' : 'idle');
    const label = o ? 'Round open. Your captain types.' : (rem === 0 ? 'Time is up. Answers are locked.' : 'Waiting for the facilitator to start the timer.');
    return `<div class="timer ${cls}" id="timerbox"><b id="tnum">${rem === 0 && !t.running ? 'TIME!' : GS.fmt(rem)}</b><span>${label}</span></div>`;
  }

  // ---------------- scenes ----------------
  function sceneHtml(team) {
    const s = st.scene, cap = st.me.captain;
    const capBar = () => (cap ? '<p class="small"><b>You are the captain.</b> Type for your team. Answers save automatically. <span class="saved" id="saved"></span></p>'
      : `<p class="small"><b>Your captain is typing.</b> Watch the live answers below and talk it through. <button class="gh" id="takeover" style="min-height:36px;padding:6px 12px;font-size:14px">Take over as captain</button></p>`);
    switch (s) {
      case 0: return `<h1>Welcome, ${esc(st.me.name)}!</h1><div class="card dk"><h3>THE LAUNCH TRAINER GAMESHOW</h3><p class="big" style="margin:6px 0">Three rounds. One practice. Highest team score wins.</p></div><p class="muted">Waiting for the facilitator to start. Keep this page open.</p>${teamStrip()}`;
      case 1: return `<h2>How to play</h2><div class="card mint"><p><b>1. Form teams.</b> Talk as a team. Your captain types the final answer.</p><p><b>2. Beat the clock.</b> The timer starts when your facilitator presses start. Answers lock at zero.</p><p style="margin:0"><b>3. Score points.</b></p><ul style="margin:6px 0 0 18px"><li>+2 each hidden opportunity</li><li>+3 each realistic case commitment</li><li>+2 each promise you catch</li><li>+3 for using Align, Ask, Assure</li><li>+3 for a clear next touchpoint</li></ul></div>`;
      case 2: return `<h2>Meet Lakeside Family Dental</h2><div class="card mint"><h3>WHAT YOU LEARNED IN DISCOVERY</h3><ul style="margin:0 0 0 18px"><li>Mostly crowns and fillings</li><li>An anterior crown patient is coming in two weeks, and they grind their teeth</li><li>About eight hygiene visits this week</li><li>Two crown patients are scheduled five weeks out</li><li>The doctor is on vacation next week</li></ul></div><div class="card dk"><h3>THE PRACTICE SAYS</h3><p class="quote" style="margin:0">\u201cWe don\u2019t have patients.\u201d</p></div><p class="muted">Would you stop there, or keep looking?</p>`;
      case 3: return `<h2>Round 1: Find the hidden opportunities</h2><p>List every opportunity you would explore before accepting \u201cwe don\u2019t have patients.\u201d <b>+2 each.</b></p>
        ${capBar()}
        <div class="card"><h3>YOUR TEAM\u2019S OPPORTUNITIES</h3>${cap ? '<div class="row"><input id="r1in" type="text" maxlength="140" placeholder="Type one opportunity" class="cap-in"><button id="r1add" class="alt cap-in">Add</button></div>' : ''}<ol class="items" id="r1list"></ol></div>
        <details class="card mint"><summary style="font-weight:700;cursor:pointer;min-height:36px">Need a nudge? Show the 6 clue questions</summary>${D.clues.map((c, i) => `<div class="clue"><span class="num">${i + 1}</span><span>${esc(c)}</span></div>`).join('')}</details>`;
      case 4: return r1Reveal();
      case 5: case 10: case 13: return scoreboard();
      case 6: return `<h2>Round 2: Build the five-case plan</h2><p>Turn your opportunities into <b>five confirmed commitments.</b> Each needs a patient or opportunity, a procedure, an owner and a date. <b>+3 each.</b></p><div class="card mint small"><b>Keep separate:</b> scanning habits do not count toward the five. <b>Finish with</b> your next touchpoint (+3).</div>${capBar()}<div id="r2form"></div>`;
      case 7: return `<h2>Commitment or just a promise?</h2><p>Tap every statement that is <b>NOT</b> a real commitment. <b>+2 each caught.</b></p>${capBar()}<div id="r2bform"></div>`;
      case 8: return r2bReveal();
      case 9: return r2Reveal();
      case 11: return `<h2>Round 3: The curveball</h2><div class="card dk"><p class="quote" style="margin:0">\u201cHonestly, we\u2019re just too busy right now. Maybe we can revisit this next month.\u201d</p></div><p>Write what you would <b>say</b> for each step, then finish with a specific next step (a name, an owner or a date).</p>${capBar()}<div id="r3form"></div>`;
      case 12: return r3Reveal();
      case 14: return `<h2>What to take to your next launch</h2>${D.tk.map((t, i) => `<div class="card mint"><div class="clue" style="margin:0"><span class="num">${i + 1}</span><span><b>${esc(t[0])}</b><br>${esc(t[1])}</span></div></div>`).join('')}<div class="card dk"><b style="color:#B7E65A">Your next launch:</b> discover first, use Align\u2013Ask\u2013Assure when they hesitate, and recap every commitment.</div>`;
    }
    return '';
  }
  function teamStrip() {
    return `<div class="card"><h3>YOUR TEAM</h3><p style="margin:0"><b>${esc(st.teams[st.me.teamId].name)}</b>: ${st.teams[st.me.teamId].members.map((m) => `<span><span class="dot ${m.online ? 'on' : ''}"></span>${esc(m.name)}${m.captain ? ' (captain)' : ''}</span>`).join(', ')}</p></div>`;
  }

  // ---------------- captain inputs ----------------
  function bindScene(team) {
    const ch = $('chg'); if (ch) ch.onclick = () => { choosing = true; built = null; render(); };
    const to = $('takeover'); if (to) to.onclick = () => conn.send({ t: 'captain' });
    if (!st.me.captain) return;
    const send = (kind, data) => conn.send({ t: 'answer', kind, data });
    const debounced = (fn) => { let t; return () => { clearTimeout(t); t = setTimeout(fn, 280); }; };
    const mine = st.mine.answers;
    if (st.scene === 3) {
      local.items = mine.r1.items.slice();
      const add = () => { const v = $('r1in').value.trim(); if (!v || local.items.length >= 15) return; local.items.push(v); $('r1in').value = ''; send('r1', { items: local.items }); drawItems(); $('r1in').focus(); };
      $('r1add').onclick = add; $('r1in').addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
      drawItems = () => { $('r1list').innerHTML = local.items.map((x, i) => `<li>${esc(x)} <button data-rm="${i}" class="cap-in" aria-label="Remove ${esc(x)}">remove</button></li>`).join(''); $('r1list').querySelectorAll('[data-rm]').forEach((b) => { b.onclick = () => { local.items.splice(Number(b.getAttribute('data-rm')), 1); send('r1', { items: local.items }); drawItems(); }; }); lockInputs(); };
      drawItems();
    } else if (st.scene === 6) {
      local.rows = mine.r2.rows.map((r) => Object.assign({}, r)); local.touch = mine.r2.touch;
      $('r2form').innerHTML = local.rows.map((r, i) => `<div class="rowc"><small>COMMITMENT ${i + 1}</small><label class="f" style="margin-top:6px">Patient / opportunity</label><input type="text" class="cap-in" data-r="${i}" data-k="p" maxlength="90" value="${esc(r.p)}"><div class="g2"><div><label class="f">Procedure</label><input type="text" class="cap-in" data-r="${i}" data-k="proc" maxlength="90" value="${esc(r.proc)}"></div><div><label class="f">Owner</label><input type="text" class="cap-in" data-r="${i}" data-k="owner" maxlength="60" value="${esc(r.owner)}"></div></div><label class="f">Date</label><input type="text" class="cap-in" data-r="${i}" data-k="date" maxlength="40" value="${esc(r.date)}" placeholder="e.g. Friday"></div>`).join('')
        + `<div class="rowc"><small>YOUR NEXT TOUCHPOINT (+3)</small><input type="text" class="cap-in" id="touch" maxlength="200" value="${esc(local.touch)}" placeholder="Who does what, and when?" style="margin-top:6px"></div>`;
      const go = debounced(() => send('r2', { rows: local.rows, touch: local.touch }));
      $('r2form').querySelectorAll('[data-r]').forEach((inp) => inp.addEventListener('input', () => { local.rows[Number(inp.getAttribute('data-r'))][inp.getAttribute('data-k')] = inp.value; go(); }));
      $('touch').addEventListener('input', () => { local.touch = $('touch').value; go(); });
      lockInputs();
    } else if (st.scene === 7) {
      local.picks = mine.r2b.picks.slice(); drawPicks(true);
    } else if (st.scene === 11) {
      local.r3 = Object.assign({}, mine.r3);
      const f = [['align', 'Align', 'Acknowledge the concern without dismissing it.'], ['ask', 'Ask', 'Reopen the conversation and find what is holding them back.'], ['assure', 'Assure', 'Reinforce your support and make the next step manageable.'], ['next', 'Your specific next step', 'A name, an owner or a date.']];
      $('r3form').innerHTML = f.map((x) => `<label class="f" for="r3${x[0]}">${x[1]} <span class="muted small">${x[2]}</span></label><textarea id="r3${x[0]}" class="cap-in" maxlength="400">${esc(local.r3[x[0]])}</textarea>`).join('');
      const go = debounced(() => send('r3', local.r3));
      f.forEach((x) => $('r3' + x[0]).addEventListener('input', () => { local.r3[x[0]] = $('r3' + x[0]).value; go(); }));
      lockInputs();
    }
    function drawPicks() {
      $('r2bform').innerHTML = D.stm.map((t, i) => `<button class="pickc ${local.picks.includes(i + 1) ? 'on' : ''} cap-in" data-p="${i + 1}"><span class="num">${i + 1}</span><span>${esc(t)}</span><span class="tick">${local.picks.includes(i + 1) ? 'NOT a commitment' : ''}</span></button>`).join('');
      $('r2bform').querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => { const n = Number(b.getAttribute('data-p')); local.picks = local.picks.includes(n) ? local.picks.filter((x) => x !== n) : local.picks.concat(n); send('r2b', { picks: local.picks }); drawPicks(); }; });
      lockInputs();
    }
    window.__drawPicks = drawPicks;
  }
  let drawItems = () => {};
  function lockInputs() { const o = open(); document.querySelectorAll('.cap-in').forEach((e) => { e.disabled = !o; }); }

  // ---------------- live updates ----------------
  function updateDynamic(team) {
    const tb = $('timerbar'); if (tb) { const h = timerBar(); if (tb._h !== h) { tb.innerHTML = h; tb._h = h; } }
    const tag = $('teamtag'); if (tag) tag.textContent = team.name + (st.me.captain ? ' \u00b7 captain' : '');
    lockInputs();
    if (st.me.captain) return;
    const s = st.scene, a = st.mine.answers;
    if (s === 3) { const l = $('r1list'); if (l) l.innerHTML = a.r1.items.length ? a.r1.items.map((x) => `<li>${esc(x)}</li>`).join('') : '<li class="muted">Nothing yet</li>'; }
    else if (s === 6) { const f = $('r2form'); if (f) f.innerHTML = a.r2.rows.map((r, i) => `<div class="rowc"><small>COMMITMENT ${i + 1}</small><div>${esc(r.p) || '<span class="muted">\u2026</span>'}</div><div class="small muted">${esc(r.proc)} \u00b7 ${esc(r.owner)} \u00b7 ${esc(r.date)}</div></div>`).join('') + `<div class="rowc"><small>NEXT TOUCHPOINT</small><div>${esc(a.r2.touch) || '<span class="muted">\u2026</span>'}</div></div>`; }
    else if (s === 7) { const f = $('r2bform'); if (f) f.innerHTML = D.stm.map((t, i) => `<div class="pickc ${a.r2b.picks.includes(i + 1) ? 'on' : ''}"><span class="num">${i + 1}</span><span>${esc(t)}</span><span class="tick">${a.r2b.picks.includes(i + 1) ? 'NOT a commitment' : ''}</span></div>`).join(''); }
    else if (s === 11) { const f = $('r3form'); if (f) f.innerHTML = [['align', 'Align'], ['ask', 'Ask'], ['assure', 'Assure'], ['next', 'Next step']].map((x) => `<div class="rowc"><small>${x[1].toUpperCase()}</small><div>${esc(a.r3[x[0]]) || '<span class="muted">\u2026</span>'}</div></div>`).join(''); }
  }
  setInterval(() => { if (!st) return; const tb = $('timerbar'); if (tb && st.timer.duration) { const h = timerBar(); if (tb._h !== h) { tb.innerHTML = h; tb._h = h; } } lockInputs(); }, 250);

  // ---------------- reveals ----------------
  function r1Reveal() {
    const aw = (st.mine.awards.r1 || []), a = st.mine.answers.r1.items;
    return `<h2>Round 1 answers</h2><div class="card lime"><b>Your team found ${aw.length} of 7 \u2192 +${aw.length * 2}</b></div>
      <div class="card"><h3>THE HIDDEN OPPORTUNITIES</h3>${D.opps.map((o, i) => `<div class="clue"><span class="${aw.includes(i) ? 'ok' : 'muted'}">${aw.includes(i) ? '\u2713' : '\u2022'}</span><span><b>${esc(o[0])}</b><br><span class="small muted">${esc(o[1])}</span></span></div>`).join('')}</div>
      <div class="card mint"><h3>YOUR TEAM\u2019S LIST</h3>${a.length ? '<ol class="items">' + a.map((x) => `<li>${esc(x)}</li>`).join('') + '</ol>' : '<span class="muted">Nothing submitted</span>'}</div>`;
  }
  function r2bReveal() {
    const picks = st.mine.answers.r2b.picks, notC = [1, 3, 5, 6];
    return `<h2>Commitment or promise?</h2><div class="card lime"><b>Your team caught ${st.mine.caught} of 4 \u2192 +${st.mine.caught * 2}</b></div>${D.cp.map((r, i) => { const n = i + 1, isNot = notC.includes(n), flagged = picks.includes(n); const cls = isNot ? (flagged ? 'good' : 'bad') : (flagged ? 'bad' : ''); return `<div class="pickc ${cls}"><span class="num">${n}</span><span>${esc(D.stm[i])}<br><span class="small muted"><b>${esc(r[0])}.</b> ${esc(r[2])}</span></span><span class="tick" style="color:#003B33">${flagged ? 'you: not a commitment' : ''}</span></div>`; }).join('')}`;
  }
  function r2Reveal() {
    const aw = st.mine.awards.r2, a = st.mine.answers.r2, n = aw.rows.filter(Boolean).length;
    return `<h2>Sample five-case plan</h2><div class="card lime"><b>Your team: ${n} commitment${n === 1 ? '' : 's'} \u00d7 3${aw.touch ? ' + touchpoint 3' : ''}</b></div>
      <div class="card"><h3>SAMPLE PLAN</h3><table class="t"><tr><th>Patient</th><th>Procedure</th><th>Owner</th><th>Date</th></tr>${D.plan.map((r) => '<tr>' + r.map((c) => `<td>${esc(c)}</td>`).join('') + '</tr>').join('')}</table><p class="small muted">Not commitments: Friday team practice session (scanning habit, separate) and \u201cwe\u2019ll keep an eye out.\u201d</p></div>
      <div class="card mint"><h3>YOUR TEAM\u2019S PLAN</h3>${a.rows.map((r, i) => `<div class="clue"><span class="${aw.rows[i] ? 'ok' : 'muted'}">${aw.rows[i] ? '\u2713' : '\u2022'}</span><span>${esc(r.p) || '<i class="muted">blank</i>'}<br><span class="small muted">${esc(r.proc)} \u00b7 ${esc(r.owner)} \u00b7 ${esc(r.date)}</span></span></div>`).join('')}<div class="clue"><span class="${aw.touch ? 'ok' : 'muted'}">${aw.touch ? '\u2713' : '\u2022'}</span><span><b>Next touchpoint:</b> ${esc(a.touch) || '<i class="muted">blank</i>'}</span></div></div>`;
  }
  function r3Reveal() {
    const aw = st.mine.awards.r3, a = st.mine.answers.r3, pts = (aw.align ? 1 : 0) + (aw.ask ? 1 : 0) + (aw.assure ? 1 : 0) + (aw.touch ? 3 : 0);
    return `<h2>A strong AAA response</h2><div class="card lime"><b>Your team: +${pts} of 6</b></div>${D.ex.map((e, i) => `<div class="card"><h3>${esc(e[0].toUpperCase())}</h3><p style="margin:0 0 8px">${esc(e[1])}</p><div class="mint card" style="margin:0;padding:10px 12px"><span class="${[aw.align, aw.ask, aw.assure][i] ? 'ok' : 'muted'}">${[aw.align, aw.ask, aw.assure][i] ? '\u2713 ' : ''}Your team:</span> ${esc([a.align, a.ask, a.assure][i]) || '<i class="muted">blank</i>'}</div></div>`).join('')}<div class="card dk"><b style="color:#B7E65A">Next step (+3):</b> \u201cI\u2019ll call you Monday at 10 to confirm they\u2019re booked.\u201d<div class="mint card" style="margin:10px 0 0;padding:10px 12px;color:#003B33"><span class="${aw.touch ? 'ok' : 'muted'}">${aw.touch ? '\u2713 ' : ''}Your team:</span> ${esc(a.next) || '<i class="muted">blank</i>'}</div></div>`;
  }
  function scoreboard() {
    const cols = st.scene === 5 ? [0] : st.scene === 10 ? [0, 1] : [0, 1, 2];
    const rows = st.teams.map((t) => { const s = st.scores[t.id]; return { t, s, total: cols.reduce((a, k) => a + s[k], 0) }; });
    const max = Math.max.apply(null, rows.map((r) => r.total));
    const title = st.scene === 5 ? 'After Round 1' : st.scene === 10 ? 'After Round 2' : 'Final leaderboard';
    const winners = rows.filter((r) => r.total === max && max > 0).map((r) => esc(r.t.name)).join(' & ');
    return `<h2>${title}</h2><div class="card"><table class="sc"><tr><th>Team</th>${cols.map((k) => `<th>Rd ${k + 1}</th>`).join('')}<th>Total</th></tr>${rows.map((r) => `<tr class="${r.t.id === st.me.teamId ? 'me' : ''}"><td>${esc(r.t.name)}</td>${cols.map((k) => `<td>${r.s[k]}</td>`).join('')}<td>${r.total}</td></tr>`).join('')}</table></div>${st.scene === 13 && winners ? `<div class="card dk" style="text-align:center"><h3>WINNING TEAM</h3><p class="big" style="margin:0;color:#B7E65A">${winners}</p></div>` : ''}`;
  }
  render();
})();
