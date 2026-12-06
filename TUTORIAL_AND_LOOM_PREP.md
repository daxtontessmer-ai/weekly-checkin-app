# Question 4: Tutorial draft, Loom outline, screenshot checklist

> Prep notes for Daxton. Rewrite the tutorial in your own words before submitting.
> Updated Dec 6, 2026 to match the current app.

## What you submit for Question 4 (in your Notion copy + Blackboard)

1. Live URL **or** video proof: the Loom (and the public Render link if it's set up)
2. `Question 4 - Project.zip` (Claude builds it once, at the very end)
3. Tutorial: the 1–2 paragraphs below, in your words + Loom link
4. AI section: link or paste from `AI_PROMPT_LOG.md` (prompts, tools, how AI helped)
5. Screenshot: dashboard with weekly submissions
6. Screenshot: the working form

## Tutorial draft (1–2 paragraphs)

The Innovation Team Check-In app collects weekly status updates and emerging-technology evaluations
from everyone on the team and shows them on one shared dashboard. Open the app (the shared link, or run
`node server.js` in the Question 4 folder and go to http://localhost:3000) and click **+ Submit check-in**.
Enter your name, pick your department (Tech, Marketing or Analytics), choose the date, write a 1–20 word
summary of your week, then your accomplishments, deliverables, goals for next week and blockers. Two
optional pills keep the form short: **Upload your AI usage report** gives you a prompt to paste into
whatever AI you used that week; it writes a small .md file with your AI minutes, human minutes, review
time, tokens, questions and autonomy, which you upload. **New tech evaluated this week?** lets you add a
tool with a description, link, 1–5 star rating, how you used it, difficulties, how others could use it,
and pictures, video or audio. To log just a new tool, use **+ Submit new tech** at the top.

Every submission is saved to a shared database, not your browser, so it is still there after a refresh
and anyone who opens the app on another computer sees the same entries. The dashboard has two pills at
the top. **Weekly Updates** shows AI-vs-human time for the team and one "Name: summary" pill per person
that opens their stats, deliverables and a usage badge (Innovating, Developing or Possible crutch, based
on how much they delegate to AI and how much they review its work). **New Tech** groups every evaluation
by tool with its average rating and link. A Table view, filters, and CSV/JSON export (opens in Excel)
make it easy to report up to leadership.

## Loom outline (~3–4 min)

1. **Intro** (15 s): what the app is for; show your notebook plan for a second.
2. **Form** (60 s): + Submit check-in → name, department dropdown, date, summary, the required fields.
   Open the AI usage pill → Copy prompt → show the .md your AI made → upload → numbers appear. Open the
   new-tech pill, add a tool with a rating. Submit.
3. **Weekly Updates** (45 s): your entry appears; chart + tiles; open your pill (stats, deliverables, badge);
   open a "Possible crutch" demo person and read the reasons; Table view; filter by week.
4. **New Tech** (30 s): + Submit new tech → add one tool → it opens on the New Tech page grouped by tool.
5. **Persistence** (30 s): reload the page, entry is still there; open the same link on your phone or a
   second computer and show the same data. (That's requirement 3.)
6. **Export** (15 s): Check-ins CSV → open in Excel/Numbers.
7. **How AI helped** (30 s): notebook → Claude built and tested it → bugs it caught → AI_PROMPT_LOG.md.

## Screenshot checklist

- [ ] Form, top half filled in (name, department, date, summary, accomplishments, goals, blockers)
- [ ] Form, AI usage pill open with the numbers showing + new-tech pill open with a rated tool
- [ ] Weekly Updates dashboard with several submissions (chart + pills)
- [ ] One person's pill opened (stats + deliverables + badge)
- [ ] New Tech view with a tool opened
- [ ] Optional: Table view, exported CSV in Excel

## Test file for the AI usage upload

If you want to demo the upload without waiting on an AI, save this as `ai-usage-report.md`:

```
# AI Usage Report
- Employee: Daxton Tessmer
- Week of: 2026-11-30
- AI tools used: Claude, ChatGPT
- AI minutes: 240
- Human minutes: 90
- Review minutes: 60
- Tokens: 45000
- Questions: 55
- Autonomy %: 60

## Summary
Claude built and tested my Question 4 app from my notebook plan; I reviewed every change and tested it myself.
```
