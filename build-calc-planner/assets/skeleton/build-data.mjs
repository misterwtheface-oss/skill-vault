/*
  build-data.mjs — compiles authored data (data/*.csv) into data.js
  as `window.<ACRONYM>_DATA = {...}`, running data-hygiene guardrails first.

  Usage:  node build-data.mjs           (warnings allowed)
          node build-data.mjs --strict  (warnings promoted to errors)

  Guardrail philosophy: resolve every cross-reference and every asset path
  BEFORE writing data.js. A broken reference caught here is a log line;
  the same reference caught in production is a 404 and a lost user.
  On any error we refuse to write data.js, leaving the last good copy intact.
*/
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

// --- config: rename per game ---
const ACRONYM = "ACRONYM";              // e.g. "VS"  -> window.VS_DATA
const DATA_DIR = "data";
const ASSETS_DIR = "assets";
const OUT = "data.js";
const KNOWN_STAT_KEYS = null;           // set to an array to validate stat keys
// --------------------------------

const STRICT = process.argv.includes("--strict");
const errors = [];
const warnings = [];

/** Bracket-aware CSV parser: commas inside [...] are not separators. */
function parseCSV(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n").filter((l) => l.length);
  if (!lines.length) return [];
  const header = splitRow(lines[0]);
  return lines.slice(1).map((line, i) => {
    const cells = splitRow(line);
    if (cells.length !== header.length) {
      // A common cause is a missing trailing newline on the LAST row —
      // check EOF before hunting for bracket bugs.
      warnings.push(`CSV row ${i + 2}: expected ${header.length} fields, got ${cells.length}`);
    }
    const row = {};
    header.forEach((h, j) => (row[h] = cells[j] ?? ""));
    return row;
  });
}

