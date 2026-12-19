#!/usr/bin/env node
// Paikallinen palvelin ilman riippuvuuksia: repon juuri portissa 3030 (PORT). Käyttö: node tools/serve.mjs [juuri]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";
const ROOT = resolve(process.argv[2] ?? new URL("..", import.meta.url).pathname) + "/", PORT = Number(process.env.PORT ?? 3030);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".png": "image/png", ".json": "application/json" };
createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = normalize(join(ROOT, path.endsWith("/") ? path + "index.html" : path));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try { const body = await readFile(file); res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": "no-store" }); res.end(body); }
  catch { res.writeHead(404); res.end("ei löydy"); }
}).listen(PORT, () => console.log(`http://localhost:${PORT}/  (juuri ${ROOT})`));
