#!/usr/bin/env node
// The anchoring gauntlet's runner. Manual trigger only: it is not part of smoke_test.py or the push checks.
//   PLAYWRIGHT_CORE=/path/to/playwright-core node tests/gauntlet/run.js [options]
//     --only <text>        run the cases whose id contains <text> (repeatable, comma-separated)
//     --repeat <n>         run every case n times (default 1); a case that passes some times and fails others is FLAKY
//     --viewports <list>   desktop sizes, e.g. 1280x800,1024x700 (default 1280x800); a case that fixes its own size keeps it
//     --headed             show the browser
//     --list               list the cases and exit
//     --tool <dir>         run against the tool in <dir>/crittable instead of this checkout's
//     --video <dir>        record each case (<dir>/<case id>.webm), with the pointer drawn and each check held on screen
//     --snaps <dir>        save a picture at every pin check (c1.png, c2.png …) and at a failure, per case, for compare.js
// It places every note through the tool's own interface (the add key, a click or a drag on the element), then scrolls,
// reloads, resizes, re-renders and navigates, and checks where the pin is. Each case's expected outcome is in
// expectations.json: "pass" or "gap" (a known limit, with the reason). Results go to tests/gauntlet/results/latest.json and
// latest.md, which the gauntlet's index page shows. Exit code 1 only for a case expected to pass that did not.
'use strict';
const path = require('path'), fs = require('fs');
const { start } = require('./serve');
const CASES = require('./cases');

const argv = process.argv.slice(2), opt = n => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const only = argv.flatMap((a, i) => argv[i - 1] === '--only' ? a.split(',') : []);
const repeat = Math.max(1, Number(opt('--repeat')) || 1);
const viewports = (opt('--viewports') || '1280x800').split(',').map(s => { const [width, height] = s.split('x').map(Number); return { width, height }; });
const videoDir = opt('--video') ? path.resolve(opt('--video')) : null;
const toolDir = opt('--tool') ? path.resolve(opt('--tool')) : null, snapDir = opt('--snaps') ? path.resolve(opt('--snaps')) : null;
const EXPECT = JSON.parse(fs.readFileSync(path.join(__dirname, 'expectations.json'), 'utf8'));
const chosen = CASES.filter(c => !only.length || only.some(o => c.id.includes(o)));
if (argv.includes('--list')) { for (const c of chosen) console.log(c.id.padEnd(40), (EXPECT[c.id] || {}).expect || 'pass', '-', c.title); process.exit(0); }
let pw;
try { pw = require(process.env.PLAYWRIGHT_CORE || 'playwright-core'); }
catch (_) { console.error('gauntlet: playwright-core not found. Set PLAYWRIGHT_CORE, or npm install --no-save playwright-core@1.49.1'); process.exit(2); }

const sleep = ms => new Promise(r => setTimeout(r, ms));
class Miss extends Error {}
const TOL = 6;
const SETTLE = 1500;   // ms a pin may take to follow a change before a check fails   // px: how far a pin may drift from its spot before it counts as moved

