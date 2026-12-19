// Pikselimoottori -- striimikehys: livelähetys huoneen päällä (REC, katsojat, chat).
"use strict";
// streamOn({ title, viewers, chat: ["RIVI", ...], spots: [{ name, x, y, w, h, look }] })
//   piirretään huoneen post-vaiheen jälkeen (frame kutsuu streamDraw), joten huone pysyy pelattavana.
//   chat: enintään 3 näkyvää riviä, isot kirjaimet, 16 merkkiä (kylttifontti). streamChat(rivi) lisää rivin.
//   spots: Katso-kohteet kehyksen sisällä (lisätään huoneen spotteihin streamin ajaksi).
// streamOff() sulkee kehyksen ja poistaa sen spotit.
let STREAM = null;
function streamOn({ title = "LIVE", viewers = 0, chat = [], spots = [] } = {}) {
  streamOff(); STREAM = { title, viewers, chat: [...chat], spots: spots.map((p) => ({ ...p, stream: true })), t0: performance.now(), scene: st.scene };
  room()?.spots.push(...STREAM.spots);
}
function streamOff() { if (!STREAM) return; const s = ROOMS[STREAM.scene]; if (s) s.spots = s.spots.filter((p) => !p.stream); STREAM = null; }
const streamChat = (line) => { if (STREAM) STREAM.chat.push(String(line).toUpperCase().slice(0, 16)); };
function streamDraw(t) {
  if (!STREAM || STREAM.scene !== st.scene) return;
  g.strokeStyle = "rgba(252,252,252,.7)"; g.lineWidth = 1;
  for (const [x, y, dx, dy] of [[4, 14, 1, 1], [316, 14, -1, 1], [4, 132, 1, -1], [316, 132, -1, -1]]) { lineC(x, y, x + 10 * dx, y, "#fcfcfc"); lineC(x, y, x, y + 10 * dy, "#fcfcfc"); }
  if (Math.floor(t / 500) % 2) disc(14, 20, 2, "#e82c2c"); text3("REC", 19, 18, "#fcfcfc");
  text3(STREAM.title, 40, 18, "#fcfcfc");
  const v = STREAM.viewers + Math.floor((performance.now() - STREAM.t0) / 1500); text3(`${v} KATSOJAA`, 306 - text3w(`${v} KATSOJAA`), 18, "#fcfcfc");
  const rows = STREAM.chat.slice(-3);
  rows.forEach((l, i) => { const y = 108 + i * 7; r(220, y - 1, 94, 7, "rgba(0,0,0,.55)"); text3(l, 222, y, "#a8fcfc"); });
}