function splitRow(line) {
  const out = [];
  let cur = "", depth = 0;
  for (const ch of line) {
    if (ch === "[") depth++;
    else if (ch === "]") depth = Math.max(0, depth - 1);
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** Parse a bracketed list cell "[a,b,c]" -> ["a","b","c"]; "" -> []. */
function parseList(cell) {
  if (!cell) return [];
  const inner = cell.replace(/^\[|\]$/g, "").trim();
  return inner ? inner.split(",").map((s) => s.trim()).filter(Boolean) : [];
}

/** Parse "key:val,key:val" -> {key: Number(val)}. */
function parseStats(cell) {
  const out = {};
  for (const pair of parseList(cell)) {
    const [k, v] = pair.split(":").map((s) => s.trim());
    if (k) out[k] = Number(v);
  }
  return out;
}

// --- load authored data ---
// Adapt this to the game's actual CSV files and columns.
const itemsPath = path.join(DATA_DIR, "items.csv");
if (!fs.existsSync(itemsPath)) {
  console.error(`No ${itemsPath} found. Author data first (see WIKI_CONTEXT.md).`);
  process.exit(1);
}
const rawItems = parseCSV(fs.readFileSync(itemsPath, "utf8"));
const items = rawItems.map((r) => ({
  id: r.id,
  name: r.name,
  icon: r.icon || null,
  requires: parseList(r.requires),
  // Trait associations are STRUCTURED DATA, not prose (see
  // references/trait-and-stat-conventions.md). `traits` = "good for this"; `conflicts`
  // = "bad for this" — kept in a SEPARATE channel so a conflict never reads as a positive
  // association on a trait's page or inflates the cross-reference matrix.
  traits: parseList(r.traits),
  conflicts: parseList(r.conflicts),
  stats: parseStats(r.stats),
  blurb: r.blurb || "",
}));

// Traits are their own records: id, name, and the identity `color` that themes every banner
// and matrix column (colours come from DATA, never hard-coded per-trait in CSS).
const traitsPath = path.join(DATA_DIR, "traits.csv");
const rawTraits = fs.existsSync(traitsPath) ? parseCSV(fs.readFileSync(traitsPath, "utf8")) : [];
const traits = rawTraits.map((r) => ({
  id: r.id,
  name: r.name,
  color: r.color || "",
  icon: r.icon || null,
  blurb: r.blurb || "",
}));

// --- guardrails: index, then resolve every reference & asset ---
const index = new Map();
for (const it of items) {
  if (!it.id) { errors.push(`item "${it.name}" has no id`); continue; }
  if (index.has(it.id)) errors.push(`duplicate id "${it.id}"`);
  index.set(it.id, it);
}

const traitIndex = new Map();
for (const t of traits) {
  if (!t.id) { errors.push(`trait "${t.name}" has no id`); continue; }
  if (traitIndex.has(t.id)) errors.push(`duplicate trait id "${t.id}"`);
  traitIndex.set(t.id, t);
  // A trait with no colour breaks the whole --aff-color/--aff-text theming model.
  if (!/^#?[0-9a-fA-F]{6}$/.test(t.color)) warnings.push(`trait "${t.id}" has no valid hex color ("${t.color}")`);
  if (t.icon) {
    const p = path.join(ASSETS_DIR, t.icon);
    if (!fs.existsSync(p)) errors.push(`trait "${t.id}" -> ${p} (missing asset)`);
  }
}

function suggest(target) {
  // simple near-miss hint via lowercase substring / length-1 edit
  const cand = [...index.keys()].find(
    (k) => k.toLowerCase() === target.toLowerCase() ||
           Math.abs(k.length - target.length) <= 1 &&
           k.toLowerCase().startsWith(target.slice(0, 3).toLowerCase())
  );
  return cand ? ` (did you mean "${cand}"?)` : "";
}

for (const it of items) {
  for (const ref of it.requires) {
    if (!index.has(ref)) errors.push(`"${it.id}" requires "${ref}" (no such record)${suggest(ref)}`);
  }
  // Trait/conflict references must resolve to real trait records — a dangling association is a
  // silently broken synergy link (see references/trait-and-stat-conventions.md).
  for (const ref of it.traits) {
    if (!traitIndex.has(ref)) errors.push(`"${it.id}" has trait "${ref}" (no such trait record)`);
  }
  for (const ref of it.conflicts) {
    if (!traitIndex.has(ref)) errors.push(`"${it.id}" conflicts with "${ref}" (no such trait record)`);
  }
  if (it.icon) {
    const p = path.join(ASSETS_DIR, it.icon);
    if (!fs.existsSync(p)) errors.push(`"${it.id}" -> ${p} (missing asset)`);
  }
  if (KNOWN_STAT_KEYS) {
    for (const k of Object.keys(it.stats)) {
      if (!KNOWN_STAT_KEYS.includes(k)) warnings.push(`"${it.id}" grants unknown stat "${k}"`);
    }
  }
}

// --- hygiene report ---
const assetCount = items.filter((i) => i.icon).length + traits.filter((t) => t.icon).length;
console.log("── Data hygiene report ──────────");
console.log(`✓ ${items.length} items, ${traits.length} traits, ${assetCount} asset paths checked`);
if (errors.length) {
  console.log(`✗ ${errors.length} error(s):`);
  errors.forEach((e) => console.log(`    ${e}`));
}
if (warnings.length) {
  console.log(`⚠ ${warnings.length} warning(s):`);
  warnings.forEach((w) => console.log(`    ${w}`));
}
console.log("─".repeat(36));

const hardErrors = errors.length + (STRICT ? warnings.length : 0);
if (hardErrors) {
  console.error(`BUILD FAILED: ${hardErrors} error(s). data.js left untouched.`);
  process.exit(1);
}

// --- write output ---
const data = { items, traits };
fs.writeFileSync(OUT, `window.${ACRONYM}_DATA = ${JSON.stringify(data, null, 0)};\n`);
console.log(`Wrote ${OUT} (window.${ACRONYM}_DATA).`);

// --- cache-bust (see references/cache-and-pwa.md) ---
// Stamp a content hash onto index.html's sub-resource refs, and rotate the
// service worker's BUILD token. WHY: index.html itself CANNOT carry a ?v= (it's
// the entry document) and GitHub Pages serves it max-age=600 with no header
// override — so sw.js (network-first navigations) is what keeps the shell fresh.
// The ?v= hashes make cache-first safe for every sub-resource; the SW build
// token rotation purges stale caches on deploy. Two complementary mechanisms.
{
  const hash8 = (buf) => crypto.createHash("md5").update(buf).digest("hex").slice(0, 8);
  const BUNDLE = [OUT, "app.js", "styles.css"]; // the shipped, cacheable sub-resources

  // 1) Stamp ?v=<per-file hash> onto index.html (adds it if absent, updates if present).
  if (fs.existsSync("index.html")) {
    let idx = fs.readFileSync("index.html", "utf8");
    for (const file of BUNDLE) {
      if (!fs.existsSync(file)) continue;
      const v = hash8(fs.readFileSync(file));
      const esc = file.replace(/\./g, "\\.");
      idx = idx.replace(
        new RegExp(`((?:src|href)=")((?:\\./)?${esc})(?:\\?v=[a-f0-9]+)?(")`, "g"),
        `$1$2?v=${v}$3`
      );
    }
    fs.writeFileSync("index.html", idx);
  }

  // 2) Rotate sw.js BUILD from the COMBINED bundle content, so any change to any
  //    shipped file gives the SW a new cache name (old caches purged on activate).
  if (fs.existsSync("sw.js")) {
    const combined = Buffer.concat(
      BUNDLE.filter((f) => fs.existsSync(f)).map((f) => fs.readFileSync(f))
    );
    const build = hash8(combined);
    let sw = fs.readFileSync("sw.js", "utf8");
    sw = sw.replace(/const BUILD = "[^"]*";/, `const BUILD = "${build}";`);
    fs.writeFileSync("sw.js", sw);
  }
  console.log("cache-bust: stamped index.html ?v=<hash> and rotated sw.js BUILD token.");

  // 3) Precache manifest: enumerate every shipped asset so the service worker can
  //    background-download the full set on load → complete offline (airplane mode),
  //    not just art the user happened to view online. Versioned by a hash of the
  //    sorted path list, so the SW re-precaches only when the asset set changes.
  if (fs.existsSync(ASSETS_DIR)) {
    const urls = [];
    (function walk(dir) {
      for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = `${dir}/${ent.name}`;
        if (ent.isDirectory()) walk(full);
        else urls.push(full.split(path.sep).join("/"));
      }
    })(ASSETS_DIR);
    urls.sort();
    const v = hash8(Buffer.from(urls.join("\n")));
    fs.writeFileSync("precache-list.json", JSON.stringify({ v, urls }));
    console.log(`precache-list.json: ${urls.length} assets (v=${v}) for offline precache.`);
  }
}
