'use strict';
/* All game content that includes ANSWERS lives here, on the server, and is only sent to a browser at the right moment.
   Source of truth: Office Hours 3 "Putting It All Together" (slides 3, 4, 5, 6, 12, 13, 14). */

const SCENARIO = [
  'Mostly crowns and fillings',
  'An anterior crown patient is coming in two weeks, and they grind their teeth',
  'About eight hygiene visits this week',
  'Two crown patients are scheduled five weeks out',
  'The doctor is on vacation next week'
];
const O = (...t) => t.map((x, i) => ({ id: 'abcd'[i], text: x }));   // options a-d, FIRST ONE is the correct answer in the source; shuffled per player

const PLAN_A = ['1. Anterior crown patient who grinds · Crown plus night guard evaluation · Doctor, assistant scans · Crown appt', '2. Accepted crown plan #1 · Call to schedule crown · Front desk · Friday', '3. Accepted crown plan #2 · Call to schedule crown · Front desk · Friday', '4. Accepted night guard plan · Call to schedule night guard · Front desk · Friday', '5. Invisalign patient finishing · Retainers · Assistant · Named date'];
const PLAN_B = ['1. Patients who might need crowns · We\u2019ll keep an eye out · The office · Soon', '2. Hygiene patients · We\u2019ll send something later · Front desk · Next week', '3. Someone who may need a night guard · Check back with me · Doctor · Later', '4. Anyone with open treatment · We\u2019ll look into it · The office · Soon', '5. Future patients · Scan when they come in · Assistant · When we have them'];
const PLAN_C = ['1. Anterior crown patient who grinds · Crown plus night guard evaluation · Whoever is free · At some point', '2. Accepted crown plan #1 · Call to schedule crown · The office · Next week sometime', '3. Accepted crown plan #2 · Call to schedule crown · The office · Next week sometime', '4. Accepted night guard plan · Call to schedule night guard · The office · Next week sometime', '5. Invisalign patient finishing · Retainers · Whoever is free · When they come in'];
const PLAN_D = PLAN_A.slice(0, 4).concat(['5. Friday team scanning practice session · Scanning practice · Assistant · Friday']);

const STATEMENTS = ['\u201cWe\u2019ll keep an eye out.\u201d', '\u201cOur front desk will call the accepted crown patient to schedule by Friday.\u201d', '\u201cWe\u2019ll send something later.\u201d', '\u201cOur assistant will take the retainer scan for the Invisalign patient at her final visit on Thursday.\u201d', '\u201cCheck back with me next week.\u201d', '\u201cWe\u2019ll do a team scanning practice session on Friday.\u201d'];
const OBJECTION = '\u201cHonestly, we\u2019re just too busy right now. Maybe we can revisit this next month.\u201d';

