import szamkereso from './szamkereso.js';
import szokereso from './szokereso.js';
import jelkod from './jelkod.js';
import labirintus from './labirintus.js';
import trail from './trail.js';
import sorozat from './sorozat.js';
import tukor from './tukor.js';
import { sudokuMikro, sudokuMini, sudokuNormal } from './sudoku.js';
import { ketkezMirror, ketkezDifferent } from './ketkez.js';
import szamolj from './szamolj.js';
import kakukk from './kakukk.js';
import arnyek from './arnyek.js';
import forgatas from './forgatas.js';
import utvonal from './utvonal.js';
import kodolt from './kodolt.js';
import nonogram from './nonogram.js';
import merleg from './merleg.js';
import kereszt from './kereszt.js';
import kulonbseg from './kulonbseg.js';
import buvos from './buvos.js';
import nyomozas from './nyomozas.js';
import terkep from './terkep.js';
import szinminta from './szinminta.js';
import szinkez from './szinkez.js';
import ora from './ora.js';
import shikaku from './shikaku.js';
import kocka from './kocka.js';
import hajtogatas from './hajtogatas.js';
import kepes from './kepes.js';
import iranykez from './iranykez.js';

function lazyTask({ id, name, hint, cat, weight = 1, loader, ready, prepare }) {
  let modCache = null;
  const entry = {
    id,
    name,
    hint,
    cat,
    weight,
    build: null,
    isReady(cfg) {
      if (!entry.build) return false;
      return ready ? ready(modCache, cfg) : true;
    },
    async load(cfg) {
      if (!modCache) modCache = await loader();
      entry.build = modCache.default.build;
      if (prepare) await prepare(modCache, cfg);
      return entry;
    },
  };
  return entry;
}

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

const tukorDiag = {
  ...tukor,
  id: 'tukor-atlo',
  name: 'Átlós tükörrajz',
  hint: 'átlóra tükrözés',
  build: (rng, level, opts = {}) => {
    const t = tukor.build(rng, level, { mirror: 'grid', axis: 'diag', ...opts });
    return { ...t, title: 'Átlós tükörrajz' };
  },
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
  { id: 'eszleles', name: 'Észlelés' },
  { id: 'vakterkep', name: 'Vaktérkép' },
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
  { ...tukorDiag, cat: 'ter', weight: 1 },
  { ...ketkezMirror, cat: 'mozgas', weight: 1 },
  { ...ketkezDifferent, cat: 'mozgas', weight: 1 },
  { ...sudokuMikro, cat: 'logika', weight: 1 },
  { ...sudokuMini, cat: 'logika', weight: 1 },
  { ...sudokuNormal, cat: 'logika', weight: 2 },
  { ...szamolj, cat: 'eszleles', weight: 1 },
  { ...kakukk, cat: 'eszleles', weight: 1 },
  { ...arnyek, cat: 'eszleles', weight: 1 },
  { ...forgatas, cat: 'eszleles', weight: 1 },
  { ...utvonal, cat: 'ter', weight: 1 },
  { ...kodolt, cat: 'kereso', weight: 1 },
  { ...nonogram, cat: 'logika', weight: 1 },
  { ...merleg, cat: 'logika', weight: 1 },
  { ...kereszt, cat: 'logika', weight: 1 },
  { ...kulonbseg, cat: 'eszleles', weight: 1 },
  { ...buvos, cat: 'logika', weight: 1 },
  { ...nyomozas, cat: 'logika', weight: 1 },
  { ...terkep, cat: 'eszleles', weight: 1 },
  { ...szinminta, cat: 'eszleles', weight: 1 },
  { ...szinkez, cat: 'mozgas', weight: 1 },
  { ...ora, cat: 'logika', weight: 1 },
  { ...shikaku, cat: 'ter', weight: 1 },
  { ...kocka, cat: 'ter', weight: 1 },
  { ...hajtogatas, cat: 'ter', weight: 1 },
  { ...kepes, cat: 'eszleles', weight: 1 },
  { ...iranykez, cat: 'mozgas', weight: 1 },
  lazyTask({ id: 'vakterkep', name: 'Vaktérkép (országos)', hint: 'Magyarország 3 játékmódban', cat: 'vakterkep', loader: () => import('./vakterkep.js') }),
  lazyTask({ id: 'kozigazgatas', name: 'Vaktérkép (közigazgatás)', hint: 'megyék és járások', cat: 'vakterkep', loader: () => import('./kozigazgatas.js') }),
  lazyTask({ id: 'megyei', name: 'Vaktérkép (megyei)', hint: 'megyén belüli települések', cat: 'vakterkep', loader: () => import('./megyei.js') }),
  lazyTask({ id: 'termeszet', name: 'Vaktérkép (táj és vízrajz)', hint: 'folyók, tavak, hegységek és tájak', cat: 'vakterkep', loader: () => import('./termeszet.js') }),
  lazyTask({ id: 'europa', name: 'Vaktérkép (Európa)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./europa.js') }),
  lazyTask({ id: 'europa-termeszet', name: 'Vaktérkép (Európa táj és vízrajz)', hint: 'folyók, tengerek, hegységek, szigetek', cat: 'vakterkep', loader: () => import('./europa-termeszet.js') }),
  lazyTask({ id: 'afrika', name: 'Vaktérkép (Afrika)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./afrika.js') }),
  lazyTask({ id: 'azsia', name: 'Vaktérkép (Ázsia)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./azsia.js') }),
  lazyTask({ id: 'eszak-amerika', name: 'Vaktérkép (Észak-Amerika)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./eszak-amerika.js') }),
  lazyTask({ id: 'del-amerika', name: 'Vaktérkép (Dél-Amerika)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./del-amerika.js') }),
  lazyTask({ id: 'oceania', name: 'Vaktérkép (Óceánia)', hint: 'országok és fővárosok', cat: 'vakterkep', loader: () => import('./oceania.js') }),
  lazyTask({ id: 'usa', name: 'Vaktérkép (USA)', hint: '50 tagállam és székhelyeik', cat: 'vakterkep', loader: () => import('./usa.js') }),
  lazyTask({ id: 'budapest', name: 'Vaktérkép (Budapest)', hint: '23 kerület és Duna-hidak', cat: 'vakterkep', loader: () => import('./budapest.js') }),
  lazyTask({
    id: 'anatomia',
    name: 'Anatómia',
    hint: '14 témakör: csontváz, szervrendszerek, sejt…',
    cat: 'eszleles',
    loader: () => import('./anatomia.js'),
    ready: (m, cfg) => m.isAnatomyReady(cfg?.anatomiaTopic || 'mix'),
    prepare: (m, cfg) => m.ensureAnatomyTopics(cfg?.anatomiaTopic || 'mix'),
  }),
].sort((a, b) => a.name.localeCompare(b.name, 'hu-HU'));

