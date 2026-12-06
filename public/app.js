/* Weekly Check-In & Tech Evaluation: front end (no frameworks).
   All data comes from the shared server (/api/checkins), so every user sees the same entries. */

const state = {
  checkins: [],
  usage: [], // auto-tracked AI usage events (sent by the AI platform, never typed by employees)
  view: 'updates',
  layout: 'pills',
  openPeople: new Set(),
  openTools: new Set(),
};

const SERIES = [
  { key: 'aiMinutes', label: 'AI working', color: 'var(--s1)' },
  { key: 'humanMinutes', label: 'Human interaction', color: 'var(--s2)' },
  { key: 'reviewMinutes', label: 'Reviewing AI output', color: 'var(--s3)' },
];

// ---------- tiny DOM helper (always textContent, never innerHTML for user data) ----------
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, text) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}
const $ = sel => document.querySelector(sel);
const fmt = n => (n == null || n === '' ? '–' : Number(n).toLocaleString());
const initials = name => name.split(/\s+/).filter(w => /^[a-z0-9]/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const weekLabel = w => {
  const d = new Date(w + 'T12:00:00');
  return isNaN(d) ? w : 'Week of ' + d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};
// The exact date the person entered (older entries without one fall back to the day they were submitted)
const dayOf = c => c.date || (c.submittedAt ? new Date(new Date(c.submittedAt) - new Date(c.submittedAt).getTimezoneOffset() * 60000).toISOString().slice(0, 10) : c.weekOf);
const dateLabel = c => { const d = new Date(dayOf(c) + 'T12:00:00'); return isNaN(d) ? dayOf(c) : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };
const stars = r => '★'.repeat(Math.round(r)) + '☆'.repeat(5 - Math.round(r));
function safeUrl(u) {
  try { const x = new URL(u, location.href); return ['http:', 'https:'].includes(x.protocol) ? x.href : null; }
  catch { return null; }
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 2600);
}

// ---------- tooltip ----------
const tip = $('#tooltip');
function showTip(evt, value, label, color, sub) {
  tip.replaceChildren(
    h('div', { class: 'tt-val' }, value),
    h('div', { class: 'tt-row muted' }, h('span', { class: 'key', style: `background:${color}` }), label),
    sub ? h('div', { class: 'muted' }, sub) : null,
  );
  tip.hidden = false;
  const r = evt.target.getBoundingClientRect();
  const x = evt.clientX ?? r.right, y = evt.clientY ?? r.top;
  tip.style.left = Math.min(x + 14, innerWidth - tip.offsetWidth - 8) + 'px';
  tip.style.top = Math.max(8, y - tip.offsetHeight - 10) + 'px';
}
const hideTip = () => (tip.hidden = true);

// ---------- data ----------
async function load() {
  try {
    const [res, ures] = await Promise.all([fetch('/api/checkins', { cache: 'no-store' }), fetch('/api/usage', { cache: 'no-store' })]);
    if (!res.ok || !ures.ok) throw new Error(res.statusText);
    const data = await res.json(), usage = await ures.json();
    const changed = !state.loaded || JSON.stringify([data, usage]) !== JSON.stringify([state.checkins, state.usage]);
    state.loaded = true;
    state.checkins = data; state.usage = usage;
    $('#sync').textContent = '● Live · ' + data.length + ' submission' + (data.length === 1 ? '' : 's');
    $('#sync').classList.remove('off');
    if (changed) renderAll();
  } catch (e) {
    $('#sync').textContent = '● Offline: server not reachable';
    $('#sync').classList.add('off');
  }
}

function weeks() { return [...new Set([...state.checkins.map(c => c.weekOf), ...state.usage.map(e => e.weekOf)])].sort().reverse(); }
function teams() { return [...new Set([...state.checkins.map(c => c.team), ...state.usage.map(e => e.team)].filter(Boolean))].sort((a, b) => a.localeCompare(b)); }
// auto-tracked usage for one person in one week (cached per render)
let usageCache = new Map();
function usageFor(name, week) {
  if (!usageCache.has(week)) usageCache.set(week, Usage.aggregate(state.usage, { week }));
  return usageCache.get(week).get(Usage.personKey(name)) || null;
}
const badge = p => h('span', { class: 'badge ' + p.key, title: p.reasons.join('\n') }, (p.key === 'crutch' ? '⚠ ' : p.key === 'innovating' ? '▲ ' : '') + p.label);

