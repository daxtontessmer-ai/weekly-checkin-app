// Storage backends. The app picks one at startup:
//  • JsonStore (default): data/checkins.json + data/usage.json + data/central-repo/*.md + data/uploads/.
//  • SupabaseStore: used when SUPABASE_URL and SUPABASE_KEY are set (e.g. on Render). Check-ins go
//    into a Postgres table, attachments and the Markdown "central repo" copies go into Supabase Storage,
//    so data survives restarts/redeploys of a free host whose own disk is wiped.
const fs = require('fs');
const path = require('path');

class JsonStore {
  constructor(root) {
    this.kind = 'JSON file (data/checkins.json)';
    this.dataDir = path.join(root, 'data');
    this.db = path.join(this.dataDir, 'checkins.json');
    this.usageDb = path.join(this.dataDir, 'usage.json'); // auto-tracked AI usage events
    this.repo = path.join(this.dataDir, 'central-repo');
    this.uploads = path.join(this.dataDir, 'uploads');
    for (const d of [this.dataDir, this.repo, this.uploads]) fs.mkdirSync(d, { recursive: true });
    for (const f of [this.db, this.usageDb]) if (!fs.existsSync(f)) fs.writeFileSync(f, '[]\n');
    this.chain = Promise.resolve();
  }
  read(file = this.db) {
    try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(d) ? d : []; }
    catch (e) { console.error('Could not read database file:', e.message); return []; }
  }
  // serialized + atomic (temp file + rename) so simultaneous submissions can't clobber each other
  mutate(fn, file = this.db) {
    const run = this.chain.then(() => {
      const all = this.read(file); const out = fn(all);
      fs.writeFileSync(file + '.tmp', JSON.stringify(all, null, 2) + '\n');
      fs.renameSync(file + '.tmp', file);
      return out;
    });
    this.chain = run.catch(() => {});
    return run;
  }
  async list() { return this.read(); }
  async add(c) { await this.mutate(all => { all.push(c); }); }
  async remove(id) {
    const removed = await this.mutate(all => { const i = all.findIndex(c => c.id === id); return i === -1 ? null : all.splice(i, 1)[0]; });
    if (removed) {
      fs.rmSync(path.join(this.uploads, id), { recursive: true, force: true });
      for (const f of fs.readdirSync(this.repo)) if (f.includes(id.slice(0, 8))) fs.rmSync(path.join(this.repo, f));
    }
    return removed;
  }
  async saveFile(id, fileName, buf) {
    const dir = path.join(this.uploads, id); fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, fileName), buf);
    return `/uploads/${id}/${fileName}`;
  }
  async discardFiles(id) { fs.rmSync(path.join(this.uploads, id), { recursive: true, force: true }); }
  async saveMarkdown(name, text) { fs.writeFileSync(path.join(this.repo, name), text); }
  async listUsage() { return this.read(this.usageDb); }
  async addUsage(records) { await this.mutate(all => { all.push(...records); }, this.usageDb); }
}

class SupabaseStore {
  constructor(url, key, bucket = 'checkin-files') {
    this.kind = 'Supabase (Postgres table "checkins" + Storage bucket "' + bucket + '")';
    key = key.trim(); url = url.trim();
    // A key copied from the dashboard while it was still masked contains "•" characters and can't be sent.
    if (/[^\x21-\x7e]/.test(key)) throw new Error('SUPABASE_KEY contains hidden "•" or other non-key characters. Copy it again with the copy button on the Supabase API Keys page.');
    this.url = url.replace(/\/$/, ''); this.key = key; this.bucket = bucket;
    // new-style secret keys (sb_secret_…) go in the apikey header only; legacy JWT keys also as Bearer
    this.headers = key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: 'Bearer ' + key };
  }
  async req(p, opts = {}) {
    const res = await fetch(this.url + p, { ...opts, headers: { ...this.headers, ...(opts.headers || {}) } });
    if (!res.ok) throw new Error(`Supabase ${opts.method || 'GET'} ${p.split('?')[0]} failed (${res.status}): ${(await res.text()).slice(0, 300)}`);
    return res;
  }
  async list() {
    const res = await this.req('/rest/v1/checkins?select=data&order=submitted_at.desc');
    return (await res.json()).map(r => r.data);
  }
  async add(c) {
    await this.req('/rest/v1/checkins', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ id: c.id, submitted_at: c.submittedAt, data: c }) });
  }
  async remove(id) {
    const res = await this.req(`/rest/v1/checkins?id=eq.${encodeURIComponent(id)}&select=data`, { method: 'DELETE', headers: { Prefer: 'return=representation' } });
    const rows = await res.json();
    if (!rows.length) return null;
    const c = rows[0].data;
    const prefix = `${this.url}/storage/v1/object/public/${this.bucket}/`;
    const files = (c.tools || []).flatMap(t => (t.attachments || []).map(a => a.url)).filter(u => u.startsWith(prefix)).map(u => decodeURIComponent(u.slice(prefix.length)));
    if (c.markdownPath) files.push(c.markdownPath);
    if (files.length) await this.req(`/storage/v1/object/${this.bucket}`, { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prefixes: files }) }).catch(e => console.error(e.message));
    return c;
  }
  async upload(objPath, buf, type) {
    await this.req(`/storage/v1/object/${this.bucket}/${objPath.split('/').map(encodeURIComponent).join('/')}`,
      { method: 'POST', headers: { 'Content-Type': type, 'x-upsert': 'true' }, body: buf });
    return `${this.url}/storage/v1/object/public/${this.bucket}/${objPath}`;
  }
  async saveFile(id, fileName, buf, type) { return this.upload(`uploads/${id}/${fileName}`, buf, type); }
  async discardFiles() { /* orphaned uploads from a rejected submission are harmless; skip */ }
  async saveMarkdown(name, text) { await this.upload(`central-repo/${name}`, Buffer.from(text), 'text/markdown; charset=utf-8'); }
  async listUsage() {
    const res = await this.req('/rest/v1/usage_events?select=data&order=day.desc&limit=10000');
    return (await res.json()).map(r => r.data);
  }
  async addUsage(records) {
    await this.req('/rest/v1/usage_events', { method: 'POST', headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(records.map(r => ({ id: r.id, employee: r.employee, day: r.day, data: r }))) });
  }
}

function createStore(root) {
  const { SUPABASE_URL, SUPABASE_KEY, SUPABASE_BUCKET } = process.env;
  if (SUPABASE_URL && SUPABASE_KEY) return new SupabaseStore(SUPABASE_URL, SUPABASE_KEY, SUPABASE_BUCKET || 'checkin-files');
  return new JsonStore(root);
}

module.exports = { createStore, JsonStore, SupabaseStore };