// For each question, options are listed with the CORRECT ONE FIRST (id 'a'). The server shuffles them per player.
const QUESTIONS = {
  r1: [
    { id: 'r1q1', text: 'An anterior crown patient who grinds is coming in two weeks. Which opportunity should you explore?', scenario: true, window: 20,
      options: O('Add a night guard evaluation to the crown visit', 'Offer a whitening tray at the front desk', 'Ask them to move the crown until after the vacation', 'Wait until the crown is delivered, then revisit'),
      short: 'Crown patient who grinds', why: 'A crown patient who grinds is the easiest bridge to a night guard, another product line.' },
    { id: 'r1q2', text: 'About eight hygiene visits are on the schedule this week. What do you ask?', scenario: true, window: 20,
      options: O('Which of these patients have treatment that has not been scheduled yet?', 'Can the hygienists scan every patient this week?', 'Can you send me next month\u2019s hygiene schedule?', 'Which of these patients have insurance on file?'),
      short: 'Hygiene visits', why: 'Hygiene is where unscheduled treatment and patients you could bring back hide. Live-patient commitments come first, scanning habit second.' },
    { id: 'r1q3', text: 'Two patients accepted crowns and one accepted a night guard, but none have booked. What is the most realistic next step?', scenario: true, window: 20,
      options: O('Have the front desk call them to schedule, with a day set', 'Wait for them to call the office', 'Mail them a brochure', 'Ask the doctor to re-diagnose each patient'),
      short: 'Accepted but unscheduled', why: 'Accepted plans are cases that are already decided. Give them an owner and a date.' },
    { id: 'r1q4', text: 'Hygiene mentions an Invisalign patient who is finishing treatment. What opportunity does that open?', scenario: true, window: 20,
      options: O('Retainers: another product line hiding in the schedule', 'A new crown for every patient', 'Nothing, because Invisalign is not part of this practice\u2019s usual work', 'A sleep appliance for the same patient'),
      short: 'Invisalign finishing', why: 'Look past crowns. A patient finishing Invisalign needs retainers.' },
    { id: 'r1q5', text: 'Two crown patients are booked five weeks out. What do you ask?', scenario: true, window: 20,
      options: O('Could cancellations or open chairs bring them in sooner, and who could own reaching out?', 'Can we move them to after the doctor\u2019s vacation?', 'Let\u2019s wait until their appointments get closer.', 'Can we take them off the plan since they are not this month?'),
      short: 'Booked five weeks out', why: 'Ask whether cancellations or open chairs could bring patients in sooner, and give someone ownership.' },
    { id: 'r1q6', text: 'The doctor is on vacation next week. What is the best move?', scenario: true, window: 20,
      options: O('Use the week to prepare the team (practice scanning) and review upcoming opportunities when the doctor returns', 'Pause everything until the doctor is back', 'Revisit the launch next month', 'Ask the front desk to hold all cases until further notice'),
      short: 'Doctor on vacation', why: 'The vacation changes the timeline, not the opportunity. Prepare the team now and review plans when the doctor returns.' }
  ],
  r2: [
    { id: 'r2q1', type: 'mc', text: 'Which five-case plan is correct?', context: ['Lakeside launched yesterday. A real commitment names a patient or opportunity, a procedure, an owner and a date.'], window: 60,
      options: O(PLAN_A.join('\n'), PLAN_B.join('\n'), PLAN_C.join('\n'), PLAN_D.join('\n')), plan: true,
      short: 'Correct five-case plan', why: 'Plan A names a patient or opportunity, a procedure, an owner and a date for all five. Plan B is promises, C has no real owners or dates, and D counts a scanning practice session, which is a good habit but is kept separate from the five.' },
    { id: 'r2q2', text: 'Which is the strongest next touchpoint to close the plan?', window: 20,
      options: O('\u201cI\u2019ll call Monday at 10 to confirm the three calls were made and the retainer date is set.\u201d', '\u201cCheck back with me next week.\u201d', '\u201cI\u2019ll send an email sometime this week.\u201d', '\u201cLet me know if anything changes.\u201d'),
      short: 'Next touchpoint', why: 'A strong touchpoint names a day, who does what, and what gets confirmed.' }
  ],
  r2b: [
    { id: 'r2bq1', text: 'Which of these are NOT real commitments?', context: STATEMENTS.map((s, i) => (i + 1) + '. ' + s), window: 40,
      options: O('1, 3, 5 and 6', '1, 3 and 5 only', '2 and 4', '1, 2, 3 and 5'),
      detail: [['PROMISE', 'p', 'No patient, owner or date.'], ['COMMITMENT', 'c', 'Accepted crown patient, schedule the crown, front desk, Friday.'], ['PROMISE', 'p', 'No patient, owner or date.'], ['COMMITMENT', 'c', 'Invisalign patient, retainers, assistant, a named day.'], ['PROMISE', 'p', 'Leaves the follow-up with you, with no name.'], ['NOT ONE OF THE FIVE', 'n', 'A scanning habit is valuable, but it is tracked separately.']],
      short: 'Spot the promises', why: '1, 3 and 5 have no patient, owner or date. 6 is a scanning habit, which is kept separate from the five. 2 and 4 are real commitments.' },
    { id: 'r2bq2', text: 'A practice says \u201cCheck back with me next week.\u201d Which reply moves toward a real commitment?', window: 20,
      options: O('\u201cWhich patients could we identify today, and when are they coming in?\u201d', '\u201cSure, I\u2019ll check back next week.\u201d', '\u201cNo problem, send me anything you find.\u201d', '\u201cLet\u2019s revisit this when the doctor is back.\u201d'),
      short: 'Turn a promise into a name', why: 'Turn a vague promise into a name and a date: which patients, and when are they coming in?' }
  ],
  r3: [
    { id: 'r3q1', type: 'order', text: 'Put the steps in the order you would use them when a practice keeps hesitating.', context: [OBJECTION], window: 30,
      options: [{ id: 'align', text: 'Align: acknowledge the concern without dismissing it' }, { id: 'ask', text: 'Ask: reopen the conversation and uncover what is holding them back' }, { id: 'assure', text: 'Assure: reinforce your support and make the next step manageable' }, { id: 'recap', text: 'Recap: say it back and set the next touchpoint' }],
      correctOrder: ['align', 'ask', 'assure', 'recap'], short: 'AAA in order', why: 'Align, then Ask, then Assure, then recap with an owner, a date and the next touchpoint.' },
    { id: 'r3q2', text: 'Which response is the best Align?', context: [OBJECTION], window: 30,
      options: O('\u201cThat makes sense. The schedule is full and the doctor is out next week, and I don\u2019t want to add more to your plate.\u201d', '\u201cBut next month is too late. We need to do this now.\u201d', '\u201cEvery practice says that. Let me explain how Dandy works.\u201d', '\u201cOkay, let\u2019s revisit next month then.\u201d'),
      short: 'Best Align', why: 'Align acknowledges the real constraint without arguing or giving in.' },
    { id: 'r3q3', text: 'Which response is the best Ask?', context: [OBJECTION], window: 30,
      options: O('\u201cWhat feels like the heaviest part: reaching out to patients, or the team learning something new? If we only picked the easiest ones, which patients come to mind?\u201d', '\u201cCan I just send you a list of everything you could do?\u201d', '\u201cWhy can\u2019t you make time? It only takes a few minutes.\u201d', '\u201cIs there a better month for us to schedule another training?\u201d'),
      short: 'Best Ask', why: 'A good Ask reopens the conversation with an open question about what is holding them back, then narrows to the easiest patients.' },
    { id: 'r3q4', text: 'Which response is the best Assure?', context: [OBJECTION], window: 30,
      options: O('\u201cThese are patients you already know. Your front desk makes three calls by Friday, and I\u2019ll check in to help with anything that comes up.\u201d', '\u201cDon\u2019t worry, I\u2019ll handle all of it for you.\u201d', '\u201cOur support team is great, so you\u2019ll be fine.\u201d', '\u201cI\u2019ll send a long checklist of everything to do this month.\u201d'),
      short: 'Best Assure', why: 'Assure reinforces your support and makes the next step small and specific.' },
    { id: 'r3q5', text: 'Which is the best recap and next step?', context: [OBJECTION], window: 30,
      options: O('\u201cLet me say it back: the accepted crown plans and the night guard plan, front desk calls by Friday. I\u2019ll call you Monday at 10 to confirm they\u2019re booked.\u201d', '\u201cI\u2019ll check in with you sometime next month.\u201d', '\u201cLet me know when things slow down.\u201d', '\u201cI\u2019ll send a reminder email in a few weeks.\u201d'),
      short: 'Best next step', why: 'Say it back with a patient, a procedure, an owner and a date, and set a specific next touchpoint. \u201cNext month\u201d is not a next step.' }
  ]
};

