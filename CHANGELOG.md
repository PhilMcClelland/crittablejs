# Changelog

A page runs the version its script tag names (the `@v…` in a hosted address), or the version of the folder that was copied. `data-version` on the tool's element says which.

## 0.10.0

Clearer states in the panel and on dark pages. Notes, places and stores are as in 0.9.0.

- **Add note shows it is on with a solid fill.** While a note is being placed, the panel's Add note turns to the panel's darkest ink in a light theme and its lightest in a dark one, with its label in the panel's colour, like the launcher's way out. It used to keep its yellow and draw an inset ring, which read as keyboard focus, so pressing the comment key seemed to land focus on it. The keyboard focus ring is now the only ring it shows.
- **Quoted words on a dark page get the dark highlight.** The wash on quoted words, and the selection while placing a note, follow the host page's own background rather than always using the light theme's yellow, so a dark page no longer gets a bright block behind its light text.
- **Resolving a note from the list shows a spinner** in the row's resolve toggle until the store answers, in place of a slightly dimmer toggle that was hard to tell from rest.
- **The row's unread and resolve toggles are easier to see on touch screens,** where there is no hover: they rest at 70% (3:1 or better against the panel) instead of 35% or 60%.
- **Hint text matches the meta text,** one grey instead of two that sat too close to tell apart.

## 0.9.0

Fixes for pages that trap, print, zoom or guard their styles, and one yellow throughout. Notes, places and stores are as in 0.8.0.

- **A strict Content-Security-Policy needs nothing for the tool's styles.** They are constructed stylesheets now, so `style-src` needs no `'unsafe-inline'` and no hash. If your policy lists the tool's old stylesheet hashes, you can take them out.
- **Escape inside a page's modal dialog closes only the tool's note** (or preview, or adding), not the dialog as well. With nothing of the tool's open, Escape still goes to the page.
- **A page with `transform`, `filter` or similar on `<html>` or `<body>`** no longer pushes the launcher and panel off the screen.
- **Printing a page prints the page:** no pins, panel or launcher, and quoted words are not tinted.
- **CSS zoom on `<html>` or on a wrapper** keeps every pin on its spot.
- **One yellow:** buttons keep the mark's yellow when hovered or pressed, and show it with an ink ring. On a Mac the pin cursor can look a little different from the page's yellow; browsers hand cursor images to the system without colour matching, so no page can fix it.

## 0.8.0

Pins on the page now scroll with it. Notes, places and stores are as in 0.7.2.

- **Pins on the page no longer trail a scroll.** They used to be placed again on every frame, so a fast scroll left them a frame behind their spot, up to 30px off. Now the tool's own element is a layer that scrolls with the page, and the browser moves those pins itself: they stay on their spot, and scrolling with 200 pins costs about a tenth of what it did. Pins in scroll boxes, on fixed or sticky parts, and on moving or transformed parts are still placed every frame, as before. The page still gets just the one element of the tool's, at the end of `<body>`.
- **A page that zooms its `<body>` with CSS no longer scales the tool,** and its pins land on their spots.
- **If your site allows the tool's stylesheet by its hash** in a Content-Security-Policy, the hash has changed: allow the new one.

## 0.7.2

A note being written can be left without saving it, on a phone too. Notes, places and stores are as in 0.7.1.

- **A click or tap off a note being written backs out.** It used to move the note to the new spot, so on a phone, where the note covers the launcher and there is no Escape, a started note could only be saved. Now the note and its pin go and placing stops. With words typed, the first click only shakes the note (and on a phone puts the keyboard away), so a stray tap loses nothing; the next one leaves. A double-click, or a drag over words to quote them, still chooses the spot again.

## 0.7.1

Two fixes to how the tool looks and where it sits. Notes, places and stores are as in 0.7.0.

- **On a phone, a note being written stays above the keyboard.** The sheet was fixed to the bottom of the screen, and iOS Safari and Chrome on Android open the keyboard over it without moving it. It now rises by what the keyboard covers and fits what is left.
- **The launcher's eyes no longer jitter** as they turn back from the x. They moved in whole pixels and now move smoothly, and the turn is a little slower, so it can be followed.

## 0.7.0

Notes find their place on more kinds of page, and a note can be linked to. Notes saved before keep their places; the better places are made for notes written from now on.

