# Crittable.js reference

Settings, keys and behaviour in full. For what the tool adds to a host page, see [page-footprint.md](page-footprint.md).

## Including it

Copy `crittable/` next to your page and add one tag: `<script src="crittable/crittable.js"></script>`. The loader finds its own folder, loads `config.js`, `store.js` and `pinwall.js` from it, and the note tool attaches to the host page. Set `window.CRITTABLE_CONFIG` first to skip `config.js`, or use `data-config="url"` / `data-no-config` on the tag.

## Where it starts

The launcher starts in the bottom right corner and can be dragged anywhere; it remembers the corner it was left nearest and keeps clear of the panel. The panel starts shut. Set `panelOpen: true` in `CRITTABLE_CONFIG` to start with it open (not on a phone, where it would cover the page); after that the reader's own choice is remembered. `panelOpen: 'always'` opens it on every load, for a page whose point is to show the panel.

## Keys

The launcher opens the panel; "Add note" there starts placing. `C` opens the panel and starts placing (on a phone it only starts placing, since the panel would cover the page) and `C` again stops and shuts the panel, `Shift+C` hides the pins or shows them again, `J` / `K` step to the next / previous open note on the page, `Esc` backs out one level: a menu, a draft, an open note, placing, and last the panel. `Esc` only shuts the panel when focus is in the tool or on nothing, so it never takes the key from the page's own dialog or menu.

Everything can be done from the keyboard. To place a note, press `C`, move focus to the element with Tab, and press Enter. To move a pin, open its note, choose "Move pin" in the note's menu, and choose the new spot the same way (or click it). The single-letter keys can be turned off by the reader, with "Keyboard shortcuts" in the panel's More menu; they are also left alone while focus is in a field, a custom element, or a widget of the page's own that takes keys.

### Your own button

A page can open and shut the panel from a button of its own by sending an event on `window`:

```js
window.dispatchEvent(new Event('crittable:toggle-panel'));   // opens it when shut, closes it when open
window.dispatchEvent(new Event('crittable:open-panel'));
window.dispatchEvent(new Event('crittable:close-panel'));    // also stops placing a note
```

