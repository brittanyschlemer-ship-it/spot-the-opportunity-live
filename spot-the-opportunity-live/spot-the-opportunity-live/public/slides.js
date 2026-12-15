/* Presenter slides. This file contains NO answers: reveal slides are drawn from data the server sends at the right moment. */
(function () {
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="#B7E65A" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
  const TROPHY = '<svg viewBox="0 0 512 512" aria-hidden="true" fill="#B7E65A"><path d="M144 32h224v48h96v56c0 52-38 96-96 104-17 36-45 60-80 68v52h64v48H160v-48h64v-52c-35-8-63-32-80-68-58-8-96-52-96-104V80h96V32zm-48 96v8c0 22 14 40 40 48V128H96zm280 56c26-8 40-26 40-48v-8h-40v56z"/></svg>';
  const FOOT = 'Spot the Opportunity | The Launch Trainer Gameshow';
  const FACTS = ['Mostly crowns and fillings', 'An anterior crown patient is coming in two weeks, and they grind their teeth', 'About eight hygiene visits this week', 'Two crown patients are scheduled five weeks out', 'The doctor is on vacation next week'];
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  function esc2(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  function hdr(kicker, title, o) {
    o = o || {};
    const timer = o.timer ? `<div class="b-timer" data-timerbadge>${CLOCK}<span data-timer>${o.timer}</span></div>` : '';
    const pts = o.pts ? `<div class="b-pts"><b>${o.pts[0]}</b><small>${o.pts[1]}</small></div>` : '';
    return `<div class="hdr"><span class="kicker">${kicker}</span><div class="title">${title}</div><div class="badges">${timer}${pts}</div></div>` + (o.sub ? `<div class="sub">${o.sub}</div>` : '');
  }
  const ft = (tag, n) => `<div class="ft"><span>${FOOT}</span><span><b>${tag}</b> &nbsp;&nbsp; ${n}</span></div>`;
  const prog = (st) => { const p = st.progress; return p ? `<div class="winner" style="margin-top:0"><div class="lbl" style="color:#B7E65A">FINISHED</div><div style="font:700 78px Arial;line-height:1.1;margin:8px 0">${p.finished}<span style="font-size:36px;color:#C9D8CF"> of ${st.joined}</span></div><div style="font-size:19px;color:#E9F5E1">${p.started} have started</div></div>` : ''; };
  const scenarioCard = (small) => `<div class="card"><div class="lbl">LAKESIDE FAMILY DENTAL</div><ul style="font-size:${small ? 20 : 26}px;line-height:1.3;margin:12px 0 0 22px;padding:0">${FACTS.map((f) => `<li>${f}</li>`).join('')}</ul></div>`;
  const items = (st, r) => (st.revealed && st.revealed[r]) || [];
  const bars = (list) => list.map((x) => `<div style="display:flex;align-items:center;gap:18px;margin-bottom:14px"><div style="width:360px;font-size:21px;font-weight:700">${x.short}</div><div style="flex:1;height:34px;background:#E9F5E1;border-radius:17px;overflow:hidden"><div style="width:${x.pct || 0}%;height:100%;background:${(x.pct || 0) >= 70 ? '#1F6B3C' : (x.pct || 0) >= 40 ? '#5BBF9A' : '#F2B84B'}"></div></div><div style="width:70px;font:700 24px Arial;text-align:right">${x.pct == null ? '–' : x.pct + '%'}</div></div>`).join('');
  const S = [];

  S.push({ render: () => `<div class="slide dark">
    <div style="position:absolute;left:60px;top:200px;font:700 17px Arial;letter-spacing:7px;color:#B7E65A">OFFICE HOURS &nbsp;|&nbsp; GAMESHOW</div>
    <div class="title" style="left:60px;top:250px;font-size:76px;white-space:normal;width:760px;line-height:1.05">Spot the Opportunity</div>
    <div style="position:absolute;left:60px;top:430px;font:700 38px Arial;color:#B7E65A">The Launch Trainer Gameshow</div>
    <div style="position:absolute;left:60px;top:510px;width:700px;font-size:24px;color:#E9F5E1">Discover. Find the opportunity. Lock the commitment. Everyone plays, everyone answers.</div>
    <div style="position:absolute;left:60px;top:640px;font-size:17px;color:#E9F5E1">Trainer Enablement | Dandy Training Ops</div>
    <div style="position:absolute;left:880px;top:150px;width:330px;height:330px;border-radius:50%;background:#1F6B3C"></div>
    <div style="position:absolute;left:1135px;top:420px;width:90px;height:90px;border-radius:50%;background:#B7E65A"></div>
    <div style="position:absolute;left:975px;top:245px;width:140px;height:140px">${TROPHY}</div></div>` });

  S.push({ render: (st) => `<div class="slide light">${hdr('HOW TO PLAY', 'Join, answer, score')}
    <div class="body" style="display:grid;grid-template-columns:480px 1fr;gap:26px">
      <div style="display:grid;grid-template-rows:1fr 1fr;gap:20px">
        <div class="card"><div style="display:flex;align-items:center;gap:14px"><span class="num">1</span><b style="font:700 28px Arial">Join on your device</b></div><p style="font-size:22px;margin:16px 0 0">Open the link, enter your name. Everyone plays in this one room, on their own. <b>${st.joined || 0} joined</b> so far.</p></div>
        <div class="card"><div style="display:flex;align-items:center;gap:14px"><span class="num">2</span><b style="font:700 28px Arial">Tap, then lock in</b></div><p style="font-size:22px;margin:16px 0 0">Every question has answer choices. Pick one and lock it in. Answers are final.</p></div>
      </div>
      <div class="card dk"><div class="lbl">HOW YOU SCORE</div>
        ${[['1,000', 'for every correct answer'], ['+500', 'speed bonus: the faster you are right, the more you get'], ['0', 'for a wrong or missed answer'], ['Hidden', 'scores stay secret until the final leaderboard'], ['Wins', 'most points. A tie goes to the fastest total time']].map((r) => `<div style="display:flex;align-items:center;gap:20px;margin-top:20px"><span style="background:#B7E65A;color:#003B33;border-radius:26px;min-width:116px;text-align:center;padding:9px 0;font:700 24px Arial">${r[0]}</span><span style="font-size:23px">${r[1]}</span></div>`).join('')}
      </div></div>${ft('WELCOME | 1 MIN', 2)}</div>` });

  S.push({ render: () => `<div class="slide light">${hdr('THE SCENARIO', 'Meet Lakeside Family Dental', { sub: 'Launch training finished yesterday. Here is what discovery uncovered.' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 410px;gap:26px">
      <div class="card"><div class="lbl">WHAT YOU LEARNED IN DISCOVERY</div><ul style="font-size:28px;line-height:1.35;margin:18px 0 0 24px;padding:0">${FACTS.map((f) => `<li>${f}</li>`).join('')}</ul></div>
      <div class="card dk" style="display:flex;flex-direction:column;justify-content:center"><div class="lbl">THE PRACTICE SAYS</div><div style="font:700 44px/1.15 Arial;margin:24px 0">“We don’t have patients.”</div><div style="font-size:23px;font-style:italic;color:#E9F5E1">Would you stop there, or keep looking?</div></div></div>${ft('SETUP | 1 MIN', 3)}</div>` });

  // 4 R1 task: the scenario stays on screen
  S.push({ render: (st) => `<div class="slide light">${hdr('ROUND 1 OF 3', 'Find the Hidden Opportunities', { timer: fmt(150), pts: ['1,000+', 'EACH CORRECT'] })}
    <div class="body" style="top:170px;display:grid;grid-template-columns:1fr 330px;gap:24px"><div>${scenarioCard()}<div class="card dk" style="margin-top:20px"><div style="font:700 28px Arial">“We don’t have patients.”</div></div></div>
      <div><div class="bar" style="height:170px;margin-bottom:20px;font-size:21px"><div><b class="l">6 questions, on your device.</b> Pick the best opportunity for each clue. Tap, then lock in.</div></div>${prog(st)}</div></div>${ft('ROUND 1 | FIND | 2:30', 4)}</div>` });

  // 5 R1 reveal
  S.push({ render: (st) => `<div class="slide light">${hdr('ROUND 1 REVEAL', 'The hidden opportunities', { sub: 'Same Lakeside facts, six opportunities. Here are the best answers.' })}
    <div class="body" style="top:205px"><table class="tbl"><thead><tr><th style="width:28%">Clue</th><th>Best answer</th></tr></thead><tbody>${items(st, 'r1').map((x) => `<tr><td>${x.short}</td><td>${x.correct}</td></tr>`).join('')}</tbody></table>
      <div class="bar" style="height:50px;margin-top:14px;font-size:18px"><div><b class="l">Scenario still true:</b> mostly crowns and fillings · crown patient who grinds · eight hygiene visits · two crowns five weeks out · doctor away next week</div></div></div>${ft('ROUND 1 | ANSWER REVEAL', 5)}</div>` });

  // 6 R1 recap
  S.push({ render: (st) => `<div class="slide light">${hdr('ROUND 1 RECAP', 'How the room did', { sub: 'Share of trainers who got each question right. Scores stay hidden until the end.' })}
    <div class="body" style="top:215px">${bars(items(st, 'r1'))}<div class="bar" style="height:56px;margin-top:20px;font-size:20px"><div><b class="l">Discuss:</b> which one was the trickiest, and why?</div></div></div>${ft('ROUND 1 | RECAP', 6)}</div>` });

  // 7 R2 task
  S.push({ render: (st) => `<div class="slide light">${hdr('ROUND 2 OF 3', 'Build the Five-Case Plan', { timer: fmt(180), pts: ['1,000+', 'EACH CORRECT'] })}
    <div class="body" style="top:170px;display:grid;grid-template-columns:1fr 330px;gap:24px"><div><div class="bar" style="height:110px;font-size:23px"><div>Which <b class="l">five-case plan</b> is correct? Then pick the strongest next touchpoint.</div></div>
      <div class="grid2" style="margin-top:20px"><div class="card"><b>A commitment has all four:</b><ul style="font-size:22px;margin:10px 0 0 22px;padding:0"><li>Patient or opportunity</li><li>Procedure</li><li>Owner</li><li>Date</li></ul></div><div class="card"><b>Watch for:</b><ul style="font-size:22px;margin:10px 0 0 22px;padding:0"><li>Promises with no owner or date</li><li>Vague owners and dates</li><li>Habits that are not case commitments</li></ul></div></div></div>${prog(st)}</div>${ft('ROUND 2 | BUILD | 3:00', 7)}</div>` });

  // 8 R2b task
  S.push({ render: (st) => `<div class="slide dark">${hdr('ROUND 2 OF 3 | CHECK', 'Commitment or Just a Promise?', { timer: fmt(60), pts: ['1,000+', 'EACH CORRECT'] })}
    <div class="body" style="top:170px;display:grid;grid-template-columns:1fr 330px;gap:24px"><div class="grid2" style="grid-auto-rows:112px">${['“We’ll keep an eye out.”', '“Our front desk will call the accepted crown patient to schedule by Friday.”', '“We’ll send something later.”', '“Our assistant will take the retainer scan for the Invisalign patient at her final visit on Thursday.”', '“Check back with me next week.”', '“We’ll do a team scanning practice session on Friday.”'].map((t, i) => `<div class="card" style="display:flex;align-items:center;gap:14px;padding:10px 16px"><span class="num">${i + 1}</span><span style="font-size:19px;line-height:1.25">${t}</span></div>`).join('')}</div>${prog(st)}</div>${ft('ROUND 2 | PROMISE CHECK | 1:00', 8)}</div>` });

  // 9 R2b reveal
  S.push({ render: (st) => { const it = items(st, 'r2b')[0]; const d = (it && it.detail) || []; const ctx = (it && it.context) || [];
    return `<div class="slide light">${hdr('ROUND 2 REVEAL', 'Commitment or promise?', { sub: it ? 'The statements that are NOT real commitments: ' + it.correct : '' })}
    <div class="body" style="top:205px">${d.map((r, i) => `<div style="display:flex;align-items:center;gap:16px;height:58px;margin-bottom:7px;border-radius:12px;padding:0 14px;background:${i % 2 ? '#F3F9EE' : '#E9F5E1'}"><span class="num" style="width:36px;height:36px;font-size:16px">${i + 1}</span><span class="pill ${r[1]}" style="width:200px;text-align:center">${r[0]}</span><span style="font-size:17px;flex:1">${ctx[i] ? esc2(ctx[i].replace(/^\d+\.\s*/, '')) + ' ' : ''}<i style="color:#1F6B3C">${r[2]}</i></span></div>`).join('')}
      <div class="bar" style="height:52px;margin-top:8px;font-size:19px"><div><b class="l">Turn a promise into a name and a date:</b> “Which patients could we identify today, and when are they coming in?”</div></div></div>${ft('ROUND 2 | ANSWER REVEAL', 9)}</div>`; } });

  // 10 R2 plan reveal
  S.push({ render: (st) => { const it = items(st, 'r2')[0], tp = items(st, 'r2')[1]; const rows = ((it && it.plan) || []).map((l) => l.replace(/^\d+\.\s*/, '').split(' · '));
    return `<div class="slide light">${hdr('ROUND 2 REVEAL', 'The correct five-case plan', { sub: 'Plan A: every case has a patient or opportunity, a procedure, an owner and a date.' })}
    <div class="body" style="top:205px"><table class="tbl"><thead><tr><th style="width:34%">Patient / opportunity</th><th style="width:30%">Procedure</th><th style="width:22%">Owner</th><th>Date</th></tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc2(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="bar" style="height:54px;margin-top:20px;font-size:18px"><div><b class="l">Why not the others:</b> promises with no owner or date · vague owners · a scanning practice counted as a case</div></div>
      <div class="bar mid" style="height:54px;margin-top:12px;font-size:18px"><div><b class="l">Strongest next touchpoint:</b> ${tp ? esc2(tp.correct) : ''}</div></div></div>${ft('ROUND 2 | ANSWER REVEAL', 10)}</div>`; } });

  // 11 R2 recap
  S.push({ render: (st) => `<div class="slide light">${hdr('ROUND 2 RECAP', 'How the room did', { sub: 'Share of trainers who got each question right.' })}
    <div class="body" style="top:215px">${bars(items(st, 'r2').concat(items(st, 'r2b')))}<div class="bar" style="height:56px;margin-top:20px;font-size:20px"><div><b class="l">Discuss:</b> which one would be easiest to lose without an owner and a date?</div></div></div>${ft('ROUND 2 | RECAP', 11)}</div>` });

  // 12 R3 task
  S.push({ render: (st) => `<div class="slide dark">${hdr('ROUND 3 OF 3', 'The Curveball: Apply AAA', { timer: fmt(300), pts: ['1,000+', 'EACH CORRECT'] })}
    <div class="body" style="top:170px;display:grid;grid-template-columns:1fr 330px;gap:24px"><div><div class="card mid" style="height:112px;display:flex;align-items:center;font:700 29px/1.25 Arial">“Honestly, we’re just too busy right now. Maybe we can revisit this next month.”</div>
      <div class="grid3" style="margin-top:20px">${[['Align', 'Acknowledge the concern without dismissing it.'], ['Ask', 'Reopen the conversation and uncover what is holding them back.'], ['Assure', 'Reinforce your support and make the next step manageable.']].map((a) => `<div class="card" style="height:196px;color:#003B33"><div style="display:flex;align-items:center;gap:12px"><span class="num" style="width:50px;height:50px;font-size:24px">A</span><b style="font:700 27px Arial">${a[0]}</b></div><p style="font-size:19px;margin:12px 0 0;line-height:1.3">${a[1]}</p></div>`).join('')}</div></div>${prog(st)}</div>${ft('ROUND 3 | CURVEBALL | 5:00', 12)}</div>` });

  // 13 R3 reveal
  S.push({ render: (st) => { const l = items(st, 'r3'); const g = (i) => (l[i] ? esc2(l[i].correct) : '');
    return `<div class="slide light">${hdr('ROUND 3 REVEAL', 'A strong AAA response', { sub: 'The best choice for each step. Other responses that follow Align, Ask, Assure and end with a next step are good too.' })}
    <div class="body" style="top:205px">${[['Align', g(1)], ['Ask', g(2)], ['Assure', g(3)], ['Recap + next step', g(4)]].map((e) => `<div class="card" style="display:flex;align-items:center;gap:20px;min-height:84px;margin-bottom:10px;padding:8px 22px"><span class="num" style="width:50px;height:50px;font-size:22px">A</span><b style="font:700 22px Arial;width:200px">${e[0]}</b><span style="font-size:18px;line-height:1.3">${e[1]}</span></div>`).join('')}
      <div class="bar" style="height:46px;font-size:18px"><div><b class="l">Order:</b> Align, Ask, Assure, then recap with an owner, a date and the next touchpoint.</div></div></div>${ft('ROUND 3 | ANSWER REVEAL', 13)}</div>`; } });

  // 14 final
  S.push({ render: (st) => { const f = st.final || []; const w = f[0];
    return `<div class="slide dark">${hdr('FINAL SCORES', 'Final leaderboard', { sub: w ? esc2(w.name) + ' wins with ' + w.points.toLocaleString('en-US') + ' points. Most correct, and fastest.' : 'Final scores' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 300px;gap:26px;align-items:start"><div>${f.slice(0, 8).map((x) => `<div style="display:flex;align-items:center;gap:18px;height:50px;margin-bottom:8px;border-radius:12px;padding:0 18px;background:${x.rank === 1 ? '#B7E65A' : '#fff'};color:#003B33"><b style="font:700 26px Arial;width:40px">${x.rank}</b><b style="font:700 24px Arial;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc2(x.name)}</b><span style="font-size:18px;width:130px">${x.correct} correct</span><b style="font:700 26px Arial;width:120px;text-align:right">${x.points.toLocaleString('en-US')}</b></div>`).join('')}</div>
    <div class="winner"><div style="width:110px;height:110px;margin:0 auto">${TROPHY}</div><div class="lbl" style="margin-top:14px;color:#B7E65A">WINNER</div><h2 style="font-size:30px">${w ? esc2(w.name) : '–'}</h2></div></div>${ft('WRAP-UP', 14)}</div>`; } });

  const tk = [['Discover first', 'Understand why there are “no patients” before you suggest anything.'], ['Identify opportunities', 'Schedule, hygiene, open plans, patients who could come in sooner, other product lines.'], ['Secure commitments', 'Live patients first, scanning habit second. Patient, procedure, owner, date.'], ['Apply AAA', 'Align, Ask, Assure when they keep hesitating.'], ['Recap owners and dates', 'Say it back and set the next touchpoint.']];
  S.push({ render: () => `<div class="slide light">${hdr('TAKEAWAYS', 'What to take to your next launch')}
    <div class="body" style="top:170px">${tk.map((t, i) => `<div class="card" style="display:flex;align-items:center;gap:20px;height:72px;padding:0 22px;margin-bottom:10px"><span class="num">${i + 1}</span><b style="font:700 25px Arial;width:340px">${t[0]}</b><span style="font-size:20px">${t[1]}</span></div>`).join('')}
      <div class="bar" style="height:56px;margin-top:6px;font-size:20px"><div><b class="l">Your next launch:</b> discover first, use Align–Ask–Assure when they hesitate, and recap every commitment.</div></div></div>${ft('WRAP-UP | 1 MIN', 15)}</div>` });

  window.SLIDES = S;
})();
