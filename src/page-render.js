import { esc } from './svg.js';

export const LEVELS = { 1: 'könnyű', 2: 'közepes', 3: 'nehéz' };

function field(label, value, { key, editable, answer } = {}) {
  if (editable && !answer) {
    return `<span class="sheet-field"><b>${label}</b><input type="text" class="sheet-field__input" data-head="${key}" value="${esc(value || '')}" placeholder="…" aria-label="${label}" maxlength="48"></span>`;
  }
  return `<span class="sheet-field"><b>${label}</b><i data-head-out="${key}">${esc(value || '')}</i></span>`;
}

export function renderPageHTML(page, { cfg, index, total, answer, totalJobs, qrHtml = '' }) {
  const tasks = page
    .map((u) => {
      const solo = page.length === 1 && u.weight === 1;
      const tools = cfg.editable && !answer && Number.isInteger(u.jobIndex)
        ? `<div class="task__tools" aria-label="Feladat műveletei">
            <button type="button" class="task__tool" data-task-act="up" data-idx="${u.jobIndex}" ${u.jobIndex === 0 ? 'disabled' : ''} title="Feljebb" aria-label="Feljebb">↑</button>
            <button type="button" class="task__tool" data-task-act="down" data-idx="${u.jobIndex}" ${u.jobIndex >= totalJobs - 1 ? 'disabled' : ''} title="Lejjebb" aria-label="Lejjebb">↓</button>
            <button type="button" class="task__tool" data-task-act="regen" data-idx="${u.jobIndex}" title="Új változat" aria-label="Új változat">↻</button>
            <button type="button" class="task__tool" data-task-act="del" data-idx="${u.jobIndex}" title="Eltávolítás" aria-label="Eltávolítás">×</button>
          </div>`
        : '';
      return `<section class="task${solo ? ' task--solo' : ''}" data-kind="${u.kind || u.id}" data-uid="${esc(u.uid || u.id)}">
        <div class="task__head">
          <span class="task__no">${u.no}.</span>
          <div class="task__meta">
            <h2 class="task__title">${esc(u.title)}${u.tag ? `<span class="task__tag">${esc(u.tag)}</span>` : ''}${u.customLevel ? `<span class="task__tag">${esc(LEVELS[u.jobLevel])}</span>` : ''}</h2>
            <p class="task__instr">${esc(u.instruction)}</p>
          </div>
          ${tools}
        </div>
        <div class="task__body">${u.body(answer)}</div>
      </section>`;
    })
    .join('');

  const brand = answer ? 'megoldókulcs' : 'feladatlap';
  const mono = cfg.color === false ? ' page--mono' : '';
  const airy = cfg.airy ? ' page--airy' : '';
  const qrBlock = qrHtml ? `<div class="sheet-qr">${qrHtml}<span>Kulcs</span></div>` : '';

  return `<div class="page-stage"><div class="page${answer ? ' page--answer' : ''}${mono}${airy}">
    <header class="sheet-head">
      <div class="sheet-brand">agytornász<small>${brand} · ${LEVELS[cfg.level]}</small></div>
      <div class="sheet-fields">
        ${field('Név', cfg.head.name, { key: 'name', editable: cfg.headEditable ?? cfg.editable, answer })}
        ${field('Dátum', cfg.head.date, { key: 'date', editable: cfg.headEditable ?? cfg.editable, answer })}
        ${field('Csoport', cfg.head.group, { key: 'group', editable: cfg.headEditable ?? cfg.editable, answer })}
      </div>
    </header>
    <div class="sheet-body">${tasks}</div>
    <footer class="sheet-foot${qrBlock ? ' sheet-foot--qr' : ''}">
      <span>agytornász — feladatlap-műhely</span>
      <span>változat ${esc(String(cfg.seed))}</span>
      <span>${index} / ${total}</span>
      ${qrBlock}
    </footer>
  </div></div>`;
}

export function renderEmptyPageHTML(cfg) {
  const mono = cfg.color === false ? ' page--mono' : '';
  const airy = cfg.airy ? ' page--airy' : '';
  return `<div class="page-stage"><div class="page${mono}${airy}">
    <header class="sheet-head">
      <div class="sheet-brand">agytornász<small>feladatlap · ${LEVELS[cfg.level]}</small></div>
      <div class="sheet-fields">
        ${field('Név', cfg.head.name, { key: 'name', editable: cfg.headEditable ?? cfg.editable, answer: false })}
        ${field('Dátum', cfg.head.date, { key: 'date', editable: cfg.headEditable ?? cfg.editable, answer: false })}
        ${field('Csoport', cfg.head.group, { key: 'group', editable: cfg.headEditable ?? cfg.editable, answer: false })}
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
