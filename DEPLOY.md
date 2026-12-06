# Put the app online (free): Render + Supabase

**Result:** a public link like `https://weekly-checkin-app.onrender.com` that anyone can open
without Claude. Every submission is saved in a Supabase database, so data persists for all users.

**Why two services?** Render runs the app for free, but its free servers wipe their own disk whenever
they restart or go to sleep. Supabase gives a free Postgres database plus file storage that never wipes,
so check-ins and attachments live there.

**Free-tier notes (checked Dec 2026):** Render's free service goes to sleep after 15 minutes with no visitors
and takes about a minute to wake up on the next visit, so open the link a minute before you record the Loom.
Supabase pauses free projects after about a week with no activity; opening the app or the dashboard keeps it awake.

---

## 1. Supabase (database), about 5 minutes
1. Go to **supabase.com** → *Start your project* → sign in with GitHub.
2. **New project** → name it `weekly-checkin` → set a database password (save it) → pick a US region → *Create*.
3. When it finishes, open **SQL Editor** → *New query* → paste everything in [`supabase/schema.sql`](supabase/schema.sql) → **Run**. You should see "Success".
4. Open **Project Settings → API Keys** (or *Connect*) and copy two values:
   - **Project URL** (looks like `https://abcd1234.supabase.co`) → this is `SUPABASE_URL`
   - **Secret key** (`sb_secret_…`; on older projects the **service_role** key) → this is `SUPABASE_KEY`.
     Keep it private: it goes only into Render, never into the code or the browser.

## 2. GitHub (code): done
The code is public at **https://github.com/daxtontessmer-ai/weekly-checkin-app**.

## 3. Render (hosting), about 5 minutes
1. Go to **render.com** → sign up (no credit card needed for the free plan).
2. **New → Web Service** → **Public Git Repository** → paste `https://github.com/daxtontessmer-ai/weekly-checkin-app` → Connect.
3. Settings: Name `weekly-checkin-app` · Language **Node** · Branch `main` · Build command `npm install` · Start command `node server.js` · Instance type **Free**.
4. **Environment Variables** → add `SUPABASE_URL` and `SUPABASE_KEY` from step 1, plus `USAGE_API_KEY` (any long random text, e.g. from a password generator) → **Deploy Web Service**.
   *(Alternative: New → Blueprint reads `render.yaml`, but it needs your GitHub connected to Render.)*
4. Wait for the deploy to show **Live**, then open the `.onrender.com` link. That's your public URL for the submission.
5. Check `https://<your-app>.onrender.com/api/health`. It should say `"storage":"Supabase …"`.

## Connect the auto-tracked AI usage feed
Use the `USAGE_API_KEY` you set in Render (Environment tab). The company's AI platform (or, for the demo,
`tools/usage-agent.js`) sends usage with that key:
```bash
USAGE_API_KEY=<key from Render> node tools/usage-agent.js --simulate "Your Name" --team "Innovation" --server https://<your-app>.onrender.com
```

## Prove persistence (for the Loom)
Submit a check-in on your laptop → open the link on your phone and see it → in Render click
**Manual Deploy → Restart service** → refresh: the data is still there. In Supabase, **Table Editor → checkins**
shows the saved rows, and **Storage → checkin-files → central-repo** shows the Markdown copy of each check-in.

## Running locally still works
`node server.js` with no environment variables uses `data/checkins.json` exactly like before.
To use the hosted database locally: `SUPABASE_URL=… SUPABASE_KEY=… node server.js`.
