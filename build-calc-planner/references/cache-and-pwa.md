# Cache management & PWA baseline

The house rule: **every scaffold is stale-proof by default (Tier 1), and installable on demand (Tier 2).** This is the concrete design behind that — read it before touching `sw.js`, `manifest.webmanifest`, the `?v=` stamping in `build-data.mjs`, or the registration block in `index.html`.

## The problem it solves

These calculators are static files on GitHub Pages, and the recurring pain is: *"I pushed an update but I keep having to hard-clear cache to see it."* That happens for one specific reason.

Content-hash `?v=<hash>` query-string busting on sub-resources (`data.js`, `app.js`, `styles.css`) is correct and necessary — a changed file becomes a new URL, so it can never be served stale. **But it cannot bust `index.html` itself.** The entry document is fetched by its plain URL (`/<repo>/`), so there is nowhere to hang a `?v=`. And:

- GitHub Pages serves `index.html` with `Cache-Control: max-age=600` (10 min) — **you cannot override response headers on Pages.**
- Browsers layer heuristic freshness and back/forward cache on top, often holding it much longer.
- A stale `index.html` points at the **old** `?v=` hashes → the browser serves the old `data.js?v=OLD` etc. from cache. **The whole hashing chain is defeated at the root.**

There is no header-only fix on Pages, and `<meta http-equiv="Cache-Control">` is ignored for the document by browsers and CDNs. The reliable fix is a service worker running **network-first for navigations**, so an online user always revalidates the HTML shell and gets fresh pointers. That is why the PWA service worker isn't optional polish — **it is the fix for the stale-update problem.**

## The two-tier model

| Tier | What ships | User-facing? | When |
|------|-----------|--------------|------|
| **Tier 1 — service worker** (`sw.js` + registration) | cache correctness, self-updating, offline | **No.** No install prompt, no manifest. Invisible. | **Always**, on every scaffold. |
| **Tier 2 — web app manifest** (`manifest.webmanifest` + `<link rel=manifest>` + icons) | installability: home-screen icon, standalone chrome | Passive install hint only, never forced | **Only when shipping the app to the user base.** |

Tier 1 and Tier 2 are fully decoupled. A service worker needs only HTTPS — no manifest, no icons, no install. The manifest is what makes a site *installable*, and it is purely additive: adding it later changes nothing about how the SW behaves. So the default scaffold is a **plain, self-updating, offline-capable website** with zero install UI, and "make it installable" is a deliberate one-file flip.

## Tier 1: the two complementary mechanisms

They are not redundant — each covers what the other cannot:

| Asset | Strategy | Why |
|-------|----------|-----|
| `index.html` (no hash possible) | **network-first** → `SHELL` cache | always get fresh pointers online; fall back to cached shell offline |
| `data.js?v=`, `app.js?v=`, `styles.css?v=`, icons/manifest | **cache-first** → `SHELL` cache + content hash (in `build-data.mjs`) | a new build = a new URL, so cache-first *can never* serve stale — and the multi-MB `data.js` isn't refetched every load |
| `assets/*` (sprites/art) | **cache-first** → `ASSETS` cache (stable name) + background precache | bulk art is kept in a cache NOT tied to `BUILD`, so a code deploy doesn't re-download it; the set is versioned internally by the precache-list hash |

