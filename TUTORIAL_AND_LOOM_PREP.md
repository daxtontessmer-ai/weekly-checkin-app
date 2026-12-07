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

## Tutorial (Daxton's paragraphs, grammar-checked by Claude)

AI Logger can be opened from any computer or device through the link to the web app. The landing page shows a summary of how employees have been using AI. My idea behind this is that employees will not submit the objective facts and data about how they've used AI themselves. Instead, whatever integrated AI the company uses will automatically track these stats and upload them every week, so it works as a performance check on how people are actually using AI, not how they think they're using it, how they'd like you to believe they're using it, or what they think about AI. Until that integration exists, employees can paste the provided prompt into their AI and upload the report it writes through the AI usage pill. There is still a place for employees to submit their weekly update on projects: the **Submit check-in** button at the top of the screen. Click it and you have all the necessary fields, with an additional pill at the bottom to submit new AI tech. The **Submit new tech** button at the top takes you straight to a form for submitting a new AI tool you've used, although you can also submit it through the check-in form.

To read the dashboard, start with the main metrics at the top, which show how people have been using AI: the total number of check-ins, the time AI spent working, the minutes of human interaction with AI, the number of tokens employees input when messaging AI, the number of questions they asked AI, and how much work was done without human input. Below that is a graph of the three main metrics for each person: AI working time, human interaction time, and time spent reviewing AI output. At the bottom are pills for each person, where you can open an individual analysis. The data is stored in a SQL database, so anybody who accesses this web page on different devices sees the same submissions and data, instead of it being stored locally on one computer.

## Loom outline (~3–4 min)

1. **Intro** (15 s): what the app is for; show your notebook plan for a second.
2. **Form** (60 s): + Submit check-in → name, department dropdown, date, summary, the required fields.
   Open the AI usage pill → Copy prompt → show the .md your AI made → upload → numbers appear. Open the
   new-tech pill, add a tool with a rating. Submit.
3. **Weekly Updates** (45 s): your entry appears; chart + tiles; open your pill (stats, deliverables, badge);
   open a "Possible crutch" demo person and read the reasons; Table view; filter by week.
4. **New Tech** (30 s): + Submit new tech → add one tool → it opens on the New Tech page as its own pill (each person's rating shows separately).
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
