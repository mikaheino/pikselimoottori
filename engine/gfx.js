// Pikselimoottori -- piirtoapurit (pikselit, liukuvärit, ditheröinti, taustat, parallaksi, teksti).
"use strict";
// ---------------------------------------------------------------- piirtäminen
// VGA-henki: 320 x 136, liukuvärit Bayer-ditheröintinä eikä sileinä. Staattiset
// taustat piirretään kerran välimuistiin (bgCache), joka ruudussa vain liike.
const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const px = (x, y, c) => r(x, y, 1, 1, c);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
function dither(x, y, w, h, a, b, t = 0.5) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, bay(x + i, y + j) < t ? b : a); }
// Pystysuora liukuväri väripaletin läpi, ditheröity siirtymä jokaisen värin välissä.
function vgrad(x, y, w, h, cols) {
  for (let j = 0; j < h; j++) {
    const f = (j / Math.max(h - 1, 1)) * (cols.length - 1), k = Math.min(Math.floor(f), cols.length - 2), t = f - k;
    for (let i = 0; i < w; i++) px(x + i, y + j, bay(x + i, y + j) < t ? cols[k + 1] : cols[k]);
  }
}
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function noise(x, y, w, h, base, cols, p) { r(x, y, w, h, base); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (rnd() < p) px(x + i, y + j, cols[(rnd() * cols.length) | 0]); }
function disc(cx, cy, rad, c, edge) { for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { const d = i * i + j * j; if (d <= rad * rad) px(cx + i, cy + j, edge && d > (rad - 1) * (rad - 1) ? edge : c); } }
function tri(x, y, w, h, c) { for (let j = 0; j < h; j++) { const ww = Math.round(w * (j + 1) / h); r(x + (w - ww) / 2, y + j, ww, 1, c); } }
// Maavarjo: oletuksena pehmeä ellipsi; GAME.pixelStrict: ditheröity ellipsi paletin tummimmalla sävyllä (ei läpinäkyvyyttä, pikselit pysyvät ruudukossa).
function shadow(x, y, w) { if (!GAME.pixelStrict) { g.fillStyle = "rgba(0,0,0,.35)"; g.beginPath(); g.ellipse(x, y, w, 2, 0, 0, 7); g.fill(); return; }   // oletus: pehmeä kuten osassa 1
  x = Math.round(x); y = Math.round(y); w = Math.max(2, Math.round(w)); const c = pal("muste", 0);
  for (let j = -1; j <= 1; j++) for (let i = -w; i <= w; i++) { const d = (i / w) ** 2 + (j / 1.6) ** 2; if (d <= 1 && bay(x + i, y + j) < .62 - d * .3) px(x + i, y + j, c); } }
