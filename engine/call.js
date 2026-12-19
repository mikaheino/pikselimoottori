// Pikselimoottori -- puhelut: jaettu ruutu, soittoruutu ja kertapuhelut.
"use strict";
// call({ left, right, lines, incoming, ambience })
//   left / right: { id, face, color, bg(x, y, w, h, t) }  id = puhujatunnus (say), face = faceImg-nimi
//   lines: [[puhuja, teksti] | async () => { ... }]  funktio voi kysyä choose()/dialog() kesken puhelun
//   ambience(t): taustaääni tai -kuva joka ruudussa (esim. biljardipallot)
// ring({ name, color }): puhelin soi, näytöllä nimi. Palauttaa true (vastaa) tai false (hylkää).
// callOnce(flag, fn): ajaa puhelun vain kerran (lippu asetetaan ennen ajoa, joten tuplalaukaisu ei toista).
const CALL_PANEL = { L: { x: 8, y: 30, w: 148, h: 98 }, R: { x: 164, y: 30, w: 148, h: 98 } };
function callPanel(P, dx, side, t, ringing) {
  const { x, y, w, h } = P, X = x + dx;
  g.save(); g.beginPath(); g.rect(X, y, w, h); g.clip();
  if (side.bg) side.bg(X, y, w, h, t); else vgrad(X, y, w, h, ["#1c1c3c", "#2c2c5c", "#3c3c7c"]);
  if (side.face) { const img = faceImg(side.face, "portrait", { talk: speaking === side.id && Math.floor(t / 110) % 2 === 1 });
    const bob = ringing ? Math.round(Math.sin(t / 50)) : 0, k = Math.min(1, (h - 6) / (img.height / FACE_PX));
    g.imageSmoothingEnabled = false; g.drawImage(img, X + w / 2 - img.width / FACE_PX * k / 2, y + h - img.height / FACE_PX * k + bob, img.width / FACE_PX * k, img.height / FACE_PX * k); }
  g.restore();
  g.strokeStyle = "#0c0a10"; g.lineWidth = 3; g.strokeRect(X - 1, y - 1, w + 2, h + 2);
  g.strokeStyle = side.color ?? "#fcf0c8"; g.lineWidth = 1; g.strokeRect(X + .5, y + .5, w - 1, h - 1);
}
async function call({ left, right, lines = [], incoming = false, ambience } = {}) {
  const t0 = performance.now(); let state = "ring", stT = t0;
  const under = overlay ?? ((t) => room()?.draw(t));
  const slide = (s) => { const n = performance.now();
    if (state === "ring") return s * 170 * (1 - ease((n - stT - 700) / 450));
    if (state === "out") return s * 170 * ease((n - stT) / 420); return 0; };
  pushOverlay((t) => {
    const n = performance.now(); under(t);
    g.fillStyle = `rgba(8,6,16,${Math.min(.8, (n - t0) / 600)})`; g.fillRect(0, 0, W, H);
    const ringing = state === "ring" && n - stT < 1300;
    callPanel(CALL_PANEL.L, slide(-1), left, t, ringing && !incoming);
    callPanel(CALL_PANEL.R, slide(1), right, t, ringing);
    if (ringing) text3c(incoming ? "RIIIING!" : "TUUT... TUUT...", W / 2, 14, "#fcd41c", 2);
    if (state === "out" && n - stT < 300) text3c("KLIK.", W / 2, 14, "#fcfcfc", 2);
    ambience?.(t);
  });
  for (let k = 0; k < 2; k++) {
    if (incoming) [880, 1040, 880, 1040].forEach((f, i) => setTimeout(() => beep(f, 70, "square", .04), k * 600 + i * 75));
    else setTimeout(() => beep(425, 420, "sine", .05), k * 650);
  }
  await sleep(1300); state = "talk"; stT = performance.now();
  const L = CALL_PANEL.L, R = CALL_PANEL.R;
  callSpk = { [left.id]: { x: L.x + L.w / 2, y: L.y + 2, c: left.color ?? "#fcfcfc" }, [right.id]: { x: R.x + R.w / 2, y: R.y + 2, c: right.color ?? "#fcfcfc" } };
  try { for (const l of lines) { if (typeof l === "function") await l(); else await say(l[1], l[0]); } }
  finally { callSpk = null; beep(220, 90, "square", .05); state = "out"; stT = performance.now(); await sleep(520); popOverlay(); }
}
async function ring({ name = "", color = "#5cfc5c", accept = "Vastaa", reject = "Hylkää" } = {}) {
  const under = overlay ?? ((t) => room()?.draw(t)), t0 = performance.now();
  const tone = setInterval(() => [880, 1040].forEach((f, i) => setTimeout(() => beep(f, 70, "square", .04), i * 75)), 900);
  pushOverlay((t) => {
    under(t); const k = ease((performance.now() - t0) / 300), x = W - 70, y = Math.round(H - k * 96), sh = Math.sin(t / 40) * (Math.floor(t / 900) % 2 ? 0 : 1);
    r(x + sh, y, 60, 92, "#0c0c14"); r(x + 3 + sh, y + 6, 54, 76, "#1c2c3c"); r(x + 24 + sh, y + 2, 12, 2, "#3c3c4c");
    text3c(String(name), x + 30 + sh, y + 30, color); text3c("SOITTAA", x + 30 + sh, y + 40, "#c8c8d8");
    disc(x + 16 + sh, y + 68, 6, "#2cac4c"); disc(x + 44 + sh, y + 68, 6, "#c82c2c");
  });
  try { return (await choose([accept, reject])) === 0; }
  finally { clearInterval(tone); popOverlay(); }
}
async function callOnce(flag, fn) { if (st.flags[flag]) return false; st.flags[flag] = true; await fn(); return true; }
