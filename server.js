// Weekly Check-In & Emerging-Tech Evaluation App
// Zero-dependency Node.js server: serves the web app and stores every check-in where all users share it:
//  • locally: data/checkins.json (+ Markdown copies in data/central-repo/, attachments in data/uploads/)
//  • hosted:  Supabase Postgres + Storage when SUPABASE_URL and SUPABASE_KEY are set (see DEPLOY.md)
//
// Run:  node server.js      then open http://localhost:3000
// Others on the same Wi-Fi can open http://<your-computer-ip>:3000

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { toMarkdown } = require('./lib/markdown');
const { createStore } = require('./lib/store');
const Usage = require('./lib/usage');
const USAGE_API_KEY = process.env.USAGE_API_KEY || ''; // set this when hosted so only the AI platform can send usage

const PORT = Number(process.env.PORT) || 3000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const MAX_BODY = 60 * 1024 * 1024; // 60 MB (attachments are sent base64)
const MAX_ATTACHMENT = 40 * 1024 * 1024;
const store = createStore(ROOT); // JSON file locally, Supabase when SUPABASE_URL/SUPABASE_KEY are set

// ---------- helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.gif': 'image/gif', '.webp': 'image/webp', '.heic': 'image/heic',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
  '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.md': 'text/markdown; charset=utf-8', '.csv': 'text/csv; charset=utf-8',
};
function send(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', ...extra });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) { reject(Object.assign(new Error('Submission too large (60 MB max).'), { status: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
const str = (v, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = v => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'item';

function mondayOf(dateStr) {
  const d = dateStr ? new Date(dateStr + 'T12:00:00') : new Date();
  if (isNaN(d)) return mondayOf();
  const day = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - day);
  return d.toISOString().slice(0, 10);
}

async function saveAttachment(checkinId, toolIdx, att) {
  const name = str(att.name, 120) || 'file';
  const type = str(att.type, 100);
  if (!/^(image|video|audio)\//.test(type)) throw Object.assign(new Error(`"${name}" is not a picture, video or audio file.`), { status: 400 });
  const b64 = String(att.data || '').replace(/^data:[^;]+;base64,/, '');
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length) throw Object.assign(new Error(`"${name}" was empty.`), { status: 400 });
  if (buf.length > MAX_ATTACHMENT) throw Object.assign(new Error(`"${name}" is over 40 MB.`), { status: 413 });
  const ext = (path.extname(name).toLowerCase().match(/^\.[a-z0-9]{1,5}$/) || [''])[0];
  const fileName = `${toolIdx}-${slug(path.basename(name, ext))}${ext}`;
  const url = await store.saveFile(checkinId, fileName, buf, type);
  return { name, type, size: buf.length, url };
}

const validDay = d => (/^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(new Date(d + 'T12:00:00')) ? d : new Date().toISOString().slice(0, 10));
const DEPARTMENTS = ['Tech', 'Marketing', 'Analytics']; // the form's dropdown

function validateAndBuild(input) {
  const errors = [];
  const techOnly = input.type === 'tech'; // quick "new tech" submission: name, team, week + tools only
  const c = {
    id: crypto.randomUUID(),
    type: techOnly ? 'tech' : 'checkin',
    submittedAt: new Date().toISOString(),
    name: str(input.name, 100),
    team: str(input.team, 100),
    date: validDay(str(input.date || input.weekOf, 10)), // the exact date the person picked (default: today)
    weekOf: '', // Monday of that week, used to group and filter
    summary: str(input.summary, 300),
    accomplishments: str(input.accomplishments),
    deliverables: (Array.isArray(input.deliverables) ? input.deliverables : String(input.deliverables || '').split('\n'))
      .map(d => str(d, 300)).filter(Boolean).slice(0, 30),
    goals: str(input.goals),
    blockers: str(input.blockers),
    tools: [],
  };
  c.weekOf = mondayOf(c.date);
  if (!c.name) errors.push('Your name is required.');
  if (!c.team) errors.push('Team or department is required.');
  else if (!DEPARTMENTS.includes(c.team)) errors.push(`Pick a department: ${DEPARTMENTS.join(', ')}.`);
  if (!techOnly) {
    if (!c.accomplishments) errors.push('Weekly accomplishments are required.');
    if (!c.goals) errors.push('Goals for the upcoming week are required.');
    if (!c.blockers) errors.push('Challenges / blockers are required (write "None" if there are none).');
    const words = c.summary.split(/\s+/).filter(Boolean).length;
    if (words < 1) errors.push('Summary of your week is required (1 to 20 words).');
    if (words > 20) errors.push(`Keep the week summary to 20 words or fewer (it has ${words}).`);
    // Optional AI usage report (.md) the employee's own AI wrote for them; parsed in the browser and re-checked here
    if (input.aiReport && typeof input.aiReport === 'object') {
      const r = input.aiReport;
      if (num(r.aiMinutes) == null) errors.push('The AI usage report needs at least "AI minutes". Re-run the prompt and upload the new file.');
      else c.aiReport = { fileName: str(r.fileName, 200), aiTools: str(r.aiTools, 300),
        ...Object.fromEntries(Usage.USAGE_FIELDS.map(f => [f, num(r[f]) ?? 0])), autonomyPct: Math.min(100, num(r.autonomyPct) ?? 0),
        aiSummary: str(r.aiSummary, 2000) };
    }
  }

  const tools = Array.isArray(input.tools) ? input.tools.slice(0, 20) : [];
  tools.forEach((t, i) => {
    const name = str(t.name, 100);
    if (!name) return; // skip blank rows
    const rating = Math.round(Number(t.rating));
    let link = str(t.link, 500);
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
    if (!(rating >= 1 && rating <= 5)) errors.push(`Give "${name}" a rating from 1 to 5.`);
    const description = str(t.description, 2000);
    if (!description) errors.push(`Add a short description for "${name}".`);
    c.tools.push({
      name, rating, link, description,
      use: str(t.use, 2000), difficulties: str(t.difficulties, 2000), othersUse: str(t.othersUse, 2000),
      _attachments: Array.isArray(t.attachments) ? t.attachments.slice(0, 5) : [],
      _idx: i,
    });
  });
  if (techOnly && !c.tools.length) errors.push('Add at least one tool or technology you evaluated.');
  return { c, errors };
}

// ---------- auto-tracked usage ----------
function buildUsage(e) {
  const employee = str(e.employee, 100);
  if (!employee) throw Object.assign(new Error('Each usage record needs an "employee".'), { status: 400 });
  const day = /^\d{4}-\d{2}-\d{2}$/.test(e.day) ? e.day : new Date().toISOString().slice(0, 10);
  const r = { id: crypto.randomUUID(), receivedAt: new Date().toISOString(), employee, team: str(e.team, 100), day,
    weekOf: Usage.mondayOf(day), source: str(e.source, 100) || 'AI platform' };
  for (const f of Usage.USAGE_FIELDS) r[f] = num(e[f]) ?? 0;
  r.autonomyPct = Math.min(100, num(e.autonomyPct) ?? 0);
  r.aiSummary = str(e.aiSummary, 2000);
  return r;
}

// ---------- export ----------
function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function toCsv(rows) { return '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n') + '\r\n'; }

