// Demo -- tavoitteet, kartta ja käynnistys. Aloituskohdat: ?testi&alku=yo|ottelu|kartta.
"use strict";
defineGoals([
  { id: "kolikko", label: "Poimi kolikko", done: () => !!st.flags.kolikko1, hint: ["Maassa on jotain.", "Asemalla, vasemmalla.", "Poimi kolikko."] },
  { id: "puhelu", label: "Vastaa puheluun", done: () => !!st.flags.demoPuhelu, hint: ["Joku soittaa.", "Puhelinkoppi oikealla.", "Käytä puhelinkoppia."] },
  { id: "ottelu", label: "Pelaa ottelu", done: () => !!st.iq?.ottelu, hint: ["Televisio.", "Asemalla keskellä.", "Käytä televisiota."] },
  { id: "laituri", label: "Käy laiturilla", open: () => !!st.flags.demoPuhelu, done: () => !!st.iq?.kartta, hint: ["Kartta.", "Oikeassa reunassa.", "Kävele karttaan ja valitse laituri."] },
]);
defineMap("demo", { title: "KARTTA", places: [
  { id: "asema", label: "ASEMA", x: 90, y: 60, at: [290, 118] },
  { id: "laituri", label: "LAITURI", x: 230, y: 70, at: [40, 118], open: () => !!st.flags.demoPuhelu },
] });
startEngine({
  titleScreen: (t) => { vgrad(0, 0, W, H, ["#0c0c24", "#1c1c4c", "#3c3c7c"]); text3c("PIKSELIMOOTTORI", W / 2, 54, "#fcd41c", 2); text3c("DEMO · KLIKKAA", W / 2, 72, "#fcfcfc"); },
  startRoom: "asema", startX: 40,
  intro: async () => { give("lista"); await say("Demo. Katso listaa: tavoitteet ja vihjeet."); },
});
defineStart("yo", () => { st.flags.yo = true; go("asema", 40, true); });
defineStart("ottelu", () => { go("asema", 160, true); });
defineStart("kartta", () => { st.flags.demoPuhelu = true; go("asema", 290, true); });
