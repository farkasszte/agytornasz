import { Rng } from './rng.js';
import { TASKS } from './tasks/index.js';
import { PALETTE } from './palette.js';
import { esc } from './svg.js';

export const LEVELS = { 1: 'könnyű', 2: 'közepes', 3: 'nehéz' };

export function buildSheet(cfg) {
  const types = cfg.types && cfg.types.length ? cfg.types : ['szamkereso'];
  const units = [];
  for (let i = 0; i < cfg.count; i++) {
    const id = types[i % types.length];
    const task = TASKS[id];
    if (!task) continue;
    const rng = new Rng(`${cfg.seed}|${i}|${id}|${cfg.level}`);
    units.push({
      ...task.build(rng, cfg.level, {
        color: cfg.color !== false,
        palette: PALETTE,
        order: cfg.order,
        mirror: cfg.mirror,
        side: cfg.side,
        index: i,
      }),
      id,
    });
  }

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
