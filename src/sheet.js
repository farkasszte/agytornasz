import { Rng } from './rng.js';
import { TASKS, TASK_LIST } from './tasks/index.js';
import { PALETTE } from './palette.js';
import { qrSVG } from './qr.js';
import { LEVELS, renderPageHTML } from './page-render.js';

export { LEVELS };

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
  const variant = Number(job.v ?? cfg.variants?.[job.id] ?? 0);
  const jobLevel = [1, 2, 3].includes(Number(job.l)) ? Number(job.l) : cfg.level;
  const rng = new Rng(`${cfg.seed}|${job.id}|${job.k}|${variant}|${jobLevel}`);
  const unit = task.build(rng, jobLevel, {
    color: cfg.color !== false,
    airy: Boolean(cfg.airy),
    oraMode: cfg.oraMode || 'mix',
    palette: PALETTE,
    side,
    deckSeed: `${cfg.seed}|${job.id}|${variant}|${jobLevel}`,
    customWords: job.w || cfg.customWords || '',
    customMsg: job.m || cfg.customMsg || '',
    customImage: cfg.customImage || null,
    customImageScale: Number(cfg.customImageScale) || 80,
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
  if (Array.isArray(cfg.items)) {
    const perKind = {};
    for (const item of cfg.items) {
      if (!item || !TASKS[item.id]) continue;
      const k = perKind[item.id] || 0;
      if (k >= MAX_PER_TYPE) continue;
      perKind[item.id] = k + 1;
      jobs.push({
        id: item.id,
        k,
        v: Math.max(0, Math.round(Number(item.v) || 0)),
        l: [1, 2, 3].includes(Number(item.l)) ? Number(item.l) : 0,
        m: typeof item.m === 'string' ? item.m.slice(0, 140) : '',
        w: typeof item.w === 'string' ? item.w.slice(0, 300) : '',
      });
      if (jobs.length >= MAX_TASKS) break;
    }
  } else {
    const counts = cfg.counts || {};
    for (const t of TASK_LIST) {
      const n = Math.max(0, Math.min(MAX_PER_TYPE, Number(counts[t.id] ?? 0)));
      const v = Math.max(0, Math.round(Number(cfg.variants?.[t.id] ?? 0)));
      for (let k = 0; k < n; k++) jobs.push({ id: t.id, k, v });
    }
  }
  /* Ha semmi nincs kijelölve, a lap ÜRES marad — korábban csendben betettünk
     egy számkeresőt, ami eltért attól, amit a felület mutatott. */
  return jobs.slice(0, MAX_TASKS);
}

/* Sorrendtartó tördelés: a fél oldalas feladatok kettesével osztoznak egy lapon,
   az egész oldalas (weight > 1) mindig külön oldalt kap — a felhasználó
   sorrendje megmarad. */
export function packPages(items, getWeight = (u) => u.weight) {
  const pages = [];
  let cur = [];
  for (const item of items) {
    if (getWeight(item) > 1) {
      if (cur.length) { pages.push(cur); cur = []; }
      pages.push([item]);
    } else {
      cur.push(item);
      if (cur.length === 2) { pages.push(cur); cur = []; }
    }
  }
  if (cur.length) pages.push(cur);
  return pages;
}

export function buildSheet(cfg) {
  const units = [];
  const jobs = taskJobs(cfg);
  jobs.forEach((job, i) => {
    const task = TASKS[job.id];
    if (!task) return;
    const variant = Number(job.v ?? cfg.variants?.[job.id] ?? 0);
    // a generálást meghatározó beállítások: a szín és az oldal is számít,
    // mert a feladat a build során beégeti őket a saját HTML-jébe.
    // Az `answers` NEM: az csak a body(answers) híváskor számít.
    const side = job.id === 'tukor-kep' ? (cfg.sideKep || cfg.side || 'mix') : (cfg.side || 'mix');
    const extra = job.id === 'szokereso' ? (job.w || cfg.customWords || '')
      : (job.id === 'jelkod' || job.id === 'kodolt') ? (job.m || cfg.customMsg || '')
      : (job.id === 'tukor-kep' && cfg.customImage)
        ? `${cfg.customImage.w}x${cfg.customImage.h}:${cfg.customImage.src.length}:${cfg.customImage.src.slice(-24)}@${Number(cfg.customImageScale) || 80}`
      : (job.id === 'ora') ? (cfg.oraMode || 'mix')
      : '';
    const uid = `${job.id}-${job.k}-${variant}`;
    const jobLevel = [1, 2, 3].includes(Number(job.l)) ? Number(job.l) : cfg.level;
    const key = [cfg.seed, job.id, job.k, variant, jobLevel, cfg.color !== false ? 1 : 0, cfg.airy ? 1 : 0, side, extra].join('|');
    units.push({
      ...cachedUnit(task, job, cfg, side, key),
      id: job.id,
      jobIndex: i,
      uid,
      customLevel: Boolean(job.l && job.l !== cfg.level),
      jobLevel,
    });
  });

  const pages = packPages(units);

  let n = 1;
  for (const page of pages) for (const u of page) u.no = n++;

  return { pages };
}

function pageHTML(page, { cfg, index, total, answer, totalJobs }) {
  const qrHtml = !answer && index === 1 && cfg.qrUrl ? qrSVG(cfg.qrUrl, { margin: 1 }) : '';
  return renderPageHTML(page, { cfg, index, total, answer, totalJobs, qrHtml });
}

/* Üres lap: nincs mit nyomtatni, de a felület ne tűnjön el és mondja meg, mit kell tenni. */
function emptySheetHTML(cfg) {
  const mono = cfg.color === false ? ' page--mono' : '';
  const airy = cfg.airy ? ' page--airy' : '';
  return `<div class="page-stage"><div class="page${mono}${airy}">
    <header class="sheet-head">
      <div class="sheet-brand">agytornász<small>feladatlap · ${LEVELS[cfg.level]}</small></div>
      <div class="sheet-fields">
        <span class="sheet-field"><b>Név</b><i data-head-out="name"></i></span>
        <span class="sheet-field"><b>Dátum</b><i data-head-out="date"></i></span>
        <span class="sheet-field"><b>Csoport</b><i data-head-out="group"></i></span>
      </div>
    </header>
    <div class="sheet-body sheet-body--empty">
      <div class="sheet-empty">
        <p class="sheet-empty__title">Még nincs kiválasztott feladat</p>
        <p class="sheet-empty__text">Válassz egy vagy több feladattípust a bal oldali listából, és azonnal megjelenik a lapon.</p>
      </div>
    </div>
    <footer class="sheet-foot">
      <span>agytornász — feladatlap-műhely</span>
      <span>változat ${esc(String(cfg.seed))}</span>
      <span>1 / 1</span>
    </footer>
  </div></div>`;
}

export function sheetHTML(cfg) {
  const { pages } = buildSheet(cfg);
  if (!pages.length) return emptySheetHTML(cfg);
  const totalJobs = pages.reduce((s, p) => s + p.length, 0);
  const out = [];
  pages.forEach((page, i) => {
    out.push(pageHTML(page, { cfg, index: i + 1, total: pages.length * (cfg.answers ? 2 : 1), answer: false, totalJobs }));
  });
  if (cfg.answers) {
    pages.forEach((page, i) => {
      out.push(
        pageHTML(page, {
          cfg,
          index: pages.length + i + 1,
          total: pages.length * 2,
          answer: true,
          totalJobs,
        })
      );
    });
  }
  return out.join('');
}
