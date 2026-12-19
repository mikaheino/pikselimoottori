#!/usr/bin/env node
// Grafiikan tarkistin päätteettömässä Chromessa. Käyttö: node tools/art.mjs <peli> [juuri]. Näkymät: <peli>/kuvat.json.
//   pikselikoko: maailmakerroksen PXS x PXS -lohkot, jotka eivät ole yhtä väriä (pehmennys, murto-osat, skaalaus).
//                HD-alueet (kasvot, hd(), hdImage, hd-spritet, huoneen nimi) eivät kuulu tarkistukseen. Raportti;
//                FAIL vain jos yli RAJA_PIKSELI % (oletus 100 = vain raportti).
//   paletti:     maailmakerroksen pikselit, jotka eivät ole PAL-paletissa; vain jos peli asettaa GAME.palette = true.
//   luettavuus:  jokainen näkyvä kohde (ei lattia, ei uloskäynti) erottuu ympäristöstään: kirkkausero tai sisäinen
//                vaihtelu vähintään RAJA_KONTRASTI (oletus 10). Liian huomaamaton kohde = FAIL (pikselijahti).
// Tulostaa yhden rivin: OK <peli> ... | FAIL <peli>: ... ja palaa koodilla 0 tai 1.
import { readFileSync } from "node:fs";
import { open } from "./cdp.mjs";
const [peli = "demo", root] = process.argv.slice(2), R = root ?? new URL("..", import.meta.url).pathname;
const LIM_PX = Number(process.env.RAJA_PIKSELI ?? 100), LIM_C = Number(process.env.RAJA_KONTRASTI ?? 10);
const views = JSON.parse(readFileSync(`${R}/${peli}/kuvat.json`, "utf8")).filter((v) => !/title = true/.test(v.tee));
const P = await open(peli, { root: R, query: "testi" }), rows = [], fails = [];
try {
  await P.ev("engine.aloita()");
  for (const v of views) {
    await P.ev(`(async () => { ${v.tee}; await new Promise((r) => setTimeout(r, 150)); })()`);
    const m = await P.ev(`(() => {
      const k = PXS, w = cv.width, h = cv.height, d = cv.getContext("2d").getImageData(0, 0, w, h).data, boxes = HD_BOXES.slice();
      const inHd = (x, y) => boxes.some(([bx, by, bw, bh]) => x >= bx - 1 && x < bx + bw + 1 && y >= by - 1 && y < by + bh + 1);
      const hex = (i) => "#" + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");
      let blocks = 0, mixed = 0, cnt = 0, off = 0;
      for (let y = 0; y < 136; y++) for (let x = 0; x < 320; x++) { if (inHd(x, y)) continue; blocks++;
        const i0 = ((y * k) * w + x * k) * 4; let same = true;
        for (let j = 0; j < k && same; j++) for (let i = 0; i < k; i++) { const q = (((y * k + j) * w) + x * k + i) * 4; if (Math.abs(d[q] - d[i0]) + Math.abs(d[q + 1] - d[i0 + 1]) + Math.abs(d[q + 2] - d[i0 + 2]) > 6) { same = false; break; } }
        if (!same) mixed++; if (GAME.palette) { cnt++; if (!PAL_SET.has(hex(i0))) off++; } }
      const lum = (x, y) => { const q = ((Math.round(y) * k) * w + Math.round(x) * k) * 4; return d[q] * .3 + d[q + 1] * .59 + d[q + 2] * .11; };
      const weak = [];
      for (const p of room()?.spots ?? []) { if ((p.hidden && p.hidden()) || p.floor || p.exit || p.w * p.h > 40 * 40) continue;
        let si = 0, ni = 0, sq = 0, so = 0, no = 0;
        for (let y = Math.max(0, p.y); y < Math.min(136, p.y + p.h); y++) for (let x = Math.max(0, p.x); x < Math.min(320, p.x + p.w); x++) { const l = lum(x, y); si += l; sq += l * l; ni++; }
        for (let y = Math.max(0, p.y - 3); y < Math.min(136, p.y + p.h + 3); y++) for (let x = Math.max(0, p.x - 3); x < Math.min(320, p.x + p.w + 3); x++) { if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) continue; so += lum(x, y); no++; }
        if (!ni || !no) continue; const mi = si / ni, sd = Math.sqrt(Math.max(0, sq / ni - mi * mi)), c = Math.max(Math.abs(mi - so / no), sd);
        if (c < ${LIM_C}) weak.push(p.name + " " + c.toFixed(0)); }
      return { mixed: 100 * mixed / Math.max(1, blocks), off: cnt ? 100 * off / cnt : null, weak, hd: boxes.length }; })()`);
    rows.push([v.nimi, m]);
    if (m.weak.length) fails.push(`${v.nimi}: huomaamaton kohde ${m.weak.join(", ")}`);
    if (m.mixed > LIM_PX) fails.push(`${v.nimi}: pikselikoko ${m.mixed.toFixed(1)} %`);
  }
  if (P.errors.length) fails.push("JS-virhe: " + P.errors[0]);
} catch (e) { fails.push(e.message); }
await P.close();
const worst = rows.reduce((a, b) => (b[1].mixed > a[1].mixed ? b : a), ["-", { mixed: 0 }]);
const palTxt = rows.some((r) => r[1].off != null) ? `, paletin ulkopuolella max ${Math.max(...rows.map((r) => r[1].off ?? 0)).toFixed(1)} %` : "";
const summary = `pikselikoko max ${worst[1].mixed.toFixed(1)} % (${worst[0]})${palTxt}, luettavuus ${fails.some((f) => f.includes("huomaamaton")) ? "HEIKKO" : "OK"}`;
console.log(fails.length ? `FAIL ${peli}: ${fails.join(" | ")} (${summary})` : `OK ${peli} ${rows.length} näkymää: ${summary}`);
process.exit(fails.length ? 1 : 0);
