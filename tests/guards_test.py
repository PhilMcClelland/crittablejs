"""Guards: the contributor router, raw colours in CSS, hand-rolled controls, and contrast of the documented role pairs.

Plain Python 3, no packages (D3: Crittable is build-free). Run: python3 tests/guards_test.py [repo root]
The optional root lets a guard be proved against a scratch copy with a planted violation.

Each allowlist entry is keyed by file and a snippet of the offending source (not a line number, so it survives edits
nearby) and gives its reason. An entry that no longer matches anything fails too, so the lists only shrink.
"""
import pathlib, re, subprocess, sys

ROOT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent
PW = "crittable/pinwall.js"
failures = []


def fail(guard, msg):
    failures.append(f"[{guard}] {msg}")


def read(rel):
    return (ROOT / rel).read_text()


def line_of(text, pos):
    return text.count("\n", 0, pos) + 1


def strip_comments(text, js):
    """Blank out /* */ comments (and // line comments in JS), keeping offsets so line numbers stay true."""
    blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))
    text = re.sub(r"/\*.*?\*/", blank, text, flags=re.S)
    text = re.sub(r"<!--.*?-->", blank, text, flags=re.S)
    if js:
        text = re.sub(r"(?m)^\s*//.*$", blank, text)
        text = re.sub(r"(?<=[;,{}()\]])\s*//[^\n'\"`]*$", blank, text, flags=re.M)
    return text


def check_allowlist(guard, allow, used):
    for key in allow:
        if key not in used:
            fail(guard, f"allowlist entry no longer matches anything, remove it: {key[0]}: {key[1]!r}")


# ---------------------------------------------------------------------------------------------------------------------
# 1. Contributor router: CLAUDE.md is the guide for anyone changing Crittable.js (AGENTS.md is for an adopter's agent).
# ---------------------------------------------------------------------------------------------------------------------
MAX_ROUTER_LINES = 60   # lowering it is fine; raising it is a decision, not a side effect
DONE_LINE = ("Work here is not done until these pass: `python3 smoke_test.py`, `python3 tests/guards_test.py`, and "
             "`PLAYWRIGHT_CORE=<path to playwright-core> node tests/browser_test.js`")


def router():
    g = "router"
    text = read("CLAUDE.md")
    n = len(text.rstrip("\n").splitlines())
    if n >= MAX_ROUTER_LINES:
        fail(g, f"CLAUDE.md is {n} lines; keep it under {MAX_ROUTER_LINES} and move detail into spec/")
    if DONE_LINE not in text:
        fail(g, "CLAUDE.md lost its 'not done until these pass' line")
    if "~/" in text or "/Users/" in text:
        fail(g, "CLAUDE.md must not point outside the repository")
    tracked = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True).stdout.split()
    for span in re.findall(r"`([^`]+)`", text):
        for tok in span.split():
            tok = tok.rstrip(".,;:)").split("?")[0]
            if any(c in tok for c in "<>$*=") or tok.startswith(("http", "-", "--")):
                continue   # placeholders (<Name>, <tmp>), variables, flags, and URLs
            if "/" in tok:
                if not (ROOT / tok).exists():
                    fail(g, f"CLAUDE.md names {tok}, which does not exist")
            elif re.fullmatch(r"[\w.-]+\.(md|js|mjs|py|html|css|json)", tok):
                if (ROOT / tok).exists():
                    continue
                hits = [t for t in tracked if t.rsplit("/", 1)[-1] == tok]
                if len(hits) != 1:
                    fail(g, f"CLAUDE.md names {tok}, which matches {len(hits)} files (needs exactly 1)")


# ---------------------------------------------------------------------------------------------------------------------
# 2. Role-token lint on CSS: colour comes from a --cm-* token, never a literal, outside the file that defines them.
# ---------------------------------------------------------------------------------------------------------------------
NAMED = ("aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood "
         "cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray "
         "darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen "
         "darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue "
         "firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew "
         "hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan "
         "lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray "
         "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue "
         "mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred "
         "midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid "
         "palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple "
         "rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue "
         "slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke "
         "yellow yellowgreen").split()
