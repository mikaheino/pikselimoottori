// Pikselimoottori -- spritet datana: hahmot ja esineet merkkiruudukkoina, ruudut, peilaus, värinvaihto, ääriviiva.
"use strict";
// defineSprite(nimi, { pal: { a: "#rrggbb", ... }, frames: [["..aab..", ...], ...], anchor: [x, y], outline, hd })
//   Jokainen merkki on yksi pikseli; "." ja " " ovat läpinäkyviä. anchor = jalkojen kohta (oletus alareunan keskus).
//   outline: väri tai true (tummin sävy viereisistä pikseleistä), lisätään läpinäkyviin pikseleihin kuvan ympärille.
//   hd: true -> ruudukko on 2x tarkka (piirretään puolikkaina maailman pikseleinä kankaan tarkkuudella, SVGA-objekti).
// drawSprite(nimi, x, y, { frame, flip, recolor: { a: "#..." }, sc }) piirtää; ruudut välimuistissa kankaina.
// animFrame(t, fps, n) = nykyinen ruutu (0..n-1) ajasta.
const SPRITES = {}, SPRITE_CACHE = {};
function defineSprite(name, def) {
  const frames = def.frames.map((f) => (typeof f === "string" ? f.split("\n").filter((l) => l.length) : f));
  const h = Math.max(...frames.map((f) => f.length)), w = Math.max(...frames.flatMap((f) => f.map((l) => l.length)));
  SPRITES[name] = { ...def, frames, w, h, anchor: def.anchor ?? [Math.floor(w / 2), h] };
  for (const k of Object.keys(SPRITE_CACHE)) if (k.startsWith(name + "|")) delete SPRITE_CACHE[k];
}
const animFrame = (t, fps, n) => Math.floor(t / (1000 / fps)) % n;
function darkest(cols) { let best = null, bl = 1e9; for (const c of cols) { const n = parseInt(c.slice(1), 16), l = (n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11; if (l < bl) { bl = l; best = c; } } return best; }
function spriteCanvas(name, frame, recolor) {
  const S = SPRITES[name], key = `${name}|${frame}|${recolor ? JSON.stringify(recolor) : ""}`; if (SPRITE_CACHE[key]) return SPRITE_CACHE[key];
  const rows = S.frames[frame % S.frames.length], P = { ...S.pal, ...recolor }, pad = S.outline ? 1 : 0;
  const c = document.createElement("canvas"); c.width = S.w + pad * 2; c.height = S.h + pad * 2; const x = c.getContext("2d");
  const at = (i, j) => { const ch = rows[j]?.[i]; return ch && ch !== "." && ch !== " " ? P[ch] : null; };
  for (let j = 0; j < S.h; j++) for (let i = 0; i < S.w; i++) { const col = at(i, j); if (col) { x.fillStyle = col; x.fillRect(i + pad, j + pad, 1, 1); } }
  if (S.outline) for (let j = -1; j <= S.h; j++) for (let i = -1; i <= S.w; i++) {
    if (at(i, j)) continue; const n = [at(i - 1, j), at(i + 1, j), at(i, j - 1), at(i, j + 1)].filter(Boolean);
    if (n.length) { x.fillStyle = S.outline === true ? shadeHexDark(darkest(n)) : S.outline; x.fillRect(i + pad, j + pad, 1, 1); } }
  return (SPRITE_CACHE[key] = c);
}
// Ääriviiva tummimmasta naapurista: vielä tummempi, mutta ei mustaa (tyyliohje).
function shadeHexDark(h) { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(12, Math.round(v * .55))); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); }
function drawSprite(name, x, y, { frame = 0, flip = false, recolor = null, sc = 1 } = {}) {
  const S = SPRITES[name]; if (!S) return;
  const c = spriteCanvas(name, frame, recolor), pad = S.outline ? 1 : 0, k = (S.hd ? .5 : 1) * sc;
  const dx = Math.round(x - S.anchor[0] * k) - pad * k, dy = Math.round(y - S.anchor[1] * k) - pad * k;
  if (S.hd) HD_BOXES.push([dx, dy, c.width * k, c.height * k]);
  g.save(); g.imageSmoothingEnabled = false;
  if (flip) { g.translate(Math.round(x) * 2, 0); g.scale(-1, 1); }
  g.drawImage(c, dx, dy, c.width * k, c.height * k); g.restore();
}
