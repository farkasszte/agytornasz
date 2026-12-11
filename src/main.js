import { TASK_LIST, ICONS } from './tasks/index.js';
import { sheetHTML, LEVELS } from './sheet.js';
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
  order: 'num',
  mirror: 'grid',
  side: 'mix',
  head: { name: '', date: '', group: '' },
};

/* ── állapot ─────────────────────────────────────────────── */
function encodeState(s) {
  const n = {};
  for (const [id, v] of Object.entries(s.counts || {})) if (v > 0) n[id] = v;
  const v = {};
  for (const [id, n2] of Object.entries(s.variants || {})) if (n2) v[id] = n2;
  return encodeURIComponent(JSON.stringify({
    n, v, l: s.level, s: s.seed, a: s.answers ? 1 : 0, k: s.color ? 1 : 0,
    o: s.order === 'letter' ? 'letter' : 'num',
    m: s.mirror === 'shape' ? 'shape' : 'grid',
    f: s.side === 'left' ? 'left' : s.side === 'right' ? 'right' : 'mix',
    h: s.head,
  }));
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
    if (!Object.keys(counts).length) Object.assign(counts, DEFAULT.counts);
    const variants = {};
    if (o.v && typeof o.v === 'object') {
      for (const [id, v] of Object.entries(o.v)) {
        const n = Math.round(Number(v));
        if (known(id) && Number.isFinite(n) && n > 0) variants[id] = n;
      }
    }
    return {
      counts,
      variants,
      level: [1, 2, 3].includes(o.l) ? o.l : 2,
      seed: Number.isFinite(o.s) ? o.s : 1842,
      answers: o.a !== 0,
      color: o.k !== 0,
      order: o.o === 'letter' ? 'letter' : 'num',
      mirror: o.m === 'shape' ? 'shape' : 'grid',
      side: o.f === 'left' ? 'left' : o.f === 'right' ? 'right' : 'mix',
      head: { name: o.h?.name || '', date: o.h?.date || '', group: o.h?.group || '' },
    };
  } catch {
    return null;
  }
}

const state = decodeState() || structuredClone(DEFAULT);

/* ── típuslista típusonkénti darabszámmal ────────────────── */
const MAX_PER_TYPE = 10;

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
        <button type="button" class="typecount__regen" data-regen="${t.id}" title="Új változat ebből a típusból" aria-label="újragenerálás">↻</button>
      </div>
    </div>`;
    if (t.id === 'tukor') {
      return `<div class="typewrap">${card}<div class="typeopt">
      <label class="typeopt__label" for="tukorMirror">Tükörrajz változata</label>
      <select id="tukorMirror" class="typeopt__select" name="tukorMirror">
        <option value="grid">négyzetek tükrözése</option>
        <option value="shape">fél kép kiegészítése (kész ikonok: ház, állat, virág…)</option>
      </select>
      <label class="typeopt__label" for="tukorSide">A megadott fél helye</label>
      <select id="tukorSide" class="typeopt__select" name="tukorSide">
        <option value="mix">felváltva (bal, jobb, bal…)</option>
        <option value="left">bal oldalon</option>
        <option value="right">jobb oldalon</option>
      </select>
    </div></div>`;
    }
    if (t.id !== 'trail') return `<div class="typewrap">${card}</div>`;
    return `<div class="typewrap">${card}<div class="typeopt">
      <label class="typeopt__label" for="trailOrder">Szám–betű vonal sorrendje</label>
      <select id="trailOrder" class="typeopt__select" name="trailOrder">
        <option value="num">1 → A → 2 → B</option>
        <option value="letter">A → 1 → B → 2 (nehezebb)</option>
      </select>
    </div></div>`;
  });
  $('typeList').innerHTML = cards.join('');
  const sel = $('trailOrder');
  if (sel) sel.value = state.order === 'letter' ? 'letter' : 'num';
  const msel = $('tukorMirror');
  if (msel) msel.value = state.mirror === 'shape' ? 'shape' : 'grid';
  const ssel = $('tukorSide');
  if (ssel) ssel.value = state.side || 'mix';
  updateTypeCount();
}

function totalTasks() {
  return TASK_LIST.reduce((sum, t) => sum + (state.counts[t.id] || 0), 0);
}

function updateTypeCount() {
  const total = totalTasks();
  const kinds = TASK_LIST.filter((t) => (state.counts[t.id] || 0) > 0).length;
  $('typeCount').textContent = total
    ? `${kinds} típus · ${total} feladat`
    : 'válassz legalább egyet';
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
  if (minus) minus.disabled = v <= 0;
  if (plus) plus.disabled = v >= MAX_PER_TYPE;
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
  if ($('trailOrder')) $('trailOrder').value = state.order === 'letter' ? 'letter' : 'num';
  if ($('tukorMirror')) $('tukorMirror').value = state.mirror === 'shape' ? 'shape' : 'grid';
  if ($('tukorSide')) $('tukorSide').value = state.side || 'mix';
}

function readForm() {
  state.level = Number(document.querySelector('input[name="level"]:checked').value);
  const seed = parseInt($('variant').value, 10);
  state.seed = Number.isFinite(seed) ? Math.min(999999, Math.max(1, seed)) : 1842;
  state.answers = $('answers').checked;
  state.color = $('colorOn').checked;
  state.order = $('trailOrder')?.value === 'letter' ? 'letter' : 'num';
  state.mirror = $('tukorMirror')?.value === 'shape' ? 'shape' : 'grid';
  state.side = ['left', 'right', 'mix'].includes($('tukorSide')?.value) ? $('tukorSide').value : 'mix';
  state.head = { name: $('fName').value.trim(), date: $('fDate').value.trim(), group: $('fGroup').value.trim() };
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

  const pages = $('previewStage').querySelectorAll('.page').length;
  const total = totalTasks();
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
        [];
      for (const id of TASK_LIST.map((x) => x.id)) {
        if (picked.includes(id)) state.counts[id] = 1;
        else delete state.counts[id];
      }
      if (!picked.length) state.counts[TASK_LIST[0].id] = 1;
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
  $('inkUndo').addEventListener('click', () => ink.undo());
  $('inkClear').addEventListener('click', () => ink.clear());
  ink.onChange = (l) => {
    $('inkUndo').disabled = !l.hasInk;
    $('inkClear').disabled = !l.hasInk;
  };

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
renderTypes();
syncForm();
renderHero();
render();
bind();

// anonim, süti nélküli látogatottság-mérés — csak a Vercel által kiszolgált buildben
if (import.meta.env.PROD) inject();
