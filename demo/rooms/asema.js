// Demo -- Asema: huonevariantti (päivä/yö), liikkuva klikattava hahmo, puhelu, ottelu, striimi, kartta.
"use strict";
// Kulkija spritenä: kaksi kävelyruutua, ääriviiva tummimmasta naapurista (sprite.js).
defineSprite("kulkija", { outline: true, pal: { h: pal("puu", 1), i: pal("iho", 3), j: pal("iho", 2), p: pal("lehti", 3), q: pal("lehti", 2), s: pal("sini", 1), k: pal("muste", 0) },
  frames: [
    ["..hhh..", ".hhhhh.", ".iiiij.", ".ikiki.", ".iiiij.", "..jjj..", ".ppppq.", "pppppqq", "pppppqq", "ipppqqj", ".ppppq.", ".ss.ss.", ".ss.ss.", ".ss.ss.", ".kk.kk."],
    ["..hhh..", ".hhhhh.", ".iiiij.", ".ikiki.", ".iiiij.", "..jjj..", ".ppppq.", "pppppqq", "pppppqq", "ipppqqj", ".ppppq.", ".ss.ss.", ".ss..ss", ".ss..ss", ".kk..kk"],
  ] });
const KULKIJA = { id: "kulkija", x: 90, y: 118, color: pal("lehti", 4), h: 18, path: [[90, 118], [230, 118]], speed: 26, wait: 1200,
  draw(t) { drawSprite("kulkija", this.x, this.y, { frame: this.moving ? animFrame(t, 6, 2) : 0, flip: this.dir < 0 }); } };
// SVGA-objekti: juliste kankaan tarkkuudella (hd.js), muu ruutu pikselöity.
hdImage("juliste", 26, 34, (x) => {
  const gr = x.createLinearGradient(0, 0, 0, 34); gr.addColorStop(0, "#f8b87c"); gr.addColorStop(1, "#a8445c"); x.fillStyle = gr; x.fillRect(0, 0, 26, 34);
  const sun = x.createRadialGradient(13, 15, 1, 13, 15, 9); sun.addColorStop(0, "#fcec8c"); sun.addColorStop(1, "rgba(252,236,140,0)"); x.fillStyle = sun; x.fillRect(0, 0, 26, 34);
  x.fillStyle = "#3c2464"; x.beginPath(); x.moveTo(0, 26); x.quadraticCurveTo(9, 19, 26, 24); x.lineTo(26, 34); x.lineTo(0, 34); x.fill();
  x.fillStyle = "#fcfcfc"; x.font = "bold 4.5px sans-serif"; x.textAlign = "center"; x.fillText("MATKAILE", 13, 6.5);
  x.strokeStyle = "#2c1810"; x.lineWidth = .6; x.strokeRect(.3, .3, 25.4, 33.4); });
function asemaDraw() {
  const yo = roomVariant() === "yo";
  g.drawImage(paintBg("asema", () => {
    vgrad(0, 0, W, 96, yo ? [pal("muste", 0), pal("muste", 1), pal("muste", 2)] : [pal("taivas", 3), pal("taivas", 4), pal("taivas", 5)]);
    r(0, 96, W, 40, yo ? pal("kivi", 0) : pal("kivi", 2)); r(0, 96, W, 1, pal("kivi", 3));
    r(20, 40, 80, 56, yo ? pal("kivi", 1) : pal("puu", 3)); r(20, 40, 2, 56, yo ? pal("kivi", 2) : pal("puu", 4)); text3("ASEMA", 38, 46, yo ? pal("kulta", 3) : pal("muste", 0));
    r(150, 52, 40, 28, pal("muste", 0)); r(152, 54, 36, 24, yo ? pal("sini", 2) : pal("sini", 3));   // TV
    r(250, 60, 14, 36, pal("kivi", 1)); r(246, 56, 22, 6, pal("puna", 2));                          // puhelinkoppi
    r(22, 60, 10, 10, pal("kivi", 4)); r(25, 62, 4, 6, pal("puna", 3));                              // kytkin
    text3("12–1 · 21.5. (TESTI) #@%", 120, 128, pal("valko", 1));                                     // kylttifontin uudet merkit
  }), 0, 0);
  if (yo) for (let i = 0; i < 20; i++) px((i * 53) % W, (i * 29) % 60, pal("valko", 1));
  drawHd("juliste", 112, 56);
  if (!st.flags.kolikko1) { disc(64, 115, 2, pal("kulta", 3), pal("kulta", 1)); px(63, 114, pal("kulta", 4)); }   // kolikko
  r(110, 101, 10, 6, pal("muste", 1)); r(111, 102, 4, 4, pal("kivi", 3)); px(118, 102, STREAM ? pal("puna", 3) : pal("kivi", 2)); r(113, 107, 4, 2, pal("muste", 1));   // kamera
}
defineRoom("asema", {
  title: "Asema", variant: () => (st.flags.yo ? "yo" : "paiva"),
  walk: [[[0, 104], [320, 104], [320, 134], [0, 134]]],
  draw: (t) => asemaDraw(t),
  actors: [KULKIJA],
  spots: [
    { name: "kulkija", follow: KULKIJA, w: 10, h: 18, x: 0, y: 0, actor: true, at: 160,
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