COLOUR_FN = r"(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*[\d.]"
# a named colour counts only where it is a CSS value (after a colon or as an SVG fill/stroke), so prose like "the yellow" is not one
NAMED_RX = r"(?:(?<=[:\s,])|(?<=%%3A)|(?<=[='\"]))(?:%s)(?=\s*[;}!\"')%%,]|\s*$)" % "|".join(NAMED)
COLOUR_RX = re.compile(r"#[0-9a-fA-F]{3,8}\b|" + COLOUR_FN + r"|" + NAMED_RX)

# Where colour is allowed to be written as a value, and why.
TOKEN_SOURCES = {
    PW + " (TOKENS/SCALE)": "the token definition itself: const TOKENS ... const vars",
    "site/tokens.css": "generated from TOKENS/SCALE by scripts/export_design_system.js (--check keeps it in step)",
    "design-system/project/tokens.json": "generated, as above",
}
# Product CSS: the tool's own stylesheets, the docs page, the sample pages, and the published design-system copy.
CSS_SCOPE = ["crittable/*.js", "crittable/backends/*.js", "index.html", "sample/*.html", "sample/*.js",
             "design-system/project/components/*.css", "design-system/project/components/*/*.html"]
# Not linted, and why.
CSS_EXCLUDED = {
    "crittable/vendor/": "unchanged copies of persistablejs code; changed there, never here",
    "tests/": "stand-in host pages and fixtures imitate other people's sites on purpose",
    "scripts/": "build scripts; they emit the token files and the docs-page mask, which are linted where they land",
    "dist/": "release copies of crittable/",
}
CSS_ALLOW = {
    ("sample/index.html", "--page-bg: #e8efe9"): "stand-in host page's own light palette, deliberately not the tool's tokens (its own comment says so)",
    ("sample/index.html", "--page-bg: #121a16"): "stand-in host page's own dark palette, as above",
    ("index.html", "fill:none;stroke:black"): "the docs-page ground is an SVG mask: only its alpha is used, and the ink is var(--cm-text)",
}
# A token read in JS and written into CSS as a literal bypasses var(--cm-*): it ignores the theme and host overrides.
BAKED_RX = re.compile(r"\b(?:TOKENS\s*(?:\.\s*(?:light|dark)|\[)|SCALE\s*\[\s*'(?!fast|medium|linger|instant|plant|mark-)[\w-]+'\s*\])")
# A line can be covered by more than one entry; every entry that names it counts as used.
BAKED_ALLOW = {
    (PW, "const CURSOR_FILL = TOKENS.light.accent"): "the aim cursor sits on the host page, which cannot see the tool's --cm-* variables, so its fill is baked; the accent is the same in both sets, so it needs no theme (decided 2026-12-21: page-level colours follow the host page)",
    (PW, "const pageText = 'html.pw-aim"): "the host page's sheet cannot see the tool's --cm-* variables: SCALE pin-ink (fixed in both themes) is baked into the aim cursor's stroke",
    (PW, "::highlight(pw-quote){background-color:'"): "the wash on quoted words and the selection while aiming are drawn by the host page's sheet, which cannot see the tool's --cm-* variables, so the halo is read from TOKENS directly; it follows the host page's ground, light or dark (spec/DECISIONS.md, 'Whose theme does the wash on quoted words follow?'). Matches wherever that rule is built: the page sheet before that change, washText after it",
}


def token_values():
    src = read(PW)
    blk = src[src.index("const TOKENS = {"):src.index("const vars")]
    vals = {}
    for k, v in re.findall(r"'?([\w-]+)'?: '([^']*)'", blk):
        vals.setdefault(v.lower().replace(" ", ""), []).append(k)
    return vals


