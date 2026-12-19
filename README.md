# Pikselimoottori

Pieni point-and-click-moottori selaimeen 1990-luvun seikkailupelien tapaan. Ei riippuvuuksia, ei kuva- eikä
äänitiedostoja: grafiikka ja musiikki ovat koodia. Maailma on 320 x 136 pikseliä, kangas 2x.

Moottori ei sisällä pelisisältöä. Peli on omassa kansiossaan (`<peli>/files.js` ja sen tiedostot), ja
`index.html` valitsee pelin: `<script src="engine/boot.js" data-games="demo muu">` (ensimmäinen on oletus,
`?peli=<id>` vaihtaa).

## Aja ja tarkista

```
node tools/serve.mjs            # http://localhost:3030/  (?peli=demo, ?testi, ?nopeus=N, ?mobiili, ?alku=<kohta>)
tools/test.sh                   # kaikki testit, yksi rivi työkalua kohden (noin 15 s)
tools/test.sh --nopea           # vain staattinen tarkistus ja yksikkötestit, ilman Chromea (noin 1 s)
```

| Työkalu | Mitä tekee | Tuloste |
| --- | --- | --- |
| `tools/check.sh [juuri]` | syntaksi, liput ja pisteet (`flags.mjs`), esineet ja tavoitteet (`route.mjs`) | `check: OK` |
| `node tools/unit.mjs [juuri]` | yksikkötestit Nodessa DOM-tyngän päällä | `OK 14 testiä` |
| `node tools/play.mjs <peli>` | läpipeluu `<peli>/ratkaisu.json`:lla päätteettömässä Chromessa | `OK demo 20 askelta 6.4 s` tai ensimmäinen kaatuva askel |
| `node tools/shots.mjs <peli> [--hyvaksy]` | kuvavertailu `<peli>/kuvat.json`:n näkymille | `OK demo 5 näkymää` tai poikkeavat, kuvat `out/` |
| `node tools/perf.mjs <peli>` | piirtoaika 4x hidastetulla prosessorilla | `OK demo p95 max ... ms` |
| `node tools/art.mjs <peli>` | pikselikoko, paletti (`GAME.palette`), klikattavien kohteiden luettavuus | `OK demo ...: luettavuus OK` |
| `node tools/sprites.mjs <peli>` | sprite-arkki yhteen kuvaan | polku `out/<peli>/spritet.png` |
| `node tools/face.mjs <asetukset.json> [--arkki]` | valokuvista pikselipäät ja ilmeet: kohteen irrotus taustasta (macOS Vision, `tools/cutout.swift`; muualla väreihin perustuva varatapa), tunnistus, kohdistus silmien mukaan, ihonsävyn sovitus, paletti | rivi per henkilö, `kasvot.js` ja arkki |

Vaatii vain Noden (18+) ja Chromen (`CHROME`-ympäristömuuttuja, jos ei oletuspolussa). Ei npm-riippuvuuksia.

### Agentille (mikä tahansa työkalu)

- Aja muutoksen jälkeen `tools/test.sh`. Lue vain sen tuloste; se on lyhyt tarkoituksella.
- Kuvia ei tarvitse avata, ellei `shots.mjs` ilmoita poikkeamaa. Silloin avaa vain mainitut `out/<peli>/<nimi>.png`.
  Jos muutos on tarkoituksellinen, hyväksy: `node tools/shots.mjs <peli> --hyvaksy`.
- `play.mjs`:n FAIL kertoo askeleen, syyn ja viimeiset repliikit; näkyvät kohteet ovat mukana virheviestissä.
- Testitila (`?testi`) ajaa odotukset, repliikit ja kävelyn 20x nopeammin (`?nopeus=N`).
- Testirajapinta selaimessa: `window.engine` (katso, tee, valitse, vihje, aloita). Se näyttää vain sen, minkä pelaaja näkee.

Toisessa repossa: `tools/test.sh <juuri>` ja `node tools/flags.mjs <peli> <juuri>`.

## Rajapinta lyhyesti

