<!--- Human readable documentation for the skill. Save as README.md for your project -->
### Build Calc Planner
**What it does**: Scaffolds a new game build-calculator SPA for GitHub Pages — planning package plus a runnable, guardrailed vanilla skeleton.

**Covers**:

- [ Spec plan + prioritized (P0/P1/P2) feature set for a new build calculator ]
- [ Game/datamine context tree (WIKI_CONTEXT.md) + cross-session Progress.md backlog ]
- [ Runnable vanilla SPA skeleton (window.<ACRONYM>_DATA, mobile-first, localStorage) with data-hygiene guardrails baked into build-data.mjs ]
- [ House UI conventions baked in: build-first + overlay-driven selection, statically-sized overlays, scroll-preserving re-renders, and a mobile full-screen reflow (references/ui-conventions.md) ]
- [ Trait-association & stat-table conventions enforced: data-driven trait colours (--aff-color/--aff-text), primary/ghost/conflict/conditional/cluster containers, association-vs-conflict channel separation, grid stat tables with fixed Base…Total semantics (no cell shows two numbers), and a trait×element cross-reference matrix — demonstrated in the skeleton (references/trait-and-stat-conventions.md) ]
- [ Cache correctness + PWA baseline baked in: Tier 1 service worker (network-first HTML shell + cache-first hashed assets) with content-hash ?v= stamping and SW build-token rotation in build-data.mjs — fixes the "hard-refresh to see my update" problem on GitHub Pages, invisible by default; Tier 2 web-app manifest (installability) ships inert until shipping to the user base (references/cache-and-pwa.md) ]

**Trigger patterns**: "build a calculator for [game]", "scaffold a SPA / build planner for [game]", "new GitHub Pages calculator project"
