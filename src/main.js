import { TASK_LIST, ICONS } from './tasks/index.js';
import { sheetHTML, LEVELS } from './sheet.js';
import { InkLayer } from './ink.js';
import { Interactions } from './interact.js';
import { inject } from '@vercel/analytics';

const $ = (id) => document.getElementById(id);

const DEFAULT = {
  types: ['szamkereso', 'labirintus', 'szokereso'],
  level: 2,
  count: 4,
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
  return encodeURIComponent(JSON.stringify({ t: s.types, l: s.level, c: s.count, s: s.seed, a: s.answers ? 1 : 0, k: s.color ? 1 : 0, o: s.order === 'letter' ? 'letter' : 'num', m: s.mirror === 'shape' ? 'shape' : 'grid', f: s.side === 'left' ? 'left' : s.side === 'right' ? 'right' : 'mix', h: s.head }));
}

function decodeState() {
  try {
    let raw = new URLSearchParams(location.search).get('s') || '';
    if (!raw && location.hash.startsWith('#s=')) raw = decodeURIComponent(location.hash.slice(3));
    if (!raw) return null;
    const o = JSON.parse(raw);
    const types = Array.isArray(o.t) ? o.t.filter((id) => TASK_LIST.some((t) => t.id === id)) : DEFAULT.types;
    return {
      types: types.length ? types : [...DEFAULT.types],
      level: [1, 2, 3].includes(o.l) ? o.l : 2,
      count: [2, 4, 6, 8].includes(o.c) ? o.c : 4,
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

/* ── típuslista ──────────────────────────────────────────── */
function renderTypes() {
  const cards = TASK_LIST.map((t) => {
    const card = `<label class="type">
      <input type="checkbox" name="tasktype" value="${t.id}" ${state.types.includes(t.id) ? 'checked' : ''}>
      <span class="type__box" aria-hidden="true"></span>
      <svg class="type__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.id] || ''}</svg>
      <span><span class="type__name">${t.name}</span><span class="type__hint">${t.hint}</span></span>
    </label>`;
    if (t.id === 'tukor') {
      return card + `<div class="typeopt">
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
    </div>`;
    }
    if (t.id !== 'trail') return card;
    // a szám–betű vonal sorrendje a kártya alatt választható
    return card + `<div class="typeopt">
      <label class="typeopt__label" for="trailOrder">Szám–betű vonal sorrendje</label>
      <select id="trailOrder" class="typeopt__select" name="trailOrder">
        <option value="num">1 → A → 2 → B</option>
        <option value="letter">A → 1 → B → 2 (nehezebb)</option>
      </select>
    </div>`;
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

function updateTypeCount() {
  const n = document.querySelectorAll('input[name="tasktype"]:checked').length;
  $('typeCount').textContent = n ? `${n} kiválasztva` : 'válassz legalább egyet';
}

/* ── űrlap ⇄ állapot ─────────────────────────────────────── */
function syncForm() {
  document.querySelectorAll('input[name="tasktype"]').forEach((cb) => { cb.checked = state.types.includes(cb.value); });
  document.querySelector(`input[name="level"][value="${state.level}"]`).checked = true;
  $('count').value = String(state.count);
  $('variant').value = String(state.seed);
  $('answers').checked = state.answers;
  $('colorOn').checked = state.color !== false;
  $('fName').value = state.head.name;
  $('fDate').value = state.head.date;
  $('fGroup').value = state.head.group;
  if ($('trailOrder')) $('trailOrder').value = state.order === 'letter' ? 'letter' : 'num';
  if ($('tukorMirror')) $('tukorMirror').value = state.mirror === 'shape' ? 'shape' : 'grid';
  if ($('tukorSide')) $('tukorSide').value = state.side || 'mix';
  updateTypeCount();
}

function readForm() {
  const types = [...document.querySelectorAll('input[name="tasktype"]:checked')].map((cb) => cb.value);
  state.types = types.length ? types : [...DEFAULT.types];
  state.level = Number(document.querySelector('input[name="level"]:checked').value);
  state.count = Number($('count').value);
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
  $('pageInfo').textContent = `${pages} oldal · ${state.count} feladat · ${LEVELS[state.level]}`;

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
    types: ['sudoku', 'trail'],
    level: 2,
    count: 2,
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
  $('controls').addEventListener('change', (e) => {
    if (e.target.name === 'tasktype') {
      const checked = document.querySelectorAll('input[name="tasktype"]:checked');
      if (!checked.length) { e.target.checked = true; return; }
      updateTypeCount();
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
      state.types = picked;
      document.querySelectorAll('input[name="tasktype"]').forEach((cb) => { cb.checked = picked.includes(cb.value); });
      updateTypeCount();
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
