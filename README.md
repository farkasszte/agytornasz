# agytornász — feladatlap-műhely

Nyomtatható, generált agytornász-feladatlapok böngészőben. Huszonnégy
feladattípus, A4-es nyomtatás (és PDF a nyomtatási párbeszédből), megoldókulcs,
kérhető. Típusonként 0–10 darab keverhető egy lapra.

Az oldal szándékosan nem állítja, hogy fejleszti a figyelmet vagy az iskolai
teljesítményt: ez nem program, hanem feladatlap, és a „brain training”
irodalmában ilyen átvitelt nem sikerült igazolni. A lap jó szünet, jó játék és
jó gyakorlás — ennyi.
A részletes indoklás és a források az oldal „Mit mond a kutatás” szakaszában
vannak, a lényeg itt is:

| Állítás | Amit a vizsgálatok mutatnak | Forrás |
|---|---|---|
| A feladatlap fejleszti a figyelmet | Ez nem program, hanem papír és ceruza; a gyakorolt feladatot fejleszti, azon túl nincs átvitel | Owen és mtsai 2010; Simons és mtsai 2016 |
| A számítógépes agytorna fejleszti az elmét | 11 430 fő, 6 hét: minden gyakorolt feladatban javulás, a nem gyakoroltakban semmi átvitel | Owen és mtsai 2010 (Nature) |
| A „brain training” ipar bizonyítékai erősek | 132 hivatkozott cikk: kevés bizonyíték távoli átvitelre, egyik sem felelt meg minden minőségi elvárásnak | Simons és mtsai 2016 |
| A munkamemória-tréning átjár a tanulásba | Rövid távú, feladatspecifikus javulás; intelligencia- és tanulási átvitel nincs | Melby-Lervåg, Redick & Hulme 2016; Cortese és mtsai 2015 |
| A mozgás viszont számít | 92 RCT, 25 334 gyerek: az órai odafigyelésre nagy (bizonytalan) hatás, a fluid intelligenciára kicsi; az általános figyelemre nincs egyértelmű haszon | Vasilopoulos és mtsai 2023 |

## Futtatás

```bash
bun install
bun run dev        # http://localhost:3210
bun run build      # dist/
bun run preview    # a build ellenőrzése, 3211
```

Nincs backend, nincs fiók: minden a böngészőben készül. A látogatottságot
anonim, süti nélküli Vercel Analytics méri, személyes adat nélkül.

## Feladattípusok

| id | név | mit generál | súly |
|---|---|---|---|
| `szamkereso` | Számkereső | rejtett számsorok rácsban (egyedi előfordulás ellenőrzéssel) | 1 |
| `szokereso` | Szókereső | magyar szavak 8 irányban, témánként | 1 |
| `jelkod` | Jelkód | szimbólumkulcs + kódolt üzenet (48 jelvariáns) | 1 |
| `labirintus` | Labirintus | DFS-labirintus, megoldásútvonallal | 2 |
| `trail` | Szám–betű vonal | 1 → A → 2 → B pontok, jitterelt elrendezés | 1 |
| `trail-letter` | Betű–szám vonal | ugyanaz a lap, de a megoldás A → 1 → B → 2 sorrendben | 1 |
| `sorozat` | Számsorozatok | 8 szabálytípus (+, −, ×, váltakozó, lépcső, négyzet, Fibonacci) | 1 |
| `tukor` | Tükörrajz | négyzetrács fele, tengelyre tükrözve | 1 |
| `tukor-kep` | Tükörkép | fél kép (Lucide ikon) kiegészítése tükörképként | 1 |
| `ketkez` | Kétkezes vonal | két tükrözött vonal, egyszerre végighúzva (spirál, cikk-cakk, hullám, hurkok, ívek, sokszögek, nyolcas) | 1 |
| `ketkez-par` | Kétkezes vonal | ugyanaz, de a két oldalon két különböző (hasonló hosszú) vonal | 1 |
| `sudoku-4` | Mikro sudoku | 4×4, egyedi megoldás ellenőrzéssel | 1 |
| `sudoku` | Minisudoku | 6×6, egyedi megoldás ellenőrzéssel | 1 |
| `sudoku-9` | Sudoku | 9×9, egyedi megoldás ellenőrzéssel | 2 |
| `szamolj` | Számláld meg | zsúfolt mező többféle ikonnal, a darabszámokat kell beírni | 1 |
| `kakukk` | Kakukktojás | soronként egy jelvény kilóg (forgatás, pontszám, rovátka) | 1 |
| `arnyek` | Árnyékpárosítás | körvonalas ábrák és tömör árnyékok összekötése | 1 |
| `forgatas` | Forgatás-rács | az ábra celláról cellára fordul, a hiányzókat kell rajzolni | 1 |
| `utvonal` | Útvonal-építés | hiányzó útdarabok a darabbankból (betűjel beírása) | 1 |
| `kodolt` | Kódolt üzenet | betűk számokkal, eltolásos kulccsal | 1 |
| `nonogram` | Nonogram | 5×5–7×7 kép-logika, egyedi megoldással | 1 |
| `merleg` | Mérleg | láncolt helyettesítés képekkel, egy ismeretlen | 1 |
| `kereszt` | Számkereszt | keresztező számsorok összegekkel, egyedi megoldással | 1 |
| `tukor-atlo` | Átlós tükörrajz | tükrözés a főátlóra (a cella (r,c) párja a (c,r)) | 1 |

## Színes mód

