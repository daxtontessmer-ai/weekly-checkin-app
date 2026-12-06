// Converts a check-in to Markdown (the "central repo" copy) and parses the
// same Markdown format back into a check-in object (used by tools/send-checkin.js).

function toMarkdown(c) {
  const lines = [];
  lines.push(c.type === 'tech' ? `# New Tech Evaluation: ${c.name}` : `# Weekly Check-In: ${c.name}`);
  lines.push('');
  lines.push(`- **Team / Department:** ${c.team}`);
  if (c.date) lines.push(`- **Date:** ${c.date}`);
  lines.push(`- **Week of:** ${c.weekOf}`);
  lines.push(`- **Submitted:** ${c.submittedAt}`);
  lines.push(`- **ID:** ${c.id}`);
  lines.push('');
  lines.push('## Summary of the Week');
  lines.push(c.summary || '');
  lines.push('');
  lines.push('## Weekly Accomplishments');
  lines.push(c.accomplishments || '');
  lines.push('');
  lines.push('## Deliverables / Outputs');
  (c.deliverables || []).forEach(d => lines.push(`- ${d}`));
  lines.push('');
  lines.push('## Goals for the Upcoming Week');
  lines.push(c.goals || '');
  lines.push('');
  lines.push('## Major Challenges / Blockers');
  lines.push(c.blockers || '');
  lines.push('');
  lines.push('## New Tools / Technologies Evaluated');
  (c.tools || []).forEach(t => {
    lines.push(`### ${t.name}`);
    lines.push(`- Rating: ${t.rating}/5`);
    lines.push(`- Link: ${t.link || ''}`);
    lines.push(`- Description: ${t.description || ''}`);
    lines.push(`- Use: ${t.use || ''}`);
    lines.push(`- Difficulties: ${t.difficulties || ''}`);
    lines.push(`- How others could use it: ${t.othersUse || ''}`);
    (t.attachments || []).forEach(a => lines.push(`- Attachment: ${a.name} (${a.url})`));
    lines.push('');
  });
  return lines.join('\n') + '\n';
}

// Parse a Markdown check-in written from templates/checkin-template.md
function fromMarkdown(md) {
  const out = { tools: [], deliverables: [] };
  const titleMatch = md.match(/^#\s+Weekly Check-In:\s*(.+)$/m);
  if (titleMatch) out.name = titleMatch[1].trim();
  const field = label => {
    const m = md.match(new RegExp(`^-\\s+\\*\\*${label}:\\*\\*\\s*(.*)$`, 'mi'));
    return m ? m[1].trim() : '';
  };
  out.team = field('Team / Department');
  out.weekOf = field('Week of');
  out.date = field('Date');

  // split into ## sections
  const sections = {};
  const parts = md.split(/^##\s+/m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf('\n');
    const head = (nl === -1 ? p : p.slice(0, nl)).trim().toLowerCase();
    sections[head] = nl === -1 ? '' : p.slice(nl + 1);
  }
  const sec = prefix => {
    const k = Object.keys(sections).find(h => h.startsWith(prefix));
    return k ? sections[k] : '';
  };
  const clean = s => s.replace(/<!--[\s\S]*?-->/g, '').trim();
  out.summary = clean(sec('summary of the week'));
  out.accomplishments = clean(sec('weekly accomplishments'));
  out.goals = clean(sec('goals for the upcoming week'));
  out.blockers = clean(sec('major challenges'));
  out.deliverables = clean(sec('deliverables')).split('\n')
    .map(l => l.replace(/^[-*]\s*/, '').trim()).filter(Boolean);

  const toolsText = sec('new tools');
  const toolBlocks = toolsText.split(/^###\s+/m).slice(1);
  for (const b of toolBlocks) {
    const nl = b.indexOf('\n');
    const name = (nl === -1 ? b : b.slice(0, nl)).trim();
    const get = label => {
      const m = b.match(new RegExp(`^-\\s*${label}:\\s*(.*)$`, 'mi'));
      return m ? m[1].trim() : '';
    };
    const rating = parseInt(get('Rating'), 10);
    out.tools.push({
      name,
      rating: Number.isFinite(rating) ? rating : 3,
      link: get('Link'),
      description: get('Description'),
      use: get('Use'),
      difficulties: get('Difficulties'),
      othersUse: get('How others could use it'),
    });
  }
  return out;
}

const mdApi = { toMarkdown, fromMarkdown };
if (typeof module !== 'undefined' && module.exports) module.exports = mdApi; // Node
else window.CheckinMD = mdApi; // browser (used by the form's "Import .md" button)