def css_lint():
    g = "css-token"
    vals = token_values()
    used, used_baked = set(), set()
    files = sorted({p for pat in CSS_SCOPE for p in ROOT.glob(pat) if p.is_file()})
    for p in files:
        rel = p.relative_to(ROOT).as_posix()
        raw = p.read_text()
        js = p.suffix in (".js", ".mjs")
        text = strip_comments(raw, js)
        if rel == PW:   # the definition block is where colour literals belong
            a, b = text.index("const TOKENS = {"), text.index("const vars")
            text = text[:a] + re.sub(r"[^\n]", " ", text[a:b]) + text[b:]
        elif p.suffix == ".html":   # in a page only <style> and style="" are CSS; the rest is words
            keep = [(m.start(1), m.end(1)) for m in re.finditer(r"<style[^>]*>(.*?)</style>", text, re.S)]
            keep += [(m.start(1), m.end(1)) for m in re.finditer(r"\bstyle=\"([^\"]*)\"", text)]
            text = "".join(c if c == "\n" or any(s <= i < e for s, e in keep) else " " for i, c in enumerate(text))
        for m in COLOUR_RX.finditer(text):
            src_line = raw.splitlines()[line_of(raw, m.start()) - 1]
            key = next((k for k in CSS_ALLOW if k[0] == rel and k[1] in src_line), None)
            if key:
                used.add(key)
                continue
            lit = m.group(0)
            full = re.match(r"(?:rgba?|hsla?)\([^)]*\)", text[m.start():])
            norm = (full.group(0) if full else lit).lower().replace(" ", "")
            if re.fullmatch(r"#[0-9a-f]{3}", norm):
                norm = "#" + "".join(ch * 2 for ch in norm[1:])
            names = vals.get(norm) or vals.get({"white": "#ffffff", "black": "#000000"}.get(norm, ""))
            hint = (("use var(--cm-%s)" % names[0]) if len(names) == 1 else "use the role token for it; this value is " + ", ".join("--cm-" + n for n in names) + " (pick by role, spec/DESIGN.md section 1)") if names else "use a --cm-* role token (TOKENS/SCALE in crittable/pinwall.js, roles in spec/DESIGN.md section 1)"
            fail(g, f"{rel}:{line_of(raw, m.start())}: raw colour {lit!r}; {hint}")
        if js:
            for m in BAKED_RX.finditer(text):
                ln = raw.splitlines()[line_of(raw, m.start()) - 1]
                if re.search(r"vars\(TOKENS\.(light|dark)\)|vars\(SCALE\)|msOf|parseFloat\(SCALE", ln):
                    continue   # the :host emission of every token, and motion durations read as numbers
                keys = [k for k in BAKED_ALLOW if k[0] == rel and k[1] in ln]
                if keys:
                    used_baked.update(keys)
                    continue
                fail(g, f"{rel}:{line_of(raw, m.start())}: token value baked into CSS ({m.group(0)}); write var(--cm-<name>) so it follows the theme and host overrides")
    check_allowlist(g, CSS_ALLOW, used)
    check_allowlist(g, BAKED_ALLOW, used_baked)


# ---------------------------------------------------------------------------------------------------------------------
# 3. Raw-control lint: Crittable's controls are native <button>s built by build()/iconBtn() with a class from its set.
#    It has no tooltip component; title= is its tooltip, so title= is not linted.
# ---------------------------------------------------------------------------------------------------------------------
CONTROL_SCOPE = ["crittable/*.js", "crittable/backends/*.js", "sample/states.js"]
BUTTON_CLASSES = {"btn", "quiet", "link", "tb", "icb", "send", "pin", "tick", "pick"}   # spec/DESIGN.md section 3
CONTROL_ALLOW = {
    (PW, "build('button', { type: 'button', text: 'Undo'"): "the toast's Undo, styled as `.toast button` (the toast is one fixed part on the host page)",
    (PW, "const pinTool = build('button', { type: 'button', 'aria-label': OPTS.launcherLabel"): "the launcher, styled as `.dock button` (it is the mark)",
    (PW, "shell.addEventListener('click'"): "the preview bubble grows into the thread on a click; a pointer shortcut only, the pin <button> is the keyboard path",
}


def object_arg(text, i):
    """The {...} literal starting at text[i], brace-matched (quotes respected)."""
    depth, q, esc = 0, None, False
    for j in range(i, len(text)):
        c = text[j]
        if esc:
            esc = False
        elif q:
            if c == "\\":
                esc = True
            elif c == q:
                q = None
        elif c in "'\"`":
            q = c
        elif c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
            if depth == 0:
                return text[i:j + 1]
    return text[i:]


