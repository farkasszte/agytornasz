import { TASK_LIST, ICONS } from './tasks/index.js';
import { sheetHTML, LEVELS, MAX_TASKS, MAX_PER_TYPE, taskJobs } from './sheet.js';
import { InkLayer } from './ink.js';
import { Interactions } from './interact.js';
import { inject } from '@vercel/analytics';

const $ = (id) => document.getElementById(id);

const DEFAULT = {
  counts: { szamkereso: 1, labirintus: 1, szokereso: 1 },
  variants: {},
  level: 2,
  seed: 1842,
  answers: true,
  color: true,
  side: 'mix',
  sideKep: 'mix',
  head: { name: '', date: '', group: '' },
  customWords: '',
  customMsg: '',
};

/* ── állapot ─────────────────────────────────────────────── */
function encodeState(s) {
  const n = {};
  for (const [id, v] of Object.entries(s.counts || {})) if (v > 0) n[id] = v;
  const obj = { n };

  const v = {};
  for (const [id, n2] of Object.entries(s.variants || {})) if (n2) v[id] = n2;
  if (Object.keys(v).length) obj.v = v;

  if (s.level !== DEFAULT.level) obj.l = s.level;
  if (s.seed !== DEFAULT.seed) obj.s = s.seed;
  if (!s.answers) obj.a = 0;
  if (s.color === false) obj.k = 0;
  if (s.side === 'left' || s.side === 'right') obj.f = s.side;
  if (s.sideKep === 'left' || s.sideKep === 'right') obj.fk = s.sideKep;

  const h = {};
  if (s.head?.name) h.name = s.head.name;
  if (s.head?.date) h.date = s.head.date;
  if (s.head?.group) h.group = s.head.group;
  if (Object.keys(h).length) obj.h = h;

  const cw = (s.customWords || '').trim();
  if (cw) obj.cw = cw;
  const cm = (s.customMsg || '').trim();
  if (cm) obj.cm = cm;

  return encodeURIComponent(JSON.stringify(obj));
}

function decodeState() {
  try {
    let raw = new URLSearchParams(location.search).get('s') || '';
    if (!raw && location.hash.startsWith('#s=')) raw = decodeURIComponent(location.hash.slice(3));
    if (!raw) return null;
    const o = JSON.parse(raw);
    const known = (id) => TASK_LIST.some((t) => t.id === id);
    const counts = {};
    if (o.n && typeof o.n === 'object') {
      for (const [id, v] of Object.entries(o.n)) {
        const n = Math.round(Number(v));
        if (known(id) && Number.isFinite(n) && n > 0) counts[id] = Math.min(10, n);
      }
    } else if (Array.isArray(o.t)) {
      // régi link: a `c` feladatszámot osztjuk el a kiválasztott típusok között
      const ids = o.t.filter(known);
      const total = [2, 4, 6, 8].includes(o.c) ? o.c : 4;
      ids.forEach((id, i) => {
        counts[id] = Math.max(1, Math.floor(total / ids.length) + (i < total % ids.length ? 1 : 0));
      });
    }
    // régi link: a sorrend/tükrözés beállítás külön típus lett
    if (o.o === 'letter' && counts.trail) {
      counts['trail-letter'] = (counts['trail-letter'] || 0) + counts.trail;
      delete counts.trail;
    }
    if (o.m === 'shape' && counts.tukor) {
      counts['tukor-kep'] = (counts['tukor-kep'] || 0) + counts.tukor;
      delete counts.tukor;
    }
    if (!Object.keys(counts).length) Object.assign(counts, DEFAULT.counts);
    const variants = {};
    if (o.v && typeof o.v === 'object') {
      for (const [id, v] of Object.entries(o.v)) {
        const n = Math.round(Number(v));
        if (known(id) && Number.isFinite(n) && n > 0) variants[id] = n;
      }
    }
    const side = o.f === 'left' ? 'left' : o.f === 'right' ? 'right' : 'mix';
    const sideKep = o.fk === 'left' ? 'left' : o.fk === 'right' ? 'right' : (o.fk === 'mix' ? 'mix' : side);
    return {
      counts,
      variants,
      level: [1, 2, 3].includes(o.l) ? o.l : 2,
      seed: Number.isFinite(o.s) ? o.s : 1842,
      answers: o.a !== 0,
      color: o.k !== 0,
      side,
      sideKep,
      head: { name: o.h?.name || '', date: o.h?.date || '', group: o.h?.group || '' },
      customWords: typeof o.cw === 'string' ? o.cw.slice(0, 300) : '',
      customMsg: typeof o.cm === 'string' ? o.cm.slice(0, 140) : '',
    };
  } catch {
    return null;
  }
}

