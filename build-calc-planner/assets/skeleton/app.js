/*
  <GameName> Build Calculator — app logic (P0 baseline, build-first + overlay-driven).
  Reads window.<ACRONYM>_DATA (generated into data.js by build-data.mjs).

  Architecture (see references/ui-conventions.md):
    - BUILD-FIRST: the home screen is the build (the slots the user is filling).
    - Clicking a slot opens a SELECTOR OVERLAY on #overlay-root.
    - "More info" opens a DETAIL OVERLAY on #detail-overlay-root, stacked ABOVE.
    - Overlays are statically sized (CSS); every re-render PRESERVES scrollTop.
    - Escape / ✕ / backdrop = dismiss (no commit); Confirm commits.
    - Event delegation: one click handler per root, bound once at init.

  Trait & stat house style (see references/trait-and-stat-conventions.md):
    - Traits are DATA: each carries an identity colour; banners theme via --aff-color/--aff-text.
    - Associations (traits) and conflicts are SEPARATE channels.
    - Stat tables are grids with fixed Base…Total columns; no cell shows two numbers.
    - The cross-reference matrix puts traits × build elements to surface shared synergy.

  Rename the two config lines below per game (e.g. VS_DATA / vsbc.build).
*/
(function () {
  "use strict";

  // --- config: rename these two lines per game ---
  const DATA = window.ACRONYM_DATA || { items: [], traits: [] };
  const STORAGE_KEY = "acronymbc.build";
  // ------------------------------------------------

  const SLOT_COUNT = 6; // how many build slots; adapt to the game
  const byId = new Map((DATA.items || []).map((it) => [it.id, it]));
  const traitById = new Map((DATA.traits || []).map((t) => [t.id, t]));

  // Stat metadata drives the stat TABLE's fixed column semantics: label, base value, optional
  // cap. Adapt keys/bases/caps to the game. Keeping this explicit is what lets the table show
  // Base vs. contribution vs. Total instead of a flat key:value list.
  const STAT_META = {
    damage: { label: "Damage", base: 0 },
    speed:  { label: "Speed",  base: 0 },
    armor:  { label: "Armor",  base: 0 },
    luck:   { label: "Luck",   base: 0, cap: 6 }, // demo cap: Total turns gold at the ceiling
  };

  // ── state ──
  const state = {
    build: load(),   // array<SLOT_COUNT> of item id | null
    ovl: null,       // { slotIndex, pending, search } while the selector is open
  };

  // ── persistence (localStorage under "<acronym>bc.*") ──
  function load() {
    let arr = [];
    try { arr = JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { arr = []; }
    // coerce to a fixed-length slot array so renders stay defensive
    return Array.from({ length: SLOT_COUNT }, (_, i) => arr[i] ?? null);
  }
  function persist() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.build)); }

  // ── small html helpers ──
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Contrast-chosen foreground for a trait colour: dark text on light colours, white on dark.
  // Trait colours come from DATA (each trait's `color`); the text colour is DERIVED so any
  // trait colour stays legible. This is the --aff-text half of the theming model — never guess
  // a single text colour that "usually works". See references/trait-and-stat-conventions.md.
  function textColorFor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return "#fff";
    const n = parseInt(m[1], 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; // sRGB luminance approx
    return lum > 0.6 ? "#111" : "#fff";
  }

  // A single trait banner: icon + colour-filled label, themed via inline --aff-color/--aff-text.
  // Navigable through event delegation (data-action). NEVER hard-code a per-trait colour in CSS.
  function traitBanner(trait) {
    if (!trait) return "";
    const color = trait.color || "var(--surface2)";
    return `<div class="trait-banner" data-action="nav-trait" data-trait="${esc(trait.id)}"
        style="--aff-color:${esc(color)};--aff-text:${textColorFor(color)}" title="${esc(trait.name)}">
      ${trait.icon ? `<span class="trait-banner-icon"><img src="${esc(trait.icon)}" alt="" onerror="this.style.visibility='hidden'"></span>` : ""}
      <span class="trait-banner-label">${esc(trait.name)}</span>
    </div>`;
  }

  // Trait containers for an item: a PRIMARY box for its associations, and a SEPARATE red
  // CONFLICT box fed only from the conflict channel. The two are never merged — a conflict must
  // not read as a positive association. Both reuse .primary-traits so their geometry matches.
  function traitBannersHTML(item) {
    if (!item) return "";
    const assoc = (item.traits || []).map((id) => traitById.get(id)).filter(Boolean);
    const conflicts = (item.conflicts || []).map((id) => traitById.get(id)).filter(Boolean);
    let html = "";
    if (assoc.length) html += `<div class="primary-traits">${assoc.map(traitBanner).join("")}</div>`;
    if (conflicts.length) html += `<div class="primary-traits conflict-traits">${conflicts.map(traitBanner).join("")}</div>`;
    return html;
  }

  // Stat TABLE: a grid with fixed column semantics (Stat | Base | <source> | Total). Numeric
  // columns are right-aligned; a positive contribution reads green, negative red; a capped Total
  // turns gold. No cell ever shows two numbers — for a multiplicative game, fold the flat part
  // into Base and let the source column carry only the ×multiplier. See the reference.
  function statTableHTML(contrib, sourceLabel) {
    let rows = "";
    for (const [key, meta] of Object.entries(STAT_META)) {
      const base = meta.base || 0;
      const add = Number(contrib[key] || 0);
      if (!base && !add) continue; // don't show stats nothing in this context touches
      const raw = base + add;
      const capped = meta.cap != null && raw > meta.cap;
      const total = capped ? meta.cap : raw;
      const cls = add > 0 ? " pos" : add < 0 ? " neg" : "";
      const disp = add > 0 ? "+" + add : add < 0 ? String(add) : "—";
      rows += `<div class="stat-row${capped ? " capped" : ""}">
        <span class="stat-key">${esc(meta.label)}</span>
        <span class="stat-base">${base}</span>
        <span class="stat-src stat-val${cls}">${disp}</span>
        <span class="stat-total">${total}</span>
      </div>`;
    }
    if (!rows) return `<p class="muted">No stats.</p>`;
    return `<div class="stat-grid">
      <div class="stat-header"><span>Stat</span><span>Base</span><span>${esc(sourceLabel)}</span><span>Total</span></div>
      ${rows}
    </div>`;
  }

  // Cross-reference MATRIX: traits (columns) × equipped elements (rows). The flagship synergy
  // view — only possible because traits are structured data. Columns are sorted by shared count
  // (most-shared first) so the strongest synergies sit left. This skeleton uses the ● 'on' cell
  // state only; a game with conditional traits adds ◆ active / ○ latent, and latent conditionals
  // must NOT count toward Shared (see references/trait-and-stat-conventions.md).
  function xrefMatrixHTML() {
    const filled = state.build.map((id) => (id ? byId.get(id) : null)).filter(Boolean);
    if (!filled.length) return "";
    const count = new Map();
    for (const it of filled) for (const t of it.traits || []) count.set(t, (count.get(t) || 0) + 1);
    const cols = [...count.keys()].map((id) => traitById.get(id)).filter(Boolean)
      .sort((a, b) => (count.get(b.id) - count.get(a.id)) || a.name.localeCompare(b.name));
    if (!cols.length) return "";

    // Colour-coded VERTICAL column headers (icon at the bottom, name reading downward).
    const colHead = (t) => `<th class="xref-colhead"><div class="xref-col" data-action="nav-trait" data-trait="${esc(t.id)}"
        style="--aff-color:${esc(t.color)};--aff-text:${textColorFor(t.color)}">
        ${t.icon ? `<img class="xref-col-icon" src="${esc(t.icon)}" alt="" onerror="this.style.visibility='hidden'">` : ""}
        <span class="xref-col-name">${esc(t.name)}</span></div></th>`;
    const cell = (has) => `<td class="${has ? "xref-on" : ""}">${has ? "●" : ""}</td>`;
    const rows = filled.map((it) => {
      const set = new Set(it.traits || []);
      return `<tr><th class="xref-rowhead" data-action="nav-item" data-id="${esc(it.id)}"><span>${esc(it.name)}</span></th>
        ${cols.map((t) => cell(set.has(t.id))).join("")}</tr>`;
    }).join("");
    // Shared row: how many equipped elements carry each trait; ≥2 is a real shared synergy.
    const shared = `<tr class="xref-shared"><th class="xref-rowhead">Shared</th>
      ${cols.map((t) => { const n = count.get(t.id) || 0; return `<td class="${n >= 2 ? "xref-sh" : ""}">${n}</td>`; }).join("")}</tr>`;

    return `<section class="xref-section">
      <h2>Trait coverage</h2>
      <div class="xref-wrap"><table class="player-xref">
        <thead><tr><th class="xref-corner"></th>${cols.map(colHead).join("")}</tr></thead>
        <tbody>${rows}${shared}</tbody>
      </table></div>
      <div class="xref-legend"><span><b class="xref-on">●</b> has trait</span><span><b class="xref-sh">n</b> shared by n elements</span></div>
    </section>`;
  }

  function computeTotals() {
    const totals = {};
    for (const id of state.build) {
      const it = id ? byId.get(id) : null;
      if (!it || !it.stats) continue;
      for (const [k, v] of Object.entries(it.stats)) totals[k] = (totals[k] || 0) + Number(v || 0);
    }
    return totals;
  }

  // ═══ BUILD VIEW (build-first home screen) ═══
  function renderApp() {
    const app = document.getElementById("app");
    // preserve the main scroller across re-render — never jump to top
    const prevMain = app.querySelector(".planning-main");
    const prevScroll = prevMain ? prevMain.scrollTop : 0;

    const slots = state.build.map((id, i) => {
      const it = id ? byId.get(id) : null;
      const inner = it
        ? (it.icon ? `<img src="${esc(it.icon)}" alt="">` : "") + `<span class="slot-name">${esc(it.name)}</span>`
        : `<span class="slot-empty">+ add</span>`;
      return `<div class="slot ${it ? "filled" : ""}" data-action="open-slot" data-slot="${i}">${inner}</div>`;
    }).join("");

    const anyFilled = state.build.some(Boolean);

    app.innerHTML = `
      <header class="app-header">
        <h1><GameName> Build Calculator</h1>
        <button class="ghost" data-action="clear">Clear</button>
      </header>
      <main class="planning-main">
        <div class="build-slots">${slots}</div>
        <section class="totals"><h2>Totals</h2>${anyFilled ? statTableHTML(computeTotals(), "Build") : `<p class="muted">Fill slots to see totals.</p>`}</section>
        ${xrefMatrixHTML()}
      </main>`;

    const newMain = app.querySelector(".planning-main");
    if (newMain) newMain.scrollTop = prevScroll;
  }

  // ═══ SELECTOR OVERLAY (#overlay-root) ═══
  function openOverlay(slotIndex) {
    state.ovl = { slotIndex, pending: state.build[slotIndex] || null, search: "" };
    const root = document.getElementById("overlay-root");
    root.innerHTML = `
      <div class="overlay-panel" role="dialog" aria-modal="true">
        <div class="overlay-header">
          <h2>Choose item — slot ${slotIndex + 1}</h2>
          <button class="overlay-close" data-action="cancel" aria-label="Close">&times;</button>
        </div>
        <div class="overlay-body">
          <div class="ovl-info">
            <div class="ovl-left"></div>
            <div class="ovl-right"></div>
          </div>
          <div class="ovl-center">
            <div class="ovl-center-search">
              <input class="ovl-search" type="search" placeholder="Search…" />
            </div>
            <div class="ovl-center-scroll"><div class="ovl-grid"></div></div>
          </div>
        </div>
        <div class="overlay-footer">
          <button class="ghost" data-action="cancel">Cancel</button>
          <button data-action="confirm">Confirm</button>
        </div>
      </div>`;
    root.classList.remove("hidden");
    root.setAttribute("aria-hidden", "false");
    refreshOverlay();
    // Auto-focus the search on pointer/desktop only. On touch devices, focusing
    // raises the on-screen keyboard the instant the overlay opens — unwanted by
    // default and it eats half the grid. Let mobile users tap the field first.
    const input = root.querySelector(".ovl-search");
    const isTouch = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (input && !isTouch) input.focus();
    reconcileHistory();
  }

  // Re-render the overlay's dynamic regions WITHOUT losing scroll position.
  // The search input is left intact (not replaced) so focus/caret survive.
  const SCROLLERS = [".ovl-center-scroll", ".ovl-info", ".ovl-left", ".ovl-right-body"];
  function refreshOverlay() {
    const panel = document.querySelector("#overlay-root .overlay-panel");
    if (!panel || !state.ovl) return;
    const saved = SCROLLERS.map((sel) => { const el = panel.querySelector(sel); return el ? el.scrollTop : 0; });

    const q = state.ovl.search.trim().toLowerCase();
    const items = (DATA.items || []).filter((it) => !q || it.name.toLowerCase().includes(q));

    panel.querySelector(".ovl-grid").innerHTML = items.length
      ? items.map((it) => `
        <div class="ovl-card ${it.id === state.ovl.pending ? "selected" : ""}"
             data-action="pick" data-id="${esc(it.id)}" title="${esc(it.name)}">
          ${it.icon ? `<img src="${esc(it.icon)}" alt="">` : `<span>${esc((it.name || "?")[0])}</span>`}
        </div>`).join("")
      : `<p class="muted">No matches.</p>`;

    const pending = state.ovl.pending ? byId.get(state.ovl.pending) : null;

    // Left panel: the item's own stat TABLE (grid, fixed columns) — not a flat key:value list.
    panel.querySelector(".ovl-left").innerHTML = `<h3>Stats</h3>` + (pending && pending.stats
      ? statTableHTML(pending.stats, "Item")
      : `<p class="muted">Select an item.</p>`);

    // Right panel: identity + trait banners (associations, then any conflicts) + blurb.
    panel.querySelector(".ovl-right").innerHTML = pending
      ? `<div class="ovl-right-top">
           <h3>${esc(pending.name)}</h3>
           <button class="ghost" data-action="detail" data-id="${esc(pending.id)}">More info</button>
         </div>
         <div class="ovl-right-body">
           ${traitBannersHTML(pending)}
           <p>${esc(pending.blurb || "No description.")}</p>
         </div>`
      : `<div class="ovl-right-top"><h3>Details</h3></div>
         <div class="ovl-right-body"><p class="muted">Select an item to see details.</p></div>`;

    // mobile: reveal the single info scroller only when something is picked
    panel.querySelector(".overlay-body").classList.toggle("has-selection", !!pending);

    // restore every scroller — this is the no-page-jump rule in action
    SCROLLERS.forEach((sel, i) => { const el = panel.querySelector(sel); if (el) el.scrollTop = saved[i]; });
  }

  function closeOverlay(commit) {
    if (!state.ovl) return;
    if (commit) { state.build[state.ovl.slotIndex] = state.ovl.pending; persist(); }
    state.ovl = null;
    const root = document.getElementById("overlay-root");
    root.classList.add("hidden");
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = "";
    renderApp();
    reconcileHistory();
  }

  // ═══ DETAIL OVERLAY (#detail-overlay-root) — stacks ABOVE the selector ═══
  function openDetail(id) {
    const it = byId.get(id);
    if (!it) return;
    const statsHtml = it.stats ? `<h3>Stats</h3>` + statTableHTML(it.stats, "Item") : "";
    renderDetail(esc(it.name), `
      ${traitBannersHTML(it)}
      <p>${esc(it.blurb || "No description.")}</p>
      ${statsHtml}`);
  }

  // Trait detail: name + blurb + the elements that carry it (association surfacing in miniature).
  function openTraitDetail(id) {
    const t = traitById.get(id);
    if (!t) return;
    const users = (DATA.items || []).filter((it) => (it.traits || []).includes(id));
    const usersHtml = users.length
      ? `<h3>Elements with this trait</h3><ul class="trait-users">${users.map((u) => `<li data-action="nav-item" data-id="${esc(u.id)}">${esc(u.name)}</li>`).join("")}</ul>`
      : `<p class="muted">No elements carry this trait yet.</p>`;
    renderDetail(esc(t.name), `
      <div class="primary-traits">${traitBanner(t)}</div>
      <p>${esc(t.blurb || "No description.")}</p>
      ${usersHtml}`);
  }

  function renderDetail(title, bodyHtml) {
    const root = document.getElementById("detail-overlay-root");
    root.innerHTML = `
      <div class="overlay-panel" role="dialog" aria-modal="true">
        <div class="overlay-header">
          <h2>${title}</h2>
          <button class="overlay-close" data-action="close-detail" aria-label="Close">&times;</button>
        </div>
        <div class="overlay-body">
          <div class="ovl-center"><div class="ovl-center-scroll detail-main">${bodyHtml}</div></div>
        </div>
        <div class="overlay-footer"><button data-action="close-detail">Close</button></div>
      </div>`;
    root.classList.remove("hidden");
    root.setAttribute("aria-hidden", "false");
    reconcileHistory();
  }
  function closeDetail() {
    const root = document.getElementById("detail-overlay-root");
    root.classList.add("hidden");
    root.setAttribute("aria-hidden", "true");
    root.innerHTML = "";
    reconcileHistory();
  }

  // ═══ BACK BUTTON (Android/browser) — layer-aware ═══
  // History depth mirrors the overlay STACK: one synthetic entry per open layer,
  // plus one "exit sentinel" when running installed/standalone. So Back closes
  // exactly one layer at a time (detail before selector), and only from the bare
  // planner (when installed) does it engage the "press Back again to exit" guard.
  // A plain browser tab with nothing open keeps zero synthetic entries, so Back
  // leaves the site naturally and never traps a fresh tab. Reconciliation is
  // coalesced on a microtask so synchronous open/close transitions settle to one
  // final depth with no churn; UI closes are unwound one entry at a time.
  const ovlRoot = document.getElementById("overlay-root");
  const dovRoot = document.getElementById("detail-overlay-root");
  const overlayLayers = () => (ovlRoot.classList.contains("hidden") ? 0 : 1) + (dovRoot.classList.contains("hidden") ? 0 : 1);
  const anyOverlay = () => overlayLayers() > 0;
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  const targetDepth = () => overlayLayers() + (isStandalone ? 1 : 0);
  let synthDepth = 0, pendingPop = 0, ignorePop = false, reconcileQueued = false, armExit = false, exitTimer = null;
  function reconcileHistory() {
    if (reconcileQueued) return;
    reconcileQueued = true;
    Promise.resolve().then(() => {
      reconcileQueued = false;
      const t = targetDepth();
      while (synthDepth < t) { history.pushState({ syn: 1 }, ""); synthDepth++; }
      if (synthDepth > t) { pendingPop += synthDepth - t; synthDepth = t; drainPops(); }
    });
  }
  function drainPops() { if (pendingPop > 0 && !ignorePop) { ignorePop = true; history.back(); } }

  let exitToastEl = null;
  function showExitToast() {
    if (!exitToastEl) { exitToastEl = document.createElement("div"); exitToastEl.className = "exit-toast"; exitToastEl.textContent = "Press back again to exit"; document.body.appendChild(exitToastEl); }
    exitToastEl.classList.add("show");
  }
  function hideExitToast() { if (exitToastEl) exitToastEl.classList.remove("show"); }

  window.addEventListener("popstate", () => {
    if (ignorePop) {                       // our own synthetic unwind of a UI close
      ignorePop = false;
      if (pendingPop > 0) pendingPop--;
      if (pendingPop > 0) drainPops();
      return;
    }
    if (synthDepth > 0) synthDepth--;      // a real Back consumed one entry
    if (anyOverlay()) {                     // close the TOP layer (detail before selector)
      if (!dovRoot.classList.contains("hidden")) closeDetail(); else closeOverlay(false);
      reconcileHistory();
      return;
    }
    if (!isStandalone) return;             // browser tab, planner → let Back leave the site
    if (armExit) {                          // second press within the window → exit for real
      if (exitTimer) { clearTimeout(exitTimer); exitTimer = null; }
      armExit = false; history.back(); return;
    }
    armExit = true; showExitToast(); reconcileHistory();   // first press → restore sentinel + warn
    exitTimer = setTimeout(() => { armExit = false; hideExitToast(); exitTimer = null; }, 2000);
  });
  reconcileHistory();   // establish the initial depth (exit sentinel when standalone)

  // ═══ EVENT DELEGATION — bound ONCE per root at init ═══
  function onAppClick(e) {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    switch (el.dataset.action) {
      case "open-slot": openOverlay(Number(el.dataset.slot)); break;
      case "clear": state.build = state.build.map(() => null); persist(); renderApp(); break;
      case "nav-trait": openTraitDetail(el.dataset.trait); break;
      case "nav-item": openDetail(el.dataset.id); break;
    }
  }
  function onOverlayClick(e) {
    const el = e.target.closest("[data-action]");
    if (!el) { if (e.target.id === "overlay-root") closeOverlay(false); return; } // backdrop = dismiss
    switch (el.dataset.action) {
      case "pick": {
        const id = el.dataset.id;
        state.ovl.pending = state.ovl.pending === id ? null : id; // click again to deselect
        refreshOverlay();
        break;
      }
      case "detail": openDetail(el.dataset.id); break;
      case "nav-trait": openTraitDetail(el.dataset.trait); break;
      case "cancel": closeOverlay(false); break;
      case "confirm": closeOverlay(true); break;
    }
  }
  function onOverlayInput(e) {
    if (!e.target.classList.contains("ovl-search")) return;
    state.ovl.search = e.target.value;
    refreshOverlay();
  }
  function onDetailClick(e) {
    const el = e.target.closest("[data-action]");
    if (!el) { if (e.target.id === "detail-overlay-root") closeDetail(); return; }
    switch (el.dataset.action) {
      case "close-detail": closeDetail(); break;
      case "nav-trait": openTraitDetail(el.dataset.trait); break;   // trait ↔ item cross-navigation
      case "nav-item": openDetail(el.dataset.id); break;
    }
  }
  function onKeydown(e) {
    if (e.key !== "Escape") return;
    if (!document.getElementById("detail-overlay-root").classList.contains("hidden")) return closeDetail();
    if (state.ovl) closeOverlay(false); // Escape is a dismiss gesture — no commit
  }

  // ── init ──
  document.getElementById("app").addEventListener("click", onAppClick);
  document.getElementById("overlay-root").addEventListener("click", onOverlayClick);
  document.getElementById("overlay-root").addEventListener("input", onOverlayInput);
  document.getElementById("detail-overlay-root").addEventListener("click", onDetailClick);
  document.addEventListener("keydown", onKeydown);
  renderApp();
})();