function fillSelect(sel, options, allLabel) {
  const prev = sel.value;
  sel.replaceChildren(h('option', { value: '' }, allLabel), ...options.map(([v, l]) => h('option', { value: v }, l)));
  if ([...sel.options].some(o => o.value === prev)) sel.value = prev;
}

function filteredCheckins() {
  const w = $('#weekFilter').value, t = $('#teamFilter').value, q = $('#search').value.trim().toLowerCase();
  return state.checkins.filter(c => c.type !== 'tech' &&
    (!w || c.weekOf === w) && (!t || c.team === t) &&
    (!q || [c.name, c.team, c.summary, c.accomplishments, c.goals, c.blockers, ...(c.tools || []).map(x => x.name)]
      .join(' ').toLowerCase().includes(q)));
}

// ---------- render: weekly updates ----------
function renderAll() {
  fillSelect($('#weekFilter'), weeks().map(w => [w, weekLabel(w)]), 'All weeks');
  fillSelect($('#techWeekFilter'), weeks().map(w => [w, weekLabel(w)]), 'All weeks');
  fillSelect($('#teamFilter'), teams().map(t => [t, t]), 'All teams');
  renderUpdates();
  renderTech();
}

function renderUpdates() {
  usageCache = new Map();
  const list = filteredCheckins();
  const w = $('#weekFilter').value, t = $('#teamFilter').value, q = $('#search').value.trim().toLowerCase();
  const agg = [...Usage.aggregate(state.usage, { week: w, team: t }).values()].filter(a => !q || a.employee.toLowerCase().includes(q));
  const total = k => agg.reduce((s, a) => s + a[k], 0);
  const aiMin = total('aiMinutes'), humMin = total('humanMinutes');
  const autoAvg = aiMin ? Math.round(agg.reduce((s, a) => s + (a.autonomyPct || 0) * a.aiMinutes, 0) / aiMin) : null;
  const counts = { innovating: 0, crutch: 0 };
  agg.forEach(a => { if (a.pattern.key in counts) counts[a.pattern.key]++; });
  const tiles = [
    ['Check-ins', list.length, `${new Set(list.map(c => c.name.toLowerCase())).size} people`],
    ['AI working time', `${fmt(Math.round(aiMin / 6) / 10)} h`, `${fmt(aiMin)} min · auto-tracked`],
    ['Human interaction', `${fmt(Math.round(humMin / 6) / 10)} h`, `${fmt(humMin)} min · auto-tracked`],
    ['Tokens input', fmt(total('tokensInput')), 'from employees · auto-tracked'],
    ['Questions to AI', fmt(total('humanQuestions')), 'auto-tracked'],
    ['Done without human', autoAvg != null ? autoAvg + '%' : '–', `${counts.innovating} innovating · ${counts.crutch} possible crutch`],
  ];
  $('#tiles').replaceChildren(...tiles.map(([l, v, n]) =>
    h('div', { class: 'tile' }, h('div', { class: 'label' }, l), h('div', { class: 'value' }, v), h('div', { class: 'note' }, n))));

  // team chart: auto-tracked minutes by person
  const rows = agg.map(a => ({ name: a.employee, n: a.days, aiMinutes: a.aiMinutes, humanMinutes: a.humanMinutes, reviewMinutes: a.reviewMinutes }))
    .sort((a, b) => b.aiMinutes - a.aiMinutes);
  $('#teamLegend').replaceChildren(...SERIES.map(sr => h('span', {}, h('i', { style: `background:${sr.color}` }), sr.label)));
  $('#teamChart').replaceChildren(rows.length ? groupedBars(rows)
    : h('div', { class: 'empty' }, 'No auto-tracked AI usage for this filter yet. It arrives from the AI platform feed (see tools/usage-agent.js).'));

  // pills or table
  const isTable = state.layout === 'table';
  $('#people').hidden = isTable; $('#peopleTable').hidden = !isTable;
  if (isTable) { $('#peopleTable').replaceChildren(peopleTable(list)); return; }
  $('#people').replaceChildren(...(list.length ? list.map(personCard)
    : [h('div', { class: 'card empty' }, 'No submissions match. Try “All weeks” or clear the search.')]));
}

