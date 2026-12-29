# Agytornász — feladatlap-műhely

Nyomtatható és képernyőn kitölthető, generált agytornász-feladatlapok böngészőben.
**Negyvenkilenc** feladattípus 6 kategóriában, A4-es nyomtatás (és vektoros PDF),
megoldókulcs, szabadon összeállítható és átrendezhető sorrend (legfeljebb 20 feladat
laponként, típusonként 0–10 db).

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

## Feladattípusok (50 db)

| id | név | rövid leírás | súly |
|---|---|---|---|
| `ora` | Analóg óra | óra leolvasása és mutatórajzolás | 1 |
| `anatomia` | Anatómia | 14 témakör: csontváz, izomzat, agy, emésztőrendszer, szív, légzőrendszer, vese, fog, állati sejt, kéz csontjai, idegsejt, szem, fül, bőr | 1 |
| `arnyek` | Árnyékpárosítás | melyik az árnyéka? | 1 |
| `tukor-atlo` | Átlós tükörrajz | átlóra tükrözés | 1 |
| `trail-letter` | Betű–szám vonal | A → 1 → B → 2 … | 1 |
| `buvos` | Bűvös négyzet | sor, oszlop, átló egyforma | 1 |
| `forgatas` | Forgatás-rács | merre fordul tovább? | 1 |
| `jelkod` | Jelkód | titkos üzenet | 1 |
| `kakukk` | Kakukktojás | melyik más? | 1 |
| `kepes` | Képes keresztrejtvény | ikonokból szavak a rácsba | 1 |
| `iranykez` | Kétkezes irány–jel | bal kézzel irány, jobb kézzel szám | 1 |
| `ketkez-par` | Kétkezes vonal (eltérő) | két kéz, két különböző vonal | 1 |
| `ketkez` | Kétkezes vonal (tükör) | két kéz, egymás tükörképe | 1 |
| `nyomozas` | Kié micsoda? | logikai párosítás nyomok alapján | 1 |
| `terkep` | Kincstérkép | hol rejtőzik a kincs? | 1 |
| `kocka` | Kockaháló | melyik kocka hajtható ki belőle? | 1 |
| `kodolt` | Kódolt üzenet | számokból betűk | 1 |
| `kulonbseg` | Különbségkereső | keresd az eltéréseket | 1 |
| `labirintus` | Labirintus | út a kijáratig | 2 |
| `merleg` | Mérleg | mennyit nyom? | 1 |
| `sudoku-4` | Mikro sudoku | 4×4, négy mezős dobozok | 1 |
| `sudoku` | Minisudoku | 6×6, hat mezős dobozok | 1 |
| `nonogram` | Nonogram | színezd ki a képet | 1 |
| `hajtogatas` | Papírhajtogatás | kinyitott lyukak helye | 1 |
| `sudoku-9` | Sudoku | 9×9, kilenc mezős dobozok | 2 |
| `trail` | Szám–betű vonal | 1 → A → 2 → B … | 1 |
| `szamkereso` | Számkereső | számsorok a rácsban | 1 |
| `kereszt` | Számkereszt | összegek találkoznak | 1 |
| `szamolj` | Számláld meg | mennyi van belőle? | 1 |
| `sorozat` | Számsorozatok | mi jön a következő helyre? | 1 |
| `szinkez` | Szín és forma | bal kézzel szín, jobb kézzel forma | 1 |
| `szinminta` | Színminta-kereső | hol bújik a 2×2-es minta? | 1 |
| `szokereso` | Szókereső | rejtett szavak | 1 |
| `shikaku` | Téglalap-felosztás | rács vágása területekre | 1 |
| `tukor-kep` | Tükörkép | fél kép kiegészítése (saját kép feltöltéssel is) | 1 |
| `tukor` | Tükörrajz | négyzetek tükrözése | 1 |
| `utvonal` | Útvonal-építés | melyik darab hiányzik? | 1 |
| `afrika` | Vaktérkép (Afrika) | országok és fővárosok | 1 |
| `azsia` | Vaktérkép (Ázsia) | országok és fővárosok | 1 |
| `budapest` | Vaktérkép (Budapest) | 23 kerület és Duna-hidak | 1 |
| `del-amerika` | Vaktérkép (Dél-Amerika) | országok és fővárosok | 1 |
| `eszak-amerika` | Vaktérkép (Észak-Amerika) | országok és fővárosok | 1 |
| `europa` | Vaktérkép (Európa) | országok és fővárosok | 1 |
| `europa-termeszet` | Vaktérkép (Európa táj és vízrajz) | folyók, tengerek, hegységek, szigetek | 1 |
| `kozigazgatas` | Vaktérkép (közigazgatás) | megyék és járások | 1 |
| `megyei` | Vaktérkép (megyei) | megyén belüli települések | 1 |
| `oceania` | Vaktérkép (Óceánia) | országok és fővárosok | 1 |
| `vakterkep` | Vaktérkép (országos) | Magyarország 3 játékmódban | 1 |
| `termeszet` | Vaktérkép (táj és vízrajz) | folyók, tavak, hegységek és tájak | 1 |
| `usa` | Vaktérkép (USA) | 50 tagállam és székhelyeik | 1 |

