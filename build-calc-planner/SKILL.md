---
name: build-calc-planner
keywords: [build calculator, build calc, build planner, talent planner, loadout planner, team planner, new calculator, scaffold a calculator]
description: Scaffolds a new game build-calculator SPA for GitHub Pages — spec plan, prioritized feature set, datamine/wiki context tree, cross-session Progress.md, and a runnable vanilla skeleton with data-hygiene guardrails in the build pipeline. Use this whenever the user wants to start a build calculator, build planner, talent/loadout/team planner, or any single-page tool for a game they have NOT scaffolded yet — even if they don't say the word "SPA" or "calculator" and just describe wanting a web tool to plan builds for some game.
---

# Build Calc Planner

## Overview
This skill stands up a brand-new game build-calculator SPA the way it's been done successfully before (Vampire Survivors, Time Break Chronicles, Monster Sanctuary). The output is twofold: a **planning package** (spec, prioritized features, game/datamine context tree, cross-session progress log) and a **runnable skeleton** (git-initialized, GitHub-Pages-ready vanilla SPA with baseline features and data-hygiene guardrails baked into the build pipeline).

**What we're actually building** (the north star behind every scaffold): a *comprehensive theorycraft planner and calculator* — an experimentation sandbox where players test builds, loadouts, and variants against a high-fidelity in-app simulation of the game's math, instead of grinding the same experiments in-game. A secondary goal is to steer good decisions by surfacing the shared associations between game elements (e.g. "this character benefits from feature Y, and this equipment also boosts Y"). P0 is just the runnable baseline; simulation fidelity and association-surfacing are the point the backlog builds toward. See `references/ui-conventions.md` for the full framing, and `references/trait-and-stat-conventions.md` for the concrete house style of the two things that carry association-surfacing: **trait associations** and **stat tables**.

The goal is to get from "I want a calculator for game X" to "a repo I can `git push` and immediately preview and extend" in one session — while capturing enough context that a *future* session can pick up where this one left off without re-deriving everything.

## Trigger Patterns
Intent phrases that should activate this skill:
- "Let's build a calculator for [game]"
- "Start a new build planner / loadout planner / team builder for [game]"
- "Scaffold a SPA for [game]"
- "I datamined [game], now I want a web tool to plan builds"
- "Set up a new GitHub Pages calculator project"

Also trigger on descriptions that clearly mean this even without the keywords — e.g. "I want a little website where I can pick talents and see the totals" for a game with no existing project.

## Context Mode
- **Mode Name**: "SPA Architect Mode"
- **Elevated Permissions**: Creates a new project directory, writes files, runs `git init`. May read a sibling `_<acronym>_extract` datamine workspace.
- **Safety Level**: Medium — creates files, a git repo, and (as the final step) a public GitHub Pages deployment of the new project; does not touch existing/unrelated projects unless asked.

## Prerequisites
- Node.js (for the `.mjs` build pipeline and `tools/serve.mjs` preview)
- `git` (for repo init and eventual GitHub Pages deploy)
- Optional but ideal: an existing datamine workspace (`_<acronym>_extract`) or a wiki/data source. If none exists and the user needs one, point them at the **`game-datamine` skill** first — see `references/datamine-integration.md`.

## Strict Protocol

### Step 1: Pre-Flight Checks
Before scaffolding anything, build a clear picture of what you're working with. Rushing to `git init` before you understand the data sources leads to a skeleton that doesn't match the game.