To hear when it opens or shuts (to keep the button's state), take `panel-opened` and `panel-closed` in `onEvent`. With a button of its own a page will usually want the launcher hidden: set `showLauncher: false`. "Show launcher" in the panel's menu shows or hides the launcher and nothing else: the add key and these events still open the panel. One case would leave a reader no way in, the launcher hidden and the keys turned off on a page with no button of its own, so then the launcher shows anyway. A page counts as having its own button once it sets `showLauncher: false` or sends one of these events.

Each key can be changed: `keys: { add: 'c', next: 'j', previous: 'k', back: 'Escape' }` in `CRITTABLE_CONFIG`. `Shift` with the `add` key is always the one that hides and shows the pins.

## Options

Every option is a key of `window.CRITTABLE_CONFIG` (set it before the script tag, or edit `crittable/config.js`). All are optional.

| Option | Default | What it does |
| --- | --- | --- |
| `productName` | `'Crittable.js'` | The name shown in the panel. |
| `sidebarTitle` | `'All notes'` | The panel's name for a screen reader. |
| `launcherLabel` | `'Notes'` | The launcher's label and tooltip. |
| `anonymousName` | `'Guest'` | The name shown for a stored note that has none. (A reader the page has not named writes under a made-up name, and can give their own at the foot of the panel.) |
| `maxNote` | `1000` | The most characters in a note. |
| `maxReply` | `500` | The most characters in a reply. |
| `keys` | `{ add: 'c', next: 'j', previous: 'k', back: 'Escape' }` | The keys ("Keys"). |
| `theme` | `'auto'` | `'light'`, `'dark'` or `'auto'` (follow the system). The reader can change it in the panel, and their choice is remembered and wins. |
| `panelOpen` | `false` | `true` or `'always'` ("Where it starts"). |
| `showLauncher` | `true` | `false` starts the launcher hidden, for a page with its own button ("Your own button"). The reader can turn it on in the panel, and their choice is remembered and wins. |
| `storagePrefix` | `'crittable'` | The start of every storage key the tool writes. |
| `storage` | not set | `'session'` keeps notes and settings for the tab only. |
| `tagName` | `'pin-note-board'` | The name of the tool's element. The element for a note being written is `<tagName>-editor`, and the flag on `window` is `'__'` and this name. |
| `gravatar` | `false` | Look up the person's Gravatar ("Who is commenting"). |
| `sharedAvatars` | `false` | On a shared store, show other people's avatar images too ("Who is commenting"). |
| `backend` | not set | A shared store (the README, "Sharing notes"). `data-backend` on the script tag sets it for you. |
| `onEvent` | does nothing | A function the tool calls with `{ type, … }` when something happens: `type` is `created`, `edited`, `replied`, `resolved`, `deleted`, `store`, `opened` (with `id`, whenever a note is opened), or `panel-opened` / `panel-closed` (with `side` and `inset`, the px the panel takes). An error it throws is ignored. |

`stateSheet` is also read: it is how `sample/states.html` draws the tool's states, and is not meant for a host page.

## Script tag attributes

All optional, all on the tool's own `<script>` tag.

| Attribute | What it does |
| --- | --- |
| `data-config="url"` | Load settings from this file in place of `config.js`. |
| `data-no-config` | Load no settings file. |
| `data-backend="persistable"` | Share notes through a store (the README, "Sharing notes"). The rest of this table only counts with it. |
| `data-url` | The store's address: the Worker's, or the Supabase project's. |
| `data-store` | Which Persistable.js store: the Worker unless set; `supabase` for a Supabase project. |
| `data-api-key` | With `data-store="supabase"`, the project's publishable key. |
| `data-key` | `link` keeps the notes among people who have the page's link; or a fixed key, for a page behind a sign-in. |
| `data-token-url` | An address on the page's own site that vouches for the visitor: it decides which notes they share, their name, and whether they may write. Not with `data-key` or `data-space`. |
| `data-space` | Which set of notes. The page's origin unless set. |
| `data-poll` | Milliseconds between asks, only while the store's live connection is down. 4000 unless set. |

## Pages that swap scenes

A pin is drawn only while its element can be seen. It is hidden when the element, or anything around it, is `display: none`, `visibility: hidden`, `opacity: 0`, or clipped away entirely by a `clip-path` (an `inset()` that meets itself, or a shape with no area), and when something else covers it at the pin's spot.

A page that stacks scenes in one place and swaps them should make a scene that is not showing one of those: `opacity: 0` or `visibility: hidden` is the surest, and a full `clip-path` works too. Being covered is found by asking the browser what a click at the pin's spot would reach, so it cannot see an element with `pointer-events: none`; give such a scene one of the styles above when it is not showing, and its pins hide with it.

### Bringing a note into sight

When a note is opened from anywhere but its own pin (its row in the list, `J` / `K`, or a link from another page), the tool first brings its element where it can be seen. Each step runs only if the one before has not done it:

1. **`hidden="until-found"` and `<details>`.** If the element is inside one, the tool does what the browser does for find-in-page: it fires `beforematch` on that element and removes the attribute (that attribute only, never a plain `hidden`), and opens a closed `<details>`. A page built this way needs nothing else, and gets find-in-page and anchor links too.
2. **The page.** The tool fires `crittable:reveal` on the element. It bubbles, so the code that owns a scene can listen on the scene's container. `event.detail` is `{ id, route }`. To show the element, call `event.waitUntil(promise)`: the note opens when the promise settles, or after two seconds, whichever is first, and opens even if the promise fails. Call `event.preventDefault()` instead if the element is shown at once. Either one tells the tool the page has handled it, and nothing below runs. It is fired on every such open, not only when the element looks out of sight, so a listener whose scene is already showing should simply return.

   ```js
   stage.addEventListener('crittable:reveal', event => {
     const scene = event.target.closest('.scene');
     if (scene && !scene.classList.contains('current')) event.waitUntil(showScene(scene));   // showScene returns a promise
   });
   ```
3. **Scrolling to it.** An element in the page's flow that is off screen is scrolled to.
4. **Scrolling back.** An element in a `position: fixed` layer that is out of sight cannot be scrolled to, so the page is scrolled back to where it was when the note was written, kept as a share of the page's scroll range. That brings back the scene on a page whose fixed stage follows its scroll. Notes written before 0.3.5 have no such place, and skip this step.

Then the note opens, and its pin is drawn on its spot whatever the steps managed.

An element that is not in the page at all (a row a virtualised list has not drawn, a section that renders later) cannot be asked about, so `crittable:reveal` is fired on the `document` instead, with the same `{ id, route }`. A page that can bring it back (scroll its list to the row, render the section) answers the same way, and the tool looks for the element again before the note opens. Unanswered, the note opens as a dialog that says why.

```js
document.addEventListener('crittable:reveal', event => {
  const row = rowForNote[event.detail.id];   // the page's own record of which row a note was left on
  if (row != null) { list.scrollToIndex(row); event.preventDefault(); }
});
```

## Going to a note on another page

Opening a note that lives on another page (from its row in the list) goes there and opens it. For a route of the same document (a hash route), the address changes and the note opens without a reload. For any other address the tool first fires `crittable:navigate` on the `document`, cancelable, with `{ id, route, url }`. A single-page app should answer it by routing there itself and calling `event.preventDefault()`: the page does not reload, and a host with no fallback for deep addresses (GitHub Pages, S3) is never asked for one. The note opens when the address changes. Unanswered, a route this page has already been on without loading (it got there with its own `pushState`) is gone back to the way Back goes: the tool pushes the address and fires `popstate`, which routers listen to. If nothing on the page changes in answer, the page does not route that way, and the tool loads the address. Any other address is loaded.

```js
document.addEventListener('crittable:navigate', event => {
  router.push(new URL(event.detail.url).pathname);   // your router's own navigation
  event.preventDefault();
});
```

Which notes belong to which page follows the address, however the page changes it: `history.pushState`, the Navigation API, or a router that kept its own copy of `pushState`. Two addresses are the same page when they differ only in `index.html` or `.html`, in the order of their query parameters, or in tracking parameters (`utm_…`, `fbclid`, `gclid` and the like). A plain `#section` link on a page routed by its hash keeps the route it is on.

## Dialogs, popovers and frames

A modal `<dialog>` or a popover is drawn above everything on the page, and a modal makes everything outside it inert. While one is open the tool moves its own elements inside it, and back out when it closes, so notes inside it can be placed, opened and answered, Escape closes a note and not the dialog, and opening a note does not close a popover.

A note can be left inside a same-origin `<iframe>` with the tool on the page around it: the frame's text is described in the frame's own document, and the pin follows the frame's scroll. A frame from another origin cannot be read, and stays one element of the page. A frame that loads its own copy of the tool is left to that copy.

## Links to one note

`Copy link to this note`, in a note's More options menu on a shared store, copies an address that opens that note: its page, then `crittablejs=<note id>` after the `#` (after the store's `k=…` when notes are kept among people with a link, and after a hash route as `#/route?crittablejs=…`). The part after the `#` never reaches the page's server. Opening it loads the page, takes the link out of the address, brings the note's element into sight as above, and opens the note on its pin. A note that is not there (deleted, or kept somewhere this visitor cannot read) is said in a banner. With notes kept only in the browser, the link opens the note only in that browser.