const state = decodeState() || structuredClone(DEFAULT);

/* ── típuslista típusonkénti darabszámmal ────────────────── */

/* a Vissza/Törlés gomb állapotát frissítő függvény (a bind() állítja be) */
let refreshUndo = () => {};

function renderTypes() {
  const cards = TASK_LIST.map((t) => {
    const n = state.counts[t.id] || 0;
    const card = `<div class="typerow">
      <label class="type">
        <input type="checkbox" name="tasktype" value="${t.id}" ${n > 0 ? 'checked' : ''}>
        <span class="type__box" aria-hidden="true"></span>
        <svg class="type__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.id] || ''}</svg>
        <span><span class="type__name">${t.name}</span><span class="type__hint">${t.hint}</span></span>
      </label>
      <div class="typecount" role="group" aria-label="${t.name}: darabszám">
        <button type="button" class="typecount__btn" data-step="-1" data-type="${t.id}" ${n <= 0 ? 'disabled' : ''} aria-label="kevesebb">−</button>
        <span class="typecount__val" data-count="${t.id}">${n}</span>
        <button type="button" class="typecount__btn" data-step="1" data-type="${t.id}" ${n >= MAX_PER_TYPE ? 'disabled' : ''} aria-label="több">+</button>
        <button type="button" class="typecount__regen" data-regen="${t.id}" title="Új változat ebből a típusból" aria-label="újragenerálás" ${n <= 0 ? 'disabled' : ''}>↻</button>
      </div>
    </div>`;
    // saját szólista a szókeresőhöz
    if (t.id === 'szokereso') {
      return `<div class="typewrap">${card}<div class="typeopt typeopt--stack" data-opt-for="szokereso" ${n <= 0 ? 'hidden' : ''}>
      <label class="typeopt__label" for="customWords">Saját szavak <span class="field__hint">elhagyható, vesszővel elválasztva</span></label>
      <input type="text" id="customWords" class="typeopt__input" placeholder="pl. alma, körte, szilva…" maxlength="300">
    </div></div>`;
    }
    // saját titkos üzenet a jelkódhoz
    if (t.id === 'jelkod') {
      return `<div class="typewrap">${card}<div class="typeopt typeopt--stack" data-opt-for="jelkod" ${n <= 0 ? 'hidden' : ''}>
      <label class="typeopt__label" for="customMsg">Saját titkos üzenet <span class="field__hint">elhagyható</span></label>
      <input type="text" id="customMsg" class="typeopt__input" placeholder="pl. BOLDOG SZÜLINAPOT!" maxlength="140">
    </div></div>`;
    }
    // a tükörrajz és a tükörkép külön választható oldal-beállítást kap
    if (t.id === 'tukor') {
      return `<div class="typewrap">${card}<div class="typeopt">
      <label class="typeopt__label" for="tukorSide">A megadott fél helye</label>
      <select id="tukorSide" class="typeopt__select" data-opt="side" name="tukorSide">
        <option value="mix">felváltva (bal, jobb, bal…)</option>
        <option value="left">bal oldalon</option>
        <option value="right">jobb oldalon</option>
      </select>
    </div></div>`;
    }
    if (t.id === 'tukor-kep') {
      return `<div class="typewrap">${card}<div class="typeopt">
      <label class="typeopt__label" for="tukorKepSide">A megadott fél helye</label>
      <select id="tukorKepSide" class="typeopt__select" data-opt="sideKep" name="tukorKepSide">
        <option value="mix">felváltva (bal, jobb, bal…)</option>
        <option value="left">bal oldalon</option>
        <option value="right">jobb oldalon</option>
      </select>
    </div></div>`;
    }
    return `<div class="typewrap">${card}</div>`;
  });
  $('typeList').innerHTML = cards.join('');
  if ($('tukorSide')) $('tukorSide').value = state.side || 'mix';
  if ($('tukorKepSide')) $('tukorKepSide').value = state.sideKep || 'mix';
  if ($('customWords')) $('customWords').value = state.customWords || '';
  if ($('customMsg')) $('customMsg').value = state.customMsg || '';
  updateTypeCount();
}

