// The gauntlet's cases. Each one: an id (<fixture>/<what>), the fixture it uses, a title saying what must hold, and run(t),
// which drives the page through the harness in run.js. Expected outcomes (pass, or a known gap and why) are in
// expectations.json, not here, so a case states what should be true whether or not the tool manages it yet.
'use strict';
const F = '/tests/gauntlet/fixtures/';
const C = [];
const add = (id, title, run, more) => C.push(Object.assign({ id, fixture: id.split('/')[0], title, run }, more || {}));

/* ---------- routing ---------- */
add('mpa/index-equivalence', 'a note made at /mpa/ shows at /mpa/index.html', async t => {
  await t.go(F + 'mpa/'); const n = await t.place('plan');
  await t.go(F + 'mpa/index.html'); await t.on(n);
});
add('mpa/pretty-url', 'a note made at about.html shows at the pretty address /about, which hosts serve as the same page', async t => {
  await t.go(F + 'mpa/about.html'); const n = await t.place('mission');
  await t.go(F + 'mpa/about'); await t.on(n);
});
add('mpa/query-pages-separate', 'item.html?id=7 and ?id=8 are different pages: a note on one is not on the other', async t => {
  await t.go(F + 'mpa/item.html?id=7'); const n = await t.place('price');
  await t.go(F + 'mpa/item.html?id=8'); await t.off(n, 'on item 8');
  const r = await t.row(n); t.check(r && /other/.test(r.cls), 'its row should say it lives on another page');
  await t.go(F + 'mpa/item.html?id=7'); await t.on(n, 'back on item 7');
});
add('mpa/tracking-params', 'a note on ?id=7 shows when the page is opened from a link carrying utm_source', async t => {
  await t.go(F + 'mpa/item.html?id=7'); const n = await t.place('price');
  await t.go(F + 'mpa/item.html?id=7&utm_source=newsletter'); await t.on(n);
});
add('mpa/jump-cross-page', 'opening a note from the list on another page loads that page and opens the note on its pin', async t => {
  await t.go(F + 'mpa/about.html'); const n = await t.place('mission');
  await t.go(F + 'mpa/'); await t.openFromList(n);
  t.check(/about\.html$/.test(t.url()), 'should be on about.html, is on ' + t.url());
  await t.opened(n); await t.on(n);
});
add('mpa/back-forward', 'after following a link and pressing Back (bfcache), the note is on its spot', async t => {
  await t.go(F + 'mpa/'); const n = await t.place('lede');
  await t.page.click('header a[href$="about.html"]'); await t.wait(900);
  await t.page.goBack(); await t.wait(1200); await t.on(n, 'after Back');
  await t.page.goForward(); await t.wait(900); await t.off(n, 'after Forward to about');
});

add('spa-history/route-switch', 'pushState routes: a note shows only on its route, and again on return', async t => {
  await t.go(F + 'spa-history/app/item/42'); const n = await t.place('subject');
  await t.page.click('header a[href$="/inbox"]'); await t.wait(600); await t.off(n, 'on /inbox');
  await t.page.click('header a[href$="/item/42"]'); await t.wait(800); await t.on(n, 'back on /item/42');
  await t.page.goBack(); await t.wait(600); await t.off(n, 'Back to /inbox');
});
add('spa-history/deep-reload', 'reloading a deep pushState route (host fallback on) keeps the note', async t => {
  await t.go(F + 'spa-history/app/item/42'); const n = await t.place('body');
  await t.reload(); await t.on(n);
});
add('spa-history/jump-cross-route', 'opening a note from the list on another route goes there and opens it', async t => {
  await t.go(F + 'spa-history/app/settings'); const n = await t.place('setting');
  await t.page.click('header a[href$="/inbox"]'); await t.wait(600);
  await t.openFromList(n); t.check(/\/settings$/.test(t.url()), 'should be on /settings, is on ' + t.url());
  await t.opened(n); await t.on(n);
});
add('spa-history/jump-no-fallback', 'a router that answers crittable:navigate, on a host with no SPA fallback (GitHub Pages, S3): the jump routes without a load', async t => {
  await t.go(F + 'spa-history/'); await t.page.click('header a[href$="/settings"]'); await t.wait(600);
  const n = await t.place('setting');
  await t.page.click('header a[href$="/inbox"]'); await t.wait(600);
  await t.openFromList(n);
  t.check(!(await t.page.title()).includes('404') && !(await t.page.content()).includes('404 not found'), 'the jump loaded ' + t.url() + ', which the host answers with 404');
  await t.opened(n);
}, { server: 'nofallback' });

add('spa-plain/jump-no-fallback', 'a router that does not answer crittable:navigate, on a host with no SPA fallback: the jump must not land on a 404', async t => {
  await t.go(F + 'spa-plain/'); await t.page.click('header a[href$="/settings"]'); await t.wait(600);
  const n = await t.place('setting');
  await t.page.click('header a[href$="/inbox"]'); await t.wait(600);
  await t.openFromList(n);
  t.check(!(await t.page.title()).includes('404') && !(await t.page.content()).includes('404 not found'), 'the jump loaded ' + t.url() + ', which the host answers with 404');
  await t.opened(n);
}, { server: 'nofallback' });

