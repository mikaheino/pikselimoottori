// Pikselimoottori -- ääni, puhekuplat, skriptit, valinnat ja oivalluspisteet.
"use strict";
// ---------------------------------------------------------------- ääni
let actx = null;
// iOS ja Safari pitävät äänen jäädytettynä, kunnes käyttäjä koskee sivuun: herätetään ensimmäisellä kosketuksella.
const wakeAudio = () => { try { actx ??= new AudioContext(); if (actx.state === "suspended") actx.resume(); } catch { /* ei ääntä */ } };
for (const ev of ["pointerdown", "keydown", "touchend"]) document.addEventListener(ev, wakeAudio, { capture: true, passive: true });
function beep(freq, ms = 220, type = "square", vol = 0.06) { try { actx ??= new AudioContext(); const o = actx.createOscillator(), v = actx.createGain();
  o.type = type; o.frequency.value = freq; v.gain.value = vol; v.gain.setTargetAtTime(0, actx.currentTime + ms / 1000 * .6, .05); o.connect(v).connect(actx.destination); o.start(); o.stop(actx.currentTime + ms / 1000); } catch { /* ei ääntä */ } }

// ---------------------------------------------------------------- puhe ja skriptit
// Puhuja: GAME.playerId (pelaaja), ruudun hahmon id (esim. "kauppias") tai "muu" (kertoja).
// Puhekuplat: hahmojen repliikit sarjakuvakuplina, häntä puhujan päähän;
// kertoja ("muu") tekstilaatikkona ruudun yläreunassa.
// Ilme repliikin ajaksi: say("Mitä?!", "id", { ilme: "yllattynyt" }) tai say("[yllattynyt] Mitä?!", "id").
// { jaa: true } jättää ilmeen päälle repliikin jälkeen.
function say(text, who = GAME.playerId, { ilme = null, jaa = false } = {}) {
  const tag = /^\[([a-zåäö]+)\]\s*/i.exec(text); if (tag) { ilme = tag[1].toLowerCase(); text = text.slice(tag[0].length); }
  const prevMood = FACE_MOOD[who]; if (ilme) setMood(who, ilme);
  return new Promise((res0) => { const res = () => { if (ilme && !jaa) setMood(who, prevMood); res0(); };
    const npc = room()?.actors?.find((a) => a.id === who); if (npc?.path) actorStop(npc);
    const spk = callSpk?.[who] ?? (who === GAME.playerId ? { x: st.x + camOff(), y: st.y - 50 * depth(st.y), c: "#c8a460" } : npc ? { x: npc.x + camOff(), y: npc.y - (npc.h ?? 44) * depth(npc.y), c: npc.color } : null);
    const el = document.createElement("div");
    const outside = who === GAME.playerId && OUT.on;      // ulkona: kupla sivun koordinaatteihin pelaajan pään yläpuolelle
    if (outside) { const k = cv.getBoundingClientRect().width / W; el.className = "bubble";
      Object.assign(el.style, { position: "fixed", zIndex: 41, left: OUT.x + "px", bottom: (innerHeight - OUT.y + 52 * k * OUT.sc) + "px", maxWidth: "min(44vw, 420px)", fontSize: "clamp(14px, 2vw, 22px)" }); el.style.setProperty("--c", "#c8a460"); }
    else if (!spk || FX.close) { el.className = FX.close ? "caption close" : "caption"; if (FX.close && spk) el.style.setProperty("--c", spk.c);   // lähikuvan aikana kaikki ylälaidan kaistaan, ei kuvan päälle
      const [v0, v1] = viewRange(); if (v1 - v0 < W) { el.style.left = (50 * (v0 + v1) / W) + "%"; el.style.maxWidth = "90vw"; } }   // zoomattuna näkyvän osan keskelle
    else {
      // Kupla mitataan ja pidetään kokonaan ruudussa; häntä osoittaa silti puhujaan.
      el.className = "bubble"; el.style.left = (100 * spk.x / W) + "%"; el.style.bottom = (100 - 100 * (spk.y - 4) / H) + "%"; el.style.setProperty("--c", spk.c);
      requestAnimationFrame(() => { const stageW = $say.getBoundingClientRect().width, half = el.offsetWidth / 2 / stageW * W;
        const [v0, v1] = viewRange(), cx = Math.min(Math.max(spk.x, v0 + half + 2), v1 - half - 2), maxTail = Math.max(0, el.offsetWidth / 2 - 16);
        el.style.left = (100 * cx / W) + "%"; el.style.setProperty("--tail", Math.max(-maxTail, Math.min(maxTail, (spk.x - cx) / W * stageW)) + "px"); });
    }
    el.textContent = text; if (outside) { $say.replaceChildren(); document.body.append(el);
      requestAnimationFrame(() => { const hw = el.offsetWidth / 2, cx = Math.min(Math.max(OUT.x, hw + 8), innerWidth - hw - 8); el.style.left = cx + "px"; el.style.setProperty("--tail", Math.max(-hw + 16, Math.min(hw - 16, OUT.x - cx)) + "px"); });
    } else $say.replaceChildren(el); speaking = who; logLine(`${who === "muu" ? "[kertoja]" : who}: ${text}`);
    const done = () => { clearTimeout(tm); skip = null; speaking = null; el.remove(); if (npc?.path) actorResume(npc); res(); };
    // Kesto pituuden mukaan (~3 s riittää vain lyhyille riveille).
    const tm = setTimeout(done, (2200 + text.length * 70) / TEST_SPEED); skip = done;
  });
}
// Klikkaus repliikkien välissä (busy, ei kuplaa) talletetaan ja toteutetaan heti skriptin
// päätyttyä, jos se on tuore.
let pendingClick = null;
async function script(fn) { busy = true; $game.classList.add("cut"); for (const b of $verbs.children) b.classList.remove("def"); try { await fn(); } finally { busy = false; $game.classList.remove("cut"); setSentence();
  const p = pendingClick; pendingClick = null; if (p && performance.now() - p.t < 900 && !overlay) click(p.e, p.right); } }
