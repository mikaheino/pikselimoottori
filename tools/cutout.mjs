// Kohteen irrotus taustasta (macOS Vision, tools/cutout.swift) välimuistiin. Käyttö: import { cutout } from "./cutout.mjs".
// cutout(imgDir, file, cacheDir) -> polku irrotettuun PNG:hen suhteessa imgDir:iin, tai null (ei macOS:ää, ei kohdetta).
// Swift-työkalu käännetään kerran (~/.cache/pikselimoottori/cutout-<lähteen tiiviste>); kuvat välimuistiin cacheDir/cut/.
import { existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { homedir, platform } from "node:os";
const SRC = new URL("./cutout.swift", import.meta.url).pathname;
let BIN; // undefined = ei vielä yritetty, null = ei käytettävissä
function bin() {
  if (BIN !== undefined) return BIN;
  if (platform() !== "darwin") return (BIN = null);
  const h = createHash("sha1").update(readFileSync(SRC)).digest("hex").slice(0, 10), dir = join(homedir(), ".cache", "pikselimoottori"), b = join(dir, `cutout-${h}`);
  if (!existsSync(b)) { try { mkdirSync(dir, { recursive: true }); execFileSync("swiftc", ["-O", SRC, "-o", b], { stdio: "ignore" }); } catch { return (BIN = null); } }
  return (BIN = b);
}
export function cutout(imgDir, file, cacheDir) {
  const b = bin(); if (!b) return null;
  const s = statSync(join(imgDir, file)), k = createHash("sha1").update(`${file}|${s.size}|${s.mtimeMs}`).digest("hex").slice(0, 16);
  const dir = join(cacheDir, "cut"), out = join(dir, k + ".png"), fail = out + ".ei";
  if (existsSync(out)) return relative(imgDir, out);
  if (existsSync(fail)) return null;
  mkdirSync(dir, { recursive: true });
  try { execFileSync(b, [join(imgDir, file), out], { stdio: "ignore", timeout: 30000 }); return relative(imgDir, out); }
  catch { try { execFileSync("touch", [fail]); } catch { /* ei merkintää */ } return null; }
}
