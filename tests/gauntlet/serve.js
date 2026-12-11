#!/usr/bin/env node
// Serves the repository for the anchoring gauntlet, the way hosts that prototypes land on serve a site:
//   node tests/gauntlet/serve.js [--port 8870] [--no-fallback]
// then open http://127.0.0.1:8870/tests/gauntlet/
// What it does that a plain static server does not, because each is something real hosts do and the tool has to live with:
//   - "pretty" addresses: /x/about answers with /x/about.html, as Netlify, Cloudflare Pages and Vercel do;
//   - a single-page app's fallback: any address under fixtures/spa-*/app/ answers with that app's index.html, so a reload
//     or a link straight to a deep route works. --no-fallback turns it off, for the hosts that do not (GitHub Pages, S3);
//   - a slow route: anything under fixtures/late/slow/ waits 1.5s before answering.
// --tool <dir> serves /crittable/ from <dir>/crittable instead of this checkout's, to run the same fixtures against another
// copy of the tool (the before/after pictures do: git archive <ref> crittable | tar -x -C <dir>).
'use strict';
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.md': 'text/plain; charset=utf-8' };

function start({ port = 8870, fallback = true, quiet = false, tool = null } = {}) {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let rel = decodeURIComponent(url.pathname);
    if (rel.includes('\0') || rel.split('/').includes('..')) { res.writeHead(400); res.end(); return; }
    const send = (file, status) => fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('404 not found: ' + rel); return; }
      res.writeHead(status || 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(buf);
    });
    const go = () => {
      let file = tool && rel.startsWith('/crittable/') ? path.join(tool, rel) : path.join(ROOT, rel);
      fs.stat(file, (err, st) => {
        if (!err && st.isDirectory()) {
          if (!rel.endsWith('/')) { res.writeHead(301, { location: rel + '/' + url.search }); res.end(); return; }
          return send(path.join(file, 'index.html'));
        }
        if (!err) return send(file);
        if (!path.extname(file) && fs.existsSync(file + '.html')) return send(file + '.html');
        const spa = /^(\/tests\/gauntlet\/fixtures\/spa-[a-z-]+)\/app(\/|$)/.exec(rel);
        if (spa && fallback) return send(path.join(ROOT, spa[1], 'index.html'));
        send(file);
      });
    };
    if (/^\/tests\/gauntlet\/fixtures\/late\/slow\//.test(rel)) setTimeout(go, 1500); else go();
  });
  return new Promise(ok => server.listen(port, '127.0.0.1', () => {
    if (!quiet) console.log('gauntlet: http://127.0.0.1:' + server.address().port + '/tests/gauntlet/' + (fallback ? '' : '  (no SPA fallback)'));
    ok(server);
  }));
}

if (require.main === module) {
  const a = process.argv.slice(2), at = a.indexOf('--port'), tl = a.indexOf('--tool');
  start({ port: at >= 0 ? Number(a[at + 1]) : 8870, fallback: !a.includes('--no-fallback'), tool: tl >= 0 ? path.resolve(a[tl + 1]) : null });
}
module.exports = { start };
