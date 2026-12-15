# Datamine Integration

A build calculator is only as good as its data. That data usually comes from a datamine workspace produced by the `game-datamine` skill, conventionally named `_<acronym>_extract` and kept as a **sibling** to the calculator repo — never inside it. This file covers detecting an existing workspace, tapping into it cleanly, and what to do when none exists yet.

## Table of contents
- [The workspace convention](#the-workspace-convention)
- [Detecting an existing workspace](#detecting-an-existing-workspace)
- [Tapping in without polluting the repo](#tapping-in-without-polluting-the-repo)
- [When no data exists yet](#when-no-data-exists-yet)
- [The extract-vs-golden distinction](#the-extract-vs-golden-distinction)

## The workspace convention
```
projects/
├── _vs_extract/           # datamine workspace (sibling, NOT shipped)
│   ├── scripts/           # extraction / decompile / carve scripts
│   ├── out/               # raw dumps, decompiled source, full asset exports
│   └── *.md               # extraction notes, formula maps
└── vs-build-calc/         # the SPA repo (this skill's output)
    └── data/              # only the shipped subset lives here
```
The extract workspace holds everything — raw dumps, decompiled code, full asset exports, formula derivations. The calculator repo holds only the **subset the SPA consumes**. Keeping them separate is what lets the calculator repo stay small and Pages-deployable while the datamine stays as messy as it needs to be.

## Detecting an existing workspace
During pre-flight, look for a sibling `_<acronym>_extract` directory (or ask the user where their extract lives). If found:
- Read its notes/README and any formula maps to understand what's already been derived.
- Inventory what it produces: which scripts generate which outputs, and which of those outputs map to the calculator's data model.
- Note the commands to (re)generate data — these go into `WIKI_CONTEXT.md` so a future session can refresh the data without rediscovering the pipeline.

## Tapping in without polluting the repo
The calculator's build pipeline may read from the extract workspace, but the extract's raw contents must not end up tracked in the calculator repo. Two clean patterns:
1. **Copy the shipped subset in.** A small step in `build-data.mjs` (or a one-off) copies only the needed CSV/JSON and the icons the SPA uses from `../_<acronym>_extract/out/` into `data/` and `assets/`. The repo tracks only that subset.
2. **Reference by relative path at build time.** `build-data.mjs` reads directly from `../_<acronym>_extract/out/...`, transforms, and writes `data.js`. The raw files never enter the repo tree at all.

Either way, ensure `.gitignore` excludes anything that could sneak in (see below), and record the exact source→ship mapping in `WIKI_CONTEXT.md`.

### .gitignore essentials
```
# never ship the datamine or its byproducts
../_*_extract/          # (if ever nested; normally a sibling, so N/A)
*.log
node_modules/
# raw/intermediate data that isn't the shipped subset
data/_raw/
assets/_full_export/
```
The rule of thumb: **if the SPA doesn't load it at runtime, it doesn't belong in the repo.** Raw dumps, decompiled source, and full asset exports stay in the extract workspace.

## When no data exists yet
If there's no `_<acronym>_extract` and the game hasn't been datamined, the calculator has nothing to stand on. Don't fabricate data. Instead:
- Recommend running the **`game-datamine` skill** first to produce the extract workspace, then return here to scaffold the calculator against it.
- If the user has a partial data source (a wiki, a spreadsheet, a JSON they exported), that's a valid starting point — treat it as the source and note it in `WIKI_CONTEXT.md`. You can scaffold the skeleton with a small sample dataset so the P0 flow is testable, and mark "wire real data" as the top P1 backlog item.

## The extract-vs-golden distinction
Data pulled straight from a datamine is an **extract**, not a verified golden dataset. Extracts can carry disambiguation errors, mis-sized carves, or misattributed fields. Treat the shipped data as "extracted, not yet verified" until the user has confirmed specific values. Reference/golden CSVs get wired in later, during hardening — typically when the user drops in an annotated file they've checked by hand — not automatically during scaffolding. Record this status honestly in `Progress.md` (e.g. "data is raw extract, unverified") so nobody mistakes unverified numbers for ground truth.
