// Demo -- teemat (engine/music.js). Asema soi eri teemalla yöllä (GAME.roomMusic funktiona).
"use strict";
defineTheme("paiva", { bpm: 120, tracks: [
  { wave: "square", vol: .06, notes: "C5 - E5 - G5 - E5 - | D5 - F5 - A5 - F5 -" },
  { wave: "triangle", vol: .1, notes: "C3 . G2 . C3 . G2 . | D3 . A2 . D3 . A2 ." },
] });
defineTheme("yo", { bpm: 80, tracks: [
  { wave: "triangle", vol: .08, notes: "A4 - - - C5 - - - | G4 - - - E4 - - -" },
] });
