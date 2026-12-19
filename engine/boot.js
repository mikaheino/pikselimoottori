// Pikselimoottori -- pelin valinta ja sisällön lataus.
"use strict";
// Sama moottori, monta peliä: ?peli=<id> valitsee sisältökansion <id>/. Sallitut id:t ja oletus tulevat
// boot-skriptin data-games-attribuutista (ensimmäinen on oletus): <script src="engine/boot.js" data-games="demo muu">.
// Kansion files.js kertoo sisällön tiedostot latausjärjestyksessä (GAME_FILES). Skriptit
// lisätään async = false, joten ne ajetaan järjestyksessä ja jakavat saman globaalin tilan,
// kuten aiemmat <script>-rivit. Jäädytetyssä versiossa (tools/bundle.mjs) GAME_FILES on jo
// upotettu, eikä mitään ladata.
const GAME_ID = typeof GAME_BUNDLED !== "undefined" ? GAME_BUNDLED : (() => {
  const games = (document.currentScript?.dataset.games ?? "demo").split(/\s+/).filter(Boolean);
  const id = new URLSearchParams(location.search).get("peli");
  return games.includes(id) ? id : games[0];
})();
// Valmis: window.GAME_READY = true ja tapahtuma "gameready" (dev.js odottaa tätä ennen ?alku- ja ?nayta-kohtia).
const gameReady = () => { window.GAME_READY = true; dispatchEvent(new Event("gameready")); };
(() => {
  if (typeof GAME_BUNDLED !== "undefined") return void (window.GAME_READY = true);
  const ver = (document.currentScript?.src.match(/[?&]v=([^&]+)/) ?? [])[1];
  const add = (src) => new Promise((res) => {
    const s = document.createElement("script"); s.src = ver ? `${src}?v=${ver}` : src; s.async = false;
    s.onload = res;
    s.onerror = () => { document.body.insertAdjacentHTML("beforeend", `<p style="color:#fc5454">Peliä "${GAME_ID}" ei voitu ladata: ${src} puuttuu.</p>`); res(); };
    document.body.appendChild(s);
  });
  add(`${GAME_ID}/files.js`).then(() => Promise.all(typeof GAME_FILES === "undefined" ? [] : GAME_FILES.map((f) => add(`${GAME_ID}/${f}`)))).then(gameReady);
})();