- **Links to one note.** "Copy link to this note" in a note's More options menu on a shared store; `#crittablejs=<id>` in an address opens the note and is taken out of the address.
- **Pins no longer land on the wrong element** when a list redraws: a place that matches several alike elements keeps their first words, and an ancestor's when those are shared, to choose among them. Ids generated by libraries (React's `useId`, Headless UI, Radix, uuids) are no longer used as places.
- **Web components**: a note inside an open shadow root is placed on the element inside it, not its host.
- **Pages and routes**: `about.html` and `about`, query parameters in any order, and tracking parameters are the same page; a plain `#section` link keeps a hash route's notes; routers the tool could not hear (the Navigation API, one holding its own `pushState`) now change which notes show; a note opened from the list on another hash route opens.
- **New events**: `crittable:navigate` lets a single-page app route to a note's page itself; `crittable:reveal` is also fired on the `document` for a note whose element is not in the page (a virtualised list's undrawn row). See `docs/reference.md`.
- Opening a note opens a closed `<details>` around it; `position: fixed` inside a transformed box counts as scrolling with the page; a pin on an image, SVG or canvas, or under a CSS transform scale, stretches with it.
- **Dialogs and popovers**: while a modal `<dialog>` or a popover is open, the tool moves inside it, so notes in it work and opening one does not close a popover.
- **Frames**: notes inside a same-origin `<iframe>`, placed and tracked by the tool on the page around it.
- A single-page app that does not answer `crittable:navigate` is still taken to a note's route without a load, when the page has been on that route without loading.
- `tests/gauntlet/`: host pages shaped like the sites the tool lands on, run by hand (`node tests/gauntlet/run.js`).

## 0.6.0

Carries Persistable.js 0.8.0. Notes look and work as before; what changes is who the store lets change a note in a group reached by token.

- Carries Persistable.js 0.8.0 (0.7.0's rule below; 0.8.0's Worker also lets go of a listener gone quiet, which the tool's own connection never is: it pings every 30 seconds). In a group reached by token (`data-token-url`), everyone the site let in is now trusted, as people with a link key always were: the tool still offers edit and delete only on your own notes, but the store no longer refuses someone else's change. A reader (a token that only reads) still cannot write, and groups still cannot see each other's notes.

## 0.5.0

Carries Persistable.js 0.4.1. On Supabase, notes now work as on the Worker: `data-key` (link circles), `data-token-url`, and changes pushed at once over Supabase Realtime, with asking every few seconds only while that connection is down. Run the `stores/supabase.sql` from Persistable.js 0.4.0 in the project first: with `data-key`, a project still on an older one is refused, with a console message, rather than leaving the notes open to anyone. With a token, nobody is signed in to Supabase anonymously. On Supabase, a page's `connect-src` needs the project's `wss://` address as well as `https://` (`docs/page-footprint.md`).

## 0.4.0

`data-read` no longer works: read keys left Persistable.js in 0.3.0. A page that still sets it fails to reach the store: the console says why (Persistable.js refuses the key), and, as when any store cannot be reached, each visitor's notes stay in their own browser. Nobody lands in the open space or in someone else's circle. Remove `data-read`; use `data-key="link"` for a circle. Circles (`data-key="link"`) and tokens (`data-token-url`) are unchanged, and existing circles keep their notes.

- Carries Persistable.js 0.3.0 (`crittable/vendor/`).
- A read-only visitor now comes only from a token that only reads.

## 0.3.5

- Opening a note from its row, `J` / `K` or a link brings its element into sight in steps: an element inside `hidden="until-found"` is shown as the browser shows one for find-in-page (`beforematch`); then the page is asked, with a `crittable:reveal` event on the element that it can answer with `event.waitUntil(promise)` or `preventDefault()`; then an element in the page's flow is scrolled to; then an element in a fixed layer is brought back by scrolling to where the page was when the note was written. `docs/reference.md`, "Bringing a note into sight". Notes written before 0.3.5 do not have that last place and skip the last step.
- `onEvent` is told `opened`, with the note's `id`, whenever a note is opened.

## 0.3.4

- A note whose element is on the page but out of sight (hidden, transparent, clipped away or covered) gets an ordinary row in the list, with no "Hidden on this page right now" line. Its pin is simply not drawn, and opening the note from its row draws the pin on its spot so the card opens from it. A note whose element has no box at all (`display: none`) still opens as a dialog that says why.

## 0.3.3

- Fixed: since 0.3.1, on a page where the launcher shows, the panel could be seen open for a moment on load and then slide shut. It is now built open or shut as it will start, so its first frame is its real one.

## 0.3.2

- A pin on a scene clipped away entirely by `clip-path` (an `inset()` that meets itself, or a shape with no area) is hidden, on the element or anything around it, even when the scene takes no clicks (`pointer-events: none`), which the covered check in 0.3.0 could not see. `docs/reference.md`, "Pages that swap scenes", says how a page can make sure: give a scene that is not showing `opacity: 0` or `visibility: hidden`.

## 0.3.1

- "Show launcher" shows or hides the launcher and nothing else. Before, hiding it also opened the panel and took away its close button; now the add key, and a button of the page's own, still open the panel. If the launcher is hidden and the keys are turned off on a page with no button of its own, the launcher shows anyway, so nobody is left without a way in.
- A page can open and shut the panel from its own button: send `crittable:toggle-panel`, `crittable:open-panel` or `crittable:close-panel` on `window` (`docs/reference.md`, "Your own button").
- `showLauncher: false` starts the launcher hidden, for such a page. A reader can turn it back on in the panel, and their choice wins.

## 0.3.0

- A name is who someone is now. Change yours and every note and reply you have written shows the new one, for everyone, straight away. On Persistable.js each person's name is one object in a new collection, `crittable-people`, matched to notes by the store's own record of who wrote what, so nobody can rename someone else. A name is saved only for someone who has written a note or reply, so a visitor who only reads leaves no name behind, and a made-up name is never saved. Notes written before keep the name they carry until their writer next loads the page. The Persistable.js Worker and its Supabase SQL do not change; the space just holds one more collection. Faces are coloured and lettered by name, so a rename recolours your earlier faces too. A store adapter of your own keeps the old behaviour until it adds `setName` (`spec/STORAGE.md`).
- A pin is no longer drawn over something that covers its element. On a page that stacks scenes in one place and swaps them (by clip-path, overflow or simply laying one over another), a note now shows only while its scene is showing; before, a note on the first scene stayed on screen over every later one. A covered pin's row says "Hidden on this page right now", as for any hidden element. Something see-through on top, such as a link stretched over a whole card to make it clickable, does not count as covering. A note on the page itself, or on an element with `pointer-events: none`, is drawn as before.
- In the list, the time sits on its own line under the writer's name, so a long name is no longer cut short and the time no longer wraps. A face's initials leave out a part of the name in brackets and anything that is not a letter ("Ben (Gavin's space)" is B, not "B(").
- Fixed: with "Show launcher" turned off, the tool failed to start on the next load (it tried to open the panel before the list was set up). It now starts with the launcher hidden, as it was left.

## 0.2.0

- `data-token-url`: on a site that already knows who its visitors are, the site's server can say which notes a visitor shares, what to call them, and whether they may write. Add `data-token-url="/api/token"` (an address on the page's own site) beside `data-backend="persistable"` and `data-url`. Each group the site keeps apart has its own notes, a visitor the site names is not asked for a name, and a visitor the site turns away keeps their notes in their own browser. It needs a Persistable.js 0.2.0 Worker with `TOKEN_SECRET` set; `backends/persistable/SETUP.md`, "By token".
- The Persistable.js client in `crittable/vendor/` is 0.2.0. Nothing changes for a page that does not use a token.