- [ ] **Identify the game and pick an acronym** (e.g. Vampire Survivors → `vs`, Time Break Chronicles → `tbc`). The acronym drives directory names, global variable names (`window.<ACRONYM>_DATA`), and localStorage keys (`<acronym>bc.*`).
- [ ] **Locate data sources.** Look for a sibling `_<acronym>_extract` datamine workspace, an existing wiki, or raw CSV/JSON the user already has. Read `references/datamine-integration.md` for how to detect and tap into these. If there's no data and the user needs a datamine, recommend the `game-datamine` skill before proceeding.
- [ ] **Confirm the project directory** with the user (default: a new sibling folder named `<acronym>-build-calc` or similar). Never scaffold into an existing populated directory without explicit confirmation.
- [ ] **Recall the user's standing conventions** (these are non-obvious and easy to miss): mobile-first on all projects; a **build-first, overlay-driven** UX (the home screen is the build; selection happens in statically-sized overlays; scroll never resets on re-render); a distinct color palette per game that matches the *game's* identity; localStorage for persistence; a `tools/serve.mjs` LAN preview; and a Cloudflare Web Analytics beacon that ships in `index.html` **commented out (inert) by default** and is activated *only at public release* — never live during scaffolding. The full house style is in `references/ui-conventions.md` — read it before designing the UI.

### Step 2: Intent Capture & Verification
Understand what the calculator actually needs to model, then get sign-off before writing files.

- [ ] Ask what **core mechanics** the calculator models (talents? weapons + evolutions? team formations? stat scaling?). This determines the data model.
- [ ] Frame it as a **theorycraft sandbox**: capture what "high-fidelity simulation" means for *this* game (which formulas/interactions must be reproduced faithfully so a computed result matches the game) and the key **element associations** worth surfacing (which choices synergize). These are the P1/P2 north star; keep P0 to a runnable baseline.
- [ ] Model the **traits/tags/affinities** that link elements as *structured data* from day one — a trait table (id, name, colour, icon) plus a `traits` list on each element — even if the synergy views (trait pages, cross-reference matrix) are P1. Read `references/trait-and-stat-conventions.md` before finalizing the data model: associations must be data, not prose, or the matrix can never be built without a rewrite. Note there whether conflicts ("bad for X") exist — they belong in a *separate* channel from associations.
- [ ] Ask for the **must-have baseline features** — the minimum set needed to use and test the tool (usually: a build area with slots, an overlay selector opened from a slot, and a live totals/summary readout).
- [ ] Confirm the **selection UX is overlay-based** (the house default per `references/ui-conventions.md`): build-first home screen, click a slot to open a statically-sized selector overlay, detail views stack above. This is assumed unless the user explicitly wants something else — flag it if they describe a non-overlay layout so it's a deliberate choice, not a drift.
- [ ] Draft a **prioritized feature list** (P0 = baseline/runnable, P1 = core value, P2 = nice-to-have) and play it back to the user.
- [ ] Present the plan: project directory, data sources found, data model sketch, P0/P1/P2 features. Ask: **"Does this match your intent? Should I scaffold it?"** Wait for explicit approval.

### Step 3: Execution — Planning Artifacts
Only after approval. Create the planning package first — it's cheap, it de-risks the build, and it's what survives across sessions. Read `references/planning-artifacts.md` for the full structure of each file.

**Workspace override (2026-12-09):** the planning package is the intent-doc set in `tools/app/INTENT_DOCS.md` (project CLAUDE.md working rules, PRD with requirement IDs + acceptance criteria, DECISIONS, SPEC, PLAN, PRODUCT.md + DESIGN.md), settled with the user before the skeleton; `Progress.md` / `WIKI_CONTEXT.md` below still apply where they add to it.


- [ ] `SPEC_PLAN.md` — architecture, data model, and the phased implementation plan with P0/P1/P2 prioritization.
- [ ] `WIKI_CONTEXT.md` — an LLM-oriented context tree of the game: key facts, the data model, **how to access and run the datamine scripts**, what each produces, and explicitly **what ships vs. what is `.gitignore`d** (anything not consumed by the SPA stays out of the repo).
- [ ] `Progress.md` — the cross-session backlog and status log. This is what a future session reads first to regain context. Seed it with the P0/P1/P2 backlog and a "current state" section.

