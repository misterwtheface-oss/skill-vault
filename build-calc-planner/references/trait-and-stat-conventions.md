# Trait Associations & Stat Tables — the house style for surfacing synergy

This is the concrete, game-agnostic house style for the two elements the build calculators lean on
hardest to *teach synergy*: **trait associations** (how the tags/affinities/categories that link
elements are modelled and displayed) and **stat tables** (how computed numbers are laid out and
read). It ends with the **cross-reference matrix** — the flagship view that binds both, putting
traits on one axis and build elements on the other so a player can see at a glance what their choices
share.

These patterns were distilled from the shipped Vampire Survivors calculator, where they were tuned
over many sessions. They exist because getting them wrong is expensive in a specific way: the whole
*point* of these tools is to surface the shared associations between game elements ("this character
wants trait Y; this equipment also boosts Y"), and a trait UI that's inconsistent, mis-coloured, or
mis-aligned — or a stat table that shows two numbers in one cell, or loses the base/total
distinction — actively misleads the player instead of guiding them. Treat everything here as the
**strong default** for every scaffold. Deviate only if the game genuinely can't be modelled this way,
and call it out when you do so it's a deliberate choice, not drift.

This is a companion to `references/ui-conventions.md` (overlay/interaction house style) and
`references/data-hygiene-guardrails.md` (build-time reference resolution). Read it before designing
any trait UI, stat readout, or synergy view.

## Table of contents
- [Principle: associations are data, not prose](#principle-associations-are-data-not-prose)
- [Trait associations](#trait-associations)
  - [Colour-coding via CSS variables](#colour-coding-via-css-variables)
  - [The trait banner](#the-trait-banner)
  - [Trait containers: primary / ghost / conflict / conditional / cluster](#trait-containers-primary--ghost--conflict--conditional--cluster)
  - [Alignment invariants (do not eyeball these)](#alignment-invariants-do-not-eyeball-these)
  - [Conflicts are a separate channel from associations](#conflicts-are-a-separate-channel-from-associations)
- [Stat tables](#stat-tables)
  - [Fixed column semantics](#fixed-column-semantics)
  - [The colour language](#the-colour-language)
  - [Multiplicative vs additive: fold flat into base](#multiplicative-vs-additive-fold-flat-into-base)
  - [Highlight stratification](#highlight-stratification)
  - [Capping](#capping)
- [The cross-reference matrix (binds both)](#the-cross-reference-matrix-binds-both)
- [The minimum bar for a scaffold](#the-minimum-bar-for-a-scaffold)
- [Anti-deviation checklist](#anti-deviation-checklist)

## Principle: associations are data, not prose
Every cross-link between game elements must be **structured data on the element record**, never buried
in a description string. A weapon's traits live in a `traits` list column; a trait's identity (name,
colour, icon, blurb) lives in its own record. This is what lets the tool *query* synergy — "which
other equipped elements share this trait?" — and render the cross-reference matrix. If a synergy is
only mentioned in a blurb, the tool can't reason about it and the player is back to reading tooltips.

Design the data so:
- Each element carries an explicit list of the traits it has.
- Each trait is its own record with a **colour** (the single source of truth for its theming) and an
  icon. Colours are never hard-coded per-trait in CSS — they come from the data (see below).
- The build step resolves every element→trait reference against the trait table and fails on a
  dangling one, exactly like any other cross-reference (see `data-hygiene-guardrails.md`). A trait id
  that doesn't resolve is a broken association, and a broken association is worse than none.

## Trait associations

### Colour-coding via CSS variables
Each trait has one identity colour, stored on the trait record. Everywhere that trait appears — a
banner, a chip, a matrix column header — it is themed by **injecting that colour as inline CSS
variables** on the element, and reading them in the stylesheet. Never write per-trait colour rules.

```html
<div class="trait-banner" style="--aff-color:${color};--aff-text:${textColorFor(color)}" ...>
```
```css
.trait-banner {
  background: var(--aff-color, var(--surface2));
  color: var(--aff-text, #fff);
}
```

`--aff-color` is the trait's colour; `--aff-text` is a **contrast-chosen** foreground (black or white
depending on the background's luminance) so the label is always legible on any trait colour. Compute
`--aff-text` once, in a helper, from `--aff-color` — don't guess a single text colour that "usually
works." This two-variable pattern is the backbone of the whole trait UI: theming a trait is setting
two custom properties, so the same banner component works for every trait and every location.

### The trait banner
The atomic unit of trait display is a **banner**: a small trait icon next to a colour-filled,
rounded label bearing the trait's name. It carries `data-action` and a `data-affinity`/`data-trait`
attribute so a single delegated click handler can navigate to that trait (per the event-delegation
rule in `ui-conventions.md`) — no per-banner listeners.

```html
<div class="trait-banner" data-action="nav-trait" data-trait="${name}"
     style="--aff-color:${color};--aff-text:${textColorFor(color)}" title="${label}">
  <span class="trait-banner-icon"><img src="${icon || EMPTY_ICON}" alt=""
        onerror="this.style.visibility='hidden'"></span>
  <span class="trait-banner-label">${label}</span>
</div>
```

Notes that matter:
- The label **ellipsises** (`white-space:nowrap; overflow:hidden; text-overflow:ellipsis`) so a long
  trait name never widens the container — width is owned by the layout, not the text.
- Icons that 404 hide themselves (`onerror`) rather than showing a broken-image glyph.
- Where a trait is really a stand-in for another element (e.g. a trait paired to a specific
  arcana/card), display that element's **full canonical name** in the banner for consistency across
  every location, while keeping navigation keyed on the trait's own name.

### Trait containers: primary / ghost / conflict / conditional / cluster
Traits are grouped into bordered containers that encode *why* those traits are grouped. All share one
base container (`.primary-traits`) so their geometry matches; variants recolour it:

- **Primary / elevated** — the trait(s) this element leads with, in an accent-bordered box (a faint
  wash of the highlight colour). This is the default "these are the important traits" box.
- **Ghost** (`.trait-ghost`) — for the *default / everyone-has-it* traits: **same box geometry**
  (keeps the 1px border + padding so inner width matches a real box) but transparent border and
  background so it reads as un-elevated. See the alignment invariant below — the geometry match is
  load-bearing, not cosmetic.
- **Conflict** (`.conflict-traits`) — traits that are *bad* for this element, in a red box rendered
  below the default group. Sourced from a **separate conflict channel**, never the association data
  (see [Conflicts are a separate channel](#conflicts-are-a-separate-channel-from-associations)).
- **Conditional** — traits that only apply under a condition (a specific card/arcana/mode equipped).
  The box is coloured by the **gating element's identity colour** (`--arc-color` or equivalent) and
  gets a header showing that element's icon + name. When several gating elements are involved, each
  icon in the header is **individually navigable** while the header text itself is not — so the head
  shouldn't look wholly clickable (`cursor:default` on the head, `cursor:pointer` on each icon).
- **Parent/child cluster** — when traits form a hierarchy (a parent trait gating child traits per
  condition), the parent heads the box and each member is an indented sub-block joined by a **single
  left-rule connector** so the condition header, its blurb, and the child trait(s) visibly belong
  together. One connector wraps the whole member, not each line.

### Alignment invariants (do not eyeball these)
Trait boxes stack against plain blurbs, bare grids, and each other, and their **left edges must line
up to the pixel**. This is achieved with deliberate border+padding math, and it is fragile — changing
a padding value "to make it look nicer" silently breaks the alignment two containers over. The rules,
verbatim in spirit from the shipped tool:

- **A ghost keeps the real box's geometry.** The ghost variant must keep the identical 1px border +
  padding as a real container even though it's invisible, *"so inner width matches a real primary
  container."* If you strip the border/padding to "clean it up," ghost-boxed banners shift and no
  longer align with elevated ones.
- **A ghost directly under a real box drops its top padding.** *"A ghost directly under a real primary
  container drops its top padding (no reserved header space) so it sits snug beneath; a standalone
  ghost keeps its top spacing."* Encode this with an adjacency selector
  (`.primary-traits + .primary-traits.trait-ghost { padding-top: 0; }`), not by hand-tuning margins.
- **Conditional/blurb boxes pin their padding so `border + padding-left` equals the shared inset.**
  In the detail overlay the base box gets a larger left padding; a reused conditional box must
  override it so that `border(1px) + padding-left` equals the same inset (e.g. 8px) as plain blurbs
  and bare grids sitting at that inset. *"Pin its padding so border(1px)+padding-left(7px)=8px,
  aligning."* Do not change this math without re-checking every element that sits at that inset.

The meta-rule: **left-edge alignment across mixed content is computed, not eyeballed.** When you add a
new trait-adjacent container, match its `border + padding-left` to the established inset rather than
tweaking until it looks close.

### Conflicts are a separate channel from associations
"This trait is good for X" and "this trait is bad for X" are different relationships and must live in
**different data columns**. Conflicts come from a dedicated `conflict` field; associations come from
the `traits`/affinity field. Never merge them. If a conflict leaked into the association data it would
show up as a positive synergy on the trait's own page and inflate the cross-reference matrix — the
tool would recommend the exact thing that hurts the build. Keep the red conflict box fed only by the
conflict channel, and keep the matrix and trait pages fed only by the association channel.

## Stat tables

### Fixed column semantics
Stat readouts are a **CSS-grid table** with a fixed, meaningful set of columns — never a flat
`key: value` list once a build has more than one contribution source. The canonical shape:

```
Stat | Base | <Source> | <Powerup> | <Passive> | Total
```

- **Base** — the raw starting value before any build contribution.
- **Source columns** — one per contribution channel the game has (character bonus, power-ups,
  passives, gear, …). Add or drop columns to match the game; keep each channel its own column so the
  player sees *where* a number came from, not just the sum.
- **Total** — the final computed value, emphasised.

Use a grid so headers and rows share one `grid-template-columns` and stay aligned, and switch the
template when an optional column appears (e.g. a `.with-pass` modifier adds the passive column):

```css
.stat-header, .stat-row { display: grid; grid-template-columns: 1fr 50px 50px 56px 62px; }
.stat-grid.with-pass .stat-header,
.stat-grid.with-pass .stat-row { grid-template-columns: 1fr 50px 50px 56px 56px 62px; }
```

The label column is left-aligned and flexes (`1fr`, with ellipsis); every numeric column is
**right-aligned** and fixed-width so digits line up down the table.

### The colour language
Colour carries meaning in the numbers, consistently:
- **Base**: muted (it's context, not the answer).
- **Source columns**: each channel gets its own tint so they're distinguishable at a glance (e.g. a
  cool tint for power-ups, a warm/gold tint for passives). Pull these from palette variables.
- **Total**: brightest / bold — it's the number the player is actually after.
- **A positive delta reads green, a negative delta reads red** (`.stat-val.pos` / `.stat-val.neg`).
  This is why the base can show green when a bonus folds into it (below).
- **A capped stat turns the Total gold** (or the palette's highlight) so the player sees they've hit
  the ceiling and further investment is wasted — a core theorycraft signal.

### Multiplicative vs additive: fold flat into base
The most important stat-display rule, and the easiest to get wrong: **a single cell never shows two
numbers.** When a stat receives both a flat bonus and a percentage/×multiplier from the same source,
do not cram "+50 ×1.2" into the source column. Instead:

- **Additive stats**: the source column shows the summed additive contribution; Total is
  `base + Σ(contributions)` (× any post-assembly global multiplier).
- **Multiplicative stats**: **fold the flat part into the Base column** (shown green because base
  changed) and let the source column carry only the `×multiplier`. Total is
  `(base + flat) · Π(1 + v)`. Verbatim from the shipped tool: *"Fold the flat char bonus into the
  BASE column (shown green when changed) so a stat with both flat + % doesn't display two values in
  Char; Char then carries only the ×multiplier."*

Round flat contributions with the stat's own rounding rule (some stats floor, most round) **before**
folding, so the folded base and the total agree — a fractional flat bucket that's rounded twice, or
rounded in one place and not the other, produces a base+source that doesn't visibly add up to Total.

### Highlight stratification
Row background intensity ranks how strongly the current build touches a stat, so the eye lands on the
stats the build actually moves. Verbatim intent: *"High = char bonus ∩ passive investment
(brightest), Med = char bonus only (classic gold), Low = passive investment only (faint gold)."*
Generalise to your channels: a stat touched by **two** channels is the brightest tier, by the primary
channel is the middle tier, by a secondary channel only is the faint tier, untouched is unhighlighted.

```css
.stat-row.hl-low  { background: rgba(<hl>, .05); }
.stat-row.hl-med  { background: rgba(<hl>, .12); }
.stat-row.hl-high { background: rgba(<hl>, .24); }
```

### Capping
When a stat has a maximum, mark the row/Total as capped (gold Total, per the colour language) so the
player sees the ceiling. Uncapped stats never get the capped styling — reserve it as a real signal.

## The cross-reference matrix (binds both)
The flagship synergy view: a table with **traits as columns and build elements as rows**, so shared
traits are visible as filled columns. This is the concrete payoff of "associations are data" — it can
only exist because traits are structured links. It reuses the trait colour language (column headers)
and the stat-table discipline (sticky headers, meaningful cells).

Structure and the rules that keep it readable:

- **Rows** are the build's elements (character, each weapon/passive/gear), plus summary rows.
  **Columns** are the traits present, one per trait.
- **Sticky headers on both axes**, with a stacked z-index so nothing overlaps at the corner:
  the top-left corner cell is sticky top+left (highest z), the column-header row is sticky top, the
  row-header column is sticky left, and a bottom summary row is sticky bottom. Without this, scrolling
  a wide/tall matrix loses either the trait names or the element names.
  ```css
  .xref-corner   { position: sticky; left: 0; top: 0; z-index: 4; }
  thead th       { position: sticky; top: 0;        z-index: 2; }
  .xref-rowhead  { position: sticky; left: 0;       z-index: 1; }
  .xref-shared td{ position: sticky; bottom: 0;     z-index: 1; }
  ```
- **Vertical column headers.** Trait columns are narrow, so the header stacks the trait icon at the
  bottom with the name reading downward above it (`flex-direction: column-reverse` +
  `writing-mode: vertical-rl`). Each header is colour-filled with the trait's `--aff-color`.
- **Cell states use distinct glyphs, not just presence.** A trait can be always-on, conditionally
  active (its gating element is equipped), or latent (conditional, gate absent):
  `● on`, `◆ active`, `○ latent`. Latent reads dimmed — *"potential, not live."* Always include a
  legend. Verbatim counting rule: *"'Shared' totals count [contributing elements] ONLY, and only
  where the trait is ACTIVE (always-on, or conditional with its arcana equipped) — latent
  conditionals don't inflate the count."* A latent trait must never count toward shared synergy, or
  the tool over-promises.
- **Column highlight tiers + sorting.** Columns are sorted by shared count (most-shared first), then
  by an importance tier, then name — so the strongest synergies sit left. Tier intensity (gold alpha
  on the column) ranks importance the same way the stat table's stratification does.
- **Omit grouping-parent traits.** Traits that exist only to group others (a parent whose children
  are the real, countable traits) carry a `show_in_table:false` flag and are left out of the columns,
  so the matrix doesn't sum a grouping row on top of its children.

The matrix is a P1 target, not P0 — but design the trait data for it from day one (see the
principle), because retrofitting structured associations onto prose-based data is a rewrite.

## The minimum bar for a scaffold
The skeleton this skill ships must demonstrate, on a trivial dataset:
1. **Traits as data** — a trait table (id, name, colour, icon) and elements carrying a `traits` list,
   with the build step **resolving trait references** and failing on a dangling one.
2. **Trait banners** themed via `--aff-color` / `--aff-text` (contrast-chosen text), navigable via
   `data-action` + event delegation.
3. **A grid stat table** with a Base and Total column, the right-aligned numeric columns, the
   pos/neg colour language, and a capped-Total example.
4. **A minimal trait×element cross-reference matrix** — colour-coded vertical column headers, glyph
   cells, a Shared summary row, and the sticky-header CSS in place (even if the demo table is small).

A future session extends from there; it should never have to retrofit structured trait data or
re-derive the stat-column semantics.

## Anti-deviation checklist
Before shipping any trait or stat UI, confirm:
- [ ] Trait colours come from the **data** and are applied via `--aff-color`/`--aff-text`, with a
      contrast-chosen text colour — no per-trait CSS rules.
- [ ] Associations and conflicts live in **separate data channels**; the conflict box is fed only by
      the conflict channel, the matrix/trait pages only by the association channel.
- [ ] Trait containers reuse one base box; **ghost keeps real geometry**, and adjacency/padding math
      for left-edge alignment is preserved, not eyeballed.
- [ ] The stat table is a **grid with fixed column semantics** (Base … Total), numeric columns
      right-aligned; **no cell shows two numbers** — flat folds into Base for multiplicative stats.
- [ ] The stat colour language (muted base, tinted sources, bright total, green/red deltas, gold cap)
      is intact.
- [ ] The cross-reference matrix (or its data foundation) exists: structured trait links, glyph cell
      states with a legend, **latent conditionals excluded from Shared counts**, grouping parents
      omitted via `show_in_table:false`.