// Vertical grouped column chart: one group per person, one thin column per series, one shared y-axis in minutes.
function groupedBars(rows) {
  const width = 900, height = 340, padL = 48, padR = 12, top = 14, axisH = 44;
  const colW = rows.length > 8 ? 10 : 18, gap = 2;
  const groupW = SERIES.length * colW + (SERIES.length - 1) * gap;
  const plotB = height - axisH, plotH = plotB - top;
  const slot = (width - padL - padR) / rows.length;
  const max = Math.max(1, ...rows.flatMap(r => SERIES.map(sr => r[sr.key])));
  const step = niceStep(max), yMax = Math.ceil(max / step) * step;
  const y = v => plotB - (v / yMax) * plotH;
  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': 'Minutes by person: AI working, human interaction, reviewing AI output' });
  for (let v = 0; v <= yMax + 1e-9; v += step) {
    svg.append(s('line', { class: v === 0 ? 'baseline' : 'gridline', x1: padL, x2: width - padR, y1: y(v), y2: y(v) }));
    svg.append(s('text', { x: padL - 8, y: y(v) + 4, 'text-anchor': 'end' }, v.toLocaleString()));
  }
  const maxChars = Math.max(6, Math.floor(slot / 7.5));
  rows.forEach((r, i) => {
    const cx = padL + slot * i + slot / 2, gx = cx - groupW / 2;
    svg.append(s('text', { class: 'name-label', x: cx, y: plotB + 20, 'text-anchor': 'middle' }, truncate(r.name, maxChars)));
    SERIES.forEach((sr, j) => {
      const x = gx + j * (colW + gap), v = r[sr.key] || 0;
      const hgt = v > 0 ? Math.max(2, plotB - y(v)) : 0;
      const g = s('g', { class: 'bar-g', tabindex: 0 });
      g.append(s('rect', { class: 'hit', x: x - 1, y: top, width: colW + 2, height: plotH }));
      g.append(s('path', { class: 'bar', d: roundedTop(x, plotB, colW, hgt, Math.min(4, colW / 2, hgt)), fill: sr.color }));
      const on = e => showTip(e, `${v.toLocaleString()} min`, sr.label, sr.color, r.n > 1 ? `${r.name} · ${r.n} days tracked` : r.name);
      g.addEventListener('pointermove', on); g.addEventListener('focus', on);
      g.addEventListener('pointerleave', hideTip); g.addEventListener('blur', hideTip);
      svg.append(g);
    });
  });
  return svg;
}

// Individual stats: three labeled columns (minutes), value printed above each column.
function miniBars(m) {
  const vals = SERIES.map(sr => ({ ...sr, v: Number(m[sr.key]) || 0 }));
  if (!vals.some(x => x.v)) return h('div', { class: 'empty', style: 'padding:12px' }, 'No auto-tracked AI usage for this person this week.');
  const width = 420, height = 160, top = 20, axisH = 30, colW = 48;
  const plotB = height - axisH, plotH = plotB - top, slot = width / vals.length;
  const max = Math.max(...vals.map(x => x.v));
  const svg = s('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': vals.map(x => `${x.label}: ${x.v} minutes`).join(', ') });
  svg.append(s('line', { class: 'baseline', x1: 0, x2: width, y1: plotB, y2: plotB }));
  vals.forEach((x, i) => {
    const cx = slot * i + slot / 2, hgt = x.v ? Math.max(2, (x.v / max) * plotH) : 0;
    const g = s('g', { class: 'bar-g', tabindex: 0 });
    g.append(s('rect', { class: 'hit', x: cx - colW / 2 - 4, y: top, width: colW + 8, height: plotH }));
    g.append(s('path', { class: 'bar', d: roundedTop(cx - colW / 2, plotB, colW, hgt, Math.min(4, hgt)), fill: x.color }));
    const on = e => showTip(e, `${x.v.toLocaleString()} min`, x.label, x.color);
    g.addEventListener('pointermove', on); g.addEventListener('focus', on);
    g.addEventListener('pointerleave', hideTip); g.addEventListener('blur', hideTip);
    svg.append(g);
    svg.append(s('text', { x: cx, y: plotB - hgt - 6, 'text-anchor': 'middle' }, `${x.v.toLocaleString()} min`));
    svg.append(s('text', { class: 'name-label', x: cx, y: plotB + 20, 'text-anchor': 'middle' }, x.label));
  });
  return svg;
}
// column rising from baseline yBase with rounded top corners
function roundedTop(x, yBase, w, hgt, r) {
  if (hgt <= 0) return '';
  const t = yBase - hgt;
  return `M${x},${yBase}V${t + r}Q${x},${t} ${x + r},${t}H${x + w - r}Q${x + w},${t} ${x + w},${t + r}V${yBase}Z`;
}
function niceStep(max) {
  const raw = max / 5, mag = 10 ** Math.floor(Math.log10(raw)), n = raw / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}
const truncate = (t, n) => (t.length > n ? t.slice(0, n - 1) + '…' : t);