add('mpa/pushstate-filter', 'a page that uses pushState only for a filter does not route on popstate: going to a note there falls back to loading it', async t => {
  await t.go(F + 'mpa/about.html'); await t.page.evaluate(() => history.pushState(null, '', '?view=compact')); await t.wait(500);
  const n = await t.place('mission');
  await t.page.evaluate(() => history.pushState(null, '', location.pathname)); await t.wait(600);
  await t.openFromList(n); await t.wait(1500);
  t.check(/view=compact/.test(t.url()), 'the address did not go to the note\'s route: ' + t.url());
  await t.opened(n);
});
add('spa-hash/route-switch', 'hash routes (#/accounts/9): a note shows only on its route', async t => {
  await t.go(F + 'spa-hash/#/accounts/9'); const n = await t.place('balance');
  await t.page.click('header a[href="#/accounts"]'); await t.wait(600); await t.off(n, 'on #/accounts');
  await t.page.click('header a[href="#/accounts/9"]'); await t.wait(800); await t.on(n, 'back on #/accounts/9');
});
add('spa-hash/hashbang', 'a #!/ route counts as a page and survives a reload', async t => {
  await t.go(F + 'spa-hash/#!/reports'); const n = await t.place('report-total');
  await t.reload(); await t.on(n);
});
add('spa-hash/plain-anchor-not-route', 'clicking a plain #section link on a hash-routed page does not hide the notes of the route you are on', async t => {
  await t.go(F + 'spa-hash/#/accounts'); const n = await t.place('fine');
  await t.page.click('header a[href="#fine-print"]'); await t.wait(800); await t.on(n, 'after the #fine-print link');
});
add('spa-hash/jump-cross-route', 'opening a note from the list on another hash route goes there and opens it', async t => {
  await t.go(F + 'spa-hash/#/accounts/9'); const n = await t.place('balance');
  await t.page.click('header a[href="#/accounts"]'); await t.wait(600);
  await t.openFromList(n); t.check(/#\/accounts\/9$/.test(t.url()), 'should be on #/accounts/9, is on ' + t.url());
  await t.opened(n); await t.on(n);
});

add('spa-query/route-switch', 'query routes via pushState (?view=detail&id=3): a note shows only on its route', async t => {
  await t.go(F + 'spa-query/?view=detail&id=3'); const n = await t.place('desc');
  await t.page.click('header a[href="?view=list"]'); await t.wait(600); await t.off(n, 'on the list');
  await t.page.click('header a[href="?view=detail&id=3"]'); await t.wait(800); await t.on(n, 'back on detail 3');
});
add('spa-query/param-order', 'the same query in another order (?id=3&view=detail) is the same page', async t => {
  await t.go(F + 'spa-query/?view=detail&id=3'); const n = await t.place('desc');
  await t.page.click('header a[href="?id=3&view=detail"]'); await t.wait(800); await t.on(n);
});
add('spa-query/tracking-params', 'utm_source and fbclid on a query route do not hide its notes', async t => {
  await t.go(F + 'spa-query/?view=detail&id=3'); const n = await t.place('buy');
  await t.go(F + 'spa-query/?view=detail&id=3&utm_source=mail&fbclid=abc'); await t.on(n);
});
add('spa-query/jump-cross-route', 'opening a note from the list on another query route goes there and opens it', async t => {
  await t.go(F + 'spa-query/?view=detail&id=3'); const n = await t.place('desc');
  await t.page.click('header a[href="?view=list"]'); await t.wait(600);
  await t.openFromList(n); t.check(/view=detail&id=3$/.test(t.url()), 'should be on detail 3, is on ' + t.url());
  await t.opened(n); await t.on(n);
});

add('early-router/route-switch', 'a router holding its own pushState (taken before the tool loaded) still changes which notes show', async t => {
  await t.go(F + 'early-router/?tab=todo'); const a = await t.place('todo-item');
  await t.page.click('header a[href="?tab=done"]'); await t.wait(800); await t.off(a, 'the to-do note on the Done tab');
  const b = await t.place('done-item');
  t.check(/tab=done$/.test(b.route), 'the note made on the Done tab was filed under ' + b.route);
  await t.page.click('header a[href="?tab=todo"]'); await t.wait(800); await t.on(a, 'the to-do note back on To do'); await t.off(b, 'the done note on To do');
});
add('navigation-api/route-switch', 'a Navigation API router (navigate + intercept, no pushState) changes which notes show', async t => {
  await t.go(F + 'navigation-api/?room=a'); const a = await t.place('room-note');
  await t.page.click('header a[href="?room=b"]'); await t.wait(800);
  t.check(/room=b/.test(t.url()), 'the address did not change'); await t.off(a, 'room A\'s note in room B');
  const b = await t.place('room-note'); t.check(/room=b$/.test(b.route), 'the note made in room B was filed under ' + b.route);
});
add('base-href/jump-cross-page', 'with <base href> set, opening a note from another page goes to the right address', async t => {
  await t.go(F + 'base-href/sub/page.html'); const n = await t.place('sub-copy');
  await t.go(F + 'base-href/'); await t.openFromList(n);
  t.check(/base-href\/sub\/page\.html$/.test(t.url()), 'should be on sub/page.html, is on ' + t.url());
  await t.opened(n); await t.on(n);
});

/* ---------- links to one note ---------- */
const linkTo = (route, id) => { const u = new URL(route, 'http://x'); const h = /^#[\/!]./.test(u.hash) ? u.hash + (u.hash.includes('?') ? '&' : '?') : '#'; return u.pathname + u.search + h + 'crittablejs=' + id; };
const fresh = async (t, p) => { await t.page.goto('about:blank'); await t.go(p); };   // a full load, as opening the link in a new tab
const clean = t => t.check(!/crittablejs=/.test(t.url()), 'the address still carries the link: ' + t.url());
add('link/open-page', 'opening a link to a note loads its page, opens the note on its pin, and takes the link out of the address', async t => {
  await t.go(F + 'mpa/about.html'); const n = await t.place('mission');
  await fresh(t, linkTo(F + 'mpa/about.html', n.id)); await t.opened(n); clean(t); await t.on(n);
});
add('link/far-down', 'a link to a note far down the page scrolls to it', async t => {
  await t.go(F + 'link/'); const n = await t.place('issue');
  await fresh(t, linkTo(F + 'link/', n.id)); await t.opened(n); clean(t); t.check(await t.visible('issue'), 'the note\'s element was not brought into view'); await t.on(n);
});
add('link/hash-route', 'a link to a note on a hash route (#/accounts/9?crittablejs=…) opens it and leaves the route alone', async t => {
  await t.go(F + 'spa-hash/#/accounts/9'); const n = await t.place('balance');
  await fresh(t, linkTo(F + 'spa-hash/#/accounts/9', n.id)); await t.opened(n); clean(t);
  t.check(/#\/accounts\/9$/.test(t.url()), 'the route was changed: ' + t.url()); await t.on(n);
});
add('link/deep-route', 'a link to a note on a deep pushState route opens it', async t => {
  await t.go(F + 'spa-history/app/item/42'); const n = await t.place('subject');
  await fresh(t, linkTo(F + 'spa-history/app/item/42', n.id)); await t.opened(n); clean(t); await t.on(n);
});
add('link/same-tab', 'a link pasted into the address of the tab already on the page (a hash change, no load) opens the note', async t => {
  await t.go(F + 'spa-hash/#/accounts/9'); const n = await t.place('balance');
  await t.page.click('header a[href="#/accounts"]'); await t.wait(600);
  await t.page.evaluate(h => { location.hash = h; }, '#/accounts/9?crittablejs=' + n.id); await t.wait(1200);
  await t.opened(n); clean(t); await t.on(n);
});
add('link/copy', '"Copy link to this note" in the note\'s menu, on a shared board, copies a link that opens it', async t => {
  await t.go(F + 'link/shared.html'); const n = await t.place('summary');
  await t.openFromList(n); await t.panel(false);   // the note stays open; only the list is shut
  await t.page.locator('pin-note-board .card.thread button[aria-label="More options"]').click(); await t.wait(300);
  const item = t.page.locator('pin-note-board .card.thread [data-note-link]');
  t.check(await item.count(), 'the note\'s menu has no "Copy link to this note"');
  await item.click(); await t.wait(400);
  t.check(/Link copied/.test(await item.textContent()), 'the item does not say the link was copied');
  const link = await t.page.evaluate(() => navigator.clipboard.readText());
  t.check(/crittablejs=/.test(link), 'the clipboard holds ' + link);
  await t.page.goto('about:blank'); await t.page.goto(link); await t.wait(1500);
  await t.opened(n); clean(t);
}, { context: { permissions: ['clipboard-read', 'clipboard-write'] } });
add('link/missing', 'a link to a note that is not there says so', async t => {
  await fresh(t, F + 'link/#crittablejs=no-such-note'); await t.wait(800); clean(t);
  const said = await t.page.evaluate(() => { const b = document.querySelector('pin-note-board').shadowRoot.querySelector('.note-banner'); return b ? b.textContent : ''; });
  t.check(/could not be found/.test(said), 'nothing said (banner: "' + said + '")');
});

/* ---------- scrolling ---------- */
add('long-doc/scroll-track', 'window scroll: pins stay on their spots at every scroll position', async t => {
  await t.go(F + 'long-doc/'); const a = await t.place('top'); const b = await t.place('middle');
  for (const y of [0, 900, 2500, 'max']) {
    await t.scrollWin(y);
    for (const n of [a, b]) if (await t.visible(n.g)) await t.on(n, 'at scroll ' + y); else await t.off(n, 'scrolled away at ' + y);
  }
});
add('long-doc/reload-scrolled', 'reloading half way down (the browser restores the scroll) keeps the pin on its spot', async t => {
  await t.go(F + 'long-doc/'); const n = await t.place('middle');
  await t.reload(); await t.on(n);
});
add('long-doc/jump-far', 'opening a far-down note from the list at the top of the page scrolls to it and opens it', async t => {
  await t.go(F + 'long-doc/'); const n = await t.place('bottom'); await t.scrollWin(0);
  await t.openFromList(n); await t.opened(n); t.check(await t.visible('bottom'), 'the paragraph was not brought into view'); await t.on(n);
});
add('long-doc/text-selection', 'a note on selected words keeps the words, and its pin, across a reload', async t => {
  await t.go(F + 'long-doc/'); const n = await t.place('select', { select: [0.05, 0.4], fy: 0.25 });
  t.check(n.anchor && n.anchor.sel && n.anchor.sel.text, 'the note did not keep the selected words');
  await t.reload(); await t.on(n); const r = await t.row(n); t.check(r && r.quote.trim(), 'the row does not quote the words');
});

add('app-shell/inner-scroll-track', 'only <main> scrolls (body is overflow:hidden): pins follow the pane', async t => {
  await t.go(F + 'app-shell/'); const a = await t.place('metric'); const b = await t.place('deep');
  for (const y of [0, 300, 1200, 'max']) {
    await t.scrollEl('scroller', y);
    for (const n of [a, b]) if (await t.visible(n.g)) { const box = await t.box(n.g); if (box.y > 70) await t.on(n, 'pane at ' + y); } else await t.off(n, 'pane at ' + y);
  }
});
add('app-shell/clipped-by-pane', 'a pin whose element has scrolled up out of the pane does not float over the header', async t => {
  await t.go(F + 'app-shell/'); const n = await t.place('metric', { fy: 0.3 });
  await t.scrollEl('scroller', 70); await t.off(n, 'element scrolled under the pane\'s top edge');
});
add('app-shell/jump-deep', 'opening a note far down the pane scrolls the pane to it', async t => {
  await t.go(F + 'app-shell/'); const n = await t.place('deep'); await t.scrollEl('scroller', 0);
  await t.openFromList(n); await t.opened(n); t.check(await t.visible('deep'), 'the pane was not scrolled to the card'); await t.on(n);
});

add('nested/carousel', 'horizontal carousel: a pin on slide 7 hides when the carousel scrolls it out, and returns', async t => {
  await t.go(F + 'nested/'); await t.scrollEl('carousel', null, 1800); const n = await t.place('slide7');
  await t.scrollEl('carousel', null, 0); await t.off(n, 'slide 7 scrolled out of the carousel');
  await t.scrollEl('carousel', null, 1800); await t.on(n, 'slide 7 back');
});
add('nested/sticky-table', 'wide table: a cell pin hides under the sticky header and sticky first column', async t => {
  await t.go(F + 'nested/'); await t.into('table-wrap'); const n = await t.place('cell');
  const b = await t.box('cell'), w = await t.box('table-wrap');
  await t.page.evaluate(([dy]) => { document.querySelector('[data-g="table-wrap"]').scrollTop += dy; }, [b.y - w.y - 10]); await t.wait(300);
  await t.off(n, 'cell under the sticky header');
});
add('nested/jump-cell', 'opening a cell note from the list scrolls the table both ways to it', async t => {
  await t.go(F + 'nested/'); await t.into('table-wrap'); const n = await t.place('cell');
  await t.scrollEl('table-wrap', 0, 0); await t.scrollWin(0);
  await t.openFromList(n); await t.opened(n); await t.on(n);
});

add('sticky-fixed/under-sticky-header', 'a pin on text that scrolled under a sticky header is hidden, not drawn over the header', async t => {
  await t.go(F + 'sticky-fixed/'); const n = await t.place('under-header', { fy: 0.3 });
  const b = await t.box('under-header'); await t.page.evaluate(d => scrollBy(0, d), b.y - 20); await t.wait(400);
  await t.off(n, 'under the sticky header');
}, { viewport: { width: 1280, height: 800 } });
add('sticky-fixed/fixed-rail', 'a pin on a fixed rail stays put while the page scrolls', async t => {
  await t.go(F + 'sticky-fixed/'); const n = await t.place('rail');
  for (const y of [400, 1600, 'max']) { await t.scrollWin(y); await t.on(n, 'at scroll ' + y); }
}, { viewport: { width: 1280, height: 800 } });
add('sticky-fixed/scroll-stage', 'scroll-driven stage: a note on scene 3 hides at the top, and opening it scrolls back to scene 3', async t => {
  await t.go(F + 'sticky-fixed/'); await t.scrollWin('max'); const n = await t.place('scene3');
  await t.scrollWin(0); await t.off(n, 'scene 1 showing');
  await t.openFromList(n); await t.opened(n); t.check(await t.visible('scene3'), 'scene 3 was not brought back'); await t.on(n);
}, { viewport: { width: 1280, height: 800 } });

/* where a pin sits (pinwall.js, "layers"): the host of the root the pin is drawn in */
const pinHome = (t, n) => t.page.evaluate(n => {
  const find = (r, o = []) => { for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { if (/^pin-note-board(-layer)?$/.test(e.localName)) o.push(...e.shadowRoot.querySelectorAll('.pin:not(.draft)')); else find(e.shadowRoot, o); } return o; };
  const p = find(document).find(e => new RegExp('^Note ' + n + ' by').test(e.getAttribute('aria-label') || '')); if (!p) return null;
  /* the page layer is the tool's own element: a pin held to the page has .inpage, any other is fixed to the window */
  const h = p.getRootNode().host; return { tag: h.localName, home: p.classList.contains('inpage') ? 'page' : 'window' };
}, n.n);
const sideways = t => t.page.evaluate(() => [document.documentElement.scrollWidth, ...[...document.querySelectorAll('.box')].map(b => b.scrollWidth)]);
add('layers/positioned-box', 'a pin in a positioned scroll box stays on the window (nothing of ours goes inside the page\'s elements), moves with its row and hides when the row leaves the box', async t => {
  await t.go(F + 'layers/'); const n = await t.place('prow'); await t.wait(300);
  const h = await pinHome(t, n); t.check(h && h.home === 'window', 'expected the pin on the window, it is in ' + JSON.stringify(h));
  await t.scrollEl('pbox', 60); await t.on(n, 'box scrolled a little', { onTop: true });
  await t.scrollEl('pbox', 'max'); await t.off(n, 'row scrolled out of the box');
  await t.scrollEl('pbox', 0); await t.on(n, 'box scrolled back');
});
add('layers/raised-row', 'a pin in a positioned box is drawn over a row raised with z-index', async t => {
  await t.go(F + 'layers/'); const n = await t.place('prow-raised'); await t.wait(300); await t.on(n, 'on the raised row', { onTop: true });
  await t.scrollEl('pbox', 30); await t.on(n, 'box scrolled', { onTop: true });
});
add('layers/plain-box', 'a pin in a scroll box that is not positioned stays on the window and still follows its row', async t => {
  await t.go(F + 'layers/'); const n = await t.place('urow'); await t.wait(300);
  const h = await pinHome(t, n); t.check(h && h.home === 'window', 'expected the pin on the window, it is in ' + JSON.stringify(h));
  await t.scrollEl('ubox', 40); await t.on(n, 'box scrolled');
});
add('layers/sticky-target', 'a pin on a sticky header stays on it while the page scrolls', async t => {
  await t.go(F + 'layers/'); const n = await t.place('sticky-target');
  for (const y of [300, 900]) { await t.scrollWin(y); await t.on(n, 'at scroll ' + y); }
  const h = await pinHome(t, n); t.check(h && h.home === 'window', 'expected the pin on the window, it is in ' + JSON.stringify(h));
});
add('layers/rebuilt-box', 'a box rebuilt every 1.5s (as a framework re-render does): the pin finds its row again', async t => {
  await t.go(F + 'layers/'); const n = await t.place('rrow'); await t.wait(3600);
  await t.on(n, 'after two rebuilds');
});
add('layers/click-stays-ours', 'a click on a pin in a scroll box opens its note and never reaches the box\'s own click handler', async t => {
  await t.go(F + 'layers/'); const n = await t.place('prow'); await t.wait(300);
  await t.page.evaluate(() => { window.__boxClicks = 0; }); await t.page.keyboard.press('Escape'); await t.wait(200);
  const p = await t.pin(n); await t.page.mouse.click(p.cx, p.cy); await t.wait(500);
  await t.opened(n); t.check(await t.page.evaluate(() => window.__boxClicks) === 0, 'the box heard the click on the pin');
});
add('layers/rounded-card', 'a positioned card with overflow hidden (rounded corners) clips but does not scroll: its pin is on the page layer and the card is untouched', async t => {
  await t.go(F + 'layers/'); const tall = async () => t.page.evaluate(() => [document.querySelector('[data-g="rcard"]').offsetHeight, document.querySelector('[data-g="rcard"]').childElementCount]);
  const before = await tall(); const n = await t.place('rcard-text', { fx: 0.98, fy: 0.2 }); await t.wait(300);
  const h = await pinHome(t, n); t.check(h && h.home === 'page', 'expected the page layer, the pin is in ' + JSON.stringify(h));
  t.check(JSON.stringify(await tall()) === JSON.stringify(before), 'the card changed: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(await tall()));
  await t.on(n, 'on the card', { onTop: true });
});
add('layers/hidden-x-page', 'on a page with html, body { overflow-x: hidden } pins are on the page layer and scroll with it', async t => {
  await t.go(F + 'layers/hidden-x.html'); await t.into('para'); const n = await t.place('para'); await t.wait(300);
  const h = await pinHome(t, n); t.check(h && h.home === 'page', 'expected the page layer, the pin is in ' + JSON.stringify(h));
  await t.page.evaluate(() => scrollBy(0, 120)); await t.wait(300); await t.on(n, 'page scrolled', { onTop: true });
});
add('layers/box-grows', 'rows added above a pin in a scroll box: the pin is still drawn on its row', async t => {
  await t.go(F + 'layers/'); await t.scrollEl('pbox', 'max'); const n = await t.place('prow-edge'); await t.wait(300);
  await t.page.evaluate(() => { const box = document.querySelector('[data-g="pbox"]'); for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'row'; d.textContent = 'Added row ' + (i + 1); box.prepend(d); } });
  await t.wait(400); await t.scrollEl('pbox', 'max'); await t.on(n, 'after ten rows were added above', { onTop: true });
});
add('layers/page-drag-ends', 'a drag the page started and let go over a pin in a scroll box still ends for the page', async t => {
  await t.go(F + 'layers/'); const n = await t.place('prow'); await t.page.keyboard.press('Escape'); await t.wait(300);
  const p = await t.pin(n); const row = await t.page.evaluate(() => { const r = document.querySelector('[data-g="prow-raised"]').getBoundingClientRect(); return [r.left + 20, r.top + r.height / 2]; });
  await t.page.evaluate(() => { window.__ups = 0; });
  await t.page.mouse.move(row[0], row[1]); await t.page.mouse.down(); await t.page.mouse.move(p.cx, p.cy, { steps: 6 }); await t.page.mouse.up(); await t.wait(200);
  t.check(await t.page.evaluate(() => window.__ups) === 1, 'the page never heard the release over the pin');
});
add('layers/carousel-comes-back', 'a carousel with overflow hidden that went back to its first slide is still a scroll box: its pin stays on the window and rides along', async t => {
  await t.go(F + 'layers/'); await t.into('hcar'); await t.scrollEl('hcar', null, 840); await t.scrollEl('hcar', null, 0);
  const n = await t.place('hslide0', { fx: 0.85 }); await t.wait(300);
  await t.page.evaluate(() => { const d = document.createElement('p'); d.textContent = 'something new elsewhere'; document.querySelector('[data-g="elsewhere"]').appendChild(d); }); await t.wait(500);
  { const h = await pinHome(t, n); t.check(h && h.home === 'window', 'after a change elsewhere the carousel\'s pin went back to the page layer: ' + JSON.stringify(h)); }
  await t.scrollEl('hcar', null, 120); await t.wait(300); await t.on(n, 'slide 0 part way out', { onTop: true });
  await t.scrollEl('hcar', null, 0); await t.wait(300); await t.on(n, 'back on slide 0', { onTop: true });
});
add('layers/page-untouched', 'with pins in every kind of box, nothing of ours is inside the page\'s elements and the page\'s own child rules match as before', async t => {
  await t.go(F + 'layers/');
  const look = () => t.page.evaluate(() => ({
    ours: [...document.body.querySelectorAll('*')].filter(e => /^pin-note-board/.test(e.localName) && e.parentNode !== document.body).length,
    lasts: ['pbox', 'ubox', 'hcar', 'rcard'].map(g => { const b = document.querySelector('[data-g="' + g + '"]'); const l = b.lastElementChild; return [l && l.localName, b.querySelectorAll(':scope > :last-child').length, b.childElementCount]; }) }));
  const before = await look();
  for (const g of ['prow', 'urow', 'rcard-text']) await t.place(g);
  await t.into('hcar'); await t.place('hslide0'); await t.scrollEl('pbox', 40); await t.scrollEl('hcar', null, 100); await t.wait(400);
  const after = await look();
  t.check(after.ours === 0, after.ours + ' element(s) of ours inside the page\'s elements');
  t.check(JSON.stringify(after.lasts) === JSON.stringify(before.lasts), 'the boxes\' children changed: ' + JSON.stringify(before.lasts) + ' -> ' + JSON.stringify(after.lasts));
});
/* every pin drawn on the page sits on its own note's spot: its middle is the same small step from the spot for all of them
   (the pin's own shape), within 1px. Pins are known by number, and a note's number is its place by time */
const allOnSpot = (t, msg, key = 'gauntlet-layers-many.threads', least = 5) => t.page.evaluate(key => {
  const list = JSON.parse(localStorage.getItem(key) || '[]').sort((a, b) => a.created - b.created);
  const roots = [...document.querySelectorAll('pin-note-board')].map(e => e.shadowRoot);
  /* a zoomed element is drawn bigger than its own size: its spot scales with it */
  const k = (el, b) => el.offsetWidth > 0 ? b.width / el.offsetWidth : 1;
  const out = [];
  for (const r of roots) for (const p of r.querySelectorAll('.pin:not(.draft)')) {
    if (getComputedStyle(p).visibility !== 'visible') continue;
    const pr = p.getBoundingClientRect(); if (pr.bottom < 0 || pr.top > innerHeight || pr.right < 0 || pr.left > innerWidth) continue;
    const m = /^Note (\d+) by/.exec(p.getAttribute('aria-label') || ''); const th = m && list[+m[1] - 1]; if (!th) { out.push({ n: m && m[1], bad: 'no note' }); continue; }
    const b = document.querySelector(th.anchor.v).getBoundingClientRect();
    out.push({ n: +m[1], dx: pr.left + pr.width / 2 - (b.left + th.anchor.dx * k(document.querySelector(th.anchor.v), b)), dy: pr.top + pr.height / 2 - (b.top + th.anchor.dy * k(document.querySelector(th.anchor.v), b)) });
  }
  return out;
}, key).then(out => {
  const ok = out.filter(o => !o.bad); const med = k => ok.map(o => o[k]).sort((a, b) => a - b)[Math.floor(ok.length / 2)];
  const mx = med('dx'), my = med('dy');
  const off = out.filter(o => o.bad || Math.abs(o.dx - mx) > 1 || Math.abs(o.dy - my) > 1 || Math.abs(mx) > 32 || Math.abs(my) > 32);
  t.check(out.length >= least, msg + ': only ' + out.length + ' pins drawn');
  t.check(!off.length, msg + ': ' + off.length + ' of ' + out.length + ' pins are off their spots (usual step ' + mx.toFixed(1) + ',' + my.toFixed(1) + '): ' + JSON.stringify(off.slice(0, 5).map(o => o.bad ? o : { n: o.n, dx: +o.dx.toFixed(1), dy: +o.dy.toFixed(1) })));
  return out.length;
});
add('layers/every-pin-on-its-spot', '230 notes (page blocks, two scroll boxes, a sticky header): every pin drawn sits on its own spot, at rest and after scrolling', async t => {
  await t.go(F + 'layers/many.html', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest');
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 900); await t.wait(800); await allOnSpot(t, 'after a 900px wheel');
  await t.page.mouse.wheel(0, 2600); await t.wait(800); await allOnSpot(t, 'after another 2600px');
  await t.page.evaluate(() => scrollTo(0, 0)); await t.wait(500);
  await t.page.evaluate(() => { document.getElementById('pbox').scrollTop = 150; document.getElementById('ubox').scrollTop = 90; }); await t.wait(600);
  await allOnSpot(t, 'after both boxes scrolled');
  await t.resize(900, 700); await t.wait(600); await allOnSpot(t, 'after a resize');
});
/* the page's footprint is main's: one element of ours in the page, the last child of <body>, so every page element keeps
   its place among its siblings (:last-child, :nth-child, a + b match as before) */
const footprint = (t, msg) => t.page.evaluate(() => {
  const ours = [...document.querySelectorAll('*')].filter(e => /^pin-note-board/.test(e.localName));
  return { ours: ours.map(e => e.localName + ' in ' + e.parentNode.localName), last: document.body.lastElementChild.localName, isLast: ours.length === 1 && ours[0] === document.body.lastElementChild };
}).then(f => t.check(f.isLast && f.last === 'pin-note-board', msg + ': the page holds ' + JSON.stringify(f.ours) + ', last child of body is ' + f.last));
add('layers/footprint-is-main', 'with pins on the page, in boxes, on a sticky header and a note open, the page holds one element of ours, the last child of body', async t => {
  await t.go(F + 'layers/'); await footprint(t, 'at load');
  for (const g of ['prow', 'urow', 'rcard-text', 'sticky-target']) await t.place(g);
  await t.scrollWin(400); await footprint(t, 'with four pins, scrolled');
  const n = await t.place('wide'); await t.wait(300); await footprint(t, 'with a note open');
  await t.go(F + 'layers/many.html', { boot: 2500 }); await footprint(t, 'with 230 notes');
});
add('layers/body-moved', 'a page whose body is positioned and has margins: every pin on its spot, and the panel and launcher still keep to the window', async t => {
  await t.go(F + 'layers/many.html?body=moved', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest');
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1500); await t.wait(800); await allOnSpot(t, 'after a 1500px wheel');
  await t.panel(true); await t.wait(400);
  const r = await t.page.evaluate(() => { const a = document.querySelector('pin-note-board').shadowRoot.querySelector('aside'); const b = a.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.bottom), innerHeight]; });
  t.check(r[0] === 0 && r[1] === r[2], 'the panel left the window: top ' + r[0] + ', bottom ' + r[1] + ' of ' + r[2]);
});
/* the page's scroll size, against what it was before the tool loaded (window.__extent in odd.html) */
const sameExtent = (t, msg) => t.page.evaluate(() => { const d = document.documentElement; return { was: window.__extent, now: [d.scrollWidth, d.scrollHeight, document.body.scrollWidth, document.body.scrollHeight] }; })
  .then(r => t.check(JSON.stringify(r.was) === JSON.stringify(r.now), msg + ': the page\'s scroll size changed from ' + JSON.stringify(r.was) + ' to ' + JSON.stringify(r.now)));
const ODD = 'gauntlet-layers-odd.threads';
add('layers/edge-pins', 'pins at the far right and the very bottom, and notes whose element is gone, never make the page scroll further', async t => {
  await t.go(F + 'layers/odd.html?mode=edge', { boot: 2500 }); await t.wait(800);
  await sameExtent(t, 'at rest'); await allOnSpot(t, 'at rest', ODD);
  /* drawn and hit where it stands: on the page, not cut off by the page's edge */
  const drawn = n => t.page.evaluate(n => [...document.querySelector('pin-note-board').shadowRoot.querySelectorAll('.pin')].some(p => new RegExp('^Note ' + n + ' by').test(p.getAttribute('aria-label')) && getComputedStyle(p).visibility === 'visible' && (r => document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === document.querySelector('pin-note-board'))(p.getBoundingClientRect())), n);
  await t.page.evaluate(() => scrollTo(document.documentElement.scrollWidth, document.documentElement.scrollHeight)); await t.wait(800);
  await sameExtent(t, 'scrolled to the far corner'); await allOnSpot(t, 'scrolled to the far corner', ODD, 1);
  t.check(await drawn(122), 'the pin at the far right, near the bottom, is not drawn whole');
  await t.page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await t.wait(800);
  await sameExtent(t, 'scrolled to the bottom'); await allOnSpot(t, 'scrolled to the bottom', ODD);
  t.check(await drawn(123) && await drawn(124), 'the pins on the last thing on the page are not drawn whole');
});
add('layers/body-scrolls-window', 'html, body { height: 100% } with body { overflow: auto }: the window scrolls, and pins stay on their spots', async t => {
  await t.go(F + 'layers/odd.html?mode=bodyscroll', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest', ODD);
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1200); await t.wait(800);
  const y = await t.page.evaluate(() => [scrollY, document.body.scrollTop]); t.check(y[0] + y[1] > 500, 'the page did not scroll: ' + y);
  await allOnSpot(t, 'after a wheel', ODD); await sameExtent(t, 'after a wheel');
  /* the window scrolls, so these pins are held to the page (the browser scrolls them), not chased frame by frame */
  const held = await t.page.evaluate(() => [...document.querySelector('pin-note-board').shadowRoot.querySelectorAll('.pin')].filter(p => getComputedStyle(p).visibility === 'visible').every(p => p.classList.contains('inpage')));
  t.check(held, 'pins on a page whose window scrolls are on the window, not held to the page');
});
add('layers/body-is-a-box', 'html { overflow: hidden } with body { overflow: auto }: the body scrolls on its own, and pins stay on their spots', async t => {
  await t.go(F + 'layers/odd.html?mode=bodybox', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest', ODD);
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1200); await t.wait(800);
  const y = await t.page.evaluate(() => [scrollY, document.body.scrollTop]); t.check(y[0] === 0 && y[1] > 500, 'expected the body to scroll, not the window: ' + y);
  await allOnSpot(t, 'after the body scrolled', ODD); await sameExtent(t, 'after the body scrolled');
});
add('layers/zoomed-body', 'body { zoom: 1.5 }: every pin on its spot, at rest and scrolled, and no added scroll', async t => {
  await t.go(F + 'layers/odd.html?mode=zoom', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest', ODD); await sameExtent(t, 'at rest');
  await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1500); await t.wait(800);
  await allOnSpot(t, 'scrolled', ODD); await sameExtent(t, 'scrolled');
});
for (const [mode, css] of [['htmlzoom', 'html { zoom: 1.25 }'], ['wrapzoom', 'a wrapper with { zoom: 1.5 }']])
  add('layers/zoomed-' + mode.replace('zoom', ''), css + ': every pin on its spot, at rest and scrolled, and no added scroll', async t => {
    await t.go(F + 'layers/odd.html?mode=' + mode, { boot: 2500 }); await t.wait(800);
    await allOnSpot(t, 'at rest', ODD); await sameExtent(t, 'at rest');
    await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1500); await t.wait(800);
    await allOnSpot(t, 'scrolled', ODD); await sameExtent(t, 'scrolled');
  });
