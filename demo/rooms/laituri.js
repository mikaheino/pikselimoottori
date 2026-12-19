// Demo -- Laituri: toinen paikka matkakartalle.
"use strict";
defineRoom("laituri", {
  title: "Laituri",
  walk: [[[0, 104], [320, 104], [320, 134], [0, 134]]],
  draw: () => g.drawImage(paintBg("laituri", () => { vgrad(0, 0, W, 90, ["#8cbcec", "#c8e0f4", "#e8f0f8"]); r(0, 90, W, 14, "#2c5c9c"); r(0, 104, W, 32, "#7c5c3c"); }), 0, 0),
  arrive: async () => { iq("kartta", 1); },
  spots: [{ name: "kartta", x: 0, y: 104, w: 20, h: 30, at: 10, exit: true, Kävele: () => openMap("demo") }],
});