export const TASKS = Object.fromEntries(TASK_LIST.map((t) => [t.id, t]));

export async function ensureTasksLoaded(ids = [], cfg = null) {
  const todo = [...new Set(ids)]
    .map((id) => TASKS[id])
    .filter((t) => t && typeof t.load === 'function' && (typeof t.isReady === 'function' ? !t.isReady(cfg) : !t.build));
  if (todo.length) await Promise.all(todo.map((t) => t.load(cfg)));
}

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
  szamolj:
    '<path d="M4 5h16v10H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="8" cy="8.5" r="1.4" fill="currentColor"/><circle cx="13" cy="11" r="1.4" fill="currentColor"/><circle cx="16.5" cy="7.5" r="1.4" fill="currentColor"/><path d="M8 18h2M14 18h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  kakukk:
    '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 1.6"/>',
  arnyek:
    '<path d="M4 18v-6a4 4 0 0 1 8 0v6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 18v-6a4 4 0 0 1 8 0v6" fill="currentColor"/>',
  forgatas:
    '<path d="M12 4v5M12 4l-3 3M12 4l3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><rect x="6" y="12" width="12" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  utvonal:
    '<path d="M3 12h5v5h5v-5h5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="3" cy="12" r="2" fill="currentColor"/><circle cx="21" cy="12" r="2" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  kodolt:
    '<rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6.5 11h2M10.5 11h2M14.5 11h2M6.5 14h2M14.5 14h2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  nonogram:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="6" y="6" width="5" height="5" fill="currentColor"/><rect x="13" y="13" width="5" height="5" fill="currentColor"/><rect x="6" y="13" width="5" height="5" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  merleg:
    '<path d="M12 4v12M6 20h12M12 20v-4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4 8h16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M4 8l-2 5h4z" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M20 8l-2 5h4z" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  kereszt:
    '<path d="M9 3v18M3 12h18" stroke="currentColor" stroke-width="1.6"/><rect x="6" y="9" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="6" width="6" height="6" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  'tukor-atlo':
    '<path d="M3 21L21 3" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M4 4h7v7H4z" fill="currentColor"/><path d="M13 13h7v7h-7z" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  'sudoku-9':
    '<path d="M3 3h18v18H3z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="currentColor" stroke-width="1.2"/><rect x="4" y="4" width="4" height="4" fill="currentColor"/><rect x="10" y="16" width="4" height="4" fill="currentColor"/>',
  kulonbseg:
    '<rect x="2.5" y="5" width="8" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><rect x="13.5" y="5" width="8" height="14" rx="1" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="6.5" cy="10" r="1.3" fill="currentColor"/><circle cx="17.5" cy="14" r="1.4" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  buvos:
    '<rect x="4" y="4" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" stroke="currentColor" stroke-width="1.2"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>',
  nyomozas:
    '<rect x="3" y="4" width="18" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3 9h18M9 4v16M15 4v16" stroke="currentColor" stroke-width="1.2"/><circle cx="6" cy="14" r="1.3" fill="currentColor"/><path d="M11 14l1 1 2-2.2" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  terkep:
    '<rect x="3" y="3" width="18" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18" stroke="currentColor" stroke-width="1.1"/><circle cx="12" cy="12" r="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M5 5l2 2M7 5l-2 2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  szinminta:
    '<rect x="3" y="3" width="8" height="8" rx="1" fill="currentColor"/><rect x="13" y="3" width="8" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="3" y="13" width="8" height="8" rx="1" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="13" y="13" width="8" height="8" rx="1" fill="currentColor" opacity=".45"/>',
  szinkez:
    '<circle cx="6.5" cy="8.5" r="3" fill="currentColor"/><rect x="10.8" y="3" width="2.4" height="18" rx="1.2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M17.5 13.5l3 5.5h-6z" fill="currentColor"/>',
  ora:
    '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>',
  shikaku:
    '<rect x="3" y="3" width="18" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11 3v18M3 12h8M11 10h10" stroke="currentColor" stroke-width="1.4"/>',
  kocka:
    '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke="currentColor" stroke-width="1.4"/>',
  hajtogatas:
    '<path d="M4 4h11l5 5v11H4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M15 4v5h5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="9.5" cy="14" r="1.7" fill="currentColor"/><circle cx="14.5" cy="14" r="1.7" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  kepes:
    '<path d="M4 4h11v5H4zM9 4v16h5V4" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 9h5" stroke="currentColor" stroke-width="1.4"/><circle cx="18.5" cy="16.5" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  iranykez:
    '<path d="M7 4v14M7 4l-3 3M7 4l3 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="17" cy="13" r="4" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="17" cy="13" r="1.1" fill="currentColor"/>',
  vakterkep:
    '<path d="M3 10.5l4-3.5 5 1 5-3 4 2.5-1.5 6-5 3.5-5.5-1-4 1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="11.5" r="1.8" fill="currentColor"/>',
  kozigazgatas:
    '<path d="M3 10.5l4-3.5 5 1 5-3 4 2.5-1.5 6-5 3.5-5.5-1-4 1z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 7.5L8.5 16.5M14.5 6.8l1 9.8M5 12.2l14-1.2" stroke="currentColor" stroke-width="1.2"/>',
  megyei:
    '<path d="M4.5 7.5L11 4.5l7.5 2.5 1.5 6.5-5.5 6-7.5-1.5-2.5-5.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="10.5" cy="11.5" r="1.6" fill="currentColor"/><circle cx="15" cy="14" r="1.6" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  termeszet:
    '<path d="M3 16l4.5-7 3.5 4.5 3-4 4 6.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3 19.5c2.5-1.2 4.5 1.2 7 0s4.5-1.2 7 0 2.5.6 4 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  europa:
    '<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 7.5c1.5 1 3 .5 4.5 1.5s1 3 3 3.5M7 14c2 .5 3 2 5 1.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>',
  'europa-termeszet':
    '<path d="M3 15l4-6 3 4 3.5-5 4 7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3.5 19c2.5-1.1 4.5 1.1 7 0s4.5-1.1 7 0 2.2.5 3.5 0" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="18.5" cy="6.5" r="2" fill="none" stroke="currentColor" stroke-width="1.5"/>',
  afrika:
    '<path d="M7.5 4.5h6l3.5 3.5-1.5 3 2 3-3.5 6.5h-2.5l-1-6-3-2.5v-4.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  azsia:
    '<path d="M4 9l4-4 7 1 5 4-2 5-4 2-3.5-2.5-3 3L5 14z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="18.5" cy="17" r="1.4" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  'eszak-amerika':
    '<path d="M4 5.5l6.5-1.5 6 2-1.5 4.5-4.5 2 1.5 4.5 2.5 2.5-2 1-3-3.5-2.5-5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  'del-amerika':
    '<path d="M8 4l6 1.5 4 4-2.5 4.5-3 6-1.5.5-1.5-5.5-2.5-5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
  oceania:
    '<path d="M4.5 12.5l4-3.5 5 1 1 4.5-4.5 2-4.5-.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M17.5 16l2-2.5M18 7.5h.01M14.5 5.5h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  usa:
    '<path d="M3.5 7.5h15.5l1.5 3-2 3.5-3.5.5-1.5 3-3-1.5H4.5l-1-4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M3.5 18.5h4M9.5 19h2" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  budapest:
    '<path d="M12.5 3c-.5 4 1.5 7.5 0 11.5s-1.5 4.5-1 6.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M5 9h14M5 15h14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><rect x="4" y="4" width="16" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/>',
  anatomia:
    '<path d="M12 21s-6.5-4.2-8.2-8.5C2.5 9 4.7 5.5 8 5.5c1.8 0 3.2 1 4 2.4.8-1.4 2.2-2.4 4-2.4 3.3 0 5.5 3.5 4.2 7C18.5 16.8 12 21 12 21z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><circle cx="9.2" cy="10.5" r="1.2" fill="currentColor"/><circle cx="14.8" cy="10.5" r="1.2" fill="currentColor"/>',
};