/* everything a case can do, bound to one page */
const harness = (page, base) => {
  const t = { page, notes: [] };
  const sel = g => '[data-g="' + g.replace(/"/g, '\\"') + '"]';
  t.el = g => page.locator(sel(g)).first();
  t.check = (ok, msg) => { if (!ok) throw new Miss(msg); };
  t.wait = ms => page.waitForTimeout(ms);
  t.go = async (p, { boot = 900 } = {}) => {
    const r = await page.goto(base + p);
    t.status404 = r ? r.status() === 404 : false;
    await page.waitForFunction(() => { const h = document.querySelector('pin-note-board'); return !!(h && h.shadowRoot && h.shadowRoot.querySelector('.dock')); }, null, { timeout: 8000 }).catch(() => {});
    await t.wait(boot);
  };
  t.reload = async () => { await page.reload(); await page.waitForFunction(() => !!document.querySelector('pin-note-board'), null, { timeout: 8000 }).catch(() => {}); await t.wait(900); };
  t.url = () => page.url().slice(base.length);
  /* the page's own controls are pressed directly: a pointer travelling there could cross a pin and open its preview over the control */
  t.click = async g => { await t.el(g).evaluate(e => e.click()); await t.wait(400); };
  t.scrollWin = async y => { await page.evaluate(y => scrollTo(0, y === 'max' ? document.documentElement.scrollHeight : y), y); await t.wait(250); };
  t.scrollEl = async (g, top, left) => { await page.evaluate(([s, top, left]) => { const e = document.querySelector(s); if (top != null) e.scrollTop = top === 'max' ? e.scrollHeight : top; if (left != null) e.scrollLeft = left; }, [sel(g), top, left]); await t.wait(300); };
  t.into = async g => { await t.el(g).evaluate(e => e.scrollIntoView({ block: 'center', inline: 'center' })); await t.wait(300); };
  t.resize = async (width, height) => { await page.setViewportSize({ width, height }); await t.wait(500); };
  t.box = async g => { const b = await t.el(g).boundingBox().catch(() => null); return b; };
  const shadowClick = async css => { await page.locator('pin-note-board ' + css).first().click(); };
  /* the launcher says whether the list is open (aria-expanded); the list's own close button is in the DOM either way */
  t.panel = async on => {
    const isOpen = await page.evaluate(() => document.querySelector('pin-note-board').shadowRoot.querySelector('.dock button').getAttribute('aria-expanded') === 'true').catch(() => false);
    const press = async css => { try { await page.locator('pin-note-board ' + css).first().click({ timeout: 3000 }); } catch (_) { throw new Miss('the tool\'s own controls cannot be clicked here (' + css + '): something covers them or makes them inert'); } };
    if (on && !isOpen) { await press('.dock button'); await t.wait(450); }
    if (!on && isOpen) { await press('aside button[aria-label="Close list"]'); await t.wait(400); }
  };
  /* Place a note on element g, at a fraction of its box (fx, fy), or by dragging across its words (select: [fromFx, toFx]). */
  t.place = async (g, { fx = 0.3, fy = 0.5, text, select } = {}) => {
    await t.el(g).waitFor({ state: 'attached', timeout: 10000 });
    const b0 = await t.box(g);
    if (!b0 || b0.y < 0 || b0.y + b0.height > page.viewportSize().height) await t.into(g);
    const before = await t.threads();
    await t.calm();
    await page.evaluate(() => { const a = document.activeElement; if (a && a !== document.body && a.blur) a.blur(); });   // the add key is the page's, not a focused control's
    await page.keyboard.press('c'); await t.wait(700);   // the list slides in and the page makes room for it: measure after
    let b = await t.box(g); t.check(b, 'element ' + g + ' has no box to place a note on');
    /* the add key opens the list on a desktop; it is shut only when it covers the spot, since shutting it is a click
       elsewhere on the page, and that alone closes light-dismiss popovers */
    const list = await page.evaluate(() => { const a = document.querySelector('pin-note-board').shadowRoot.querySelector('aside'); const r = a && a.getBoundingClientRect(); return r && r.width ? { x: r.left, w: r.width } : null; });
    if (list && b.x + b.width * fx > list.x - 20) { await t.panel(false); b = await t.box(g); t.check(b, 'element ' + g + ' has no box to place a note on'); }
    let x = b.x + b.width * fx, y = b.y + b.height * fy;
    if (select) { await page.mouse.move(b.x + b.width * select[0], y); await page.mouse.down(); await page.mouse.move(b.x + b.width * select[1], y, { steps: 6 }); await page.mouse.up(); x = b.x + b.width * select[0]; }
    else await page.mouse.click(x, y);
    await t.wait(500);
    text = text || 'note on ' + g;
    await page.keyboard.type(text); await page.keyboard.press('Enter'); await t.wait(800);
    const after = await t.threads(), made = after.find(th => !before.some(o => o.id === th.id));
    t.check(made, 'placing a note on ' + g + ' made no note');
    const n = [...after].sort((a, c) => a.created - c.created).findIndex(th => th.id === made.id) + 1;
    await t.calm();
    await page.mouse.move(2, 2);   // off the pin: a pointer resting on a pin opens its preview card, which moves the pin
    await t.wait(600);   // and the page takes back the room the list had
    /* how many elements the anchor matches right now: more than one means the pin is only right while the tool still holds the element */
    const matches = await page.evaluate(a => { try { return a.k === 'css' ? document.querySelectorAll(a.v).length : [...document.getElementsByTagName(a.tag)].filter(e => e.textContent.trim() === a.v).length; } catch (_) { return -1; } }, made.anchor);
    const note = { matches, id: made.id, route: made.route, n, g, fx: (x - b.x) / b.width, fy: (y - b.y) / b.height, ox: x - b.x, oy: y - b.y, anchor: made.anchor, text };
    /* the pin's own shape puts its centre a fixed distance from the spot: learnt here, while the spot is known */
    const p = await t.pin(note);
    t.check(p && p.visible, 'the new pin on ' + g + ' is not shown');
    const now = await t.box(g); t.check(now, 'element ' + g + ' vanished as the note was made');
    note.px = p.cx - (now.x + note.ox); note.py = p.cy - (now.y + note.oy);   // measured against the element as it is now: the page may have moved since the click
    t.notes.push(note);
    return note;
  };
  /* back to plain reading: the tool stays in adding mode after a note is made, and an open card or the list may be up */
  t.calm = async () => {
    let settled = false;
    for (let i = 0; i < 8; i++) {
      const st = await page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot;
        return { aim: document.documentElement.classList.contains('pw-aim'), card: !!r.querySelector('.card'), list: r.querySelector('.dock button').getAttribute('aria-expanded') === 'true' }; }).catch(() => ({}));
      /* adding mode is left with the launcher ("Stop adding a note"), as a reader would: Escape there depends on focus */
      if (st.aim) { await page.locator('pin-note-board .dock button').first().click({ timeout: 3000 }).catch(() => {}); await t.wait(300); continue; }
      /* a card: Escape, and focus off the pin, whose focus would raise its preview again */
      /* a card may only be fading out (a preview, after adding mode stops): Escape then has nothing of the tool's to back
         out of and is the page's, which shuts the page's own dialog. Give it the time it takes to go first. */
      if (st.card && !settled) { await t.wait(450); settled = true; continue; }
      if (st.card) { await page.keyboard.press('Escape'); await page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot; if (r.activeElement && r.activeElement.blur) r.activeElement.blur(); }); await t.wait(250); continue; }
      if (st.list) { await t.panel(false); continue; }
      return;
    }
  };
  t.threads = () => page.evaluate(() => (window.__gauntlet ? window.__gauntlet.threads() : []));
  t.pin = async note => page.evaluate(n => {
    const h = document.querySelector('pin-note-board'); if (!h || !h.shadowRoot) return null;
    /* pins live in the tool's root (the page layer is part of it), maybe inside the page's own shadow roots */
    const ourPins = (r = document, o = []) => { for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { if (/^pin-note-board(-layer)?$/.test(e.localName)) o.push(...e.shadowRoot.querySelectorAll('.pin:not(.draft)')); else ourPins(e.shadowRoot, o); } return o; };
    const el = ourPins().find(e => new RegExp('^Note ' + n + ' by').test(e.getAttribute('aria-label') || ''));
    if (!el) return { visible: false, present: false };
    const r = el.getBoundingClientRect(), cs = getComputedStyle(el), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const visible = cs.visibility === 'visible' && cs.display !== 'none' && Number(cs.opacity) > 0.05 && cx > -50 && cy > -50 && cx < innerWidth + 50 && cy < innerHeight + 50;
    const top = visible && cx >= 0 && cy >= 0 && cx < innerWidth && cy < innerHeight ? el.getRootNode().host === (function deep(x, y, d) { const a = d.elementFromPoint(x, y); return a && a.shadowRoot && !/^pin-note-board/.test(a.localName) && a.shadowRoot.elementFromPoint ? deep(x, y, a.shadowRoot) || a : a; })(cx, cy, document) : null;
    return { present: true, visible, cx, cy, top };
  }, note.n);
  /* where the pin should be: the same spot on the element (scaled with the element when byShare, for a zoomed box) */
  const spot = async (note, byShare) => {
    const b = await t.box(note.g); if (!b) return null;
    return byShare ? { x: b.x + b.width * note.fx, y: b.y + b.height * note.fy } : { x: b.x + note.ox, y: b.y + note.oy };
  };
  /* The tool re-checks whether an element can be seen about once a second (it keeps the answer that long), so a check
     waits up to SETTLE for the pin to catch up before it counts as failed. */
  /* --snaps: a picture at every check, with the expected spot drawn on the page (outside <body>, never hit by the
     pointer, so the tool neither sees nor measures it) */
  t.checks = 0;
  t.snap = async (label, note) => {
    if (!t.snapDir) return;
    /* a quick look only: on a check where the element is not on this route, waiting for it would use up the case's time */
    const b = note ? await t.el(note.g).boundingBox({ timeout: 300 }).catch(() => null) : null;
    const s = b ? { x: b.x + note.ox, y: b.y + note.oy } : null;
    await page.evaluate(([b, s, txt]) => {
      const o = document.createElement('gauntlet-mark'); o.id = '__gmark';
      o.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646';
      const box = b ? '<div style="position:fixed;left:' + (b.x - 3) + 'px;top:' + (b.y - 3) + 'px;width:' + (b.width + 6) + 'px;height:' + (b.height + 6) + 'px;outline:2px dashed #d0108a;border-radius:4px"></div>' : '';
      const dot = s ? '<div style="position:fixed;left:' + (s.x - 9) + 'px;top:' + (s.y - 9) + 'px;width:18px;height:18px;border:2px solid #d0108a;border-radius:50%"></div>' : '';
      const cap = '<div style="position:fixed;left:8px;bottom:8px;font:600 13px system-ui;background:#d0108a;color:#fff;padding:3px 8px;border-radius:4px">' + txt + '</div>';
      o.innerHTML = box + dot + cap; document.documentElement.appendChild(o);
    }, [b, s, label]).catch(() => {});
    fs.mkdirSync(t.snapDir, { recursive: true });
    await page.screenshot({ path: path.join(t.snapDir, (t.checks ? 'c' + t.checks : 'x') + (label.startsWith('FAILED') ? '-fail' : '') + '.png') }).catch(() => {});
    if (videoDir) await t.wait(900);   // held on screen, so the recording shows each check
    await page.evaluate(() => { const o = document.getElementById('__gmark'); if (o) o.remove(); }).catch(() => {});
  };
  const settle = async (fn) => { const until = Date.now() + SETTLE; for (;;) { try { return await fn(); } catch (e) { if (!(e instanceof Miss) || Date.now() > until) throw e; await sleep(150); } } };
  const checked = async (note, msg, run) => { t.checks++; try { await run(); await t.snap('check ' + t.checks + ': ' + (msg || 'pin on its spot'), note); } catch (e) { await t.snap('check ' + t.checks + ' failed: ' + (msg || ''), note); throw e; } };
  t.on = (note, msg, o) => checked(note, msg || 'on its spot', () => settle(() => onNow(note, msg, o)));
  const onNow = async (note, msg, { byShare = false, onTop = false, tol = TOL } = {}) => {
    const p = await t.pin(note), s = await spot(note, byShare);
    t.check(p && p.visible, (msg ? msg + ': ' : '') + 'pin ' + note.n + ' (' + note.g + ') is not shown');
    t.check(s, (msg ? msg + ': ' : '') + 'element ' + note.g + ' is gone, yet pin ' + note.n + ' is shown');
    const dx = p.cx - note.px - s.x, dy = p.cy - note.py - s.y;
    t.check(Math.abs(dx) <= tol && Math.abs(dy) <= tol, (msg ? msg + ': ' : '') + 'pin ' + note.n + ' is ' + Math.round(dx) + ',' + Math.round(dy) + 'px off its spot on ' + note.g);
    if (onTop) t.check(p.top !== false, (msg ? msg + ': ' : '') + 'pin ' + note.n + ' is drawn underneath something');
  };
  t.off = (note, msg) => checked(note, (msg || '') + ' (pin should be hidden)', () => settle(async () => { const p = await t.pin(note); t.check(!p || !p.visible, (msg ? msg + ': ' : '') + 'pin ' + note.n + ' (' + note.g + ') is shown, and should not be'); }));
  /* shown on its own element, or not shown at all; never on something else */
  t.onOrOff = (note, msg) => checked(note, msg + ' (on its own element, or hidden)', async () => { await sleep(SETTLE); const p = await t.pin(note); if (p && p.visible) await onNow(note, msg + ' (shown, so it must be on its own element)'); });
  t.row = async note => {
    await t.panel(true);
    const r = await page.evaluate(id => { const li = document.querySelector('pin-note-board').shadowRoot.querySelector('.scroll li[data-id="' + id + '"]');
      return li ? { cls: li.className, meta: [...li.querySelectorAll('.txt > .meta')].map(m => m.textContent).join(' '), quote: (li.querySelector('.q') || {}).textContent || '' } : null; }, note.id);
    return r;
  };
  t.openFromList = async note => {
    await t.calm();
    await page.evaluate(() => window.__gauntlet && window.__gauntlet.clearEvents());
    await t.panel(true);
    const row = page.locator('pin-note-board .scroll li[data-id="' + note.id + '"] .pick');
    t.check(await row.count(), 'note ' + note.n + ' has no row in the list');
    await row.click();
    await t.wait(1800);
    await page.waitForFunction(() => !!document.querySelector('pin-note-board'), null, { timeout: 8000 }).catch(() => {});
  };
  t.opened = (note, msg, ms) => checked(null, (msg ? msg + ': ' : '') + 'note opens', () => openedNow(note, msg, ms));
  const openedNow = async (note, msg, ms = 3000) => {
    const until = Date.now() + ms; let ok = false;
    while (Date.now() < until && !ok) {
      ok = await page.evaluate(id => { const h = document.querySelector('pin-note-board'); const card = h && h.shadowRoot && h.shadowRoot.querySelector('.card.thread');
        return !!card && (window.__gauntlet.events().some(e => e.type === 'opened' && e.id === id)); }, note.id).catch(() => false);
      if (!ok) await sleep(150);
    }
    t.check(ok, (msg ? msg + ': ' : '') + 'note ' + note.n + ' did not open');
    /* an open note's pin rides on its card, so it is closed again before anyone asks where the pin is */
    await t.calm();
  };
  t.adrift = () => page.evaluate(() => !!document.querySelector('pin-note-board').shadowRoot.querySelector('.card.thread.adrift'));
  t.visible = async g => { const b = await t.box(g), vp = page.viewportSize(); return !!b && b.width > 0 && b.y + b.height > 0 && b.y < vp.height && b.x + b.width > 0 && b.x < vp.width; };
  return t;
};

