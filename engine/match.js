// Pikselimoottori -- otteluminipeli: TV-ruudun kaukalo, käsikirjoitettu lopputulos.
"use strict";
// match(cfg) -> Promise<M>. Pelaajan suoritus vaikuttaa siihen, miltä ottelu näyttää, ei lopputulokseen:
// hävittäviä ottelulukkoja ei synny. cfg:
//   home, away: { name, color }        tulostaulu ja paidat
//   result: [koti, vieras]             lopputulos (käsikirjoitettu)
//   periods: 3, attempts: 3            erät ja pelaajan yritykset erää kohden
//   role: "shoot" | "save"             laukaus (tähtäin heiluu) tai torjunta (maalivahti liukuu)
//   knuckle: false                     lepattava kiekko (laukaukset kiemurtelevat)
//   slots: [{ label, who }]            ohjaimet ja tunnukset tulostaulun alla; M.setSlots() vaihtaa kesken
//   between: { [erä]: async (M) => {} } erätauon skripti (say, choose, give ...), ajetaan kaukalon päällä
//   onPeriod(n, M)                     erän jälkeen (esim. autosave)
//   shootout: { rounds: 3, role: "save" } rangaistuslaukaukset tasapelin jälkeen (result tasan)
//   bg(t), front(t, M)                 ympäristö TV:n ympärille ja eteen (oletus: tumma huone)
// Testitilassa (?testi) jokainen yritys onnistuu.
function matchScene(M, t) {
  const C = M.cfg; (C.bg ?? ((t) => r(0, 0, W, H, "#141420")))(t);
  r(40, 4, 240, 128, "#0c0c10"); vgrad(44, 8, 232, 116, ["#c8d8e4", "#e4ecf4", "#f4f8fc"]);
  r(44, 8, 232, 4, "#2c4c9c"); r(44, 120, 232, 4, "#2c4c9c"); r(44, 92, 232, 2, "#c81c1c"); r(44, 40, 232, 1, "#c81c1c");
  for (let a = 0; a < Math.PI; a += .02) px(160 + Math.cos(a) * 26, 40 + Math.sin(a) * 12, "#7c9cc8");
  r(138, 28, 44, 12, "#f4f4f4"); r(138, 28, 44, 1, "#c81c1c"); r(138, 28, 1, 12, "#c81c1c"); r(181, 28, 1, 12, "#c81c1c");
  for (let x = 140; x < 181; x += 3) for (let y = 30; y < 40; y += 3) px(x, y, "#c8c8d0");
  const save = M.role === "save", gc = save ? C.home.color : C.away.color;
  // maalivahti liukuu; torjunnassa pelaaja lukitsee sen klikkauksella
  const gx = M.lock ?? 160 + Math.sin(t / (520 - M.n * 25) + M.ph) * 17; M.gx = gx;
  r(gx - 7, 32, 14, 8, gc); r(gx - 8, 38, 16, 3, "#f4f4f4"); r(gx - 3, 28, 6, 5, "#e8c81c");
  if (!save) { const ax = 160 + Math.sin(t / 460) * 34; M.ax = ax; if (!M.puck) { lineC(160, 104, ax, 42, "rgba(40,60,120,.35)"); disc(Math.round(ax), 42, 2, "#2c4c9c"); } }
  r(156, 100, 8, 10, save ? C.away.color : C.home.color);
  if (M.puck) { const k = Math.min(1, (t - M.puck.t0) / (save ? 700 : 260)), wob = C.knuckle ? Math.sin(k * 14) * 6 * (1 - k) : 0;
    const x = lerp(160, M.puck.x, k) + wob, y = lerp(106, 36, k); r(x - 2, y, 4, 2, "#141418"); if (k >= 1) M.puck.arrived = true; }
  if (M.msg) { g.font = "16px Bangers, VT323, monospace"; g.textAlign = "center"; g.lineWidth = 3; g.strokeStyle = "#1c0c08";
    g.strokeText(M.msg, 160, 72); g.fillStyle = "#fcfcfc"; g.fillText(M.msg, 160, 72); g.textAlign = "left"; }
  r(44, 12, 232, 10, "rgba(12,12,20,.85)");
  text3(`${C.home.name} ${M.score[0]}-${M.score[1]} ${C.away.name}`, 48, 15, "#fcfcfc");
  text3(M.shootout ? "RL" : `${M.period}. ERÄ`, 240, 15, "#e8c81c");
  M.slots.forEach((s, i) => text3(`${s.label}: ${s.who}`, 48 + i * 116, 112, "#1c1c3c"));
  C.front?.(t, M);
}
async function match(cfg) {
  const M = { cfg, role: cfg.role ?? "shoot", score: [0, 0], period: 1, n: 0, ph: Math.random() * 6, puck: null, msg: "", lock: null, shootout: false,
    slots: [...(cfg.slots ?? [])], setSlots(s) { M.slots = [...s]; }, say: (text) => { M.msg = text; } };
  const [hT, aT] = cfg.result ?? [1, 0], P = cfg.periods ?? 3, A = cfg.attempts ?? 3;
  pushOverlay((t) => matchScene(M, t));
  let fire = null; const onClick = (e) => { e.stopImmediatePropagation(); fire?.(); };
  cv.addEventListener("click", onClick, true);
  // yksi yritys: palauttaa onnistuiko (testitila aina)
  const attempt = async () => {
    const save = M.role === "save"; M.lock = null;
    if (save) { M.puck = { x: 146 + Math.random() * 28, t0: performance.now() }; }
    if (TEST) await sleep(200); else await new Promise((res) => { fire = res; if (save) setTimeout(res, 900); });
    fire = null;
    if (save) { M.lock = M.gx; while (!M.puck.arrived) await sleep(30); }
    else { M.puck = { x: M.ax, t0: performance.now() }; beep(220, 60, "square", .05); while (!M.puck?.arrived) await sleep(30); }
    const ok = TEST || (save ? Math.abs(M.lock - M.puck.x) < 9 : M.puck.x > 140 && M.puck.x < 180 && Math.abs(M.puck.x - M.gx) >= 8);
    M.n++; await sleep(700); M.puck = null; M.lock = null; return ok;
  };
  try {
    for (M.period = 1; M.period <= P; M.period++) {
      const hWant = Math.round(hT * M.period / P), aWant = Math.round(aT * M.period / P);
      for (let i = 0; i < A; i++) {
        const ok = await attempt();
        if (M.role === "shoot") { if (ok && M.score[0] < hWant) { M.score[0]++; M.say("MAALI!"); [523, 659, 784].forEach((f, n) => setTimeout(() => beep(f, 120, "square", .05), n * 90)); } else M.say(ok ? "TOLPPA!" : "TORJUNTA!"); }
        else M.say(ok ? "TORJUNTA!" : "OHI!");
        await sleep(600); M.say("");
      }
      M.score = [hWant, aWant];                      // erän käsikirjoitettu tilanne
      await cfg.onPeriod?.(M.period, M);
      if (cfg.between?.[M.period]) { cv.removeEventListener("click", onClick, true); try { await cfg.between[M.period](M); } finally { cv.addEventListener("click", onClick, true); } }
    }
    M.period = P;
    if (cfg.shootout) { M.shootout = true; M.role = cfg.shootout.role ?? "save";
      for (let i = 0; i < (cfg.shootout.rounds ?? 3); i++) { const ok = await attempt(); M.say(ok ? "TORJUNTA!" : "OHI!"); await sleep(700); M.say(""); }
      M.score[0]++; }                                // ratkaisu kotijoukkueelle
    await sleep(600);
    return M;
  } finally { cv.removeEventListener("click", onClick, true); popOverlay(); }
}
