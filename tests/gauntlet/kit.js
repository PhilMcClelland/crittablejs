/* Gauntlet kit: put this before the page's own <script src="/crittable/crittable.js"></script>.
     <script src="/tests/gauntlet/kit.js" data-group="mpa"></script>
   It gives each fixture group its own notes (storagePrefix gauntlet-<group>), keeps a log of the tool's events in the tab
   (sessionStorage, so it survives page loads; the runner reads it), and draws a small bar with the fixture's manual steps,
   a reset and a way back to the list. A page may set window.GAUNTLET_CONFIG first to add to the tool's settings.
   The bar is in a closed shadow root and the runner turns it off (window.GAUNTLET_HEADLESS), so it is never a target. */
(function () {
  'use strict';
  var me = document.currentScript, group = (me && me.getAttribute('data-group')) || 'default', KEY = 'gauntlet.events';
  var read = function () { try { return JSON.parse(sessionStorage.getItem(KEY) || '[]'); } catch (_) { return []; } };
  var log = function (e) {
    try { var a = read(); a.push({ type: e.type, id: e.id || null, route: location.pathname + location.search + location.hash, at: Date.now() }); sessionStorage.setItem(KEY, JSON.stringify(a.slice(-300))); } catch (_) { /* no session storage */ }
  };
  var own = window.GAUNTLET_CONFIG || {};
  window.CRITTABLE_CONFIG = Object.assign({ storagePrefix: 'gauntlet-' + group, anonymousName: 'Tester' }, own, {
    onEvent: function (e) { log(e); if (typeof own.onEvent === 'function') own.onEvent(e);
      try { document.dispatchEvent(new CustomEvent('gauntlet:event', { detail: e })); } catch (_) {} }
  });
  var prefix = window.CRITTABLE_CONFIG.storagePrefix + '.';
  window.__gauntlet = {
    group: group,
    events: read,
    clearEvents: function () { try { sessionStorage.removeItem(KEY); } catch (_) {} },
    threads: function () { try { return JSON.parse(localStorage.getItem(prefix + 'threads') || '[]'); } catch (_) { return []; } },
    reset: function () {
      for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (k && k.indexOf(prefix) === 0) localStorage.removeItem(k); }
      try { sessionStorage.clear(); } catch (_) {}
      location.reload();
    }
  };
  if (window.GAUNTLET_HEADLESS) return;
  var bar = function () {
    var host = document.createElement('gauntlet-bar'), root = host.attachShadow({ mode: 'closed' });
    host.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483000';
    root.innerHTML = '<style>:host{all:initial}.b{font:12px/1.4 system-ui,sans-serif;background:#111;color:#eee;border-radius:8px;padding:6px 8px;display:flex;gap:8px;align-items:center;box-shadow:0 2px 8px rgba(0,0,0,.3);max-width:min(560px,calc(100vw - 120px))}' +
      'a,button{color:#9cf;background:none;border:0;font:inherit;cursor:pointer;padding:0;text-decoration:underline}ol{margin:6px 0 2px;padding-left:18px}.s{display:none;max-height:50vh;overflow:auto}.open .s{display:block}' +
      '.w{display:flex;flex-direction:column}</style><div class="w"><div class="s"><b class="t"></b><p class="why" style="margin:4px 0;color:#aaa"></p><ol></ol></div>' +
      '<div class="b"><a href="/tests/gauntlet/">Gauntlet</a><span class="n"></span><button class="st">Steps</button><button class="rs">Reset notes</button></div></div>';
    var w = root.querySelector('.w');
    root.querySelector('.st').onclick = function () { w.classList.toggle('open'); };
    root.querySelector('.rs').onclick = function () { if (confirm('Delete every note in the "' + group + '" group?')) window.__gauntlet.reset(); };
    document.documentElement.appendChild(host);   // outside body: the tool watches body, and never sees this
    fetch('/tests/gauntlet/manifest.json').then(function (r) { return r.json(); }).then(function (m) {
      var here = location.pathname, best = null;
      m.fixtures.forEach(function (f) { if (here.indexOf(f.path) === 0 && (!best || f.path.length > best.path.length)) best = f; });
      if (!best) return;
      root.querySelector('.n').textContent = best.title;
      root.querySelector('.t').textContent = best.title;
      root.querySelector('.why').textContent = best.why;
      var ol = root.querySelector('ol');
      best.steps.forEach(function (s) { var li = document.createElement('li'); li.textContent = s; ol.appendChild(li); });
    }).catch(function () {});
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', bar); else bar();
})();
