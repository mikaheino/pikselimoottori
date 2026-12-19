// Demo -- Asema: huonevariantti (päivä/yö), liikkuva klikattava hahmo, puhelu, ottelu, striimi, kartta.
"use strict";
const KULKIJA = { id: "kulkija", x: 90, y: 118, color: "#5cfc5c", h: 26, path: [[90, 118], [230, 118]], speed: 26, wait: 1200,
  draw(t, talking) { const l = this.moving && Math.floor(t / 140) % 2 ? 1 : 0; r(this.x - 3, this.y - 6, 2, 6 - l, "#2c5c2c"); r(this.x + 1, this.y - 6 + l, 2, 6 - l, "#2c5c2c");
    r(this.x - 4, this.y - 16, 8, 10, "#3cac5c"); r(this.x - 3, this.y - 22, 6, 6, "#c89c7c"); if (talking) px(this.x, this.y - 18, "#1c1c1c"); } };
function asemaDraw() {
  const yo = roomVariant() === "yo";
  g.drawImage(paintBg("asema", () => {
    vgrad(0, 0, W, 96, yo ? ["#0c0c24", "#1c1c3c", "#2c2c4c"] : ["#5c9cdc", "#8cbcec", "#c8e0f4"]);
    r(0, 96, W, 40, yo ? "#1c1c24" : "#5c5c64"); r(0, 96, W, 1, "#8c8c94");
    r(20, 40, 80, 56, yo ? "#2c2c3c" : "#9c8c7c"); text3("ASEMA", 38, 46, yo ? "#fcd41c" : "#1c1c1c");
    r(150, 52, 40, 28, "#0c0c10"); r(152, 54, 36, 24, yo ? "#3c5c9c" : "#7c9cdc");   // TV
    r(250, 60, 14, 36, "#3c3c3c"); r(246, 56, 22, 6, "#c82c2c");                     // puhelinkoppi
    text3("12–1 · 21.5. (TESTI) #@%", 120, 128, "#fcfcfc");                           // kylttifontin uudet merkit
  }), 0, 0);
  if (yo) for (let i = 0; i < 20; i++) px((i * 53) % W, (i * 29) % 60, "#fcfcfc");
}
defineRoom("asema", {
  title: "Asema", variant: () => (st.flags.yo ? "yo" : "paiva"),
  walk: [[[0, 104], [320, 104], [320, 134], [0, 134]]],
  draw: (t) => asemaDraw(t),
  actors: [KULKIJA],
  spots: [
    { name: "kulkija", follow: KULKIJA, w: 12, h: 26, x: 0, y: 0, actor: true, at: 160,
      Katso: () => say("Kulkija kävelee edestakaisin. Hän pysähtyy, kun hänelle puhuu."),
      Puhu: async () => { await say("Hei!"); await say("Hei. Minä vain kävelen.", "kulkija"); } },
    { name: "kolikko", x: 60, y: 112, w: 8, h: 6, at: 64, hidden: () => !!st.flags.kolikko1,
      Katso: () => say("Maassa on kolikko."), Poimi: async () => { give("kolikko", { once: "kolikko1" }); iq("kolikko", 1); } },
    { name: "televisio", x: 150, y: 52, w: 40, h: 28, at: 170,
      Katso: () => say("Televisiossa voi pelata ottelun."),
      Käytä: async () => {
        const M = await match({ home: { name: "KOTI", color: "#2c6cc8" }, away: { name: "VIERAS", color: "#c82c2c" }, result: [2, 2], periods: 2, attempts: 2, knuckle: true,
          slots: [{ label: "P1", who: "KULKIJA" }, { label: "P2", who: "VARA" }],
          between: { 1: async (M) => { await say("Erätauko. Vaihdetaan ohjainta.", "muu"); M.setSlots([{ label: "P1", who: "VARA" }, { label: "P2", who: "KULKIJA" }]); } },
          onPeriod: (n) => autosave(`demo-era-${n}`), shootout: { rounds: 2, role: "save" } });
        iq("ottelu", 2); await say(`Lopputulos ${M.score[0]}-${M.score[1]}.`); } },
    { name: "puhelinkoppi", x: 246, y: 56, w: 22, h: 40, at: 256,
      Katso: () => say("Puhelinkoppi. Joku soittaa."),
      Käytä: () => callOnce("demoPuhelu", async () => {
        if (!(await ring({ name: "TUNTEMATON" }))) return say("En vastaa nyt.");
        await call({ incoming: true, left: { id: "pelaaja", color: "#c84c2c" }, right: { id: "soittaja", color: "#5cfcfc" },
          lines: [["soittaja", "Nopea asia. Mikä on vastaus?"],
            async () => { const i = await choose(["Neljäkymmentäkaksi.", "En tiedä."]); await say(i === 0 ? "Neljäkymmentäkaksi." : "En tiedä."); },
            ["soittaja", "Kiitos. Hei."]] }); }) },
    { name: "kamera", x: 110, y: 100, w: 10, h: 8, at: 115,
      Katso: () => say("Kamera. Käytä, niin lähetys alkaa tai loppuu."),
      Käytä: async () => { if (STREAM) { streamOff(); return say("Lähetys loppui."); }
        streamOn({ title: "DEMO LIVE", viewers: 12, chat: ["HEI!", "MOI MOI"] }); streamChat("Mitä tapahtuu?"); await say("Lähetys alkoi."); } },
    { name: "kytkin", x: 22, y: 60, w: 10, h: 10, at: 30,
      Katso: () => say("Kytkin vaihtaa päivän ja yön."),
      Käytä: async () => { st.flags.yo = !st.flags.yo; await say(st.flags.yo ? "Yö." : "Päivä."); } },
    { name: "kartta", x: 300, y: 104, w: 20, h: 30, at: 310, exit: true, Kävele: () => openMap("demo") },
  ],
});
