# UI & Interaction Conventions — the house style for build calculators

These are the durable, game-agnostic design guidelines the build calculators share. They were
learned the hard way on the Vampire Survivors and Monster Sanctuary calculators and are the reason
those tools feel consistent. Treat them as the **strong default** for every new scaffold: build
this way unless the user explicitly opts out. They are as load-bearing as the data-hygiene
guardrails — a calculator that jumps the scroll on every click, resizes its overlays as you browse,
or hides the Confirm button behind a scroll erodes trust exactly the way a 404 icon does.

## Table of contents
- [What we're building: a theorycraft sandbox](#what-were-building-a-theorycraft-sandbox)
- [Overlay-driven navigation](#overlay-driven-navigation)
- [Static overlay sizing (fixed frame, scrolling contents)](#static-overlay-sizing-fixed-frame-scrolling-contents)
- [Never reset scroll (no page-jump on click/refresh)](#never-reset-scroll-no-page-jump-on-clickrefresh)
- [Overscroll containment](#overscroll-containment)
- [Mobile-first overlay behavior](#mobile-first-overlay-behavior)
- [Re-render & event model](#re-render--event-model)
- [Interaction semantics](#interaction-semantics)
- [Visual conventions](#visual-conventions) — incl. sprite sizing & aspect ratio
- [The minimum bar for a new scaffold](#the-minimum-bar-for-a-new-scaffold)

## What we're building: a theorycraft sandbox
Every one of these tools is a **comprehensive theorycraft planner and calculator** — an
experimentation sandbox where a player tests builds, loadouts, and variants against a high-fidelity
in-app simulation of the game's math, instead of spending time and resources running the same
experiments in-game. The tool is where you *try things*: swap a piece, retune a stat, flip a
choice, and immediately see the computed result. Fidelity of that compute is the point — a summary
that's merely plausible isn't good enough; the goal is to reproduce what the game would actually do.

A secondary goal, nearly as valuable: surface as much guidance as possible on the *best* use of each
choice by exposing the **shared associations between game elements** — e.g. "this character benefits
from feature Y, and this equipment also boosts Y." The tool should teach synergy and steer good
decisions, not just tally numbers. Design element records so these cross-links are data, not prose.
The concrete house style for that — trait banners, the trait containers, stat tables, and the
cross-reference matrix that surfaces shared traits — lives in
`references/trait-and-stat-conventions.md`; read it alongside this file when building any trait or
stat UI.

**Layout consequence.** Because the whole point is experimentation *on a build*, the build is the
home screen: the slots the user is filling are front and centre, and browsing/selection happens in
overlays opened *from* the build. The selector is not a permanent panel competing with the build;
it's an overlay you open, pick from, and dismiss back to your loadout. This is the **build-first**
layout referenced throughout: the default view renders the build/slots, and the selector is an
overlay opened by clicking a slot.

## Overlay-driven navigation
Every selector (character/item/arcana/stage/whatever the game has) **and** every detail view is an
overlay, never a route or a separate page. You open an overlay by clicking the element it relates to
— clicking a slot opens that slot's selector; clicking an item's info button opens its detail page —
or via an explicit button. No URL changes, no navigation stack.

**Two overlay roots, two layers.** Use two fixed, full-viewport roots with distinct z-indices so a
detail overlay can float *above* a selector overlay without any DOM re-ordering:

```css
#overlay-root        { position: fixed; inset: 0; z-index: 100; } /* selectors / pickers */
#detail-overlay-root { position: fixed; inset: 0; z-index: 200; } /* detail pages, stack ABOVE */
#overlay-root.hidden, #detail-overlay-root.hidden { display: none; }
```

This is what lets "click an item inside the selector to see its detail page" work — the detail
overlay opens on the higher layer and closing it returns to the selector still open underneath.

## Static overlay sizing (fixed frame, scrolling contents)
**The overlay frame does not resize as its content changes.** Give the panel fixed, bounded
dimensions and `overflow: hidden`, then let the regions *inside* it scroll. Clicking between a short
item and a long one must not make the panel grow, shrink, or reflow — the frame is a stable window;
only the contents move.

**Filtering shrinks the list, never the frame.** This is the case that most often regresses: the
selector is at full size when the grid is full or overflowing, then the user types in the search box
and — because the panel was content-sized — it collapses down to hug the three remaining results.
Don't do that. The panel holds its dimensions whether the grid has 300 items or 2; a filter empties
rows out of a fixed-size scroll region, it does not resize the container. Achieve this by giving the
frame explicit bounded dimensions (below) rather than letting it size to its contents, so the grid
region simply has fewer cells to scroll through while the window around it stays put.

```css
.overlay-panel {
  width: 88vw; max-width: 1380px;   /* fixed, bounded — never content-sized */
  height: 85vh; max-height: 85vh;   /* FIXED height, not just max-height — else it
                                       collapses to hug a filtered-down grid */
  display: flex; flex-direction: column;
  overflow: hidden;                 /* the frame clips; children scroll */
}
```

**Pin the header and footer; scroll only the body.** The title/close (header) and the actions like
Confirm (footer) must always be visible — never scrolled out of reach:

```css
.overlay-header, .overlay-footer { flex-shrink: 0; }   /* pinned */
.overlay-body   { flex: 1; overflow: hidden; }         /* holds the scroll regions */
```

**Left / center / right regions each scroll independently.** The common selector shape is a stats
panel (left), the item grid (center), and an identity/detail panel (right). Each is its own scroll
region inside the fixed body, so a long stat list and a long grid never fight each other.

Detail overlays follow the same rules with a slightly larger frame (e.g. `94vw / 1600px / 92vh`).

## Never reset scroll (no page-jump on click/refresh)
This is a hard rule the maintainer has stated as universal: *"in general I do not like that feature…
I will probably never want that to happen on anything we ever build."* When the user scrolls down a
grid and picks something, the scroll position **sticks**.

Whenever a render replaces DOM that lives inside a scroll container, snapshot every scroller's
`scrollTop` before the swap and restore it after:

```js
// refreshOverlay(): re-render the overlay without losing where the user was
const SCROLLERS = ['.ovl-center-scroll', '.ovl-info', '.ovl-left', '.ovl-right-body'];
const saved = SCROLLERS.map(sel => { const el = panel.querySelector(sel); return el ? el.scrollTop : 0; });
panel.innerHTML = renderOverlayInner();
SCROLLERS.forEach((sel, i) => { const el = panel.querySelector(sel); if (el) el.scrollTop = saved[i]; });
```

Apply the same save→render→restore to the main build view (`.planning-main`) and any independent
sidebar (`.sidebar-body`) — interacting with a control at the bottom of a panel must not fling the
panel to the top. Prefer targeted DOM updates or scroll restoration over full re-renders, and audit
every new scrolling UI for this before shipping.

## Overscroll containment
Scrolling to the end of a region inside an overlay must not "chain" and start nudging the build view
behind it. Put `overscroll-behavior: contain` on **every** overlay scroll region:

```css
.ovl-center-scroll, .ovl-left, .ovl-right-body, .ovl-info, .detail-main {
  overscroll-behavior: contain;   /* scroll stays inside the overlay */
}
```

## Mobile-first overlay behavior
Design the phone layout first; desktop is the progressive enhancement (retrofitting mobile onto a
desktop-first layout has bitten this project family before). For overlays specifically:

- **Full-screen on phones.** At the mobile breakpoint, overlays drop their margin/border/radius and
  fill the screen: `width:100vw; height:100dvh; max-height:100dvh`. Use `dvh`, not `vh`, so the
  mobile browser's collapsing address bar doesn't clip the panel.
- **Exactly two scroll regions.** Nothing selected → the grid is the whole screen. Something
  selected → grid on the top half, and a *single* info scroller on the bottom half holding the
  detail followed by the stats. No nested inner scrollers (they create dead zones where a swipe gets
  trapped).
- **Reflow with CSS, not markup.** Keep one DOM structure. On desktop wrap the info panels in a
  `display: contents` element and use `order` to place left | center | right; on mobile switch that
  wrapper to a real flex column so the same nodes stack into one scroller. No separate mobile markup
  to keep in sync.
- **Touch targets & two-tap destructive actions.** Remove/delete affordances that are hover-reveal
  on desktop must be visible (dimmed) on touch, and a destructive tap should *arm* first (visibly,
  e.g. turning red) and only remove on the second tap — no accidental deletes.
- **Never auto-focus a search/text input on mobile.** Programmatically focusing a field (e.g. the
  selector's search box the moment its overlay opens) raises the on-screen keyboard uninvited — it
  covers half the grid and forces a dismiss before the user can even browse. Auto-focus is a
  desktop nicety, not a mobile default. Gate it behind a pointer check and skip it on touch so the
  keyboard only appears when the user actually taps the field:

  ```js
  const input = root.querySelector(".ovl-search");
  const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  if (input && !isTouch) input.focus();   // desktop convenience only; touch users tap in
  ```
- Add `-webkit-overflow-scrolling: touch` to mobile scrollers for momentum, and
  `body { overflow-x: hidden; }` so full-width overlays never cause a horizontal jiggle.

Breakpoints that have worked: a light tablet adjustment around ~700px and the full mobile reflow
around ~600px.

## Re-render & event model
- **Vanilla, explicit re-render.** No reactive framework. Mutate state directly, then call the
  render function. Every re-render trigger is visible in the code — easy for a later session to
  follow.
- **Event delegation, bound once.** Bind a single click handler to each root (`#app`,
  `#overlay-root`, `#detail-overlay-root`) at init and dispatch via `data-action` attributes and
  `e.target.closest(...)`. Don't attach per-element listeners inside render loops — they leak and
  complicate re-renders.
- **A `makeSlot`/`makePlayer`-style initializer** that returns a fully-formed empty state object
  (all expected fields present) keeps renders defensive against missing keys.

## Interaction semantics
- **Escape is a dismiss gesture** — same as the ✕ or a click on the backdrop: it cancels without
  committing. An explicit **Confirm** button is what commits (and is the right place to enforce any
  "you must pick something" gate). Keep these two paths distinct.
- **Click-to-open, click-again-to-deselect.** Clicking an empty slot opens its selector; clicking a
  card that's already the current selection deselects it. Toggle semantics, not a one-way street.
- **Selection reads through busy grids.** Item icons usually carry their own baked-in border, so a
  thin outer ring disappears. Mark the selected/associated card with an **inset ring plus an icon
  tint** (a wash + brightness lift), not just a border. Encode *why* something is highlighted with
  hue (e.g. in-build vs. recommended vs. auto-granted) rather than relying on borders alone.
- **Empty slots are first-class.** Render a placeholder icon and keep the slot interactive; don't
  leave a bare gap. Slots filled automatically (by a character grant, a stage item, etc.) show that
  item rather than an empty placeholder.

## Visual conventions
- **Palette in `:root` CSS variables**, referenced everywhere — no hard-coded colors in rules. A new
  game's theme is then a single ruleset swap. The palette must match the *game's* identity, not a
  generic dark theme (VS = blood-red backgrounds + gold borders + blue buttons; Monster Sanctuary =
  teal/slate `#394757` with a 3-stripe border). Ask for the palette if it isn't established.
- **Pixel-art icons:** `image-rendering: pixelated` and `object-fit: contain` so sprites stay crisp
  and undistorted.
- **Sprite dominates its container (~65% minimum).** When a tile shows a sprite plus supporting
  chrome (a name label, a count/level badge, a rarity dot), the sprite is the subject — give it the
  lion's share, roughly **65% or more** of the container's shorter dimension, and let labels/badges
  live in the remainder. A sprite shrunk to make room for text reads as an afterthought; the whole
  point of the tile is to recognize the item at a glance. Size the image against the container
  (`width: 68%; height: 68%`), not with a fixed pixel size, so it holds the ratio as the tile
  scales across breakpoints.
- **Maintain aspect ratio; enforce a standard one when sources differ.** For a set of *like-sized*
  sprites (all item icons, all portraits), never let them stretch — `object-fit: contain` preserves
  each sprite's native ratio inside its box. But game rips are often *inconsistently* sized (a 32×32
  next to a 48×32 next to a 64×64); left alone, contain-fit makes them render at wildly different
  visual scales in the same grid. Pin a **standard frame** with `aspect-ratio` on the image (or its
  container) — typically `aspect-ratio: 1` for icon grids — so every sprite occupies an identical,
  uniform cell and `contain` letterboxes the odd ones instead of the grid looking ragged. One
  declared ratio for the whole set beats per-sprite guesswork.
- **Global reset:** `*, *::before, *::after { box-sizing: border-box; }`.
- **Fluid type** with `clamp()` for headings so they scale without extra breakpoints.
- **Slim custom scrollbars** themed from the palette variables.
- Load any web font with `display=optional` to avoid a font-swap layout shift.

## The minimum bar for a new scaffold
The skeleton this skill ships must already demonstrate, on a trivial dataset:
1. A **build-first** default view (the build/slots are the home screen).
2. A **selector overlay** opened by clicking a slot, on `#overlay-root`, with a **statically sized**
   panel (fixed frame, `overflow:hidden`, pinned header/footer, scrolling body).
3. A **`refreshOverlay`-style** re-render that **preserves scrollTop**.
4. `overscroll-behavior: contain` on the overlay scrollers.
5. **Full-screen mobile** overlay behavior via a CSS reflow (no separate markup).
6. **Event delegation** on the roots and a palette in `:root` variables.
7. **No auto-focus of the search input on touch** (pointer-gated `.focus()`), so opening the
   selector never forces the keyboard up on a phone.
8. **Sprite-dominant tiles** — icons sized to ~65%+ of their container against the container (not a
   fixed px), with a standard `aspect-ratio` frame so mixed-size sprites render uniformly.

A future session extends from there; it should never have to retrofit these in.
