(function () {
  'use strict';
  const D = window.GAME_DATA, SL = window.SLIDES, esc = GS.esc;
  const code = (new URLSearchParams(location.search).get('g') || '').toUpperCase();
  const hostToken = localStorage.getItem('gs-host-' + code);
  const $ = (id) => document.getElementById(id);
  const NAMES = ['Title', 'How to play', 'Meet the practice', 'Round 1: Find the hidden opportunities', 'Round 1 reveal', 'Scoreboard after Round 1', 'Round 2: Build the five-case plan', 'Round 2: Commitment or promise?', 'Round 2 reveal: promises', 'Round 2 reveal: sample plan', 'Scoreboard after Round 2', 'Round 3: The curveball', 'Round 3 reveal', 'Final leaderboard', 'Takeaways'];
  const TASK = { 3: 1, 6: 1, 7: 1, 11: 1 };
  let st = null, conn = null;
  if (!code || !hostToken) { document.body.innerHTML = '<div style="padding:40px;font:20px Arial">This browser does not have host access to this game. Start a new game from the home page.<br><br><a href="/">Go to the home page</a></div>'; return; }
  const send = (o) => conn.send(Object.assign({ t: 'host', hostToken }, o));
  conn = GS.connect({
    hello: () => ({ t: 'hello', role: 'host', code, hostToken }),
    onStatus: (s) => { $('conn').textContent = s === 'online' ? 'live' : 'reconnecting\u2026'; },
    onMsg: (m) => { if (m.t === 'state') { st = m; render(); } else if (m.t === 'nogame') document.body.innerHTML = '<p style="padding:40px;font:20px Arial">Game not found. It may have expired.</p>'; else if (m.t === 'error') alert(m.error); }
  });

  const round = () => (st.scene >= 3 && st.scene <= 5 ? 1 : st.scene >= 6 && st.scene <= 10 ? 2 : st.scene >= 11 && st.scene <= 13 ? 3 : 0);
  function render() {
    const sl = SL[st.scene];
    $('link').value = location.origin + '/g/' + code; $('gcode').textContent = code; $('joined').textContent = st.joined;
    GS.renderSlide($('pvcur'), st);
    $('nowname').textContent = (st.scene + 1) + ' / ' + SL.length + '  ' + NAMES[st.scene];
    $('nextname').textContent = st.scene + 1 < SL.length ? 'Next: ' + NAMES[st.scene + 1] : 'This is the last slide';
    $('prev').disabled = st.scene === 0; $('next').disabled = st.scene === SL.length - 1;
    $('notes').textContent = sl.notes || ''; $('cheat').textContent = sl.cheat || '';
    $('key').innerHTML = sl.key || '<span class="hint">No answer key on this slide. Answers appear on the reveal slides.</span>';
    $('thint').textContent = TASK[st.scene] ? 'Press Start when you finish reading the task. Trainers\u2019 phones count down with you, and answers lock at zero.' : 'No timer on this slide.';
    const list = $('slist');
    if (!list.children.length) NAMES.forEach((n, i) => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = (i + 1) + '. ' + n; b.onclick = () => send({ action: 'scene', n: i }); li.appendChild(b); list.appendChild(li); });
    [...list.children].forEach((li, i) => li.classList.toggle('on', i === st.scene));
    $('tcount').value = String(st.teamCount);
    tick(); renderRoster(); renderSubs(); renderScores();
  }
  function tick() {
    if (!st) return; const t = st.timer, rem = GS.remaining(t);
    $('tdisp').textContent = !t.duration ? '\u2013' : (rem === 0 ? 'TIME!' : GS.fmt(rem));
    const b = $('tstart'); b.textContent = t.running ? 'Pause' : (rem > 0 && rem < t.duration ? 'Resume' : 'Start'); b.disabled = !TASK[st.scene] || (!t.running && rem === 0);
    $('treset').disabled = !t.duration; $('tplus').disabled = !t.duration; $('tclose').disabled = !t.duration || (!t.running && rem === 0);
    GS.tick($('pvcur'), t);
  }
  setInterval(tick, 200);

  // ---- roster ----
  function renderRoster() {
    const box = $('roster');
    if (box.contains(document.activeElement) && /^(INPUT|SELECT)$/.test(document.activeElement.tagName)) return;
    const opt = (sel) => ['<option value="-1"' + (sel === null ? ' selected' : '') + '>Unassigned</option>'].concat(st.teams.map((t) => `<option value="${t.id}"${sel === t.id ? ' selected' : ''}>${esc(t.name)}</option>`)).join('');
    const mem = (m, tid) => `<div class="mrow"><span class="dot-s" style="color:${m.online ? '#1BB27E' : '#b7bed0'}">&#9679;</span><span class="n">${esc(m.name)}${m.captain ? ' <b>(captain)</b>' : ''}</span>${m.captain ? '' : `<button class="gh" data-cap="${m.id}">Make captain</button>`}<select data-mv="${m.id}" aria-label="Move ${esc(m.name)}">${opt(tid)}</select><button class="gh" data-kick="${m.id}">Remove</button></div>`;
    const html = st.teams.map((t) => `<div class="team"><div class="row"><input type="text" maxlength="24" data-name="${t.id}" value="${esc(t.name)}" aria-label="Team ${t.id + 1} name"><span class="hint">${t.members.length} trainer${t.members.length === 1 ? '' : 's'}</span></div>${t.members.map((m) => mem(m, t.id)).join('')}</div>`).join('')
      + (st.unassigned.length ? `<div class="team"><b>Not on a team yet</b>${st.unassigned.map((m) => mem({ id: m.id, name: m.name, online: m.online, captain: false }, null).replace(/<button class="gh" data-cap[^>]*>Make captain<\/button>/, '')).join('')}</div>` : '');
    if (box._h === html) return; box._h = html; box.innerHTML = html;
    box.querySelectorAll('[data-name]').forEach((i) => i.addEventListener('change', () => send({ action: 'teams', names: st.teams.map((t) => (t.id === Number(i.getAttribute('data-name')) ? i.value : t.name)) })));
    box.querySelectorAll('[data-cap]').forEach((b) => { b.onclick = () => send({ action: 'setCaptain', playerId: b.getAttribute('data-cap') }); });
    box.querySelectorAll('[data-mv]').forEach((s) => { s.onchange = () => send({ action: 'move', playerId: s.getAttribute('data-mv'), teamId: Number(s.value) < 0 ? null : Number(s.value) }); });
    box.querySelectorAll('[data-kick]').forEach((b) => { b.onclick = () => { if (confirm('Remove this trainer from the game?')) send({ action: 'kick', playerId: b.getAttribute('data-kick') }); }; });
  }

  // ---- submissions and scoring ----
  function renderSubs() {
    const r = round(), box = $('subs');
    if (!r) { box._h = null; box.innerHTML = '<p class="hint">Submissions appear here during Rounds 1 to 3. Click the chips and checkmarks to award points.</p>'; return; }
    $('subtitle').textContent = 'ROUND ' + r + ' SUBMISSIONS AND SCORING';
    const chk = (on, attrs, label) => `<span class="chipb ${on ? 'on' : ''}" role="checkbox" aria-checked="${on}" tabindex="0" ${attrs}>${label}</span>`;
    let html = '';
    st.full.forEach((f) => {
      html += `<div class="subm"><h4>${esc(f.name)}</h4>`;
      if (r === 1) {
        const items = f.answers.r1.items;
        html += `<div class="lk">${items.length ? '<ol style="margin:0 0 0 18px;padding:0">' + items.map((x) => `<li>${esc(x)}</li>`).join('') + '</ol>' : '<span class="hint">No answers yet</span>'}</div><div class="hint">Tick each opportunity the team covered (+2 each):</div>`
          + D.opps.map((o, i) => chk(f.awards.r1.includes(i), `data-opp="${i}" data-team="${f.id}"`, esc(o[0]))).join('');
      } else if (r === 2) {
        const a = f.answers.r2, aw = f.awards.r2;
        html += `<div class="hint">Promise check: picked ${f.answers.r2b.picks.length ? f.answers.r2b.picks.join(', ') : 'nothing'} &rarr; <b>${f.caught} caught = +${f.caught * 2}</b> (automatic)</div>`
          + a.rows.map((x, i) => `<div class="rw"><div class="t"><b>${i + 1}.</b> ${esc(x.p) || '<small>blank</small>'}<br><small>${esc(x.proc)} &middot; ${esc(x.owner)} &middot; ${esc(x.date)}</small></div>${chk(aw.rows[i], `data-row="${i}" data-team="${f.id}"`, '+3 realistic')}</div>`).join('')
          + `<div class="rw"><div class="t"><b>Next touchpoint:</b> ${esc(a.touch) || '<small>blank</small>'}</div>${chk(aw.touch, `data-flag="touch" data-round="2" data-team="${f.id}"`, '+3 clear')}</div>`;
      } else {
        const a = f.answers.r3, aw = f.awards.r3;
        html += [['align', 'Align', a.align, 1], ['ask', 'Ask', a.ask, 1], ['assure', 'Assure', a.assure, 1], ['touch', 'Next step', a.next, 3]].map((x) => `<div class="rw"><div class="t"><b>${x[1]}:</b> ${esc(x[2]) || '<small>blank</small>'}</div>${chk(aw[x[0]], `data-flag="${x[0]}" data-round="3" data-team="${f.id}"`, '+' + x[3])}</div>`).join('');
      }
      html += '</div>';
    });
    if (box._h === html) return; box._h = html; box.innerHTML = html;
    const act = (el, fn) => { el.onclick = fn; el.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); fn(); } }; };
    box.querySelectorAll('[data-opp]').forEach((el) => act(el, () => send({ action: 'awardOpp', team: Number(el.dataset.team), opp: Number(el.dataset.opp), value: el.getAttribute('aria-checked') !== 'true' })));
    box.querySelectorAll('[data-row]').forEach((el) => act(el, () => send({ action: 'awardRow', team: Number(el.dataset.team), row: Number(el.dataset.row), value: el.getAttribute('aria-checked') !== 'true' })));
    box.querySelectorAll('[data-flag]').forEach((el) => act(el, () => send({ action: 'awardFlag', team: Number(el.dataset.team), round: Number(el.dataset.round), key: el.dataset.flag, value: el.getAttribute('aria-checked') !== 'true' })));
  }
  function renderScores() {
    const tb = $('sb'); if (tb.contains(document.activeElement)) return;
    tb.innerHTML = '<tr><th>Team</th><th>Rd 1</th><th>Rd 2</th><th>Rd 3</th><th>Total</th><th>Adjust R1 / R2 / R3</th></tr>' + st.full.map((f) => { const s = st.scores[f.id]; return `<tr><td><b>${esc(f.name)}</b></td><td>${s[0]}</td><td>${s[1]}</td><td>${s[2]}</td><td><b>${s[0] + s[1] + s[2]}</b></td><td>${[0, 1, 2].map((k) => `<input type="number" min="-30" max="30" value="${f.adj[k]}" data-adj="${f.id}:${k + 1}" aria-label="${esc(f.name)} round ${k + 1} adjustment">`).join(' ')}</td></tr>`; }).join('');
    tb.querySelectorAll('[data-adj]').forEach((i) => i.addEventListener('change', () => { const p = i.getAttribute('data-adj').split(':'); send({ action: 'adj', team: Number(p[0]), round: Number(p[1]), value: Number(i.value) }); }));
  }

  // ---- wiring ----
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText($('link').value); $('copy').textContent = 'Copied'; } catch (e) { $('link').select(); document.execCommand('copy'); $('copy').textContent = 'Copied'; } setTimeout(() => { $('copy').textContent = 'Copy link'; }, 1600); };
  $('prev').onclick = () => send({ action: 'scene', n: st.scene - 1 }); $('next').onclick = () => send({ action: 'scene', n: st.scene + 1 });
  $('open').onclick = () => window.open('/present.html?g=' + code, 'gs-present', 'width=1280,height=720');
  $('tstart').onclick = () => send({ action: 'timer', op: st.timer.running ? 'pause' : 'start' });
  $('treset').onclick = () => send({ action: 'timer', op: 'reset' }); $('tplus').onclick = () => send({ action: 'timer', op: 'plus' }); $('tclose').onclick = () => send({ action: 'timer', op: 'close' });
  $('tcount').onchange = () => send({ action: 'teams', count: Number($('tcount').value) });
  $('resetall').onclick = () => { if (confirm('Reset the game? This clears all answers and scores and returns to slide 1. Trainers and teams stay.')) send({ action: 'reset' }); };
  document.addEventListener('keydown', (e) => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey || !st) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); send({ action: 'scene', n: st.scene + 1 }); } else if (e.key === 'ArrowLeft') { e.preventDefault(); send({ action: 'scene', n: st.scene - 1 }); }
  });
})();
