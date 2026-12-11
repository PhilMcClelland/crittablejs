#!/usr/bin/env node
// Builds a before/after page from two runs made with --snaps:
//   node tests/gauntlet/compare.js <dir with before/ and after/> [--title "…"] [--new link,motion] [--video file.mp4]
// For every case whose verdict changed, it shows the check the "before" run failed at next to the same check in the
// "after" run: the dashed outline is the element, the ring the spot where the pin belongs. --new names fixtures that
// test something the "before" tool did not have at all, so they are counted apart from gaps closed. --video (a file
// inside the dir) is shown at the top, with a .jpg of the same name as its poster if there is one. The page takes the Ink and Highlighter tokens from site/tokens.css, inlined, so
// the folder can be opened or sent on its own.
'use strict';
const fs = require('fs'), path = require('path');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const root = path.resolve(process.argv[2] || '.');
const title = arg('--title') || 'Crittable.js anchoring: before and after';
const fresh = new Set((arg('--new') || '').split(',').filter(Boolean));
const video = arg('--video');
const load = d => JSON.parse(fs.readFileSync(path.join(root, d, 'latest.json'), 'utf8'));
const B = load('before'), A = load('after');
const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, 'manifest.json'), 'utf8'));
const tokens = fs.readFileSync(path.join(__dirname, '..', '..', 'site', 'tokens.css'), 'utf8');
const groupOf = id => (manifest.fixtures.find(f => f.id === id.split('/')[0]) || {}).group || 'other';
const GROUPS = { routing: 'Routes and links', churn: 'Pages that redraw', panels: 'Panels and layers', scroll: 'Scrolling', reach: 'Components, frames and pictures', other: 'Other' };
const pics = (d, id) => { const dir = path.join(root, d, id.replace(/\//g, '__')); return fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.png')) : []; };
const num = f => Number((/^c(\d+)/.exec(f) || [0, 0])[1]);
const pick = (d, id, k) => { const all = pics(d, id); const at = all.filter(f => num(f) === k); const f = at[0] || all.filter(f => /^x/.test(f))[0] || all.sort((a, b) => num(b) - num(a))[0]; return f ? d + '/' + id.replace(/\//g, '__') + '/' + f : null; };
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const changed = [];
for (const a of A.results) {
  const b = B.results.find(r => r.id === a.id && r.viewport === a.viewport);
  if (b && b.got !== a.got) changed.push({ a, b, group: groupOf(a.id), isNew: fresh.has(a.id.split('/')[0]) });
}
const count = (R, v) => R.results.filter(r => r.got === v).length;
const closed = changed.filter(c => c.a.got === 'pass' && !c.isNew).length, added = changed.filter(c => c.isNew).length;
const worse = changed.filter(c => c.a.got !== 'pass');

const fig = (side, r, src) => `<figure><figcaption><span class="st ${r.got === 'pass' ? 'ok' : 'no'}" aria-hidden="true">${r.got === 'pass' ? '✓' : '✕'}</span>
  <b>${side}</b> ${r.got === 'pass' ? 'passes' : r.got === 'flaky' ? 'is flaky' : 'fails'}</figcaption>
  ${src ? `<a href="${src}"><img src="${src}" alt="${side}: ${esc(r.title)}" loading="lazy"></a>` : '<p class="none">No picture</p>'}
  ${r.got !== 'pass' && r.why ? `<p class="why">${esc(r.why)}</p>` : ''}</figure>`;
const section = c => { const k = c.b.failedAt || c.a.failedAt || 1;
  return `<article id="${esc(c.a.id)}"><header><h3>${esc(c.a.title.charAt(0).toUpperCase() + c.a.title.slice(1))}</h3><p class="meta">${esc(c.a.id)} · ${esc(c.a.viewport)}${c.isNew ? ' · <span class="tag">new in this change</span>' : ''}</p></header>
<div class="pair">${fig('Before', c.b, pick('before', c.a.id, k))}${fig('After', c.a, pick('after', c.a.id, k))}</div></article>`; };
const groups = Object.keys(GROUPS).map(g => [g, changed.filter(c => c.group === g)]).filter(([, l]) => l.length);

const html = `<!DOCTYPE html><html lang="en" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>${tokens}
/* Ink and Highlighter, as on the docs page: ink on paper, yellow only as a fill behind ink, one sharp corner on the mark */
*{box-sizing:border-box}
body{margin:0;background:var(--cm-raised);color:var(--cm-text);font:17px/1.55 var(--cm-font);-webkit-font-smoothing:antialiased}
main{max-width:84rem;margin:0 auto;padding:clamp(1.5rem,4vw,3rem) clamp(1.25rem,4vw,3rem) 5rem}
a{color:inherit;text-underline-offset:3px}a:focus-visible{outline:2px solid var(--cm-focus);outline-offset:2px}
.mark{display:block;width:44px;height:44px;background:var(--cm-accent);border:1.5px solid var(--cm-accent-edge);border-radius:50% 50% 50% var(--cm-r-tip);position:relative;box-shadow:var(--cm-pin-drop)}
.mark i{position:absolute;top:14px;width:5px;height:10px;border-radius:9px;background:var(--cm-pin-ink)}.mark i:first-child{left:14px}.mark i+i{left:23px}
h1{margin:1.25rem 0 0;font-size:clamp(2.4rem,6vw,4rem);line-height:1.02;letter-spacing:-.035em;font-weight:700;text-wrap:balance}
h1 .q{background:var(--cm-accent);color:var(--cm-pin-ink);padding:0 .06em;margin:0 -.06em}
.lede{max-width:46rem;color:var(--cm-text-body);margin:1rem 0 0}
.stats{display:flex;flex-wrap:wrap;gap:var(--cm-s3);margin:2rem 0 0;padding:0;list-style:none}
.stats li{border:1px solid var(--cm-border);border-radius:var(--cm-r-lg);padding:var(--cm-s3) var(--cm-s5);min-width:11rem}
.stats b{display:block;font-size:2rem;letter-spacing:-.03em;line-height:1.2}.stats span{color:var(--cm-text-meta);font-size:.92rem}
video{display:block;width:100%;margin:2.5rem 0 0;border:1px solid var(--cm-border);border-radius:var(--cm-r-lg);box-shadow:var(--cm-elev-2);background:var(--cm-base)}
nav{margin:2.5rem 0 0;display:flex;flex-wrap:wrap;gap:.25rem 1.5rem;color:var(--cm-text-meta);font-size:.95rem}
h2{margin:3.5rem 0 0;font-size:1.5rem;letter-spacing:-.02em;padding-bottom:var(--cm-s2);border-bottom:1px solid var(--cm-border-hair)}
h2 small{font-weight:400;color:var(--cm-text-meta);font-size:1rem;margin-left:.5rem}
article{padding:1.75rem 0;border-bottom:1px solid var(--cm-border-hair)}
h3{margin:0;font-size:1.08rem;font-weight:var(--cm-fw-strong)}
.meta{margin:.15rem 0 1rem;color:var(--cm-text-meta);font-size:.88rem}
.tag{background:var(--cm-accent-wash);color:var(--cm-text);padding:0 .35em;border-radius:var(--cm-r-sm)}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:clamp(1rem,2.5vw,2rem)}
@media (max-width:52rem){.pair{grid-template-columns:1fr}}
figure{margin:0}
figcaption{display:flex;align-items:center;gap:.5rem;margin-bottom:.5rem;font-size:.95rem;color:var(--cm-text-body)}
figcaption b{color:var(--cm-text)}
.st{display:inline-grid;place-items:center;width:1.35rem;height:1.35rem;border-radius:50%;color:#fff;font-size:.75rem;font-weight:700}
.st.ok{background:var(--cm-ok)}.st.no{background:var(--cm-err)}
img{display:block;width:100%;border:1px solid var(--cm-border);border-radius:var(--cm-r-md);background:var(--cm-base)}
.why{margin:.5rem 0 0;font-size:.85rem;color:var(--cm-text-meta)}
.none{color:var(--cm-text-meta);font-size:.9rem}
.legend{color:var(--cm-text-meta);font-size:.92rem;max-width:46rem;margin:1rem 0 0}
.warn{border:1px solid var(--cm-err);border-radius:var(--cm-r-md);padding:var(--cm-s3) var(--cm-s4);margin:2rem 0 0;color:var(--cm-err)}
</style></head><body><main>
<span class="mark" aria-hidden="true"><i></i><i></i></span>
<h1>Pins that <span class="q">stay put</span>.</h1>
<p class="lede">${esc(title)}. The gauntlet's host pages are shaped like the sites Crittable.js lands on: routers, lists that redraw, panels, web components, charts. Each pair is the same case on the same page, run against the tool before and after the change.</p>
<ul class="stats">
  <li><b>${count(B, 'pass')} → ${count(A, 'pass')}</b><span>cases passing, of ${A.results.length}</span></li>
  <li><b>${closed}</b><span>gaps closed</span></li>
  ${added ? `<li><b>${added}</b><span>cases for new features</span></li>` : ''}
  <li><b>${A.results.filter(r => r.verdict === 'KNOWN GAP').length}</b><span>known gaps left, with reasons</span></li>
</ul>
${worse.length ? `<p class="warn">${worse.length} case(s) got worse: ${worse.map(c => esc(c.a.id)).join(', ')}</p>` : ''}
${video ? `<video src="${esc(video)}"${fs.existsSync(path.join(root, video.replace(/\.\w+$/, '.jpg'))) ? ` poster="${esc(video.replace(/\.\w+$/, '.jpg'))}"` : ''} controls playsinline preload="metadata"></video>` : ''}
<p class="legend">In each picture the dashed outline is the element the note was left on, and the ring is where its pin belongs. The picture is taken at the check the "before" run failed at. Select a picture to see it full size.</p>
<nav aria-label="Sections">${groups.map(([g, l]) => `<a href="#g-${g}">${GROUPS[g]} (${l.length})</a>`).join('')}</nav>
${groups.map(([g, l]) => `<h2 id="g-${g}">${GROUPS[g]}<small>${l.length} changed</small></h2>${l.map(section).join('\n')}`).join('\n') || '<p>No case changed.</p>'}
</main></body></html>`;
fs.writeFileSync(path.join(root, 'index.html'), html);
console.log(changed.length + ' changed cases (' + closed + ' closed, ' + added + ' new, ' + worse.length + ' worse) → ' + path.join(root, 'index.html'));
