#!/usr/bin/env node
// Läpipeluu ratkaisulistalla päätteettömässä Chromessa (testitila, window.engine). Käyttö:
//   node tools/play.mjs <peli> [ratkaisu.json] [juuri]     (oletus <peli>/ratkaisu.json)
// Ratkaisu: { "alku": "kohta" (valinnainen ?alku=), "askeleet": [askel, ...] }, askel on yksi seuraavista:
//   ["tee", verbi, kohde, esine?]   ["valitse", n]   ["oleta", "JS-lauseke, jonka pitää olla tosi"]
// Tulostaa yhden rivin: OK <peli> <askelia> <aika> | FAIL <peli> askel <i> <askel>: <syy>, ja virheissä
// viimeiset repliikit. Sivun JS-virheet kaatavat ajon. Palaa koodilla 0 tai 1.
import { readFileSync } from "node:fs";
import { open } from "./cdp.mjs";
const [peli = "demo", file, root] = process.argv.slice(2), R = root ?? new URL("..", import.meta.url).pathname;
const sol = JSON.parse(readFileSync(file ?? `${R}/${peli}/ratkaisu.json`, "utf8")), t0 = Date.now();
const P = await open(peli, { root: R, query: "testi" + (sol.alku ? `&alku=${sol.alku}` : "") });
let last = [], code = 0;
const fail = (i, a, why) => {
  console.log(`FAIL ${peli} askel ${i + 1} ${JSON.stringify(a)}: ${why}`);
  if (last.length) console.log("  viimeiset: " + last.slice(-3).join(" | "));
  code = 1;
};
const arg = (a) => a.slice(1).map((x) => JSON.stringify(x)).join(",");
try {
  let v = await P.ev("engine.aloita()"); last = v?.uudet_repliikit ?? [];
  for (const [i, a] of sol.askeleet.entries()) {
    if (P.errors.length) { fail(i, a, "JS-virhe: " + P.errors[0]); break; }
    if (a[0] === "oleta") { if (!(await P.ev(`!!(${a[1]})`))) { fail(i, a, "ehto ei täyty"); break; } continue; }
    v = a[0] === "valitse" ? await P.ev(`engine.valitse(${Number(a[1])})`) : await P.ev(`engine.tee(${arg(a)})`);
    last = [...last, ...(v?.uudet_repliikit ?? [])].slice(-6);
    if (v?.virhe) { fail(i, a, `${v.virhe} (ruutu ${v.ruutu}, kohteet ${(v.kohteet ?? []).join(", ")})`); break; }
  }
  if (!code && P.errors.length) fail(sol.askeleet.length - 1, ["loppu"], "JS-virhe: " + P.errors[0]);
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (!code) console.log(`OK ${peli} ${sol.askeleet.length} askelta ${secs} s`);
} catch (e) { fail(-1, ["ajo"], e.message); }
await P.close();
process.exit(code);
