// Pikselimoottori -- tavoitteet: yksi lähde tarkistuslistalle, vihjeille ja sisällön repliikeille.
"use strict";
// defineGoals([{ id, label, done: () => bool, open: () => bool, hint: [suunta, paikka, suora] }])
//   done: tavoite on täytetty (ruksi). open: tavoite näkyy listalla (oletus aina).
//   hint: porrastetut vihjeet; hintStep (talk.js) käyttää näitä, jos defineHints ei ole asetettu.
// goalsMissing(): avoimet, täyttämättömät tavoitteet (esim. tiski kertoo, mitä puuttuu).
// showGoals(title): HTML-kortti, jossa ruksit ja seuraavan tavoitteen ensimmäinen vihje.
let GOALS = [];
const goalLevel = {};
function defineGoals(list) { GOALS = list; if (!HINT_SET) HINT_MAIN = goalHint; }
const goalsOpen = () => GOALS.filter((q) => q.open?.() ?? true);
const goalsMissing = () => goalsOpen().filter((q) => !q.done());
const goalsDone = () => goalsOpen().length > 0 && goalsMissing().length === 0;
// Vihje: seuraava täyttämätön tavoite; jokainen painallus samaan tavoitteeseen tarkentaa (suunta -> paikka -> suora).
function goalHint() {
  const q = goalsMissing()[0]; if (!q?.hint?.length) return null;
  const lvl = goalLevel[q.id] = Math.min(q.hint.length - 1, (goalLevel[q.id] ?? -1) + 1);
  const h = q.hint[lvl]; return [h, h];
}
function showGoals(title = "Lista") {
  if (document.querySelector(".dim")) return;
  const wrap = Object.assign(document.createElement("div"), { className: "dim" }), box = Object.assign(document.createElement("div"), { className: "card" });
  const h2 = document.createElement("h2"); h2.textContent = title; box.append(h2);
  const tb = document.createElement("table");
  for (const q of goalsOpen()) { const tr = document.createElement("tr"); if (q.done()) tr.className = "full";
    const a = document.createElement("td"), b = document.createElement("td"); a.textContent = q.label; b.className = "n"; b.textContent = q.done() ? "\u2713" : "";
    tr.append(a, b); tb.append(tr); }
  box.append(tb);
  const next = goalsMissing()[0]; if (next?.hint?.[0]) { const s = document.createElement("small"); s.textContent = next.hint[0]; box.append(s); }
  const row = document.createElement("div"), btn = document.createElement("button"); row.className = "row"; btn.type = "button"; btn.textContent = "Sulje"; row.append(btn); box.append(row);
  const close = (e) => { e?.stopPropagation(); wrap.remove(); };
  btn.onclick = close; wrap.onclick = (e) => { if (e.target === wrap) close(e); };
  wrap.append(box); document.getElementById("stage").append(wrap);
}
