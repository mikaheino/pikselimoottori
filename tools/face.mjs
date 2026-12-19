#!/usr/bin/env node
// Kasvoputki: valokuvista pikselöidyt päät ja niiden ilmeet (PIXFACES-data, engine/faces.js renderPix).
// Käyttö: node tools/face.mjs <asetukset.json> [--arkki]
// Asetukset (pidä kuvien kanssa repon ulkopuolella; kuvia ei kopioida minnekään):
//   { "kuvat": "kansio", "ulos": "polku/kasvot.js", "koot": { "world": [40, 50], "portrait": [64, 80] }, "varit": 14,
//     "henkilot": { "id": { "neutraali": "tiedosto.jpg", "iloinen": "...", ... , "_oikaisu": { "ilme": [dx, dy, zoom] } } } }
// Vaiheet päätteettömässä Chromessa (ei asennuksia): kasvojen tunnistus (FaceDetector, macOS Vision), kohdistus
// silmien mukaan (sama koko ja paikka joka ilmeessä), pään rajaus soikiolla, pienennys, väripaletin rajaus (k-means)
// ja silmien ja suun kohdat räpsäystä ja puhetta varten. Avaimet: "id" (neutraali) ja "id:ilme".
// --arkki kirjoittaa kaikki päät ja ilmeet yhteen kuvaan (asetusten viereen kasvot-arkki.png) tarkistusta varten.
// Tulostaa yhden rivin per henkilö: id: ilmeet OK / puuttuu / ei kasvoja, ja lopuksi tiedoston polun.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { open } from "./cdp.mjs";
const cfgPath = resolve(process.argv[2] ?? ""), sheet = process.argv.includes("--arkki");
const C = JSON.parse(readFileSync(cfgPath, "utf8")), here = dirname(cfgPath), imgDir = resolve(here, C.kuvat ?? ".");
const sizes = C.koot ?? { world: [40, 50], portrait: [64, 80] }, colors = C.varit ?? 14;
const P = await open("kasvot", { root: imgDir, page: "__tyhja", args: ["--enable-experimental-web-platform-features"] });
const lib = `
window.faceOne = async (src, sizes, colors, adj, skinTarget) => {
  const im = new Image(); im.src = "/" + encodeURIComponent(src).replace(/%2F/g, "/"); await im.decode();
  const faces = await new FaceDetector({ fastMode: false, maxDetectedFaces: 5 }).detect(im);
  if (!faces.length) return { err: "ei kasvoja" };
  const F = faces.sort((a, b) => b.boundingBox.width * b.boundingBox.height - a.boundingBox.width * a.boundingBox.height)[0];
  const mean = (pts) => pts.reduce((a, p) => [a[0] + p.x / pts.length, a[1] + p.y / pts.length], [0, 0]);
  const L = (t) => F.landmarks?.filter((m) => m.type === t) ?? [];
  const eyes = L("eye").map((m) => mean(m.locations)).sort((a, b) => a[0] - b[0]);
  const bb = F.boundingBox;
  const [e1, e2] = eyes.length >= 2 ? eyes : [[bb.x + bb.width * .32, bb.y + bb.height * .4], [bb.x + bb.width * .68, bb.y + bb.height * .4]];
  const mouth = L("mouth")[0] ? mean(L("mouth")[0].locations) : [bb.x + bb.width / 2, bb.y + bb.height * .78];
  const ang = Math.atan2(e2[1] - e1[1], e2[0] - e1[0]), ed = Math.hypot(e2[0] - e1[0], e2[1] - e1[1]), mid = [(e1[0] + e2[0]) / 2, (e1[1] + e2[1]) / 2];
  const [dx, dy, zoom] = adj ?? [0, 0, 1], out = {};
  for (const [name, [w, h]] of Object.entries(sizes)) {
    const S = 6, c = document.createElement("canvas"); c.width = w * S; c.height = h * S; const x = c.getContext("2d");
    const k = (w * .29 * zoom) / ed;                  // silmien väli = 29 % leveydestä: tukka ja leuka mahtuvat
    x.imageSmoothingQuality = "high";
    x.setTransform(1, 0, 0, 1, 0, 0); x.translate((w * .5 + dx) * S, (h * .5 + dy) * S); x.scale(k * S, k * S); x.rotate(-ang); x.translate(-mid[0], -mid[1]);
    x.drawImage(im, 0, 0);
    // pään soikio: yläosa leveämpi (tukka), leuka kapenee; ulkopuoli läpinäkyväksi
    const m = document.createElement("canvas"); m.width = c.width; m.height = c.height; const mx = m.getContext("2d");
    mx.fillStyle = "#000"; mx.beginPath(); mx.ellipse(w * .5 * S, h * .45 * S, w * .47 * S, h * .45 * S, 0, 0, 7); mx.fill();
    mx.beginPath(); mx.ellipse(w * .5 * S, h * .62 * S, w * .36 * S, h * .36 * S, 0, 0, 7); mx.fill();
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "destination-in"; x.drawImage(m, 0, 0);
    const s = document.createElement("canvas"); s.width = w; s.height = h; const sx = s.getContext("2d"); sx.imageSmoothingQuality = "high"; sx.drawImage(c, 0, 0, w, h);
    const img = sx.getImageData(0, 0, w, h), d = img.data;
    // Tausta pois: täyttö soikion reunasta sisäänpäin pikseleihin, jotka eivät ole ihoa eivätkä tummaa tukkaa
    // ja jotka muistuttavat reunan väriä. Iho: punainen > vihreä > sininen; tukka: tumma.
    const isSkin = (i) => d[i] > d[i + 1] && d[i + 1] >= d[i + 2] - 4 && d[i] - d[i + 2] > 18 && d[i] > 70;
    const isHair = (i) => d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11 < 62;
    const seen = new Uint8Array(w * h), q = [];
    for (let i = 0; i < w * h; i++) { const xx = i % w, yy = (i / w) | 0, a = d[i * 4 + 3];
      if (a < 30) continue; const out = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => { const X = xx + u, Y = yy + v; return X < 0 || Y < 0 || X >= w || Y >= h || d[(Y * w + X) * 4 + 3] < 30; });
      if (out && !isSkin(i * 4) && !isHair(i * 4)) { seen[i] = 1; q.push(i); } }
    while (q.length) { const i = q.pop(), xx = i % w, yy = (i / w) | 0, c0 = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]]; d[i * 4 + 3] = 0;
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = xx + u, Y = yy + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X;
        if (seen[j] || d[j * 4 + 3] < 30 || isSkin(j * 4) || isHair(j * 4)) continue;
        if (Math.abs(d[j * 4] - c0[0]) + Math.abs(d[j * 4 + 1] - c0[1]) + Math.abs(d[j * 4 + 2] - c0[2]) > 70) continue; seen[j] = 1; q.push(j); } }
    // Ihonsävyn sovitus saman henkilön neutraaliin kuvaan (eri valaistus eri kuvissa).
    const sk = [0, 0, 0]; let sn = 0;
    for (let i = 0; i < w * h; i++) { const xx = i % w, yy = (i / w) | 0; if (d[i * 4 + 3] > 140 && isSkin(i * 4) && Math.abs(xx - w / 2) < w * .25 && yy > h * .35 && yy < h * .7) { sk[0] += d[i * 4]; sk[1] += d[i * 4 + 1]; sk[2] += d[i * 4 + 2]; sn++; } }
    const skin0 = sn ? sk.map((v) => v / sn) : null;
    if (skinTarget?.[name] && skin0) { const g0 = skinTarget[name].map((v, c) => Math.max(.6, Math.min(1.6, v / Math.max(1, skin0[c]))));
      for (let i = 0; i < w * h; i++) for (let c = 0; c < 3; c++) d[i * 4 + c] = Math.min(255, d[i * 4 + c] * g0[c]); }
    sx.putImageData(img, 0, 0);
    const px = [];
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 140) px.push([d[i * 4], d[i * 4 + 1], d[i * 4 + 2], i]);
    // väripaletin rajaus: k-means kirkkausjärjestyksen kvantiileista (toistettava)
    const lum = (p) => p[0] * .3 + p[1] * .59 + p[2] * .11, sorted = [...px].sort((a, b) => lum(a) - lum(b));
    let cen = Array.from({ length: colors }, (_, j) => sorted[Math.floor((j + .5) / colors * sorted.length)].slice(0, 3));
    const asg = new Int16Array(px.length);
    for (let it = 0; it < 10; it++) {
      px.forEach((p, i) => { let b = 0, bd = 1e12; cen.forEach((q, j) => { const dd = (p[0] - q[0]) ** 2 * .3 + (p[1] - q[1]) ** 2 * .59 + (p[2] - q[2]) ** 2 * .11; if (dd < bd) { bd = dd; b = j; } }); asg[i] = b; });
      cen = cen.map((q, j) => { const g = px.filter((_, i) => asg[i] === j); return g.length ? [0, 1, 2].map((ch) => g.reduce((a, p) => a + p[ch], 0) / g.length) : q; });
    }
    const keys = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ", hex = (q) => "#" + q.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
    const order = cen.map((q, j) => [lum(q), j]).sort((a, b) => b[0] - a[0]).map(([, j]) => j), keyOf = {}; order.forEach((j, n) => (keyOf[j] = keys[n]));
    const rows = Array.from({ length: h }, () => Array(w).fill("."));
    px.forEach((p, i) => { rows[Math.floor(p[3] / w)][p[3] % w] = keyOf[asg[i]]; });
    // silmät ja suu tuloskoordinaateissa (räpsäys ja puhe, renderPix)
    const T = (p) => { const ox = p[0] - mid[0], oy = p[1] - mid[1], c0 = Math.cos(-ang), s0 = Math.sin(-ang); return [w * .5 + dx + (ox * c0 - oy * s0) * k, h * .5 + dy + (ox * s0 + oy * c0) * k]; };
    const ew = Math.max(2, Math.round(ed * k * .38)), te1 = T(e1), te2 = T(e2), tm = T(mouth), mw = Math.max(3, Math.round(ed * k * .55));
    const skin = cen[asg[px.reduce((b, p, i) => (Math.abs(p[3] % w - w / 2) + Math.abs(Math.floor(p[3] / w) - te1[1] + 4) < Math.abs(px[b][3] % w - w / 2) + Math.abs(Math.floor(px[b][3] / w) - te1[1] + 4) ? i : b), 0)]];
    out[name] = { w, h, pal: order.map((j) => hex(cen[j])), rows: rows.map((r) => r.join("")),
      eyes: [[Math.round(te1[0] - ew / 2), Math.round(te1[1]), ew], [Math.round(te2[0] - ew / 2), Math.round(te2[1]), ew]],
      mouth: [Math.round(tm[0] - mw / 2), Math.round(tm[1]), mw], lid: hex(skin.map((v) => v * .86)), outline: hex(cen[order.at(-1)].map((v) => v * .7)), _skin: skin0 };
  }
  const skinBy = {}; for (const [n, o] of Object.entries(out)) { skinBy[n] = o._skin; delete o._skin; }
  return { face: out, size: Math.round(bb.width), skin: skinBy };
};`;
await P.ev(lib);
const DATA = {}, report = [];
for (const [id, moods] of Object.entries(C.henkilot ?? {})) {
  const ok = [], bad = []; let target = null;
  const ordered = Object.entries(moods).sort(([a], [b]) => (a === "neutraali" ? -1 : b === "neutraali" ? 1 : 0));   // neutraali ensin: sen iho on muiden kohde
  for (const [mood, file] of ordered) {
    if (mood.startsWith("_") || !file) continue;
    try {
      const r = await P.ev(`faceOne(${JSON.stringify(file)}, ${JSON.stringify(sizes)}, ${colors}, ${JSON.stringify(moods._oikaisu?.[mood] ?? null)}, ${JSON.stringify(target)})`);
      if (r.err) { bad.push(`${mood} (${r.err})`); continue; }
      if (mood === "neutraali") target = r.skin;
      DATA[mood === "neutraali" ? id : `${id}:${mood}`] = r.face; ok.push(r.size < 120 ? `${mood}(pieni ${r.size}px)` : mood);
    } catch (e) { bad.push(`${mood} (${e.message.split("\n")[0].slice(0, 60)})`); }
  }
  if (!DATA[id]) bad.push("neutraali puuttuu: muut ilmeet eivät korvaa sitä");
  report.push(`${id}: ${ok.join(", ") || "-"}${bad.length ? " | VIRHE " + bad.join(", ") : ""}`);
}
const outFile = resolve(here, C.ulos ?? "kasvot.js");
writeFileSync(outFile, `"use strict";\n// Valokuvista pikselöidyt päät ja ilmeet (Pikselimoottori tools/face.mjs). Generoitu: älä muokkaa käsin.\n// Valokuvat eivät ole repossa. Avaimet: "id" = neutraali, "id:ilme" = ilme (engine/faces.js).\nconst PIXFACES = ${JSON.stringify(DATA)};\n`);
if (sheet) {
  const png = await P.ev(`(() => { const D = ${JSON.stringify(DATA)}, ids = Object.keys(D), Z = 3, cw = ${Math.max(...Object.values(sizes).map((s) => s[0]))} * Z + 8, ch = ${Object.values(sizes).reduce((a, s) => a + s[1], 0)} * Z + 30;
    const people = [...new Set(ids.map((k) => k.split(":")[0]))], moods = ["", ...new Set(ids.filter((k) => k.includes(":")).map((k) => k.split(":")[1]))];
    const c = document.createElement("canvas"); c.width = moods.length * cw + 8; c.height = people.length * ch + 8; const x = c.getContext("2d"); x.fillStyle = "#3c3c48"; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingEnabled = false; x.font = "11px monospace";
    people.forEach((p, r) => moods.forEach((m, q) => { const F = D[m ? p + ":" + m : p]; x.fillStyle = "#c8c8d4"; x.fillText((m || "neutraali") + (q ? "" : " " + p), 6 + q * cw, 14 + r * ch); if (!F) return;
      let yy = 20 + r * ch; for (const S of Object.values(F)) { const t = document.createElement("canvas"); t.width = S.w; t.height = S.h; const tx = t.getContext("2d"), K = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
        S.rows.forEach((row, j) => [...row].forEach((chh, i) => { if (chh !== ".") { tx.fillStyle = S.pal[K.indexOf(chh)]; tx.fillRect(i, j, 1, 1); } }));
        x.drawImage(t, 6 + q * cw, yy, S.w * Z, S.h * Z); yy += S.h * Z; } }));
    return c.toDataURL("image/png"); })()`);
  writeFileSync(resolve(here, "kasvot-arkki.png"), Buffer.from(png.split(",")[1], "base64"));
}
await P.close();
console.log(report.join("\n"));
console.log(`-> ${relative(process.cwd(), outFile)} (${Object.keys(DATA).length} päätä)${sheet ? `, arkki ${relative(process.cwd(), resolve(here, "kasvot-arkki.png"))}` : ""}`);
