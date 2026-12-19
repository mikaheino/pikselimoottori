// Pikselimoottori -- matkakartta: paikkojen välinen siirtyminen yhdellä klikkauksella.
"use strict";
// defineMap(id, { title, draw(t), fast, places: [{ id, label, x, y, room, at: [x, y], open: () => bool }] })
//   fast: true = pikamatka: kartalla näkyvät vain paikat, joissa pelaaja on jo käynyt (st.visited, go() kirjaa).
//   room = kohdehuone (oletus id), at = pelaajan paikka perillä, open = näkyykö paikka kartalla (oletus aina).
// openMap(id) avaa kartan; klikkaus paikkaan vie sinne, klikkaus muualle sulkee. Palauttaa valitun paikan tai null.
const MAPS = {};
let MAP_OPEN = null;   // avoin kartta: { places, pick } (testirajapinta valitsee paikan nimellä, engine/dev.js)
const defineMap = (id, def) => (MAPS[id] = def);
async function openMap(id) {
  const M = MAPS[id]; if (!M) return null;
  const vis = () => M.places.filter((p) => (p.open?.() ?? true) && (!M.fast || st.visited?.[p.room ?? p.id]));
  let hover = null;
  pushOverlay((t) => {
    if (M.draw) M.draw(t); else { vgrad(0, 0, W, H, ["#1c2c4c", "#2c4c6c", "#3c6c7c"]); }
    if (M.title) text3c(M.title, W / 2, 4, "#fcfcfc");
    for (const p of vis()) { const on = hover === p || p.room === st.scene || p.id === st.scene;
      disc(p.x, p.y, on ? 4 : 3, on ? "#fcd41c" : "#fcfcfc", "#1c1c1c"); text3c(p.label, p.x, p.y + 6, on ? "#fcd41c" : "#fcfcfc"); }
  });
  const pick = (e) => { const R = cv.getBoundingClientRect(), x = (e.clientX - R.left) / R.width * W, y = (e.clientY - R.top) / R.height * H;
    return vis().find((p) => Math.abs(p.x - x) < 18 && y > p.y - 6 && y < p.y + 12) ?? null; };
  const onMove = (e) => { hover = pick(e); };
  try {
    const p = await new Promise((res) => {
      const finish = (p) => { MAP_OPEN = null; cv.removeEventListener("click", onClick, true); res(p); };
      const onClick = (e) => { e.stopImmediatePropagation(); finish(pick(e)); };
      MAP_OPEN = { places: vis, pick: finish };
      cv.addEventListener("click", onClick, true); cv.addEventListener("mousemove", onMove);
    });
    cv.removeEventListener("mousemove", onMove); popOverlay();
    if (p) { const id = p.room ?? p.id, [x, y] = p.at ?? []; await goFx(id, x, false, y); await ROOMS[id].arrive?.(); }   // perillä kuten crossTo
    return p;
  } catch (e) { popOverlay(); throw e; }
}
