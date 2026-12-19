// Demo -- pelin asetukset moottorille.
"use strict";
GAME.playerId = "pelaaja";
GAME.playerName = "Kulkija";
GAME.saveKey = "demo-save";
GAME.saveVersion = 1;
GAME.iqLabel = "Pisteet";
GAME.enterFx = "iris";
GAME.outPoints = 1;
GAME.player = (x, y, dir, frame, s, sc) => { const l = frame % 2 ? 1 : 0; r(x - 3, y - 6 * sc, 2, 6 * sc, "#3c3c8c"); r(x + 1, y - 6 * sc + l, 2, 6 * sc - l, "#3c3c8c");
  r(x - 4, y - 16 * sc, 8, 10 * sc, "#c84c2c"); r(x - 3, y - 22 * sc, 6, 6 * sc, "#e8b88c"); };
GAME.text = { cannot: "Ei se toimi noin.", generic: { Avaa: "Ei aukea.", Työnnä: "Ei liiku." }, unknown: "Hmm.", outside: { kaikki: ["Täällä ei ole mitään."] }, back: "Takaisin." };
GAME.roomMusic = (scene, f) => scene === "asema" ? (f.yo ? "yo" : "paiva") : "paiva";
GAME.event = { title: "Demotapahtuma", start: "2026-06-05", end: null, place: "", details: "Moottorin demo.", url: "", prodId: "Pikselimoottori Demo" };