function totalTasks() {
  return TASK_LIST.reduce((sum, t) => sum + (state.counts[t.id] || 0), 0);
}

function updateTypeCount() {
  const total = totalTasks();
  const kinds = TASK_LIST.filter((t) => (state.counts[t.id] || 0) > 0).length;
  const shown = taskJobs(state).length;
  let text = total ? `${kinds} típus · ${total} feladat` : 'válassz legalább egyet';
  // a lapra legfeljebb MAX_TASKS feladat kerül: ezt ne hallgassuk el
  if (total > shown) text += ` · a lapra ${shown} kerül (max ${MAX_TASKS})`;
  $('typeCount').textContent = text;
}

/* a darabszám állítása: 0…10, a kijelölést is szinkronban tartja */
function setCount(id, n, { rerender = true } = {}) {
  const v = Math.max(0, Math.min(MAX_PER_TYPE, n));
  if (v > 0) state.counts[id] = v;
  else delete state.counts[id];
  const box = document.querySelector(`input[name="tasktype"][value="${id}"]`);
  if (box) box.checked = v > 0;
  const val = document.querySelector(`[data-count="${id}"]`);
  if (val) val.textContent = String(v);
  const minus = document.querySelector(`[data-step="-1"][data-type="${id}"]`);
  const plus = document.querySelector(`[data-step="1"][data-type="${id}"]`);
  const regen = document.querySelector(`[data-regen="${id}"]`);
  const opt = document.querySelector(`[data-opt-for="${id}"]`);
  if (minus) minus.disabled = v <= 0;
  if (plus) plus.disabled = v >= MAX_PER_TYPE;
  if (regen) regen.disabled = v <= 0;
  if (opt) opt.hidden = v <= 0;
  updateTypeCount();
  if (rerender) { readForm(); render(); }
}

function regenType(id) {
  state.variants[id] = (Number(state.variants[id]) || 0) + 1;
  readForm();
  render();
}

/* ── űrlap ⇄ állapot ─────────────────────────────────────── */
function syncForm() {
  renderTypes();
  document.querySelector(`input[name="level"][value="${state.level}"]`).checked = true;
  $('variant').value = String(state.seed);
  $('answers').checked = state.answers;
  $('colorOn').checked = state.color !== false;
  $('fName').value = state.head.name;
  $('fDate').value = state.head.date;
  $('fGroup').value = state.head.group;
  if ($('tukorSide')) $('tukorSide').value = state.side || 'mix';
  if ($('tukorKepSide')) $('tukorKepSide').value = state.sideKep || 'mix';
}

function readForm() {
  state.level = Number(document.querySelector('input[name="level"]:checked').value);
  const seed = parseInt($('variant').value, 10);
  state.seed = Number.isFinite(seed) ? Math.min(999999, Math.max(1, seed)) : 1842;
  state.answers = $('answers').checked;
  state.color = $('colorOn').checked;
  const s1 = $('tukorSide')?.value;
  const s2 = $('tukorKepSide')?.value;
  state.side = ['left', 'right', 'mix'].includes(s1) ? s1 : 'mix';
  state.sideKep = ['left', 'right', 'mix'].includes(s2) ? s2 : 'mix';
  state.head = { name: $('fName').value.trim(), date: $('fDate').value.trim(), group: $('fGroup').value.trim() };
  state.customWords = ($('customWords')?.value || '').trim();
  state.customMsg = ($('customMsg')?.value || '').trim();
}

