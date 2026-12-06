/* PREVIEW MODE ONLY: lets the app run as a single self-contained page (a Claude artifact) with no
   Node server. It answers the app's /api/* calls from:
     • the artifact's shared database (claude.use("db")) when the page runs on claude.ai, so every
       submission is saved for everyone who opens the page; or
     • this browser's localStorage with demo data, when opened as a plain file.
   The real app (node server.js) uses data/checkins.json or Supabase instead. */
(function () {
  const KEY = 'q4-preview-checkins-v2';
  const monday = off => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - off * 7);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const SEED = __SEED__;            // demo check-ins
  const SEED_USAGE = __SEED_USAGE__; // simulated auto-tracked usage
  const UKEY = KEY + '-usage';
  let mem, umem;
  const load = () => { if (mem) return mem; try { mem = JSON.parse(localStorage.getItem(KEY)); } catch {} if (!Array.isArray(mem)) mem = SEED(monday); return mem; };
  const loadUsage = () => {
    if (umem) return umem; try { umem = JSON.parse(localStorage.getItem(UKEY)); } catch {}
    if (!Array.isArray(umem)) umem = SEED_USAGE(monday).map(e => ({ ...e, id: uuid(), weekOf: window.Usage.mondayOf(e.day), receivedAt: new Date().toISOString() }));
    return umem;
  };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); localStorage.setItem(UKEY, JSON.stringify(umem || [])); } catch {} };
  // ---- shared artifact database (when available) ----
  let db = null; const shared = { checkins: [], usage: [] };
  const ready = (async () => {
    try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { db = null; }
    if (!db) return;
    const first = { checkins: false, usage: false };
    await new Promise(resolve => {
      const done = () => { if (first.checkins && first.usage) resolve(); };
      setTimeout(resolve, 10000); // never hang the page if the store is slow
      for (const k of ['checkins', 'usage']) {
        db.collection(k).onSnapshot(snap => {
          shared[k] = snap.docs.map(d => d.data());
          if (!snap.metadata.fromCache) { first[k] = true; done(); }
        }, () => { first[k] = true; done(); });
      }
    });
    // Rescue entries an older version of this page saved only in this browser (before the shared
    // database was turned on): copy any real, non-demo check-ins into the shared database once.
    try {
      const have = new Set(shared.checkins.map(c => c.id));
      for (const key of [KEY, 'q4-preview-checkins-v1', 'q4-preview-checkins']) {
        let local; try { local = JSON.parse(localStorage.getItem(key)); } catch { local = null; }
        if (!Array.isArray(local)) continue;
        for (const c of local) {
          if (!c || !c.id || !c.name || /^demo\b/i.test(c.name) || have.has(c.id)) continue;
          const doc = JSON.parse(JSON.stringify({ ...c, type: c.type || 'checkin', rescuedFromBrowser: true }));
          if (JSON.stringify(doc).length > 200000) for (const t of doc.tools || []) t.attachments = [];
          await db.collection('checkins').doc(c.id).set(doc);
          shared.checkins = [...shared.checkins, doc]; have.add(c.id);
        }
      }
    } catch (e) { console.warn('Could not copy browser-only entries to the shared database', e); }
  })();
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16)));
  const str = (v, n = 5000) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const num = v => { if (v == null || v === '') return null; const n = Number(v); return Number.isFinite(n) && n >= 0 ? n : null; };

  function build(input) {
    const errors = [];
    let day = str(input.date || input.weekOf, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(new Date(day + 'T12:00:00'))) { const n = new Date(); day = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`; }
    const d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    const techOnly = input.type === 'tech';
    const c = {
      type: techOnly ? 'tech' : 'checkin',
      id: uuid(), submittedAt: new Date().toISOString(), date: day, name: str(input.name, 100), team: str(input.team, 100),
      weekOf: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
      summary: str(input.summary, 300), accomplishments: str(input.accomplishments),
      deliverables: String(input.deliverables || '').split('\n').map(x => x.trim()).filter(Boolean),
      goals: str(input.goals), blockers: str(input.blockers), metrics: {}, tools: [],
    };
    if (!c.name) errors.push('Your name is required.');
    if (!c.team) errors.push('Team or department is required.');
    else if (!['Tech', 'Marketing', 'Analytics'].includes(c.team)) errors.push('Pick a department: Tech, Marketing, Analytics.');
    if (!techOnly) {
      if (!c.accomplishments) errors.push('Weekly accomplishments are required.');
      if (!c.goals) errors.push('Goals for the upcoming week are required.');
      if (!c.blockers) errors.push('Challenges / blockers are required (write "None" if there are none).');
      const words = c.summary.split(/\s+/).filter(Boolean).length;
      if (words < 1) errors.push('Summary of your week is required (1 to 20 words).');
      if (words > 20) errors.push(`Keep the week summary to 20 words or fewer (it has ${words}).`);
      const r = input.aiReport;
      if (r && typeof r === 'object') {
        if (num(r.aiMinutes) == null) errors.push('The AI usage report needs at least "AI minutes". Re-run the prompt and upload the new file.');
        else c.aiReport = { fileName: str(r.fileName, 200), aiTools: str(r.aiTools, 300),
          ...Object.fromEntries(window.Usage.USAGE_FIELDS.map(f => [f, num(r[f]) ?? 0])), autonomyPct: Math.min(100, num(r.autonomyPct) ?? 0),
          aiSummary: str(r.aiSummary, 2000) };
      }
    }
    for (const t of input.tools || []) {
      const name = str(t.name, 100); if (!name) continue;
      let link = str(t.link, 500); if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link;
      if (!(t.rating >= 1 && t.rating <= 5)) errors.push(`Give "${name}" a rating from 1 to 5.`);
      if (!str(t.description)) errors.push(`Add a short description for "${name}".`);
      c.tools.push({ name, rating: Math.round(t.rating), link, description: str(t.description), use: str(t.use), difficulties: str(t.difficulties),
        othersUse: str(t.othersUse), attachments: (t.attachments || []).filter(a => /^(image|video|audio)\//.test(a.type))
          .map(a => ({ name: a.name, type: a.type, size: 0, url: a.data })) });
    }
    if (techOnly && !c.tools.length) errors.push('Add at least one tool or technology you evaluated.');
    return { c, errors };
  }

  // An uploaded AI usage report becomes one usage record, so it shows in the charts like platform data
  const reportUsage = c => ({ id: uuid(), receivedAt: new Date().toISOString(), employee: c.name, team: c.team, day: c.date,
    weekOf: c.weekOf, source: 'Uploaded report' + (c.aiReport.aiTools ? ' (' + c.aiReport.aiTools + ')' : ''),
    ...Object.fromEntries(window.Usage.USAGE_FIELDS.map(f => [f, c.aiReport[f]])), autonomyPct: c.aiReport.autonomyPct, aiSummary: c.aiReport.aiSummary });

  // The artifact viewer can't download files, so the blank-template button is server-only (the prompt shows the template).
  document.addEventListener('DOMContentLoaded', () => { const b = document.getElementById('downloadTemplate'); if (b) b.remove(); });

  const realFetch = window.fetch.bind(window);
  window.fetch = async (url, opts = {}) => {
    const u = new URL(url, location.href);
    if (!u.pathname.startsWith('/api/')) return realFetch(url, opts);
    await ready;
    const method = (opts.method || 'GET').toUpperCase();
    if (db) return sharedApi(u, method, opts);
    const all = load();
    if (u.pathname === '/api/usage' && method === 'GET') return json(200, loadUsage());
    if (u.pathname === '/api/usage' && method === 'POST') {
      const recs = [].concat(JSON.parse(opts.body || '[]')).map(e => ({ ...e, id: uuid(), weekOf: window.Usage.mondayOf(e.day), receivedAt: new Date().toISOString() }));
      loadUsage().push(...recs); save(); return json(201, { received: recs.length });
    }
    if (u.pathname === '/api/checkins' && method === 'GET') return json(200, [...all].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
    if (u.pathname === '/api/checkins' && method === 'POST') {
      const { c, errors } = build(JSON.parse(opts.body || '{}'));
      if (errors.length) return json(400, { errors });
      all.push(c); if (c.aiReport) loadUsage().push(reportUsage(c)); save(); return json(201, c);
    }
    const m = u.pathname.match(/^\/api\/checkins\/(.+)$/);
    if (m && method === 'DELETE') { const i = all.findIndex(c => c.id === m[1]); if (i > -1) all.splice(i, 1); save(); return json(200, { ok: true }); }
    return json(404, { errors: ['Not found'] });
  };
  async function sharedApi(u, method, opts) {
    try {
      if (u.pathname === '/api/usage' && method === 'GET') return json(200, shared.usage);
      if (u.pathname === '/api/usage' && method === 'POST') {
        const recs = [].concat(JSON.parse(opts.body || '[]')).map(e => ({ ...e, id: uuid(), weekOf: window.Usage.mondayOf(e.day), receivedAt: new Date().toISOString() }));
        for (const r of recs) await db.collection('usage').doc(r.id).set(r);
        return json(201, { received: recs.length });
      }
      if (u.pathname === '/api/checkins' && method === 'GET') return json(200, [...shared.checkins].sort((a, b) => b.submittedAt.localeCompare(a.submittedAt)));
      if (u.pathname === '/api/checkins' && method === 'POST') {
        const { c, errors } = build(JSON.parse(opts.body || '{}'));
        if (errors.length) return json(400, { errors });
        if (JSON.stringify(c).length > 200000) return json(413, { errors: ['Attachments are too large for the online preview (about 150 KB total). Remove them, or use the full app for big pictures, video or audio.'] });
        await db.collection('checkins').doc(c.id).set(JSON.parse(JSON.stringify(c)));
        shared.checkins = [...shared.checkins.filter(x => x.id !== c.id), c];
        if (c.aiReport) { const u = reportUsage(c); await db.collection('usage').doc(u.id).set(JSON.parse(JSON.stringify(u))); }
        return json(201, c);
      }
      const m = u.pathname.match(/^\/api\/checkins\/(.+)$/);
      if (m && method === 'DELETE') { await db.collection('checkins').doc(m[1]).delete(); shared.checkins = shared.checkins.filter(x => x.id !== m[1]); return json(200, { ok: true }); }
      return json(404, { errors: ['Not found'] });
    } catch (e) {
      const msg = e && e.code === 'invalid_argument' ? 'Your access to this page is view-only, so it can\'t save. Ask the owner for Contributor access, or use the full app.' : 'Could not save to the shared database (' + ((e && (e.code || e.message)) || 'error') + ').';
      return json(400, { errors: [msg] });
    }
  }
  window.confirm = () => true; // sandboxed preview frames block confirm()

  // Exports: downloads are blocked in the preview frame, so show the file with a Copy button.
  const cell = v => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = rows => rows.map(r => r.map(cell).join(',')).join('\n');
  function exportText(fmt) {
    const all = [...(db ? shared.checkins : load())].sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const usage = db ? shared.usage : loadUsage();
    if (fmt === 'usage') return csv([['Day', 'Week Of', 'Employee', 'Team/Department', 'Source', 'AI Minutes Working', 'Human Interaction Minutes', 'Minutes Reviewing AI Output', 'Tokens Input', 'Questions to AI', 'Done Without Human in Loop (%)', 'AI Summary'],
      ...[...usage].sort((a, b) => a.day.localeCompare(b.day)).map(e => [e.day, e.weekOf, e.employee, e.team, e.source, e.aiMinutes, e.humanMinutes, e.reviewMinutes, e.tokensInput, e.humanQuestions, e.autonomyPct, e.aiSummary])]);
    if (fmt === 'json') return JSON.stringify({ usage, checkins: all.map(c => ({ ...c, tools: c.tools.map(t => ({ ...t, attachments: t.attachments.map(a => a.name) })) })) }, null, 2);
    if (fmt === 'tools') return csv([['Date', 'Week Of', 'Tool/Technology', 'Rating (1-5)', 'Link', 'Short Description', 'How It Was Used', 'Difficulties', 'How Others Could Use It', 'Evaluated By', 'Team/Department'],
      ...all.flatMap(c => c.tools.map(t => [c.date || '', c.weekOf, t.name, t.rating, t.link, t.description, t.use, t.difficulties, t.othersUse, c.name, c.team]))]);
    return csv([['Submitted At', 'Date', 'Week Of', 'Name', 'Team/Department', 'Summary of Week', 'Weekly Accomplishments', 'Deliverables', 'Goals for Upcoming Week', 'Challenges/Blockers',
      '[Auto] AI Minutes Working', '[Auto] Human Interaction Minutes', '[Auto] Minutes Reviewing AI Output', '[Auto] Tokens Input', '[Auto] Questions to AI', '[Auto] Done Without Human in Loop (%)', '[Auto] Usage Pattern', 'Tools Evaluated'],
      ...all.filter(c => c.type !== 'tech').map(c => { const x = window.Usage.aggregate(usage, { week: c.weekOf }).get(window.Usage.personKey(c.name)) || {}; return [c.submittedAt, c.date || '', c.weekOf, c.name, c.team, c.summary, c.accomplishments, c.deliverables.join('; '), c.goals, c.blockers,
        x.aiMinutes, x.humanMinutes, x.reviewMinutes, x.tokensInput, x.humanQuestions, x.autonomyPct, x.pattern?.label, c.tools.map(t => `${t.name} - ${t.rating}/5`).join('; ')]; })]);
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="/api/export"]'); if (!a) return;
    e.preventDefault();
    const fmt = new URL(a.href, location.href).searchParams.get('format') || 'csv';
    const dlg = document.getElementById('exportDlg');
    dlg.querySelector('h2').textContent = a.textContent.trim() + ' export';
    dlg.querySelector('textarea').value = exportText(fmt);
    dlg.hidden = false;
  });
  document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('exportClose').onclick = () => (document.getElementById('exportDlg').hidden = true);
    document.getElementById('exportCopy').onclick = async () => {
      const t = document.querySelector('#exportDlg textarea');
      try { await navigator.clipboard.writeText(t.value); document.getElementById('exportCopy').textContent = 'Copied ✓'; }
      catch { t.select(); document.getElementById('exportCopy').textContent = 'Press ⌘C to copy'; }
      setTimeout(() => (document.getElementById('exportCopy').textContent = 'Copy'), 2000);
    };
    ready.then(() => {
      if (!db) return;
      document.getElementById('previewNote').textContent = 'Shared online version: every submission here is saved for everyone who opens this page. The full app (node server.js, or the hosted version) works the same way with its own database.';
      document.getElementById('resetDemo').hidden = true;
    });
    document.getElementById('resetDemo').onclick = () => { try { localStorage.removeItem(KEY); localStorage.removeItem(UKEY); } catch {} mem = null; umem = null; location.hash = '#updates'; location.reload(); };
  });
})();
