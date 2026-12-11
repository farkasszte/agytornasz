import { Rng } from './rng.js';
import { TASKS, TASK_LIST } from './tasks/index.js';
import { PALETTE } from './palette.js';
import { esc } from './svg.js';

export const LEVELS = { 1: 'könnyű', 2: 'közepes', 3: 'nehéz' };

/* Típusonkénti darabszám: a lap összeállítása a `counts` térképből indul,
   típusonként legfeljebb 10 feladattal, összesen legfeljebb MAX_TASKS-szal
   (20) — a felület ugyanezt a korlátot mutatja. Minden
   típusnak saját változat-számlálója van (`variants`), így egy típus újra-
   generálása nem nyúl a többihez. */
export const MAX_PER_TYPE = 10;
export const MAX_TASKS = 20;

/* Generálás-cache: a feladatok építése drága (9×9 sudoku visszalépéses
   keresés, A* útvonal), a kirajzolás (`body`) olcsó. A kulcs a generálást
   meghatározó beállításokból áll, így a fejléc gépelése vagy a kapcsolók
   átbillentése nem generál újra. */
const unitCache = new Map();
const CACHE_MAX = 240;

function cachedUnit(task, job, cfg, side, key) {
  const hit = unitCache.get(key);
  if (hit) return hit;
  const variant = Number(cfg.variants?.[job.id] ?? 0);
  const rng = new Rng(`${cfg.seed}|${job.id}|${job.k}|${variant}|${cfg.level}`);
  const unit = task.build(rng, cfg.level, {
    color: cfg.color !== false,
    palette: PALETTE,
    side,
    deckSeed: `${cfg.seed}|${job.id}|${variant}|${cfg.level}`,
    customWords: cfg.customWords || '',
    customMsg: cfg.customMsg || '',
    index: job.k,
    uid: `${job.id}-${job.k}-${variant}`,
  });
  if (unitCache.size > CACHE_MAX) unitCache.clear();
  unitCache.set(key, unit);
  return unit;
}

export function clearUnitCache() {
  unitCache.clear();
}

export function taskJobs(cfg) {
  const jobs = [];
  const counts = cfg.counts || {};
  for (const t of TASK_LIST) {
    const n = Math.max(0, Math.min(MAX_PER_TYPE, Number(counts[t.id] ?? 0)));
    for (let k = 0; k < n; k++) jobs.push({ id: t.id, k });
  }
  if (!jobs.length) {
    const first = TASK_LIST[0];
    if (first) jobs.push({ id: first.id, k: 0 });
  }
  return jobs.slice(0, MAX_TASKS);
}

export function buildSheet(cfg) {
  const units = [];
  const jobs = taskJobs(cfg);
  jobs.forEach((job, i) => {
    const task = TASKS[job.id];
    if (!task) return;
    const variant = Number(cfg.variants?.[job.id] ?? 0);
    // a generálást meghatározó beállítások: a szín és az oldal is számít,
    // mert a feladat a build során beégeti őket a saját HTML-jébe.
    // Az `answers` NEM: az csak a body(answers) híváskor számít.
    const side = job.id === 'tukor-kep' ? (cfg.sideKep || cfg.side || 'mix') : (cfg.side || 'mix');
    const extra = job.id === 'szokereso' ? (cfg.customWords || '')
      : job.id === 'jelkod' ? (cfg.customMsg || '')
      : '';
    const key = [cfg.seed, job.id, job.k, variant, cfg.level, cfg.color !== false ? 1 : 0, side, extra].join('|');
    units.push({ ...cachedUnit(task, job, cfg, side, key), id: job.id });
  });

  // Nagy feladatok (labirintus) külön oldalra, a kicsik párban.
  const bigs = units.filter((u) => u.weight > 1);
  const smalls = units.filter((u) => u.weight <= 1);
  const pages = [];
  for (const b of bigs) pages.push([b]);
  for (let i = 0; i < smalls.length; i += 2) pages.push(smalls.slice(i, i + 2));

  let n = 1;
  for (const page of pages) for (const u of page) u.no = n++;

  return { pages };
}

function field(label, value) {
  return `<span class="sheet-field"><b>${label}</b><i>${esc(value || '')}</i></span>`;
}

function pageHTML(page, { cfg, index, total, answer }) {
  const tasks = page
    .map((u) => {
      const solo = page.length === 1 && u.weight === 1;
      return `<section class="task${solo ? ' task--solo' : ''}" data-kind="${u.kind || u.id}">
        <div class="task__head">
          <span class="task__no">${u.no}.</span>
          <div>
            <h2 class="task__title">${esc(u.title)}${u.tag ? `<span class="task__tag">${esc(u.tag)}</span>` : ''}</h2>
            <p class="task__instr">${esc(u.instruction)}</p>
          </div>
        </div>
        <div class="task__body">${u.body(answer)}</div>
      </section>`;
    })
    .join('');

  const brand = answer ? 'megoldókulcs' : 'feladatlap';
  const mono = cfg.color === false ? ' page--mono' : '';

  return `<div class="page-stage"><div class="page${answer ? ' page--answer' : ''}${mono}">
    <header class="sheet-head">
      <div class="sheet-brand">agytornász<small>${brand} · ${LEVELS[cfg.level]}</small></div>
      <div class="sheet-fields">
        ${field('Név', cfg.head.name)}
        ${field('Dátum', cfg.head.date)}
        ${field('Csoport', cfg.head.group)}
      </div>
    </header>
    <div class="sheet-body">${tasks}</div>
    <footer class="sheet-foot">
      <span>agytornász — feladatlap-műhely</span>
      <span>változat ${esc(String(cfg.seed))}</span>
      <span>${index} / ${total}</span>
    </footer>
  </div></div>`;
}

export function sheetHTML(cfg) {
  const { pages } = buildSheet(cfg);
  const out = [];
  pages.forEach((page, i) => {
    out.push(pageHTML(page, { cfg, index: i + 1, total: pages.length * (cfg.answers ? 2 : 1), answer: false }));
  });
  if (cfg.answers) {
    pages.forEach((page, i) => {
      out.push(
        pageHTML(page, {
          cfg,
          index: pages.length + i + 1,
          total: pages.length * 2,
          answer: true,
        })
      );
    });
  }
  return out.join('');
}