A „Színes feladatok” kapcsoló (alapból be) nem a feladat nehézségét változtatja,
hanem a jelölést: a szám- és szókeresőben minden cél saját színt kap (a keresőlista
és a megoldókulcs azonos színkóddal), a sudoku dobozai halvány tónust, a
szám–betű vonal két színt, a labirintus zöld/piros be- és kijáratot, a tükörrajz
kék tengelyt. Kikapcsolva minden fekete-fehér — a feladat ugyanaz marad.

A színek a `src/palette.js`-ben vannak; a generátorok `build(rng, level, opts)`
harmadik paraméterében kapják meg (`opts.color`).

## Érintőképernyő

- **Rajz mód**: a lapok fölé vászon kerül (`src/ink.js`), ujjal vagy tollal
  lehet rájuk dolgozni; visszavonás és törlés oldalanként.
- **Nagyítás**: 100–240% között, a lap 1:1 méretben is megnézhető; a nagyított
  lap az előnézetben görgethető. Mobilon ez a gyakorlati mód.
- A vászon csak az előnézetben létezik: a nyomtatott lapra nem kerül rá, és a
  `#printRoot` másolatban nem is jelenik meg.
- Rajz módban a feladat ellenőrzi magát (sorozat, sudoku, keresők, tükörrajz,
  labirintus: zöld/piros jelzés); a szabadkézi rajzot természetesen nem tudja megítélni.

## Szerkezet

```
index.html            tartalom (magyar, egy oldal)
src/style.css         design + A4 oldal-stílus + print media
src/fonts.css         helyben tárolt woff2 (Zilla Slab, IBM Plex Sans)
src/main.js           űrlap ⇄ állapot, előnézet, méretezés, nyomtatás
src/sheet.js          lapösszeállítás, tördelés, oldal-HTML
src/rng.js            mulberry32 + seed → determinisztikus lap
src/svg.js            SVG-segédek (mindent SVG-be rajzolunk: vektoros nyomtatás)
src/palette.js        színes mód palettája
src/ink.js            érintőképernyős rajzréteg a lapok fölött
src/tasks/*.js        egy fájl = egy generátor
scripts/test-*.mjs    generátor- és rejtvény-tesztek
LICENSE               MIT (forráskód)
LICENSES.md           licencek: MIT + SIL OFL (betűtípusok)
```

### Egy generátor szerződése

```js
export default {
  id: 'pelda', name: 'Példa', hint: 'egy soros leírás',
  build(rng, level) {
    // rng: determinisztikus (ugyanaz a seed → ugyanaz a feladat)
    // level: 1 | 2 | 3
    return {
      title: 'Példa', instruction: 'Mit kell csinálni?',
      weight: 1,                    // 1 = fél oldal, 2 = egész oldal
      tag: 'színes nyomtatás',      // opcionális jelvény a cím mellett
      body(answers) { return '<svg …>…</svg>' },  // answers=true → megoldás
    };
  },
};
```

Új típus felvétele: tedd be a fájlt, importáld a `src/tasks/index.js`-ben,
és vedd fel az `ICONS` közé (a választóhoz kell egy 24×24-es ikon).

### Tördelés

- `weight: 2` (labirintus) mindig külön oldalt kap.
- A fél oldalas feladatok kettesével kerülnek egy lapra.
- Ha marad egy magányos fél oldalas feladat, az a lap közepére kerül
  (`.task--solo`), hogy ne csússzon a fejléc alá.
- A megoldókulcs a tartalom mögé kerül, ugyanazzal a tördeléssel, oldalpáronként.

## Nyomtatás / PDF

- `@page { size: A4; margin: 0 }`, a lap `.page` 210×297 mm, belső margó 12–13 mm.
- A nyomtatásra szánt DOM külön konténerben (`#printRoot`) él, hogy a weboldal
  semmilyen eleme ne szivárogjon a papírra.
- A fájl minden méretet mm/pt-ben ad meg, tehát a nyomtatás nem függ a képernyőtől.
- PDF: a nyomtatási párbeszédben „Mentés PDF-be”, A4, margó nélkül. A kimenet
  vektoros (Chrome-mal ellenőrizve: 6 oldal → 6 PDF-oldal, 595×842 pt).

## Tesztek

```bash
bun scripts/test-tasks.mjs     # 1080 generálás: nincs kivétel, nincs NaN/undefined
bun scripts/test-puzzles.mjs   # a kirajzolt SVG visszaolvasása:
                               #   szókereső: minden szó benne van a rácsban
                               #   számkereső: minden célsorozat megtalálható
                               #   sudoku: érvényes, egyedi megoldás
                               #   tükör: a megoldás tényleg tükröz
                               #   vonal: 1, A, 2, B sorrend
                               #   labirintus: van összefüggő útvonal
```

## Licenc és jogi oldal

- A forráskód **MIT** (`LICENSE`), a betűtípusok **SIL OFL 1.1** (`src/fonts/OFL-*.txt`),
  részletek a `LICENSES.md`-ben.
- Az élő oldalon **impresszum** és **adatkezelési tájékoztató** van (`#impresszum`,
  `#adatkezeles`), a láblécből linkelve. Az oldal nem gyűjt személyes adatot: nincs
  süti, fiók és űrlap; a látogatottságot anonim, süti nélküli Vercel Analytics méri.

## Ismert korlátok

- A szókereső 8 irányban dolgozik, a magyar kétjegyű betűk (CS, SZ, GY…)
  külön cellába kerülnek — ez a műfaj szokásos kompromisszuma.
- A feladatok nem adaptívak: nincs mérés, nincs nehézségállítás játék közben.
- Nincs mentés: a „változat” szám és a link őrzi meg az összeállítást.
- A nyomtatási margó nulla; ha a nyomtató nem tud margó nélkül, 100%-os
  méretezést kell választani, különben a szélső feladat levágódhat.