function exportCheckinsCsv(all, usage = []) {
  const aggCache = new Map();
  const aggFor = (week, name) => {
    if (!aggCache.has(week)) aggCache.set(week, Usage.aggregate(usage, { week }));
    return aggCache.get(week).get(Usage.personKey(name)) || {};
  };
  const rows = [[
    'Submitted At', 'Date', 'Week Of', 'Name', 'Team/Department', 'Summary of Week', 'Weekly Accomplishments',
    'Deliverables', 'Goals for Upcoming Week', 'Challenges/Blockers', '[Auto] AI Minutes Working',
    '[Auto] Human Interaction Minutes', '[Auto] Minutes Reviewing AI Output', '[Auto] Tokens Input', '[Auto] Questions to AI',
    '[Auto] Done Without Human in Loop (%)', '[Auto] Usage Pattern', 'Tools Evaluated (name - rating/5)', 'ID',
  ]];
  for (const c of all.filter(x => x.type !== 'tech')) {
    const m = aggFor(c.weekOf, c.name);
    rows.push([c.submittedAt, c.date || '', c.weekOf, c.name, c.team, c.summary, c.accomplishments, (c.deliverables || []).join('; '),
      c.goals, c.blockers, m.aiMinutes, m.humanMinutes, m.reviewMinutes, m.tokensInput, m.humanQuestions,
      m.autonomyPct, m.pattern?.label, (c.tools || []).map(t => `${t.name} - ${t.rating}/5`).join('; '), c.id]);
  }
  return toCsv(rows);
}
function exportUsageCsv(usage) {
  const rows = [['Day', 'Week Of', 'Employee', 'Team/Department', 'Source', 'AI Minutes Working', 'Human Interaction Minutes',
    'Minutes Reviewing AI Output', 'Tokens Input', 'Questions to AI', 'Done Without Human in Loop (%)', 'AI Summary', 'Received At']];
  for (const e of [...usage].sort((a, b) => a.day.localeCompare(b.day))) rows.push([e.day, e.weekOf, e.employee, e.team, e.source,
    e.aiMinutes, e.humanMinutes, e.reviewMinutes, e.tokensInput, e.humanQuestions, e.autonomyPct, e.aiSummary, e.receivedAt]);
  return toCsv(rows);
}
function exportToolsCsv(all, host) {
  const rows = [['Date', 'Week Of', 'Tool/Technology', 'Rating (1-5)', 'Link', 'Short Description', 'How It Was Used',
    'Difficulties', 'How Others Could Use It', 'Evaluated By', 'Team/Department', 'Attachments']];
  for (const c of all) for (const t of c.tools || []) {
    rows.push([c.date || '', c.weekOf, t.name, t.rating, t.link, t.description, t.use, t.difficulties, t.othersUse, c.name, c.team,
      (t.attachments || []).map(a => `http://${host}${a.url}`).join(' ')]);
  }
  return toCsv(rows);
}

