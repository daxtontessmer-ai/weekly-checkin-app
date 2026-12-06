// Auto-tracked AI usage: shared helpers for the server and the browser.
// Usage events are sent in the background by the company's AI platform (one per employee per day),
// so employees never self-report these numbers. This file aggregates them by person and week and
// derives an objective usage pattern ("innovating" vs. "possible crutch").

const USAGE_FIELDS = ['aiMinutes', 'humanMinutes', 'reviewMinutes', 'tokensInput', 'humanQuestions'];

function mondayOf(day) {
  const d = new Date(day + 'T12:00:00');
  if (isNaN(d)) return day;
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const personKey = n => String(n || '').trim().toLowerCase();

// events → Map(personKey → { employee, team, days, aiMinutes, …, autonomyPct, summaries[] })
function aggregate(events, { week = '', team = '' } = {}) {
  const out = new Map();
  for (const e of events) {
    const wk = e.weekOf || mondayOf(e.day);
    if (week && wk !== week) continue;
    if (team && e.team !== team) continue;
    const k = personKey(e.employee);
    const a = out.get(k) || { employee: e.employee, team: e.team, days: 0, autonomyWeighted: 0, summaries: [], sources: new Set(),
      ...Object.fromEntries(USAGE_FIELDS.map(f => [f, 0])) };
    for (const f of USAGE_FIELDS) a[f] += Number(e[f]) || 0;
    a.autonomyWeighted += (Number(e.autonomyPct) || 0) * (Number(e.aiMinutes) || 0);
    if (e.aiSummary) a.summaries.push({ day: e.day, text: e.aiSummary });
    if (e.source) a.sources.add(e.source);
    a.days++;
    out.set(k, a);
  }
  for (const a of out.values()) {
    a.autonomyPct = a.aiMinutes ? Math.round(a.autonomyWeighted / a.aiMinutes) : null;
    a.sources = [...a.sources];
    a.summaries.sort((x, y) => y.day.localeCompare(x.day));
    a.pattern = pattern(a);
  }
  return out;
}

// Objective usage pattern. A heuristic for coaching conversations, not a verdict on its own.
function pattern(a) {
  if (a.aiMinutes < 30) return { key: 'none', label: 'Not enough data', reasons: ['Less than 30 minutes of AI work tracked.'] };
  const reviewRatio = a.reviewMinutes / a.aiMinutes;                  // how much AI output gets checked
  const steering = a.humanQuestions / (a.aiMinutes / 60);             // prompts/questions per AI hour
  const autonomy = a.autonomyPct ?? 0;                                // % of work AI finished without a human in the loop
  const facts = [
    `Reviews ${Math.round(reviewRatio * 100)}% as much time as AI works`,
    `${steering.toFixed(1)} questions per AI hour`,
    `${autonomy}% done without a human in the loop`,
  ];
  if (reviewRatio < 0.1) return { key: 'crutch', label: 'Possible crutch', reasons: ['Accepts AI output with very little review.', ...facts] };
  if (autonomy < 30 && steering > 15) return { key: 'crutch', label: 'Possible crutch', reasons: ['Asks AI for step-by-step help but delegates little real work.', ...facts] };
  if (autonomy >= 50 && reviewRatio >= 0.15) return { key: 'innovating', label: 'Innovating', reasons: ['Delegates large tasks to AI and verifies the results.', ...facts] };
  return { key: 'developing', label: 'Developing', reasons: ['Balanced use; room to delegate more or review more.', ...facts] };
}


// ---------- weekly AI usage report (.md) ----------
// Until the company AI platform sends usage automatically, an employee can ask whatever AI they use
// to write this report (REPORT_PROMPT) and upload the .md file with their weekly check-in.
const REPORT_LABELS = {
  aiTools: /^ai tools? used$/,
  aiMinutes: /^ai (working )?minutes/,
  humanMinutes: /^(human|human interaction|my) minutes/,
  reviewMinutes: /^review(ing)? minutes/,
  tokensInput: /^(input )?tokens/,
  humanQuestions: /^(questions|prompts)/,
  autonomyPct: /^(autonomy|done without)/,
  weekOf: /^week( of)?$/,
  employee: /^(employee|name)$/,
};
function parseReport(md) {
  const out = { aiSummary: '' };
  const lines = String(md || '').split(/\r?\n/);
  let inSummary = false; const summary = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (/^#{1,6}\s/.test(line)) { inSummary = /summary/i.test(line); continue; }
    const m = line.replace(/^[-*]\s*/, '').replace(/\*\*/g, '').match(/^([^:]{2,60}):\s*(.*)$/);
    if (m && !inSummary) {
      const label = m[1].trim().toLowerCase().replace(/\s*\(.*\)\s*/g, ' ').trim();
      for (const [k, re] of Object.entries(REPORT_LABELS)) {
        if (!re.test(label)) continue;
        if (k === 'aiTools' || k === 'weekOf' || k === 'employee') out[k] = m[2].trim();
        else { const n = Number(m[2].replace(/[,%~≈]/g, '').match(/-?\d+(\.\d+)?/)?.[0]); if (Number.isFinite(n) && n >= 0) out[k] = n; }
        break;
      }
    } else if (inSummary && line) summary.push(line.replace(/^[-*]\s*/, ''));
  }
  out.aiSummary = summary.join(' ').slice(0, 2000);
  const found = USAGE_FIELDS.filter(f => out[f] != null);
  out.valid = found.includes('aiMinutes') && found.length >= 3;
  return out;
}

const REPORT_PROMPT = `Create my weekly AI usage report as a Markdown (.md) file I can upload to our team check-in app.

Look back over everything I did with you (and any other AI tools I mention) during the past work week, Monday to Sunday. If you can't see my full history, ask me 3 or 4 short questions first (which tools I used, roughly how long, how many prompts), then estimate. Use whole numbers and be honest: these numbers show whether I use AI to innovate or lean on it as a crutch.

Reply with ONLY the Markdown below, filled in, in one code block so I can save it as ai-usage-report.md:

# AI Usage Report
- Employee: [my name]
- Week of: [Monday's date, YYYY-MM-DD]
- AI tools used: [e.g. ChatGPT, Claude, Copilot]
- AI minutes: [minutes the AI spent working on my tasks]
- Human minutes: [minutes I spent typing, reading and steering the AI]
- Review minutes: [minutes I spent checking, testing or editing the AI's output]
- Tokens: [estimated input tokens I sent]
- Questions: [number of prompts or questions I asked]
- Autonomy %: [percent of the AI work finished without me guiding each step, 0-100]

## Summary
[2 or 3 sentences: what the AI helped me do this week, and how I checked its work]`;

const usageApi = { USAGE_FIELDS, mondayOf, aggregate, pattern, personKey, parseReport, REPORT_PROMPT };
if (typeof module !== 'undefined' && module.exports) module.exports = usageApi;
else window.Usage = usageApi;