## 0.1.2

- A field grows with what is written in it (the new note, a reply, a note or reply being edited), up to about five lines, and scrolls past that. Before, it stayed one line tall and long words scrolled out of sight.

## 0.1.1

- On a touch device the search field's words no longer start under its magnifying glass, and the name field at the foot of the panel is 16px like the other fields, so a phone does not zoom the page when it is touched. Both came with the touch sizes in 0.1.0.

## 0.1.0 (first public version)

- Pin a note to any spot or to selected words; reply, resolve, search, sort; a panel of every note on the site.
- Shared notes through Persistable.js, on either of its stores (a Cloudflare Worker, or a Supabase project with `data-store="supabase"`), with a setup guide for a coding agent and a verify script.
- A store may mark a visitor read-only; with Persistable.js a public page carries a read key and invited people's links carry the key.
- What a shared store hands back is checked before use; a note that fails is left out, and one with only a bad place is kept and shown as a note that cannot be located.
- The host page is told when the shared store stops and starts answering (`crittable:store`).
- By keyboard: a note is placed with `C`, Tab to an element, Enter; a pin is moved with "Move pin" in its note's menu. The single-letter keys can be turned off in the More menu, and are left to the page's own widgets.
- The add key opens the panel as well as starting to place. The page is told how much room the panel takes (`--crittable-inset-left`, `--crittable-inset-right`, a `resize`), for layouts that padding cannot move.
- A reader the page has not named writes under a made-up name and can give their own at the foot of the panel, whatever the store.
- Notes written by strangers cannot take the page from its reader: one frame spends a few milliseconds at most looking for pins that have nowhere to sit.