function personCard(c) {
  const open = state.openPeople.has(c.id);
  const wrap = h('div', { class: 'person' + (open ? ' open' : '') });
  const pill = h('button', { class: 'person-pill', 'aria-expanded': String(open), onclick: () => {
    state.openPeople.has(c.id) ? state.openPeople.delete(c.id) : state.openPeople.add(c.id);
    wrap.replaceWith(personCard(c));
  } },
    h('span', { class: 'avatar' }, initials(c.name)),
    h('span', { class: 'who' }, c.name + ':'),
    h('span', { class: 'summary' }, c.summary || firstLine(c.accomplishments)),
    (u => u ? badge(u.pattern) : null)(usageFor(c.name, c.weekOf)),
    h('span', { class: 'meta' }, `${c.team} · ${dateLabel(c)}`),
    h('span', { class: 'chev', 'aria-hidden': 'true' }, '›'));
  wrap.append(pill);
  if (!open) return wrap;

  const m = usageFor(c.name, c.weekOf) || {};
  const stats = h('div', {},
    h('div', { class: 'block' }, h('h3', {}, 'Individual stats ', h('span', { class: 'auto-tag' }, 'Auto-tracked')),
      h('div', { class: 'chart' }, miniBars(m)),
      h('div', { class: 'mini-tiles' },
        tileSm('Tokens input', fmt(m.tokensInput)),
        tileSm('Questions to AI', fmt(m.humanQuestions)),
        tileSm('Done w/o human', m.autonomyPct != null ? m.autonomyPct + '%' : '–')),
      m.pattern ? h('div', { class: 'pattern-box' }, h('div', {}, 'Usage pattern: ', badge(m.pattern)),
        h('ul', {}, ...m.pattern.reasons.map(r => h('li', {}, r))),
        h('div', { class: 'fine' }, `Based on ${m.days} day(s) of data from ${m.sources.join(', ') || 'the AI platform'}. A heuristic to start a coaching conversation, not a verdict on its own.`)) : null),
    m.summaries?.length ? block('AI platform summary (latest)', m.summaries[0].text) : null,
    h('div', { class: 'block' }, h('h3', {}, 'Tools evaluated'),
      (c.tools || []).length ? null : h('p', { class: 'muted' }, 'None this week'),
      h('div', { class: 'chips' }, ...(c.tools || []).map(t => h('button', { class: 'chip', title: 'Open in New Tech', onclick: () => jumpToTool(t.name) }, `${t.name} · ${t.rating}★`)))),
  );
  const details = h('div', {},
    h('div', { class: 'block' }, h('h3', {}, 'Outputs / deliverables'),
      (c.deliverables || []).length ? h('ul', {}, ...c.deliverables.map(d => h('li', {}, d))) : h('p', { class: 'muted' }, 'None listed')),
    block('Weekly accomplishments', c.accomplishments),
    block('Goals for the upcoming week', c.goals),
    block('Challenges / blockers', c.blockers),
  );
  wrap.append(h('div', { class: 'person-body' },
    c.summary ? h('p', { class: 'full-summary' }, c.summary) : null,
    h('div', { class: 'detail-grid' }, stats, details),
    h('div', { class: 'row-actions muted' },
      h('small', {}, `Submitted ${new Date(c.submittedAt).toLocaleString()}`),
      h('button', { class: 'link danger-link', onclick: () => removeCheckin(c) }, 'Delete'))));
  return wrap;
}
const firstLine = t => { const l = String(t || '').split('\n')[0]; return l.length > 110 ? l.slice(0, 109) + '…' : l; };
const block = (title, text) => h('div', { class: 'block' }, h('h3', {}, title), h('p', {}, text || '–'));
const tileSm = (l, v) => h('div', { class: 'tile' }, h('div', { class: 'label' }, l), h('div', { class: 'value' }, v));