## Színes mód

A „Színes feladatok” kapcsoló (alapból be) nem a feladat nehézségét változtatja,
hanem a jelölést: a szám- és szókeresőben minden cél saját színt kap (a keresőlista
és a megoldókulcs azonos színkóddal), a sudoku dobozai halvány tónust, a
szám–betű vonal két színt, a labirintus zöld/piros be- és kijáratot, a tükörrajz
kék tengelyt. Kikapcsolva minden fekete-fehér — a feladat ugyanaz marad.

A színek a `src/palette.js`-ben vannak; a generátorok `build(rng, level, opts)`
harmadik paraméterében kapják meg (`opts.color`).

## Érintőképernyő

- **Kitöltés mód**: a lapok fölé vászon kerül (`src/ink.js`), ujjal vagy tollal
  lehet rájuk dolgozni; visszavonás és törlés oldalanként.
- **Nagyítás**: 100–240% között, a lap 1:1 méretben is megnézhető; a nagyított
  lap az előnézetben görgethető. Mobilon ez a gyakorlati mód.
- A vászon csak az előnézetben létezik: a nyomtatott lapra nem kerül rá, és a
  `#printRoot` másolatban nem is jelenik meg.
- Kitöltés módban a feladat ellenőrzi magát (sorozat, sudoku, keresők, tükörrajz,
  labirintus: zöld/piros jelzés); a szabadkézi rajzot természetesen nem tudja megítélni.

## Szerkezet

```
index.html            bemutató oldal (magyar)
muhely/index.html     feladatlap-szerkesztő műhely
public/sw.js          offline PWA Service Worker (lazy chunkokkal együtt)
src/style.css         design + A4 oldal-stílus + print media
src/fonts.css         helyben tárolt woff2 (Zilla Slab, IBM Plex Sans)
src/main.js           űrlap ⇄ állapot, előnézet, méretezés, export/import, nyomtatás
src/sheet.js          lapösszeállítás, tördelés, oldal-HTML
src/interact.js       Kitöltés mód interaktív ellenőrzés és billentyűzet-kezelés
src/geo.js            könnyű földrajzi és anatómiai segédadatok
src/rng.js            mulberry32 + seed → determinisztikus lap
src/svg.js            SVG-segédek (vektoros nyomtatás)
src/palette.js        színes mód palettája
src/ink.js            érintőképernyős rajzréteg a lapok fölött
src/data/*            térkép- és anatómia-adatok (lazy chunkok)
src/tasks/*.js        feladatgenerátorok és közös UI-segédek
scripts/test-*.mjs    generátor-, konzisztencia- és Chromium CDP UI-füsttesztek
LICENSE               MIT (forráskód)
LICENSES.md           licencek: MIT + SIL OFL + nyílt adatforrások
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
bun run test                   # 5760 generálás + belső SVG-konzisztencia ellenőrzések
bun run test:ui                # Chromium CDP böngészős UI-füstteszt (30 interaktív folyamattal)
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
- A feladatok nem adaptívak: nincs nehézségállítás játék közben.
- A mentett összeállítások és a munkaállapot helyben a böngészőben (`localStorage`)
  tárolódnak, exportálhatók JSON fájlba, illetve a megosztható linkekbe kódolódnak.
- A nyomtatási margó nulla; ha a nyomtató nem tud margó nélkül, 100%-os
  méretezést kell választani, különben a szélső feladat levágódhat.
