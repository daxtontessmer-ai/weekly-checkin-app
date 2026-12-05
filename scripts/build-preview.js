#!/usr/bin/env node
// Builds preview/preview.html: the whole app in ONE self-contained HTML file (CSS + JS inlined,
// demo data, browser-only storage) so it can be viewed without running the server.
//   node scripts/build-preview.js
const fs = require('fs'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const seedSrc = R('scripts/seed-demo.js');
const demoArr = seedSrc.slice(seedSrc.indexOf('const demo = ['), seedSrc.indexOf('// Simulated auto-tracked usage'));
const usageFnSrc = seedSrc.slice(seedSrc.indexOf('function demoUsage'), seedSrc.indexOf('// END DEMO DATA'));
const seedFn = `(monday) => { ${demoArr} return demo.map((c, i) => ({ ...c, id: 'demo-' + i, submittedAt: new Date(Date.now() - (i + 1) * 3600e3 - (c.weekOf === monday(0) ? 0 : 7 * 864e5)).toISOString(), tools: c.tools.map(t => ({ ...t, attachments: [] })) })); }`;
const shim = R('preview/preview-shim.js').replace('__SEED_USAGE__', () => `(${usageFnSrc.trim().replace(/^function demoUsage/, 'function')})`).replace('__SEED__', () => seedFn);
const esc = s => s.replace(/<\/script/gi, '<\\/script');
let html = R('public/index.html')
  .replace('<link rel="stylesheet" href="/styles.css">', () => `<style>\n${R('public/styles.css')}\n.preview-bar{background:var(--accent-soft);color:var(--text);font-size:13px;padding:8px 28px;display:flex;gap:12px;align-items:center;flex-wrap:wrap}\n.modal{position:fixed;inset:0;background:rgba(0,0,0,.45);display:grid;place-items:center;z-index:70;padding:16px}\n.modal .card{width:min(820px,100%)}\n.modal textarea{width:100%;height:50vh;font:12px/1.4 ui-monospace,Menlo,monospace;margin:12px 0}\n</style>`)
  .replace('<script src="/lib/markdown.js"></script>', () => `<script>\n${esc(R('lib/usage.js'))}\n</script>\n<script>\n${esc(shim)}\n</script>\n<script>\n${esc(R('lib/markdown.js'))}\n</script>`)
  .replace('<script src="/lib/usage.js"></script>', '')
  .replace('<script src="/app.js"></script>', () => `<script>\n${esc(R('public/app.js'))}\n</script>`)
  .replace('<main>', () => `<div class="preview-bar"><strong>Preview.</strong> <span id="previewNote">Demo data, saved only in this browser. The real app (<code>node server.js</code>) shares one database across all users.</span> <button class="link" id="resetDemo">Reset demo data</button></div>\n  <main>`)
  .replace('<div id="tooltip"', () => `<div id="exportDlg" class="modal" hidden><div class="card"><h2>Export</h2><p class="muted" style="margin:4px 0 0">Downloads are blocked in this preview. In the real app this button downloads the file.</p><textarea readonly></textarea><div class="form-actions" style="margin:0"><button class="btn" id="exportClose">Close</button><button class="btn primary" id="exportCopy">Copy</button></div></div></div>\n  <div id="tooltip"`);
fs.mkdirSync(path.join(__dirname, '..', 'preview'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'preview', 'preview.html'), html);
console.log('Wrote preview/preview.html (' + (html.length / 1024).toFixed(0) + ' KB)');
