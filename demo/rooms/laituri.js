// Demo -- Laituri: toinen paikka matkakartalle.
"use strict";
defineRoom("laituri", {
  title: "Laituri",
  walk: [[[0, 104], [320, 104], [320, 134], [0, 134]]],
  draw: () => g.drawImage(paintBg("laituri", () => { vgrad(0, 0, W, 90, [pal("taivas", 4), pal("taivas", 5), pal("valko", 0)]); r(0, 90, W, 14, pal("sini", 2)); dither(0, 90, W, 14, pal("sini", 2), pal("sini", 3), .3); r(0, 104, W, 32, pal("puu", 2)); for (let x = 0; x < W; x += 16) r(x, 104, 1, 32, pal("puu", 1)); }), 0, 0),
  arrive: async () => { iq("kartta", 1); },
  spots: [{ name: "kartta", x: 0, y: 104, w: 20, h: 30, at: 10, exit: true, Kävele: () => openMap("demo") }],
});
