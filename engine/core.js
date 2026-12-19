// =============================================================================
// PIKSELIMOOTTORI -- pieni point-and-click-moottori selaimeen (1990-luvun seikkailupelien tapaan).
//
// Periaatteet:
//   * kävelyalueet monikulmioina + A*-reitinhaku ruudukossa
//   * syvyystasot: hahmot ja esineet piirretään jalkojen y:n mukaan
//   * hahmot puku-funktiolla, kävely 4 suuntaan, puheanimaatio
//   * verbit, tavarakuvakkeet, oletustoiminto oikealla painikkeella
//   * skriptit async-funktioina: say / walkTo / choose / script
//
// Moottori ei sisällä pelisisältöä. Peli on omassa kansiossaan (<peli>/files.js ja sen tiedostot).
// =============================================================================
"use strict";
const W = 320, H = 136;
// Pelikohtaiset asetukset: sisältö (config.js) täyttää nämä ennen startEngineä.
// Moottori ei tunne yhtään hahmoa, ruutua eikä repliikkiä itse.
const GAME = {
  player: (x, y, dir, frame, st, sc) => { r(x - 4, y - 24 * sc, 8, 24 * sc, "#c8c8c8"); },   // pelattavan hahmon piirto
  playerId: "pelaaja", saveKey: "peli-save", endFormId: "",          // puhujatunnus, tallennusavain, loppulomakkeen id (testirajapinta)
  iqLabel: "IQ", iqMax: 0, enterFx: false,          // ruudun avaava siirtymä (fx.js): "iris", "fade", "box"
  pixelStrict: false,   // true: varjot, hehkut ja huoneen nimi pikselitarkkoina paletin väreillä (docs/tyyli.md)
  text: { cannot: "Ei, se ei toimi noin.", generic: {}, unknown: "Hmm.", outside: { kaikki: ["..."] }, back: "" },
};
const cv = document.getElementById("c"), main = cv.getContext("2d");
// Tuplatarkkuus: maailma on yhä 320 x 136 (kentät, pulmat, kävelyalueet), mutta kangas
// on 640 x 272. Taustat skaalautuvat terävinä 2x, hahmojen päät piirretään puoleen kokoon
// omalla tarkkuudellaan (faces.js) -- tarkat hahmot vanhan maailman päällä.
// Kankaan tarkkuus: kerroin 2 (640 x 272) tai suurempi (?hd=4 tai <canvas data-scale="4">, 1280 x 544). Maailman
// koordinaatit eivät muutu; taustat suurennetaan pikselöityinä, SVGA-objektit (hd.js) ja kasvot hyötyvät tarkkuudesta.
const PXS = Math.max(1, Math.min(6, Number(new URLSearchParams(location.search).get("hd")) || Number(cv.dataset.scale) || 2));
cv.width = 320 * PXS; cv.height = 136 * PXS;
const FACE_PX = 2;   // kasvokuvat on mitoitettu 2x-tarkkuudelle (faces.js); koko maailmassa pysyy samana
main.setTransform(PXS, 0, 0, PXS, 0, 0); main.imageSmoothingEnabled = false;
let g = main;                         // piirtokohde: pääcanvas tai taustan välimuisti
const $say = document.getElementById("say"), $sent = document.getElementById("sentence");
const $verbs = document.getElementById("verbs"), $inv = document.getElementById("inv"), $dlg = document.getElementById("dialog");
const $game = document.getElementById("game");

