// Pikselimoottori -- Save the date, kalenterikutsu ja ilmoittautuminen.
"use strict";
// Pelin palkinto: läpipeluun jälkeen kortti kertoo tapahtuman ajan ja paikan (GAME.event) ja antaa
// kalenterikutsun (.ics käy kaikkiin kalentereihin, lisäksi Google- ja Outlook-linkit). Jos
// GAME.endFormApi on asetettu, kortissa on ilmoittautumislomake, joka lähetetään sinne JSONina.
// Pelikohtaiset tekstit ja kentät: eventCard(o), ks. alla. GAME.event.start: "2027-05-21" = koko päivä,
// "2027-05-21T17:00:00+03:00" = kellonaika; null = päivä vahvistamatta (ei kalenterinappeja).
const calUtc = (iso) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
const allDay = (E) => !E.start.includes("T");
const dayAfter = (d) => new Date(Date.parse(d + "T12:00:00Z") + 864e5).toISOString().slice(0, 10);
const calEnd = (E) => E.end ?? (allDay(E) ? dayAfter(E.start) : new Date(new Date(E.start).getTime() + 4 * 3600e3).toISOString());
const calDates = (E) => allDay(E) ? [E.start.replace(/-/g, ""), calEnd(E).replace(/-/g, "")] : [calUtc(E.start), calUtc(calEnd(E))];
const calSlug = (E) => E.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "tapahtuma";
function eventWhen(E, long = false) {       // kortti: "Pe 5.6.2026 (klo 17.00–21.00)", repliikki (long): "perjantaina 5.6.2026 (kello 17.00)"
  if (!E.start) return "Päivä vahvistetaan pian";
  const o = { timeZone: "Europe/Helsinki" }, d = new Date(allDay(E) ? E.start + "T12:00:00+03:00" : E.start), hm = (x) => x.toLocaleTimeString("fi-FI", { ...o, hour: "2-digit", minute: "2-digit" });
  const wd = d.toLocaleDateString("fi-FI", { ...o, weekday: long ? "long" : "short" }), day = d.toLocaleDateString("fi-FI", { ...o, day: "numeric", month: "numeric", year: "numeric" });
  if (long) return `${wd}${wd.endsWith("na") ? "" : "na"} ${day}${allDay(E) ? "" : ` kello ${hm(d)}`}`;
  return `${wd[0].toUpperCase()}${wd.slice(1)} ${day}${allDay(E) ? "" : ` klo ${hm(d)}–${hm(new Date(calEnd(E)))}`}`;
}
function calButtons(E) {
  if (!E.start) return "";
  const q = (o) => new URLSearchParams(o).toString(), end = calEnd(E), [d0, d1] = calDates(E);
  const google = "https://calendar.google.com/calendar/render?" + q({ action: "TEMPLATE", text: E.title, dates: `${d0}/${d1}`, details: `${E.details}\n${E.url}`, location: E.place });
  const outlook = "https://outlook.office.com/calendar/0/deeplink/compose?" + q({ path: "/calendar/action/compose", rru: "addevent", subject: E.title, startdt: E.start, enddt: end,
    ...(allDay(E) ? { allday: "true" } : {}), location: E.place, body: `${E.details}\n${E.url}` });
  return `<div class="row cal"><button type="button" data-ics>Lisää kalenteriin</button><a href="${google}" target="_blank" rel="noopener">Google</a><a href="${outlook}" target="_blank" rel="noopener">Outlook</a></div>`;
}
function calWire(box, E, uid = calSlug(E)) {
  const b = box.querySelector("[data-ics]"); if (!b) return;
  b.onclick = () => {
    const esc = (t) => t.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
    const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:-//${E.prodId ?? "Pikselimoottori"}//FI`, "METHOD:PUBLISH", "BEGIN:VEVENT",
      `UID:${calDates(E)[0]}-${uid}@${E.uidDomain ?? "pikselimoottori"}`, `DTSTAMP:${calUtc(new Date().toISOString())}`,
      ...(allDay(E) ? [`DTSTART;VALUE=DATE:${calDates(E)[0]}`, `DTEND;VALUE=DATE:${calDates(E)[1]}`] : [`DTSTART:${calDates(E)[0]}`, `DTEND:${calDates(E)[1]}`]),
      `SUMMARY:${esc(E.title)}`, ...(E.place ? [`LOCATION:${esc(E.place)}`] : []), `DESCRIPTION:${esc([E.details, E.url].filter(Boolean).join("\n"))}`,
      ...(E.url ? [`URL:${E.url}`] : []), "END:VEVENT", "END:VCALENDAR"].join("\r\n");   // tyhjät rivit pois (kalenterit hylkäävät tyhjän URL:n)
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([ics], { type: "text/calendar" })), download: `${calSlug(E)}.ics` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); beep(784, 120, "triangle", .05);
  };
}
// Kortti himmennetyn taustan päällä (ikkuna, ei grafiikan päälle osuva laatikko). o (kaikki valinnaisia):
//   info: rivi ajan alla (paikka ja lyhyt kuvaus), thanks: teksti ilman lomaketta,
//   fields: lomakkeen lisäkentät nimen ja sähköpostin jälkeen [[name, label, maxlength]],
//   note: tietosuojateksti, done(d): HTML onnistuneen lähetyksen jälkeen (d.nimi on jo siivottu),
//   uid: kalenterikutsun tunniste (oletus otsikosta), extra(d): lisätiedot lähetykseen.
function eventCard(o = {}) {
  const E = GAME.event, wrap = Object.assign(document.createElement("div"), { className: "dim" }), box = document.createElement("form");
  box.id = GAME.endFormId || "tapahtuma"; box.className = "card"; wrap.append(box);
  const close = () => wrap.remove(), input = (name, label, max, extra = "") => `<label>${label} <input name="${name}" maxlength="${max}"${extra} autocomplete="off" data-1p-ignore data-lpignore="true"></label>`;
  const top = `<p class="std">Save the date</p><h2>${E.title}</h2><p class="when">${eventWhen(E)}</p>${o.info ? `<p>${o.info}</p>` : ""}${calButtons(E)}`;
  if (!GAME.endFormApi) {       // nettiversio ilman palvelinta (tools/dist.mjs): kutsu ja kalenteri ilman lomaketta
    box.innerHTML = `${top}${o.thanks ? `<small>${o.thanks}</small>` : ""}<div class="row"><button type="button" data-close>Sulje</button></div>`;
    calWire(box, E, o.uid); box.querySelector("[data-close]").onclick = close; document.getElementById("stage").append(wrap); return; }
  box.innerHTML = `${top}
    ${input("nimi", "Nimi", 80, ' required minlength="2"')}
    ${input("email", "Sähköposti", 120, ' type="email" required')}
    ${(o.fields ?? []).map(([n, l, m]) => input(n, l, m)).join("\n    ")}
    <small>${E.start ? "" : "Päivä ilmoitetaan sähköpostilla. "}${o.note ?? ""}</small>
    <div class="row"><button type="submit">Ilmoittaudu</button><button type="button" data-close>Ei nyt</button></div>
    <p class="msg" role="status"></p>`;
  const msg = box.querySelector(".msg"); calWire(box, E, o.uid);
  box.querySelector("[data-close]").onclick = close;
  box.onsubmit = async (e) => {
    e.preventDefault(); const d = Object.fromEntries(new FormData(box)); Object.assign(d, o.extra?.(d));
    msg.textContent = "Lähetetään..."; box.querySelector("[type=submit]").disabled = true;
    try {
      const res = await fetch(GAME.endFormApi, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(d) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || `HTTP ${res.status}`);
      const safe = { ...d, nimi: d.nimi.replace(/[<>&"']/g, "") };
      box.innerHTML = `${o.done ? o.done(safe) : `<h2>Kiitos!</h2><p>${safe.nimi}, ilmoittautumisesi on vastaanotettu.</p>`}<div class="row"><button type="button">Sulje</button></div>`;
      box.querySelector("button").onclick = close; beep(523, 150, "triangle", .05); setTimeout(() => beep(784, 250, "triangle", .05), 160);
    } catch (err) { msg.textContent = `Ilmoittautuminen ei onnistunut: ${err.message}`; box.querySelector("[type=submit]").disabled = false; }
  };
  document.getElementById("stage").append(wrap);   // ei automaattista fokusta: salasanaohjelma avautui kentän päälle
}
