// Pikselimoottori -- liikkuvat hahmot: reitti, pysäytys ja skriptattu kävely.
"use strict";
// Huoneen hahmo (actors-taulukossa) voi kulkea reittiä: { path: [[x, y], ...], speed (px/s), loop, wait (ms) }.
// loop: true kiertää reitin, muuten edestakaisin. Hahmon x, y, moving ja dir päivittyvät joka ruudussa,
// joten draw(t) voi käyttää niitä. Klikkausalue: spot, jossa follow: hahmo (ja w, h) seuraa hahmoa.
// actorStop / actorResume: puhuttaessa hahmo pysähtyy (say tekee tämän itse). walkActor(A, x, y, speed)
// kävelyttää hahmon kohteeseen; palauttaa lupauksen, jota skripti voi odottaa tai olla odottamatta.
function actorStop(A) { A._hold = (A._hold ?? 0) + 1; A.moving = false; }
function actorResume(A) { A._hold = Math.max(0, (A._hold ?? 0) - 1); }
function actorTowards(A, tx, ty, sp) {
  const dx = tx - A.x, dy = ty - A.y, d = Math.hypot(dx, dy * 1.5);
  if (Math.abs(dx) > 0.5) A.dir = Math.sign(dx);
  if (d <= sp) { A.x = tx; A.y = ty; return true; }
  A.x += dx * sp / d; A.y += dy * sp / d; return false;
}
function actorsStep(s, dt) {
  for (const A of s?.actors ?? []) {
    if (A._walk) { const w = A._walk; A.moving = true;
      if (actorTowards(A, w.x, w.y, w.speed * 62 * Math.min(TEST_SPEED, 8) * depth(A.y) * dt)) { A._walk = null; A.moving = false; w.done(); } }
    else if (A.path?.length > 1 && !A._hold && !A.hidden?.()) {
      const P = A.path; A._i ??= 1; A._step ??= 1;
      if (A._waitUntil && performance.now() < A._waitUntil) { A.moving = false; }
      else { A._waitUntil = 0; A.moving = true;
        const [tx, ty] = P[A._i];
        if (actorTowards(A, tx, ty, (A.speed ?? 30) * Math.min(TEST_SPEED, 8) * depth(A.y) * dt)) {
          if (A.loop) A._i = (A._i + 1) % P.length;
          else { if (A._i + A._step < 0 || A._i + A._step >= P.length) A._step *= -1; A._i += A._step; }
          if (A.wait) A._waitUntil = performance.now() + A.wait;
        } }
    } else A.moving = false;
  }
  // Klikkausalue seuraa hahmoa ja pienenee syvyyden mukaan (room.scale): w ja h ovat lähimmän koon mitat.
  for (const p of s?.spots ?? []) if (p.follow) { p.w0 ??= p.w; p.h0 ??= p.h; const k = depth(p.follow.y);
    p.w = k === 1 ? p.w0 : Math.max(6, Math.round(p.w0 * k)); p.h = k === 1 ? p.h0 : Math.max(8, Math.round(p.h0 * k)); p.x = Math.round(p.follow.x - p.w / 2); p.y = Math.round(p.follow.y - p.h); }
}
function walkActor(A, x, y = A.y, speed = 1.1) {
  if (WALKTEST === false && TEST) { A.x = x; A.y = y; return Promise.resolve(); }
  return new Promise((done) => { A._walk = { x, y, speed, done }; });
}
