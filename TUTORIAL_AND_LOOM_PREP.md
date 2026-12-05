# Question 4: Tutorial draft, Loom outline, screenshot checklist

> Prep notes for Daxton. Rewrite the tutorial in your own words before submitting.

## Tutorial draft (1–2 paragraphs)

The Innovation Team Check-In app is a small web application that collects weekly status updates and
emerging-technology evaluations from every member of the team. To use it, start the server with
`node server.js` inside the Question 4 folder and open http://localhost:3000 (teammates on the same
network use the address printed in the terminal). Click **+ Submit check-in** and fill in your name,
team, a 10–20 word summary of your week, accomplishments, deliverables, goals for next week and any
blockers. Employees never type their AI-use numbers: the company's integrated AI platform sends them automatically
in the background (minutes AI worked vs. minutes of human interaction, time reviewing AI output, tokens,
questions asked, and how much was done without a human in the loop). If you evaluated a new tool, click the
optional "New tech evaluated this week?" pill to add it, with a short description, optional link, a
1–5 star rating, how you used it, difficulties, how others could use it, and optional pictures, video
or audio. You can also import a filled-in Markdown check-in with **Import .md**. To log a new tool on its own, without a full check-in, click **+ Submit new tech** at the top.

Submissions are saved to a shared JSON database on the server (plus a Markdown copy of each check-in
in a "central repo" folder), so every user sees the same data and it survives a refresh or restart.
The dashboard has two pills at the top. **Weekly Updates** shows team metric tiles and a chart of AI
time vs. human time (auto-tracked), then one pill per person with a usage-pattern badge (Innovating, Developing or Possible crutch) ("Name: summary of the week") that opens their individual
stats, deliverables, goals and blockers. You can switch to a Table view and filter by week, team or
keyword. **New Tech** groups every evaluation by tool, showing the tool name, average rating and link;
clicking a tool opens what it is, how people used it, the difficulties and how others could use it.
The Export buttons download all check-ins or all tool evaluations as CSV (opens in Excel) or JSON.

## Loom outline (~3–4 min)

1. **Start** (15 s): Terminal: `node server.js`; point out the localhost + Wi-Fi URLs and "Shared data file: data/checkins.json".
2. **Form** (60 s): Submit a real check-in with every required field, 2 tools, star ratings, and one screenshot attachment.
2b. **New tech only** (20 s): Click **+ Submit new tech** at the top, add one tool with a rating, submit, and it opens on the New Tech page.
3. **Weekly Updates** (45 s): New entry appears; metric tiles + chart; click your pill to show individual stats + deliverables; switch to Table; filter by week.
3b. **Auto-tracked metrics** (30 s): Explain that AI usage comes from the AI platform, not the employee. Run `node tools/usage-agent.js --simulate "Your Name"` and watch your stats + usage-pattern badge appear. Open a "Possible crutch" person and read the reasons.
4. **New Tech** (30 s): Tools organized by tool; open one to show use / difficulties / how others could use it + attachment.
5. **Persistence + multi-user** (30 s): Open the app in a second browser (or phone on Wi-Fi), submit there, watch it appear on the first within ~8 s. Stop the server (Ctrl+C), restart, refresh: data is still there. Show `data/checkins.json` and a file in `data/central-repo/`.
6. **Export** (15 s): Click Check-ins CSV and open it in Excel/Numbers.
7. **How AI helped** (30 s): Notebook plan → Claude built it → testing found bugs (see AI_PROMPT_LOG.md).

## Screenshot checklist

- [ ] Functional form with ALL required fields visible and filled (name, team, accomplishments, goals, blockers, tool name, description, link, rating). Take 2 screenshots if needed (top half / tools section).
- [ ] Weekly Updates dashboard showing several weekly submissions (tiles + chart + pills).
- [ ] An opened person pill (individual stats + deliverables).
- [ ] Table view of all submissions.
- [ ] New Tech view with a tool opened.
- [ ] Exported CSV open in Excel (optional, proves export).
- [ ] Terminal showing the server running + `data/checkins.json` (optional, proves persistence).

Tip: run `node scripts/seed-demo.js` first if you want extra (demo-labeled) entries, or better, have
2–3 classmates submit real check-ins from their laptops on the same Wi-Fi.