The SW uses **two caches on purpose**: a `SHELL` cache versioned by the `BUILD` token (purged every deploy so nothing stale lingers) and a stable-named `ASSETS` cache for the art (so a code deploy doesn't nuke tens of MB of sprites). `activate` deletes any cache not in the keep-set.

### How it's wired in the skeleton

- **`build-data.mjs`** (cache-bust step, runs after writing `data.js`): stamps `?v=<md5-8>` onto each sub-resource ref in `index.html` (idempotent — updates in place, never double-appends), rotates the `const BUILD = "..."` token in `sw.js` from the combined bundle hash, and writes **`precache-list.json`** — every file under `assets/`, versioned by a hash of the sorted path list.
- **`sw.js`**: `install` → `skipWaiting()`; `activate` → delete every cache but `SHELL`+`ASSETS` and `clients.claim()`; `fetch` → network-first for navigations (SHELL), cache-first for `assets/*` (ASSETS) and other same-origin (SHELL), cross-origin (CDN/analytics) passed straight through, non-GET never touched. A `message` handler background-precaches the full asset set (see below).
- **`index.html`** registration: guarded by `location.protocol === "https:"`, so it activates **only on the live github.io deploy** — local and LAN previews over http behave exactly as before, with no dev-time cache surprises (this is also why offline only kicks in on the deployed site, which is where you want it). A one-shot `controllerchange` → `location.reload()` swaps a new deploy in seamlessly, and once the SW is ready the page posts `{type:"precache"}` to it.

### Full offline: background precache

Runtime caching only holds art the user has actually viewed, so airplane mode 404s anything unseen. To fix that, after the SW is ready the page signals it to **background-precache every asset** from `precache-list.json`, in chunks, tolerant of individual failures. It's idempotent — the SW records the list version in the `ASSETS` cache and exits early once that version is fully cached, so it's cheap on every subsequent load and only re-runs when the asset set changes. Result: open the app online once, and the whole thing (including art you never opened) works offline thereafter.

### Lifecycle choice: seamless reload vs. update toast

The skeleton uses `skipWaiting()` + `clients.claim()` + reload-on-`controllerchange` — a new version activates immediately and the page reloads once, invisibly. This is right for these calculators because assets are hash-versioned (no mismatched-pair risk) and the app state lives in localStorage (a reload doesn't lose the build). If a future tool has fragile in-progress UI state that a mid-session reload would wipe, switch to an **"Update available — reload" toast** instead: detect the waiting worker (`registration.waiting`) and let the user choose when to refresh.

### Known nuance

Cache-first is only stale-safe for assets whose URL changes with content. Sub-resources are hash-stamped, so they're safe. Loose files in `assets/` referenced by plain path are *not* hash-stamped and live in the stable-named `ASSETS` cache — if one is replaced **in place** without a filename change, a client can serve the old copy until the precache-list version rotates. That version is a hash of the asset *path list*, so it changes when files are added/removed/renamed but **not** when a file's bytes change under the same name. In practice these projects rename or re-key assets when content changes (and the hygiene guardrails catch dangling paths), so this is rarely hit — but if you ever replace an art file in place with no path change, rename it (or bump the `ASSETS` cache name) so clients refetch.

## Mobile chrome: safe-area and the Back button

Two mobile-only concerns the skeleton handles so installed calculators feel native:

**Safe-area (notch / system bars).** `index.html` sets `viewport-fit=cover` so the app draws edge-to-edge under the status bar and Android nav bar; the CSS then pays that back with `env(safe-area-inset-*)` padding (`env()` is `0` where there's no inset, so desktop is untouched). The full-screen mobile overlay uses `100dvh` with **no border**, its header adds `safe-area-inset-top` and its footer adds `safe-area-inset-bottom` — so the footer background sits flush with the screen bottom while the buttons stay above the nav bar (without this the footer reads as a bar floating above the nav buttons). The base build view pads its header top and its scroll region bottom the same way.

**Layer-aware Back button.** In an installed PWA the Android/browser Back button would otherwise exit the app. The skeleton makes it close overlays first, one layer at a time, and only exit from the bare planner — with a "press Back again to exit" guard. The mechanism (in `app.js`): keep synthetic `history` entries whose **depth mirrors the overlay stack** — one per open layer (selector, and a detail stacked above it), plus one exit sentinel when running standalone. Each Back consumes one entry; the handler closes the top layer (detail before selector), and only at depth-zero-plus-standalone does the exit guard fire (first press: toast + restore the sentinel; second press within 2s: real exit). Depth is reconciled on overlay open/close via a microtask (coalescing synchronous close→open transitions), and UI closes are unwound one entry at a time.

- **Why depth, not a single flag:** a lone "is an overlay open" boolean can't tell one stacked layer from two — after Back closes the detail it can't know a selector is still beneath it, so the next Back wrongly exits. One real history entry *per layer* makes Back genuinely layer-aware and robust on-device (no reliance on re-parking a shared entry between presses).
- **Browser tabs are never trapped:** with nothing open in a plain tab, depth is zero (no sentinel unless standalone), so Back leaves the site naturally — critical for a fresh tab with no prior history.
- **Standalone detection:** `matchMedia("(display-mode: standalone)")` or iOS `navigator.standalone`. The exit-guard and sentinel only apply when installed.

## Tier 2: activating installability (only when shipping to the user base)

Mirrors the analytics-activation pattern (inert during scaffolding, flipped on at public release). To enable:

1. Uncomment the `<link rel="manifest">` and `<meta name="theme-color">` in `index.html`.
2. Replace the placeholders in `manifest.webmanifest` (`<GameName>`, colors) and set `start_url`/`scope` if the repo isn't served from root.
3. Drop real icons into `assets/`: at minimum `icon-192.png`, `icon-512.png`, and a `512×512` maskable variant. Match the game's palette.
4. Optionally wire a custom install button via the `beforeinstallprompt` event — but usually leave the browser's passive hint to do the work. Install is never forced; iOS is always a manual "Add to Home Screen" from the Share menu regardless.

Nothing about Tier 2 is required for the SW to work — it only adds the home-screen affordance.
