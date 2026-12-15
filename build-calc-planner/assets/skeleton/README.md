# <GameName> Build Calculator

A single-page build calculator for <GameName>, hosted on GitHub Pages.
Vanilla HTML/CSS/JS — no framework, no build server. Data is authored as CSV,
compiled to `data.js` (a `window.<ACRONYM>_DATA` global) by `build-data.mjs`.

## Develop
```bash
node build-data.mjs          # compile data/*.csv -> data.js (runs hygiene guardrails)
node tools/serve.mjs         # preview at http://localhost:8080 (+ LAN URL for phone testing)
```
Stop the preview server (Ctrl+C) when you're done.

## Data pipeline
- Author data in `data/*.csv` (bracket-aware: list cells use `[a,b]`).
  - `data/items.csv` — the build elements, with `traits` (associations) and `conflicts`
    (separate channel) as list columns.
  - `data/traits.csv` — the trait records: `id, name, color, icon, blurb`. The `color`
    is the single source of truth for how each trait is themed everywhere it appears.
- `build-data.mjs` resolves every cross-reference and asset path — **including trait/conflict
  references** — prints a hygiene report, and **refuses to write `data.js` if anything is broken**.
- Run `node build-data.mjs --strict` before a release to promote warnings to errors.

## Trait & stat conventions
This skeleton demonstrates the house style (see the source's `trait-and-stat-conventions.md`):
traits are **data** coloured via `--aff-color`/`--aff-text`, stat readouts are **grid tables**
with fixed `Base…Total` columns (no cell shows two numbers), and the build view carries a
**trait×element cross-reference matrix** that surfaces which equipped pieces share a trait.
Adapt these to the game — don't flatten the stat table or hard-code trait colours.

## Cache & updates (PWA)
- **Tier 1 (always on):** `build-data.mjs` stamps `?v=<hash>` onto the `data.js`/
  `app.js`/`styles.css` refs in `index.html` and rotates the `sw.js` build token,
  and `sw.js` registers on the live https deploy (network-first for the HTML
  shell, cache-first for hashed assets). This keeps the deployed site
  self-updating — no more "hard-refresh to see my update" — and offline-capable,
  with no install prompt. The SW is **https-gated**, so local/LAN previews behave
  exactly as before. Keep the `ACRONYM` in the `sw.js` cache name in sync.
- **Tier 2 (opt-in):** installability (home-screen icon) via
  `manifest.webmanifest`. Ships inert — enable it only when shipping to the user
  base (uncomment the `<link rel="manifest">` + `theme-color` in `index.html`,
  fill the manifest placeholders, add real icons to `assets/`).

## Deploy (GitHub Pages)
1. `git push` to your repo.
2. Enable Pages on the branch, `/root`. No build action needed — it's all static.
3. (At public release only) uncomment the Cloudflare Web Analytics beacon in
   `index.html` and fill in the shared `github.io` token. It ships inert by
   default so scaffolds and local previews never fire analytics.

## Project docs
- `SPEC_PLAN.md` — architecture and the phased feature plan.
- `WIKI_CONTEXT.md` — game context + how to (re)generate data from the datamine.
- `Progress.md` — read this first when resuming: current state + backlog.
