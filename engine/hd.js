// Pikselimoottori -- SVGA-objektit: yksittäinen asia kankaan tarkkuudella pikselöidyn maailman keskellä.
"use strict";
// Maailma piirretään 320 x 136 -pikseleinä ja suurennetaan (VGA-ilme). Kasvot ja nämä objektit piirretään
// kankaan omalla tarkkuudella (PXS, core.js): koordinaatit ovat yhä maailman pikseleitä, mutta murto-osat,
// liukuvärit, kaaret ja pehmeät reunat näkyvät tarkkoina. Käytä harkiten: tärkeä esine, kyltti, ajoneuvo, efekti.
//   hd(x, y, w, h, draw)          draw(g) piirtää suoraan pääkankaalle alueeseen (leikataan), canvas-API:lla.
//                                  Toimii huoneen draw/post-vaiheessa, ei paintBg-taustassa (se on 1x).
//   hdImage(key, w, h, draw)      piirtää kerran välimuistiin (w x h maailman pikseliä, tarkkuus PXS) ja palauttaa
//                                  kankaan; drawHd(key, x, y, { flip }) piirtää sen. Sopii propsiksi ja toistuvaksi.
// Molemmat kirjaavat alueen HD_BOXES-listaan (tools/art.mjs jättää ne pikselikokotarkistuksen ulkopuolelle).
const HD_BOXES = [], HD_CACHE = {};
function hd(x, y, w, h, draw) {
  HD_BOXES.push([x, y, w, h]);
  g.save(); g.imageSmoothingEnabled = true; g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(g); g.restore();
}
function hdImage(key, w, h, draw) {
  const k = `${key}|${PXS}`; if (HD_CACHE[k]) return HD_CACHE[k];
  const c = document.createElement("canvas"); c.width = Math.ceil(w * PXS); c.height = Math.ceil(h * PXS); c.w = w; c.h = h;
  const x = c.getContext("2d"); x.setTransform(PXS, 0, 0, PXS, 0, 0); x.imageSmoothingEnabled = true;
  const prev = g; g = x; try { draw(x); } finally { g = prev; }
  return (HD_CACHE[k] = c);
}
function drawHd(key, x, y, { flip = false } = {}) {
  const c = HD_CACHE[`${key}|${PXS}`]; if (!c) return;
  HD_BOXES.push([x, y, c.w, c.h]);
  g.save(); g.imageSmoothingEnabled = false; g.translate(x + (flip ? c.w : 0), y); if (flip) g.scale(-1, 1); g.drawImage(c, 0, 0, c.w, c.h); g.restore();
}
