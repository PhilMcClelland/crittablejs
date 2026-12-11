/* a pushState router, like React Router / Vue Router / SvelteKit: links are intercepted, the view is thrown away and rebuilt,
   and deep addresses rely on the host answering with this page (serve.js does, unless --no-fallback). */
(function () {
  var BASE = location.pathname.replace(/\/app(\/.*)?$/, '').replace(/\/$/, '') + '/app';
  var views = {
    '/inbox': function () { return '<h1>Inbox</h1><ul class="threads">' + ['Quarterly numbers', 'Lunch on Friday?', 'Contract draft v3'].map(function (s, i) { return '<li class="thread-row" data-g="row' + i + '"><a href="' + BASE + '/item/' + (40 + i) + '">' + s + '</a></li>'; }).join('') + '</ul>'; },
    '/settings': function () { return '<h1>Settings</h1><div class="card"><label class="setting" data-g="setting">Email me a digest <input type="checkbox"></label></div>'; }
  };
  var item = function (id) { return '<h1 class="subject" data-g="subject">Message ' + id + '</h1><div class="card body" data-g="body">This is the body of message ' + id + '. It is rendered by the router.</div><a href="' + BASE + '/inbox">Back to inbox</a>'; };
  var render = function () {
    var p = location.pathname.slice(BASE.length) || '/inbox', m = /^\/item\/(\d+)$/.exec(p);
    var html = m ? item(m[1]) : (views[p] || function () { return '<h1>Not found</h1>'; })();
    document.getElementById('root').innerHTML = '<header class="top"><b>Mailroom</b><nav><a href="' + BASE + '/inbox">Inbox</a><a href="' + BASE + '/settings">Settings</a><a href="' + BASE + '/item/42">Message 42</a></nav></header><main>' + html + '</main>';
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a || a.origin !== location.origin || a.pathname.indexOf(BASE) !== 0 || e.metaKey || e.ctrlKey) return;
    e.preventDefault(); history.pushState({}, '', a.pathname); render();
  });
  addEventListener('popstate', render);
  /* the router answers the tool's request to go to a note on another route by routing there itself, so the page does not
     reload; the copy in spa-plain/ does not, and shows what happens on a host with no fallback for deep addresses */
  if (window.SPA_ANSWERS_NAVIGATE) document.addEventListener('crittable:navigate', function (e) {
    var u = new URL(e.detail.url); if (u.pathname.indexOf(BASE) !== 0) return;
    e.preventDefault(); history.pushState({}, '', u.pathname + u.search + u.hash); render();
  });
  if (location.pathname.indexOf(BASE) !== 0) history.replaceState({}, '', BASE + '/inbox');
  render();
})();
