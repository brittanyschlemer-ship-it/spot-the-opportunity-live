# Spot the Opportunity: live gameshow (everyone in one room)

Send everyone one link. Everyone joins on their own phone or laptop, answers every question individually, and the final leaderboard shows the winner: **most correct, and quickest**. No teams and no breakout rooms.

## How a session works

**Facilitator**
1. Open your site's home page and click **Host a new game**. You land on the facilitator panel.
2. Copy the link at the top and send it to your trainers.
3. Click **Open presenter window** and share **that window** on your call. Keep the facilitator panel on your own screen.
4. Press **Next** (or the right arrow) to move through the slides. Everyone's device follows along.
5. On the four question slides (Round 1, Round 2, promise check, Round 3) press **Start**. The first question appears on every device. Answers lock when the timer hits zero. Watch "finished" climb on the presenter slide.
6. After each round, go to the reveal slide, then the recap ("how the room did"). Scores stay hidden. The standings panel is for you only.
7. The final leaderboard slide is the first time scores are shown.

**Trainers**
1. Open the link, enter your name.
2. When the facilitator starts a round, you get one question at a time. Tap an answer, then press **Lock in my answer**. Answers are final.
3. The Round 1 questions all show the Lakeside scenario. Round 3 includes a tap-to-order question.
4. After the round you see which answers were right. Your points and rank appear at the end.

## The game

| Round | Timer | Questions |
|---|---|---|
| 1: Find the hidden opportunities | 2:30 | 6 multiple choice, each with the Lakeside scenario |
| 2: Build the five-case plan | 3:00 | Which of four full plans is correct, and which next touchpoint is strongest |
| 2: Commitment or promise? | 1:00 | Which statements are not commitments, and which reply turns a promise into a name and a date |
| 3: The curveball (Align, Ask, Assure) | **5:00** | Put the steps in order, then best Align, Ask, Assure, and recap/next step |

Scoring: **1,000 points** per correct answer plus up to **500 speed bonus** (faster correct answers earn more, measured on the server from the moment the question is shown to that player). Wrong or missed = 0. Maximum 22,500. **Winner:** most points. **Tie:** fastest total answer time.

Correct answers and explanations never leave the server before a reveal slide. Each trainer sees the answer choices in a different order.

## Update an existing deployment (GitHub + Render)

You already have this running. To update:
1. In your GitHub repo, open the folder that holds `server.js` (it may be inside a folder, such as `spot-the-opportunity-live`).
2. Click **Add file > Upload files** and drag in **the contents of this zip** (everything inside the unzipped folder). Same names overwrite the old files. This also adds one **new** file, `content.js`. Click **Commit changes**.
3. Render redeploys automatically (1 to 3 minutes). When the service says **Live**, open your site and click **Host a new game**. Old games from the previous version will not carry over.

First-time setup is the same as before: a Render **Web Service**, Build Command `npm install`, Start Command `node server.js`, Health Check Path `/api/health`, environment variable `NODE_VERSION` = `22`, and Root Directory set to your folder name if the files are inside one.

## Good to know
- Free Render plan: the site sleeps when idle. Open it about 5 minutes before the session. If Render restarts it mid-session, the game is lost.
- Use the **same browser** for the facilitator panel and the presenter window (the host key is saved in that browser).
- Up to 200 trainers per game. A trainer who refreshes or loses signal returns with their name and progress. Late joiners can start any open round.
- If two trainers have the same name, the second is asked to add a last initial.

## Tests (optional)
```
npm install
npm test            # 35 checks on the game rules
node test/load.js   # 80 trainers at once
```

## Editing content
Questions, answers, timers and facilitator notes: `content.js`. Presenter slides: `public/slides.js`. Colors: `public/styles.css`, `public/player.css`.