### Step 4: Execution — Runnable Skeleton
Scaffold the vanilla SPA from the templates in `assets/skeleton/`. Read `references/spa-architecture.md` for the file layout, the `window.<ACRONYM>_DATA` global convention, CSV/JSON + bracket-aware parsing, localStorage patterns, and the mobile-first CSS baseline; read `references/ui-conventions.md` for the overlay system, static overlay sizing, the no-page-jump refresh, and the mobile reflow the skeleton already implements; read `references/trait-and-stat-conventions.md` for the trait-banner, stat-table, and cross-reference-matrix patterns the skeleton also ships.

- [ ] Copy and adapt the skeleton: `index.html`, `styles.css`, `app.js`, `build-data.mjs`, `sw.js`, `manifest.webmanifest`, `tools/serve.mjs`, `.gitignore`, `README.md`. The skeleton already ships the house UI patterns (build-first view, `#overlay-root` + `#detail-overlay-root` two-layer overlays, statically-sized panels, a `refreshOverlay` that preserves `scrollTop`, `overscroll-behavior: contain`, and a CSS-only mobile full-screen reflow) — **adapt these, don't strip them out.**
- [ ] **Bake in the cache + mobile-PWA baseline (Tier 1 — always).** Read `references/cache-and-pwa.md`. The skeleton ships all of this wired up; keep the `<ACRONYM>` in the SW cache names in sync and don't strip it out:
  - **Cache correctness** — `build-data.mjs` stamps content-hash `?v=` onto `index.html`'s sub-resource refs and rotates the `sw.js` build token; `sw.js` is network-first for navigations (a versioned `SHELL` cache) + cache-first for hashed assets; the SW registers **only on https** (local/LAN previews unaffected). This is what fixes the "stale `index.html`, must hard-refresh" problem — query-string busting alone can't, because the entry document can't carry a `?v=` and Pages gives no header control.
  - **Full offline** — `build-data.mjs` writes `precache-list.json`; the SW keeps art in a stable `ASSETS` cache and background-precaches the whole set on a page signal, so airplane mode works for *all* art, not just what was viewed. A code deploy doesn't re-download the art.
  - **Mobile chrome** — `viewport-fit=cover` + `env(safe-area-inset-*)` so overlays sit flush above the Android nav bar / under the notch; and a **layer-aware Back button** that closes overlays one stacked layer at a time and only exits from the bare planner, with a "press Back again to exit" guard when installed. (The depth-based history model matters: a single boolean can't distinguish one stacked overlay from two — see the reference.)
  - It's invisible (no install, no manifest). **Leave Tier 2 (the manifest / installability) inert** — it's a Step 5 deploy-time flip, only when shipping to the user base.
- [ ] Wire the **P0 baseline features** so the skeleton is immediately usable and testable (build slots → overlay selector → live totals). Don't build P1/P2 now; that's the backlog's job.
- [ ] Preserve the **trait & stat conventions** the skeleton already demonstrates — trait banners themed via `--aff-color`/`--aff-text` (data-driven colour, contrast-chosen text), a grid stat table with fixed Base…Total column semantics and the pos/neg/capped colour language, and a minimal trait×element cross-reference matrix (`references/trait-and-stat-conventions.md`). Adapt these to the game's traits/stats; don't strip them out or flatten the stat table back to a `key: value` list. The alignment/padding math and the "no cell shows two numbers" rule are load-bearing — honor them.
- [ ] Bake the **data-hygiene guardrails** into `build-data.mjs`. Read `references/data-hygiene-guardrails.md`. The build must detect unresolved references (dangling IDs, would-404 asset paths), emit a hygiene report, and fail or warn loudly rather than silently shipping broken references — a 404 icon or a dangling evolution target discovered by a user in production is exactly what these guardrails exist to prevent.
- [ ] Substitute the game's color palette into the CSS variables (ask if not already established).

### Step 5: Post-Flight — Verify & Hand Off
- [ ] Run the build pipeline (`node build-data.mjs`) and confirm the hygiene report is clean (or that any warnings are understood and recorded in `Progress.md`).
- [ ] Start `tools/serve.mjs`, confirm the skeleton loads and the P0 flow works end-to-end — click a slot → the selector overlay opens statically sized, pick an item, scroll and confirm the position holds, Confirm commits to the slot and totals update, Escape dismisses without committing — then **stop the server** (never leave a preview port open idle).
- [ ] `git init` and make an initial commit.
- [ ] **Deploy it live (the default end state):** activate the Cloudflare analytics beacon in `index.html` (uncomment + the shared `github.io` token), create the public repo matching the org/naming of the user's other calculators, push, enable Pages on the default branch/root, and poll the Pages URL until it responds (the build takes ~a minute). The Tier 1 service worker activates automatically here (it's https-gated) — the deployed site is self-updating and offline-capable out of the box.
- [ ] **Leave Tier 2 (installability) off unless the user is shipping the app to the user base.** A first Pages deploy is public, but making it an *installable* app (home-screen icon) is a separate, deliberate decision. Only when the user says they're ready to ship to players: activate the manifest per `references/cache-and-pwa.md` (uncomment the `<link rel="manifest">` + `theme-color` in `index.html`, fill the manifest placeholders, add real icons to `assets/`). Don't flip this on by default — a self-updating website is the standard end state; an installable app is opt-in.
- [ ] Report: files created, the **live Pages URL**, how to preview locally, and the top items in `Progress.md` so the next session knows where to start.

