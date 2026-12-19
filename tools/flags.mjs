#!/usr/bin/env node
// Lippujen ja pisteiden tarkistus lähdekoodista (ei käynnistä peliä). Käyttö: node tools/flags.mjs [peli] [juuri]
// Löytää:
//   - liput, joita luetaan mutta ei aseteta missään (pulma ei aukea),
//   - iq()-avaimet, joita ei ole pisterekisterissä (points.js), ja rekisterin avaimet, joita mikään ei anna,
//   - iq(avain, n) -kutsut, joiden n poikkeaa rekisteristä.
// Aloituskohtien esiasetukset (main.js, defineStart) eivät kelpaa asetuskohdaksi: ne ovat testioikoteitä.
// Dynaamiset avaimet (f[`x_${...}`]) listataan erikseen, koska niitä ei voi tarkistaa staattisesti.
// Tulostaa OK tai rivit ja palaa koodilla 1.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
const G = (process.argv[3] ? new URL(process.argv[3].replace(/\/?$/, "/"), "file://" + process.cwd() + "/") : new URL("../", import.meta.url)).pathname, peli = process.argv[2] ?? "demo";
if (!/^[a-z0-9]+$/.test(peli)) { console.log(`FAIL peli: vain a-z ja 0-9 (${peli})`); process.exit(1); }
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; });
const files = [...walk(G + peli), ...walk(G + "engine")].map((p) => ({ p: p.slice(G.length), s: readFileSync(p, "utf8").replace(/\/\/[^\n]*/g, "") }));
const F = String.raw`(?:\bf|st\.flags|\bflags)`, FE = String.raw`(?:st\.flags)`, ID = String.raw`([A-Za-z_$][\w$]*)`;
const reads = new Map(), writes = new Set(), prefixes = new Set(), dyn = [];
const note = (m, k, p) => { if (!m.has(k)) m.set(k, p); };
for (const { p, s } of files) {
  const preset = p.endsWith("/main.js"), FX = p.startsWith("engine/") ? FE : F;   // moottorissa f on muuta (esim. äänisuodatin)
  for (const m of s.matchAll(new RegExp(`${FX}\\.${ID}`, "g"))) {
    const after = s.slice(m.index + m[0].length, m.index + m[0].length + 4);
    if (/^\s*(=(?!=)|\+\+|--|\+=|-=|\?\?=|\|\|=)/.test(after)) { if (!preset) writes.add(m[1]); } else if (!p.startsWith("engine/")) note(reads, m[1], p);   // moottori lukee valinnaisia lippuja
  }
  if (!preset) for (const m of s.matchAll(new RegExp(`Object\\.assign\\(${F}\\s*,\\s*\\{([^}]*)\\}`, "g")))
    for (const k of m[1].matchAll(new RegExp(`${ID}\\s*:`, "g"))) writes.add(k[1]);
  if (!preset) for (const m of s.matchAll(/\b(?:kerran|lippu):\s*"([A-Za-z_$][\w$]*)"/g)) writes.add(m[1]);   // dialog()-data (engine/talk.js)
  if (!preset) for (const m of s.matchAll(/\b(?:once:\s*|callOnce\(\s*)"([A-Za-z_$][\w$]*)"/g)) writes.add(m[1]);   // give(k, { once }) ja callOnce(lippu)
  for (const m of s.matchAll(new RegExp(`${F}\\[([^\\]]+)\\]`, "g"))) {
    const pre = m[1].match(/^`([A-Za-z_$][\w$]*)\$\{/), set = /^\s*=(?!=)/.test(s.slice(m.index + m[0].length, m.index + m[0].length + 3));
    if (pre && set && !preset) prefixes.add(pre[1]); else dyn.push(`${p}: ${m[0]}`);     // st.flags[`puhelu${n}`] = ... -> puhelu*
  }
}
// Tunnetut vanhat liput, joita luetaan mutta ei enää aseteta (käyttäjä hyväksynyt): game/<peli>/flags.json { "ok": { lippu: syy } }
let OK = {}; try { OK = JSON.parse(readFileSync(`${G}${peli}/flags.json`, "utf8")).ok ?? {}; } catch { /* ei poikkeuksia */ }
const out = [];
for (const [k, p] of reads) if (!writes.has(k) && !OK[k] && ![...prefixes].some((x) => k.startsWith(x))) out.push(`lippu luetaan, mutta sitä ei aseteta: ${k} (${p})`);
// pisteet
let POINTS = {};
try { runInNewContext(readFileSync(`${G}${peli}/points.js`, "utf8"), { definePoints: (o) => (POINTS = o) }); } catch { out.push(`${peli}/points.js puuttuu tai ei lataudu`); }
const given = new Map();
for (const { p, s } of files) {
  for (const m of s.matchAll(/\biq\(\s*"([\w]+)"\s*(?:,\s*(\d+))?\s*\)/g)) { given.set(m[1], p); if (m[2] && POINTS[m[1]] && +m[2] !== POINTS[m[1]][0]) out.push(`iq("${m[1]}", ${m[2]}) != rekisteri ${POINTS[m[1]][0]} (${p})`); }
  for (const m of s.matchAll(/\biq:\s*"([\w]+)"/g)) given.set(m[1], p);
  if (/\bGAME\.outPoints\s*=\s*[1-9]/.test(s)) given.set("ulkona", p);   // moottori antaa (engine/page.js), kun sisältö asettaa GAME.outPoints     // datassa: { iq: "v_pohja" } -> iq(Q.iq)
}
for (const [k, p] of given) if (!(k in POINTS)) out.push(`iq-avain puuttuu rekisteristä: ${k} (${p})`);
for (const k of Object.keys(POINTS)) if (!given.has(k)) out.push(`rekisterin avainta ei anna mikään: ${k}`);
if (dyn.length) out.push(...[...new Set(dyn)].map((d) => `huom. dynaaminen lippu (ei tarkistettu): ${d}`));
const fails = out.filter((l) => !l.startsWith("huom."));
console.log(fails.length ? out.join("\n") : `OK ${reads.size} lippua, ${Object.keys(POINTS).length} pistekohtaa${dyn.length ? `\n${out.join("\n")}` : ""}`);
process.exit(fails.length ? 1 : 0);
