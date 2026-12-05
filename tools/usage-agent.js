#!/usr/bin/env node
// Background usage feed: what the company's integrated AI platform sends automatically, once a day per
// employee, so nobody has to self-report their AI usage. In production the tech team would schedule this
// (or a webhook) to pull numbers from their AI vendor's admin/analytics export and POST them here.
// For the demo it can send a JSON file or simulate a day of usage.
//
//   node tools/usage-agent.js --file usage.json [--server http://localhost:3000]
//   node tools/usage-agent.js --simulate "Daxton Tessmer" --team "Innovation" [--server …]
//
// Record format (one per employee per day):
//   { employee, team, day: "YYYY-MM-DD", source, aiMinutes, humanMinutes, reviewMinutes,
//     tokensInput, humanQuestions, autonomyPct, aiSummary }
// If the server has USAGE_API_KEY set, pass the same value in env USAGE_API_KEY.

const fs = require('fs');
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i > -1 ? args[i + 1] : undefined; };
const server = (opt('--server') || process.env.CHECKIN_SERVER || 'http://localhost:3000').replace(/\/$/, '');

let records;
if (opt('--file')) records = JSON.parse(fs.readFileSync(opt('--file'), 'utf8'));
else if (opt('--simulate')) {
  const r = (a, b) => Math.round(a + Math.random() * (b - a));
  const ai = r(30, 180);
  const d = new Date();
  records = [{ employee: opt('--simulate'), team: opt('--team') || '', source: 'Simulated AI platform',
    day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    aiMinutes: ai, humanMinutes: r(20, 120), reviewMinutes: Math.round(ai * (0.05 + Math.random() * 0.3)),
    tokensInput: r(1000, 12000), humanQuestions: r(3, 30), autonomyPct: r(15, 80),
    aiSummary: 'Simulated day of AI usage (demo data).' }];
} else {
  console.error('Usage: node tools/usage-agent.js --file usage.json | --simulate "Name" [--team T] [--server URL]');
  process.exit(1);
}

fetch(server + '/api/usage', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(process.env.USAGE_API_KEY ? { 'x-api-key': process.env.USAGE_API_KEY } : {}) },
  body: JSON.stringify(records),
}).then(async res => {
  const body = await res.json();
  if (!res.ok) { console.error('Rejected: ' + (body.errors || []).join('; ')); process.exit(1); }
  console.log(`Sent ${body.received} usage record(s) to ${server}`);
}).catch(e => { console.error('Could not reach ' + server + ': ' + e.message); process.exit(1); });
