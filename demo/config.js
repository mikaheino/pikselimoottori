// Demo -- pelin asetukset moottorille.
"use strict";
GAME.playerId = "pelaaja";
GAME.playerName = "Kulkija";
GAME.saveKey = "demo-save";
GAME.saveVersion = 1;
GAME.iqLabel = "Pisteet";
GAME.enterFx = "iris";
GAME.outPoints = 1;
GAME.palette = true;   // tools/art.mjs tarkistaa maailmakerroksen värit paletista
GAME.player = (x, y, dir, frame, s, sc) => drawSprite("pelaaja", x, y, { frame: frame ? 1 + (frame % 2) : 0, flip: dir < 0 });
GAME.text = { cannot: "Ei se toimi noin.", generic: { Avaa: "Ei aukea.", Työnnä: "Ei liiku." }, unknown: "Hmm.", outside: { kaikki: ["Täällä ei ole mitään."] }, back: "Takaisin." };
GAME.roomMusic = (scene, f) => scene === "asema" ? (f.yo ? "yo" : "paiva") : "paiva";
GAME.event = { title: "Demotapahtuma", start: "2026-06-05", end: null, place: "", details: "Moottorin demo.", url: "", prodId: "Pikselimoottori Demo" };
