#!/usr/bin/env node
// Builds a before/after page from two runs made with --snaps:
//   node tests/gauntlet/compare.js <dir with before/ and after/> [--title "…"]
// For every case whose verdict changed, it shows the check the "before" run failed at next to the same check in the
// "after" run: the dashed outline is the element, the ring the spot where the pin belongs.
'use strict';
const fs = require('fs'), path = require('path');
const root = path.resolve(process.argv[2] || '.'), ti = process.argv.indexOf('--title');
const title = ti > 0 ? process.argv[ti + 1] : 'Crittable.js anchoring: before and after';
const load = d => JSON.parse(fs.readFileSync(path.join(root, d, 'latest.json'), 'utf8'));
const B = load('before'), A = load('after');
const pics = (d, id) => { const dir = path.join(root, d, id.replace(/\//g, '__')); return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.png')) : []; };
const num = f => Number((/^c(\d+)/.exec(f) || [0, 0])[1]);
const pick = (d, id, k) => { const all = pics(d, id); const at = all.filter(f => num(f) === k); const f = at[0] || all.filter(f => /^x/.test(f))[0] || all.sort((a, b) => num(b) - num(a))[0]; return f ? d + '/' + id.replace(/\//g, '__') + '/' + f : null; };
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const rows = [];
for (const a of A.results) {
  const b = B.results.find(r => r.id === a.id && r.viewport === a.viewport); if (!b || b.got === a.got) continue;
  const k = b.failedAt || a.failedAt || 1;
  rows.push(`<section><h2>${esc(a.title)}</h2><p class="id">${esc(a.id)} · ${esc(a.viewport)}</p>
<div class="pair"><figure><figcaption class="${b.got}">Before: ${b.got === 'pass' ? 'passes' : 'fails'}</figcaption>${pick('before', a.id, k) ? `<img src="${pick('before', a.id, k)}" loading="lazy">` : '<p>(no picture)</p>'}<p class="why">${esc(b.why)}</p></figure>
<figure><figcaption class="${a.got}">After: ${a.got === 'pass' ? 'passes' : 'fails'}</figcaption>${pick('after', a.id, k) ? `<img src="${pick('after', a.id, k)}" loading="lazy">` : '<p>(no picture)</p>'}<p class="why">${esc(a.why)}</p></figure></div></section>`);
}
const tot = r => Object.entries(r.totals).filter(([, v]) => v).map(([k, v]) => k + ' ' + v).join(' · ');
fs.writeFileSync(path.join(root, 'index.html'), `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{margin:0;font:15px/1.5 system-ui,sans-serif;background:#fafaf8;color:#1d1d1f}main{max-width:1500px;margin:0 auto;padding:24px}h1{font-size:24px;margin:0 0 4px}
section{background:#fff;border:1px solid #e2e2de;border-radius:10px;padding:14px 16px;margin:0 0 18px}h2{font-size:17px;margin:0}.id{color:#777;font-size:13px;margin:2px 0 10px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}figure{margin:0}img{width:100%;border:1px solid #ddd;border-radius:6px}figcaption{font-weight:600;margin-bottom:6px}
.pass{color:#15803d}.fail,.flaky{color:#b91c1c}.why{font-size:13px;color:#555;margin:6px 0 0}.legend{color:#555;max-width:80ch}</style></head><body><main>
<h1>${esc(title)}</h1><p class="legend">Each pair is the same gauntlet case on the same page, run against the tool before and after the change. The dashed outline is the element the note was left on, the ring is where its pin belongs, and the caption is what the check expected. Before: ${esc(tot(B))}. After: ${esc(tot(A))}.</p>
${rows.join('\n') || '<p>No case changed.</p>'}</main></body></html>`);
console.log(rows.length + ' changed cases → ' + path.join(root, 'index.html'));
