#!/usr/bin/env node
// Sprite-arkki: kaikki defineSprite-spritet ruutuineen yhteen kuvaan, jotta yksi katsottava kuva riittää.
// Käyttö: node tools/sprites.mjs <peli> [juuri]. Kuva: out/<peli>/spritet.png (4x, tumma ja vaalea tausta).
// Tulostaa yhden rivin: OK <peli> <n> spriteä, <m> ruutua -> polku.
import { mkdirSync, writeFileSync } from "node:fs";
import { open } from "./cdp.mjs";
const [peli = "demo", root] = process.argv.slice(2), R = root ?? new URL("..", import.meta.url).pathname, out = `${R}/out/${peli}`;
mkdirSync(out, { recursive: true });
const P = await open(peli, { root: R, query: "testi" });
try {
  const res = await P.ev(`(() => {
    const names = Object.keys(SPRITES); if (!names.length) return null; const Z = 4, gap = 4;
    const cells = names.map((n) => { const S = SPRITES[n], k = S.hd ? .5 : 1; return { n, S, k, w: Math.ceil((S.w + 2) * k), h: Math.ceil((S.h + 2) * k) }; });
    const W2 = Math.max(...cells.map((c) => c.w * c.S.frames.length + gap * c.S.frames.length)) * Z * 2 + 20, H2 = cells.reduce((a, c) => a + (c.h + gap + 6) * Z, 10);
    const C = document.createElement("canvas"); C.width = W2; C.height = H2; const x = C.getContext("2d"); x.imageSmoothingEnabled = false;
    x.fillStyle = "#1c1a2c"; x.fillRect(0, 0, W2 / 2, H2); x.fillStyle = "#d4d4e0"; x.fillRect(W2 / 2, 0, W2 / 2, H2);
    let y = 8, frames = 0; x.font = "12px monospace";
    for (const c of cells) { x.fillStyle = "#a8a8a8"; x.fillText(c.n, 4, y + 10); y += 14;
      for (let f = 0; f < c.S.frames.length; f++) { const im = spriteCanvas(c.n, f, null); frames++;
        for (const half of [0, W2 / 2]) x.drawImage(im, half + 6 + f * (c.w + gap) * Z, y, im.width * c.k * Z, im.height * c.k * Z); }
      y += (c.h + gap) * Z; }
    return { png: C.toDataURL("image/png"), n: names.length, frames }; })()`);
  if (!res) { console.log(`OK ${peli} 0 spriteä`); }
  else { const f = `${out}/spritet.png`; writeFileSync(f, Buffer.from(res.png.split(",")[1], "base64")); console.log(`OK ${peli} ${res.n} spriteä, ${res.frames} ruutua -> out/${peli}/spritet.png`); }
  if (P.errors.length) { console.log("FAIL JS-virhe: " + P.errors[0]); process.exitCode = 1; }
} catch (e) { console.log(`FAIL ${peli}: ${e.message}`); process.exitCode = 1; }
await P.close();
