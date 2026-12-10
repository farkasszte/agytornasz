# Szerzői jogi és védjegy-helyzet

Nem jogi tanácsadás, hanem mérnöki szintű kockázatfelmérés. Nyilvános vagy
üzleti használat előtt érdemes jogásszal egyeztetni — de a lentiek alapján a
jelenlegi állapot nem horog, ha a néhány teendőt betartjuk.

## 1. Amit a szerzői jog nem véd, és amit mi használunk

- Ötlet, elv, eljárás, játékszabály nem védett (Szjt. 1. § (2)). A feladattípusok
  — szókereső, labirintus, számsorozat, sudoku, Stroop-feladat, tükörrajz —
  műfajok és szabályok, nem szerzői jogi művek.
- A „sudoku” Magyarországon köznév (Japánban a Nikoli védjegye; minket nem érint).
- A „Stroop” tudományos jelenség neve, nem védjegy.
- A magyar szólisták (alma, kutya, iskola…) köznyelvi szókészlet, nem védhető.

## 2. Amit mi állítunk elő

- Minden feladat futásidőben, saját algoritmussal generálódik (seeded PRNG,
  visszalépéses keresés, DFS-labirintus, egyediség-ellenőrzés). Nincs harmadik
  féltől származó rejtvényadatbázis, szólista, bemásolt feladat vagy minta.
- Minden grafika saját SVG (nincs stock ikon, clip-art, beszkennelt kép).
- Következmény: a generált lap a mi művünk. A felhasználó a saját példányát
  szabadon nyomtathatja és használhatja (tanórán, otthon); a továbbértékesítés
  nem engedett, ezt érdemes külön felhasználási feltételben rögzíteni.

## 3. Védjegyek — ez a valódi kockázati pont

- **Brain Gym®** a Brain Gym International (Edu-Kinesthetics) bejegyzett védjegye.
- Amit teszünk: névleges hivatkozás egy programra, elemző-kritikai szövegben,
  ® jellel, és a láblécben egyértelmű függetlenségi nyilatkozat. Ez a gyakorlat
  általában elfogadott: nem használjuk márkanévként, nem sugallunk kapcsolatot,
  nem használjuk a logót, nem másoljuk a tananyagot.
- A kockázat akkor nő meg, ha a „Brain Gym” szó az oldal nevében, domainjében
  vagy terméknevében szerepel, vagy ha a szöveg akkreditált/hivatalos
  programnak tünteti fel az oldalt.
- Jelen állapot: az oldal neve „agytorna”, a Brain Gym csak a kutatási
  szakaszban, kritikai kontextusban bukkan fel. Kockázat: alacsony.
- Ha domain vagy üzleti használat lesz: érdemes az SZTNH és az EUIPO
  adatbázisában ellenőrizni a „brain gym”, „agytorna”, „agytorna feladatlap”
  kifejezéseket.

## 4. Hivatkozott kutatások

- Tények és adatok nem védettek. A cikkekből nem másoltunk be szöveget:
  átfogalmaztunk és hivatkozunk.
- Rövid idézet forrásmegjelöléssel amúgy is megengedett (Szjt. 34. §), de erre
  itt nincs is szükség.
- A Források szakaszban a szerző, év, cím, folyóirat szerepel — ez tényközlés.

## 5. Betűtípusok — ez volt a legkonkrétabb hiány

- Zilla Slab: © 2017 Mozilla Foundation, SIL Open Font License 1.1
- IBM Plex Sans: © 2017 IBM Corp., Reserved Font Name „Plex”, SIL OFL 1.1
- Az OFL megköveteli a szerzői jogi nyilatkozat és a licencszöveg továbbadását.
  Ez most már megvan: `src/fonts/OFL-ZillaSlab.txt`, `src/fonts/OFL-IBMPlexSans.txt`,
  és a `LICENSES.md` felsorolja.
- A woff2 fájlokat a Google Fonts API-ból töltöttük le; az OFL ezt engedi, a
  fájlokat nem módosítottuk és nem árusítjuk.
- Ha később módosított változatot terjesztenénk „Plex” néven, a Reserved Font
  Name miatt át kellene nevezni.

## 6. Adatvédelem

Nincs szerver, nincs süti, nincs analitika, nincs űrlapküldés. A „link másolása”
csak a beállításokat kódolja az URL-be, személyes adatot nem. GDPR szempontból
gyakorlatilag nincs adatkezelés.

## 7. Összegzés

A jelenlegi állapot szerzői jogi szempontból tiszta: saját generátorok, saját
grafika, hivatkozott (nem bemásolt) kutatás, licencelt betűtípusok. A maradék
kockázat védjegytermészetű, és a névhasználatban összpontosul.

Teendők, ha az oldal nyilvános lesz:

1. ✅ OFL licencek a fontok mellett — kész
2. ✅ Függetlenségi nyilatkozat a láblécben — kész
3. ⬜ Impresszum + saját felhasználási feltételek (a lapok szabad felhasználása,
   a generátor kereskedelmi újrahasznosítása nem engedett)
4. ⬜ Védjegy-ellenőrzés (SZTNH/EUIPO), ha domain vagy üzleti használat lesz
5. ⬜ „Brain Gym” soha ne kerüljön márkanévbe, domainbe, terméknévbe
6. ⬜ Ha később felhasználói tartalom (komment, feltöltés) jön: moderáció és
   adatkezelési tájékoztató