// ---------------------------------------------------------------- tila
// st = pelaajahahmo + pelin muisti. Tallennetaan sellaisenaan.
const st = { scene: "koti", x: 60, y: 126, dir: 1, frame: 0, path: [], inv: [], flags: {} };
const ROOMS = {}, ITEMS = {};
// Sisällön rekisteröinti: huone tunnuksella (ruudun määrittely: title, scale, walk, actors, props, spots, draw ...).
const defineRoom = (id, def) => (ROOMS[id] = def);
// Huonevariantti: def.variant = () => "yo" | "paiva" | ... Taustan välimuisti (paintBg, paintLayer) pitää
// variantit erillään, joten sama huone voi näyttää eri tilat ilman, että vanha tausta jää näkyviin.
let VARIANT = "";
const roomVariant = (id = st.scene) => ROOMS[id]?.variant?.() ?? "";
const VERBS = ["Anna", "Poimi", "Käytä", "Avaa", "Katso", "Työnnä", "Sulje", "Puhu", "Vedä"];
let verb = "Kävele", first = null, busy = false, onArrive = null, overlay = null, speaking = null, skip = null;
// Overlay-pino: kokoruudun näkymä (minipeli, puhelu, kartta) voi avata toisen päälleen ja palata siihen.
const OVERLAYS = [];
function pushOverlay(fn) { OVERLAYS.push(overlay); overlay = fn; }
function popOverlay() { overlay = OVERLAYS.length ? OVERLAYS.pop() : null; }
let callSpk = null;   // puhelun aikana: puhujien kuplien kohdat paneeleissa (call.js)
// Testitila ?testi: puhe, tauot ja kävely nopeampia, ja jokainen
// repliikki, valinta, esine ja ruutu kirjautuu pelin alle tekstilokiin (#loki), josta testaaja
// lukee ne ilman kuvakaappausta jokaisesta kuplasta.
const TEST = new URLSearchParams(location.search).has("testi");
// ?testi&kavely: skriptien kävely oikeasti ruutu ruudulta(saapumisvirhe jäi piiloon, kun testitila teleporttasi)
const WALKTEST = TEST && new URLSearchParams(location.search).has("kavely");
// Testitilan nopeus: odotukset, repliikit ja kävely TEST_SPEED kertaa nopeammin (?nopeus=N, oletus 20).
const TEST_SPEED = TEST ? Math.max(1, Number(new URLSearchParams(location.search).get("nopeus")) || 20) : 1;
function logLine(s) { if (!TEST) return; let el = document.getElementById("loki");
  if (!el) { el = document.createElement("pre"); el.id = "loki"; el.style.cssText = "max-height:14em;overflow:auto;white-space:pre-wrap;font:13px/1.25 monospace;color:#c8c8d8;background:#0c0c14;padding:6px;margin:6px 0 0";
    $game.after(el); }
  el.textContent += s + "\n"; el.scrollTop = el.scrollHeight; }
const sleep = (ms) => new Promise((res) => setTimeout(res, ms / TEST_SPEED));
const has = (k) => st.inv.includes(k);
// Uusi esine välähtää tavaroissa ja soi("siirtyy inventaariin ilman että tajusin").
let newItem = null;
// give(k, { once: lippu }): nouto vain kerran (lippu jää, vaikka esine käytetään pois).
function give(k, { once } = {}) { if (once) { if (st.flags[once]) return renderInv(); st.flags[once] = true; } if (!has(k)) { st.inv.push(k); logLine(`+ tavaroihin: ${ITEMS[k].name}`); newItem = k; [659, 880].forEach((f, n) => setTimeout(() => beep(f, 120, "triangle", .05), n * 110)); setTimeout(() => { newItem = null; renderInv(); }, 2600); } renderInv(); }
function take(k) { st.inv = st.inv.filter((x) => x !== k); if (first === k) first = null; renderInv(); }
const room = () => ROOMS[st.scene];

