#!/usr/bin/env node
// Kasvoputki: valokuvista pikselöidyt päät ja niiden ilmeet (PIXFACES-data, engine/faces.js renderPix).
// Käyttö: node tools/face.mjs <asetukset.json> [--arkki]
// Asetukset (pidä kuvien kanssa repon ulkopuolella; kuvia ei kopioida minnekään):
//   { "kuvat": "kansio", "ulos": "polku/kasvot.js", "koot": { "world": [40, 50], "portrait": [64, 80] }, "varit": 14,
//     "taustaero": 110 (taustan poiston värisieto), "henkilot": ... "_taustavari": ["ilme"] poistaa kuvan oman
//     taustavärin myös ihon näköisistä pikseleistä (vaaleanpunainen tai beige tausta); vain niille kuville, joita se auttaa.
//     { "id": { "neutraali": "tiedosto.jpg", "iloinen": "...", ... , "_oikaisu": { "ilme": [dx, dy, zoom, kavennus] } } } }
// Vaiheet päätteettömässä Chromessa (ei asennuksia): kasvojen tunnistus (FaceDetector, macOS Vision), kohdistus
// silmien mukaan (sama koko ja paikka joka ilmeessä), pään rajaus soikiolla, pienennys, väripaletin rajaus (k-means)
// ja silmien ja suun kohdat räpsäystä ja puhetta varten. Avaimet: "id" (neutraali) ja "id:ilme".
// --arkki kirjoittaa kaikki päät ja ilmeet yhteen kuvaan (asetusten viereen kasvot-arkki.png) tarkistusta varten.
// Tulostaa yhden rivin per henkilö: id: ilmeet OK / puuttuu / ei kasvoja, ja lopuksi tiedoston polun.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { open } from "./cdp.mjs";
import { cutout } from "./cutout.mjs";
const cfgPath = resolve(process.argv[2] ?? ""), sheet = process.argv.includes("--arkki");
const C = JSON.parse(readFileSync(cfgPath, "utf8")), here = dirname(cfgPath), imgDir = resolve(here, C.kuvat ?? ".");
const sizes = C.koot ?? { world: [40, 50], portrait: [64, 80] }, colors = C.varit ?? 14;
const P = await open("kasvot", { root: imgDir, page: "__tyhja", args: ["--enable-experimental-web-platform-features"] });
const lib = readFileSync(new URL("./facelib.js", import.meta.url), "utf8");
await P.ev(lib);
const DATA = {}, report = [];
for (const [id, moods] of Object.entries(C.henkilot ?? {})) {
  const ok = [], bad = []; let target = null;
  const ordered = Object.entries(moods).sort(([a], [b]) => (a === "neutraali" ? -1 : b === "neutraali" ? 1 : 0));   // neutraali ensin: sen iho on muiden kohde
  for (const [mood, file] of ordered) {
    if (mood.startsWith("_") || !file) continue;
    try {
      const r = await P.ev(`faceOne(${JSON.stringify(file)}, ${JSON.stringify(sizes)}, ${colors}, ${JSON.stringify(moods._oikaisu?.[mood] ?? null)}, ${JSON.stringify(target)}, ${Number(C.taustaero ?? 110)}, ${JSON.stringify((moods._taustavari ?? []).includes(mood))}, ${JSON.stringify(cutout(imgDir, file, resolve(here, "esikatselu")))})`);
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