// Hehku: oletuksena pehmeä; GAME.pixelStrict: ditheröidyt renkaat lähimmällä paletin värillä (rgb "r,g,b"), tiheys laskee reunaa kohti.
function glow(x, y, rad, rgb, a) {
  if (!GAME.pixelStrict) return glowSoft(x, y, rad, rgb, a);   // oletus: pehmeä hehku kuten osassa 1
  const [R, G, B] = rgb.split(",").map((v) => Math.round(+v)), c = nearestPal("#" + [R, G, B].map((v) => v.toString(16).padStart(2, "0")).join(""));
  x = Math.round(x); y = Math.round(y); rad = Math.round(rad);
  for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) { const d = Math.hypot(i, j) / rad; if (d < 1 && bay(x + i, y + j) < a * (1 - d) * 1.4) px(x + i, y + j, c); }
}
// Pehmeä hehku (oletus): additiivinen liukuväri.
function glowSoft(x, y, rad, rgb, a) { const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.globalCompositeOperation = "lighter"; g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); g.globalCompositeOperation = "source-over"; }
const bgCache = {};
// Parallaksi: kerrokset liikkuvat kameran mukana eri nopeuksilla.
// f = 0 taivas pysyy paikallaan, f = 1 kulkee maailman mukana, f > 1 etualan siluetit ohittavat
// nopeammin. Kerroksen kiinteä osa (paint(w)) piirretään kerran omalle kankaalleen, jonka leveys
// on se osuus, joka kerroksesta koko matkalla näkyy; anim(t, w) piirtää liikkuvat osat samaan siirtoon.
const layerCache = {};
function paintLayer(name, w, fn) { name += VARIANT ? ":" + VARIANT : ""; if (layerCache[name]) return layerCache[name]; const c = document.createElement("canvas"); c.width = w; c.height = H; const prev = g; g = c.getContext("2d"); seed = 7; fn(w); g = prev; return (layerCache[name] = c); }
function parallax(layers, cam, t, worldW = W) {
  for (const L of layers) {
    const w = W + Math.ceil((worldW - W) * L.f); g.save(); g.translate(-Math.round(cam * L.f), 0);
    if (L.paint) g.drawImage(paintLayer(L.name, w, L.paint), 0, 0);
    L.anim?.(t, w); g.restore();
  }
}
// Ajelehtiva kerros: kuvio maalataan kerran kahden ruudun levyiseksi ja kierrätetään vaakaan
// nopeudella speed (px/s). Pilvikerrokset eri nopeuksilla antavat syvyyden paikallaankin.
function drift(name, speed, paint, t) { const c = paintLayer(name, W * 2, paint), n = W * 2, ox = -Math.round((((t / 1000 * speed) % n) + n) % n);   /* negatiivinen nopeus: vastakkaiseen suuntaan ilman aukkoa */ g.drawImage(c, ox, 0); g.drawImage(c, ox + W * 2, 0); }
// Pallopilvien nauha ajelehtivaan kerrokseen: [x, y, leveys] annetulla värillä, toistettuna
// ruudun välein, jotta kahden ruudun kierto on saumaton.
function puffBand(clouds, c, hi) { for (const [x0, y, w] of clouds) for (const x of [x0, x0 + W]) { const n = Math.max(2, Math.round(w / 9));
  for (let k = 0; k < n; k++) { const rad = Math.round(4 + 4 * Math.abs(Math.sin(k * 1.7 + x0))), cy = y + 8 - rad * .6 + (k % 2) * 2;
    disc(Math.round(x + w * (k + .5) / n), Math.round(cy), rad, c); if (hi) px(Math.round(x + w * (k + .5) / n - rad * .4), Math.round(cy - rad * .7), hi); } } }
// Kamera seuraa kulkijaa: lead = kulkijan paikka ruudulla (0..1), reunoilla kamera pysähtyy.
const camFollow = (x, worldW, lead = .4) => Math.max(0, Math.min(worldW - W, Math.round(x - W * lead)));
function paintBg(name, fn) { name += VARIANT ? ":" + VARIANT : ""; if (bgCache[name]) return bgCache[name]; const c = document.createElement("canvas"); c.width = W; c.height = H; const prev = g; g = c.getContext("2d"); seed = 7; fn(); g = prev; return (bgCache[name] = c); }
function starfield(n, maxY, s0) { seed = s0; const out = []; for (let i = 0; i < n; i++) out.push([(rnd() * W) | 0, (rnd() * maxY) | 0, rnd()]); return out; }
// Perspektiivi: lattia ulottuu syvälle kuvaan, horisontti on ylhäällä ja hahmot skaalautuvat (depth).
// Staattinen osa piirretään kerran välimuistiin (paintBg); tilasta riippuvat esineet ovat propseja.