function peopleTable(list) {
  const cols = ['Date', 'Week of', 'Name', 'Team', 'Summary', 'Accomplishments', 'Goals', 'Blockers', 'AI min', 'Human min', 'Review min', 'Tokens', 'Qs', 'No-human %', 'Usage pattern', 'Tools (rating)'];
  return h('div', { class: 'table-wrap' }, h('table', {},
    h('thead', {}, h('tr', {}, ...cols.map(c => h('th', {}, c)))),
    h('tbody', {}, ...list.map(c => {
      const m = usageFor(c.name, c.weekOf) || {};
      return h('tr', {},
        h('td', {}, dayOf(c)), h('td', {}, c.weekOf), h('td', {}, c.name), h('td', {}, c.team),
        h('td', {}, h('div', { class: 'clip' }, c.summary)),
        h('td', {}, h('div', { class: 'clip' }, c.accomplishments)),
        h('td', {}, h('div', { class: 'clip' }, c.goals)),
        h('td', {}, h('div', { class: 'clip' }, c.blockers)),
        ...['aiMinutes', 'humanMinutes', 'reviewMinutes', 'tokensInput', 'humanQuestions', 'autonomyPct'].map(k => h('td', { class: 'num' }, fmt(m[k]))),
        h('td', {}, m.pattern ? m.pattern.label : '–'),
        h('td', {}, (c.tools || []).map(t => `${t.name} (${t.rating}/5)`).join(', ')));
    }))));
}

async function removeCheckin(c) {
  if (!confirm(`Delete ${c.name}'s check-in from ${dateLabel(c)}? This removes it for everyone.`)) return;
  const res = await fetch('/api/checkins/' + c.id, { method: 'DELETE' });
  if (res.ok) { toast('Check-in deleted'); load(); } else toast('Could not delete');
}

// ---------- render: new tech ----------
function toolGroups() {
  const w = $('#techWeekFilter').value, q = $('#techSearch').value.trim().toLowerCase();
  const groups = new Map();
  for (const c of state.checkins) {
    if (w && c.weekOf !== w) continue;
    for (const t of c.tools || []) {
      const key = t.name.trim().toLowerCase();
      const g = groups.get(key) || { key, name: t.name.trim(), link: '', evals: [], latest: '' };
      g.evals.push({ ...t, by: c.name, team: c.team, weekOf: c.weekOf, dateText: dateLabel(c), at: c.submittedAt });
      if (!g.link && t.link) g.link = t.link;
      if (g.name === g.name.toLowerCase() && t.name.trim() !== t.name.trim().toLowerCase()) g.name = t.name.trim();
      if (c.submittedAt > g.latest) g.latest = c.submittedAt;
      groups.set(key, g);
    }
  }
  let list = [...groups.values()].map(g => ({ ...g, avg: g.evals.reduce((a, e) => a + e.rating, 0) / g.evals.length }));
  if (q) list = list.filter(g => (g.name + ' ' + g.evals.map(e => [e.description, e.use, e.othersUse].join(' ')).join(' ')).toLowerCase().includes(q));
  const sort = $('#techSort').value;
  list.sort({
    rating: (a, b) => b.avg - a.avg || b.evals.length - a.evals.length,
    count: (a, b) => b.evals.length - a.evals.length || b.avg - a.avg,
    recent: (a, b) => b.latest.localeCompare(a.latest),
    az: (a, b) => a.name.localeCompare(b.name),
  }[sort]);
  return list;
}

function renderTech() {
  const list = toolGroups();
  $('#tools').replaceChildren(...(list.length ? list.map(toolCard)
    : [h('div', { class: 'card empty' }, 'No tools evaluated yet for this filter.')]));
}

