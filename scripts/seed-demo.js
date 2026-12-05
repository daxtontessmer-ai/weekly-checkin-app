#!/usr/bin/env node
// OPTIONAL: posts a few clearly-labeled DEMO check-ins plus simulated auto-tracked AI usage
// so the dashboard has data to show.
// The server must be running. Delete demo entries from the dashboard afterwards if you want.
//   node scripts/seed-demo.js [http://localhost:3000]
const server = (process.argv[2] || 'http://localhost:3000').replace(/\/$/, '');
const monday = offsetWeeks => {
  const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - offsetWeeks * 7);
  return d.toISOString().slice(0, 10);
};
// BEGIN DEMO DATA (also used by scripts/build-preview.js)
const demo = [
  { name: 'Demo – Alex Rivera', team: 'Development', weekOf: monday(0),
    summary: 'Built the check-in API with Cursor and cut code review time using Claude Code.',
    accomplishments: 'Finished the REST endpoints and storage layer.\nPaired with Claude Code on refactoring.',
    deliverables: ['Check-in API v1', 'Refactor PR'], goals: 'Add authentication and deploy to staging.', blockers: 'Waiting on IT for a staging server.',
    tools: [
      { name: 'Cursor', rating: 5, link: 'https://cursor.com', description: 'AI-first code editor built on VS Code.',
        use: 'Generated endpoints and tests from comments.', difficulties: 'Occasionally edits the wrong file in large repos.', othersUse: 'Any dev team can use it for scaffolding and refactors.' },
      { name: 'Claude Code', rating: 5, link: 'https://claude.com/claude-code', description: 'Agentic coding assistant in the terminal.',
        use: 'Refactored the storage module and wrote docs.', difficulties: 'Needs clear instructions on scope.', othersUse: 'Great for multi-file changes and debugging.' },
    ] },
  { name: 'Demo – Jordan Lee', team: 'Marketing', weekOf: monday(0),
    summary: 'Tested three generative video tools for product teasers and drafted the holiday campaign.',
    accomplishments: 'Produced two teaser videos and a campaign brief.', deliverables: ['Teaser video A', 'Teaser video B', 'Campaign brief'],
    goals: 'Get legal sign-off on AI-generated assets.', blockers: 'Unclear licensing on generated music.',
    tools: [
      { name: 'Runway', rating: 4, link: 'https://runwayml.com', description: 'Generative video editing and text-to-video.',
        use: 'Created b-roll for teasers.', difficulties: 'Hands and text artifacts.', othersUse: 'Quick concept videos for any team.' },
      { name: 'Claude Code', rating: 4, link: 'https://claude.com/claude-code', description: 'Agentic coding assistant.',
        use: 'Built a small landing page for the campaign.', difficulties: 'Had to learn terminal basics.', othersUse: 'Non-devs can build simple pages with guidance.' },
    ] },
  { name: 'Demo – Sam Patel', team: 'Analytics', weekOf: monday(1),
    summary: 'Automated the weekly KPI report with Gemini in Sheets and validated outputs against SQL.',
    accomplishments: 'Report now builds in 5 minutes instead of 2 hours.', deliverables: ['Automated KPI report'],
    goals: 'Extend automation to the monthly board deck.', blockers: 'None',
    tools: [
      { name: 'Gemini in Google Sheets', rating: 4, link: 'https://workspace.google.com/products/gemini/', description: 'AI assistant inside Sheets.',
        use: 'Wrote formulas and narrative summaries.', difficulties: 'Sometimes invents column names.', othersUse: 'Anyone who builds recurring reports.' },
    ] },
];
// Simulated auto-tracked usage: what the company's AI platform would send each workday.
// Profiles are chosen to show the three usage patterns on the dashboard.
function demoUsage(monday) {
  const people = [
    { employee: 'Demo – Alex Rivera', team: 'Development', ai: 85, human: 30, review: 22, tokens: 7600, qs: 7, auto: 68, source: 'Claude Enterprise',
      summary: 'Delegated full features to the coding agent; reviewed every diff before merging.' },
    { employee: 'Demo – Jordan Lee', team: 'Marketing', ai: 50, human: 45, review: 3, tokens: 2400, qs: 9, auto: 40, source: 'ChatGPT Enterprise',
      summary: 'Generated campaign copy and images; most outputs were published with little editing.' },
    { employee: 'Demo – Sam Patel', team: 'Analytics', ai: 35, human: 40, review: 8, tokens: 1800, qs: 14, auto: 20, source: 'Gemini for Workspace',
      summary: 'Asked many step-by-step formula questions; AI completed small pieces, human assembled the report.' },
  ];
  const out = [];
  for (let w = 0; w < 2; w++) {
    const mon = new Date(monday(w) + 'T12:00:00');
    for (let d = 0; d < 5; d++) {
      const day = new Date(mon); day.setDate(mon.getDate() + d);
      if (day > new Date()) continue;
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
      people.forEach((p, i) => {
        const j = 0.75 + ((d * 7 + i * 3 + w * 5) % 6) / 10; // deterministic day-to-day variation
        out.push({ employee: p.employee, team: p.team, day: iso, source: p.source,
          aiMinutes: Math.round(p.ai * j), humanMinutes: Math.round(p.human * j), reviewMinutes: Math.round(p.review * j),
          tokensInput: Math.round(p.tokens * j), humanQuestions: Math.round(p.qs * j), autonomyPct: p.auto, aiSummary: p.summary });
      });
    }
  }
  return out;
}
// END DEMO DATA
(async () => {
  const u = await fetch(server + '/api/usage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(demoUsage(monday)) });
  console.log(u.ok ? 'Added simulated auto-tracked usage' : 'Usage failed: ' + (await u.text()));
  for (const c of demo) {
    const res = await fetch(server + '/api/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) });
    const body = await res.json();
    console.log(res.ok ? `Added ${c.name}` : `Failed ${c.name}: ${body.errors}`);
  }
})().catch(e => console.error('Is the server running? ' + e.message));