(async () => {
  const servers = { fallback: await start({ port: 0, quiet: true, tool: toolDir }), nofallback: await start({ port: 0, fallback: false, quiet: true, tool: toolDir }) };
  const baseOf = k => 'http://127.0.0.1:' + servers[k].address().port;
  /* PW_BROWSER=webkit or firefox runs the cases in Playwright's own builds (npx playwright install webkit firefox) */
  const kind = process.env.PW_BROWSER || 'chromium';
  const browser = await pw[kind].launch(kind === 'chromium' ? { channel: 'chrome', headless: !argv.includes('--headed'), args: ['--disable-gpu'] } : { headless: !argv.includes('--headed') });
  const results = [];
  console.log('gauntlet: ' + chosen.length + ' cases x ' + repeat + ' run(s)' + (viewports.length > 1 ? ' x ' + viewports.length + ' sizes' : ''));
  for (const c of chosen) {
    const sizes = c.viewport ? [c.viewport] : viewports;
    for (const vp of sizes) {
      const runs = [];
      for (let i = 0; i < repeat; i++) {
        const ctx = await browser.newContext(Object.assign({ viewport: vp }, videoDir ? { recordVideo: { dir: path.join(videoDir, '.raw'), size: vp } } : {}, c.context || {}));
        await ctx.addInitScript(() => { window.GAUNTLET_HEADLESS = true; });
        /* a headless pointer is invisible: draw one for the recording, outside <body>, never hit */
        if (videoDir) await ctx.addInitScript(() => addEventListener('mousemove', e => {
          let d = document.getElementById('__gcursor');
          if (!d) { d = document.createElement('gauntlet-cursor'); d.id = '__gcursor'; d.style.cssText = 'position:fixed;z-index:2147483647;pointer-events:none;width:14px;height:14px;margin:-7px 0 0 -7px;border-radius:50%;background:rgba(23,22,31,.55);border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)'; document.documentElement.appendChild(d); }
          d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px';
        }, true));
        const page = await ctx.newPage(), errs = [];
        page.on('pageerror', e => errs.push(String(e)));
        const t = harness(page, baseOf(c.server || 'fallback')); t.notes = [];
        if (snapDir) t.snapDir = path.join(snapDir, c.id.replace(/\//g, '__') + (sizes.length > 1 ? '@' + vp.width : ''));
        const began = Date.now();
        try {
          await Promise.race([c.run(t), sleep(c.timeout || 60000).then(() => { throw new Miss('timed out'); })]);
          if (errs.length) throw new Miss('page errors: ' + errs.join(' | '));
          runs.push({ ok: true, ms: Date.now() - began, anchors: t.notes.map(n => ({ g: n.g, v: n.anchor.v, matches: n.anchor.was != null ? 1 : n.matches })) });   // first words choose among several matches: not loose
        } catch (e) {
          runs.push({ ok: false, at: t.checks, ms: Date.now() - began, why: e instanceof Miss ? e.message : 'harness error: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' ') });
          if (t.snapDir) await t.snap('FAILED: ' + runs[runs.length - 1].why.slice(0, 140), t.notes[t.notes.length - 1]);
          /* a picture of the page as the case failed, for whoever reads the report */
          const shot = path.join(__dirname, 'results', 'shots', c.id.replace(/\//g, '__') + '.png');
          fs.mkdirSync(path.dirname(shot), { recursive: true }); await page.screenshot({ path: shot }).catch(() => {});
        } finally {
          const vid = videoDir && page.video(); await ctx.close();
          if (vid) { const to = path.join(videoDir, c.id.replace(/\//g, '__') + '.webm'); await vid.saveAs(to).catch(() => {}); await vid.delete().catch(() => {}); }
        }
      }
      const passes = runs.filter(r => r.ok).length, got = passes === runs.length ? 'pass' : passes === 0 ? 'fail' : 'flaky';
      const exp = (EXPECT[c.id] || {}).expect || 'pass';
      const verdict = got === 'flaky' ? 'FLAKY' : exp === 'pass' ? (got === 'pass' ? 'PASS' : 'REGRESSION') : (got === 'pass' ? 'GAP CLOSED' : 'KNOWN GAP');
      const why = (runs.find(r => !r.ok) || {}).why || '', failedAt = (runs.find(r => !r.ok) || {}).at;
      const loose = ((runs.find(r => r.ok) || {}).anchors || []).filter(a => a.matches !== 1);
      results.push({ id: c.id, fixture: c.fixture, title: c.title, viewport: vp.width + 'x' + vp.height, expect: exp, got, verdict, passes, runs: runs.length, why, failedAt, gap: (EXPECT[c.id] || {}).why || '', loose });
      console.log(verdict.padEnd(11), c.id.padEnd(40), vp.width + 'x' + vp.height, why ? '- ' + why : '', loose.length ? '(suspect: anchor matches ' + loose.map(a => a.matches).join(',') + ' elements)' : '');
    }
  }
  await browser.close(); for (const s of Object.values(servers)) s.close();
  const out = snapDir || path.join(__dirname, 'results'); fs.mkdirSync(out, { recursive: true });
  const count = v => results.filter(r => r.verdict === v).length;
  const summary = { at: new Date().toISOString(), repeat, totals: { PASS: count('PASS'), 'KNOWN GAP': count('KNOWN GAP'), REGRESSION: count('REGRESSION'), FLAKY: count('FLAKY'), 'GAP CLOSED': count('GAP CLOSED') }, results };
  fs.writeFileSync(path.join(out, 'latest.json'), JSON.stringify(summary, null, 2));
  fs.writeFileSync(path.join(out, 'latest.md'), '# Gauntlet results, ' + summary.at + '\n\n' + Object.entries(summary.totals).map(([k, v]) => k + ': ' + v).join(' · ') + '\n\n| verdict | case | size | detail |\n|---|---|---|---|\n' +
    results.map(r => '| ' + r.verdict + ' | ' + r.id + ' | ' + r.viewport + ' | ' + (r.why || '').replace(/\|/g, '/') + (r.gap && r.verdict !== 'PASS' ? ' (known: ' + r.gap.replace(/\|/g, '/') + ')' : '') + (r.loose && r.loose.length ? ' SUSPECT PASS: anchor ' + r.loose.map(a => a.v + ' matches ' + a.matches).join('; ') : '') + ' |').join('\n') + '\n');
  console.log('\n' + Object.entries(summary.totals).map(([k, v]) => k + ' ' + v).join(' · ') + '\nresults: ' + path.join(out, 'latest.md'));
  process.exit(summary.totals.REGRESSION ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
