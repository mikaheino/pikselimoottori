#!/usr/bin/env node
// Moottorin yksikkötestit ilman selainta ja riippuvuuksia: moottorin tiedostot ajetaan Noden vm-kontekstissa
// DOM-tyngän päällä (kaikki DOM-kutsut ovat tyhjiä), ja puhtaita funktioita testataan suoraan.
// Käyttö: node tools/unit.mjs [juuri]. Tulostaa yhden rivin: OK <n> testiä | FAIL <n>/<m>: nimi: syy ...
import { readFileSync } from "node:fs";
import { runInContext, createContext } from "node:vm";
const R = process.argv[2] ?? new URL("..", import.meta.url).pathname;
// Tynkä: mikä tahansa ominaisuus palauttaa tyngän, kutsu palauttaa tyngän; numeroksi 0, merkkijonoksi "".
const stub = () => { const f = function () {}; return new Proxy(f, {
  get: (t, k) => k === Symbol.toPrimitive ? (h) => (h === "number" ? 0 : "") : k === "then" ? undefined : k === "length" ? 0 : k === Symbol.iterator ? function* () {} : stub(),
  apply: () => stub(), construct: () => stub(), set: () => true }); };
const store = new Map();
const ctx = createContext({
  console, setTimeout, clearTimeout, setInterval: () => 0, clearInterval: () => {}, performance, URL, URLSearchParams, Promise, Math, JSON, Date, Map, Set,
  location: { search: "" }, document: stub(), window: {}, navigator: { userAgent: "node" }, requestAnimationFrame: () => 0, matchMedia: () => ({ matches: false }),
  addEventListener: () => {}, dispatchEvent: () => {}, Event: function () {}, MouseEvent: function () {}, Image: function () {}, AudioContext: function () { return stub(); },
  localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  innerWidth: 960, innerHeight: 440, Blob: function () {},
});
const order = [...readFileSync(`${R}/index.html`, "utf8").matchAll(/src="(engine\/[a-z0-9]+\.js)"/g)].map((m) => m[1]).filter((f) => !f.endsWith("boot.js"));
runInContext(order.map((f) => readFileSync(`${R}/${f}`, "utf8")).join("\n;\n"), ctx, { filename: "engine" });
const E = (expr) => runInContext(expr, ctx);
const tests = [], test = (name, fn) => tests.push([name, fn]);
const eq = (a, b, msg = "") => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg} odotettiin ${JSON.stringify(b)}, saatiin ${JSON.stringify(a)}`); };
const ok = (v, msg) => { if (!v) throw new Error(msg); };

test("text3w: merkkien leveys ja skaala", () => { eq(E('text3w("ABC")'), 11); eq(E('text3w("ÄÖ–", 2)'), 22); });
test("FONT3: uudet merkit määritelty", () => { for (const c of ["–", "·", "#", "@", "%", "(", ")", ".", "Å"]) ok(E(`FONT3[${JSON.stringify(c)}]`)?.length === 15, `puuttuu ${c}`); });
test("wordMetrics: pidempi sana on leveämpi, korkeus rajattu", () => { const h = E("wordMaxH(5)"); ok(h >= 14 && h <= 136, "korkeus"); ok(E(`wordMetrics(${h}, 6).word > wordMetrics(${h}, 5).word`), "leveys ei kasva"); eq(E(`wordMetrics(${h}, 5).h`) % 7, 0, "7 solua"); });
test("findPath: suora reitti avoimella lattialla", () => {
  E(`ROOMS.t = { walk: [[[0, 100], [320, 100], [320, 136], [0, 136]]], spots: [] }; st.scene = "t";`);
  const p = E("findPath(20, 120, 300, 120)"); ok(p.length >= 1, "ei reittiä"); eq(p.at(-1).map(Math.round), [300, 120]); });
test("findPath: kiertää esteen (kaksi aluetta, kapea käytävä)", () => {
  E(`ROOMS.u = { walk: [[[0, 100], [140, 100], [140, 136], [0, 136]], [[140, 126], [180, 126], [180, 136], [140, 136]], [[180, 100], [320, 100], [320, 136], [180, 136]]], spots: [] }; st.scene = "u";`);
  const p = E("findPath(20, 105, 300, 105)"); ok(p.length >= 2, "ei kiertoa"); ok(p.some(([, y]) => y >= 125), "reitti ei käy käytävässä"); });
test("depth: syvä lattia skaalaa ja reitti kulkee perspektiivimonikulmiossa", () => {
  E(`ROOMS.d = { scale: [60, 136, 0.3, 1], walk: [[[140, 60], [180, 60], [320, 136], [0, 136]]], spots: [] }; st.scene = "d";`);
  ok(Math.abs(E("depth(60)") - 0.3) < 1e-9 && Math.abs(E("depth(136)") - 1) < 1e-9, "skaala"); ok(E("depth(98)") > 0.6 && E("depth(98)") < 0.7, "välissä");
  const p = E("findPath(20, 130, 160, 64)"); ok(p.length >= 1, "ei reittiä syvyyteen"); ok(p.at(-1)[1] < 70, "ei perillä"); });
test("follow-alue pienenee syvyydessä, pikamatka näyttää vain käydyt", () => {
  E(`ROOMS.f = { scale: [60, 136, 0.5, 1], walk: [[[0, 60], [320, 60], [320, 136], [0, 136]]], actors: [], spots: [{ name: "k", follow: { x: 100, y: 60 }, w: 20, h: 40 }] }; st.scene = "f"; actorsStep(ROOMS.f, 0);`);
  eq(E("[ROOMS.f.spots[0].w, ROOMS.f.spots[0].h]"), [10, 20]);
  E(`st.visited = { f: true }; defineMap("pm", { fast: true, places: [{ id: "f" }, { id: "x" }] });`);
  eq(E(`MAPS.pm.places.filter((p) => (p.open?.() ?? true) && (!MAPS.pm.fast || st.visited?.[p.room ?? p.id])).map((p) => p.id)`), ["f"]); });
test("playerOf: pelaaja skaalautuu syvyyskertoimella", () => {
  eq(E(`(() => { defineCharacter("ut", { face: "x" }); const m = [], G = g; g = new Proxy({}, { get: (o, k) => k === "scale" ? (a) => m.push(a) : () => {}, set: () => true });
    try { playerOf("ut")(100, 120, 1, 0, null, 0.4, true); } catch {} g = G; return m.includes(0.4); })()`), true, "sc ei käytössä"); });
test("drift: negatiivinen nopeus ei jätä aukkoa", () => {
  eq(E(`(() => { const xs = [], G = g; g = new Proxy({}, { get: (o, k) => k === "drawImage" ? (c, x) => xs.push(x) : () => {}, set: () => true });
    try { drift("ut_d", -7, () => {}, 5000); } finally { g = G; } return xs[0] <= 0 && xs[0] > -W * 2 && xs[1] === xs[0] + W * 2; })()`), true); });
test("roomVariant: huoneen variantti", () => { E(`ROOMS.v = { variant: () => st.flags.yo ? "yo" : "paiva", spots: [] }; st.flags.yo = true;`); eq(E('roomVariant("v")'), "yo"); eq(E('roomVariant("t")'), ""); });
test("give once: nouto vain kerran", () => {
  E(`ITEMS.k = { name: "kolikko" }; st.inv = []; give("k", { once: "k1" }); take("k"); give("k", { once: "k1" });`);
  eq(E("st.inv"), []); eq(E("st.flags.k1"), true); });
test("writeCarry / readCarry ja autosave", () => {
  E(`writeCarry("osa-valmis", { a: 1 }); GAME.saveKey = "u-save"; st.scene = "t"; autosave("era-2");`);
  eq(E('readCarry("osa-valmis")'), { a: 1 }); eq(E('readSave("u-save").data.autosave'), "era-2"); eq(E('readCarry("ei-ole")'), null); });
test("overlay-pino palauttaa edellisen", () => { E("overlay = null; const A = () => 1, B = () => 2; pushOverlay(A); pushOverlay(B); popOverlay(); globalThis.__o = overlay === A; popOverlay(); globalThis.__n = overlay === null;"); ok(E("__o && __n"), "pino väärin"); });
test("goals: puuttuvat, valmis ja porrastettu vihje", () => {
  E(`st.flags = {}; defineGoals([{ id: "a", label: "A", done: () => !!st.flags.a, hint: ["1", "2", "3"] }, { id: "b", label: "B", open: () => !!st.flags.a, done: () => false, hint: ["x"] }]);`);
  eq(E("goalsMissing().map((q) => q.id)"), ["a"]); eq(E("goalHint()[0]"), "1"); eq(E("goalHint()[0]"), "2"); eq(E("goalHint()[0]"), "3"); eq(E("goalHint()[0]"), "3");
  E("st.flags.a = true"); eq(E("goalsMissing().map((q) => q.id)"), ["b"]); ok(!E("goalsDone()"), "ei pitäisi olla valmis"); });
test("actorsStep: hahmo kulkee reittiä ja kääntyy", () => {
  E(`globalThis.__A = { id: "x", x: 0, y: 120, path: [[0, 120], [10, 120]], speed: 1000 }; ROOMS.w = { actors: [__A], spots: [{ follow: __A, w: 4, h: 10 }] };`);
  for (let i = 0; i < 6; i++) E("actorsStep(ROOMS.w, .05)");
  ok(E("__A.x >= 0 && __A.x <= 10"), "hahmo karkasi reitiltä"); eq(E("[ROOMS.w.spots[0].x, ROOMS.w.spots[0].y]"), E("[Math.round(__A.x - 2), Math.round(__A.y - 10)]"), "spot ei seuraa"); });
test("actorStop pysäyttää", () => { E("actorStop(__A); globalThis.__x0 = __A.x; actorsStep(ROOMS.w, .05);"); ok(E("__A.x === __x0"), "liikkui pysäytettynä"); E("actorResume(__A)"); });
test("calDates: koko päivä ja kellonaika UTC:nä", () => {
  eq(E('calDates({ start: "2027-12-11" })'), ["20271211", "20271212"]);
  eq(E('calDates({ start: "2027-12-11T18:00:00+02:00", end: "2027-12-11T23:00:00+02:00" })'), ["20271211T160000Z", "20271211T210000Z"]); });
test("roomTheme: taulukko ja funktio", () => { E('GAME.roomMusic = { t: "a" }; st.scene = "t";'); eq(E("roomTheme()"), "a"); E('GAME.roomMusic = (s, f) => (f.yo ? "y" : "p"); st.flags.yo = 1;'); eq(E("roomTheme()"), "y"); });

test("pal ja shade: portaan rajat", () => { eq(E('pal("iho", 0)'), E("PAL.iho[0]")); eq(E('pal("iho", 99)'), E("PAL.iho.at(-1)")); eq(E('shade("kivi", 1, -5)'), E("PAL.kivi[0]")); });
test("nearestPal: lähin paletin väri", () => { eq(E('nearestPal("#fcfcfc")'), "#fcfcfc"); ok(E('PAL_SET.has(nearestPal("#123456"))'), "ei paletissa"); });
test("defineSprite: mitat, ankkuri ja animFrame", () => {
  E('defineSprite("t", { pal: { a: "#ff0000" }, frames: [["a.a", ".a."], [".a.", "a.a"]] })');
  eq(E('[SPRITES.t.w, SPRITES.t.h, SPRITES.t.anchor]'), [3, 2, [1, 2]]); eq(E("animFrame(0, 6, 2)"), 0); eq(E("animFrame(170, 6, 2)"), 1); });
test("kankaan tarkkuus: oletus 2x ja kasvojen mitoitus", () => { eq(E("PXS"), 2); eq(E("FACE_PX"), 2); });
test("ilmeet: moodName, setMood ja puuttuvan ilmeen varakuva", () => {
  E('globalThis.PIXFACES_T = 1'); E('setMood("x", "iloinen")'); eq(E('moodName("x")'), "x", "ilman dataa neutraali");
  E('setMood("x")'); eq(E('FACE_MOOD.x'), undefined); });
const fails = [];
for (const [n, f] of tests) { try { await f(); } catch (e) { fails.push(`${n}: ${e.message}`); } }
console.log(fails.length ? `FAIL ${fails.length}/${tests.length}: ${fails.join(" | ")}` : `OK ${tests.length} testiä`);
process.exit(fails.length ? 1 : 0);
