# Impeccable — workspace house rules

Vendored from `pbakaus/impeccable` (Apache 2.0, skill 4.13.1, engine 0.1.35, commit 9196bd7, 2026-12-08). The skill
files are unchanged except the `keywords:` line and Setup step 0 in `SKILL.md`. To upgrade: copy
`.claude/skills/impeccable/` from a fresh clone over this folder, re-add those two edits, update this line.

## Precedence
Workspace app rules (`python tools/ctx/ctx.py rules app`) and the project's own rules win over this skill wherever they
conflict. In particular:
- **A-mobile-first** — design at 390 px first; verify with `tools/app/shot.py` as well as `impeccable shot`.
- **A-sans-serif** — every face is sans-serif, numbers tabular-nums. `typeset` picks within sans faces only.
- **A-lean-selection** — no chip walls; a `<select>` is the default control, a 2-4 option segmented switch at most.
- **A-verb-actions** — every action is a verb ("Import a statement"); a list you add to, edit or remove from is
  "Manage <things>"; settings grouped by job with live state on the right, never bare noun links. Check it in every
  `critique` and `clarify`.
- **A-minimal-chrome** — no counts, feature explanations or descriptive sub-labels.
- **A-no-scroll-reset** — never jump scroll on selection or re-render.
- **G-consolidate** — shared controls live once (workspace app kit), never re-styled per screen.
- **Spec-driven projects** (e.g. Ledger) — a design direction is a `DECISIONS.md` entry before it is built; the skill's
  "finish the job" never overrides an approval gate.

## Which commands per kind of app
- **Game apps** (A-game-ui: the look is the game's own panels, fonts, colours): structure only — `critique`, `audit`,
  `distill`, `clarify`, `layout`, `adapt`, `harden`, `onboard`, `document`, `init`. Not `colorize`, `typeset`,
  `bolder`, `delight`, `overdrive`, `animate` beyond the game's own motion.
- **Original apps** (no game art, e.g. Ledger): every command. `PRODUCT.md` + `DESIGN.md` live in the project root.

## Where PRODUCT.md and DESIGN.md sit
They are two of a new app's intent docs, written with PRD / SPEC / PLAN / DECISIONS before any code: `tools/app/INTENT_DOCS.md`.

## Working pattern for a legacy refactor
1. `init` → `PRODUCT.md` (what the app is for, who, the main job of each screen).
2. `document` → `DESIGN.md` from the current code (the incumbent, before change).
3. `critique` + `audit` (+ `impeccable detect` on the app folder) → findings ranked P0-P3, reported to the user in plain
   language before anything is changed.
4. Refactor in small, approved passes; screenshot at phone width after each.

## Engine and telemetry
`scripts/impeccable` downloads a checksum-verified engine binary on first use (into Impeccable's own cache). Turn
telemetry off once per machine: `scripts/impeccable telemetry off` (or set `DO_NOT_TRACK=1`).
