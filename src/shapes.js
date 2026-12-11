/* Fél ábrák a tükörrajzhoz.
   Minden alak egy fél sziluett a függőleges tükörtengely bal oldalán:
   (u, v) párok, ahol u = 0 a tengely, és u > 0 balra nő, v = 0 a felső él,
   lefelé nő. A rács fél lapja 12 × 16 mező.
   KÖTELEZŐ: minden koordináta EGÉSZ szám, hogy a csúcsok a négyzetháló
   kereszteződésére essenek — enélkül a feladat nem rajzolható át szépen.
   A vonal a tengelyen indul és ott is ér véget, így tükrözve zárt ábra lesz.
   A jellegzetes vonás (ajtó, törzs, fül, szem) a tengely közelében legyen,
   mert az kerül az ábra közepére. */

export const HALF_W = 12;
export const HALF_H = 16;

const s = (id, name, pts, marks = []) => ({ id, name, pts, marks });

export const SHAPES = [
  /* ── épületek ─────────────────────────────────────────── */
  // háztető, középen ajtóval
  s('haz', 'ház', [[0, 3], [7, 9], [7, 15], [3, 15], [3, 12], [0, 12]]),
  // templom: középső torony, oldalt hajó
  s('templom', 'templom', [[0, 1], [1, 2], [1, 5], [4, 5], [5, 7], [5, 15], [2, 15], [2, 12], [0, 12]]),
  // csűr: nagy kapu a tengelyen
  s('csur', 'csűr', [[0, 3], [5, 6], [6, 7], [6, 15], [3, 15], [3, 12], [0, 12]]),
  s('torony', 'torony', [[0, 1], [2, 3], [2, 6], [3, 6], [3, 15], [0, 15]]),

  /* ── növények, gomba ──────────────────────────────────── */
  s('fa', 'fa', [[0, 2], [3, 3], [5, 6], [4, 9], [2, 10], [2, 15], [0, 15]]),
  s('fenyo', 'fenyő', [[0, 1], [3, 6], [1, 6], [4, 10], [2, 10], [2, 15], [0, 15]]),
  s('tulipan', 'tulipán', [[0, 2], [3, 3], [3, 6], [2, 9], [1, 9], [1, 15], [0, 15]]),
  s('gomba', 'gomba', [[0, 4], [5, 4], [6, 6], [5, 8], [2, 8], [2, 15], [0, 15]]),

  /* ── állatfejek ───────────────────────────────────────── */
  // macska: hegyes fülek, keskeny áll, szem + orr
  s('macska', 'macska', [[0, 3], [2, 1], [3, 0], [5, 3], [6, 6], [5, 10], [3, 13], [0, 14]], [
    [[2, 7], [3, 7], [3, 8], [2, 8], [2, 7]],
    [[0, 10], [1, 9], [1, 11], [0, 10]],
  ]),
  // kutya: lelógó fül, széles pofa
  s('kutya', 'kutya', [[0, 3], [2, 2], [5, 3], [7, 5], [7, 8], [6, 11], [4, 13], [0, 14]], [
    [[3, 7], [4, 7], [4, 8], [3, 8], [3, 7]],
    [[0, 11], [2, 11], [2, 12], [0, 12]],
  ]),
  // medve: kerek fül, széles fej
  s('medve', 'medve', [[0, 2], [2, 1], [4, 3], [5, 6], [5, 10], [3, 13], [0, 14]], [
    [[2, 7], [3, 7], [3, 8], [2, 8], [2, 7]],
    [[0, 10], [2, 10], [2, 12], [0, 12]],
  ]),
  // róka: nagy fül, hegyes orr a tengelyen
  s('roka', 'róka', [[0, 4], [1, 2], [3, 0], [4, 3], [5, 6], [4, 10], [1, 14], [0, 14]], [
    [[2, 7], [3, 7], [3, 8], [2, 8], [2, 7]],
  ]),
  // egér: nagy kerek fül, hegyes orr
  s('eger', 'egér', [[0, 5], [2, 3], [3, 1], [5, 3], [5, 6], [2, 10], [0, 13]], [
    [[2, 7], [3, 7], [3, 8], [2, 8], [2, 7]],
    [[1, 10], [3, 9]],
  ]),
  // elefánt: fül oldalt, törzs a tengelyen
  s('elefant', 'elefánt', [[0, 2], [2, 2], [6, 5], [7, 9], [5, 12], [4, 13], [3, 15], [2, 15], [2, 11], [0, 9]], [
    [[2, 7], [3, 7], [3, 8], [2, 8], [2, 7]],
    [[2, 13], [1, 14]],
  ]),
  // bagoly: fültollak, nagy szem, széles test, láb a tengelyen
  s('bagoly', 'bagoly', [[0, 2], [2, 1], [3, 3], [5, 5], [5, 10], [4, 12], [2, 13], [2, 15], [1, 15], [1, 13], [0, 12]], [
    [[1, 6], [2, 5], [3, 6], [3, 8], [2, 9], [1, 8], [1, 6]],
    [[2, 6], [3, 7]],
    [[0, 9], [1, 9], [1, 10], [0, 10]],
  ]),
  // nyúl: hosszú fül, kicsi pofa
  s('nyul', 'nyúl', [[0, 1], [1, 1], [2, 5], [4, 7], [4, 10], [2, 13], [0, 15]], [
    [[2, 8], [3, 8], [3, 9], [2, 9], [2, 8]],
    [[0, 12], [1, 13], [0, 14]],
  ]),

  /* ── közlekedés ───────────────────────────────────────── */
  s('vitorlas', 'vitorlás', [[0, 2], [5, 11], [0, 11], [0, 12], [6, 12], [4, 15], [0, 15]]),
  s('raketa', 'rakéta', [[0, 1], [3, 6], [3, 12], [5, 15], [2, 15], [2, 12], [0, 12]]),
  s('busz', 'busz', [[0, 4], [6, 4], [6, 14], [4, 14], [4, 11], [0, 11], [0, 8], [3, 8], [3, 6], [0, 6]]),
  s('auto', 'autó', [[0, 8], [4, 8], [5, 5], [7, 8], [7, 13], [0, 13]]),

  /* ── tárgyak ──────────────────────────────────────────── */
  s('csesze', 'csésze', [[0, 6], [5, 6], [7, 7], [7, 10], [5, 11], [5, 12], [3, 14], [0, 14]]),
  s('vaza', 'váza', [[0, 3], [2, 3], [3, 7], [3, 11], [2, 14], [0, 14]]),
  s('kancso', 'kancsó', [[0, 2], [2, 2], [3, 4], [4, 9], [2, 13], [0, 13]]),
  s('harang', 'harang', [[0, 2], [3, 4], [4, 10], [3, 12], [0, 12]]),
  s('lufi', 'lufi', [[0, 1], [3, 4], [3, 9], [0, 11], [1, 15], [0, 15]]),
  s('torta', 'torta', [[0, 3], [1, 3], [1, 6], [4, 6], [5, 7], [5, 10], [5, 15], [0, 15]]),
  s('fagyilalt', 'fagylalt', [[0, 2], [4, 3], [5, 6], [0, 15]]),
  s('ajandek', 'ajándék', [[0, 2], [1, 3], [0, 4], [0, 5], [5, 5], [5, 15], [0, 15]]),
  s('korona', 'korona', [[0, 2], [2, 5], [4, 2], [5, 5], [7, 3], [7, 10], [0, 10]]),

  /* ── alakok ───────────────────────────────────────────── */
  s('ember', 'ember', [[0, 2], [2, 2], [2, 5], [5, 7], [3, 9], [3, 15], [0, 15]]),
  s('urhajos', 'űrhajós', [[0, 1], [2, 2], [2, 8], [4, 9], [3, 11], [3, 15], [0, 15]]),
  s('pillango', 'pillangó', [[0, 7], [1, 4], [5, 1], [7, 4], [5, 7], [7, 10], [5, 13], [1, 10], [0, 9]]),
  s('sziv', 'szív', [[0, 3], [2, 1], [5, 3], [5, 6], [3, 11], [0, 14]]),
  s('csillag', 'csillag', [[0, 1], [2, 5], [6, 6], [3, 9], [3, 14], [0, 12]]),
];

/* Tükrözött fél ábra. */
export function mirrorHalf(pts) {
  return pts.map(([u, v]) => [-u, v]);
}

/* A teljes körvonal (bal fél + tükrözött jobb fél). */
export function fullOutline(pts) {
  return pts.concat(mirrorHalf(pts).slice(1, -1));
}