def control_lint():
    g = "raw-control"
    used = set()
    files = sorted({p for pat in CONTROL_SCOPE for p in ROOT.glob(pat) if p.is_file()})
    for p in files:
        rel = p.relative_to(ROOT).as_posix()
        raw = p.read_text()
        text = strip_comments(raw, True)
        lines = raw.splitlines()

        def report(pos, msg):
            ln = lines[line_of(raw, pos) - 1]
            key = next((k for k in CONTROL_ALLOW if k[0] == rel and k[1] in ln), None)
            if key:
                used.add(key)
            else:
                fail(g, f"{rel}:{line_of(raw, pos)}: {msg}")

        built = {}   # variable -> tag it was built as
        for m in re.finditer(r"\b(\w+)\s*=\s*(?:build\('(\w+)'|(iconBtn)\()", text):
            built[m.group(1)] = m.group(2) or "button"
        for m in re.finditer(r"\bbuild\('(\w+)'\s*,\s*(?=\{)", text):
            tag, obj = m.group(1), object_arg(text, m.end())
            if tag == "dialog":
                report(m.start(), "raw <dialog>; use the thread card (buildThread: a .card.thread with role=dialog, Escape handled by the tool's ladder)")
            if tag not in ("button", "a", "input", "textarea", "select", "label") and re.search(r"\bon\s*:\s*\{[^}]*\bclick\b", obj):
                report(m.start(), f"clickable <{tag}>; use build('button', {{ type: 'button', class: <one of {sorted(BUTTON_CLASSES)}> }}) or iconBtn()")
            if tag == "button":
                cls = re.search(r"\bclass\s*:\s*'([^']*)'", obj)
                role = re.search(r"\brole\s*:\s*'menuitem", obj)
                classes = set(cls.group(1).split()) if cls else set()
                if not role and not classes & BUTTON_CLASSES:
                    report(m.start(), f"button with none of the product's classes; use iconBtn() for an icon, or class .btn (primary), .quiet, .link or .tb")
                after = text[m.end() + len(obj):m.end() + len(obj) + 40]
                if re.match(r"\s*\)\s*,\s*icon\(|\s*,\s*icon\([^)]*\)\s*\)", after) and not classes & {"icb", "send", "tick"}:
                    report(m.start(), "icon-only button built by hand; use iconBtn(name, attrs)")
            if tag == "input" and re.search(r"type\s*:\s*'(checkbox|radio)'", obj):
                head = text[max(0, m.start() - 160):m.start()]
                if not re.search(r"const (check|radio) = \([^)]*\) => item\('menuitem(checkbox|radio)',\s*$", head):
                    report(m.start(), "hand-made checkbox or radio; use check() or radio(), the menu rows built on item()")
        for m in re.finditer(r"\b(\w+)\.(?:addEventListener\('click'|onclick\s*=)", text):
            var = m.group(1)
            if var in ("document", "window", "d", "doc"):
                continue   # page- and frame-level capture while placing a pin, not a control
            if var in built and built[var] != "button":   # variables of unknown origin (a menu's trigger list) are not judged
                report(m.start(), f"click handler on {var!r}, which is not built as a button; use build('button', ...) or iconBtn()")
        for m in re.finditer(r"(?<![\w.])(?:window\.)?(alert|confirm|prompt)\(", text):
            report(m.start(), f"native {m.group(1)}(); say it in the tool: the toast (toastEl), the in-card Keep/Delete confirm, or announce()")
    check_allowlist(g, CONTROL_ALLOW, used)


# ---------------------------------------------------------------------------------------------------------------------
# 4. Contrast of the role pairs spec/DESIGN.md and design-system/project/README.md define, beyond the ones smoke_test.py
#    already checks (the text ladder on every surface, semantic text, on-accent/on-err/on-done, faces, focus, border-emph).
#    4.5:1 for text, 3:1 for icons, edges of controls, and other UI. Values come from TOKENS/SCALE; nothing is retuned here.
# ---------------------------------------------------------------------------------------------------------------------
def parse_tokens(src):
    blk = src[src.index("const TOKENS = {"):src.index("const SCALE")]
    out = {}
    for th in ("light", "dark"):
        part = blk[blk.index(th + ": {"):]
        part = part[:part.index("}")]
        out[th] = {k.strip("'"): v for k, v in re.findall(r"('?[\w-]+'?): '([^']*)'", part)}
    sc = src[src.index("const SCALE = {"):src.index("const vars")]
    out["scale"] = {k.strip("'"): v for k, v in re.findall(r"('?[\w-]+'?): '([^']*)'", sc)}
    return out


def rgba(c):
    if c == "transparent":
        return [0, 0, 0, 0.0]
    if c.startswith("#"):
        return [int(c[i:i + 2], 16) for i in (1, 3, 5)] + [1.0]
    m = re.match(r"rgba\((\d+),(\d+),(\d+),([\d.]+)\)", c)
    return [int(m[1]), int(m[2]), int(m[3]), float(m[4])]


def over(top, bot, alpha=1.0):
    t, b = rgba(top), rgba(bot)
    a = t[3] * alpha
    return "#%02x%02x%02x" % tuple(round(t[i] * a + b[i] * (1 - a)) for i in range(3))