| Alue | Tiedosto | Funktiot |
| --- | --- | --- |
| Tila, huoneet, tallennus | `engine/core.js` | `defineRoom` (myös `variant`), `give(k, { once })`, `take`, `has`, `saveGame`, `autosave`, `readSave`, `writeCarry` / `readCarry`, `pushOverlay` / `popOverlay`, `defineStrip`, `startEngine` |
| Paletti | `engine/palette.js` | `PAL` (VGA-sävyportaat materiaaleittain), `pal`, `shade`, `nearestPal`, `definePalette` |
| SVGA-objektit | `engine/hd.js` | `hd(x, y, w, h, draw)`, `hdImage(key, w, h, draw)`, `drawHd`; kankaan tarkkuus `?hd=4` tai `data-scale` |
| Spritet | `engine/sprite.js` | `defineSprite` (merkkiruudukot), `drawSprite` (ruutu, peilaus, värinvaihto, ääriviiva, hd), `animFrame` |
| Piirto | `engine/gfx.js` | `r`, `px`, `vgrad`, `dither`, `paintBg`, `parallax`, `text3` / `text3c` (3x5-kylttifontti), `throughWord` (sanamaski) |
| Liikkuvat hahmot | `engine/actors.js` | hahmon `path`, `speed`, `loop`, `wait`; `actorStop`, `actorResume`, `walkActor`; spotin `follow` |
| Puhe ja skriptit | `engine/talk.js` | `say` (myös `{ ilme }` ja `"[ilme] teksti"`), `script`, `choose`, `dialog`, `definePoints`, `iq`, `defineHints` |
| Puhelut | `engine/call.js` | `call`, `ring`, `callOnce` |
| Tavoitteet | `engine/goals.js` | `defineGoals`, `goalsMissing`, `goalsDone`, `showGoals` |
| Ilmeet | `engine/faces.js` | `PIXFACES["id:ilme"]` (valokuvat), `drawnFace(id, N)` (piirretty pää viidellä ilmeellä), `setMood(id, ilme)`; puuttuva ilme = neutraali |
| Hahmot | `engine/character.js` | `defineCharacter(id, {name, color, body, tall, wide, item, whole})`, `makeActor(id, x, y)`, `GAME.player = playerOf(id)`: pää + väritetty vartalo + kävely + tunnusesine |
| Ottelu | `engine/match.js` | `match(cfg)`: käsikirjoitettu tulos, erätauot, slotit, lepattava kiekko, rangaistuslaukaukset |
| Striimi | `engine/stream.js` | `streamOn`, `streamOff`, `streamChat` |
| Kartta | `engine/map.js` | `defineMap` (`fast: true` = pikamatka vain käytyihin paikkoihin, `st.visited`), `openMap` |
| Syvyys | `engine/walk.js`, `engine/actors.js` | huoneen `scale: [y0, y1, pieni, iso]` skaalaa pelaajan, hahmot ja `follow`-klikkausalueet; kävelyalue saa olla perspektiivimonikulmio |
| Musiikki | `engine/music.js` | `defineTheme`, `music`; `GAME.roomMusic` taulukko tai funktio |
| Efektit | `engine/fx.js` | `transition`, `goFx`, `shake`, `flash`, `closeUp`, `room.light`, `extras` |
| Tapahtuma | `engine/event.js` | `eventCard`, kalenterikutsu (.ics, Google, Outlook) |
| Testaus | `engine/dev.js` | `?testi`: `window.engine` (katso, tee, valitse, vihje); `defineStart`, `definePreview` |

Demo (`demo/`) käyttää kaikkia yllä olevia: huonevariantti, liikkuva hahmo, puhelu, ottelu, striimi, kartta,
tavoitteet, tilamusiikki, spritet, paletti ja yksi SVGA-objekti (juliste). Tyyli: `docs/tyyli.md`.

## Kasvovalitsin

`node tools/picker.mjs <asetukset.json> [portti]` avaa paikallisen sovelluksen (http://127.0.0.1:3040/), jossa jokaiselle
henkilölle valitaan paras kuva jokaiseen ilmeeseen pikseliesikatselun perusteella. Tallenna kirjoittaa asetuksiin,
Generoi ajaa `tools/face.mjs`:n. Kuvat ja esikatselut pysyvät asetusten kansiossa.
