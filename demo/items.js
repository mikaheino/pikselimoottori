// Demo -- esineet.
"use strict";
defineSprite("pelaaja", { outline: true, pal: { h: pal("puu", 2), i: pal("iho", 3), j: pal("iho", 2), p: pal("puna", 3), q: pal("puna", 2), s: pal("sini", 2), k: pal("muste", 0) },
  frames: [
    ["..hhh..", ".hhhhh.", ".iiiij.", ".ikiki.", ".iiiij.", "..jjj..", ".ppppq.", "pppppqq", "pppppqq", "ipppqqj", ".ppppq.", ".ss.ss.", ".ss.ss.", ".ss.ss.", ".kk.kk."],
    ["..hhh..", ".hhhhh.", ".iiiij.", ".ikiki.", ".iiiij.", "..jjj..", ".ppppq.", "pppppqq", "pppppqq", "ipppqqj", ".ppppq.", ".ss.ss.", ".ss..ss", ".ss..ss", ".kk..kk"],
    ["..hhh..", ".hhhhh.", ".iiiij.", ".ikiki.", ".iiiij.", "..jjj..", ".ppppq.", "pppppqq", "pppppqq", "ipppqqj", ".ppppq.", ".ss.ss.", "ss..ss.", "ss..ss.", "kk..kk."],
  ] });
Object.assign(ITEMS, {
  lista: { name: "lista", icon: () => { r(5, 1, 14, 14, "#f4f0e0"); for (let y = 4; y < 14; y += 3) r(7, y, 10, 1, "#5c5c6c"); },
    look: () => showGoals("Demon tavoitteet") },
  kolikko: { name: "kolikko", icon: () => disc(12, 8, 5, "#e8c81c", "#8c6c1c"), look: () => say("Kolikko. Sen saa vain kerran.") },
});
