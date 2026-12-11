#!/bin/sh
# Fills dist/ with the public page: the docs page, the tool, the sample and the page's own styles, as they are in the last
# commit. Reading from the commit keeps untracked files in the working folder out of what is published.
set -eu
cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist
git archive HEAD index.html crittable sample site | tar -x -C dist

# Staging (STAGING=1, from `wrangler deploy --env staging`) adds the gauntlet's pages, to try a branch on real hosts' shapes,
# and asks search engines not to index any of it. The few routing fixtures that need the local server's fallback for deep
# addresses only work there (node tests/gauntlet/serve.js); the rest work as plain files.
if [ "${STAGING:-}" = 1 ]; then
  git archive HEAD tests/gauntlet/index.html tests/gauntlet/kit.js tests/gauntlet/manifest.json tests/gauntlet/fixtures | tar -x -C dist
  printf '/*\n  X-Robots-Tag: noindex, nofollow\n' > dist/_headers
  [ -z "${CF_BEACON_TOKEN:-}" ] || { echo "staging is not measured: deploy it without CF_BEACON_TOKEN" >&2; exit 1; }
fi

# Cloudflare Web Analytics for the deployed page only (Phil, 2026-11-28). The token stays out of the repo, so a fork
# that builds this never reports to his account: set CF_BEACON_TOKEN in the deploying shell and the beacon is added to
# each page's </body>; without it the pages are published as committed.
if [ -n "${CF_BEACON_TOKEN:-}" ]; then
  case "$CF_BEACON_TOKEN" in *[!0-9a-f]*) echo "CF_BEACON_TOKEN must be hex" >&2; exit 1 ;; esac
  find dist -name '*.html' -exec perl -0pi -e 's#</body>#<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon=\x27{"token":"$ENV{CF_BEACON_TOKEN}"}\x27></script>\n</body>#' {} +
fi