/* ── rajzolás ────────────────────────────────────────────── */
let zoom = 1;
const ink = new InkLayer($('previewStage'));
const interactions = new Interactions($('previewStage'));

function measureBase() {
  document.querySelectorAll('#previewStage .page-stage').forEach((s) => {
    s.style.width = '';
    s.dataset.base = String(s.clientWidth);
  });
}

function render() {
  const html = sheetHTML(state);
  $('previewStage').innerHTML = html;
  $('printRoot').innerHTML = html;

  ink.clear();
  ink.attach();
  interactions.attach();
  measureBase();
  refreshUndo();

  const pages = $('previewStage').querySelectorAll('.page').length;
  const total = taskJobs(state).length; // a lapon tényleg ott lévő feladatok
  $('pageInfo').textContent = `${pages} oldal · ${total} feladat · ${LEVELS[state.level]}`;

  history.replaceState(null, '', '?s=' + encodeState(state) + (location.hash.startsWith('#s=') ? '' : location.hash));
  fitAll();
  requestAnimationFrame(fitAll);
}

function fitStage(stage, z = 1) {
  const page = stage.querySelector('.page');
  if (!page) return;
  const base = Number(stage.dataset.base) || stage.clientWidth;
  if (!base) return;
  const s = (base / 793.7) * z;
  page.style.setProperty('--ps', s);
  page.style.transformOrigin = 'top left';
  page.style.transform = `scale(${s})`;
  stage.style.height = Math.round(1122.5 * s) + 'px';
  stage.style.width = z === 1 ? '' : Math.round(793.7 * s) + 'px';
}

function fitAll() {
  document.querySelectorAll('#previewStage .page-stage').forEach((s) => fitStage(s, zoom));
  document.querySelectorAll('.hero .page-stage').forEach((s) => fitStage(s, 1));
  const lbl = $('zoomLabel');
  if (lbl) lbl.textContent = Math.round(zoom * 100) + '%';
}

function setZoom(z) {
  zoom = Math.min(2.4, Math.max(1, Math.round(z * 20) / 20));
  fitAll();
  requestAnimationFrame(fitAll);
}

/* ── hero minta ──────────────────────────────────────────── */
function renderHero() {
  const frame = $('heroStage');
  const html = sheetHTML({
    counts: { sudoku: 1, trail: 1 },
    variants: {},
    level: 2,
    seed: 417,
    answers: false,
    head: { name: '', date: '', group: '' },
  });
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const page = tmp.querySelector('.page');
  frame.appendChild(page);
  requestAnimationFrame(() => fitStage(frame));
}