## Safety Rules
Non-negotiable constraints while this skill is active:
1. **Get scope approval before writing files.** Present the plan (directory, data model, feature priorities) and wait for a yes. Scaffolding is cheap to redo but annoying to clean up.
2. **Never scaffold over an existing populated directory** without explicit confirmation — you could clobber real work.
3. **Guardrails are not optional.** `build-data.mjs` must ship with unresolved-reference detection. A calculator that silently 404s on icons or points at dangling IDs erodes user trust; that's the whole reason these guardrails exist.
4. **Gitignore anything the SPA doesn't consume.** Raw datamine dumps, decompiled source, and intermediate extracts do not belong in the calculator repo. Only shipped data and code are tracked.
5. **Analytics ships inert during scaffolding, activated at deploy.** The skeleton `index.html` includes the Cloudflare Web Analytics beacon **commented out** while building/previewing; uncomment it and insert the shared `github.io` token as part of the Step 5 live deployment (the point at which the tool becomes public).
6. **Finish by deploying live to GitHub Pages.** The exercise's expected end state is a working public Pages URL, not a local repo — so after local verification, create the repo, push, enable Pages, and confirm the URL responds. (Scaffolding still requires the Step 2 plan approval; only the deploy step is automatic.)
7. **Stop preview servers when done.** Start `tools/serve.mjs` only to verify, then shut it down.
8. **Honor the house UI conventions as the strong default.** Build-first + overlay-driven selection, statically-sized overlays, and scroll-preserving re-renders (`references/ui-conventions.md`) are the default for every scaffold, not optional polish. Never ship a re-render that jumps scroll to the top, and never let an overlay resize as its content changes — these are stated, durable preferences. Likewise, never auto-focus a search/text input on touch (it forces the on-screen keyboard up uninvited), and size sprites to dominate their tile (~65%+ of the container) with a standard `aspect-ratio` frame so mixed-size sprites render uniformly. Deviate only if the user explicitly asks for a different UX, and call it out when you do.
9. **Cache correctness ships by default; installability does not.** Every scaffold ships the Tier 1 service worker + content-hash `?v=` stamping (`references/cache-and-pwa.md`) — this is not optional, because query-string busting alone can't keep `index.html` fresh on GitHub Pages and the result is the "must hard-refresh to see my update" bug. It's invisible (no install UI). Keep it wired: never remove the SW registration or the `build-data.mjs` cache-bust step, and keep the SW cache name's `<ACRONYM>` in sync. Tier 2 (the manifest / installability) ships **inert** and is activated only when the user is shipping the app to the user base — never flip it on by default.
10. **Honor the trait & stat conventions.** Traits/associations are **structured data, never prose**, coloured from the data via `--aff-color`/`--aff-text`; associations and conflicts are **separate channels**; stat tables are grids with fixed Base…Total column semantics where **no cell shows two numbers** (flat folds into Base for multiplicative stats); the cross-reference matrix excludes latent conditionals from Shared counts and omits `show_in_table:false` grouping parents. The alignment/padding math for trait containers is computed, not eyeballed. These are the design this skill exists to keep consistent across sessions (`references/trait-and-stat-conventions.md`) — don't drift from them.