function toolCard(g) {
  const open = state.openTools.has(g.key);
  const wrap = h('div', { class: 'tool' + (open ? ' open' : ''), id: 'tool-' + g.key.replace(/[^a-z0-9]+/g, '-') });
  const url = safeUrl(g.link);
  const pill = h('div', { class: 'tool-pill', role: 'button', tabindex: 0, 'aria-expanded': String(open) },
    h('span', { class: 'tname' }, g.name),
    h('span', { class: 'starline', 'aria-label': `${g.avg.toFixed(1)} out of 5` }, stars(g.avg)),
    h('span', { class: 'score' }, g.avg.toFixed(1)),
    url ? h('a', { class: 'tlink', href: url, target: '_blank', rel: 'noopener', onclick: e => e.stopPropagation() }, url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '') + ' ↗') : h('span', { class: 'muted' }, 'no link'),
    h('span', { class: 'count' }, `${g.evals.length} evaluation${g.evals.length > 1 ? 's' : ''} ›`));
  const toggle = () => { state.openTools.has(g.key) ? state.openTools.delete(g.key) : state.openTools.add(g.key); wrap.replaceWith(toolCard(g)); };
  pill.addEventListener('click', toggle);
  pill.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
  wrap.append(pill);
  if (!open) return wrap;
  wrap.append(h('div', { class: 'tool-body' }, ...g.evals.sort((a, b) => b.at.localeCompare(a.at)).map(e => h('div', { class: 'eval' },
    h('div', { class: 'eval-head' },
      h('strong', {}, e.by), h('span', { class: 'muted' }, `${e.team} · ${e.dateText}`),
      h('span', { class: 'starline' }, stars(e.rating)), h('span', {}, `${e.rating}/5`)),
    h('div', { class: 'eval-grid' },
      block('Description', e.description),
      block('How it was used', e.use),
      block('Difficulties', e.difficulties),
      block('How others could use it', e.othersUse)),
    (e.attachments || []).length ? h('div', { class: 'media' }, ...e.attachments.map(mediaEl)) : null))));
  return wrap;
}
function mediaEl(a) {
  if (a.type.startsWith('image/')) return h('a', { href: a.url, target: '_blank' }, h('img', { src: a.url, alt: a.name, loading: 'lazy' }));
  if (a.type.startsWith('video/')) return h('video', { src: a.url, controls: true, preload: 'metadata' });
  if (a.type.startsWith('audio/')) return h('div', {}, h('div', { class: 'muted' }, a.name), h('audio', { src: a.url, controls: true }));
  return h('a', { href: a.url }, a.name);
}
function jumpToTool(name) {
  const key = name.trim().toLowerCase();
  state.openTools.add(key);
  $('#techWeekFilter').value = ''; $('#techSearch').value = '';
  setView('tech'); renderTech();
  document.getElementById('tool-' + key.replace(/[^a-z0-9]+/g, '-'))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- views ----------
function setView(v) {
  state.view = v;
  const isForm = v === 'form' || v === 'tech-form';
  if (isForm) setFormMode(v === 'tech-form' ? 'tech' : 'checkin');
  for (const id of ['updates', 'tech']) $('#view-' + id).hidden = id !== v;
  $('#view-form').hidden = !isForm;
  document.querySelectorAll('.nav-pill').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
  $('#newBtn').hidden = v === 'form';
  $('#newTechBtn').hidden = v === 'tech-form';
  if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v);
  scrollTo({ top: 0 });
}
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => setView(b.dataset.view)));
document.querySelectorAll('.seg-btn').forEach(b => b.addEventListener('click', () => {
  state.layout = b.dataset.layout;
  document.querySelectorAll('.seg-btn').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  renderUpdates();
}));
['#weekFilter', '#teamFilter', '#search'].forEach(sel => $(sel).addEventListener('input', renderUpdates));
['#techWeekFilter', '#techSort', '#techSearch'].forEach(sel => $(sel).addEventListener('input', renderTech));

// ---------- form ----------
const form = $('#form');
// Two form modes: full weekly check-in, or a quick tech-only evaluation (name, team, week + tools)
function setFormMode(mode) {
  state.formMode = mode;
  const tech = mode === 'tech';
  form.classList.toggle('tech-mode', tech);
  $('#formTitle').textContent = tech ? 'New tech evaluation' : 'Weekly check-in';
  $('#toolsLegend').textContent = tech ? 'Tools or technologies you evaluated' : 'New tools or technologies evaluated this week';
  $('#submitBtn').textContent = tech ? 'Submit tech evaluation' : 'Submit check-in';
  for (const el of form.querySelectorAll('.checkin-only [required]')) el.disabled = tech;
  setToolsOpen(tech);
}
// In the weekly form the tech section hides behind a pill so it's available but not pushed.
function setToolsOpen(open) {
  $('#toolArea').classList.toggle('collapsed', !open);
  $('#toolToggle').setAttribute('aria-expanded', String(open));
  $('#toolToggle').firstChild.textContent = open ? '− Hide new tech evaluation ' : '+ New tech evaluated this week? ';
}
$('#toolToggle').addEventListener('click', () => setToolsOpen($('#toolArea').classList.contains('collapsed')));
// AI usage report: a pill that opens an upload for the .md report the employee's own AI writes (prompt provided)
function setUsageOpen(open) {
  $('#usageArea').classList.toggle('collapsed', !open);
  $('#usageToggle').setAttribute('aria-expanded', String(open));
  $('#usageToggle').firstChild.textContent = open ? '− Hide AI usage report ' : '+ Upload your AI usage report (.md) ';
}
$('#usageToggle').addEventListener('click', () => setUsageOpen($('#usageArea').classList.contains('collapsed')));
$('#usagePrompt').textContent = window.Usage.REPORT_PROMPT;
$('#copyPrompt').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(window.Usage.REPORT_PROMPT); toast('Prompt copied. Paste it into your AI.'); }
  catch { const r = document.createRange(); r.selectNodeContents($('#usagePrompt')); getSelection().removeAllRanges(); getSelection().addRange(r); toast('Press Ctrl/Cmd + C to copy the selected prompt.'); }
});
$('#downloadTemplate').addEventListener('click', () => {
  const md = window.Usage.REPORT_PROMPT.split('ai-usage-report.md:')[1].trim() + '\n';
  const a = h('a', { href: URL.createObjectURL(new Blob([md], { type: 'text/markdown' })), download: 'ai-usage-report.md' });
  document.body.append(a); a.click(); a.remove();
});
const USAGE_LABELS = { aiMinutes: 'AI minutes', humanMinutes: 'Human minutes', reviewMinutes: 'Review minutes',
  tokensInput: 'Input tokens', humanQuestions: 'Questions', autonomyPct: 'Autonomy %' };