// Keskustelu Fate of Atlantiksen tapaan: vaihtoehdot verbien paikalla, jo kysytyt
// himmeinä, valittu repliikki pelaajan suuhun.
const asked = new Set();
function choose(options) {
  return new Promise((res) => {
    logLine("? " + options.map((o, i) => `[${i + 1}] ${o}`).join("  ")); const shown = performance.now(); $game.classList.add("talking"); $dlg.replaceChildren(...options.map((o, i) => { const b = document.createElement("button"); b.textContent = o; if (asked.has(o)) b.className = "asked";
      // stopPropagation: muuten sama klikkaus kuplii dokumenttiin ja ohittaa heti pelaajan repliikin.
      b.onclick = (e) => { e.stopPropagation(); if (performance.now() - shown < 350 / TEST_SPEED) return; asked.add(o); $game.classList.remove("talking"); res(i); }; return b; }));   // 350 ms: repliikin ohitusklikkaus ei valitse
  });
}
// Keskustelu datana: sama choose-käyttöliittymä, mutta valinnat ovat taulukko eikä käsin kirjoitettu silmukka.
// Storyboardin repliikit siirtyvät suoraan peliin, ja tools/flags.mjs näkee liput (kerran, lippu).
//   dialog({ alku, valinnat: [{ teksti, ehto, kerran, lippu, repliikit, toiminto, lopeta }] })
//   alku(f): ajetaan joka kierroksen alussa; true = keskustelu loppuu (esim. tehtävä jo tehty).
//   teksti: pelaajan repliikki ja valintanappi. ehto(f): näytetäänkö valinta. kerran: lippu, joka asetetaan
//   valittaessa ja piilottaa valinnan sen jälkeen. lippu: asetetaan valittaessa (ei piilota).
//   repliikit: [[teksti, puhuja]] (puhuja puuttuu = pelaaja). toiminto(f): ajetaan repliikkien jälkeen.
//   lopeta: valinta päättää keskustelun (oletus: valinnat näytetään uudelleen).
async function dialog(tree) {
  while (true) {
    const f = st.flags;
    if (tree.alku && await tree.alku(f)) return;
    const opts = tree.valinnat.filter((v) => (!v.kerran || !f[v.kerran]) && (!v.ehto || v.ehto(f)));
    if (!opts.length) return;
    const v = opts[await choose(opts.map((o) => o.teksti))]; await say(v.teksti);
    if (v.kerran) f[v.kerran] = true; if (v.lippu) f[v.lippu] = true;
    for (const [t, who] of v.repliikit ?? []) await say(t, who);
    await v.toiminto?.(f);
    if (v.lopeta) return;
  }
}

