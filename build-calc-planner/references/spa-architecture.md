# SPA Architecture — Vanilla Stack Blueprint

The stack that has worked repeatedly for game build calculators: plain HTML/CSS/JS, data authored as CSV/JSON, bundled at build time into a `window.<ACRONYM>_DATA` global by a small `.mjs` script, served as static files on GitHub Pages. No framework, no runtime dependencies, no build server. This keeps the tool fast, deployable anywhere static, and trivial to reason about.

## Table of contents
- [Why vanilla](#why-vanilla)
- [File layout](#file-layout)
- [The data global convention](#the-data-global-convention)
- [Build pipeline (.mjs bundlers)](#build-pipeline-mjs-bundlers)
- [CSV data + bracket-aware parsing](#csv-data--bracket-aware-parsing)
- [localStorage persistence](#localstorage-persistence)
- [Mobile-first CSS](#mobile-first-css)
- [Local preview server](#local-preview-server)
- [GitHub Pages deploy](#github-pages-deploy)

## Why vanilla
A build calculator is mostly: render a selector, mutate a build object, recompute totals, persist. That doesn't need a framework, and frameworks add a build toolchain that fights GitHub Pages' static hosting. Vanilla JS with a compile-data-to-a-global step gives instant loads, zero deploy config, and a codebase a future session can read top-to-bottom.

## File layout
```
<acronym>-build-calc/
├── index.html            # single entry point; loads data.js then app.js
├── styles.css            # mobile-first, palette in CSS variables
├── app.js                # UI + build logic (selector → build → totals)
├── data.js               # GENERATED — do not edit by hand (window.<ACRONYM>_DATA)
├── build-data.mjs        # bundles data/*.csv|json → data.js, runs hygiene guardrails
├── data/                 # authored source data (CSV/JSON) — the shipped subset only
│   └── *.csv
├── assets/               # icons/images the SPA actually uses (shipped)
├── tools/
│   └── serve.mjs         # LAN preview server (start only when testing)
├── .gitignore
├── Progress.md           # cross-session backlog + status
├── SPEC_PLAN.md          # architecture + phased plan
├── WIKI_CONTEXT.md       # game context tree + datamine access notes
└── README.md
```
Keep generated artifacts (`data.js`) tracked so GitHub Pages serves them directly — but never hand-edit them; they're the output of `build-data.mjs`.

## The data global convention
`build-data.mjs` emits `data.js` as a single assignment to a namespaced global keyed by the game acronym:

```js
// data.js (generated)
window.VS_DATA = { weapons: [...], passives: [...], arcana: [...] };
```

`index.html` loads it before the app, so `app.js` reads `window.<ACRONYM>_DATA` synchronously with no fetch, no async, no CORS concerns on `file://` or Pages:

```html
<script src="data.js"></script>
<script src="app.js" defer></script>
```

Use the acronym consistently: global `window.<ACRONYM>_DATA`, localStorage prefix `<acronym>bc.` (e.g. `vsbc.builds`), and repo name `<acronym>-build-calc`. Consistency here is what makes multiple calculators feel like one family and keeps a returning session oriented.

## Build pipeline (.mjs bundlers)
`build-data.mjs` is a Node ESM script run with `node build-data.mjs`. Responsibilities:
1. Read authored data from `data/` (CSV and/or JSON).
2. Parse and normalize into the in-memory model.
3. **Run data-hygiene guardrails** (see `data-hygiene-guardrails.md`) — resolve every cross-reference and asset path; report anything dangling.
4. Serialize to `data.js` as `window.<ACRONYM>_DATA = <json>;`.

When a project grows a second concern (e.g. saved/shared builds), add a second bundler rather than overloading the first — the VS project split `build-data.mjs` (game data) from `build-builds.mjs` (`window.VS_BUILDS`). One bundler, one output global, one concern.

## CSV data + bracket-aware parsing
CSV is the authoring format of choice because it's diffable and easy to hand-edit, but game data often needs list-valued cells (an evolution taking multiple ingredients, a passive granting several stats). Use a **bracket-aware parser**: commas inside `[...]` are not field separators.

```
name,requires,grants
Death Spiral,[Axe,Candelabrador],[area:+10,damage:+5]
```

Gotcha worth remembering: an "expected N fields, got M" parser warning is very often a **missing trailing newline on the last row**, not a bracket problem — check EOF before chasing bracket bugs. Ship a real bracket-aware parser in the skeleton rather than a naive `split(',')`.

## localStorage persistence
Persist user state (current build, collection ownership, saved builds) under the `<acronym>bc.` prefix so multiple tools never collide:

```js
const KEY = 'vsbc.builds';
const load = () => JSON.parse(localStorage.getItem(KEY) || '[]');
const save = (v) => localStorage.setItem(KEY, JSON.stringify(v));
```

Version the schema when it can change (`{ schema: 2, builds: [...] }`) so old saved state can be migrated instead of silently breaking.

**Never reset scroll position on re-render.** Snapshot `scrollTop` before replacing DOM inside a scroll container and restore it after — jumping the user to the top on every click is a known, stated annoyance the maintainer never wants. The skeleton's `refreshOverlay` does this over an array of scrollers, and the build view preserves `.planning-main`. This is one facet of a larger house UI style (overlay-driven, statically-sized panels, mobile reflow, event delegation) documented in `references/ui-conventions.md` — read it alongside this file when building UI.

## Mobile-first CSS
Design and build for a phone screen first, then scale up with `min-width` media queries. Retrofitting mobile onto a desktop-first layout is painful and has bitten this project family before. Put the palette in CSS variables at `:root` so a new game's colors are a one-block change:

```css
:root {
  --bg: #1a1a2e;      /* game-specific palette */
  --border: #d4af37;
  --accent: #3a6ea5;
}
/* base styles target ~360px width */
@media (min-width: 720px) { /* scale up */ }
```

## Local preview server
`tools/serve.mjs` is a tiny static file server for LAN preview (so a phone on the same network can hit it for real mobile testing). Start it only while testing and stop it when done — don't leave a port open idle.

## GitHub Pages deploy
Because everything is static and `data.js` is committed, deploy is just: push to GitHub, enable Pages on the branch/`root`. No build action required. The skeleton `index.html` ships the Cloudflare Web Analytics beacon **commented out (inert) by default**; activate it only at actual public release by uncommenting the beacon and filling in the token — never leave it live during scaffolding or local preview. Reuse the shared `github.io` token across tools.