/* transform, filter, contain and their kin on <html> or <body> make it hold fixed children to its own box, so whatever the
   tool fixes to the window would scroll away with the page */
const onScreen = (t, msg, open = false) => t.page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot; const R = s => { const e = r.querySelector(s); return e && e.getBoundingClientRect(); };
  const d = R('.dock'), a = R('aside'); return { dock: d && [Math.round(d.top), Math.round(d.bottom)], aside: a && [Math.round(a.top), Math.round(a.bottom)], vh: innerHeight }; })
  .then(r => { t.check(r.dock && r.dock[0] >= 0 && r.dock[1] <= r.vh, msg + ': the launcher is off the screen ' + JSON.stringify(r)); if (open) t.check(r.aside && r.aside[0] >= -1 && r.aside[0] < r.vh, msg + ': the panel is off the screen ' + JSON.stringify(r)); });
for (const [name, on, prop] of [['html-transform', 'html', 'transform:translateZ(0)'], ['html-contain', 'html', 'contain:paint'], ['html-will-change', 'html', 'will-change:transform'],
  ['body-transform', 'body', 'transform:translateZ(0)'], ['body-filter', 'body', 'filter:blur(0)'], ['body-backdrop', 'body', 'backdrop-filter:blur(1px)'], ['body-contain', 'body', 'contain:paint'], ['body-will-change', 'body', 'will-change:transform']])
  add('layers/trap-' + name, on + ' { ' + prop + ' }: the launcher, the panel and every pin stay where they belong when the page scrolls, and the page gains no scroll', async t => {
    await t.go(F + 'layers/odd.html?mode=trap&trap=' + on + '&prop=' + encodeURIComponent(prop), { boot: 2500 }); await t.wait(800);
    await onScreen(t, 'at rest'); await allOnSpot(t, 'at rest', ODD);
    /* a page's own ::backdrop rule (written for its dialogs) must not dim the page or take its clicks through ours */
    await t.page.addStyleTag({ content: '::backdrop{background:rgba(255,0,0,.4)}' }); await t.wait(100);
    { const png = await t.page.screenshot({ clip: { x: 1000, y: 300, width: 1, height: 1 } });
      const c = await t.page.evaluate(async b64 => { const i = new Image(); i.src = 'data:image/png;base64,' + b64; await i.decode(); const x = document.createElement('canvas').getContext('2d'); x.drawImage(i, 0, 0); return [...x.getImageData(0, 0, 1, 1).data]; }, png.toString('base64'));
      t.check(!(c[0] > 200 && c[1] < 190 && c[2] < 190), 'the page is tinted by its own ::backdrop rule, drawn under the tool: rgb ' + c.slice(0, 3)); }
    await t.page.mouse.move(640, 400); await t.page.mouse.wheel(0, 1500); await t.wait(800);
    await onScreen(t, 'scrolled'); await allOnSpot(t, 'scrolled', ODD); await sameExtent(t, 'scrolled');
    await t.page.locator('pin-note-board .dock button').first().click(); await t.wait(500);
    await onScreen(t, 'scrolled, panel open', true);
    if (name !== 'body-transform' && name !== 'html-contain') return;
    /* a note written on such a page: the box it is written in sits on the window too, and the new pin on its element */
    await t.panel(false); const n = await t.place('blk-14'); await t.on(n, 'just placed');
    /* then scrolled, with its element kept on the screen (centred first, so the wheel cannot carry it out of view) */
    await t.page.evaluate(() => document.querySelector('[data-g="blk-14"]').scrollIntoView({ block: 'center' })); await t.wait(300);
    await t.page.mouse.wheel(0, 150); await t.wait(600); await t.on(n, 'scrolled after');
  });
