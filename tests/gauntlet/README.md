# Anchoring gauntlet

Crittable.js gets dropped onto sites it has never seen. This is a set of host pages shaped like those sites, and a runner that
checks that notes find their place again on them: across scrolling, page changes, routers, panels, re-renders, and opening a
note from the list (the only way to go straight to one; see "Direct links" below).

It is **manual trigger only**. It is not part of `smoke_test.py` or the push checks, and a known gap is not a failure.

## Run it

By hand, in a browser:

```sh
node tests/gauntlet/serve.js            # http://127.0.0.1:8870/tests/gauntlet/
node tests/gauntlet/serve.js --no-fallback   # a host with no single-page-app fallback (GitHub Pages, S3)
```

The index page lists every fixture with its manual steps and, once the runner has run, each case's last verdict.

Automated, in headless Chrome (playwright-core, as for `tests/browser_test.js`):

```sh
PLAYWRIGHT_CORE=/path/to/playwright-core node tests/gauntlet/run.js
  --only spa-hash,reorder     # cases whose id contains any of these
  --repeat 3                  # run each case 3 times; mixed results are FLAKY
  --viewports 1280x800,1024x700
  --headed                    # watch it
  --list                      # list the cases and their expected outcome
```

On GitHub: Actions → gauntlet → Run workflow (`.github/workflows/gauntlet.yml`). The report is in the run's summary and its
artifact, with a screenshot of every failure.

A full run is about 70 cases and takes 8 to 10 minutes per viewport.

## What a verdict means

Each case states what should be true. `expectations.json` says whether the tool is expected to manage it today:

| verdict | meaning |
|---|---|
| PASS | expected to pass, and did |
| KNOWN GAP | a known limit (the reason is in `expectations.json`), and it still fails |
| REGRESSION | expected to pass, and did not. The runner exits 1 |
| GAP CLOSED | a known gap now passes: move it to `pass` in `expectations.json` |
| FLAKY | passed some runs and failed others |

A passing case whose anchor matched more than one element when it was made is marked SUSPECT PASS in `latest.md`: it may be
right only because the tool still holds the element. Check it with a fresh lookup (a reload, or the target moved off first
place). It is a hint, not a verdict: `mpa/index-equivalence` is marked and is a real pass, because the tool's first-words
guard rejects the wrong match and a spare anchor finds the card.

Results are written to `results/latest.json` and `results/latest.md` (git-ignored); failures get a screenshot in
`results/shots/`.

## How it works

- `fixtures/<name>/`: one host page (or a few) per kind of site. Each loads `kit.js` and then the tool with one ordinary
  `<script src="/crittable/crittable.js">`, as an adopter would. `kit.js` gives each fixture its own notes
  (`storagePrefix: gauntlet-<group>`), logs the tool's events (`onEvent`) for the runner, and draws the small bar with the
  steps and a reset.
- Fixtures copy no framework. Each stack is imitated by what it does to the DOM and the address: CSS-in-JS hashes, generated
  ids, views rebuilt from scratch, pushState, hash and query routers, a router holding its own pushState, the Navigation API,
  virtualised rows, shadow roots, top-layer dialogs. The tool only ever sees the DOM and `location`, so that is what is tested.
- Targets carry `data-g="…"`. The tool never reads that attribute, so it gives the tool no help the real site would not.
- `run.js` places every note through the tool's own interface (the add key, then a click or a drag on the element), learns
  where the pin sits relative to the spot, then disturbs the page and checks that the pin is still on the same spot of the same
  element (within 6px), hidden, or listed as lost, as the case requires. A pin shown on the wrong element always fails.
- `serve.js` serves the repository the way hosts do: pretty URLs (`/about` for `about.html`), an SPA fallback under
  `fixtures/spa-*/app/` (off with `--no-fallback`), and a slow route.
- `manifest.json` describes the fixtures for the index page and the bar; `cases.js` holds the automated cases.

## Adding a fixture or a case

1. A page under `fixtures/<name>/` that loads `/tests/gauntlet/kit.js` with `data-group="<name>"`, then
   `/crittable/crittable.js`. Mark targets with `data-g`. Keep the markup like the real thing: no ids or classes the real site
   would not have.
2. An entry in `manifest.json`, with what it exercises (`why`) and the manual steps.
3. Cases in `cases.js` (`<fixture>/<what>`), each stating what should hold.
4. If the tool cannot do it yet, an entry in `expectations.json` with `"expect": "gap"` and the reason, as observed.

## Direct links

There is no address that opens a given note today (no `#note=…`). The only ways to go to a note are its pin, its row in the
list, and J/K. A row for a note on another page loads that page and hands the note over through `sessionStorage`. The
`*/jump-cross-*` cases test that handover on each kind of router. If a real deep link is added, it gets its own cases here,
for every router fixture.