// ---------------------------------------------------------------- tallennus
// Muoto: { v, game, data }. v = GAME.saveVersion; jos tallennus on eri versiosta, sisällön
// GAME.migrate(data, v) saa korjata sen. Vanha muoto (pelkkä tila ilman versiota) luetaan versiona 0.
// readSave(avain) lukee myös toisen pelin tallennuksen (vain luku): osa 3 voi katsoa, mitä osassa 2 tapahtui.
const SAVE = () => GAME.saveKey;
function readSave(key = SAVE()) {
  let d = null; try { d = JSON.parse(localStorage.getItem(key) ?? "null"); } catch { /* ei tallennusta */ }
  if (!d || typeof d !== "object") return null;
  if (!("data" in d && "v" in d)) d = { v: 0, game: "", data: d };
  if (key === SAVE() && d.v !== (GAME.saveVersion ?? 1) && GAME.migrate) d.data = GAME.migrate(d.data, d.v) ?? d.data;
  return d;
}
const writeSave = () => { try { localStorage.setItem(SAVE(), JSON.stringify({ v: GAME.saveVersion ?? 1, game: typeof GAME_ID === "undefined" ? "" : GAME_ID, data: { ...st, path: [] } })); return true; } catch { return false; } };   // yksityinen ikkuna: false
function saveGame() { if (busy || overlay || !room()) return say("Ei nyt, kesken kaiken.", "muu");
  writeSave(); return script(() => say("Peli tallennettu.", "muu")); }
// Automaattitallennus kesken skriptin (esim. finaalin erän jälkeen): ei kysy eikä ilmoita. st.autosave kertoo kohdan,
// josta sisältö voi jatkaa latauksen jälkeen.
function autosave(reason = "") { st.autosave = reason; writeSave(); }
// Pelien välinen tieto: pieni erillinen avain (esim. "osa2-valmis"), jota seuraava peli voi lukea koristeeksi.
// Seuraavan pelin pitää toimia myös ilman sitä.
function writeCarry(key, data) { try { localStorage.setItem(key, JSON.stringify({ at: new Date().toISOString(), data })); } catch { /* ei tallennusta */ } }
function readCarry(key) { try { return JSON.parse(localStorage.getItem(key) ?? "null")?.data ?? null; } catch { return null; } }
function loadGame() { const d = readSave(); if (!d?.data) return say("Tallennusta ei löydy.", "muu");
  Object.assign(st, d.data, { path: [] }); st.iq = iqClean(st.iq); title = false; overlay = null; OVERLAYS.length = 0; CAM.snap = true; music(roomTheme()); renderVerbs(); renderInv(); renderIq(); setSentence(); }

