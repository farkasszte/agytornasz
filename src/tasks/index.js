import szamkereso from './szamkereso.js';
import szokereso from './szokereso.js';
import jelkod from './jelkod.js';
import labirintus from './labirintus.js';
import trail from './trail.js';
import sorozat from './sorozat.js';
import tukor from './tukor.js';
import { sudokuMikro, sudokuMini, sudokuNormal } from './sudoku.js';
import { ketkezMirror, ketkezDifferent } from './ketkez.js';

/* A szám–betű vonal két külön típus (a sorrend nem beállítás, hanem a
   feladat természete), és a tükörrajz is kettévált: négyzetek tükrözése
   vagy fél kép kiegészítése. Így mindegyikhez külön darabszám és külön
   újragenerálás tartozik. */
const trailNum = {
  ...trail,
  id: 'trail',
  name: 'Szám–betű vonal',
  hint: '1 → A → 2 → B …',
  build: (rng, level, opts = {}) => trail.build(rng, level, { order: 'num', ...opts }),
};

const trailLetter = {
  ...trail,
  id: 'trail-letter',
  name: 'Betű–szám vonal',
  hint: 'A → 1 → B → 2 …',
  build: (rng, level, opts = {}) => {
    const t = trail.build(rng, level, { order: 'letter', ...opts });
    return { ...t, title: 'Betű–szám vonal' };
  },
};

const tukorGrid = {
  ...tukor,
  id: 'tukor',
  name: 'Tükörrajz',
  hint: 'négyzetek tükrözése',
  build: (rng, level, opts = {}) => tukor.build(rng, level, { mirror: 'grid', ...opts }),
};

const tukorKep = {
  ...tukor,
  id: 'tukor-kep',
  name: 'Tükörkép',
  hint: 'fél kép kiegészítése',
  build: (rng, level, opts = {}) => {
    const t = tukor.build(rng, level, { mirror: 'shape', ...opts });
    return { ...t, title: t.title.replace('Tükörrajz', 'Tükörkép') };
  },
};

export const CATEGORIES = [
  { id: 'all', name: 'Mind' },
  { id: 'kereso', name: 'Keresők & Kód' },
  { id: 'logika', name: 'Szám & Logika' },
  { id: 'ter', name: 'Tér & Tükör' },
  { id: 'mozgas', name: 'Kétkezes' },
];

export const TASK_LIST = [
  { ...szamkereso, cat: 'kereso', weight: 1 },
  { ...szokereso, cat: 'kereso', weight: 1 },
  { ...jelkod, cat: 'kereso', weight: 1 },
  { ...labirintus, cat: 'ter', weight: 2 },
  { ...trailNum, cat: 'ter', weight: 1 },
  { ...trailLetter, cat: 'ter', weight: 1 },
  { ...sorozat, cat: 'logika', weight: 1 },
  { ...tukorGrid, cat: 'ter', weight: 1 },
  { ...tukorKep, cat: 'ter', weight: 1 },
  { ...ketkezMirror, cat: 'mozgas', weight: 1 },
  { ...ketkezDifferent, cat: 'mozgas', weight: 1 },
  { ...sudokuMikro, cat: 'logika', weight: 1 },
  { ...sudokuMini, cat: 'logika', weight: 1 },
  { ...sudokuNormal, cat: 'logika', weight: 2 },
];

export const TASKS = Object.fromEntries(TASK_LIST.map((t) => [t.id, t]));

export const ICONS = {
  szamkereso:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" stroke="currentColor" stroke-width="1.2"/>',
  szokereso:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 10l12-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 7h.01M11 6h.01M15 5h.01M9 13h.01M13 12h.01M17 11h.01M8 17h.01M12 16h.01M16 15h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  jelkod:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  labirintus:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4v6h6v5H8v5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  trail:
    '<circle cx="6" cy="6" r="2.2" fill="currentColor"/><circle cx="18" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 6.5l8 1M17 10l-6 5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  'trail-letter':
    '<circle cx="6" cy="6" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="18" cy="8" r="2.4" fill="currentColor"/><circle cx="9" cy="17" r="2.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 6.5l8 1M17 10l-6 5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  sorozat:
    '<path d="M3 17l5-5 4 3 6-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="3" cy="17" r="1.6" fill="currentColor"/><circle cx="8" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/><circle cx="18" cy="7" r="1.6" fill="currentColor"/>',
  tukor:
    '<path d="M11 3v18" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M8 8h8v8H8z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 12H3M21 12h-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  'tukor-kep':
    '<path d="M12 2v20" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M10 20v-7l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 9.5L7 4 4 9.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  ketkez:
    '<path d="M9 4c-2 3-2 6 0 9s2 6 0 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M15 4c2 3 2 6 0 9s-2 6 0 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="9" cy="4" r="1.8" fill="currentColor"/><circle cx="15" cy="4" r="1.8" fill="currentColor"/>',
  'ketkez-par':
    '<path d="M4 5c2 2 3 5 1.5 8S4 19 4 19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M13 6l7 7-7 7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="4" cy="5" r="1.8" fill="currentColor"/><circle cx="13" cy="6" r="1.8" fill="currentColor"/>',
  'sudoku-4':
    '<path d="M5 5h14v14H5z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="1.6"/><rect x="6.5" y="6.5" width="4" height="4" fill="currentColor"/>',
  sudoku:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="1.6"/><rect x="5.5" y="5.5" width="4" height="4" fill="currentColor"/><rect x="13.5" y="13.5" width="4" height="4" fill="currentColor"/>',
  'sudoku-9':
    '<path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="currentColor" stroke-width="1.2"/><rect x="4" y="4" width="4" height="4" fill="currentColor"/><rect x="10" y="16" width="4" height="4" fill="currentColor"/>',
};
