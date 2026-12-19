// Pikselimoottori -- väripaletti: materiaalit sävyportaina (1990-luvun VGA-seikkailupelien tapaan).
"use strict";
// Jokainen materiaali on porras tummasta vaaleaan. pal("iho", 2) = sävy 2; shade("iho", 2, -1) = yhtä tummempi.
// Sääntöjä (docs/tyyli.md): valo tulee ylävasemmalta, ääriviiva on materiaalin tummin sävy (ei musta),
// varjot ja hehkut ditheröidään paletin väreillä (ei läpinäkyvyyttä). definePalette({ nimi: [...] }) lisää
// tai korvaa portaita; tools/art.mjs tarkistaa, että ruudun pikselit ovat paletissa.
const PAL = {
  muste: ["#0c0a14", "#1c1a2c", "#2c2a44"],
  taivas: ["#1c2450", "#2c3c7c", "#3c5ca8", "#5c8cd0", "#8cbcec", "#c8e0f4"],
  ilta: ["#3c1c3c", "#6c2c4c", "#a8445c", "#e0745c", "#f8b87c"],
  iho: ["#4c2c1c", "#7c4c2c", "#b87c54", "#e0ac84", "#f8d8b8"],
  puu: ["#2c1810", "#4c2c18", "#7c4c28", "#a87440", "#d0a064"],
  kivi: ["#24242c", "#3c3c48", "#5c5c6c", "#848494", "#acacbc", "#d4d4e0"],
  lehti: ["#142c1c", "#1c4c24", "#2c7430", "#549c3c", "#94c85c"],
  puna: ["#3c0c10", "#6c1418", "#a82424", "#d84c3c", "#f88c6c"],
  kulta: ["#4c340c", "#7c5c14", "#b48c1c", "#e8c81c", "#fcec8c"],
  sini: ["#141c44", "#1c2c74", "#2c4ca8", "#4c7cd8", "#8cb4f4"],
  turkoosi: ["#0c343c", "#145c64", "#2c8c94", "#5cc4c4", "#a8ecec"],
  violetti: ["#24143c", "#3c2464", "#5c3c94", "#8c64c4", "#bc9ce8"],
  valko: ["#e8e8f0", "#fcfcfc"],
};
const PAL_SET = new Set();
const palIndex = () => { PAL_SET.clear(); for (const ramp of Object.values(PAL)) for (const c of ramp) PAL_SET.add(c.toLowerCase()); };
palIndex();
function definePalette(o) { Object.assign(PAL, o); palIndex(); }
// Sävy materiaalin portaasta; ylitykset rajataan portaan päihin.
function pal(name, lvl = 2) { const p = PAL[name]; if (!p) throw new Error(`paletissa ei ole: ${name}`); return p[Math.max(0, Math.min(p.length - 1, lvl))]; }
const shade = (name, lvl, d) => pal(name, lvl + d);
// Lähin paletin väri annetulle hex-värille (sisällön vanhojen värien siirtoon).
function nearestPal(hex) {
  const h = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), [a, b, c] = h(hex); let best = null, bd = 1e9;
  for (const p of PAL_SET) { const [x, y, z] = h(p), d = (a - x) ** 2 * .3 + (b - y) ** 2 * .59 + (c - z) ** 2 * .11; if (d < bd) { bd = d; best = p; } }
  return best;
}
