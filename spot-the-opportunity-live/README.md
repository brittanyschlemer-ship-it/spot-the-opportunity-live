# Spot the Opportunity: live team gameshow

Send trainers one link. They join from their phones or laptops, pick a team, and play the three rounds together. The facilitator runs everything from a control panel and shares a clean presenter window.

## How a session works

**Facilitator**
1. Open your site's home page and click **Host a new game**. You land on the facilitator panel.
2. Copy the link at the top and send it to your trainers (chat, email, calendar invite).
3. Click **Open presenter window** and share **that window** on your call. Keep the facilitator panel on your own screen.
4. Click **Next** (or press the right arrow) to move through the slides. Trainers' phones follow along automatically.
5. On the Round 1, Round 2, promise-check and Round 3 task slides, press **Start**. Every phone counts down together and typing locks at zero.
6. After a round, read the Submissions panel and click the chips and checkmarks to award points. Promise-check points are automatic. Open the scoreboard slides when you are ready to show scores.
7. If someone joins the wrong team, move them in the Teams and Trainers panel.

**Trainers**
1. Open the link, enter your name, tap your team.
2. The first person on a team becomes **captain** and does the typing. Everyone else watches the captain's answers appear live while the team talks. Anyone can tap **Take over as captain** if the captain drops.
3. Answers save automatically. When the timer hits zero, typing locks.

Trainers see scores only on the scoreboard slides, and see other teams' answers never.

## Put it on the internet (GitHub + Render, about 10 minutes)

### 1. GitHub
1. On github.com click **+ > New repository**, name it `spot-the-opportunity-live`, click **Create repository**.
2. Click **uploading an existing file**.
3. Unzip the download, open the unzipped folder, and drag **everything inside it** onto the page (not the outer folder). Click **Commit changes**.
4. Check: your repo's main page shows `server.js`, `package.json`, and a `public` folder.

### 2. Render (a Web Service, not a Static Site)
1. render.com > **New +** > **Web Service** > pick your repo.
2. Fill in:
   - **Language:** Node
   - **Branch:** `main`
   - **Root Directory:** leave empty (if you uploaded the folder itself, type that folder's name)
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Instance type:** Free to try; Starter ($7/month) for session day (see below)
3. Open **Advanced** and set **Health Check Path** to `/api/health`. Add an environment variable `NODE_VERSION` = `22`.
4. Click **Create Web Service**. When the log says `Spot the Opportunity live server`, you're live.
5. Your link looks like `https://spot-the-opportunity-live.onrender.com`. Open it, click **Host a new game**.

### Free vs paid
- **Free:** the site sleeps after about 15 minutes of no use, and wakes in 30 to 60 seconds. **Open the site 5 minutes before your session.** If Render restarts the service mid-session, the game is lost.
- **Starter ($7/month):** always on, so no wake-up wait. You can cancel after your session.
- Game state is saved to a file, but on Render it does not survive redeploys unless you add a paid persistent disk. For a one-hour session this does not matter.

## Good to know
- The facilitator must use the **same browser** for the facilitator panel and the presenter window (the host key is saved in that browser). Don't clear site data mid-session.
- If you lose the host browser, you can't take over that game. Start a new one.
- Keep the facilitator panel open: it is also where you award points.
- Trainers can rejoin any time with the same link on the same device and keep their name and team.
- Up to 120 trainers per game, 3 teams.

## Tests (optional)
```
npm install
npm test            # server rules: 27 checks
node test/load.js   # 60 trainers at once
```

## Editing content
Slide text, notes and answer keys: `public/slides.js`. Colors and layout: `public/styles.css`, `public/player.css`.