add('layers/print', 'printing the page prints the page: no pin, no panel, no launcher, and the room the open panel takes is given back', async t => {
  await t.go(F + 'layers/many.html', { boot: 2500 }); await t.wait(600);
  const own = await t.page.evaluate(() => getComputedStyle(document.documentElement).paddingRight);
  await t.page.locator('pin-note-board .dock button').first().click(); await t.wait(600);
  const open = await t.page.evaluate(() => getComputedStyle(document.documentElement).paddingRight);
  t.check(open !== own, 'the open panel takes no room on screen (' + open + '), so this case checks nothing');
  const shown = () => t.page.evaluate(() => [...document.querySelectorAll('pin-note-board, pin-note-board-editor')].filter(h => getComputedStyle(h).display !== 'none').length);
  await t.page.emulateMedia({ media: 'print' }); await t.wait(200);
  t.check(await shown() === 0, 'with print media the tool is still drawn');
  await t.page.emulateMedia({ media: 'screen' }); await t.wait(200);
  t.check(await shown() > 0, 'back on screen the tool is gone');
  if (t.page.context().browser().browserType().name() === 'chromium') {
    /* a real print: what the page looks like while it prints, read in the page's own beforeprint, which runs after ours */
    await t.page.evaluate(() => addEventListener('beforeprint', () => { window.__printPad = getComputedStyle(document.documentElement).paddingRight; }));
    await t.page.pdf({ format: 'A4' });
    const pad = await t.page.evaluate(() => window.__printPad);
    t.check(pad === own, 'while printing the page still makes room for the panel: padding ' + pad + ', the page\'s own ' + own);
    t.check(await t.page.evaluate(() => getComputedStyle(document.documentElement).paddingRight) === open, 'after printing the panel does not take its room back');
  }
});
add('layers/one-yellow', 'one yellow: the mark, the pins and the add button at rest, hovered and pressed share one fill in light and dark, and hover and pressed still show', async t => {
  for (const scheme of ['light', 'dark']) {
    await t.page.emulateMedia({ colorScheme: scheme });
    await t.go(F + 'layers/many.html', { boot: 2500 }); await t.wait(500);
    await t.panel(true);
    const look = () => t.page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot, cs = s => { const e = r.querySelector(s); return e && getComputedStyle(e); };
      const add = cs('.tools .add'), pin = [...r.querySelectorAll('.pin')].find(p => getComputedStyle(p).visibility === 'visible');
      return { brand: cs('.brand').backgroundColor, add: add.backgroundColor, addRing: add.boxShadow, pin: pin && getComputedStyle(pin).backgroundColor }; });
    const rest = await look();
    const ab = await t.page.locator('pin-note-board .tools .add').boundingBox();
    await t.page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2); await t.wait(300);
    const hover = await look();
    await t.page.mouse.click(ab.x + ab.width / 2, ab.y + ab.height / 2); await t.wait(300);
    const pressed = await t.page.evaluate(() => document.querySelector('pin-note-board').shadowRoot.querySelector('.tools .add').getAttribute('aria-pressed'));
    const on = await look();
    await t.page.mouse.move(5, 5); await t.wait(300);
    const onRest = await look();
    const fills = { brand: rest.brand, pin: rest.pin, addRest: rest.add, addHover: hover.add, addPressed: on.add, addPressedRest: onRest.add };
    t.check(new Set(Object.values(fills)).size === 1, scheme + ': more than one yellow ' + JSON.stringify(fills));
    t.check(pressed === 'true', scheme + ': the add button did not press');
    t.check(hover.addRing !== rest.addRing, scheme + ': hovering the add button shows nothing');
    t.check(onRest.addRing !== rest.addRing, scheme + ': the pressed add button looks the same as at rest');
    await t.page.keyboard.press('Escape'); await t.wait(200);
  }
  await t.page.emulateMedia({ colorScheme: 'light' });
});
add('layers/rtl-page', 'dir=rtl, a page that scrolls sideways to the left: every pin on its spot, scrolled both ways, and no added scroll', async t => {
  await t.go(F + 'layers/odd.html?mode=rtl', { boot: 2500 }); await t.wait(800);
  await allOnSpot(t, 'at rest', ODD); await sameExtent(t, 'at rest');
  await t.page.evaluate(() => scrollTo(-200, 900)); await t.wait(800);
  await allOnSpot(t, 'scrolled a little left and down', ODD); await sameExtent(t, 'scrolled a little left and down');
  /* all the way left: the note on the element out there, past the page's origin, is drawn on it */
  await t.page.evaluate(() => scrollTo(-99999, 0)); await t.wait(800);
  const x = await t.page.evaluate(() => scrollX); t.check(x < -800, 'the page did not scroll left: ' + x);
  const far = await t.page.evaluate(() => [...document.querySelector('pin-note-board').shadowRoot.querySelectorAll('.pin')].some(p => /^Note 121 by/.test(p.getAttribute('aria-label')) && getComputedStyle(p).visibility === 'visible' && document.elementFromPoint(p.getBoundingClientRect().left + 20, p.getBoundingClientRect().top + 20) === document.querySelector('pin-note-board')));
  t.check(far, 'the pin far to the left is not drawn (or is cut off)');
  await allOnSpot(t, 'scrolled all the way left', ODD, 1); await sameExtent(t, 'scrolled all the way left');
});
add('layers/css-hover-menu', 'a pin on an item in a menu that only CSS :hover opens shows when the menu opens and hides when it shuts', async t => {
  /* held open by a class while the note is placed (placing takes the pointer, and with it :hover), then left to CSS alone */
  await t.go(F + 'layers/'); const m = await t.box('hovmenu');
  await t.page.evaluate(() => document.querySelector('[data-g="hovmenu"]').classList.add('open')); await t.wait(200);
  const n = await t.place('drop-item'); await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(200);
  await t.page.evaluate(() => document.querySelector('[data-g="hovmenu"]').classList.remove('open'));
  await t.page.mouse.move(5, 5); await t.wait(500);
  { const p = await t.pin(n); t.check(!p.visible, 'the menu shut, and its item\'s pin is still drawn'); }
  await t.page.mouse.move(m.x + 20, m.y + 10); await t.wait(250);
  { const p = await t.pin(n); t.check(p.visible, 'the menu opened on hover, and its item\'s pin did not show within 250ms'); }
});
/* the page's scroll size with the tool, against the same page with the tool's element taken out of the layout */
const ownExtent = (t, msg) => t.page.evaluate(() => { const d = document.documentElement, h = document.querySelector('pin-note-board'); const w = [d.scrollWidth, d.scrollHeight];
  h.style.setProperty('display', 'none', 'important'); const wo = [d.scrollWidth, d.scrollHeight]; h.style.removeProperty('display'); return { w, wo }; })
  .then(r => t.check(JSON.stringify(r.w) === JSON.stringify(r.wo), msg + ': with the tool the page scrolls to ' + JSON.stringify(r.w) + ', without it ' + JSON.stringify(r.wo)));
