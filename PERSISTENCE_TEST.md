# AI Logger: Persistence Test Report

**Live app:** https://ai-logger-8vyl.onrender.com
**Storage:** Supabase Postgres database (table `checkins`, table `usage_events`), reached by the Render web server.
**Tested:** Sun Dec 6, 2026, 6:45–6:49 PM CT, by Claude (Claude in Chrome on Daxton's browser), at Daxton's request.
**Screenshots:** `persistence-evidence/`

## Why this proves persistence

Render's free servers keep **nothing** on their own disk: every restart or redeploy starts from a clean copy
of the code. So if entries are still there after a restart, they can only have come from the shared
Postgres database. Every visitor's browser reads from that same database through the same URL, so
anyone on any device sees the same data.

## Tests and results

| # | Test | Result |
|---|------|--------|
| 1 | Health check `/api/health` on the live site | ✅ `ok: true`, storage = Supabase (Postgres) |
| 2 | Save 3 labeled demo check-ins (with AI usage reports) through the live API | ✅ 3 × HTTP 201; read back 3 check-ins + 3 usage records |
| 3 | Save Test 1 (weekly check-in) and Test 2 (tech-only: Perplexity) through the API, then read back by ID | ✅ both HTTP 201, both found by ID (count 3 → 5) |
| 4 | Fill out and submit **Test 3 through the real web form** (name, Analytics dropdown, summary, accomplishments, goals, blockers) | ✅ "Check-in saved for the whole team ✓", count 5 → 6 (screenshots 1–2) |
| 5 | **Server redeploy** (6:46 PM): new server process started | ✅ startup log: "Supabase … (3 check-ins loaded)" (everything saved before it) |
| 6 | **Manual "Restart service"** in Render (6:47 PM) | ✅ startup log: "Supabase … (6 check-ins loaded)" (screenshots 3–4) |
| 7 | After the restart, read the list 3 times in a row (no cache) | ✅ 6/6 each time; Test 1, 2 and 3 all present |
| 8 | Save Test 4 **after** the restart, with an AI usage report | ✅ HTTP 201; check-ins 7; usage records 4 (Test 4's report included) |
| 9 | Query the database directly in Supabase's SQL editor | ✅ 7 rows, the same names, teams and dates (screenshot 5) |
| 10 | Full page reload of the dashboard | ✅ "Live · 7 submissions"; all pills and chart show (screenshot 6) |

**Result: 10 of 10 passed.** Nothing was lost across 2 server restarts, multiple page reloads, or reads
straight from the database.

## Not tested from here
- A second physical device. The test ran in one Chrome browser (Claude's own cloud machine is blocked from
  onrender.com by its network rules). Because the server keeps no local copy and every browser reads the same
  database, a phone or another computer sees the same data. Daxton can show this in the Loom: open the link
  on a phone and point out the same entries.

## Test entries
`Test 1–4` and the `Demo –` entries are clearly labeled. Delete them from the dashboard before real use, or
keep them for the Loom.