// ---------- server ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const p = decodeURIComponent(url.pathname);

    if (p === '/api/checkins' && req.method === 'GET') {
      const all = (await store.list()).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
      return send(res, 200, all);
    }
    if (p === '/api/checkins' && req.method === 'POST') {
      let input;
      try { input = JSON.parse(await readBody(req)); }
      catch (e) { return send(res, e.status || 400, { errors: [e.status ? e.message : 'Could not read the submission.'] }); }
      const { c, errors } = validateAndBuild(input || {});
      if (errors.length) return send(res, 400, { errors });
      try {
        for (const t of c.tools) {
          t.attachments = [];
          for (const a of t._attachments) t.attachments.push(await saveAttachment(c.id, t._idx, a));
          delete t._attachments; delete t._idx;
        }
      } catch (e) {
        await store.discardFiles(c.id);
        return send(res, e.status || 400, { errors: [e.message] });
      }
      const mdName = `${c.date}_${slug(c.name)}_${c.id.slice(0, 8)}.md`;
      c.markdownPath = `central-repo/${mdName}`;
      await store.add(c);
      if (c.aiReport) await store.addUsage([buildUsage({ ...c.aiReport, employee: c.name, team: c.team, day: c.date,
        source: `Uploaded report${c.aiReport.aiTools ? ' (' + c.aiReport.aiTools + ')' : ''}` })]);
      await store.saveMarkdown(mdName, toMarkdown(c)).catch(e => console.error('Markdown copy failed:', e.message));
      console.log(`[${new Date().toLocaleTimeString()}] New check-in from ${c.name} (${c.team}), ${c.tools.length} tool(s)`);
      return send(res, 201, c);
    }
    if (p === '/api/usage' && req.method === 'GET') return send(res, 200, await store.listUsage());
    if (p === '/api/usage' && req.method === 'POST') {
      if (USAGE_API_KEY && req.headers['x-api-key'] !== USAGE_API_KEY) return send(res, 401, { errors: ['Missing or wrong x-api-key.'] });
      let input;
      try { input = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { errors: ['Body must be JSON.'] }); }
      let records;
      try { records = (Array.isArray(input) ? input : [input]).slice(0, 1000).map(buildUsage); }
      catch (e) { return send(res, e.status || 400, { errors: [e.message] }); }
      await store.addUsage(records);
      console.log(`[${new Date().toLocaleTimeString()}] Received ${records.length} auto-tracked usage record(s)`);
      return send(res, 201, { received: records.length });
    }
    const del = p.match(/^\/api\/checkins\/([0-9a-f-]{36})$/);
    if (del && req.method === 'DELETE') {
      const removed = await store.remove(del[1]);
      if (!removed) return send(res, 404, { errors: ['Not found'] });
      return send(res, 200, { ok: true });
    }
    if (p === '/api/export' && req.method === 'GET') {
      const all = (await store.list()).sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
      const usage = await store.listUsage();
      const fmt = url.searchParams.get('format') || 'csv';
      const stamp = new Date().toISOString().slice(0, 10);
      if (fmt === 'usage') return send(res, 200, exportUsageCsv(usage), 'text/csv; charset=utf-8',
        { 'Content-Disposition': `attachment; filename="ai-usage-${stamp}.csv"` });
      if (fmt === 'json') return send(res, 200, JSON.stringify({ checkins: all, usage }, null, 2), 'application/json; charset=utf-8',
        { 'Content-Disposition': `attachment; filename="weekly-checkins-${stamp}.json"` });
      if (fmt === 'tools') return send(res, 200, exportToolsCsv(all, req.headers.host), 'text/csv; charset=utf-8',
        { 'Content-Disposition': `attachment; filename="tool-evaluations-${stamp}.csv"` });
      return send(res, 200, exportCheckinsCsv(all, usage), 'text/csv; charset=utf-8',
        { 'Content-Disposition': `attachment; filename="weekly-checkins-${stamp}.csv"` });
    }
    if (p === '/api/health') return send(res, 200, { ok: true, count: (await store.list()).length, storage: store.kind });

    // static files: /uploads/* from data/uploads, everything else from public/
    let base = PUBLIC_DIR, rel = p === '/' ? '/index.html' : p;
    if (p.startsWith('/uploads/') && store.uploads) { base = store.uploads; rel = p.slice('/uploads'.length); }
    if (p === '/lib/markdown.js' || p === '/lib/usage.js') { base = path.join(ROOT, 'lib'); rel = p.slice(4); }
    const file = path.normalize(path.join(base, rel));
    if (!file.startsWith(base + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
    fs.stat(file, (err, st) => {
      if (err || !st.isFile()) return send(res, 404, 'Not found', 'text/plain');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': st.size });
      fs.createReadStream(file).pipe(res);
    });
  } catch (e) {
    console.error(e);
    send(res, 500, { errors: ['Server error: ' + e.message] });
  }
});

server.listen(PORT, '0.0.0.0', async () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter(i => i && i.family === 'IPv4' && !i.internal).map(i => i.address);
  console.log('\nWeekly Check-In & Tech Evaluation app is running');
  console.log(`  On this computer:   http://localhost:${PORT}`);
  ips.forEach(ip => console.log(`  For teammates (same Wi-Fi): http://${ip}:${PORT}`));
  try { console.log(`  Shared storage:     ${store.kind}  (${(await store.list()).length} check-ins loaded)`); }
  catch (e) { console.error('  STORAGE ERROR: ' + e.message); }
  console.log('  Press Ctrl+C to stop.\n');
});