// Täytetty monikulmio (perspektiivitasot: seinät, lattiat, tiskit).
// Täytetty monikulmio rivi kerrallaan kokonaisin pikselein (ei reunapehmennystä).
function fillPoly(pts, c) {
  const ys = pts.map((p) => p[1]), y0 = Math.ceil(Math.min(...ys) - .5), y1 = Math.floor(Math.max(...ys) - .5); g.fillStyle = c;
  for (let y = y0; y <= y1; y++) { const cy = y + .5, xs = [];
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
      if ((ay <= cy && by > cy) || (by <= cy && ay > cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((p, q) => p - q);
    for (let k = 0; k + 1 < xs.length; k += 2) { const a0 = Math.round(xs[k]), a1 = Math.round(xs[k + 1]); if (a1 > a0) g.fillRect(a0, y, a1 - a0, 1); } }
}
// Viiva kokonaisin pikselein (Bresenham); w = paksuus pikseleinä.
function lineC(x0, y0, x1, y1, c, w = 1) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); g.fillStyle = c; const o = Math.floor((w - 1) / 2);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (let n = 0; n < 2000; n++) { g.fillRect(x0 - o, y0 - o, w, w); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
}
const lerp = (a, b, k) => a + (b - a) * k;

// =============================================================== KYLTTIFONTTI

// 3x5-pikselifontti kylttejä varten (selainfontti ei ehkä ole ladattu kun tausta välimuistitetaan).
const FONT3 = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100",
  G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", R: "110101110101101", S: "011100010001110",
  T: "111010010010010", U: "101101101101111", V: "101101101101010", Y: "101101010010010", "Ä": "101010101111101", "Ö": "101010101101010",
  "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "111001111001111", "4": "101101111001001",
  "5": "111100111001111", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111", "9": "111101111001111", " ": "000000000000000", "-": "000000111000000", ".": "000000000000010",
  W: "101101101111101", X: "101101010101101", Z: "111001010100111", Q: "010101101111011", ":": "000010000010000", ",": "000000000010100",
  "/": "001001010100100", "!": "010010010000010", "?": "110001010000010", ">": "100010001010100", "+": "000010111010000",
  "–": "000000111000000", "·": "000000010000000", "'": "010010000000000", '"': "101101000000000", "(": "001010010010001",
  ")": "100010010010100", "#": "010111010111010", "@": "010101111100011", "%": "101001010100101", "Å": "010000010101111",
  "&": "010101010101011", "*": "000101010101000", "=": "000111000111000", "<": "001010100010001", "_": "000000000000111",
};
// Kylttiteksti 3x5: pienet kirjaimet piirretään isoina; tuntematon merkki on väli.
function text3(s, x, y, c, sc = 1) {
  for (const ch of String(s).toUpperCase()) { const gl = FONT3[ch] ?? FONT3[" "];
    for (let k = 0; k < 15; k++) if (gl[k] === "1") r(x + (k % 3) * sc, y + Math.floor(k / 3) * sc, sc, sc, c);
    x += 4 * sc; }
}
const text3w = (s, sc = 1) => [...String(s)].length * 4 * sc - sc;
const text3c = (s, cx, y, c, sc = 1) => text3(s, Math.round(cx - text3w(s, sc) / 2), y, c, sc);   // keskitetty
const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);

