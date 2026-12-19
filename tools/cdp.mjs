// Päätteetön Chrome ilman riippuvuuksia (Chrome DevTools Protocol, Noden oma WebSocket).
// open(peli, { query, root, w, h, args, url }); args = Chromen lisävalitsimet, url = avaa suoraan tämä osoite, page = avaa tämä polku omalta palvelimelta (juuri = root; "__tyhja" = tyhjä sivu) käynnistää oman staattisen palvelimen ja Chromen satunnaisiin portteihin ja
// palauttaa { ev, send, shot, errors, close }. ev(lauseke) arvioi sivulla (await-tuki), shot(polku) tallentaa PNG:n.
// Sivun virheet (poikkeukset ja console.error) kertyvät errors-taulukkoon. Chrome: CHROME-ympäristömuuttuja tai oletuspolut.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { readFile, writeFile, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
const CHROMES = [process.env.CHROME, "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].filter(Boolean);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export async function open(peli, { query = "testi", root, w = 960, h = 440, args = [], url: direct, page } = {}) {
  const ROOT = resolve(root ?? new URL("..", import.meta.url).pathname) + "/";
  const srv = createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, "http://x").pathname), f = normalize(join(ROOT, p.endsWith("/") ? p + "index.html" : p));
    if (!f.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
    if (p === "/__tyhja") { res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); return res.end("<!doctype html><meta charset=utf-8>"); }   // pohjasivu työkaluille
    try { const b = await readFile(f); res.writeHead(200, { "content-type": TYPES[extname(f)] ?? "application/octet-stream" }); res.end(b); } catch { res.writeHead(404); res.end(); }
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}/`, url = direct ?? (page != null ? base + page : `${base}index.html?peli=${peli}&${query}`);
  const bin = CHROMES.find((c) => existsSync(c)); if (!bin) throw new Error("Chromea ei löydy (aseta CHROME)");
  const port = 9300 + Math.floor(Math.random() * 600), prof = `/tmp/pikseli-cdp-${port}`;
  const ch = spawn(bin, ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${w},${h}`, "--no-first-run",
    "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--autoplay-policy=no-user-gesture-required", ...args, "about:blank"], { stdio: "ignore" });
  let tab = null;
  for (let i = 0; i < 80 && !tab; i++) { await wait(100); try { tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); } catch { /* käynnistyy */ } }
  if (!tab) { ch.kill(); srv.close(); throw new Error("Chrome ei käynnistynyt"); }
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pend = new Map(), errors = [];
  ws.onmessage = (m) => { const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    else if (d.method === "Runtime.exceptionThrown") errors.push(d.params.exceptionDetails.exception?.description?.split("\n")[0] ?? d.params.exceptionDetails.text);
    else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") errors.push(d.params.args.map((a) => a.value ?? a.description).join(" ")); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  await send("Runtime.enable"); await send("Page.enable");
  await send("Page.navigate", { url });
  if (!direct && page == null) for (let i = 0; i < 100; i++) { await wait(100); const r = await send("Runtime.evaluate", { expression: "window.GAME_READY === true && !!window.engine", returnByValue: true }); if (r.result?.result?.value) break; }
  else await wait(400);
  const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true, timeout: 60000 });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.split("\n")[0] ?? "poikkeus"); return r.result?.result?.value; };
  const shot = async (path) => { const r = await send("Page.captureScreenshot", { format: "png", clip: await ev(`(() => { const b = document.getElementById("stage").getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, scale: 1 }; })()`) });
    await writeFile(path, Buffer.from(r.result.data, "base64")); return path; };
  const close = async () => { try { ws.close(); } catch { /* suljettu */ } ch.kill(); srv.close(); await wait(150); await rm(prof, { recursive: true, force: true }).catch(() => {}); };
  return { ev, send, shot, errors, close, url };
}