def lum(c):
    f = lambda v: v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = (f(v / 255) for v in rgba(c)[:3])
    return .2126 * r + .7152 * g + .0722 * b


def ratio(a, b):
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + .05) / (y + .05)


MUTED = 0.68        # ROW.OtherPage / ROW.Lost: content at .68 (spec/DESIGN.md, ROW table)
FAINT_TOUCH = 0.7   # the row's unread and resolve toggles where there is no hover: "always shown, faint" (pinwall.js, @media (hover:none) .tick)
FAINT_PHONE = 0.7   # the same toggles at phone size (pinwall.js, @media (pointer:coarse) .tick)
# The .68 mute is on ROW.OtherPage and ROW.Lost, and it is deliberate: "mute should mean something is wrong or elsewhere"
# (DECISIONS.md, off-screen rows, 2026-11-17); DEC_270 then kept the muted rows under the minimums on purpose. Its text names
# "read and resolved rows", and its reason ("what has been dealt with") fits those rather than OtherPage and Lost, so the
# ROW table and the 2026-11-17 decision are cited with it.
DEC_270 = "spec/DECISIONS.md, 'Are the muted rows and the soft field edges in dark retuned to the contrast minimums?' (2026-11-24, keep)"
MUTED_ROWS = ("accepted: spec/DESIGN.md:188,190 (ROW.OtherPage 'content at .68 opacity', ROW.Lost 'same mute'); "
              "spec/DECISIONS.md:66-71 (2026-11-17: mute means wrong or elsewhere); spec/DECISIONS.md:270-274, " + DEC_270)
# control-edge in dark edges fields and the unfilled .tb (Resolve) alike; DESIGN.md says so and calls it soft in dark on purpose.
SOFT_EDGE = "accepted: spec/DESIGN.md:33 (control-edge: 'the edge of a field or an unfilled button ... soft in dark'); spec/DECISIONS.md:270-274, " + DEC_270
# name -> (source, baseline ratio). A pair under its minimum fails unless listed here, and fails anyway if it drops below
# its baseline. An entry whose pair now passes, or no longer exists, fails too: remove it.
# The faint row toggles (found 2026-12-19) are controls, which DEC_270 says meet the minimums, so they were fixed, not accepted.
ACCEPTED = {
    "light: muted row text-body on base": (MUTED_ROWS, 4.07),
    "light: muted row text-body on hover/base": (MUTED_ROWS, 3.88),
    "light: muted row face-0-ink on face-0": (MUTED_ROWS, 3.22),
    "light: muted row face-1-ink on face-1": (MUTED_ROWS, 3.35),
    "light: muted row face-2-ink on face-2": (MUTED_ROWS, 3.24),
    "light: muted row face-3-ink on face-3": (MUTED_ROWS, 3.16),
    "light: muted row face-4-ink on face-4": (MUTED_ROWS, 3.31),
    "light: muted row face-5-ink on face-5": (MUTED_ROWS, 3.36),
    "dark: control-edge on input": (SOFT_EDGE, 1.4),
    "dark: control-edge on raised": (SOFT_EDGE, 1.5),
    "dark: control-edge on base": (SOFT_EDGE, 1.44),
    "dark: control-edge on overlay": (SOFT_EDGE, 1.46),
}
# Pairs left out on purpose (WCAG exempts them, or what is behind them is not ours):
EXEMPT = {
    "disabled controls (.tb/.icb/menu at .4/.45, send-off-ink on send-off)": "WCAG 1.4.3 and 1.4.11 exempt inactive controls",
    "PIN.Muted at .72": "a pin sits on the host page, whose colour we do not know",
    "card-edge, border, border-hair": "structure, not a control; a card is found by its content (DESIGN.md: structure stays pale)",
}