## Who is commenting

Set `window.CRITTABLE_USER = { id, name, avatar }` before the script tag. With a shared store that signs people in or gives each browser an identity (both shipped adapters do), the person's `id` comes from the store and replaces `CRITTABLE_USER.id`: the store decides who may edit a note, so its id is the one that counts. With the two shipped adapters the name and avatar stay yours. The one exception is `data-token-url`: when the site's token names the visitor and the page has not, that name is used, and the panel offers no field to change it. `avatar` is optional: an image URL the host page supplies (`https:`, `data:image/` or a relative path). Pins and threads show it in place of initials, and fall back to initials if it fails to load. On a shared store only your own image shows by default, because another person's image address is theirs to choose and loading it tells that address who is looking; set `sharedAvatars: true` only when the page itself supplies everyone's image, because with it on every reader's browser fetches whatever address each writer stored, including an address on your own site. The tool does not look avatars up anywhere itself unless you turn Gravatar on.

**Gravatar (off by default).** Set `gravatar: true` in `CRITTABLE_CONFIG` and give the person an `emailHash` (the SHA-256 hex of their trimmed, lower-cased address) or an `email`, which is hashed in the browser. Only the hash is kept with the note, never the address. It is opt-in because a browser that shows the image requests it from gravatar.com, which tells a third party that the hash was seen on your page. On a shared store that is your own image only, unless `sharedAvatars` is on too. An explicit `avatar` always wins, and a person with no Gravatar keeps their initials. The hash is not a secret: on a shared store it is kept with each note that person writes, every reader can read it, and anyone can hash a list of known addresses and see which one matches. Leave Gravatar off where the people commenting should not be identifiable by their address.

## Where notes are kept

Without a shared store, notes are kept in the browser's `localStorage` under the `storagePrefix` from `crittable/config.js`: there is no server and nothing is sent out. Set `storage: 'session'` to keep them for the tab only, which is what the landing page does. With a shared store they are sent to that store and to nowhere else. If `localStorage` is unavailable, the tool falls back to an in-memory copy for the session.

A note belongs to the page it was written on, and a page is its path and its query string (plus a hash route such as `#/settings`). So `/plan?tab=a` and `/plan?tab=b` are two pages, each with its own pins; a link with a tracking parameter added is a different page too. A trailing `index.html` is ignored.

## When the shared store is down

The tool tells the page, and the page decides. Listen for `crittable:store` on `window` (`event.detail.up` is `true` or `false`), or take `{ type: 'store', up }` in `onEvent`. It fires each time the answer changes; the tool reloads by itself when the store comes back. A page can show a line while it is down, wait, or do something else.
