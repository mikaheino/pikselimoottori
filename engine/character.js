// Pikselimoottori -- hahmot: valokuvapää (tai piirretty pää) + yhteinen vartalopohja omilla väreillä, kävely,
// puheväri ja tunnusesine yhdessä määrittelyssä.
"use strict";
// defineCharacter(id, {
//   face: "id"                      pään nimi (PIXFACES / FACES), oletus id; ilmeet setMood(id, ...) kuten ennen
//   name, color                     näytettävä nimi ja puhekuplan väri
//   body: { takki, paita, housut, kengat, solmio, raita, kaulus, kadet }   vartalon värit (oletukset alla)
//   tall: 0                         lisäpituus pikseleinä (pitkä hahmo), wide: 0 leveys (tukeva hahmo)
//   item(x, y, t, dir)              tunnusesine käteen (piirtofunktio maailman pikseleinä), tai null
//   sprite                          kokonainen oma sprite: ohittaa vartalon ja pään
//   whole: 1.6                      kasvokuva on koko hahmo (esim. maskotti): piirretään jalkoihin asti tällä koolla, ei vartaloa
// })
// makeActor(id, x, y, extra) -> huoneen hahmo { id, x, y, color, h, draw }. playerOf(id) -> GAME.player-funktio.
// Vartalo: 12 x 20 pikselin pohja, 3 ruutua (seisoo, askel 1, askel 2). Pää piirretään kaulalle (head, faces.js).
const CHARS = {};
const BODY_BASE = [
  // a takki, b takin varjo, c paita, s solmio/raita, h käsi, p housut, q housujen varjo, k kenkä
  ["...accca....", "..aaccsaa...", ".aaaccsaab..", ".aaaccsaab..", ".aaaccsaab..", ".haaccsaabh.", ".haaccsaabh.", "..aaaaaab...",
   "..ppppqq....", "..ppppqq....", "..pp..qq....", "..pp..qq....", "..pp..qq....", "..pp..qq....", "..pp..qq....", "..pp..qq....", ".kkk..kkk..."],
  ["...accca....", "..aaccsaa...", ".aaaccsaab..", ".aaaccsaab..", ".aaaccsaab..", "haaaccsaab..", "h.aaccsaabh.", "..aaaaaab..h",
   "..ppppqq....", "..ppppqq....", "..pp...qq...", "..pp...qq...", ".pp....qq...", ".pp.....qq..", ".pp.....qq..", ".pp.....qq..", "kkk....kkk.."],
  ["...accca....", "..aaccsaa...", ".aaaccsaab..", ".aaaccsaab..", ".aaaccsaab..", ".haaccsaaab.", "h.aaccsaabh.", "h.aaaaaab...",
   "..ppppqq....", "..ppppqq....", "...pp.qq....", "...pp.qq....", "....pp.qq...", "....pp..qq..", "....pp..qq..", "....pp..qq..", "...kkk.kkk.."],
];
const BODY_DEFAULT = { takki: "#2c2c3c", paita: "#e8e8f0", housut: "#1c1c28", kengat: "#141418", kadet: "#e0ac84" };
function bodySprite(id, B, tall, wide) {
  const shade = (h, f) => { const n = parseInt(h.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.max(0, Math.min(255, Math.round(v * f)))); return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join(""); };
  const frames = BODY_BASE.map((f) => { let rows = f;
    if (tall > 0) rows = [...rows.slice(0, 9), ...Array(tall).fill(rows[9]), ...rows.slice(9)];                  // pidemmät jalat
    if (wide > 0) rows = rows.map((r, j) => (j < 8 ? r.slice(0, 6) + r[5].repeat(wide) + r.slice(6) : r.slice(0, 6) + ".".repeat(wide) + r.slice(6)));
    return rows; });
  defineSprite(`body_${id}`, { outline: true, frames, anchor: [6 + Math.floor(wide / 2), frames[0].length],
    pal: { a: B.takki, b: shade(B.takki, .72), c: B.paita, s: B.solmio ?? B.raita ?? B.paita, h: B.kadet, p: B.housut, q: shade(B.housut, .75), k: B.kengat } });
}
function defineCharacter(id, def) {
  const C = { id, face: def.face ?? id, name: def.name ?? id, color: def.color ?? "#fcfcfc", tall: def.tall ?? 0, wide: def.wide ?? 0, item: def.item ?? null, sprite: def.sprite ?? null, whole: def.whole ?? 0 };
  C.body = { ...BODY_DEFAULT, ...(def.body ?? {}) };
  if (!C.sprite && !C.whole) bodySprite(id, C.body, C.tall, C.wide);
  C.h = C.whole ? Math.round(26 * C.whole) : C.sprite ? SPRITES[C.sprite]?.h ?? 30 : 17 + C.tall + 22;    // kuplan korkeus (say)
  return (CHARS[id] = C);
}
// Koko hahmo jalkojen kohtaan (x, y). frame 0 = seisoo, muu = kävelyvaihe. talking avaa suun, back = selin.
function drawCharacter(id, x, y, t, { frame = 0, dir = 1, talking = false, back = false } = {}) {
  const C = CHARS[id]; if (!C) return;
  if (C.sprite) return drawSprite(C.sprite, x, y, { frame: frame ? 1 + (frame % Math.max(1, SPRITES[C.sprite].frames.length - 1)) : 0, flip: dir < 0 });
  if (C.whole) { const hop = frame ? Math.abs(Math.sin(t / 140)) * 2 : 0;   // koko hahmo kuvana: pieni hypähdys kävellessä
    g.save(); g.translate(Math.round(x), Math.round(y - hop)); g.scale(C.whole, C.whole); head(C.face, 0, 2, t, { talking, dir, back }); g.restore(); return; }
  const f = frame ? 1 + (frame % 2) : 0;
  drawSprite(`body_${id}`, x, y, { frame: f, flip: dir < 0 });
  C.item?.(Math.round(x) + 5 * dir, Math.round(y) - 10 - C.tall, t, dir);
  head(C.face, x, y - 16 - C.tall, t, { talking, moving: frame > 0, dir, back });
}
function makeActor(id, x, y, extra = {}) {
  const C = CHARS[id];
  return { id, x, y, color: C?.color, h: C?.h, ...extra,
    draw(t, talking) { drawCharacter(id, this.x, this.y, t, { frame: this.moving ? Math.floor(t / 140) : 0, dir: this.dir ?? 1, talking }); } };
}
// Pelaaja: moottori antaa syvyyskertoimen sc (engine/walk.js depth), hahmo skaalataan jalkojen ympäri.
const playerOf = (id) => (x, y, dir, frame, s, sc = 1, back) => {
  g.save(); g.translate(x, y); g.scale(sc, sc); g.translate(-x, -y);
  drawCharacter(id, x, y, performance.now(), { frame, dir, talking: speaking === id, back }); g.restore(); };
