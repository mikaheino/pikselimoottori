#!/usr/bin/env node
// Kuvavertailu päätteettömässä Chromessa. Käyttö: node tools/shots.mjs <peli> [--hyvaksy] [juuri]
// Näkymät: <peli>/kuvat.json = [{ "nimi": "asema-yo", "tee": "JS, joka asettaa tilan (esim. go('asema', 40, true))" }].
// Jokainen näkymä piirretään, ja canvasin pikseleitä verrataan hyväksyttyyn kuvaan <peli>/kuvat/<nimi>.png.
// Raja: yli RAJA % (oletus 2, ympäristömuuttuja RAJA) muuttuneita pikseleitä = poikkeama; uusi kuva menee
// out/<peli>/<nimi>.png. --hyvaksy kirjoittaa nykyiset kuvat hyväksytyiksi.
// Tulostaa yhden rivin: OK <peli> <n> näkymää | POIKKEAMA <n>: nimi (x %) ... ja palaa koodilla 0 tai 1.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { open } from "./cdp.mjs";
const args = process.argv.slice(2), accept = args.includes("--hyvaksy"), [peli = "demo", root] = args.filter((a) => !a.startsWith("--"));
const R = root ?? new URL("..", import.meta.url).pathname, LIMIT = Number(process.env.RAJA ?? 2);
const views = JSON.parse(readFileSync(`${R}/${peli}/kuvat.json`, "utf8")), base = `${R}/${peli}/kuvat`, out = `${R}/out/${peli}`;
mkdirSync(accept ? base : out, { recursive: true });
const P = await open(peli, { root: R, query: "testi" });
const bad = [], failed = [];
try {
  await P.ev("engine.aloita()");
  for (const v of views) {
    try {
      await P.ev(`(async () => { FIXED_T = 100000; ${v.tee}; CAM.snap = true; await new Promise((r) => setTimeout(r, 120)); })()`);
      const png = await P.ev("cv.toDataURL('image/png')"), file = `${base}/${v.nimi}.png`;
      if (accept) { writeFileSync(file, Buffer.from(png.split(",")[1], "base64")); continue; }
      if (!existsSync(file)) { bad.push(`${v.nimi} (ei hyväksyttyä kuvaa)`); writeFileSync(`${out}/${v.nimi}.png`, Buffer.from(png.split(",")[1], "base64")); continue; }
      const old = "data:image/png;base64," + readFileSync(file).toString("base64");
      const pct = await P.ev(`(async () => { const im = new Image(); im.src = ${JSON.stringify(old)}; await im.decode();
        const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; const x = c.getContext("2d"); x.drawImage(im, 0, 0);
        const a = x.getImageData(0, 0, c.width, c.height).data, b = cv.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) n++;
        return 100 * n / (a.length / 4); })()`);
      if (pct > LIMIT) { bad.push(`${v.nimi} (${pct.toFixed(1)} %)`); writeFileSync(`${out}/${v.nimi}.png`, Buffer.from(png.split(",")[1], "base64")); }
    } catch (e) { failed.push(`${v.nimi}: ${e.message}`); }
  }
  if (P.errors.length) failed.push("JS-virhe: " + P.errors[0]);
} finally { await P.close(); }
if (failed.length) console.log(`FAIL ${peli}: ${failed.join(" | ")}`);
if (accept) console.log(`HYVÄKSYTTY ${peli} ${views.length} näkymää -> ${peli}/kuvat/`);
else if (bad.length) console.log(`POIKKEAMA ${bad.length}/${views.length}: ${bad.join(", ")} -> out/${peli}/`);
else if (!failed.length) console.log(`OK ${peli} ${views.length} näkymää`);
process.exit(failed.length || (!accept && bad.length) ? 1 : 0);