// ---------------------------------------------------------------- silmukka
let last = performance.now(), title = true, drawTitleFn = null;
// Kuvavertailu (tools/shots.mjs): FIXED_T lukitsee ruudun ajan, jolloin animaatiot ovat samassa vaiheessa ja liike pysähtyy.
let FIXED_T = null;
function frame(t) {
  if (FIXED_T !== null) t = FIXED_T;
  const dt = Math.min(t - last, 50) / 1000; last = t; HD_BOXES.length = 0;
  if (title) { drawTitleFn?.(t); return requestAnimationFrame(frame); }
  if (overlay) { fxBegin(t); overlay(t); fxEnd(t); return requestAnimationFrame(frame); }
  camStep(dt); fxBegin(t);
  const s = room(), co = Math.round(camOff()), strip = stripOf(st.scene);
  actorsStep(s, dt); if (typeof GAME.roomMusic === "function") music(roomTheme());
  if (strip) strip.forEach((id, i) => { const ox = i * W - CAM.x; if (id !== st.scene && ox > -W && ox < W) roomAt(id, ox, t); });
  VARIANT = roomVariant(); g.save(); g.translate(co, 0);
  if (co) { g.save(); g.beginPath(); g.rect(0, 0, W, H); g.clip(); s.draw(t); g.restore(); } else s.draw(t);   // vain tausta rajataan: hahmot saavat ylittää sauman
  // liike reittiä pitkin
  let moving = false, dx = 0, dy = 0;
  if (st.path.length) { const [tx, ty] = st.path[0]; dx = tx - st.x; dy = ty - st.y; const d = Math.hypot(dx, dy * 1.5), sp = (GAME.fastWalk?.() ? 110 : 62) * Math.min(TEST_SPEED, 8) * depth(st.y) * dt;
    if (d <= sp) { st.x = tx; st.y = ty; st.path.shift(); } else { st.x += dx * sp / d; st.y += dy * sp / d; }
    moving = true; if (Math.abs(dx) > 0.5) st.dir = Math.sign(dx); st.frame = Math.floor(t / 120); }
  else { if (st.frame !== 0 && !busy) s.onStop?.(st.x, st.y);     // pysähtyi juuri (lattiapiano)
    st.frame = 0; if (onArrive) { const f = onArrive; onArrive = null; f(); } }
  if (moving || busy || !st.stillT) st.stillT = t;                     // tyhjäkäynnin alku: GAME.player voi näyttää odottelua
  const away = moving && dy < 0 && Math.abs(dy) * 1.5 > Math.abs(dx);
  // Syvyysjärjestys: esineet, ruudun hahmot ja pelaaja jalkojen y:n mukaan.
  const items = [...(s.props ?? []).map((p) => ({ y: p.y, draw: () => p.draw(t) })), ...(s.actors ?? []).filter((a) => !a.hidden?.()).map((a) => ({ y: a.y, draw: () => { const sc = depth(a.y); g.save(); g.translate(a.x, a.y); g.scale(sc, sc); g.translate(-a.x, -a.y); a.draw(t, speaking === a.id); g.restore(); } })),
    ...extrasOf(s, t), { y: st.y, draw: () => { if (OUT.on) return; const sc = depth(st.y); const hop = st.hop && t - st.hop < 260 ? Math.sin((t - st.hop) / 260 * Math.PI) * 4 * sc : 0; shadow(st.x, st.y, 7 * sc); GAME.player(st.x, st.y - hop, st.dir, st.frame, st, sc, away); } }];
  items.sort((a, b) => a.y - b.y).forEach((i) => i.draw());
  if (s.light) drawLight(s.light, t);                                  // pimeä ruutu valonlähteineen (fx.js)
  if (s.post) s.post(t);
  g.restore(); streamDraw(t);
  outFrame(t, dt);
  if (GAME.pixelStrict) { r(0, 0, text3w(s.title) + 6, 9, pal("muste", 0)); text3(s.title, 3, 2, pal("kivi", 4)); } else {   // tiukka pikselitila: nimi kylttifontilla
  g.font = "10px VT323, monospace"; g.textAlign = "left";        // ennen mittausta: edellinen piirto voi jättää keskityksen (nimen alku katosi)
  g.fillStyle = "rgba(0,0,0,.55)"; g.fillRect(0, 0, g.measureText(s.title).width + 8, 11); g.fillStyle = "#a8a8a8"; g.fillText(s.title, 4, 8); HD_BOXES.push([0, 0, g.measureText(s.title).width + 8, 11]); }
  fxEnd(t);
  requestAnimationFrame(frame);
}
// ---------------------------------------------------------------- vierivät ruuturivit
// Vierekkäiset ruudut: defineStrip(["a", "b"]) asettaa ruudut vierekkäin samaan
// koordinaatistoon; kamera seuraa pelaajaa ja naapuriruutu hahmoineen piirtyy näkyviin.
const STRIPS = [], CAM = { x: 0, snap: true }, CAM_M = 150;      // pelaaja pysyy vähintään CAM_M px kuvan reunasta
const defineStrip = (ids) => STRIPS.push(ids);
const stripOf = (id) => STRIPS.find((s) => s.includes(id));
const camOff = () => { const s = stripOf(st.scene); return s ? s.indexOf(st.scene) * W - CAM.x : 0; };     // ruudun x -> kuvan x
function camStep(dt) {
  const s = stripOf(st.scene); if (!s) { CAM.snap = true; return; }
  const jx = s.indexOf(st.scene) * W + st.x, max = (s.length - 1) * W;
  const want = Math.max(0, Math.min(max, Math.max(jx - (W - CAM_M), Math.min(CAM.x, jx - CAM_M))));
  CAM.x = CAM.snap ? want : CAM.x + (want - CAM.x) * Math.min(1, dt * 5); CAM.snap = false;
}
function roomAt(id, ox, t) {            // naapuriruutu ilman pelaajaa kohtaan ox (huoneiden piirto lukee st:tä)
  const s = ROOMS[id], keep = [st.scene, st.x, st.y]; st.scene = id; st.x = -999; st.y = s.start ?? 126; VARIANT = roomVariant(id);
  g.save(); g.beginPath(); g.rect(Math.round(ox), 0, W, H); g.clip(); g.translate(Math.round(ox), 0); s.draw(t);
  [...(s.props ?? []).map((p) => ({ y: p.y, draw: () => p.draw(t) })), ...(s.actors ?? []).filter((a) => !a.hidden?.()).map((a) => ({ y: a.y, draw: () => {
    const sc = depth(a.y); g.save(); g.translate(a.x, a.y); g.scale(sc, sc); g.translate(-a.x, -a.y); a.draw(t, false); g.restore(); } })), ...extrasOf(s, t)].sort((a, b) => a.y - b.y).forEach((i) => i.draw());
  if (s.light) drawLight(s.light, t);
  s.post?.(t);                          // liekit, pöly ja vihjekimallukset myös naapurina
  g.restore(); [st.scene, st.x, st.y] = keep; VARIANT = roomVariant();
}
// Rivin naapuriruutuun: kävely reunaan, ruudun vaihto samassa kohdassa (kamera ei hyppää) ja eteenpäin.
// Huoneen arrive() ajetaan perillä (esim. ensimmäinen sisääntulo).
function crossTo(id, x, y) {
  return script(async () => {
    const s = stripOf(st.scene), dir = s.indexOf(id) < s.indexOf(st.scene) ? -1 : 1;
    await walkTo(dir < 0 ? 1 : W - 1, st.y); go(id, dir < 0 ? W - 1 : 1, true, st.y); await walkTo(x, y);
    await ROOMS[id].arrive?.();
  });
}
function startEngine({ titleScreen, intro, startRoom, startX, hint, titleStep }) {
  drawTitleFn = titleScreen;
  const begin = async (e) => {
    if (!title) return; title = false; cv.removeEventListener("click", onTitle, { capture: true });
    e?.stopImmediatePropagation();
    go(startRoom, startX, true); renderVerbs(); renderInv(); renderIq(); setSentence();
    await script(intro);
  };
  function onTitle(e) {
    if (!title) return;
    e.stopImmediatePropagation();
    if (!TEST && titleStep && titleStep() === false) return;
    begin(e);
  }
  cv.addEventListener("click", onTitle, { capture: true });
  if (titleStep) document.addEventListener("keydown", (e) => {
    if (!title || e.repeat || e.target.closest?.("input, textarea")) return;
    if (e.key === "Escape" || e.key === ".") { begin(e); return; }
    if (titleStep() === false) { e.preventDefault(); return; }
    begin(e);
  });
  // stopPropagation: muuten sama klikkaus ohittaa heti "Peli tallennettu" -ilmoituksen.
  document.getElementById("save")?.addEventListener("click", (e) => { e.stopPropagation(); saveGame(); });
  document.getElementById("hint")?.addEventListener("click", (e) => { e.stopPropagation(); idleAt = performance.now(); hint?.(); });   // ei kupli: muuten sama klikkaus ohittaisi vihjeen
  // Toimettomuus: minuutin hiljaisuuden jälkeen pelaaja miettii ääneen seuraavaa askelta.
  let idleAt = performance.now();
  for (const ev of ["click", "contextmenu", "keydown"]) document.addEventListener(ev, () => { idleAt = performance.now(); }, true);
  setInterval(() => { if (!TEST && !title && !busy && !overlay && room() && performance.now() - idleAt > 60000) { idleAt = performance.now(); hint?.(); } }, 5000);
  document.getElementById("load")?.addEventListener("click", (e) => { e.stopPropagation(); loadGame(); });
  document.getElementById("iq")?.addEventListener("click", (e) => { e.stopPropagation(); showPoints(); });   // pisteet paikoittain (talk.js)
  requestAnimationFrame(frame);
}