add('layers/page-shrinks', 'a page that gets shorter with no resize (a section folded by a class) does not keep the old height', async t => {
  /* html, body { height: 100% }: the body keeps its size when the page folds, so nothing that watches sizes sees it */
  await t.go(F + 'layers/'); await t.page.evaluate(() => { for (const e of [document.documentElement, document.body]) e.style.height = '100%'; });
  await t.into('tall-end'); await t.place('tall-end'); await t.wait(400); await ownExtent(t, 'at rest');
  await t.page.evaluate(() => document.body.classList.add('folded')); await t.wait(800); await ownExtent(t, 'after the fold');
  await t.page.evaluate(() => document.body.classList.remove('folded')); await t.wait(800); await ownExtent(t, 'after it opened again');
});
add('layers/no-sideways-scroll', 'a pin near the right edge of the page or of a box never makes either scroll sideways', async t => {
  await t.go(F + 'layers/'); const before = await sideways(t);
  await t.place('wide', { fx: 0.995 }); await t.into('prow-edge'); await t.place('prow-edge', { fx: 0.995 }); await t.wait(500);
  const after = await sideways(t); t.check(JSON.stringify(before) === JSON.stringify(after), 'scroll widths changed: ' + JSON.stringify(before) + ' -> ' + JSON.stringify(after));
});