function clearUsageReport() {
  state.aiReport = null; $('#usageFile').value = '';
  $('#usageFileName').textContent = 'No file chosen'; $('#usagePreview').hidden = true;
}
$('#usageFile').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return clearUsageReport();
  const r = window.Usage.parseReport(await f.text());
  $('#usageFileName').textContent = f.name;
  const box = $('#usagePreview'); box.hidden = false;
  if (!r.valid) {
    state.aiReport = null;
    box.replaceChildren(h('p', { class: 'usage-bad' }, `Couldn't find the usage numbers in ${f.name}. Make sure your AI used the exact format from the prompt (lines like "- AI minutes: 120"), then upload again.`));
    return;
  }
  state.aiReport = { ...r, fileName: f.name };
  box.replaceChildren(
    h('div', { class: 'usage-grid' }, ...Object.entries(USAGE_LABELS).map(([k, label]) =>
      h('div', {}, h('b', {}, r[k] != null ? Number(r[k]).toLocaleString() : '–'), h('small', {}, label)))),
    r.aiTools ? h('p', { class: 'muted' }, 'Tools: ' + r.aiTools) : null,
    r.aiSummary ? h('p', { class: 'muted' }, r.aiSummary) : null,
    h('button', { type: 'button', class: 'link', onclick: clearUsageReport }, 'Remove file'));
});

const RATING_TEXT = ['Not rated', '1 · Not useful', '2 · Limited', '3 · Useful', '4 · Very useful', '5 · Game changer'];

function addToolRow(data = {}) {
  const node = $('#toolTpl').content.firstElementChild.cloneNode(true);
  const starsEl = node.querySelector('.stars');
  node.dataset.rating = data.rating || 0;
  const paint = () => {
    const r = Number(node.dataset.rating);
    starsEl.querySelectorAll('.star').forEach((b, i) => { b.classList.toggle('on', i < r); b.setAttribute('aria-checked', String(i + 1 === r)); });
    node.querySelector('.rating-text').textContent = RATING_TEXT[r];
  };
  for (let i = 1; i <= 5; i++) {
    starsEl.append(h('button', { type: 'button', class: 'star', role: 'radio', 'aria-label': `${i} star${i > 1 ? 's' : ''}`,
      onclick: () => { node.dataset.rating = i; paint(); } }, '★'));
  }
  for (const f of ['name', 'link', 'description', 'use', 'difficulties', 'othersUse']) if (data[f]) node.querySelector(`[data-f="${f}"]`).value = data[f];
  const files = node.querySelector('[data-f="files"]');
  files.addEventListener('change', () => {
    const list = [...files.files];
    node.querySelector('.file-list').textContent = list.length ? list.map(f => `${f.name} (${(f.size / 1048576).toFixed(1)} MB)`).join(' · ') : '';
  });
  node.querySelector('.remove-tool').addEventListener('click', () => { node.remove(); renumber(); });
  $('#toolRows').append(node);
  paint(); renumber();
}
function renumber() {
  const rows = [...document.querySelectorAll('.tool-row')];
  rows.forEach((r, i) => { r.querySelector('.tool-num').textContent = `Tool ${i + 1}`; r.querySelector('.remove-tool').hidden = rows.length === 1; });
}
$('#addTool').addEventListener('click', () => addToolRow());

function updateWordCount() {
  const n = form.summary.value.trim().split(/\s+/).filter(Boolean).length;
  const el = $('#wordCount');
  el.textContent = `${n}/20 words`;
  el.classList.toggle('bad', n > 20);
}
form.summary.addEventListener('input', updateWordCount);

