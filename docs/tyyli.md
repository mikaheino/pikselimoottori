# Tyyliohje: VGA-pohja ja SVGA-objektit

Tavoiteilme: 1990-luvun alun VGA-seikkailupeli. Esimerkkinä illan kaupunkiaukio: ditheröity taivas,
kyltit ja tarkemmat kasvot. Maailma piirretään 320 x 136 -pikseleinä ja suurennetaan pikselöityinä; tärkeät
yksityiskohdat voivat olla tarkempia (SVGA-objektit).

## Kerrokset

| Kerros | Tarkkuus | Mitä | Miten |
| --- | --- | --- | --- |
| Maailma | 320 x 136, suurennus pikselöity | taustat, rakennukset, maa, hahmojen vartalot, esineet | `paintBg`, `r`, `vgrad`, `dither`, `drawSprite` |
| Tarkka | kankaan tarkkuus (PXS 2 tai 4) | kasvot, valitut SVGA-objektit (juliste, ajoneuvo, efekti) | `head`, `npc`, `hd()`, `hdImage()`, `defineSprite({ hd: true })` |
| Teksti | selaimen fontti | kuplat, kertoja, huoneen nimi | HTML (`say`), `fillText` |

SVGA-objekti on perusteltu, kun asian pitää erottua tai tunnistua (tärkeä esine, kyltti, ajoneuvo, valoefekti).
Ei koko taustoja: silloin VGA-ilme katoaa.

## Värit

- Paletti `engine/palette.js`: materiaalit sävyportaina tummasta vaaleaan (`pal("iho", 3)`).
- Valo tulee ylävasemmalta: vasen ja yläreuna vaaleampi sävy, oikea ja alareuna tummempi.
- Ääriviiva on materiaalin tummin sävy tai sitäkin tummempi, ei puhdas musta (`defineSprite({ outline: true })`).
- Liukuvärit ditheröidään paletin väreillä (`vgrad`, `dither`). Pehmeä liukuväri vain SVGA-objektissa.
- Varjot ja hehkut ovat oletuksena pehmeitä kuten osassa 1. `GAME.pixelStrict = true` tekee niistä ditheröityjä.

## Hahmot

- Vartalo pikselinä (sprite tai `person`/`npc`), pää tarkkana (bobblehead).
- Tunnistettavuus pienessä koossa: yksi tunnusväri ja yksi tunnusesine per hahmo.
- Kävely 2–4 ruutua (`animFrame`), peilaus suunnan mukaan.

## Luettavuus

- Jokaisen klikattavan kohteen pitää erottua ympäristöstään (`tools/art.mjs`, kontrasti vähintään 10).
- Pienet esineet: kirkas väri ja yhden pikselin ääriviiva; klikkausalue vähintään 8 x 8.

## Tarkistus

`tools/test.sh` ajaa `art.mjs`:n: pikselikoko (maailmakerroksen lohkot yhtenäisiä, tarkat alueet pois), paletti
(jos `GAME.palette = true`) ja luettavuus. Uudet ruudut lisätään `<peli>/kuvat.json`:iin ja hyväksytään kerran
katsomalla (`node tools/shots.mjs <peli> --hyvaksy`).