// Oivalluspisteet (Fate of Atlantiksen "Indy Quotient"), kukin kerran; nimi ja maksimi GAME:ssa.
// Rekisteri: sisältö ilmoittaa kaikki pistekohdat yhdessä paikassa, definePoints({ avain: [pisteet, paikka] }),
// ja GAME.iqMax lasketaan siitä. iq(avain) käyttää rekisterin pisteitä; iq(avain, n) toimii yhä, ja ristiriita
// rekisterin kanssa näkyy konsolissa (tools/flags.mjs löytää saman lähdekoodista). GAME.iqFull = täysien pisteiden raja
// (oletus iqMax): pelaajat ovat saaneet täydet pisteet osassa 1 rajalla 151, vaikka kohtia on enemmän.
const POINTS = {};
function definePoints(o) { Object.assign(POINTS, o); GAME.iqMax = Object.values(POINTS).reduce((a, [n]) => a + n, 0); }
function iq(key, n) {
  st.iq ??= {}; if (st.iq[key]) return;
  const p = POINTS[key], has = Object.keys(POINTS).length;
  if (has && !p) console.warn(`iq: "${key}" puuttuu pisterekisteristä`); else if (p && n != null && n !== p[0]) console.warn(`iq: "${key}" ${n} != rekisteri ${p[0]}`);
  st.iq[key] = p?.[0] ?? n; renderIq();
}
const iqTotal = () => Object.values(st.iq ?? {}).reduce((a, b) => a + b, 0);
const iqFull = () => GAME.iqFull ?? GAME.iqMax;
// Ladattu tallennus: vain rekisterin avaimet ja niiden nykyiset pisteet (vanhan version avaimet eivät vääristä summaa).
const iqClean = (q = {}) => Object.keys(POINTS).length ? Object.fromEntries(Object.keys(q).filter((k) => k in POINTS).map((k) => [k, POINTS[k][0]])) : q;
function renderIq() { const el = document.getElementById("iq"); if (el) el.textContent = `${GAME.iqLabel} ${iqTotal()} / ${iqFull()}`; }
// Vihjeet: defineHints(pääjuoni, valinnaiset). Kumpikin palauttaa [vihje, suora ohje] tai null.
// Ensimmäinen painallus vihjaa, toinen kertoo suoraan. Kun pääjuonen
// suora ohje on jo kerrottu ja painetaan vielä, vuorossa on valinnainen tehtävä (sama kaksi tasoa).
let HINT_MAIN = () => null, HINT_EXTRA = () => null, HINT_SET = false;   // HINT_SET: sisältö asetti omat (goals.js ei korvaa)
function defineHints(main, extra) { HINT_SET = true; HINT_MAIN = main ?? HINT_MAIN; HINT_EXTRA = extra ?? HINT_EXTRA; }
const hintLevel = {}; let lastHint = "";
function hintStep() {
  if (busy || overlay || !room()) return;
  let h = HINT_MAIN(); const extra = HINT_EXTRA();
  if (extra && (!h || (lastHint === h[1] && hintLevel[h[1]] >= 1) || (lastHint === extra[1] && hintLevel[extra[1]] < 1))) h = extra;
  if (!h) return;
  const key = h[1], lvl = lastHint === key ? Math.min(1, (hintLevel[key] ?? 0) + 1) : 0;
  hintLevel[key] = lvl; lastHint = key;
  script(() => say(h[lvl]));
}
// Pisteet-näkymä(pelaaja ei löytänyt puuttuvia pisteitä): klikkaus IQ-tekstiin näyttää paikoittain
// saadut / enimmäispisteet rekisteristä. Ei kerro, mitä tehdään; paikka, josta ei vielä ole pisteitä, näkyy "???".
function showPoints() {
  if (!Object.keys(POINTS).length || document.querySelector(".dim")) return;
  const rows = new Map(); for (const [k, [n, place]] of Object.entries(POINTS)) { const r = rows.get(place) ?? [0, 0]; r[1] += n; if (st.iq?.[k]) r[0] += n; rows.set(place, r); }
  const wrap = Object.assign(document.createElement("div"), { className: "dim" }), box = Object.assign(document.createElement("div"), { className: "card" }); wrap.append(box);
  const extra = GAME.iqMax > iqFull() ? ` Kohtia on yhteensä ${GAME.iqMax} pisteen edestä.` : "";
  box.innerHTML = `<h2>${GAME.iqLabel} ${iqTotal()} / ${iqFull()}</h2><table>${[...rows].map(([p, [a, b]]) =>
    `<tr${a === b ? ' class="full"' : ""}><td>${a ? p : "???"}</td><td class="n">${a} / ${b}</td></tr>`).join("")}</table>
    <small>Täydet pisteet: ${iqFull()}.${extra}</small><div class="row"><button type="button" data-close>Sulje</button></div>`;
  const close = (e) => { e?.stopPropagation(); wrap.remove(); };
  box.querySelector("[data-close]").onclick = close; wrap.onclick = (e) => { if (e.target === wrap) close(e); };
  document.getElementById("stage").append(wrap);
}
// Uusi ruutu aukeaa siirtymällä (fx: "iris" | "fade" | "box" | false; oletus room.enterFx tai GAME.enterFx),
// paitsi saman vierivän rivin sisällä. goFx() sulkee ensin vanhan ruudun.
function go(scene, x, keep, y, fx) { (st.visited ??= {})[scene] = true; if (typeof OUT !== "undefined") OUT.on = false; if (stripOf(scene) !== stripOf(st.scene)) CAM.snap = true;
  const kind = fx ?? ROOMS[scene]?.enterFx ?? GAME.enterFx, cut = st.scene !== scene && (!stripOf(scene) || stripOf(scene) !== stripOf(st.scene));
  if (FX.tr?.hold || (cut && kind && !overlay)) { FX.tr = null; if (kind) setTimeout(() => transition(kind, "in"), 0); } music(GAME.roomMusic?.[scene]); if (st.scene !== scene) logLine(`== ${ROOMS[scene]?.title ?? scene}`); st.scene = scene; const r0 = ROOMS[scene]; place(x, y ?? r0?.start ?? 126); if (r0?.enter) r0.enter(); if (!keep) setSentence(); }