def contrast():
    g = "contrast"
    T = parse_tokens(read(PW))
    S = T["scale"]
    pairs = []   # (name, ratio, minimum)
    for th in ("light", "dark"):
        t = T[th]
        hover_base = over(t["hover"], t["base"])
        sel_base = over(t["selected"], t["base"])
        # the edge of a field or an unfilled button against what is inside and around it (UI, 3:1)
        for bg in ("input", "raised", "base", "overlay"):
            pairs.append((f"{th}: control-edge on {bg}", ratio(over(t["control-edge"], t[bg]), t[bg]), 3))
        # an accent fill must hold its shape: by its edge where it has one (light), else by the fill itself (dark)
        for bg in ("raised", "base", "overlay"):
            edge = t["accent-edge"] if rgba(t["accent-edge"])[3] > 0 else t["accent"]
            pairs.append((f"{th}: accent edge-or-fill on {bg}", ratio(over(edge, t[bg]), t[bg]), 3))
        # list rows sit on the panel (base): resolved text, reply count and unread dot on hover and selected washes
        for wash, bg in (("hover", hover_base), ("selected", sel_base)):
            for fg in ("text-meta", "text-body", "text-author", "text"):
                pairs.append((f"{th}: {fg} on {wash}/base", ratio(t[fg], bg), 4.5))
            pairs.append((f"{th}: accent-ink on {wash}/base", ratio(t["accent-ink"], bg), 4.5))
        # ROW.OtherPage and ROW.Lost: content at .68 over the panel
        for fg in ("text", "text-author", "text-body", "accent-ink"):
            for wash, bg in (("base", t["base"]), ("hover/base", hover_base)):
                pairs.append((f"{th}: muted row {fg} on {wash}", ratio(over(t[fg], bg, MUTED), bg), 4.5))
        for k in t:
            if re.fullmatch(r"face-\d", k):
                # opacity on the face as a group: the disc and its initials each composite over the panel at .68
                face = over(t[k], t["base"], MUTED)
                pairs.append((f"{th}: muted row {k}-ink on {k}", ratio(over(t[k + "-ink"], t["base"], MUTED), face), 4.5))
        # the row's unread and resolve toggles (icons, 3:1) at rest where there is no hover
        for name, a in (("touch", FAINT_TOUCH), ("phone", FAINT_PHONE)):
            pairs.append((f"{th}: faint row toggle ({name}) text-meta on base", ratio(over(t["text-meta"], t["base"], a), t["base"]), 3))
        # a resolved toggle: the tick on its done disc (icon) and the disc against the panel
        pairs.append((f"{th}: done disc on base", ratio(t["done"], t["base"]), 3))
        # SIDEBAR.Adding: Add note while on is a solid text fill on the panel (UI, 3:1), its label and icon in base on it (4.5:1); hovered, text-author
        for fill in ("text", "text-author"):
            pairs.append((f"{th}: pressed Add note fill {fill} on base", ratio(t[fill], t["base"]), 3))
            pairs.append((f"{th}: pressed Add note label base on {fill}", ratio(t["base"], t[fill]), 4.5))
        # the icon buttons' glyph (.icb, text-meta) on the surfaces they sit on
        for bg in ("raised", "base", "overlay"):
            pairs.append((f"{th}: icon glyph text-meta on {bg}", ratio(t["text-meta"], t[bg]), 3))
    # fixed parts on the host page (rule 3), the same in both themes
    pairs.append(("fixed: pin-ink on pin-paper", ratio(S["pin-ink"], S["pin-paper"]), 4.5))
    pairs.append(("fixed: pin-ink on accent (launcher eyes)", ratio(S["pin-ink"], T["light"]["accent"]), 3))
    seen = set()
    for name, r, minimum in pairs:
        acc = ACCEPTED.get(name)
        if r >= minimum:
            if acc:
                fail(g, f"{name} = {r:.2f}:1 now passes; remove it from ACCEPTED")
                seen.add(name)
            continue
        if not acc:
            fail(g, f"{name} = {r:.2f}:1, needs {minimum}:1 [new]; fix the token, or record the decision and add it to ACCEPTED with its source")
            continue
        seen.add(name)
        if round(r, 2) < acc[1]:
            fail(g, f"{name} = {r:.2f}:1, below its accepted baseline {acc[1]}:1 ({acc[0]})")
    for name in ACCEPTED:
        if name not in seen and name not in {p[0] for p in pairs}:
            fail(g, f"ACCEPTED names {name!r}, which is no longer computed; remove it")
    return pairs


if __name__ == "__main__":
    router()
    css_lint()
    control_lint()
    contrast()
    if failures:
        print("guards failed (%d):\n  " % len(failures) + "\n  ".join(failures))
        sys.exit(1)
    print("guards ok: router, css-token (%d allowed, %d baked allowed), raw-control (%d allowed), contrast (%d accepted)"
          % (len(CSS_ALLOW), len(BAKED_ALLOW), len(CONTROL_ALLOW), len(ACCEPTED)))
