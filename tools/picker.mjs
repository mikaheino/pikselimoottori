#!/usr/bin/env node
// Kasvovalitsin: selainsovellus, jolla valitaan jokaiselle henkilölle paras kuva jokaiseen ilmeeseen.
// Käyttö: node tools/picker.mjs <asetukset.json> [portti]   -> avaa http://127.0.0.1:<portti>/ (oletus 3040)
// Lukee asetusten "kuvat"-kansion. Henkilö tunnistetaan tiedostonimen alusta: "tunnukset": { "id": "etunimi_sukunimi" };
// tuntemattomat alkuosat näkyvät omina henkilöinään (id = sukunimi). Jokaisesta kuvasta tehdään pikseliesikatselu
// kahdella taustan poistolla (tavallinen ja kuvan oma taustaväri) päätteettömässä Chromessa (tools/facelib.js);
// esikatselut tallentuvat asetusten viereen kansioon esikatselu/ (ei repoon). Tallenna kirjoittaa valinnat
// asetuksiin (henkilot, _taustavari), ja Generoi ajaa tools/face.mjs:n. Palvelin kuuntelee vain 127.0.0.1:tä.
import { createServer } from "node:http";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync, mkdirSync } from "node:fs";
import { dirname, resolve, join, extname, basename } from "node:path";
import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { open } from "./cdp.mjs";
import { cutout } from "./cutout.mjs";
const cfgPath = resolve(process.argv[2] ?? ""), PORT = Number(process.argv[3] ?? 3040);
const here = dirname(cfgPath), readCfg = () => JSON.parse(readFileSync(cfgPath, "utf8"));
const imgDir = resolve(here, readCfg().kuvat ?? "."), cacheDir = join(here, "esikatselu"); mkdirSync(cacheDir, { recursive: true });
const MOODS = ["neutraali", "iloinen", "vihainen", "yllattynyt", "huolestunut"], IMG = /\.(jpe?g|png|webp|avif)$/i, SKIP = /hahmot|kasvot|arkki/i;
const TYPES = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".avif": "image/avif" };
// Kuvat henkilöittäin: pisin osuva tunnus voittaa; muuten "etunimi_sukunimi"-alku.
function people() {
  const cfg = readCfg(), map = Object.entries(cfg.tunnukset ?? {}).sort((a, b) => b[1].length - a[1].length), out = {};
  for (const f of readdirSync(imgDir)) {
    if (!IMG.test(f) || SKIP.test(f) || !statSync(join(imgDir, f)).isFile()) continue;
    const norm = f.toLowerCase().replace(/-/g, "_"), hit = map.find(([, pre]) => norm.startsWith(pre));
    const id = hit ? hit[0] : (/^([a-zåäö]+)_([a-zåäö]+)/.exec(norm)?.[2] ?? "muut");
    (out[id] ??= { id, files: [], known: !!hit }).files.push(f);
  }
  for (const p of Object.values(out)) p.files.sort();
  return out;
}
// Esikatselu: yksi Chrome koko istunnolle, jono yksi kerrallaan, tulos välimuistiin (tiedosto + koko + muokkausaika).
const P = await open("valitsin", { root: imgDir, page: "__tyhja", args: ["--enable-experimental-web-platform-features"] });
const LIB = readFileSync(new URL("./facelib.js", import.meta.url), "utf8"), LIBV = createHash("sha1").update(LIB).digest("hex").slice(0, 8);   // esikatselut uusiutuvat, kun kirjasto muuttuu
await P.ev(LIB);
let chain = Promise.resolve();
const STARTED = Date.now().toString(36);   // sivu lataa itsensä uudelleen, jos palvelin tai kasvokirjasto vaihtui
const keyOf = (f, tv) => { const s = statSync(join(imgDir, f)); return createHash("sha1").update(`${LIBV}|${f}|${s.size}|${s.mtimeMs}|${tv}`).digest("hex").slice(0, 16); };
function preview(f, tv) {
  const k = keyOf(f, tv), p = join(cacheDir, k + ".json");
  if (existsSync(p)) return Promise.resolve(JSON.parse(readFileSync(p, "utf8")));
  return (chain = chain.then(async () => {
    if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8"));
    let r; try { r = await P.ev(`faceOne(${JSON.stringify(f)}, { portrait: [64, 80] }, ${readCfg().varit ?? 14}, null, null, ${Number(readCfg().taustaero ?? 110)}, ${tv}, ${JSON.stringify(cutout(imgDir, f, cacheDir))})`); }
    catch (e) { r = { err: e.message.split("\n")[0].slice(0, 80) }; }
    const v = r.err ? { err: r.err } : { face: r.face.portrait, size: r.size }; writeFileSync(p, JSON.stringify(v)); return v;
  }));
}
const send = (res, code, body, type = "application/json; charset=utf-8") => { res.writeHead(code, { "content-type": type, "cache-control": "no-store" }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };
const readBody = (req) => new Promise((r) => { let b = ""; req.on("data", (c) => (b += c)); req.on("end", () => { try { r(JSON.parse(b || "{}")); } catch { r({}); } }); });
const safeName = (n) => { const f = basename(String(n)); return IMG.test(f) && existsSync(join(imgDir, f)) ? f : null; };
createServer(async (req, res) => {
  const u = new URL(req.url, "http://x"), path = u.pathname;
  try {
    if (path === "/") return send(res, 200, readFileSync(new URL("./picker.html", import.meta.url), "utf8"), "text/html; charset=utf-8");
    if (path === "/api/tila") { const cfg = readCfg(); return send(res, 200, { moods: MOODS, people: people(), valinnat: cfg.henkilot ?? {}, versio: LIBV + ":" + STARTED }); }
    if (path === "/api/esikatselu") { const f = safeName(u.searchParams.get("f")); if (!f) return send(res, 404, { err: "ei kuvaa" }); return send(res, 200, await preview(f, u.searchParams.get("t") === "1")); }
    if (path.startsWith("/kuva/")) { const f = safeName(decodeURIComponent(path.slice(6))); if (!f) return send(res, 404, "ei"); return send(res, 200, readFileSync(join(imgDir, f)), TYPES[extname(f).toLowerCase()] ?? "application/octet-stream"); }
    if (path === "/api/tallenna" && req.method === "POST") {
      const b = await readBody(req), cfg = readCfg(); cfg.henkilot ??= {};
      for (const [id, sel] of Object.entries(b.valinnat ?? {})) {
        if (!/^[a-z0-9_]+$/.test(id)) continue; const P0 = (cfg.henkilot[id] ??= {}), tv = new Set(P0._taustavari ?? []);
        for (const m of MOODS) { const s = sel[m]; if (s === null) { delete P0[m]; tv.delete(m); continue; } if (!s) continue; const f = safeName(s.f); if (!f) continue; P0[m] = f; if (s.t) tv.add(m); else tv.delete(m); }
        P0._taustavari = [...tv];
        const pre = people()[id]?.files[0]?.toLowerCase().replace(/-/g, "_").match(/^[a-zåäö]+_[a-zåäö]+/)?.[0]; if (pre) (cfg.tunnukset ??= {})[id] ??= pre;
      }
      writeFileSync(cfgPath, JSON.stringify(cfg, null, 2)); return send(res, 200, { ok: true });
    }
    if (path === "/api/generoi" && req.method === "POST") {
      const out = await new Promise((r) => { let o = ""; const ch = spawn(process.execPath, [new URL("./face.mjs", import.meta.url).pathname, cfgPath], { cwd: here });
        ch.stdout.on("data", (d) => (o += d)); ch.stderr.on("data", (d) => (o += d)); ch.on("close", (c) => r({ code: c, out: o.trim() })); });
      return send(res, 200, out);
    }
    send(res, 404, { err: "ei löydy" });
  } catch (e) { send(res, 500, { err: e.message }); }
}).listen(PORT, "127.0.0.1", () => console.log(`Kasvovalitsin: http://127.0.0.1:${PORT}/  (kuvat ${imgDir})`));
const quit = async () => { await P.close(); process.exit(0); }; process.on("SIGINT", quit); process.on("SIGTERM", quit);