/* ---------- panelling ---------- */
add('tabs/reveal-tab', 'tabs that answer crittable:reveal: opening a note on a hidden tab switches to it', async t => {
  await t.go(F + 'tabs/'); await t.page.click('#tabs-polite [data-for="t-billing"]'); const n = await t.place('polite-tab');
  await t.page.click('#tabs-polite [data-for="t-general"]'); await t.wait(400); await t.off(n, 'tab hidden');
  await t.openFromList(n); await t.opened(n); await t.on(n);
});
add('tabs/plain-tab', 'tabs that know nothing of the tool: the pin hides with its tab, and the note still opens from the list', async t => {
  await t.go(F + 'tabs/'); await t.page.click('#tabs-plain [data-for="p-security"]'); const n = await t.place('plain-tab');
  await t.page.click('#tabs-plain [data-for="p-profile"]'); await t.wait(400); await t.off(n);
  await t.openFromList(n); await t.opened(n);
});
add('tabs/details', 'a note inside a closed <details> opens it when the note is opened from the list', async t => {
  await t.go(F + 'tabs/'); await t.page.click('details.faq summary >> nth=0'); await t.wait(200); const n = await t.place('details');
  await t.page.click('details.faq summary >> nth=0'); await t.wait(300); await t.off(n, 'details closed');
  await t.openFromList(n); await t.opened(n); await t.on(n, 'details should be open again');
});
add('tabs/until-found', 'hidden="until-found": opening the note reveals the text', async t => {
  await t.go(F + 'tabs/'); await t.page.click('.expander'); await t.wait(200); const n = await t.place('until-found');
  await t.page.evaluate(() => document.getElementById('more').setAttribute('hidden', 'until-found')); await t.wait(300); await t.off(n);
  await t.openFromList(n); await t.opened(n); await t.on(n);
});

add('split/resize', 'dragging a split pane reflows the editor and preview: pins follow', async t => {
  await t.go(F + 'split/'); const a = await t.place('preview'); const b = await t.place('editor-hint');
  await t.page.evaluate(() => window.__setPreview(200)); await t.wait(400); await t.on(a, 'narrow preview'); await t.on(b, 'wide editor');
  await t.page.evaluate(() => window.__setPreview(560)); await t.wait(400); await t.on(a, 'wide preview'); await t.on(b, 'narrow editor');
});
add('split/collapse', 'collapsing the sidebar hides its pins; expanding brings them back', async t => {
  await t.go(F + 'split/'); const n = await t.place('file');
  await t.click('toggle-tree'); await t.wait(300); await t.off(n, 'collapsed');
  await t.click('toggle-tree'); await t.wait(300); await t.on(n, 'expanded');
});
add('split/drawer', 'a pin in a slide-in drawer hides when the drawer slides out, and returns', async t => {
  await t.go(F + 'split/'); await t.click('open-drawer'); const n = await t.place('drawer');
  await t.click('close-drawer'); await t.wait(300); await t.off(n, 'drawer closed');
  await t.click('open-drawer'); await t.wait(300); await t.on(n, 'drawer open');
});

