# AI Logger: Weekly Check-In & Emerging-Tech Evaluation App
**AI Innovation Final Exam, Question 4 (Hands-On Challenge #1)** · Daxton Tessmer

A lightweight internal web app where innovation-team members submit a weekly status
check-in plus evaluations of the new AI tools / emerging tech they tried that week.
Everything is saved to a shared data file on the server, so every person who opens the
app sees the same entries, and the data is still there after the browser or server restarts.

---

## Run it (about 30 seconds)

Requires Node.js 18 or newer (no `npm install` needed: zero dependencies).

```bash
cd "~/Documents/AI Innovation FINAL EXAM/Question 4"
node server.js
```

Then open **http://localhost:3000**. The terminal also prints a `http://<your-ip>:3000`
address: anyone on the same Wi-Fi can open that to submit and view check-ins (multi-user).

Optional:
- `node scripts/seed-demo.js` loads 3 clearly-labeled **demo** check-ins plus simulated auto-tracked AI usage so the dashboard has data.
- `node tools/usage-agent.js --simulate "Your Name" --team "Innovation"` sends one simulated day of auto-tracked AI usage.
- `node tools/send-checkin.js templates/checkin-template.md` submits a check-in from a Markdown file (the "Mac → daily send to central repo" flow from the design notes). Schedule it with cron/launchd to run automatically.
- **AI usage report upload:** in the weekly form, click "+ Upload your AI usage report (.md)", copy the prompt into whatever AI you used that week, save its reply as a `.md` file and upload it. Blank format: `templates/ai-usage-report-template.md`. The numbers feed the same chart and crutch/innovating badge as the automatic platform feed.
- `PORT=4000 node server.js` to use a different port.

## Put it online for others (free)

See **[DEPLOY.md](DEPLOY.md)**: Render (free hosting) + Supabase (free database), about 15 minutes.
When `SUPABASE_URL` and `SUPABASE_KEY` are set, the same `server.js` stores everything in Supabase
instead of the local JSON file, so data persists for every user of the public link.

## Preview without a server

`preview/preview.html` is the whole app in one file. Published as a Claude artifact it saves every submission
to the artifact's shared database (anyone the link is shared with sees them); opened as a plain file it uses
demo data in browser storage. Rebuild it after changes with `node scripts/build-preview.js`.

## Two forms + auto-tracked AI usage

- **+ Submit check-in** (weekly update): name, team, optional ≤20-word summary, accomplishments, deliverables,
  goals, blockers. New tech evaluated that week is tucked behind an optional **"+ New tech evaluated this week?"** pill.
- **+ Submit new tech**: a short form that only collects tool evaluations (name, link, 1–5 rating, description,
  use, difficulties, how others could use it, pictures/video/audio).
- **AI usage is never typed by employees.** The company's integrated AI platform sends it in the background
  (`POST /api/usage`, one record per employee per day: AI minutes, human-interaction minutes, review minutes,
  tokens, questions, % done without a human). The dashboard aggregates it per person and week and shows an
  objective **usage pattern**: *Innovating* (delegates big tasks and verifies them), *Developing*, or
  *Possible crutch* (accepts output with little review, or asks for step-by-step help but delegates little).
  It's a heuristic for coaching conversations, not a verdict on its own. `tools/usage-agent.js` simulates the feed for demos.

## How it maps to the Question 4 requirements

| Requirement | Where it is |
|---|---|
| Weekly check-in form: name, team/department, accomplishments, goals, blockers | **+ Submit check-in** button (`public/index.html`, form section) |
| New tools/tech evaluated: name, short description, optional link, 1–5 rating | Inside the weekly check-in form, **or** on its own with the **+ Submit new tech** button at the top (name, team, week + tools only); star rating 1–5 |
| Dashboard / table of all submissions | **Weekly Updates** pill (cards or Table view) and **New Tech** pill |
| Export | Export buttons: Check-ins CSV, Tools CSV (both open in Excel), JSON |
| Persistent, shared data storage | Local: `data/checkins.json` + `data/central-repo/*.md` + `data/uploads/`. Hosted: Supabase Postgres table + Storage bucket (`lib/store.js`) |
| Accessible between different users | Node server on `0.0.0.0:3000`; dashboard auto-refreshes every 8 s so new submissions from other users appear |
| AI prompts / tools / how AI helped | `AI_PROMPT_LOG.md` |

## Design (from my notebook plan)

**Data flow:** employee's Mac → stores a Markdown file with their inputs → sent to the central
repo (this server) → key metrics of employee AI use are tracked → final dashboard, with no manual
re-entry ("no human contact" step). Every web submission is also written out as a Markdown file in
`data/central-repo/`, and `tools/send-checkin.js` sends a Markdown file in the other direction.

**Two pills at the top of the screen**, one for each view:
1. **Weekly Updates**
   - Graph stats at the top: team *update metrics* (stat tiles + bar chart of AI working time vs. human interaction vs. time reviewing AI output, per person).
   - One pill per person: **"NAME: summary of week"** (10–20 words). Click the pill to open their **individual stats** (mini chart + tokens, questions, % done without a human), **outputs/deliverables**, accomplishments, goals and blockers.
2. **New Tech**, organized by tool
   - Pill = **Tool name + rating + link** + who evaluated it. Every evaluation is its own pill, so if two people rate Cursor you see both ratings separately (nothing is merged or averaged).
   - Click the pill to open the description: **use, difficulties, how others could use it**, plus any picture / video / audio attached.

**AI-use metrics captured each week** (from my "Metrics for progress update" list): minutes AI spent
working vs. human interaction, total token input from the employee, number of questions/challenges from
the human, time reviewing AI outputs, and an AI summary of how much was done without a human in the loop.

## Project structure

```
Question 4/
├── server.js               Node HTTP server + JSON API + export + file storage
├── lib/markdown.js         Check-in ⇄ Markdown (central-repo files, .md import)
├── lib/store.js            Storage: local JSON file, or Supabase when hosted
├── supabase/schema.sql     One-time database setup for hosting
├── render.yaml             Render hosting blueprint
├── DEPLOY.md               How to put it online
├── preview/                Single-file preview build (demo data)
├── public/                 Front end (index.html, styles.css, app.js), no frameworks
├── data/
│   ├── checkins.json       ← the shared database (all submissions)
│   ├── central-repo/       ← one .md file per check-in
│   └── uploads/            ← pictures / video / audio attached to tool evaluations
├── tools/send-checkin.js   Send a Markdown check-in to the server (automation)
├── templates/checkin-template.md
├── templates/ai-usage-report-template.md
├── scripts/seed-demo.js    Optional demo data
├── design-notes/          My notebook photos (the original plan)
├── AI_PROMPT_LOG.md        Prompts, AI tools, how AI improved design/code/debugging
├── TUTORIAL_AND_LOOM_PREP.md  Tutorial draft, Loom outline, screenshot checklist
└── README.md
```

## API (for the future analytics dashboard)

- `GET /api/checkins`: all check-ins (JSON)
- `POST /api/checkins`: create a check-in (validated server-side)
- `DELETE /api/checkins/:id`: remove one
- `GET /api/usage` / `POST /api/usage`: auto-tracked AI usage (POST needs `x-api-key` when `USAGE_API_KEY` is set)
- `GET /api/export?format=csv|tools|usage|json`: downloads
- `GET /api/health`: count + storage location