/* ── események ───────────────────────────────────────────── */
function bind() {
  // darabszám-gombok és típusonkénti újragenerálás
  $('controls').addEventListener('click', (e) => {
    const step = e.target.closest('[data-step]');
    if (step) {
      const id = step.dataset.type;
      const dir = Number(step.dataset.step);
      setCount(id, (state.counts[id] || 0) + dir);
      return;
    }
    const regen = e.target.closest('[data-regen]');
    if (regen) { regenType(regen.dataset.regen); return; }
  });

  $('controls').addEventListener('change', (e) => {
    if (e.target.name === 'tasktype') {
      const id = e.target.value;
      const was = Number(e.target.dataset.last) || 1;
      setCount(id, e.target.checked ? Math.max(1, was) : 0, { rerender: false });
      e.target.dataset.last = String(state.counts[id] || was);
      readForm();
      render();
      return;
    }
    readForm();
    render();
  });

  let t = null;
  $('controls').addEventListener('input', (e) => {
    if (e.target.tagName !== 'INPUT' || e.target.type !== 'text') return;
    clearTimeout(t);
    t = setTimeout(() => { readForm(); render(); }, 220);
  });

  document.querySelectorAll('[data-types]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.types;
      const ids = TASK_LIST.map((x) => x.id);
      const picked =
        mode === 'all' ? ids :
        mode === 'random' ? [...ids].sort(() => Math.random() - 0.5).slice(0, 3) :
        []; // 'none' → üres lista: minden nullázva
      for (const id of TASK_LIST.map((x) => x.id)) {
        if (picked.includes(id)) state.counts[id] = 1;
        else delete state.counts[id];
      }

      renderTypes();
      readForm();
      render();
    });
  });

  $('reroll').addEventListener('click', () => {
    state.seed = Math.floor(Math.random() * 9000) + 1000;
    $('variant').value = String(state.seed);
    render();
  });

  $('variant').addEventListener('change', () => { readForm(); render(); });

  const doPrint = () => window.print();
  $('printBtn').addEventListener('click', doPrint);
  $('printBtn2').addEventListener('click', doPrint);

  $('copyLink').addEventListener('click', async () => {
    const url = location.origin + location.pathname + '?s=' + encodeState(state);
    try {
      await navigator.clipboard.writeText(url);
      const b = $('copyLink');
      const old = b.textContent;
      b.textContent = 'Link a vágólapon';
      setTimeout(() => { b.textContent = old; }, 1800);
    } catch {
      $('printHint').textContent = 'A böngésző nem engedte a vágólapot — másold ki a címsorból.';
    }
  });

  // nagyítás
  $('zoomIn').addEventListener('click', () => setZoom(zoom + 0.2));
  $('zoomOut').addEventListener('click', () => setZoom(zoom - 0.2));
  $('zoomFit').addEventListener('click', () => setZoom(1));

  // érintőképernyős rajz mód
  $('inkBtn').addEventListener('click', () => {
    const on = ink.setActive(!ink.active);
    interactions.setActive(on);
    $('inkBtn').setAttribute('aria-pressed', on ? 'true' : 'false');
    $('inkBtn').classList.toggle('is-on', on);
    document.querySelector('.preview').classList.toggle('ink-on', on);
    $('inkTools').hidden = !on;
    if (on) $('inkHint').hidden = false;
  });
  /* Egyetlen időrendű visszavonás: a szabadkézi vonás is ugyanabba a
     verembe kerül, mint az interaktív művelet (sudoku-szám, tükör-cella,
     labirintus-nyom, talált szó), így a Vissza tényleg az utolsót törli. */
  refreshUndo = () => {
    $('inkUndo').disabled = !interactions.hasUndo;
    $('inkClear').disabled = !(ink.hasInk || interactions.hasUndo);
  };
  interactions.onChange = refreshUndo;
  ink.onStroke = (idx, stroke) => {
    interactions.pushUndo(() => ink.removeStroke(idx, stroke));
    refreshUndo();
  };
  $('inkUndo').addEventListener('click', () => { interactions.undo(); refreshUndo(); });
  $('inkClear').addEventListener('click', () => { ink.clear(); interactions.reset(); refreshUndo(); });
  ink.onChange = () => refreshUndo();

  let rid = null;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(rid);
    rid = requestAnimationFrame(() => { measureBase(); fitAll(); });
  });
  ro.observe(document.querySelector('.page-stack'));
  ro.observe(document.querySelector('.hero__sheet'));
  window.addEventListener('resize', () => { measureBase(); fitAll(); });

  window.addEventListener('beforeprint', fitAll);

}

/* ── indítás ─────────────────────────────────────────────── */
syncForm(); // ebben már benne van a renderTypes()

renderHero();
render();
bind();

// anonim, süti nélküli látogatottság-mérés — csak a Vercel által kiszolgált buildben
if (import.meta.env.PROD) inject();

// offline működés (PWA): csak éles buildben, hogy fejlesztés közben ne zavarja a HMR-t
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
