# Data Hygiene Guardrails

The single most damaging class of bug in a data-driven calculator is the **silent broken reference**: an item that points at an evolution target that doesn't exist, an icon path that 404s in production, a passive that grants a stat the engine never reads. These don't crash the build — they just quietly ship, and a user finds them. `build-data.mjs` must catch them at build time and refuse to pretend everything is fine.

## Table of contents
- [Principle](#principle)
- [What counts as an unresolved reference](#what-counts-as-an-unresolved-reference)
- [Guardrail checks to implement](#guardrail-checks-to-implement)
- [The hygiene report](#the-hygiene-report)
- [Fail vs. warn policy](#fail-vs-warn-policy)
- [Reference implementation sketch](#reference-implementation-sketch)

## Principle
Every cross-reference and every asset path in the data must **resolve to something real** before it can ship. The build is the last place this is cheap to catch. Detecting a dangling reference here costs a build-log line; detecting it in production costs user trust and a debugging session with no stack trace.

## What counts as an unresolved reference
- **Dangling ID** — a field references another record by id/name that isn't in the dataset (evolution `requires: [Axe]` but no `Axe` exists; a build referencing a deleted item). **Trait/association references count here**: an element's `traits: [Fortune]` must resolve to a real trait record, or the association — and everything downstream (trait pages, the cross-reference matrix) — is silently broken. See `references/trait-and-stat-conventions.md`; keep the `conflict` channel separate from the `traits` channel so a conflict never resolves as a positive association.
- **Would-404 asset** — an `icon`/`image` path that doesn't exist on disk under `assets/`, so the browser will 404 it at runtime.
- **Orphaned target** — a "child" record (evolution, upgrade, gift) whose parent/source is missing, so it can never be reached in the UI.
- **Unknown stat/key** — a granted stat or flag whose key isn't in the set the engine actually reads, meaning the data author's intent is silently dropped.
- **Duplicate id** — two records sharing a primary key, so one silently shadows the other.

## Guardrail checks to implement
In `build-data.mjs`, after parsing into the in-memory model and before serializing:
1. Build an index of every primary key (ids/names).
2. For each cross-reference field, assert the target exists in the index → collect misses.
3. For each asset path, `fs.existsSync` under `assets/` → collect misses.
4. Check for duplicate primary keys.
5. Optionally validate granted stat keys against a known-keys allowlist the engine reads.
6. Aggregate all findings into a hygiene report; decide fail vs. warn (below).

Collect **all** violations before reporting — don't throw on the first. A report listing 12 broken icons at once is far more useful than 12 build-fix-build cycles.

## The hygiene report
Print a compact, scannable summary at the end of the build. Group by category, show counts, and name the offending records so they're directly fixable:

```
── Data hygiene report ──────────────────────────
✓ 214 records, 189 asset paths checked
✗ 3 dangling references:
    weapon "Death Spiral" → requires "Candelabra" (no such record; did you mean "Candelabrador"?)
    arcana "XXII" → unlocks "GhostWeapon" (no such record)
    passive "Spinach" → evolvesInto "PowerCourse" (no such record)
✗ 2 would-404 assets:
    weapon "NightSword" → assets/icons/nightsword.png (missing)
    passive "Clover" → assets/icons/clover.png (missing)
⚠ 1 unknown stat key:
    passive "Torrona's Box" → grants "cursse:+10" (unknown key; did you mean "curse"?)
─────────────────────────────────────────────────
BUILD FAILED: 5 errors, 1 warning
```

Include near-miss suggestions ("did you mean…") via simple edit-distance when practical — most dangling references are typos, and the suggestion turns a hunt into a one-character fix.

## Fail vs. warn policy
- **Fail the build (non-zero exit)** on errors that would produce a broken user experience: dangling references, would-404 assets, duplicate ids. These must be fixed before `data.js` is regenerated. A failed build should leave the previous good `data.js` untouched.
- **Warn (but continue)** on softer issues: unknown stat keys (the author may be ahead of the engine), orphaned records that are intentionally staged. Warnings still print loudly and should be recorded in `Progress.md` so they don't accumulate silently.

Make the policy configurable with a `--strict` flag that promotes warnings to errors, for a clean pre-release pass.

## Reference implementation sketch
```js
// build-data.mjs (excerpt)
const errors = [], warnings = [];
const index = new Map(records.map(r => [r.id, r]));

for (const r of records) {
  for (const ref of r.references ?? []) {
    if (!index.has(ref)) errors.push(`${r.id} → ${ref} (no such record)`);
  }
  if (r.icon && !fs.existsSync(path.join('assets', r.icon))) {
    errors.push(`${r.id} → assets/${r.icon} (missing)`);
  }
}

printReport({ checked: records.length, errors, warnings });
if (errors.length) {
  console.error(`BUILD FAILED: ${errors.length} errors`);
  process.exit(1);              // leave the old data.js intact
}
fs.writeFileSync('data.js', `window.${ACRONYM}_DATA = ${JSON.stringify(data)};`);
```
The exact fields differ per game, but the shape holds: index everything, resolve every reference and asset, aggregate, report, and refuse to write a broken `data.js`.