## Reference Files
Read these as needed — each is loaded only when the relevant step calls for it (progressive disclosure):
- `references/spa-architecture.md` — the vanilla stack blueprint: file layout, `window.<ACRONYM>_DATA` globals, CSV/JSON + bracket-aware parsing, localStorage persistence, mobile-first CSS.
- `references/ui-conventions.md` — the house UI/interaction style: build-first layout, overlay-driven navigation, static overlay sizing, the no-page-jump `refreshOverlay` pattern, overscroll containment, mobile full-screen reflow (incl. no search auto-focus on touch), event delegation, sprite-dominant tile sizing with a standard aspect ratio, and interaction semantics (escape=dismiss, click-to-deselect). Read before designing any UI.
- `references/trait-and-stat-conventions.md` — the house style for **trait associations** (data-driven trait colours via `--aff-color`/`--aff-text`, the banner component, primary/ghost/conflict/conditional/cluster containers, alignment invariants, association-vs-conflict channel separation), **stat tables** (grid columns with fixed Base…Total semantics, the colour language, fold-flat-into-base, highlight stratification, capping), and the **cross-reference matrix** that binds them. Read before designing any trait UI, stat readout, or synergy view.
- `references/data-hygiene-guardrails.md` — `build-data.mjs` guardrail patterns: unresolved-reference detection, 404-risk asset checks, and the hygiene report format.
- `references/cache-and-pwa.md` — the cache-correctness + PWA baseline: why query-string busting can't keep `index.html` fresh on Pages, the Tier 1 service worker (network-first HTML + cache-first hashed assets) that fixes it, the `build-data.mjs` `?v=` stamping + SW build-token rotation, and the Tier 2 manifest (installability) that stays inert until shipping to the user base. Read before touching `sw.js`, `manifest.webmanifest`, the SW registration, or the cache-bust build step.
- `references/planning-artifacts.md` — the structure and templates for `SPEC_PLAN.md`, `WIKI_CONTEXT.md`, and `Progress.md`.
- `references/datamine-integration.md` — detecting and tapping into a `_<acronym>_extract` workspace, and bridging to the `game-datamine` skill when no data exists yet.

## Assets
- `assets/skeleton/` — the template files copied into a new project. Adapt placeholders (`<ACRONYM>`, `<GameName>`, palette variables) rather than writing from scratch.

## Notes
- This skill is for **starting new projects**, not editing existing calculators. If a project already exists for the game, don't re-scaffold — help extend it instead.
- The planning artifacts matter as much as the code. `Progress.md` and `WIKI_CONTEXT.md` are what let a later session resume without re-learning the game.
- Prefer adapting the skeleton templates over generating files from memory — the templates already encode conventions (mobile-first, globals, guardrails, build-first overlay UI, scroll preservation) that are easy to forget.
- The UI patterns in `references/ui-conventions.md` are the house style distilled from the shipped Vampire Survivors and Monster Sanctuary calculators — they exist because getting them wrong (page-jumping scroll, resizing overlays, desktop-first mobile) caused real, remembered pain. Treat them as defaults to honor, not suggestions to reconsider each time.
- The trait & stat patterns in `references/trait-and-stat-conventions.md` are likewise distilled from the shipped Vampire Survivors calculator, where the trait containers, stat-table columns, and cross-reference matrix were tuned over many sessions. They're the concrete form of this skill's association-surfacing goal — the reason a returning session can extend synergy views instead of re-deriving how traits and stats should look. Honor them; don't re-litigate the colour model, the column semantics, or the alignment math each time.
