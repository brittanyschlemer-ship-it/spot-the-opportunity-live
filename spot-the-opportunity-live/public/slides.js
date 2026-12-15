/* Slide content for "Spot the Opportunity: The Launch Trainer Gameshow".
   Content is static and written by us. Anything a person types (team names) is escaped in app.js. */
(function () {
  const CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="#B7E65A" stroke-width="3" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
  const TROPHY = '<svg viewBox="0 0 512 512" aria-hidden="true" fill="#B7E65A"><path d="M144 32h224v48h96v56c0 52-38 96-96 104-17 36-45 60-80 68v52h64v48H160v-48h64v-52c-35-8-63-32-80-68-58-8-96-52-96-104V80h96V32zm-48 96v8c0 22 14 40 40 48V128H96zm280 56c26-8 40-26 40-48v-8h-40v56z"/></svg>';
  const FOOT = 'Spot the Opportunity | The Launch Trainer Gameshow';

  function hdr(kicker, title, o) {
    o = o || {};
    const timer = o.timer ? `<div class="b-timer" data-timerbadge>${CLOCK}<span data-timer>${o.timer}</span></div>` : '';
    const pts = o.pts ? `<div class="b-pts"><b>${o.pts[0]}</b><small>${o.pts[1]}</small></div>` : '';
    return `<div class="hdr"><span class="kicker">${kicker}</span><div class="title">${title}</div><div class="badges">${timer}${pts}</div></div>` +
      (o.sub ? `<div class="sub">${o.sub}</div>` : '');
  }
  function ft(tag, n) { return `<div class="ft"><span>${FOOT}</span><span><b>${tag}</b> &nbsp;&nbsp; ${n}</span></div>`; }
  const fmt = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  // ---- scoreboard table (names are escaped by esc() passed in) ----
  function scoreTable(st, cols, esc) {
    const heads = ['Team'].concat(cols.map(c => c.h)).concat(['Total']);
    let h = '<table class="score"><thead><tr>' + heads.map(x => `<th>${x}</th>`).join('') + '</tr></thead><tbody>';
    st.teams.slice(0, st.teamCount).forEach((t, i) => {
      const upto = cols.map(c => t.s[c.i]);
      const total = upto.reduce((a, b) => a + b, 0);
      h += `<tr><td class="t${i}">${esc(t.name)}</td>` + upto.map(v => `<td>${v}</td>`).join('') + `<td>${total}</td></tr>`;
    });
    return h + '</tbody></table>';
  }
  function leaders(st, upto, esc) {
    const tot = st.teams.slice(0, st.teamCount).map(t => ({ n: t.name, v: upto.reduce((a, i) => a + t.s[i], 0) }));
    const max = Math.max.apply(null, tot.map(x => x.v));
    if (max <= 0) return null;
    return tot.filter(x => x.v === max).map(x => esc(x.n)).join(' & ');
  }

  const S = [];

  // 1 ---------------------------------------------------------------
  S.push({ id: 'title', dark: true, tag: 'WELCOME', render: () => `<div class="slide dark">
    <div style="position:absolute;left:60px;top:200px;font:700 17px Arial;letter-spacing:7px;color:#B7E65A">OFFICE HOURS &nbsp;|&nbsp; GAMESHOW</div>
    <div class="title" style="left:60px;top:250px;font-size:76px;white-space:normal;width:760px;line-height:1.05">Spot the Opportunity</div>
    <div style="position:absolute;left:60px;top:430px;font:700 38px Arial;color:#B7E65A">The Launch Trainer Gameshow</div>
    <div style="position:absolute;left:60px;top:510px;width:700px;font-size:24px;color:#E9F5E1">Discover. Find the opportunity. Lock the commitment. Put the No Patients, No Problem playbook to work as a team.</div>
    <div style="position:absolute;left:60px;top:640px;font-size:17px;color:#E9F5E1">Trainer Enablement | Dandy Training Ops</div>
    <div style="position:absolute;left:880px;top:150px;width:330px;height:330px;border-radius:50%;background:#1F6B3C"></div>
    <div style="position:absolute;left:1135px;top:420px;width:90px;height:90px;border-radius:50%;background:#B7E65A"></div>
    <div style="position:absolute;left:975px;top:245px;width:140px;height:140px">${TROPHY}</div></div>`,
    notes: `OPEN (about 0:15). Welcome everyone. Today is not a roleplay. It is a team gameshow built on the No Patients, No Problem playbook from Office Hours 1 to 3.

BEFORE YOU START: split the group into 2 or 3 teams (breakout rooms work well so teams can talk), and rename the teams in the Teams and Trainers panel. Trainers join from the link, pick a team, and the first person on each team becomes captain (you can change captains in that panel).

Say: "Three rounds, one fictional practice. You will find the opportunities hiding in the schedule, build a five-case plan, then handle a curveball. Highest score wins."` });

  // 2 ---------------------------------------------------------------
  S.push({ id: 'how', tag: 'WELCOME | 1 MIN', render: () => `<div class="slide light">${hdr('HOW TO PLAY', 'Teams, timers, points')}
    <div class="body" style="display:grid;grid-template-columns:480px 1fr;gap:26px">
      <div style="display:grid;grid-template-rows:1fr 1fr;gap:20px">
        <div class="card"><div style="display:flex;align-items:center;gap:14px"><span class="num">1</span><b style="font:700 28px Arial">Form teams</b></div><p style="font-size:22px;margin:16px 0 0">Split into 2 or 3 teams and pick a name. One captain per team types your answers into the app.</p></div>
        <div class="card"><div style="display:flex;align-items:center;gap:14px"><span class="num">2</span><b style="font:700 28px Arial">Beat the clock</b></div><p style="font-size:22px;margin:16px 0 0">Every round has a timer. Talk it through as a team while your captain types. Answers lock when time is up.</p></div>
      </div>
      <div class="card dk"><div class="lbl">HOW YOU SCORE</div>
        ${[['+2', 'Each hidden opportunity you spot'], ['+3', 'Each realistic case commitment'], ['+2', 'Each promise you catch (not a commitment)'], ['+3', 'Using Align, Ask, Assure well'], ['+3', 'A clear next touchpoint']].map(r => `<div style="display:flex;align-items:center;gap:20px;margin-top:22px"><span style="background:#B7E65A;color:#003B33;border-radius:26px;width:84px;text-align:center;padding:9px 0;font:700 26px Arial">${r[0]}</span><span style="font-size:24px">${r[1]}</span></div>`).join('')}
      </div></div>${ft('WELCOME | 1 MIN', 2)}</div>`,
    notes: `HOW TO PLAY (about 1:00). Read the three ideas, do not over-explain.

- Teams: confirm teams and captains on the Teams and Trainers panel. The captain types the team's answers into the app on their phone or laptop. Teammates see them live.
- Timers: the timer on each round slide runs live. Start it from this window. Late answers do not score.
- Scoring: +2 per hidden opportunity (Round 1), +3 per realistic commitment and +2 per promise caught (Round 2), +3 for AAA and +3 for a clear next touchpoint (Round 3, and the touchpoint is also awarded in Round 2). Maximum is 46.`,
    cheat: 'Max 46 points: Round 1 = 14, Round 2 = 26, Round 3 = 6.' });

  // 3 ---------------------------------------------------------------
  S.push({ id: 'meet', tag: 'SETUP | 1 MIN', render: () => `<div class="slide light">${hdr('THE SCENARIO', 'Meet Lakeside Family Dental', { sub: 'Launch training finished yesterday. Here is what discovery uncovered.' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 410px;gap:26px">
      <div class="card"><div class="lbl">WHAT YOU LEARNED IN DISCOVERY</div>
        <ul style="font-size:28px;line-height:1.35;margin:18px 0 0 24px;padding:0"><li>Mostly crowns and fillings</li><li>An anterior crown patient is coming in two weeks, and they grind their teeth</li><li>About eight hygiene visits this week</li><li>Two crown patients are scheduled five weeks out</li><li>The doctor is on vacation next week</li></ul></div>
      <div class="card dk" style="display:flex;flex-direction:column;justify-content:center"><div class="lbl">THE PRACTICE SAYS</div>
        <div style="font:700 44px/1.15 Arial;margin:24px 0">“We don’t have patients.”</div><div style="font-size:23px;font-style:italic;color:#E9F5E1">Would you stop there, or keep looking?</div></div></div>${ft('SETUP | 1 MIN', 3)}</div>`,
    notes: `MEET THE PRACTICE (about 1:00). Read the five facts out loud, then the objection. This is the Lakeside Family Dental example from slide 5 of Office Hours 3.

Ask: "Would you stop at 'we don't have patients'?" They should say no. Then go to Round 1. Do not hint at the answers.` });

  // 4 ROUND 1 --------------------------------------------------------
  const clues = ['Who is coming in soon, and what else might they need?', 'What could be hiding in this week’s hygiene schedule?', 'What treatment is recommended or accepted but not yet scheduled?', 'Who could come in sooner than five weeks out?', 'Which other product lines fit a crown and filling practice?', 'What does the doctor’s vacation change? What does it not change?'];
  S.push({ id: 'r1', round: 1, timer: 150, tag: 'ROUND 1 | FIND | 2:30', render: () => `<div class="slide light">${hdr('ROUND 1 OF 3', 'Find the Hidden Opportunities', { timer: fmt(150), pts: ['+2', 'EACH FOUND'] })}
    <div class="body" style="top:170px"><div class="bar" style="height:88px;flex-direction:column;align-items:flex-start;justify-content:center"><div><b>List every opportunity</b> you would explore before accepting “we don’t have patients.”</div><div style="color:#B7E65A;font-weight:700;font-size:18px;margin-top:6px">Captain types your list into the app.</div></div>
      <div class="grid3" style="margin-top:20px">${clues.map((c, i) => `<div class="card" style="height:150px;padding:16px 22px"><span class="num" style="width:38px;height:38px;font-size:17px">${i + 1}</span><div style="font-size:21px;margin-top:10px;line-height:1.25">${c}</div></div>`).join('')}</div></div>${ft('ROUND 1 | FIND | 2:30', 4)}</div>`,
    notes: `ROUND 1 (2:30). Press Start timer when you finish reading the task.

Say: "Teams, you have two and a half minutes. Use the six clue questions to dig. For every opportunity you find, say what it is and how you would uncover it. Captain, type your list into the app. Everyone else, watch it appear and help decide."

The clues are prompts only and do not give away the answers. Do not coach while teams work. Give a warning at 30 seconds. At zero say "Time" and move to the reveal.`,
    key: `<b>Round 1 answer key (+2 each, 7 possible = 14):</b><ul><li>Anterior crown patient who grinds: night guard evaluation with the crown</li><li>Hygiene visits (about 8): who has treatment waiting or is due back</li><li>Accepted crown plans not yet scheduled</li><li>Accepted night guard plan not yet scheduled</li><li>Invisalign patient finishing: retainers (other product line)</li><li>Two crown patients 5 weeks out: bring in sooner via cancellations or open chairs</li><li>Doctor on vacation: prepare the team, scanning practice (separate habit), review plans on return</li></ul>`,
    cheat: '+2 per distinct opportunity, max 14. Accept equivalents. No double-counting.' });

  // 5 ---------------------------------------------------------------
  const r1 = [['Anterior crown patient who grinds', 'Add a night guard evaluation to the crown visit in two weeks'], ['Hygiene visits this week (about eight)', 'Ask who has treatment waiting or is due to come back in'], ['Accepted crown plans not yet scheduled', 'Ask who said yes to a crown but has not booked'], ['Accepted night guard plan not yet scheduled', 'Ask who agreed to a night guard but has not booked'], ['Invisalign patient finishing', 'Retainers: another product line hiding in the schedule'], ['Two crown patients booked five weeks out', 'Ask about cancellations or open chairs to bring them in sooner'], ['Doctor on vacation next week', 'Use the week: team scanning practice, review plans on return']];
  S.push({ id: 'r1a', round: 1, pts: ['+2', 'EACH FOUND'], tag: 'ROUND 1 | ANSWER REVEAL', render: () => `<div class="slide light">${hdr('ROUND 1 REVEAL', 'Hidden opportunities', { pts: ['+2', 'EACH FOUND'], sub: 'Award +2 for each one a team named. Other sound answers are fine. 14 points possible.' })}
    <div class="body" style="top:205px"><table class="tbl"><thead><tr><th style="width:40%">Opportunity</th><th>How you uncover it</th></tr></thead><tbody>${r1.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>${ft('ROUND 1 | ANSWER REVEAL', 5)}</div>`,
    notes: `ROUND 1 REVEAL (about 1:30). Reveal the table, then have teams self-score. Award +2 per distinct opportunity a team named. Accept reasonable equivalents. 7 opportunities = 14 points.

Source: Office Hours 3 slide 5 (discovery), slide 3 (confirmed case commitments from schedule, hygiene, open plans, patients who could come in sooner; fill the gap with other product lines), slide 12 (redirect bank) and slide 13 (sample plan).

Teaching moments: the anterior crown patient who grinds is the easiest bridge to a night guard; hygiene is where accepted-but-unscheduled treatment and recall patients hide; the doctor's vacation changes the timeline, not the opportunity.

Also accept: pulling patients forward before the doctor leaves, overdue hygiene recall, as long as it connects to a patient or a date. Ask: "Which of these did the most teams miss?"`,
    cheat: 'Award now in the Scoring panel: +2 per opportunity.' });

  // 6 SCOREBOARD 1 ---------------------------------------------------
  S.push({ id: 'sb1', dark: true, tag: 'SCOREBOARD', render: (st, esc) => `<div class="slide dark">${hdr('SCOREBOARD', 'After Round 1', { sub: 'Standings after Round 1. Round 2 is worth up to 26 points.' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 250px;gap:26px;align-items:start"><div>${scoreTable(st, [{ h: 'Round 1', i: 0 }], esc)}</div>
    <div class="winner"><div style="width:90px;height:90px;margin:0 auto">${TROPHY}</div><h2 style="font-size:22px">Round 1: up to 14 points</h2></div></div>${ft('SCOREBOARD', 6)}</div>`,
    notes: `SCOREBOARD (about 0:20). Make sure Round 1 points are entered in the Scoring panel. Say who leads, keep it light, and move on.` });

  // 7 ROUND 2 build --------------------------------------------------
  S.push({ id: 'r2', round: 2, timer: 180, tag: 'ROUND 2 | BUILD | 3:00', render: () => `<div class="slide light">${hdr('ROUND 2 OF 3', 'Build the Five-Case Plan', { timer: fmt(180), pts: ['+3', 'EACH PLAN'] })}
    <div class="body" style="top:170px"><div class="bar" style="height:80px;font-size:19px">Turn your opportunities into&nbsp;<b>five confirmed commitments.</b>&nbsp;A commitment needs a patient or opportunity, a procedure, an owner and a date.</div>
      <table class="tbl" style="margin-top:18px"><thead><tr><th style="width:5%">#</th><th style="width:34%">Patient / opportunity</th><th style="width:28%">Procedure</th><th style="width:20%">Owner</th><th>Date</th></tr></thead><tbody>${[1, 2, 3, 4, 5].map(i => `<tr><td>${i}</td><td></td><td></td><td></td><td></td></tr>`).join('')}</tbody></table>
      <div class="grid2" style="margin-top:14px"><div class="card" style="padding:12px 22px;font-size:18px"><b>Keep separate:</b> scanning habits do not count toward the five.</div><div class="card" style="padding:12px 22px;font-size:18px"><b>Finish with:</b> your next touchpoint (+3).</div></div></div>${ft('ROUND 2 | BUILD | 3:00', 7)}</div>`,
    notes: `ROUND 2: BUILD (3:00). Teams use their Round 1 list to build five confirmed commitments and enter them in the app (patient/opportunity, procedure, owner, date), plus their next touchpoint.

Say: "Say it like you would on the call. Each commitment needs all four: who or what, which procedure, who owns it, and when. Keep your scanning habit separate. It is valuable, but it does not count as one of the five."

SCORING: +3 per realistic commitment with all four parts. Missing an owner or date, or something vague ("soon", "next week"), earns 0. The next touchpoint is +3 if it names a day and what happens. Do not show the sample plan yet.`,
    key: `<b>Sample five-case plan (Office Hours 3, slide 13). Other sound answers are fine.</b><ul><li>Anterior crown patient who grinds | Crown plus night guard evaluation | Doctor, assistant scans | Crown appt</li><li>Accepted crown plan #1 | Call to schedule crown | Front desk | Friday</li><li>Accepted crown plan #2 | Call to schedule crown | Front desk | Friday</li><li>Accepted night guard plan | Call to schedule night guard | Front desk | Friday</li><li>Invisalign patient finishing | Retainers | Assistant | Named date</li></ul><b>Not commitments:</b> Friday team practice session (scanning habit, separate); “we’ll keep an eye out.”`,
    cheat: '+3 per commitment with patient, procedure, owner AND date (max 15). +3 next touchpoint.' });

  // 8 PROMISE CHECK --------------------------------------------------
  const stm = ['“We’ll keep an eye out.”', '“Our front desk will call the accepted crown patient to schedule by Friday.”', '“We’ll send something later.”', '“Our assistant will take the retainer scan for the Invisalign patient at her final visit on Thursday.”', '“Check back with me next week.”', '“We’ll do a team scanning practice session on Friday.”'];
  S.push({ id: 'r2b', round: 2, timer: 60, dark: true, tag: 'ROUND 2 | PROMISE CHECK | 1:00', render: () => `<div class="slide dark">${hdr('ROUND 2 OF 3 | CHECK', 'Commitment or Just a Promise?', { timer: fmt(60), pts: ['+2', 'EACH CAUGHT'] })}
    <div class="body" style="top:170px"><div class="bar mid" style="height:70px;font-size:26px">Which are&nbsp;<b class="l" style="margin:0 6px">NOT</b>&nbsp;real commitments? Captain taps the numbers in the app.</div>
      <div class="grid2" style="margin-top:20px;grid-auto-rows:116px">${stm.map((t, i) => `<div class="card" style="display:flex;align-items:center;gap:16px;padding:12px 20px"><span class="num">${i + 1}</span><span style="font-size:22px;line-height:1.25">${t}</span></div>`).join('')}</div></div>${ft('ROUND 2 | PROMISE CHECK | 1:00', 8)}</div>`,
    notes: `ROUND 2: PROMISE CHECK (1:00). Quick fire. Teams decide which statements are NOT real commitments and the captain taps the numbers. Read each statement slowly, then start the timer.

SCORING: +2 for each non-commitment correctly flagged (4 of them, 8 points). Flagging a real commitment as "not a commitment" earns nothing for that item. Do not reveal anything yet.`,
    key: `<b>Answers:</b> NOT commitments = 1, 3, 5, 6. Real commitments = 2, 4.`,
    cheat: '+2 for each of 1, 3, 5, 6 correctly flagged (max 8).' });

  // 9 ---------------------------------------------------------------
  const cp = [['PROMISE', 'p', '“We’ll keep an eye out.” No patient, owner or date.'], ['COMMITMENT', 'c', 'Accepted crown patient, schedule the crown, front desk, Friday.'], ['PROMISE', 'p', '“We’ll send something later.” No patient, owner or date.'], ['COMMITMENT', 'c', 'Invisalign patient, retainers, assistant, a named day.'], ['PROMISE', 'p', '“Check back with me next week.” Leaves the follow-up with you, no name.'], ['NOT ONE OF THE FIVE', 'n', 'A scanning habit is valuable, but it is tracked separately.']];
  S.push({ id: 'r2c', round: 2, tag: 'ROUND 2 | ANSWER REVEAL', render: () => `<div class="slide light">${hdr('ROUND 2 REVEAL', 'Commitment or promise?', { pts: ['+2', 'EACH CAUGHT'], sub: 'Four are not commitments. Two are. 8 points possible.' })}
    <div class="body" style="top:205px">${cp.map((r, i) => `<div style="display:flex;align-items:center;gap:16px;height:58px;margin-bottom:7px;border-radius:12px;padding:0 14px;background:${i % 2 ? '#F3F9EE' : '#E9F5E1'}"><span class="num" style="width:36px;height:36px;font-size:16px">${i + 1}</span><span class="pill ${r[1]}" style="width:210px;text-align:center">${r[0]}</span><span style="font-size:20px">${r[2]}</span></div>`).join('')}
      <div class="bar" style="height:52px;margin-top:8px;font-size:19px"><b class="l">Turn a promise into a name and a date:</b> “Which patients could we identify today, and when are they coming in?”</div></div>${ft('ROUND 2 | ANSWER REVEAL', 9)}</div>`,
    notes: `PROMISE CHECK REVEAL (about 0:45). Walk the six quickly.

Promises (+2 each, 4 total): "keep an eye out", "send something later", "check back with me next week", and the team scanning practice. The first three have no patient, owner or date. The scanning practice is a good habit (Office Hours 3, slide 13 lists it as separate) but it is not one of the five confirmed case commitments.

Real commitments: the front desk call by Friday and the Invisalign retainers on a named day. Close with the redirect from slide 12.`,
    cheat: 'Award now: +2 each for 1, 3, 5, 6.' });

  // 10 --------------------------------------------------------------
  const plan = [['Anterior crown patient who grinds', 'Crown plus night guard evaluation', 'Doctor, assistant scans', 'Crown appt'], ['Accepted crown plan #1', 'Call to schedule crown', 'Front desk', 'Friday'], ['Accepted crown plan #2', 'Call to schedule crown', 'Front desk', 'Friday'], ['Accepted night guard plan', 'Call to schedule night guard', 'Front desk', 'Friday'], ['Invisalign patient finishing', 'Retainers', 'Assistant', 'Named date']];
  S.push({ id: 'r2d', round: 2, tag: 'ROUND 2 | ANSWER REVEAL', render: () => `<div class="slide light">${hdr('ROUND 2 REVEAL', 'Lakeside sample five-case plan', { pts: ['+3', 'EACH PLAN'], sub: 'One realistic version. Other sound answers are fine. Award +3 for each with all four parts.' })}
    <div class="body" style="top:205px"><table class="tbl"><thead><tr><th style="width:34%">Patient / opportunity</th><th style="width:30%">Procedure</th><th style="width:22%">Owner</th><th>Date</th></tr></thead><tbody>${plan.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="bar" style="height:54px;margin-top:20px;font-size:19px"><b class="l">Not commitments:</b> Friday team practice session (scanning habit, separate) · “we’ll keep an eye out.”</div>
      <div class="bar mid" style="height:54px;margin-top:12px;font-size:19px"><b class="l">Next touchpoint (+3), for example:</b> “I’ll call Monday at 10 to confirm the three calls were made and the retainer date is set.”</div></div>${ft('ROUND 2 | ANSWER REVEAL', 10)}</div>`,
    notes: `SAMPLE FIVE-CASE PLAN (about 1:30). This table is the sample plan from slide 13 of Office Hours 3. Other sound answers are fine.

Award +3 per team commitment with all four parts (patient or opportunity, procedure, owner, date) that is realistic. Do not award "front desk will look into it" or "soon".

Scanning habit: valuable, but separate. It does not count toward the five. Live-patient commitments first, scanning habit second.

Next touchpoint (+3): a specific day, who does what, and what you will confirm. "Check back next week" earns 0. Debrief: "Which commitment would be easiest to lose without an owner and a date?"`,
    cheat: 'Award now: +3 per commitment (max 15) and +3 next touchpoint.' });

  // 11 SCOREBOARD 2 --------------------------------------------------
  S.push({ id: 'sb2', dark: true, tag: 'SCOREBOARD', render: (st, esc) => `<div class="slide dark">${hdr('SCOREBOARD', 'After Round 2', { sub: 'Standings after Round 2. One round to go.' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 250px;gap:26px;align-items:start"><div>${scoreTable(st, [{ h: 'Round 1', i: 0 }, { h: 'Round 2', i: 1 }], esc)}</div>
    <div class="winner"><div style="width:90px;height:90px;margin:0 auto">${TROPHY}</div><h2 style="font-size:22px">Round 2: up to 26 points</h2></div></div>${ft('SCOREBOARD', 11)}</div>`,
    notes: `SCOREBOARD (about 0:20). Confirm Round 2 points are entered. Tease the curveball: "Round 3 is worth up to 6 points, so it is still anyone's game."` });

  // 12 ROUND 3 -------------------------------------------------------
  const aaa = [['Align', 'Acknowledge the concern without dismissing it.'], ['Ask', 'Reopen the conversation and uncover what is holding them back.'], ['Assure', 'Reinforce your support and make the next step manageable.']];
  S.push({ id: 'r3', round: 3, timer: 120, dark: true, tag: 'ROUND 3 | CURVEBALL | 2:00', render: () => `<div class="slide dark">${hdr('ROUND 3 OF 3', 'The Curveball: Apply AAA', { timer: fmt(120), pts: ['+6', 'MAX'] })}
    <div class="body" style="top:170px"><div class="card mid" style="height:112px;display:flex;align-items:center;font:700 31px/1.25 Arial">“Honestly, we’re just too busy right now. Maybe we can revisit this next month.”</div>
      <div class="grid3" style="margin-top:20px">${aaa.map(a => `<div class="card" style="height:190px;color:#003B33"><div style="display:flex;align-items:center;gap:14px"><span class="num" style="width:54px;height:54px;font-size:26px">A</span><b style="font:700 30px Arial">${a[0]}</b></div><p style="font-size:21px;margin:14px 0 0;line-height:1.3">${a[1]}</p></div>`).join('')}</div>
      <div class="bar mid" style="height:70px;margin-top:18px;font-size:20px"><b class="l">Write what you would SAY for each step,</b> then finish with a specific next step: a name, an owner or a date.</div></div>${ft('ROUND 3 | CURVEBALL | 2:00', 12)}</div>`,
    notes: `ROUND 3: THE CURVEBALL (2:00). Read the objection in a realistic tone, then start the timer.

Say: "The practice just said they are too busy and want to revisit next month. Use Align, Ask, Assure. Type what you would actually say for each step, then end with a specific next step."

SCORING: up to 6. AAA = 3 (1 each for Align, Ask, Assure). Clear next touchpoint = 3. Alternative responses are welcome if they follow the framework. Do not read the example until the timer ends.`,
    key: `<b>Strong example:</b><br><b>Align:</b> “That makes sense. The schedule is full and the doctor is out next week, and I don’t want to add more to your plate.”<br><b>Ask:</b> “What feels like the heaviest part: reaching out to patients, or the team learning something new? If we only picked the easiest ones, which patients come to mind?”<br><b>Assure:</b> “These are patients you already know. Your front desk makes three calls by Friday, and I’ll check in to help with anything that comes up.”<br><b>Next step:</b> “I’ll call you Monday at 10 to confirm they’re booked.”`,
    cheat: '+1 Align, +1 Ask, +1 Assure, +3 clear next touchpoint. “Next month” is not a next step.' });

  // 13 --------------------------------------------------------------
  const ex = [['Align  +1', '“That makes sense. The schedule is full and the doctor is out next week, and I don’t want to add more to your plate.”'], ['Ask  +1', '“What feels like the heaviest part: reaching out to patients, or the team learning something new? If we only picked the easiest ones, which patients come to mind?”'], ['Assure  +1', '“These are patients you already know. Your front desk makes three calls by Friday, and I’ll check in to help with anything that comes up.”']];
  S.push({ id: 'r3a', round: 3, tag: 'ROUND 3 | ANSWER REVEAL', render: () => `<div class="slide light">${hdr('ROUND 3 REVEAL', 'A strong AAA response', { pts: ['+6', 'MAX'], sub: 'One strong example. Other responses that follow Align, Ask, Assure and end with a next step earn full credit.' })}
    <div class="body" style="top:205px">${ex.map(e => `<div class="card" style="display:flex;align-items:center;gap:22px;height:104px;margin-bottom:14px;padding:0 24px"><span class="num" style="width:56px;height:56px;font-size:26px">A</span><b style="font:700 25px Arial;width:170px">${e[0]}</b><span style="font-size:20px;line-height:1.3">${e[1]}</span></div>`).join('')}
      <div class="bar" style="height:56px;font-size:20px"><b class="l">Next step +3:</b> “I’ll call you Monday at 10 to confirm they’re booked.”</div></div>${ft('ROUND 3 | ANSWER REVEAL', 13)}</div>`,
    notes: `STRONG EXAMPLE (about 1:30). Read the example, then read out two or three team answers from the Submissions panel.

What a strong answer does:
- Align: acknowledges the concern without arguing or saying "but". Credits the real constraint.
- Ask: reopens the conversation with an open-ended question about what is holding them back, and narrows to the easiest patients. It does not pitch.
- Assure: reinforces your support and shrinks the step (three calls, by Friday).
- Next step: a specific day, a named owner and what you will confirm. Recap it out loud (patient, procedure, owner, date). That is the Office Hours 3 line: say it back and set the next touchpoint.

SCORING: +1 each for Align, Ask, Assure and +3 for a clear next touchpoint. Do not accept "let's revisit next month". Ask the room: "If the practice still says 'next month', what would you add?"`,
    cheat: 'Award now: +1 per AAA step, +3 next touchpoint (max 6).' });

  // 14 FINAL ---------------------------------------------------------
  S.push({ id: 'final', dark: true, tag: 'WRAP-UP', render: (st, esc) => {
    const w = leaders(st, [0, 1, 2], esc);
    return `<div class="slide dark">${hdr('FINAL SCORES', 'Final leaderboard', { sub: 'Final scores. Who spotted the most opportunities?' })}
    <div class="body" style="top:215px;display:grid;grid-template-columns:1fr 330px;gap:26px;align-items:start"><div>${scoreTable(st, [{ h: 'Rd 1', i: 0 }, { h: 'Rd 2', i: 1 }, { h: 'Rd 3', i: 2 }], esc)}
      <div class="bar mid" style="height:54px;margin-top:22px;font-size:18px"><b class="l">Possible points:</b> Round 1 = 14 · Round 2 = 26 · Round 3 = 6 · Total = 46</div></div>
    <div class="winner"><div style="width:110px;height:110px;margin:0 auto">${TROPHY}</div><div class="lbl" style="margin-top:14px">WINNING TEAM</div><h2>${w || '—'}</h2></div></div>${ft('WRAP-UP', 14)}</div>`; },
    notes: `FINAL LEADERBOARD (about 0:30). Check that every round is entered in the Scoring panel, then announce the winner. Celebrate out loud.

TIE-BREAKER: if teams tie, call it co-champions, or run a 20-second sudden death: each tied team says one line for "We only do crowns" using a night guard redirect, and the group votes.` });

  // 15 TAKEAWAYS -----------------------------------------------------
  const tk = [['Discover first', 'Understand why there are “no patients” before you suggest anything.'], ['Identify opportunities', 'Schedule, hygiene, open plans, patients who could come in sooner, other product lines.'], ['Secure commitments', 'Live patients first, scanning habit second. Patient, procedure, owner, date.'], ['Apply AAA', 'Align, Ask, Assure when they keep hesitating.'], ['Recap owners and dates', 'Say it back and set the next touchpoint.']];
  S.push({ id: 'take', tag: 'WRAP-UP | 1 MIN', render: () => `<div class="slide light">${hdr('TAKEAWAYS', 'What to take to your next launch')}
    <div class="body" style="top:170px">${tk.map((t, i) => `<div class="card" style="display:flex;align-items:center;gap:20px;height:72px;padding:0 22px;margin-bottom:10px"><span class="num">${i + 1}</span><b style="font:700 25px Arial;width:340px">${t[0]}</b><span style="font-size:20px">${t[1]}</span></div>`).join('')}
      <div class="bar" style="height:56px;margin-top:6px;font-size:20px"><b class="l">Your next launch:</b> discover first, use Align–Ask–Assure when they hesitate, and recap every commitment.</div></div>${ft('WRAP-UP | 1 MIN', 15)}</div>`,
    notes: `TAKEAWAYS (about 1:00). Read the five lines, then ask for one commitment: "Type one thing you will apply on your next launch." The full playbook and redirect bank live in the No Patients, No Problem playbook and Office Hours 3 (slide 12).` });

  window.GAME_DATA = { opps: r1, stm: stm, cp: cp, plan: plan, clues: clues, ex: ex, tk: tk, aaa: aaa };
  window.SLIDES = S;
})();