// Sanamaski: sana täyttää ruudun, ja peli näkyy vain kirjainten läpi; muu on mustaa.
// Sisältö antaa sanan ja 7 x 7 -glyyfit: throughWord(drawScene, t, { word, glyphs, ... }).
const WORD = { acc: null, last: 0, z: null, click: 0 };
const WORD_BUF = {};
function wordBuf(key, w, h) {
  w = w || W; h = h || H;
  const c = WORD_BUF[key];
  if (c && c.width === w && c.height === h) return c;
  const n = document.createElement("canvas"); n.width = w; n.height = h;
  return (WORD_BUF[key] = n);
}
const WORD_FINE = 8;
function wordMetrics(letterH, n = 5) {
  const cell = Math.max(WORD_FINE, Math.round(letterH / 7 / WORD_FINE) * WORD_FINE);
  const gap = Math.max(cell, Math.round(cell * .85 / WORD_FINE) * WORD_FINE);
  const lw = 7 * cell, word = n * lw + (n - 1) * gap;
  return { cell, gap, lw, word, h: 7 * cell, px: cell / WORD_FINE };
}
function wordMaxH(n = 5) {
  for (let h = H; h >= 14; h--) {
    const m = wordMetrics(h, n);
    if (m.word + 16 <= W && m.h + 28 <= H) return m.h;
  }
  return 42;
}
function stampWord(ctx, word, glyphs, cx, cy, letterH, color, count, fatAdd, sc) {
  sc = sc || 1;
  const L = word.length, m = wordMetrics(letterH, L), fat = Math.max(0, Math.round((m.px + (fatAdd ?? 0)) * sc));
  const n = Math.max(0, Math.min(L, count ?? L));
  const cell = Math.round(m.cell * sc), gap = Math.round(m.gap * sc), lw = 7 * cell, ww = L * lw + (L - 1) * gap, hh = 7 * cell;
  let x = Math.round(cx * sc - ww / 2), y = Math.round(cy * sc - hh / 2);
  const pad = fat + 4 * sc;
  y = Math.max(pad, Math.min(H * sc - hh - pad, y));
  x = Math.max(pad, Math.min(W * sc - ww - pad, x));
  ctx.fillStyle = color;
  for (let li = 0; li < n; li++) {
    const gl = glyphs[word[li]];
    if (gl) for (let j = 0; j < 7; j++) for (let i = 0; i < 7; i++) {
      if (gl[j][i] !== "1") continue;
      ctx.fillRect(x + i * cell - fat, y + j * cell - fat, cell + fat * 2, cell + fat * 2);
    }
    x += lw + gap;
  }
}
function wordWipe(ctx, w, h) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);
}
function wordAge(t) {
  if (WORD.acc == null) { WORD.last = t; WORD.acc = 0; return 0; }
  let dt = t - WORD.last;
  WORD.last = t;
  if (!(dt > 0)) dt = 0;
  if (dt > 40) dt = 40;
  WORD.acc += dt;
  return WORD.acc;
}
// drawScene(t) piirtää pelin globaalilla g:llä (320 x 136).
// opt: { word, glyphs, grow, hold, spell, byClick, letterFrom, letterTo, zoomFrom, zoomTo, focusX, focusY, hd, ringOut, ringIn }.
function throughWord(drawScene, t, opt = {}) {
  const word = opt.word ?? "", glyphs = opt.glyphs ?? {}, L = word.length || 1;
  const spell = opt.spell ?? 4500, hold = opt.hold ?? 0, grow = opt.grow ?? 4200;
  const byClick = !!opt.byClick;
  const letters = byClick ? Math.min(L, WORD.click ?? 0) : (() => {
    const age = wordAge(t), step = spell / L;
    return Math.min(L, Math.floor(age / step) + (age > 0 ? 1 : 0));
  })();
  const k = byClick ? ease((WORD.click ?? 0) / L) : ease(Math.max(0, wordAge(t) - spell - hold) / grow);
  const cap = wordMaxH(L);
  const letterH = Math.min(cap, (opt.letterFrom ?? 22) + k * ((opt.letterTo ?? cap) - (opt.letterFrom ?? 22)));
  const z0 = opt.zoomFrom ?? 1, z1 = opt.zoomTo ?? 1, zWant = z0 + (z1 - z0) * k;
  if (WORD.z == null) WORD.z = zWant;
  WORD.z += (zWant - WORD.z) * 0.14;
  const z = WORD.z;
  const hd = Math.max(1, Math.min(8, opt.hd ?? 1)), hw = W * hd, hh = H * hd;
  const prev = g, scn = wordBuf("scene", hw, hh), lt = wordBuf("letters", hw, hh), zm = wordBuf("zoom", hw, hh);
  const cut = wordBuf("cut", hw, hh), ring = wordBuf("ring", hw, hh);
  const sg = scn.getContext("2d"), lg = lt.getContext("2d"), zg = zm.getContext("2d"), cg = cut.getContext("2d"), rg = ring.getContext("2d");
  wordWipe(sg, hw, hh); g = sg; sg.setTransform(hd, 0, 0, hd, 0, 0); drawScene(t); g = prev;
  wordWipe(zg, hw, hh);
  if (z > 1.001) {
    const sw = W / z * hd, sh = H / z * hd, fx = (opt.focusX ?? W / 2) * hd, fy = (opt.focusY ?? H / 2) * hd;
    const sx = Math.max(0, Math.min(hw - sw, fx - sw / 2)), sy = Math.max(0, Math.min(hh - sh, fy - sh / 2));
    zg.drawImage(scn, sx, sy, sw, sh, 0, 0, hw, hh);
  } else zg.drawImage(scn, 0, 0);
  const cx = W / 2, cy = H / 2 + 4;
  const ringOut = opt.ringOut ?? "#5cfcfc", ringIn = opt.ringIn ?? "#fc5cac";
  wordWipe(lg, hw, hh); stampWord(lg, word, glyphs, cx, cy, letterH, "#fff", letters, 0, hd);
  const glow = wordBuf("glow", hw, hh), gg = glow.getContext("2d");
  wordWipe(gg, hw, hh); stampWord(gg, word, glyphs, cx, cy, letterH, ringOut, letters, 3, hd);
  gg.globalCompositeOperation = "destination-out";
  gg.drawImage(lt, 0, 0);
  gg.globalCompositeOperation = "source-over";
  wordWipe(rg, hw, hh); stampWord(rg, word, glyphs, cx, cy, letterH, ringIn, letters, 2, hd);
  rg.globalCompositeOperation = "destination-out";
  rg.drawImage(lt, 0, 0);
  rg.globalCompositeOperation = "source-over";
  wordWipe(cg, hw, hh);
  cg.drawImage(lt, 0, 0); cg.globalCompositeOperation = "source-in"; cg.drawImage(zm, 0, 0); cg.globalCompositeOperation = "source-over";
  const outW = cv.width, outH = cv.height;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.fillStyle = "#080414"; g.fillRect(0, 0, outW, outH);
  g.drawImage(cut, 0, 0, hw, hh, 0, 0, outW, outH);
  g.globalAlpha = .72;
  g.drawImage(glow, 0, 0, hw, hh, 0, 0, outW, outH);
  g.globalAlpha = .88;
  g.drawImage(ring, 0, 0, hw, hh, 0, 0, outW, outH);
  g.globalAlpha = 1;
  g.restore();
}
