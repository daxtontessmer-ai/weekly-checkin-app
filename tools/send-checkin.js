#!/usr/bin/env node
// "Daily send to central repo": an employee's Mac (or their AI agent) keeps a
// Markdown check-in file and runs this script to submit it with no manual form entry.
//
//   node tools/send-checkin.js path/to/my-checkin.md [http://server:3000]
//
// Schedule it (e.g. cron / launchd) to send automatically every day or week.

const fs = require('fs');
const { fromMarkdown } = require('../lib/markdown');

const [file, server = process.env.CHECKIN_SERVER || 'http://localhost:3000'] = process.argv.slice(2);
if (!file) {
  console.error('Usage: node tools/send-checkin.js <checkin.md> [server-url]');
  process.exit(1);
}
const checkin = fromMarkdown(fs.readFileSync(file, 'utf8'));

fetch(server.replace(/\/$/, '') + '/api/checkins', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(checkin),
})
  .then(async res => {
    const body = await res.json();
    if (!res.ok) { console.error('Rejected:\n - ' + (body.errors || []).join('\n - ')); process.exit(1); }
    console.log(`Sent ${checkin.name}'s check-in (${body.tools.length} tool(s)) to ${server}  id=${body.id}`);
  })
  .catch(e => { console.error('Could not reach the server at ' + server + ': ' + e.message); process.exit(1); });