const TASK = { 3: 'r1', 6: 'r2', 7: 'r2b', 11: 'r3' };
const DUR = { 3: 150, 6: 180, 7: 60, 11: 300 };                 // seconds. Round 3 is 5 minutes.
const REVEAL = { r1: 4, r2b: 8, r2: 9, r3: 12 };               // scene where each round's answers are shown
const FINAL_SCENE = 13;
const BASE = 1000, BONUS = 500;

const NAMES = ['Title', 'How to play', 'Meet the practice', 'Round 1: Find the hidden opportunities', 'Round 1 reveal', 'Round 1 recap: how the room did', 'Round 2: Build the five-case plan', 'Round 2: Commitment or promise?', 'Round 2 reveal: promises', 'Round 2 reveal: the correct plan', 'Round 2 recap: how the room did', 'Round 3: The curveball', 'Round 3 reveal', 'Final leaderboard', 'Takeaways'];

// Facilitator-only notes and keys (sent to the host connection only)
const HOST = [
  { notes: `OPEN (about 0:15). Welcome everyone. Today is not a roleplay. Everyone plays on their own phone or laptop, in this one room, so no breakout rooms are needed.\n\nBEFORE YOU START: make sure everyone has joined from your link (watch the joined count). Late joiners can jump in any time.\n\nSay: "Three rounds, one fictional practice. Everyone answers on their own. Correct answers earn points, and answering faster earns a bonus. Scores stay hidden until the end."` },
  { notes: `HOW TO PLAY (about 1:00). Read the three ideas.\n\n- Join: everyone is on the link already.\n- Answer: each question has answer choices. You tap an answer, then Lock in. You cannot change a locked answer.\n- Score: 1,000 points for each correct answer, plus up to 500 bonus for answering quickly. Highest total wins. Ties go to the faster total time.\n\nScores are hidden until the final leaderboard. After each round you'll see the right answers and how the room did, but not who's winning.`, cheat: 'Max 22,500 points: 15 questions x (1,000 + up to 500 speed bonus).' },
  { notes: `MEET THE PRACTICE (about 1:00). Read the five facts out loud, then the objection. This is the Lakeside Family Dental example from slide 5 of Office Hours 3.\n\nAsk: "Would you stop at 'we don't have patients'?" They should say no. The same facts appear on every Round 1 question, so nobody needs to remember them.` },
  { notes: `ROUND 1 (2:30). Press Start when you finish reading the task. Everyone sees question 1 on their device, and each question shows the Lakeside scenario.\n\nSay: "Six questions, one at a time. Tap an answer, then Lock in. Go as fast as you can while being right. A bonus goes to fast, correct answers."\n\nWatch the "finished" count on the presenter slide. Give a warning at 30 seconds. At zero say "Time" and go to the reveal.`, key: `<b>Round 1 answers (each worth 1,000 + speed bonus):</b><ul><li>1. Night guard evaluation with the crown visit</li><li>2. Ask which hygiene patients have unscheduled treatment</li><li>3. Front desk calls with a day set</li><li>4. Retainers (Invisalign patient finishing)</li><li>5. Cancellations or open chairs to bring them in sooner, with an owner</li><li>6. Prepare the team and scan practice, review plans on return</li></ul>`, cheat: 'Auto-scored. 6 questions, 1,000 each + up to 500 speed bonus.' },
  { notes: `ROUND 1 REVEAL (about 1:30). The slide shows the correct answers. Talk through the two most-missed (see the recap slide next for percentages).\n\nTeaching moments: the anterior crown patient who grinds is the easiest bridge to a night guard; hygiene is where unscheduled treatment and recall patients hide; the doctor's vacation changes the timeline, not the opportunity. This matches slides 3, 5, 12 and 13 of Office Hours 3.` },
  { notes: `ROUND 1 RECAP (about 0:20). The bars show the percentage of the room that got each question right. Point out the lowest bar and ask: "Why do you think that one was tricky?" Individual scores stay hidden until the end.` },
  { notes: `ROUND 2: BUILD (3:00). Two questions: which five-case plan is correct, and which next touchpoint is strongest. Press Start when you finish reading the task.\n\nSay: "Read the four plans carefully. A real commitment has a patient or opportunity, a procedure, an owner and a date. Watch for promises and for things that sound good but aren't a case commitment."`, key: `<b>Correct plan = Plan A</b> (patient/opportunity, procedure, owner, date for all five; matches slide 13).<ul><li>B is promises with no owners or dates</li><li>C has vague owners and dates</li><li>D counts the Friday scanning practice session as one of the five (it is a separate habit)</li></ul><b>Strongest next touchpoint:</b> "I'll call Monday at 10 to confirm the three calls were made and the retainer date is set."`, cheat: 'Auto-scored: plan (up to 1,500) + touchpoint (up to 1,500).' },
  { notes: `ROUND 2: PROMISE CHECK (1:00). Quick fire: which statements are not real commitments, and which reply turns a promise into a name and a date. Press Start.`, key: `<b>Answers:</b> NOT commitments = 1, 3, 5 and 6 (6 is the scanning habit, separate). Real commitments = 2 and 4.<br><b>Best reply:</b> "Which patients could we identify today, and when are they coming in?"`, cheat: 'Auto-scored.' },
  { notes: `PROMISE CHECK REVEAL (about 0:45). Walk through the statements quickly. The first three promises have no patient, owner or date. The scanning practice is valuable (slide 13 lists it as separate) but is not one of the five. The front desk call and the Invisalign retainers are real commitments.` },
  { notes: `PLAN REVEAL (about 1:30). This table is the sample plan from slide 13 of Office Hours 3. Other sound answers are fine in the field, but here Plan A is the only one that names all four parts for every case.\n\nReinforce: live-patient commitments first, scanning habit second. Ask: "Which commitment would be easiest to lose without an owner and a date?"` },
  { notes: `ROUND 2 RECAP (about 0:20). Show how the room did across both Round 2 pieces. Ask which was the hardest question and why.` },
  { notes: `ROUND 3: THE CURVEBALL (5:00). Read the objection in a realistic tone, then press Start. Five questions: put AAA in order, then pick the best Align, Ask, Assure, and recap/next step.\n\nSay: "The practice just said they are too busy and want to revisit next month. Work through the five questions in order. Take the time you need, but speed earns a bonus."\n\nRound 3 has a 5-minute timer so there is time to read the options carefully.`, key: `<b>Answers:</b><ul><li>Order: Align, Ask, Assure, Recap</li><li>Align: acknowledges the full schedule and the doctor being out</li><li>Ask: open question about the heaviest part, then the easiest patients</li><li>Assure: three calls by Friday, you'll check in</li><li>Recap: say it back, Monday at 10 call</li></ul>`, cheat: 'Auto-scored. 5 questions.' },
  { notes: `ROUND 3 REVEAL (about 1:30). Read the strong response. What a strong answer does: Align acknowledges the concern without arguing; Ask reopens with an open question about what is holding them back; Assure shrinks the step; the recap says it back with a patient, procedure, owner and date and sets a specific next touchpoint. "Next month" is not a next step.\n\nAsk the room: "If the practice still says 'next month', what would you add?"` },
  { notes: `FINAL LEADERBOARD (about 0:30). This is the first time scores appear. The winner is the highest total (correct answers plus speed bonus). Ties go to the faster total time. Celebrate out loud and invite the top three to share what they would say first to a practice that says "we don't have patients."`, cheat: 'Winner = most points; tie-break = fastest total answer time.' },
  { notes: `TAKEAWAYS (about 1:00). Read the five lines, then ask: "Type one thing you will apply on your next launch." The full playbook and redirect bank live in No Patients, No Problem and Office Hours 3 (slide 12).` }
];

module.exports = { STATEMENTS, SCENARIO, QUESTIONS, TASK, DUR, REVEAL, FINAL_SCENE, BASE, BONUS, NAMES, HOST, SCENES: 15 };