add('top-layer/behind-overlay', 'a pin on the page is not drawn over a modal that covers it (div modal, then <dialog>)', async t => {
  await t.go(F + 'top-layer/'); const n = await t.place('behind');
  await t.click('open-fake'); await t.off(n, 'div modal open');
  await t.page.keyboard.press('Escape'); await t.page.evaluate(() => document.getElementById('fake').classList.remove('open'));
  await t.page.evaluate(() => document.getElementById('terms').showModal()); await t.wait(400);
  const p = await t.pin(n); t.check(!(p && p.visible && p.top), 'pin is drawn over the <dialog>');
});
add('top-layer/dialog-scroll', 'a note inside a showModal() dialog: the pin is visible above the dialog and follows its scroll', async t => {
  await t.go(F + 'top-layer/'); await t.click('open-dialog'); await t.into('dialog-deep');
  const n = await t.place('dialog-deep');
  await t.on(n, 'just placed', { onTop: true });
  await t.page.evaluate(() => { document.querySelector('.dlg-body').scrollTop -= 60; }); await t.wait(300); await t.on(n, 'dialog scrolled', { onTop: true });
});
add('top-layer/escape-one-level', 'Escape on a note open inside a modal dialog shuts the note, and only the note: the dialog stays open', async t => {
  await t.go(F + 'top-layer/'); await t.click('open-dialog'); await t.into('dialog-deep');
  await t.page.keyboard.press('c'); await t.wait(700);
  const b = await t.box('dialog-deep'); await t.page.mouse.click(b.x + b.width * 0.3, b.y + b.height / 2); await t.wait(500);
  await t.page.keyboard.type('one level'); await t.page.keyboard.press('Enter'); await t.wait(800);
  await t.page.mouse.move(2, 2); await t.wait(400);
  const state = () => t.page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot;
    return { dialog: !!document.querySelector('dialog:modal'), card: !!r.querySelector('.card'), aim: document.documentElement.classList.contains('pw-aim'), list: r.querySelector('.dock button').getAttribute('aria-expanded') === 'true' }; });
  /* each Escape backs out of one level of the tool (a preview, the note, adding mode, the list) while the dialog stays open */
  let s = await state(); t.check(s.dialog, 'the dialog shut while the note was written'); t.check(s.card || s.aim || s.list, 'nothing of the tool is open to back out of: ' + JSON.stringify(s));
  for (let i = 0; i < 5 && (s.card || s.aim || s.list); i++) {
    await t.page.keyboard.press('Escape'); await t.wait(400);
    const was = s; s = await state();
    t.check(s.dialog, 'Escape backed out of the tool (' + JSON.stringify(was) + ') and also shut the page\'s dialog');
  }
  t.check(!s.card && !s.aim && !s.list, 'Escape never backed out of the tool: ' + JSON.stringify(s));
  /* with nothing of ours open the key is the page's */
  await t.page.keyboard.press('Escape'); await t.wait(400);
  t.check(!(await state()).dialog, 'with nothing of the tool open, Escape no longer shuts the page\'s dialog');
});
add('csp/strict', 'a page whose policy allows styles only from its own files (no hash for ours): the tool draws itself styled, with no violation of its own', async t => {
  await t.go(F + 'csp/', { boot: 2500 }); await t.wait(600);
  const styled = () => t.page.evaluate(() => { const r = document.querySelector('pin-note-board').shadowRoot, d = r.querySelector('.dock'), b = d && d.querySelector('button');
    const db = b && b.getBoundingClientRect(); return { dockPos: d && getComputedStyle(d).position, btn: db && [Math.round(db.width), Math.round(db.height)], pins: [...r.querySelectorAll('.pin')].filter(p => getComputedStyle(p).visibility === 'visible').length }; });
  const s0 = await styled();
  t.check(s0.dockPos === 'fixed' && s0.btn && s0.btn[0] >= 24 && s0.btn[0] <= 80 && s0.btn[1] >= 24 && s0.btn[1] <= 80, 'the launcher is not styled: ' + JSON.stringify(s0));
  t.check(s0.pins === 6, 'the page\'s 6 pins are not all drawn: ' + s0.pins);
  await allOnSpot(t, 'at rest', 'gauntlet-csp.threads', 6);
  /* placing mode: the cursor comes from the tool's one stylesheet on the page */
  await t.page.keyboard.press('c'); await t.wait(500);
  const cur = await t.page.evaluate(() => getComputedStyle(document.getElementById('p-3')).cursor);
  t.check(/url\(/.test(cur), 'while placing, the page has no pin cursor: ' + cur);
  await t.page.keyboard.press('Escape'); await t.page.keyboard.press('Escape'); await t.wait(400);
  const n = await t.place('p-4'); await t.on(n, 'just placed');
  const mine = await t.page.evaluate(() => window.__violations.filter(v => !/kit\.js/.test(v.source)));
  t.check(!mine.length, 'the tool broke the page\'s policy: ' + JSON.stringify(mine).slice(0, 300));
});
add('top-layer/popover', 'a note inside a popover is visible above it', async t => {
  await t.go(F + 'top-layer/'); await t.click('open-popover'); const n = await t.place('popover'); await t.on(n, '', { onTop: true });
});

const pinClick = async (t, n) => { const p = await t.pin(n); t.check(p && p.visible, 'pin ' + n.n + ' is not shown'); await t.page.mouse.click(p.cx, p.cy); await t.wait(700); };
const cardOpen = t => t.page.evaluate(() => !!document.querySelector('pin-note-board').shadowRoot.querySelector('.card.thread'));
add('top-layer/popover-stays', 'opening and closing a note inside a popover leaves the popover open (no light dismiss)', async t => {
  await t.go(F + 'top-layer/'); await t.click('open-popover'); const n = await t.place('popover');
  await pinClick(t, n); t.check(await cardOpen(t), 'clicking the pin did not open its note');
  t.check(await t.page.evaluate(() => document.getElementById('pop').matches(':popover-open')), 'opening the note closed the popover');
  await t.page.keyboard.press('Escape'); await t.wait(500);
  t.check(!(await cardOpen(t)), 'Escape did not close the note');
});
add('top-layer/dialog-escape', 'inside a modal dialog Escape closes the note, not the dialog; when the dialog closes the tool comes back to the page', async t => {
  await t.go(F + 'top-layer/'); const outside = await t.place('behind');
  await t.click('open-dialog'); await t.into('dialog-deep'); const n = await t.place('dialog-deep');
  await pinClick(t, n); t.check(await cardOpen(t), 'clicking the pin did not open its note');
  await t.page.keyboard.press('Escape'); await t.wait(500);
  t.check(!(await cardOpen(t)), 'Escape did not close the note');
  t.check(await t.page.evaluate(() => document.getElementById('terms').open), 'Escape closed the dialog as well as the note');
  await t.page.evaluate(() => document.getElementById('terms').close()); await t.wait(600);
  t.check(await t.page.evaluate(() => document.querySelector('pin-note-board').parentNode === document.body), 'the tool stayed inside the closed dialog');
  await t.on(outside, 'dialog closed');
});
add('transform/zoom-pan', 'a zoomable, pannable canvas (transform: scale): the pin stays on the same spot of the sticky note', async t => {
  await t.go(F + 'transform/'); const n = await t.place('board-note', { fx: 0.8, fy: 0.8 });
  await t.page.evaluate(() => window.__board.set(1.5, 0)); await t.wait(400); await t.on(n, 'zoomed to 150%', { byShare: true });
  await t.page.evaluate(() => window.__board.set(0.75, -60)); await t.wait(400); await t.on(n, 'zoomed out and panned', { byShare: true });
});
add('transform/fixed-in-transform', 'position:fixed inside a transformed box scrolls with the page; opening its note scrolls to it', async t => {
  await t.go(F + 'transform/'); const n = await t.place('fixed-in-transform');
  await t.scrollWin(250); await t.on(n, 'scrolled 250');
  await t.scrollWin('max'); await t.openFromList(n); await t.opened(n); t.check(await t.visible('fixed-in-transform'), 'the badge was not brought into view'); await t.on(n);
});
add('transform/css-zoom', 'an element under CSS zoom keeps its pin across a reload', async t => {
  await t.go(F + 'transform/'); const n = await t.place('zoomed'); await t.reload(); await t.on(n);
});

add('responsive/reflow', 'notes made at desktop width stay on their elements when the layout stacks at phone width', async t => {
  await t.go(F + 'responsive/'); const a = await t.place('tip'); const b = await t.place('method', { fx: 0.1 });
  await t.resize(700, 900); await t.on(a, 'stacked: tip'); await t.on(b, 'stacked: method', { byShare: false });
  await t.resize(1280, 800); await t.on(a, 'wide again');
}, { viewport: { width: 1280, height: 800 } });
add('responsive/hidden-at-breakpoint', 'an element hidden at a breakpoint hides its pin, and its row says so', async t => {
  await t.go(F + 'responsive/'); const n = await t.place('desktop-only');
  await t.resize(700, 900); await t.off(n);
  await t.resize(1280, 800); await t.wait(1500); await t.on(n, 'wide again, after 2s');
}, { viewport: { width: 1280, height: 800 } });

/* ---------- DOM churn ---------- */
add('rerender/survives-rerender', 'the view is rebuilt every 2s: pins stay on their elements', async t => {
  await t.go(F + 'rerender/'); const a = await t.place('cta-pro'); const b = await t.place('price-team');
  await t.wait(4500); await t.on(a, 'after re-renders'); await t.on(b, 'after re-renders');
});
add('rerender/new-deploy', 'after a deploy changes every CSS-in-JS hash and generated id, pins find their elements', async t => {
  await t.go(F + 'rerender/#build=1'); const a = await t.place('title-team'); const b = await t.place('price-hobby');
  await t.page.evaluate(() => { location.hash = 'build=2'; }); await t.wait(1500);
  await t.onOrOff(a, 'team title'); await t.onOrOff(b, 'hobby price'); await t.on(a, 'team title'); await t.on(b, 'hobby price');
});
add('rerender/generated-ids', 'generated ids (headlessui-menu-button-N, :rN:) shift by one when a component mounts above: the pin stays on its own button', async t => {
  await t.go(F + 'rerender/'); const n = await t.place('cta-pro');
  await t.page.evaluate(() => { location.hash = 'shift=1'; }); await t.wait(1500);
  await t.onOrOff(n, 'ids shifted'); await t.on(n, 'ids shifted');
});

add('reorder/insert-above', 'rows added above: a pin stays on its own row or says it is lost, never on a neighbour', async t => {
  await t.go(F + 'reorder/'); const n = await t.place('task:Book the dentist');
  await t.click('add-top'); await t.click('add-top'); await t.onOrOff(n, 'after two inserts'); await t.on(n, 'after two inserts');
});
add('reorder/sort', 'sorting the list: a pin follows its row', async t => {
  await t.go(F + 'reorder/'); const n = await t.place('task:Pay the electricity bill');
  await t.click('sort'); await t.onOrOff(n, 'after sort'); await t.on(n, 'after sort');
});
add('reorder/duplicate-buttons', 'identical "Delete" buttons: a pin on one row\'s button stays on that row\'s button', async t => {
  await t.go(F + 'reorder/'); const n = await t.place('del:Book the dentist');
  await t.click('add-top'); await t.onOrOff(n, 'after an insert'); await t.on(n, 'after an insert');
});
add('reorder/removed', 'when its row is removed, the pin is not shown on the row that took its place', async t => {
  await t.go(F + 'reorder/'); const n = await t.place('task:Water the plants');
  await t.click('remove-first'); await t.wait(500); await t.off(n, 'row removed'); await t.wait(2500);   // six looks, 400ms apart, before a note counts as lost
  const r = await t.row(n); t.check(r && /lost/.test(r.cls), 'its row should say it cannot be located');
});

add('virtual/scroll-away-back', 'virtualised list: a pin hides when its row is unmounted and returns on the re-created row', async t => {
  await t.go(F + 'virtual/'); const n = await t.place('p5');
  await t.page.evaluate(() => { const b = document.getElementById('polite'); b.scrollTop = 4000; b.dispatchEvent(new Event('scroll')); }); await t.wait(500); await t.off(n, 'row unmounted');
  await t.page.evaluate(() => { const b = document.getElementById('polite'); b.scrollTop = 0; b.dispatchEvent(new Event('scroll')); }); await t.wait(1200); await t.on(n, 'row back');
});
add('virtual/reused-rows', 'a small scroll re-creates every row: the pin stays on customer 8, not on whatever row now sits in its slot', async t => {
  await t.go(F + 'virtual/'); const n = await t.place('p8');
  await t.page.evaluate(() => { const b = document.getElementById('polite'); b.scrollTop = 200; b.dispatchEvent(new Event('scroll')); }); await t.wait(800);
  await t.onOrOff(n, 'after a 5-row scroll'); await t.on(n, 'after a 5-row scroll');
});
add('virtual/jump-unmounted', 'opening a note whose row is not rendered asks the page (crittable:reveal), which scrolls it back', async t => {
  await t.go(F + 'virtual/'); const n = await t.place('p6');
  await t.page.evaluate(() => { const b = document.getElementById('polite'); b.scrollTop = 60000; b.dispatchEvent(new Event('scroll')); }); await t.wait(500);
  await t.openFromList(n); await t.opened(n); await t.on(n);
});

add('late/live-text', 'a pin on a ticking clock stays put while its text changes every second', async t => {
  await t.go(F + 'late/'); const n = await t.place('clock'); await t.wait(3200); await t.on(n);
});
add('late/split-text', 'selected words that the page rewrites as separate text nodes keep their pin', async t => {
  await t.go(F + 'late/'); const n = await t.place('split', { select: [0.05, 0.35], fy: 0.25 }); await t.wait(3500); await t.on(n);
  const r = await t.row(n); t.check(r && r.quote.trim(), 'the row lost its quote');
});
add('late/hydration', 'content that arrives 1.5s after load: its pin appears soon after the content does', async t => {
  await t.go(F + 'late/'); await t.el('hero').waitFor(); const n = await t.place('hero');
  await t.reload(); await t.el('hero').waitFor({ timeout: 5000 }); await t.wait(1500); await t.on(n, 'within 1.5s of arriving');
});
add('late/slow-content', 'content that arrives 8s after load (past the first six looks): its pin still appears within 3s of it', async t => {
  await t.go(F + 'late/'); await t.el('recommendation').waitFor({ timeout: 12000 }); const n = await t.place('recommendation');
  await t.reload(); await t.el('recommendation').waitFor({ timeout: 12000 }); await t.wait(3000); await t.on(n, 'within 3s of arriving');
}, { timeout: 90000 });
add('late/infinite-scroll', 'a note on post 25 (loaded by scrolling): after a reload, scrolling down loads it and the pin returns', async t => {
  await t.go(F + 'late/'); await t.scrollWin('max'); await t.wait(500); await t.scrollWin('max'); await t.wait(500);
  const n = await t.place('post25');
  await t.page.evaluate(() => scrollTo(0, 0)); await t.reload(); await t.scrollWin(0);
  for (let i = 0; i < 4; i++) { await t.scrollWin('max'); await t.wait(400); }
  await t.into('post25'); await t.wait(1200); await t.on(n);
});

/* ---------- roots the page's selectors cannot reach ---------- */
add('shadow/inside-component', 'a note on a button inside a shadow root stays on that button after a reload with another card mounted above it', async t => {
  await t.go(F + 'shadow/'); await t.page.evaluate(() => document.querySelector('product-card').setAttribute('data-g', 'shoe-card'));
  const b = await t.page.locator('product-card >> nth=0').locator('button').boundingBox(), h = await t.box('shoe-card');
  const n = await t.place('shoe-card', { fx: (b.x + b.width / 2 - h.x) / h.width, fy: 0.5 });
  await t.page.goto('about:blank'); await t.go(F + 'shadow/#extra');
  await t.page.evaluate(() => { const c = [...document.querySelectorAll('product-card')].find(e => e.getAttribute('name') === 'Trail shoe'); c.setAttribute('data-g', 'shoe-card'); });
  await t.onOrOff(n, 'Wool socks mounted above'); await t.on(n, 'Wool socks mounted above');
});
add('shadow/anchor-depth', 'the note is anchored to the element inside the shadow root, not just its host', async t => {
  await t.go(F + 'shadow/'); await t.page.evaluate(() => document.querySelector('product-card').setAttribute('data-g', 'shoe-card'));
  const b = await t.page.locator('product-card >> nth=0').locator('button').boundingBox(), h = await t.box('shoe-card');
  const n = await t.place('shoe-card', { fx: (b.x + b.width / 2 - h.x) / h.width, fy: 0.5 });
  t.check(!/product-card\s*$|product-card:nth-of-type\(\d\)\s*$/.test(n.anchor.v), 'anchored to the host only (' + n.anchor.v + ')');
});
add('iframe/inside-frame', 'a note can be placed on text inside a same-origin iframe', async t => {
  await t.go(F + 'iframe/'); await t.wait(500);
  const before = (await t.threads()).length;
  await t.page.keyboard.press('c'); await t.wait(200); await t.panel(false);
  const fb = await t.box('frame'); await t.page.mouse.click(fb.x + 60, fb.y + 90); await t.wait(500);
  await t.page.keyboard.type('note inside the frame'); await t.page.keyboard.press('Enter'); await t.wait(800);
  const after = await t.threads(); t.check(after.length > before, 'clicking inside the frame made no note');
  t.check(after.some(th => th.anchor && !/iframe/.test(th.anchor.v)), 'the note was anchored to the <iframe> element, not to the text inside it');
});

add('iframe/inside-frame-tracks', 'a note inside a same-origin frame follows the frame\'s scroll, hides when its text leaves the frame, and opens after a reload', async t => {
  await t.go(F + 'iframe/'); await t.wait(500);
  const frame = () => t.page.frames().find(f => /inner\.html/.test(f.url()));
  await t.page.keyboard.press('c'); await t.wait(700); await t.panel(false);
  const fb = await t.box('frame'), inner = await frame().evaluate(() => { const r = document.querySelector('.inner-copy').getBoundingClientRect(); return { x: r.left, y: r.top, h: r.height }; });
  const at = { x: fb.x + 1 + inner.x + 40, y: fb.y + 1 + inner.y + inner.h * 0.3 };
  await t.page.mouse.click(at.x, at.y); await t.wait(500);
  await t.page.keyboard.type('note in the frame'); await t.page.keyboard.press('Enter'); await t.wait(800); await t.calm(); await t.page.mouse.move(2, 2); await t.wait(400);
  const th = (await t.threads()).slice(-1)[0]; t.check(th && th.anchor.fr, 'the note was not placed through the frame');
  const gap = async () => { const p = await t.pin({ n: 1 }); if (!p || !p.visible) return null; const r = await frame().evaluate(() => document.querySelector('.inner-copy').getBoundingClientRect().top); return Math.round(p.cy - (fb.y + 1 + r)); };
  const g0 = await gap(); t.check(g0 !== null, 'the pin is not shown on the text in the frame');
  await frame().evaluate(() => scrollBy(0, 30)); await t.wait(500);
  const g1 = await gap(); t.check(g1 !== null && Math.abs(g1 - g0) <= 2, 'the pin did not follow the frame\'s scroll (' + g0 + ' then ' + g1 + ')');
  await frame().evaluate(() => scrollBy(0, 400)); await t.wait(1600);
  const p2 = await t.pin({ n: 1 }); t.check(!(p2 && p2.visible), 'the pin is still drawn after its text scrolled out of the frame');
  await t.reload(); await t.wait(1500);
  await t.openFromList({ n: 1, g: 'frame', id: th.id }); await t.wait(800);
  const p3 = await t.pin({ n: 1 }); t.check(p3 && p3.visible, 'after a reload, opening the note did not show its pin in the frame');
});
add('iframe/frame-own-tool', 'a frame that loads the tool itself: a note placed inside it lands on the text and follows the frame\'s scroll', async t => {
  await t.go(F + 'iframe/own.html'); await t.wait(800);
  const fr = t.page.frameLocator('iframe.preview-frame'), frame = t.page.frames().find(f => /inner-own/.test(f.url()));
  await frame.evaluate(() => { localStorage.removeItem('gauntlet-iframe-inner.threads'); }); await frame.evaluate(() => location.reload()); await t.wait(1200);
  const f2 = t.page.frames().find(f => /inner-own/.test(f.url()));
  await fr.locator('h1').click(); await f2.evaluate(() => document.activeElement && document.activeElement.blur());
  await t.page.keyboard.press('c'); await t.wait(700);
  await f2.evaluate(() => { const b = document.querySelector('pin-note-board').shadowRoot.querySelector('aside button[aria-label="Close list"]'); if (b && b.offsetParent) b.click(); }); await t.wait(400);
  const box = await fr.locator('[data-g="inner-copy"]').boundingBox(); await t.page.mouse.click(box.x + 30, box.y + box.height * 0.3); await t.wait(500);
  await t.page.keyboard.type('note inside the frame'); await t.page.keyboard.press('Enter'); await t.wait(900);
  const th = await f2.evaluate(() => JSON.parse(localStorage.getItem('gauntlet-iframe-inner.threads') || '[]'));
  t.check(th.length === 1, 'the frame\'s tool made ' + th.length + ' notes');
  const where = async () => f2.evaluate(() => { const el = document.querySelector('[data-g="inner-copy"]').getBoundingClientRect(); const ourPins2 = (r = document, o = []) => { for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { if (/^pin-note-board(-layer)?$/.test(e.localName)) o.push(...e.shadowRoot.querySelectorAll('.pin:not(.draft)')); else ourPins2(e.shadowRoot, o); } return o; }; const p = ourPins2().map(x => x.getBoundingClientRect()).find(r => r.width); return p ? Math.round(p.top - el.top) : null; });
  const g1 = await where(); t.check(g1 !== null, 'no pin drawn in the frame');
  await f2.evaluate(() => window.scrollBy(0, 40)); await t.wait(500);
  const g2 = await where(); t.check(g2 !== null && Math.abs(g2 - g1) <= 2, 'the pin did not follow the frame\'s scroll (' + g1 + ' then ' + g2 + ')');
});

/* ---------- motion ---------- */
/* samples the pin against its element every frame for `ms`, measured from where the pin sat on it at the start, so the
   check is how closely the pin rides, not where on the element it is. A frame or two of catching up shows as drift. */
const track = async (t, note, ms, during) => {
  const run = t.page.evaluate(([n, g, ms]) => new Promise(done => {
    const host = document.querySelector('pin-note-board'), el = document.querySelector('[data-g="' + g + '"]');
    const ourPins = (r = document, o = []) => { for (const e of r.querySelectorAll('*')) if (e.shadowRoot) { if (/^pin-note-board(-layer)?$/.test(e.localName)) o.push(...e.shadowRoot.querySelectorAll('.pin:not(.draft)')); else ourPins(e.shadowRoot, o); } return o; };
    const pinEl = () => ourPins().find(e => new RegExp('^Note ' + n + ' by').test(e.getAttribute('aria-label') || ''));
    let base = null, worst = 0, frames = 0, hidden = 0, moved = 0, last = null; const end = performance.now() + ms;
    /* measured in a task after each frame, so what is compared is what was painted: inside a frame callback the answer
       would depend on whether the tool's own callback for that frame happened to be queued before this one or after */
    (function f() {
      const p = pinEl(), a = el.getBoundingClientRect();
      if (!p || getComputedStyle(p).visibility !== 'visible') hidden++;
      else { const b = p.getBoundingClientRect(), d = [b.left - a.left, b.top - a.top];
        if (!base) base = d; worst = Math.max(worst, Math.hypot(d[0] - base[0], d[1] - base[1])); }
      if (last) moved = Math.max(moved, Math.hypot(a.left - last[0], a.top - last[1])); if (!last) last = [a.left, a.top];
      frames++; if (performance.now() < end) requestAnimationFrame(() => setTimeout(f, 0)); else done({ worst: Math.round(worst * 10) / 10, frames, hidden, moved: Math.round(moved) });
    })();
  }), [note.n, note.g, ms]);
  if (during) { await t.wait(60); await during(); }
  return run;
};
const rides = (t, r, what) => { if (process.env.MOTIONDBG) console.log('   ', what, JSON.stringify(r));
  t.check(r.moved > 40, what + ': the element did not move (' + r.moved + 'px), so this checked nothing');
  t.check(r.hidden <= 2, what + ': the pin was hidden for ' + r.hidden + ' of ' + r.frames + ' frames');
  t.check(r.worst <= 2, what + ': the pin drifted up to ' + r.worst + 'px from its element while it moved');
};
add('motion/css-animation', 'a note on an element moved by a CSS animation rides with it, frame by frame', async t => {
  await t.go(F + 'motion/'); await t.click('pause'); await t.wait(200);
  const n = await t.place('css-anim'); await t.click('pause');
  rides(t, await track(t, n, 1500), 'drifting');
});
add('motion/script-moved', 'a note on an element moved by script every frame rides with it', async t => {
  await t.go(F + 'motion/'); await t.click('pause'); await t.wait(200);
  const n = await t.place('js-anim'); await t.click('pause');
  rides(t, await track(t, n, 1500), 'bobbing');
});
add('motion/transition', 'a note on a card that slides on a CSS transition follows it through the slide', async t => {
  await t.go(F + 'motion/'); await t.click('pause'); const n = await t.place('slide');
  rides(t, await track(t, n, 1100, () => t.click('toggle-slide')), 'sliding');
});
add('motion/drawer', 'a note in a drawer that slides in from the edge comes in with the drawer', async t => {
  await t.go(F + 'motion/'); await t.click('pause'); await t.click('toggle-drawer'); await t.wait(900);
  const n = await t.place('drawer-copy'); await t.click('toggle-drawer'); await t.wait(900);
  rides(t, await track(t, n, 900, () => t.click('toggle-drawer')), 'drawer opening');
});

/* ---------- visuals ---------- */
add('visuals/svg-bar', 'a note on one bar of an SVG chart stays on the bar when the chart resizes', async t => {
  await t.go(F + 'visuals/'); const n = await t.place('svg-bar', { fx: 0.5, fy: 0.9 });
  await t.resize(700, 800); await t.on(n, 'narrower window', { byShare: true });
}, { viewport: { width: 1280, height: 800 } });
add('visuals/canvas', 'a note on a canvas keeps its spot across a reload', async t => {
  await t.go(F + 'visuals/'); const n = await t.place('canvas', { fx: 0.7, fy: 0.6 }); await t.reload(); await t.on(n);
});
add('visuals/img', 'a note on an image keeps its spot across a reload', async t => {
  await t.go(F + 'visuals/'); const n = await t.place('img', { fx: 0.4, fy: 0.3 }); await t.reload(); await t.on(n);
});

module.exports = C;