function resetForm() {
  form.reset();
  form.name.value = localStorage.getItem('checkin.name') || '';
  form.team.value = localStorage.getItem('checkin.team') || '';
  form.date.value = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  $('#toolRows').replaceChildren(); addToolRow();
  setToolsOpen(state.formMode === 'tech');
  setUsageOpen(false); clearUsageReport();
  $('#formErrors').hidden = true; updateWordCount();
}
$('#cancelForm').addEventListener('click', () => setView(state.formMode === 'tech' ? 'tech' : 'updates'));

const readFile = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

form.addEventListener('submit', async e => {
  e.preventDefault();
  const btn = $('#submitBtn');
  const errs = [];
  const tools = [];
  const toolsOpen = !$('#toolArea').classList.contains('collapsed');
  for (const row of toolsOpen ? document.querySelectorAll('.tool-row') : []) {
    const get = f => row.querySelector(`[data-f="${f}"]`).value.trim();
    const fileInput = row.querySelector('[data-f="files"]');
    const files = [...fileInput.files].slice(0, 5);
    for (const f of files) if (f.size > 40 * 1048576) errs.push(`"${f.name}" is over 40 MB.`);
    tools.push({ name: get('name'), link: get('link'), description: get('description'), use: get('use'),
      difficulties: get('difficulties'), othersUse: get('othersUse'), rating: Number(row.dataset.rating), _files: files });
  }
  if (state.formMode !== 'tech') {
    const words = form.summary.value.trim().split(/\s+/).filter(Boolean).length;
    if (words < 1) errs.push('Summary of your week is required (1 to 20 words).');
    if (words > 20) errs.push(`Keep the week summary to 20 words or fewer (it has ${words}).`);
  }
  if (errs.length) return showErrors(errs);
  btn.disabled = true; btn.textContent = 'Saving…';
  try {
    for (const t of tools) {
      t.attachments = await Promise.all(t._files.map(async f => ({ name: f.name, type: f.type, data: await readFile(f) })));
      delete t._files;
    }
    const tech = state.formMode === 'tech';
    const payload = tech ? { type: 'tech', name: form.name.value, team: form.team.value, date: form.date.value, tools } : {
      name: form.name.value, team: form.team.value, date: form.date.value, summary: form.summary.value,
      accomplishments: form.accomplishments.value, deliverables: form.deliverables.value, goals: form.goals.value,
      blockers: form.blockers.value, tools, ...(state.aiReport ? { aiReport: state.aiReport } : {}),
    };
    const res = await fetch('/api/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const body = await res.json().catch(() => ({ errors: ['Unexpected server response'] }));
    if (!res.ok) return showErrors(body.errors || ['Could not save']);
    localStorage.setItem('checkin.name', payload.name.trim());
    localStorage.setItem('checkin.team', payload.team.trim());
    toast(tech ? 'Tech evaluation saved for the whole team ✓' : 'Check-in saved for the whole team ✓');
    await load();
    if (tech) {
      body.tools.forEach(t => state.openTools.add(t.name.trim().toLowerCase()));
      $('#techWeekFilter').value = ''; $('#techSearch').value = '';
      renderTech(); setView('tech');
    } else {
      state.openPeople.add(body.id);
      $('#weekFilter').value = ''; $('#teamFilter').value = ''; $('#search').value = '';
      renderUpdates(); setView('updates');
    }
    resetForm();
  } catch (err) {
    showErrors(['Could not reach the server: ' + err.message]);
  } finally {
    btn.disabled = false; btn.textContent = state.formMode === 'tech' ? 'Submit tech evaluation' : 'Submit check-in';
  }
});
function showErrors(list) {
  const box = $('#formErrors');
  box.replaceChildren(h('strong', {}, 'Please fix the following:'), h('ul', {}, ...list.map(x => h('li', {}, x))));
  box.hidden = false; box.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Import a Markdown check-in (same format the server writes to data/central-repo)
$('#mdImport').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const c = window.CheckinMD.fromMarkdown(await f.text());
  for (const k of ['name', 'team', 'summary', 'accomplishments', 'goals', 'blockers']) if (c[k]) form[k].value = c[k];
  if (c.date || c.weekOf) form.date.value = c.date || c.weekOf;
  if (c.deliverables?.length) form.deliverables.value = c.deliverables.join('\n');
  if (c.tools?.length) { $('#toolRows').replaceChildren(); c.tools.forEach(addToolRow); setToolsOpen(true); }
  updateWordCount(); e.target.value = '';
  toast(`Imported ${f.name}. Review and submit.`);
});

// ---------- boot ----------
resetForm();
setView(['updates', 'tech', 'form', 'tech-form'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'updates');
load();
setInterval(load, 8000); // pick up other users' submissions automatically
