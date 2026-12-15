# Planning Artifacts

Three markdown files carry the plan and the context. They're cheap to write, they de-risk the build, and — critically — they're what lets a *future* session resume without re-deriving the game. Write them before the skeleton. Below is the structure and a fill-in template for each.

## Table of contents
- [SPEC_PLAN.md](#spec_planmd)
- [WIKI_CONTEXT.md](#wiki_contextmd)
- [Progress.md](#progressmd)

## SPEC_PLAN.md
The architecture and the phased build plan. It answers: what are we building, what's the data model, and in what order do we build it.

```markdown
# <GameName> Build Calculator — Spec Plan

## Purpose
One paragraph: who uses this and what decision it helps them make
(e.g. "plan a talent build before committing in-game").

## Data model
The core entities and how they relate. Keep it concrete.
- Entity: <e.g. Weapon> — fields: id, name, icon, tags, evolvesInto, ...
- Entity: <e.g. Passive> — fields: ...
- Relationships: <e.g. a Weapon evolves into another Weapon given required Passives>

## Architecture
- Stack: vanilla HTML/CSS/JS, data compiled to window.<ACRONYM>_DATA (see WIKI_CONTEXT)
- Data flow: data/*.csv → build-data.mjs (+ guardrails) → data.js → app.js
- Persistence: localStorage under <acronym>bc.*

## Feature plan (prioritized)
### P0 — baseline (this session; makes it runnable + testable)
- [ ] Selector for <core entity>
- [ ] Build area (add/remove selections)
- [ ] Live totals / summary readout
### P1 — core value (next sessions)
- [ ] <e.g. evolution resolution, stat stacking, share/save builds>
### P2 — nice-to-have
- [ ] <e.g. collection tracking, appendix/detail pages, DPS sim>

## Open questions
- <unresolved decisions to revisit>
```

Prioritization matters: **P0 is only what makes the skeleton usable and testable** (selector → build → totals). Everything else is P1/P2 and lives in the backlog. Resist front-loading features into the scaffold; the skeleton's job is to run, not to be complete.

## WIKI_CONTEXT.md
An LLM-oriented context tree — the file a future session reads to understand the game and the data pipeline without re-datamining. This is where datamine access lives.

```markdown
# <GameName> — Wiki / Context Tree

## Game basics
Genre, core loop, and the mechanic this calculator models. Enough for someone
who's never played to reason about the data.

## Key mechanics (for the calculator)
- <mechanic 1>: how it works, edge cases, what's counterintuitive
- <mechanic 2>: ...
(Capture the non-obvious rules — the ones that caused bugs or surprises.
Example-family gotchas: "evolution requirements live on the child, not the
parent"; "some absorbing items hide their inputs into a Hidden row".)

## Data sources & datamine access
- Datamine workspace: ../_<acronym>_extract/  (NOT shipped — gitignored)
- How to (re)generate data:
    - <script>: `node ../_<acronym>_extract/<script>.mjs` → produces <output>
    - Which extract files feed data/*.csv, and how they're transformed
- What's shipped vs. gitignored:
    - SHIPPED: data/*.csv, assets/icons the SPA uses, data.js
    - GITIGNORED: raw dumps, decompiled source, full asset exports,
      anything the SPA does not consume
- If no datamine exists yet: see the game-datamine skill to create one.

## Data model reference
The authoritative field-by-field description the build pipeline expects.
```

The **shipped-vs-gitignored** section is load-bearing: the calculator repo must stay lean and Pages-deployable, so raw extracts and decompiled source never get committed — only the subset the SPA actually reads. See `datamine-integration.md`.

## Progress.md
The cross-session backlog and status log. A future session reads this *first*. Keep it a living document — update it at the end of every working session.

```markdown
# <GameName> Build Calculator — Progress

## Current state
One paragraph: what works right now, what's half-done, what's next.
(Updated at the end of each session.)

## Backlog
### In progress
- [ ] <item currently being worked>
### Next up (P1)
- [ ] <item>
### Later (P2)
- [ ] <item>
### Done
- [x] Skeleton scaffolded, P0 flow runnable (YYYY-MM-DD)

## Known issues / warnings
- <e.g. build-data hygiene warnings not yet resolved>
- <data gaps, TODO markers>

## Session log
- YYYY-MM-DD: <what changed this session>
```

Convert relative dates to absolute (`YYYY-MM-DD`) when writing — "next week" is meaningless to a session three weeks later. The `Known issues` section is where guardrail *warnings* (the non-fatal ones) get parked so they don't accumulate silently.
