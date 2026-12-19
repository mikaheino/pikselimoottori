#!/usr/bin/env node
// Esineiden ja tavoitteiden staattinen tarkistus (ei käynnistä peliä). Käyttö: node tools/route.mjs [peli] [juuri]
// Löytää umpikujien tavallisimmat syyt:
//   - esine, jota tarkistetaan (has / "Käytä:x" / "Anna") mutta jota mikään ei anna (give),
//   - esine, joka kulutetaan (take) mutta jota tarvitaan muualla, eikä sen antoa ole suojattu once-lipulla
//     (pelaaja voi käyttää sen väärään paikkaan ensin; tarkista käsin, saako sen uudelleen),
//   - defineGoals-tavoite ilman vihjettä.
// Heuristiikka: ei todista reittiä, mutta osoittaa kohdat, jotka pitää käydä läpi. OK tai rivit ja koodi 1.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
const G = (process.argv[3] ? new URL(process.argv[3].replace(/\/?$/, "/"), "file://" + process.cwd() + "/") : new URL("../", import.meta.url)).pathname, peli = process.argv[2] ?? "demo";
if (!/^[a-z0-9]+$/.test(peli)) { console.log(`FAIL peli: vain a-z ja 0-9 (${peli})`); process.exit(1); }
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith(".js") ? [p] : []; });
const files = walk(G + peli).map((p) => ({ p: p.slice(G.length), s: readFileSync(p, "utf8").replace(/\/\/[^\n]*/g, "") }));
const gives = new Map(), takes = new Map(), needs = new Map(), onceGive = new Set(), out = [];
const add = (m, k, p) => { if (!m.has(k)) m.set(k, new Set()); m.get(k).add(p); };
for (const { p, s } of files) {
  for (const m of s.matchAll(/\bgive\(\s*"(\w+)"\s*(,\s*\{\s*once)?/g)) { add(gives, m[1], p); if (m[2]) onceGive.add(m[1]); }
  for (const m of s.matchAll(/\btake\(\s*"(\w+)"/g)) add(takes, m[1], p);
  for (const m of s.matchAll(/\bhas\(\s*"(\w+)"/g)) add(needs, m[1], p);
  for (const m of s.matchAll(/"(?:Käytä|Anna|Näytä):(\w+)"|(?:Käytä|Anna|Näytä):(\w+)"?\s*[:(]/g)) add(needs, m[1] ?? m[2], p);
  for (const blk of s.matchAll(/defineGoals\(\[([\s\S]*?)\]\);/g))
    for (const m of blk[1].matchAll(/\{\s*id:\s*"(\w+)"[\s\S]*?\},?\s*(?=\{\s*id:|$)/g)) if (!/hint:/.test(m[0])) out.push(`tavoite ilman vihjettä: ${m[1]} (${p})`);
}
for (const [k, ps] of needs) if (!gives.has(k)) out.push(`esinettä tarvitaan, mutta mikään ei anna sitä: ${k} (${[...ps].join(", ")})`);
for (const [k, ps] of takes) if (needs.has(k) && (needs.get(k).size > 1 || [...needs.get(k)].some((p) => !ps.has(p))) && !onceGive.has(k))
  out.push(`esine kulutetaan, mutta sitä tarvitaan muuallakin: ${k} (take: ${[...ps].join(", ")}; tarve: ${[...needs.get(k)].join(", ")})`);
console.log(out.length ? out.join("\n") : `OK ${gives.size} annettavaa esinettä, ${takes.size} kulutettavaa`);
process.exit(out.length ? 1 : 0);
