#!/usr/bin/env node
// Piirtonopeus päätteettömässä Chromessa, prosessori hidastettuna (oletus 4x, kuin halpa puhelin; HIDASTUS).
// Käyttö: node tools/perf.mjs <peli> [juuri]. Näkymät samasta <peli>/kuvat.json:sta kuin shots.mjs.
// Mittaa yhden kokonaisen ruudun piirron (huone, hahmot, valot, striimi) 60 kertaa ja raportoi p95:n.
// Raja: RAJA ms (oletus 8; 60 fps:n ruutu on 16,7 ms). Tulostaa yhden rivin: OK <peli> p95 max <x> ms | HIDAS ...
import { readFileSync } from "node:fs";
import { open } from "./cdp.mjs";
const [peli = "demo", root] = process.argv.slice(2), R = root ?? new URL("..", import.meta.url).pathname;
const LIMIT = Number(process.env.RAJA ?? 8), SLOW = Number(process.env.HIDASTUS ?? 4);
const views = JSON.parse(readFileSync(`${R}/${peli}/kuvat.json`, "utf8")).filter((v) => !/title = true/.test(v.tee));
const P = await open(peli, { root: R, query: "testi" }), res = [];
try {
  await P.ev("engine.aloita()"); await P.send("Emulation.setCPUThrottlingRate", { rate: SLOW });
  for (const v of views) {
    await P.ev(`(async () => { ${v.tee}; await new Promise((r) => setTimeout(r, 80)); })()`);
    const ms = await P.ev(`(() => { const s = room(), out = []; for (let i = 0; i < 60; i++) { const t = performance.now() + i * 16, a = performance.now();
      VARIANT = roomVariant(); g.save(); s.draw(t); for (const A of s.actors ?? []) if (!A.hidden?.()) A.draw(t, false); extrasOf(s, t).forEach((e) => e.draw());
      GAME.player(st.x, st.y, st.dir, 0, st, depth(st.y)); if (s.light) drawLight(s.light, t); s.post?.(t); g.restore(); streamDraw(t); out.push(performance.now() - a); }
      out.sort((x, y) => x - y); return [out[30], out[56]]; })()`);
    res.push([v.nimi, ...ms]);
  }
  if (P.errors.length) throw new Error("JS-virhe: " + P.errors[0]);
} catch (e) { console.log(`FAIL ${peli}: ${e.message}`); await P.close(); process.exit(1); }
await P.close();
const worst = res.reduce((a, b) => (b[2] > a[2] ? b : a), ["", 0, 0]), slow = res.filter((x) => x[2] > LIMIT);
const fmt = (x) => `${x[0]} ${x[2].toFixed(1)} ms`;
console.log(slow.length ? `HIDAS ${peli} (${SLOW}x, raja ${LIMIT} ms): ${slow.map(fmt).join(", ")}` : `OK ${peli} p95 max ${fmt(worst)} (${SLOW}x hidastus, ${res.length} näkymää)`);
process.exit(slow.length ? 1 : 0);
