import { TASK_LIST, TASKS, CATEGORIES, ICONS, ensureTasksLoaded } from './tasks/index.js';
import { COUNTY_NAMES, ANATOMY_MENU, ANATOMY_IDS } from './geo.js';
import { sheetHTML, LEVELS, MAX_TASKS, MAX_PER_TYPE, taskJobs, packPages } from './sheet.js';
import { InkLayer } from './ink.js';
import { Interactions } from './interact.js';
import { esc } from './svg.js';
import { hash32, mulberry32 } from './rng.js';
import { inject } from '@vercel/analytics';

const $ = (id) => document.getElementById(id);

const REGION_MAPS = [
  { id: 'europa', optKey: 'europaMode', domId: 'euMode', urlKey: 'em', title: 'Vaktérkép (Európa)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'afrika', optKey: 'afrikaMode', domId: 'afMode', urlKey: 'afm', title: 'Vaktérkép (Afrika)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'azsia', optKey: 'azsiaMode', domId: 'asMode', urlKey: 'asm', title: 'Vaktérkép (Ázsia)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'eszak-amerika', optKey: 'eszakAmerikaMode', domId: 'naMode', urlKey: 'nam', title: 'Vaktérkép (Észak-Amerika)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'del-amerika', optKey: 'delAmerikaMode', domId: 'saMode', urlKey: 'sam', title: 'Vaktérkép (Dél-Amerika)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'oceania', optKey: 'oceaniaMode', domId: 'ocMode', urlKey: 'ocm', title: 'Vaktérkép (Óceánia)', terkepId: 'orszag-terkep', terkepLabel: 'Ország térkép' },
  { id: 'usa', optKey: 'usaMode', domId: 'usMode', urlKey: 'usm', title: 'Vaktérkép (USA)', terkepId: 'allam-terkep', terkepLabel: 'Állam térkép' },
];
const REGION_BY_ID = Object.fromEntries(REGION_MAPS.map((r) => [r.id, r]));

const DEFAULT = {
  items: [
    { id: 'szamkereso', v: 0 },
    { id: 'labirintus', v: 0 },
    { id: 'szokereso', v: 0 },
  ],
  level: 2,
  seed: 1842,
  answers: true,
  color: true,
  airy: false,
  side: 'mix',
  sideKep: 'mix',
  oraMode: 'mix',
  vakterkepMode: 'mix',
  vakterkepLayer: 'teljes',
  kozigazgatasMode: 'mix',
  kozigazgatasLayer: 'teljes',
  megyeiMode: 'mix',
  megyeiLayer: 'teljes',
  megyeiCounty: 'mix',
  termeszetMode: 'mix',
  termeszetLayer: 'teljes',
  europaTermeszetMode: 'mix',
  ...Object.fromEntries(REGION_MAPS.map((r) => [r.optKey, 'mix'])),
  budapestMode: 'mix',
  anatomiaMode: 'mix',
  anatomiaTopic: 'mix',
  head: { name: '', date: '', group: '' },
  customWords: '',
  customMsg: '',
  customImage: null,
  customImageScale: 80,
};

const CUSTOM_IMG_KEY = 'agytornasz.kep.v1';

function loadSavedImage() {
  try {
    const raw = localStorage.getItem(CUSTOM_IMG_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d?.img?.src && d.img.w > 0 && d.img.h > 0) return d;
  } catch { /* figyelmen kívül hagyjuk */ }
  return null;
}

function saveCustomImage() {
  try {
    if (!state.customImage) {
      localStorage.removeItem(CUSTOM_IMG_KEY);
      return;
    }
    localStorage.setItem(CUSTOM_IMG_KEY, JSON.stringify({
      img: state.customImage,
      scale: state.customImageScale,
    }));
  } catch { /* túl nagy kép vagy tiltott tárhely */ }
}

function loadRasterImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxSide = 900;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let src = canvas.toDataURL('image/png');
        if (src.length > 450000) {
          // nagyobb fotónál fehér alapon tömörített JPEG-re váltunk
          const flat = document.createElement('canvas');
          flat.width = w;
          flat.height = h;
          const fctx = flat.getContext('2d');
          fctx.fillStyle = '#ffffff';
          fctx.fillRect(0, 0, w, h);
          fctx.drawImage(canvas, 0, 0);
          src = flat.toDataURL('image/jpeg', 0.88);
        }
        const name = (file.name || '').replace(/\.[^.]+$/, '').replace(/[<>"'`&]/g, '').trim().slice(0, 32);
        resolve({ src, w, h, name });
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Nem sikerult betolteni a kepet'));
    };
    img.src = url;
  });
}

/* ── állapot ─────────────────────────────────────────────── */
function encodeState(s) {
  const obj = {
    i: (s.items || []).map((it) => {
      const m = typeof it.m === 'string' ? it.m.trim() : '';
      const w = typeof it.w === 'string' ? it.w.trim() : '';
      const v = Number(it.v) || 0;
      const l = [1, 2, 3].includes(Number(it.l)) ? Number(it.l) : 0;
      if (!m && !w && !l) return v ? `${it.id}~${v}` : it.id;
      const entry = { id: it.id };
      if (v) entry.v = v;
      if (l) entry.l = l;
      if (m) entry.m = m;
      if (w) entry.w = w;
      return entry;
    }),
  };

  if (s.level !== DEFAULT.level) obj.l = s.level;
  if (s.seed !== DEFAULT.seed) obj.s = s.seed;
  if (!s.answers) obj.a = 0;
  if (s.color === false) obj.k = 0;
  if (s.airy) obj.dy = 1;
  if (s.side === 'left' || s.side === 'right') obj.f = s.side;
  if (s.sideKep === 'left' || s.sideKep === 'right') obj.fk = s.sideKep;
  if (s.oraMode === 'read' || s.oraMode === 'draw') obj.om = s.oraMode === 'read' ? 'r' : 'd';
  if (s.vakterkepMode && s.vakterkepMode !== 'mix') obj.vm = s.vakterkepMode;
  if (s.vakterkepLayer && s.vakterkepLayer !== 'teljes') obj.vl = s.vakterkepLayer;
  if (s.kozigazgatasMode && s.kozigazgatasMode !== 'mix') obj.km = s.kozigazgatasMode;
  if (s.kozigazgatasLayer && s.kozigazgatasLayer !== 'teljes') obj.kl = s.kozigazgatasLayer;
  if (s.megyeiMode && s.megyeiMode !== 'mix') obj.mgm = s.megyeiMode;
  if (s.megyeiLayer && s.megyeiLayer !== 'teljes') obj.mgl = s.megyeiLayer;
  if (s.megyeiCounty && s.megyeiCounty !== 'mix') obj.mgc = s.megyeiCounty;
  if (s.termeszetMode && s.termeszetMode !== 'mix') obj.tm = s.termeszetMode;
  if (s.termeszetLayer && s.termeszetLayer !== 'teljes') obj.tl = s.termeszetLayer;
  if (s.europaTermeszetMode && s.europaTermeszetMode !== 'mix') obj.etm = s.europaTermeszetMode;
  for (const r of REGION_MAPS) {
    if (s[r.optKey] && s[r.optKey] !== 'mix') obj[r.urlKey] = s[r.optKey];
  }
  if (s.budapestMode && s.budapestMode !== 'mix') obj.bm = s.budapestMode;
  if (s.anatomiaMode && s.anatomiaMode !== 'mix') obj.am = s.anatomiaMode;
  if (s.anatomiaTopic && s.anatomiaTopic !== 'mix') obj.at = s.anatomiaTopic;

  const h = {};
  if (s.head?.name) h.name = s.head.name;
  if (s.head?.date) h.date = s.head.date;
  if (s.head?.group) h.group = s.head.group;
  if (Object.keys(h).length) obj.h = h;

  const cw = (s.customWords || '').trim();
  if (cw) obj.cw = cw;
  const cm = (s.customMsg || '').trim();
  if (cm) obj.cm = cm;

  // Kompakt, szabad szemmel nem olvasható URL-kódolás (UTF-8 → maszkolt bájtfolyam → base64url)
  return packToken(obj);
}

function toBase64Url(buf) {
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf;
}

function packToken(obj) {
  const rawJson = JSON.stringify(obj);
  const bytes = new TextEncoder().encode(rawJson);
  const salt = hash32(rawJson) & 0xff;
  const prng = mulberry32(salt + 1);
  const buf = new Uint8Array(bytes.length + 1);
  buf[0] = salt;
  for (let i = 0; i < bytes.length; i++) buf[i + 1] = bytes[i] ^ ((prng() * 256) | 0);
  return 'z' + toBase64Url(buf);
}

function parseStateToken(raw) {
  if (!raw.startsWith('z')) return JSON.parse(raw);
  const buf = fromBase64Url(raw.slice(1));
  const prng = mulberry32(buf[0] + 1);
  const plain = new Uint8Array(buf.length - 1);
  for (let i = 0; i < plain.length; i++) plain[i] = buf[i + 1] ^ ((prng() * 256) | 0);
  return JSON.parse(new TextDecoder().decode(plain));
}

async function packWorkToken(obj) {
  const fallback = packToken(obj);
  if (typeof CompressionStream !== 'function') return fallback;
  try {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    const cs = new CompressionStream('deflate-raw');
    const w = cs.writable.getWriter();
    w.write(bytes);
    w.close();
    const out = new Uint8Array(await new Response(cs.readable).arrayBuffer());
    const compressed = 'c' + toBase64Url(out);
    return compressed.length < fallback.length ? compressed : fallback;
  } catch {
    return fallback;
  }
}

async function parseWorkToken(raw) {
  if (raw.startsWith('c') && typeof DecompressionStream === 'function') {
    const bytes = fromBase64Url(raw.slice(1));
    const ds = new DecompressionStream('deflate-raw');
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    const text = await new Response(ds.readable).text();
    return JSON.parse(text);
  }
  return parseStateToken(raw);
}

function downloadJson(filename, data) {
  const payload = JSON.stringify(data, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function normalizeItems(rawItems) {
  const out = [];
  const perKind = {};
  for (const it of rawItems) {
    if (!it || !TASKS[it.id]) continue;
    const c = perKind[it.id] || 0;
    if (c >= MAX_PER_TYPE) continue;
    perKind[it.id] = c + 1;
    const norm = { id: it.id, v: Math.max(0, Math.round(Number(it.v) || 0)) };
    if ([1, 2, 3].includes(Number(it.l))) norm.l = Number(it.l);
    if (typeof it.m === 'string' && it.m.trim()) norm.m = it.m.trim().slice(0, 140);
    if (typeof it.w === 'string' && it.w.trim()) norm.w = it.w.trim().slice(0, 300);
    out.push(norm);
    if (out.length >= MAX_TASKS) break;
  }
  return out;
}

const PRESETS = {
  szunet: [
    { id: 'szamkereso', v: 0 },
    { id: 'trail', v: 0 },
    { id: 'sorozat', v: 0 },
  ],
  rajz: [
    { id: 'tukor', v: 0 },
    { id: 'tukor-kep', v: 0 },
    { id: 'ketkez', v: 0 },
    { id: 'ketkez-par', v: 0 },
  ],
  logika: [
    { id: 'sudoku-4', v: 0 },
    { id: 'sudoku', v: 0 },
    { id: 'sorozat', v: 0 },
    { id: 'jelkod', v: 0 },
  ],
  kepes: [
    { id: 'szamolj', v: 0 },
    { id: 'arnyek', v: 0 },
    { id: 'kakukk', v: 0 },
    { id: 'nonogram', v: 0 },
  ],
  rejtveny: [
    { id: 'merleg', v: 0 },
    { id: 'kereszt', v: 0 },
    { id: 'kodolt', v: 0 },
    { id: 'utvonal', v: 0 },
  ],
};

function decodeStateFromRaw(raw) {
  try {
    if (!raw) return null;
    const o = parseStateToken(raw);
    const known = (id) => Boolean(TASKS[id]);

    let items = [];
    if (Array.isArray(o.i)) {
      for (const tok of o.i) {
        if (typeof tok === 'string') {
          const [id, vStr] = tok.split('~');
          if (known(id)) items.push({ id, v: Math.max(0, Math.round(Number(vStr) || 0)) });
        } else if (tok && typeof tok === 'object' && known(tok.id)) {
          items.push({
            id: tok.id,
            v: Math.max(0, Math.round(Number(tok.v) || 0)),
            l: [1, 2, 3].includes(Number(tok.l)) ? Number(tok.l) : 0,
            m: typeof tok.m === 'string' ? tok.m.slice(0, 140) : '',
            w: typeof tok.w === 'string' ? tok.w.slice(0, 300) : '',
          });
        }
      }
      items = normalizeItems(items);
    } else {
      const counts = {};
      if (o.n && typeof o.n === 'object') {
        for (const [id, v] of Object.entries(o.n)) {
          const n = Math.round(Number(v));
          if (known(id) && Number.isFinite(n) && n > 0) counts[id] = Math.min(MAX_PER_TYPE, n);
        }
      } else if (Array.isArray(o.t)) {
        const ids = o.t.filter(known);
        const total = [2, 4, 6, 8].includes(o.c) ? o.c : 4;
        ids.forEach((id, i) => {
          counts[id] = Math.max(1, Math.floor(total / ids.length) + (i < total % ids.length ? 1 : 0));
        });
      }
      if (o.o === 'letter' && counts.trail) {
        counts['trail-letter'] = (counts['trail-letter'] || 0) + counts.trail;
        delete counts.trail;
      }
      if (o.m === 'shape' && counts.tukor) {
        counts['tukor-kep'] = (counts['tukor-kep'] || 0) + counts.tukor;
        delete counts.tukor;
      }
      for (const t of TASK_LIST) {
        const n = counts[t.id] || 0;
        const v = Math.max(0, Math.round(Number(o.v?.[t.id]) || 0));
        for (let k = 0; k < n; k++) items.push({ id: t.id, v });
      }
      items = normalizeItems(items);
    }

    if (!items.length && !Array.isArray(o.i)) items = structuredClone(DEFAULT.items);

    const legacyCw = typeof o.cw === 'string' ? o.cw.trim().slice(0, 300) : '';
    const legacyCm = typeof o.cm === 'string' ? o.cm.trim().slice(0, 140) : '';
    if (legacyCw) for (const it of items) if (it.id === 'szokereso' && !it.w) it.w = legacyCw;
    if (legacyCm) for (const it of items) if ((it.id === 'jelkod' || it.id === 'kodolt') && !it.m) it.m = legacyCm;

    const side = o.f === 'left' ? 'left' : o.f === 'right' ? 'right' : 'mix';
    const sideKep = o.fk === 'left' ? 'left' : o.fk === 'right' ? 'right' : (o.fk === 'mix' ? 'mix' : side);
    const oraMode = o.om === 'r' ? 'read' : o.om === 'd' ? 'draw' : 'mix';
    const vakterkepMode = ['valasztos', 'holvan', 'hianyzo', 'mix'].includes(o.vm) ? o.vm : 'mix';
    const vakterkepLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(o.vl) ? o.vl : 'teljes';
    const kozigazgatasMode = ['megye-nev', 'megye-terkep', 'jaras-terkep', 'mix'].includes(o.km) ? o.km : 'mix';
    const kozigazgatasLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(o.kl) ? o.kl : 'teljes';
    const megyeiMode = ['valasztos', 'holvan', 'mix'].includes(o.mgm) ? o.mgm : 'mix';
    const megyeiLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(o.mgl) ? o.mgl : 'teljes';
    const megyeiCounty = COUNTY_NAMES.includes(o.mgc) ? o.mgc : 'mix';
    const termeszetMode = ['vizrajz', 'taj-hegy', 'holvan', 'mix'].includes(o.tm) ? o.tm : 'mix';
    const termeszetLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(o.tl) ? o.tl : 'teljes';
    const europaTermeszetMode = ['vizrajz', 'domborzat', 'holvan', 'mix'].includes(o.etm) ? o.etm : 'mix';
    const regionModes = Object.fromEntries(REGION_MAPS.map((r) => {
      const val = o[r.urlKey];
      return [r.optKey, [r.terkepId, 'fovaros', 'holvan', 'mix'].includes(val) ? val : 'mix'];
    }));
    const budapestMode = ['kerulet-terkep', 'hidak', 'holvan', 'mix'].includes(o.bm) ? o.bm : 'mix';
    const anatomiaMode = ['valasztos', 'mutasd', 'mix'].includes(o.am) ? o.am : 'mix';
    const anatomiaTopic = ANATOMY_IDS.includes(o.at) ? o.at : 'mix';
    return {
      items,
      level: [1, 2, 3].includes(o.l) ? o.l : 2,
      seed: Number.isFinite(o.s) ? o.s : 1842,
      answers: o.a !== 0,
      color: o.k !== 0,
      airy: o.dy === 1,
      side,
      sideKep,
      oraMode,
      vakterkepMode,
      vakterkepLayer,
      kozigazgatasMode,
      kozigazgatasLayer,
      megyeiMode,
      megyeiLayer,
      megyeiCounty,
      termeszetMode,
      termeszetLayer,
      europaTermeszetMode,
      ...regionModes,
      budapestMode,
      anatomiaMode,
      anatomiaTopic,
      head: { name: o.h?.name || '', date: o.h?.date || '', group: o.h?.group || '' },
      customWords: '',
      customMsg: '',
      customImage: null,
      customImageScale: 80,
    };
  } catch {
    return null;
  }
}

function decodeState() {
  try {
    const params = new URLSearchParams(location.search);
    const preset = params.get('p');
    if (preset && PRESETS[preset]) {
      return { ...structuredClone(DEFAULT), items: structuredClone(PRESETS[preset]) };
    }
    let raw = params.get('s') || '';
    if (!raw && location.hash.startsWith('#s=')) raw = decodeURIComponent(location.hash.slice(3));
    return decodeStateFromRaw(raw);
  } catch {
    return null;
  }
}

async function decodeWorkParam() {
  try {
    const raw = new URLSearchParams(location.search).get('w') || '';
    if (!raw) return null;
    const w = await parseWorkToken(raw);
    if (!w || typeof w !== 'object') return null;
    return w;
  } catch {
    return null;
  }
}

const state = decodeState() || structuredClone(DEFAULT);
const isStudent = new URLSearchParams(location.search).get('m') === 'lap';
const initialWorkToken = !isStudent ? (new URLSearchParams(location.search).get('w') || '') : '';
let pendingWork = !isStudent ? await decodeWorkParam() : null;
const openedReviewWork = Boolean(pendingWork);
let reviewWorkMode = openedReviewWork;
if (pendingWork?.head && typeof pendingWork.head === 'object') {
  state.head = {
    name: String(pendingWork.head.name || '').slice(0, 48),
    date: String(pendingWork.head.date || '').slice(0, 48),
    group: String(pendingWork.head.group || '').slice(0, 48),
  };
}
if (isStudent) {
  state.answers = false;
  document.body.classList.add('student-mode');
  if ($('studentActions')) $('studentActions').hidden = false;
  if ($('inkTools') && $('studentActions')) $('studentActions').after($('inkTools'));
} else {
  const savedKep = loadSavedImage();
  if (savedKep) {
    state.customImage = savedKep.img;
    state.customImageScale = Math.max(35, Math.min(100, Number(savedKep.scale) || 80));
  }
}

/* ── panel nézet állapot ──────────────────────────────────── */
let activeTab = 'catalog';
let activeCat = 'all';
let searchQuery = '';
let refreshUndo = () => {};

function countById() {
  const map = {};
  for (const it of state.items) map[it.id] = (map[it.id] || 0) + 1;
  return map;
}

function setMobView(view) {
  const v = ['catalog', 'order', 'preview'].includes(view) ? view : 'catalog';
  const app = document.querySelector('.app');
  if (app) app.dataset.mobview = v;
  document.querySelectorAll('[data-mobview]').forEach((btn) => {
    if (!btn.classList.contains('mobtab')) return;
    const on = btn.dataset.mobview === v;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (v === 'catalog' || v === 'order') setTab(v);
  if (v === 'preview') {
    requestAnimationFrame(() => { measureBase(); fitAll(); });
  }
}

function setTab(tab) {
  activeTab = tab === 'order' ? 'order' : 'catalog';
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    const on = btn.dataset.tab === activeTab;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  $('tabCatalog').hidden = activeTab !== 'catalog';
  $('tabOrder').hidden = activeTab !== 'order';
  if ($('catalogControls')) $('catalogControls').hidden = activeTab !== 'catalog';
  if ($('orderControls')) $('orderControls').hidden = activeTab !== 'order';
  if ($('typeList')) renderCatalog();
  if ($('activeOpts')) renderActiveOpts();
}

function renderCategories() {
  $('catBar').innerHTML = CATEGORIES.map((c) =>
    `<button type="button" class="catbtn${c.id === activeCat ? ' is-on' : ''}" data-cat="${c.id}">${c.name}</button>`
  ).join('');
}

function renderCatalog() {
  const counts = countById();
  const total = state.items.length;
  const q = searchQuery.trim().toLocaleLowerCase('hu-HU');

  const filtered = TASK_LIST.filter((t) => {
    if (activeCat !== 'all' && t.cat !== activeCat) return false;
    if (q && !`${t.name} ${t.hint}`.toLocaleLowerCase('hu-HU').includes(q)) return false;
    return true;
  });

  if (!filtered.length) {
    $('typeList').innerHTML = '<div class="order__empty">Nincs a szűrésnek megfelelő játék.</div>';
    return;
  }

  $('typeList').innerHTML = filtered.map((t) => {
    const n = counts[t.id] || 0;
    const sizeLabel = t.weight > 1 ? '1 old.' : '½ old.';
    const atMax = n >= MAX_PER_TYPE || total >= MAX_TASKS;
    const inlineOpts = activeTab === 'catalog' && n > 0 ? typeOptsHTML(t.id, true) : '';
    return `<div class="typewrap${inlineOpts ? ' is-open' : ''}"><div class="typerow${n > 0 ? ' is-active' : ''}">
      <button type="button" class="typebtn" data-add="${t.id}" ${atMax ? 'disabled' : ''} title="Hozzáadás a laphoz">
        <svg class="type__icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[t.id] || ''}</svg>
        <span>
          <span class="type__name">${t.name}<span class="type__size">${sizeLabel}</span></span>
          <span class="type__hint">${t.hint}</span>
        </span>
      </button>
      <div class="typecount" role="group" aria-label="${t.name}: darabszám">
        <button type="button" class="typecount__btn" data-step="-1" data-type="${t.id}" ${n <= 0 ? 'disabled' : ''} aria-label="kevesebb">−</button>
        <span class="typecount__val" data-count="${t.id}">${n}</span>
        <button type="button" class="typecount__btn" data-step="1" data-type="${t.id}" ${atMax ? 'disabled' : ''} aria-label="több">+</button>
      </div>
    </div>${inlineOpts ? `<div class="typewrap__opts">${inlineOpts}</div>` : ''}</div>`;
  }).join('');
  syncOptValues();
}

function itemPreviewText(it) {
  const raw = (it.m || it.w || '').trim();
  if (!raw) return '';
  const short = raw.length > 16 ? `${raw.slice(0, 15)}…` : raw;
  return ` · „${short}”`;
}

function typeOptsHTML(id, inline = false) {
  const pfx = (full, short) => (inline ? short : full);
  if (id === 'ora') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="oraMode">${pfx('Analóg óra — feladat', 'Feladat')}</label>
      <select id="oraMode" class="typeopt__select" data-opt="oraMode" name="oraMode">
        <option value="mix">leolvasás + mutatórajzolás</option>
        <option value="draw">csak mutatórajzolás</option>
        <option value="read">csak óra leolvasása</option>
      </select>
    </div>`;
  }
  const mapLayerOpt = (elId, optName, label) => `<div class="typeopt">
      <label class="typeopt__label" for="${elId}">${label}</label>
      <select id="${elId}" class="typeopt__select" data-opt="${optName}" name="${elId}">
        <option value="teljes">teljes (megyehatárok + vizek)</option>
        <option value="megyek">csak ország- és megyehatárok</option>
        <option value="vizek">országhatár és vizek</option>
        <option value="hatar">csak országhatár</option>
      </select>
    </div>`;
  if (id === 'vakterkep') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="vkMode">${pfx('Vaktérkép (országos) — játékmód', 'Játékmód')}</label>
      <select id="vkMode" class="typeopt__select" data-opt="vakterkepMode" name="vkMode">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="valasztos">Település választós</option>
        <option value="holvan">Hol van? (≤ 20 km)</option>
        <option value="hianyzo">Hiányzó település</option>
      </select>
    </div>
    ${mapLayerOpt('vkLayer', 'vakterkepLayer', pfx('Vaktérkép (országos) — alaptérkép', 'Alaptérkép'))}`;
  }
  if (id === 'kozigazgatas') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="kzMode">${pfx('Vaktérkép (közigazgatás) — játékmód', 'Játékmód')}</label>
      <select id="kzMode" class="typeopt__select" data-opt="kozigazgatasMode" name="kzMode">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="megye-nev">Megye (település alapján)</option>
        <option value="megye-terkep">Megye térkép</option>
        <option value="jaras-terkep">Járás térkép</option>
      </select>
    </div>
    ${mapLayerOpt('kzLayer', 'kozigazgatasLayer', pfx('Vaktérkép (közigazgatás) — alaptérkép', 'Alaptérkép'))}`;
  }
  if (id === 'megyei') {
    const countyOpts = COUNTY_NAMES.map((c) => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
    return `<div class="typeopt">
      <label class="typeopt__label" for="mgMode">${pfx('Vaktérkép (megyei) — játékmód', 'Játékmód')}</label>
      <select id="mgMode" class="typeopt__select" data-opt="megyeiMode" name="mgMode">
        <option value="mix">felváltva (mindkét mód)</option>
        <option value="valasztos">Település választós</option>
        <option value="holvan">Hol van? (≤ 20 km)</option>
      </select>
    </div>
    <div class="typeopt">
      <label class="typeopt__label" for="mgCounty">${pfx('Vaktérkép (megyei) — megye', 'Megye')}</label>
      <select id="mgCounty" class="typeopt__select" data-opt="megyeiCounty" name="mgCounty">
        <option value="mix">váltakozó (véletlen megye)</option>
        ${countyOpts}
      </select>
    </div>
    ${mapLayerOpt('mgLayer', 'megyeiLayer', pfx('Vaktérkép (megyei) — alaptérkép', 'Alaptérkép'))}`;
  }
  if (id === 'termeszet') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="tnMode">${pfx('Vaktérkép (táj és vízrajz) — játékmód', 'Játékmód')}</label>
      <select id="tnMode" class="typeopt__select" data-opt="termeszetMode" name="tnMode">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="vizrajz">Folyók és tavak</option>
        <option value="taj-hegy">Tájegységek és hegységek</option>
        <option value="holvan">Hol van?</option>
      </select>
    </div>
    ${mapLayerOpt('tnLayer', 'termeszetLayer', pfx('Vaktérkép (táj és vízrajz) — alaptérkép', 'Alaptérkép'))}`;
  }
  if (id === 'europa-termeszet') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="etMode">${pfx('Vaktérkép (Európa táj és vízrajz) — játékmód', 'Játékmód')}</label>
      <select id="etMode" class="typeopt__select" data-opt="europaTermeszetMode" name="etMode">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="vizrajz">Folyók, tavak és tengerek</option>
        <option value="domborzat">Hegységek, síkságok és szigetek</option>
        <option value="holvan">Hol van?</option>
      </select>
    </div>`;
  }
  const reg = REGION_BY_ID[id];
  if (reg) {
    return `<div class="typeopt">
      <label class="typeopt__label" for="${reg.domId}">${pfx(`${reg.title} — játékmód`, 'Játékmód')}</label>
      <select id="${reg.domId}" class="typeopt__select" data-opt="${reg.optKey}" name="${reg.domId}">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="${reg.terkepId}">${reg.terkepLabel}</option>
        <option value="fovaros">Fővárosok</option>
        <option value="holvan">Hol van?</option>
      </select>
    </div>`;
  }
  if (id === 'budapest') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="bpMode">${pfx('Vaktérkép (Budapest) — játékmód', 'Játékmód')}</label>
      <select id="bpMode" class="typeopt__select" data-opt="budapestMode" name="bpMode">
        <option value="mix">felváltva (mind a 3 mód)</option>
        <option value="kerulet-terkep">Kerület térkép</option>
        <option value="hidak">Duna-hidak</option>
        <option value="holvan">Hol van?</option>
      </select>
    </div>`;
  }
  if (id === 'anatomia') {
    const topicOpts = ANATOMY_MENU.map(([tid, tname]) => `<option value="${esc(tid)}">${esc(tname)}</option>`).join('');
    return `<div class="typeopt">
      <label class="typeopt__label" for="anMode">${pfx('Anatómia — játékmód', 'Játékmód')}</label>
      <select id="anMode" class="typeopt__select" data-opt="anatomiaMode" name="anMode">
        <option value="mix">felváltva (mindkét mód)</option>
        <option value="valasztos">Névválasztós</option>
        <option value="mutasd">Mutasd meg!</option>
      </select>
    </div>
    <div class="typeopt">
      <label class="typeopt__label" for="anTopic">${pfx('Anatómia — témakör', 'Témakör')}</label>
      <select id="anTopic" class="typeopt__select" data-opt="anatomiaTopic" name="anTopic">
        <option value="mix">váltakozó (mind a ${ANATOMY_MENU.length} téma)</option>
        ${topicOpts}
      </select>
    </div>`;
  }
  if (id === 'tukor') {
    return `<div class="typeopt">
      <label class="typeopt__label" for="tukorSide">${pfx('Tükörrajz — megadott fél', 'Megadott fél')}</label>
      <select id="tukorSide" class="typeopt__select" data-opt="side" name="tukorSide">
        <option value="mix">felváltva (bal, jobb, bal…)</option>
        <option value="left">bal oldalon</option>
        <option value="right">jobb oldalon</option>
      </select>
    </div>`;
  }
  if (id === 'tukor-kep') {
    const hasImg = Boolean(state.customImage);
    const scale = Math.max(35, Math.min(100, Number(state.customImageScale) || 80));
    return `<div class="typeopt">
      <label class="typeopt__label" for="tukorKepSide">${pfx('Tükörkép — megadott fél', 'Megadott fél')}</label>
      <select id="tukorKepSide" class="typeopt__select" data-opt="sideKep" name="tukorKepSide">
        <option value="mix">felváltva (bal, jobb, bal…)</option>
        <option value="left">bal oldalon</option>
        <option value="right">jobb oldalon</option>
      </select>
    </div>
    <div class="typeopt typeopt--stack">
      <span class="typeopt__label">${pfx('Tükörkép — saját kép', 'Saját kép')} <span class="field__hint">raszteres kép felezve</span></span>
      <input type="file" id="tukorKepFile" accept="image/*" hidden>
      <div class="typeopt__file">
        <button type="button" class="btn btn--ghost btn--sm" id="tukorKepPick">${hasImg ? 'Másik kép…' : 'Saját kép feltöltése…'}</button>
        ${hasImg ? `<button type="button" class="btn btn--ghost btn--sm" id="tukorKepClear">Visszaállítás</button>` : ''}
        ${hasImg && state.customImage.name ? `<span class="typeopt__fname" title="${esc(state.customImage.name)}">${esc(state.customImage.name)}</span>` : ''}
      </div>
      ${hasImg ? `
        <label class="typeopt__label" for="tukorKepScale">Méret a rácson: <strong id="tukorKepScaleVal">${scale}%</strong></label>
        <input type="range" id="tukorKepScale" class="typeopt__range" min="35" max="100" step="1" value="${scale}">
      ` : ''}
    </div>`;
  }
  return '';
}

function syncOptValues() {
  if ($('oraMode')) $('oraMode').value = state.oraMode || 'mix';
  if ($('vkMode')) $('vkMode').value = state.vakterkepMode || 'mix';
  if ($('vkLayer')) $('vkLayer').value = state.vakterkepLayer || 'teljes';
  if ($('kzMode')) $('kzMode').value = state.kozigazgatasMode || 'mix';
  if ($('kzLayer')) $('kzLayer').value = state.kozigazgatasLayer || 'teljes';
  if ($('mgMode')) $('mgMode').value = state.megyeiMode || 'mix';
  if ($('mgCounty')) $('mgCounty').value = state.megyeiCounty || 'mix';
  if ($('mgLayer')) $('mgLayer').value = state.megyeiLayer || 'teljes';
  if ($('tnMode')) $('tnMode').value = state.termeszetMode || 'mix';
  if ($('tnLayer')) $('tnLayer').value = state.termeszetLayer || 'teljes';
  if ($('etMode')) $('etMode').value = state.europaTermeszetMode || 'mix';
  for (const r of REGION_MAPS) {
    if ($(r.domId)) $(r.domId).value = state[r.optKey] || 'mix';
  }
  if ($('bpMode')) $('bpMode').value = state.budapestMode || 'mix';
  if ($('anMode')) $('anMode').value = state.anatomiaMode || 'mix';
  if ($('anTopic')) $('anTopic').value = state.anatomiaTopic || 'mix';
  if ($('tukorSide')) $('tukorSide').value = state.side || 'mix';
  if ($('tukorKepSide')) $('tukorKepSide').value = state.sideKep || 'mix';
}

function renderActiveOpts() {
  const present = new Set(state.items.map((it) => it.id));
  const blocks = [];

  state.items.forEach((it, idx) => {
    if (it.id === 'szokereso') {
      blocks.push(`<div class="typeopt typeopt--stack">
        <label class="typeopt__label" for="itemWords-${idx}">${idx + 1}. Szókereső — saját szavak <span class="field__hint">elhagyható, vesszővel</span></label>
        <input type="text" id="itemWords-${idx}" class="typeopt__input" data-item-words="${idx}" value="${escHtml(it.w || '')}" placeholder="pl. alma, körte, szilva…" maxlength="300">
      </div>`);
    } else if (it.id === 'jelkod' || it.id === 'kodolt') {
      blocks.push(`<div class="typeopt typeopt--stack">
        <label class="typeopt__label" for="itemMsg-${idx}">${idx + 1}. ${TASKS[it.id].name} — saját titkos üzenet <span class="field__hint">elhagyható</span></label>
        <input type="text" id="itemMsg-${idx}" class="typeopt__input" data-item-msg="${idx}" value="${escHtml(it.m || '')}" placeholder="pl. BOLDOG SZÜLINAPOT!" maxlength="140">
      </div>`);
    }
  });
  if (activeTab === 'order') {
    for (const id of ['ora', 'vakterkep', 'kozigazgatas', 'megyei', 'termeszet', 'europa-termeszet', ...REGION_MAPS.map((r) => r.id), 'budapest', 'anatomia', 'tukor', 'tukor-kep']) {
      if (present.has(id)) blocks.push(typeOptsHTML(id, false));
    }
  }

  $('activeOpts').innerHTML = blocks.join('');
  syncOptValues();
}

function renderOrderList() {
  const total = state.items.length;
  $('orderBadge').textContent = String(total);
  if ($('mobOrderBadge')) $('mobOrderBadge').textContent = String(total);
  const kinds = new Set(state.items.map((it) => it.id)).size;
  $('typeCount').textContent = total
    ? `${kinds} típus · ${total}/${MAX_TASKS} feladat`
    : 'üres a lap';

  if (!total) {
    $('orderList').innerHTML = '<div class="order__empty">Még nincs feladat a lapon. Válassz a „Játékok” fülön!</div>';
    renderActiveOpts();
    renderSavedSets();
    return;
  }

  const indexed = state.items.map((item, idx) => ({ item, idx, task: TASKS[item.id] })).filter((x) => x.task);
  const pages = packPages(indexed, (x) => x.task.weight || 1);

  const html = [];
  pages.forEach((page, pi) => {
    const nextPage = pages[pi + 1];
    const halfGap = page.length === 1 && (page[0].task.weight || 1) <= 1 && nextPage && (nextPage[0].task.weight || 1) > 1;
    html.push(`<div class="orderpage">
      <span>${pi + 1}. oldal</span>
      ${halfGap ? '<span class="orderpage__warn">½ oldal üres</span>' : ''}
    </div>`);

    for (const { item, idx, task } of page) {
      const sizeLabel = (task.weight || 1) > 1 ? '1 oldal' : '½ oldal';
      const vLabel = item.v ? ` · #${item.v + 1}` : '';
      const preview = itemPreviewText(item);
      const atMax = total >= MAX_TASKS || (countById()[item.id] || 0) >= MAX_PER_TYPE;
      const itemLvl = [1, 2, 3].includes(Number(item.l)) ? Number(item.l) : 0;
      const lvlOpts = [
        `<option value="0"${itemLvl === 0 ? ' selected' : ''}>Alap</option>`,
        `<option value="1"${itemLvl === 1 ? ' selected' : ''}>Könnyű</option>`,
        `<option value="2"${itemLvl === 2 ? ' selected' : ''}>Közepes</option>`,
        `<option value="3"${itemLvl === 3 ? ' selected' : ''}>Nehéz</option>`,
      ].join('');
      html.push(`<div class="orderitem" data-idx="${idx}">
        <button type="button" class="orderitem__drag" data-drag-handle="${idx}" title="Húzd átrendezéshez" aria-label="${task.name} áthelyezése">⋮⋮</button>
        <span class="orderitem__no">${idx + 1}.</span>
        <div class="orderitem__info">
          <span class="orderitem__name">${task.name}</span>
          <span class="orderitem__meta">${sizeLabel}${vLabel}<span data-item-preview="${idx}">${escHtml(preview)}</span></span>
        </div>
        <div class="orderitem__acts">
          <select class="orderitem__lvl${itemLvl ? ' is-custom' : ''}" data-item-level="${idx}" title="Feladatonkénti nehézség (Alap: ${LEVELS[state.level]})" aria-label="${task.name} nehézsége">${lvlOpts}</select>
          <button type="button" class="orderitem__btn" data-item-act="up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''} title="Feljebb" aria-label="Feljebb">↑</button>
          <button type="button" class="orderitem__btn" data-item-act="down" data-idx="${idx}" ${idx >= total - 1 ? 'disabled' : ''} title="Lejjebb" aria-label="Lejjebb">↓</button>
          <button type="button" class="orderitem__btn" data-item-act="regen" data-idx="${idx}" title="Új változat ebből" aria-label="Új változat">↻</button>
          <button type="button" class="orderitem__btn" data-item-act="dup" data-idx="${idx}" ${atMax ? 'disabled' : ''} title="Még egy ilyen" aria-label="Másolás">+</button>
          <button type="button" class="orderitem__btn" data-item-act="del" data-idx="${idx}" title="Eltávolítás" aria-label="Törlés">×</button>
        </div>
      </div>`);
    }
  });

  $('orderList').innerHTML = html.join('');
  renderActiveOpts();
  renderSavedSets();
}

const TEMPLATES_KEY = 'agytornasz.templates.v1';
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function loadSavedSets() {
  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
}

function writeSavedSets(arr) {
  try { localStorage.setItem(TEMPLATES_KEY, JSON.stringify(arr.slice(0, 12))); } catch { /* tároló tiltva */ }
}

function sanitizeTemplate(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = normalizeItems(Array.isArray(raw.items) ? raw.items : []);
  if (!items.length) return null;
  const name = (typeof raw.name === 'string' ? raw.name : '').trim().slice(0, 28) || `Sablon (${items.length})`;
  const out = {
    name,
    level: [1, 2, 3].includes(Number(raw.level)) ? Number(raw.level) : 2,
    items,
  };
  if (typeof raw.airy === 'boolean') out.airy = raw.airy;
  return out;
}

function renderSavedSets(note = '') {
  const host = $('savedSets');
  if (!host) return;
  const saved = loadSavedSets();
  const canExport = saved.length > 0 || state.items.length > 0;
  const chips = saved.map((tpl, i) => `
    <span class="savedchip">
      <button type="button" class="savedchip__load" data-load-tpl="${i}" title="Összeállítás betöltése">${escHtml(tpl.name)}<small>${tpl.items.length}</small></button>
      <button type="button" class="savedchip__del" data-del-tpl="${i}" title="Törlés" aria-label="Mentett sablon törlése">×</button>
    </span>`).join('');
  host.innerHTML = `
    <div class="savedsets__top">
      <span class="savedsets__head">Mentett összeállítások</span>
      <div class="savedsets__io">
        <button type="button" class="linkbtn" id="exportSetsBtn" title="Mentett összeállítások (vagy a jelenlegi lap) exportálása JSON fájlba" ${canExport ? '' : 'disabled'}>Export</button>
        <button type="button" class="linkbtn" id="importSetsBtn" title="Összeállítás vagy diák-megoldás (.json) importálása">Import</button>
        <button type="button" class="linkbtn" id="batchWorkBtn" title="Több diák .json megoldásának egyidejű összesítése és CSV export">Osztály CSV</button>
        <input type="file" id="importSetsFile" accept="application/json,.json" multiple hidden>
      </div>
    </div>
    <div class="savedsets__form">
      <input type="text" id="saveName" class="input" placeholder="Sablon neve…" maxlength="28" aria-label="Sablon neve">
      <button type="button" class="btn btn--ghost btn--sm" id="saveTplBtn" ${state.items.length ? '' : 'disabled'}>Mentés</button>
    </div>
    ${chips ? `<div class="savedsets__list">${chips}</div>` : ''}
    ${note ? `<span class="field__hint" id="savedSetsHint">${escHtml(note)}</span>` : ''}`;
}

function renderBuilder() {
  renderCategories();
  renderCatalog();
  renderOrderList();
}

/* ── feladat-műveletek ───────────────────────────────────── */
function addItem(id) {
  if (!TASKS[id] || state.items.length >= MAX_TASKS) return;
  if ((countById()[id] || 0) >= MAX_PER_TYPE) return;
  state.items.push({ id, v: 0 });
  renderBuilder();
  render();
}

function removeLastOf(id) {
  for (let i = state.items.length - 1; i >= 0; i--) {
    if (state.items[i].id === id) {
      state.items.splice(i, 1);
      break;
    }
  }
  renderBuilder();
  render();
}

function moveItem(idx, toIdx) {
  if (idx < 0 || idx >= state.items.length || toIdx < 0 || toIdx >= state.items.length || idx === toIdx) return;
  const [moved] = state.items.splice(idx, 1);
  state.items.splice(toIdx, 0, moved);
  renderBuilder();
  render();
}

function regenItem(idx) {
  const it = state.items[idx];
  if (!it) return;
  let k = 0;
  for (let i = 0; i < idx; i++) if (state.items[i].id === it.id) k++;
  ink.strokes.delete(`${it.id}-${k}-${Number(it.v) || 0}`);
  it.v = (Number(it.v) || 0) + 1;
  renderOrderList();
  render();
}

function dupItem(idx) {
  const it = state.items[idx];
  if (!it || state.items.length >= MAX_TASKS) return;
  if ((countById()[it.id] || 0) >= MAX_PER_TYPE) return;
  const copy = { id: it.id, v: it.v };
  if ([1, 2, 3].includes(Number(it.l))) copy.l = Number(it.l);
  state.items.splice(idx + 1, 0, copy);
  renderBuilder();
  render();
}

function removeItem(idx) {
  if (idx < 0 || idx >= state.items.length) return;
  state.items.splice(idx, 1);
  renderBuilder();
  render();
}

function packOrder() {
  const out = [];
  const used = new Set();
  let slot = 0;
  for (let i = 0; i < state.items.length; i++) {
    if (used.has(i)) continue;
    const it = state.items[i];
    const w = TASKS[it.id]?.weight || 1;
    if (w > 1) {
      if (slot === 1) {
        const pairIdx = state.items.findIndex((cand, j) => j > i && !used.has(j) && (TASKS[cand.id]?.weight || 1) <= 1);
        if (pairIdx !== -1) {
          used.add(pairIdx);
          out.push(state.items[pairIdx]);
        }
      }
      used.add(i);
      out.push(it);
      slot = 0;
    } else {
      used.add(i);
      out.push(it);
      slot = (slot + 1) % 2;
    }
  }
  state.items = out;
  renderOrderList();
  render();
}

/* ── űrlap ⇄ állapot ─────────────────────────────────────── */
function syncForm() {
  renderBuilder();
  document.querySelector(`input[name="level"][value="${state.level}"]`).checked = true;
  $('variant').value = String(state.seed);
  $('answers').checked = state.answers;
  $('colorOn').checked = state.color !== false;
  if ($('airyOn')) $('airyOn').checked = Boolean(state.airy);
}

function readForm() {
  state.level = Number(document.querySelector('input[name="level"]:checked').value);
  const seed = parseInt($('variant').value, 10);
  state.seed = Number.isFinite(seed) ? Math.min(999999, Math.max(1, seed)) : 1842;
  state.answers = $('answers').checked;
  state.color = $('colorOn').checked;
  state.airy = Boolean($('airyOn')?.checked);
  if ($('oraMode')) {
    const om = $('oraMode').value;
    state.oraMode = ['read', 'draw', 'mix'].includes(om) ? om : 'mix';
  }
  if ($('vkMode')) {
    const vm = $('vkMode').value;
    state.vakterkepMode = ['valasztos', 'holvan', 'hianyzo', 'mix'].includes(vm) ? vm : 'mix';
  }
  if ($('vkLayer')) {
    const vl = $('vkLayer').value;
    state.vakterkepLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(vl) ? vl : 'teljes';
  }
  if ($('kzMode')) {
    const km = $('kzMode').value;
    state.kozigazgatasMode = ['megye-nev', 'megye-terkep', 'jaras-terkep', 'mix'].includes(km) ? km : 'mix';
  }
  if ($('kzLayer')) {
    const kl = $('kzLayer').value;
    state.kozigazgatasLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(kl) ? kl : 'teljes';
  }
  if ($('mgMode')) {
    const mm = $('mgMode').value;
    state.megyeiMode = ['valasztos', 'holvan', 'mix'].includes(mm) ? mm : 'mix';
  }
  if ($('mgCounty')) {
    const mc = $('mgCounty').value;
    state.megyeiCounty = COUNTY_NAMES.includes(mc) ? mc : 'mix';
  }
  if ($('mgLayer')) {
    const ml = $('mgLayer').value;
    state.megyeiLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(ml) ? ml : 'teljes';
  }
  if ($('tnMode')) {
    const tm = $('tnMode').value;
    state.termeszetMode = ['vizrajz', 'taj-hegy', 'holvan', 'mix'].includes(tm) ? tm : 'mix';
  }
  if ($('tnLayer')) {
    const tl = $('tnLayer').value;
    state.termeszetLayer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(tl) ? tl : 'teljes';
  }
  if ($('etMode')) {
    const em = $('etMode').value;
    state.europaTermeszetMode = ['vizrajz', 'domborzat', 'holvan', 'mix'].includes(em) ? em : 'mix';
  }
  for (const r of REGION_MAPS) {
    if ($(r.domId)) {
      const val = $(r.domId).value;
      state[r.optKey] = [r.terkepId, 'fovaros', 'holvan', 'mix'].includes(val) ? val : 'mix';
    }
  }
  if ($('bpMode')) {
    const bm = $('bpMode').value;
    state.budapestMode = ['kerulet-terkep', 'hidak', 'holvan', 'mix'].includes(bm) ? bm : 'mix';
  }
  if ($('anMode')) {
    const am = $('anMode').value;
    state.anatomiaMode = ['valasztos', 'mutasd', 'mix'].includes(am) ? am : 'mix';
  }
  if ($('anTopic')) {
    const at = $('anTopic').value;
    state.anatomiaTopic = ANATOMY_IDS.includes(at) ? at : 'mix';
  }
  if ($('tukorSide')) {
    const s1 = $('tukorSide').value;
    state.side = ['left', 'right', 'mix'].includes(s1) ? s1 : 'mix';
  }
  if ($('tukorKepSide')) {
    const s2 = $('tukorKepSide').value;
    state.sideKep = ['left', 'right', 'mix'].includes(s2) ? s2 : 'mix';
  }
  document.querySelectorAll('[data-item-words]').forEach((el) => {
    const it = state.items[Number(el.dataset.itemWords)];
    if (it) it.w = el.value.trim();
  });
  document.querySelectorAll('[data-item-msg]').forEach((el) => {
    const it = state.items[Number(el.dataset.itemMsg)];
    if (it) it.m = el.value.trim();
  });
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

let lastGenKey = null;
let initialReviewWorkKey = openedReviewWork ? '' : null;
const WORK_KEY = 'agytornasz.work.v1';
const imgTagOf = () => (state.customImage
  ? `${state.customImage.w}x${state.customImage.h}:${state.customImage.src.length}:${state.customImage.src.slice(-24)}`
  : '');
const workKeyOf = () => [
  state.level, state.seed, state.side, state.sideKep, state.oraMode,
  state.vakterkepMode, state.vakterkepLayer, state.kozigazgatasMode, state.kozigazgatasLayer,
  state.megyeiMode, state.megyeiCounty, state.megyeiLayer,
  state.termeszetMode, state.termeszetLayer, state.europaTermeszetMode, ...REGION_MAPS.map((r) => state[r.optKey]), state.budapestMode,
  state.anatomiaMode, state.anatomiaTopic,
  state.customWords, state.customMsg, imgTagOf(),
  state.items.map((it) => `${it.id}:${Number(it.v) || 0}:${Number(it.l) || 0}:${it.m || ''}:${it.w || ''}`).join(','),
].join('|');

function loadSavedWork() {
  try {
    const raw = localStorage.getItem(WORK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

let saveTimer = null;
function scheduleSaveWork() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try {
      const inter = interactions.exportState();
      const hasInk = ink.hasInk;
      if (!hasInk && !Object.keys(inter).length) {
        localStorage.removeItem(WORK_KEY);
        return;
      }
      localStorage.setItem(WORK_KEY, JSON.stringify({
        key: workKeyOf(),
        ink: Object.fromEntries(ink.strokes),
        inter,
      }));
    } catch { /* tárhely megtelt vagy tiltva */ }
  }, 150);
}

function qrUrlForState() {
  if (isStudent || !location.origin || location.origin === 'null') return '';
  return `${location.origin}${location.pathname}?s=${encodeState({ ...state, answers: true })}`;
}

function queryForState() {
  const keepW = reviewWorkMode && initialWorkToken && initialReviewWorkKey === workKeyOf()
    ? `&w=${encodeURIComponent(initialWorkToken)}`
    : '';
  return `?s=${encodeState(state)}${isStudent ? '&m=lap' : ''}${keepW}${location.hash.startsWith('#s=') ? '' : location.hash}`;
}

function buildReviewSummary() {
  const sum = interactions.getSummary();
  const whoParts = [state.head?.name, state.head?.group, state.head?.date].filter(Boolean);
  const who = whoParts.length ? whoParts.join(' · ') : 'Névtelen tanuló';
  const taskEls = [...document.querySelectorAll('#previewStage .page:not(.page--answer) .task[data-kind]')];
  const tasks = taskEls.map((el) => {
    const no = el.querySelector('.task__no')?.textContent?.trim() || '';
    const title = el.querySelector('.task__title')?.childNodes?.[0]?.textContent?.trim() || '';
    const uid = el.dataset.uid || '';
    const st = el.dataset.taskStatus || '';
    const hasInk = Boolean(uid && ink.strokes.get(uid)?.length);
    return { no, title, uid, st, hasInk };
  });
  const score = sum.total > 0
    ? `${sum.ok}/${sum.total} jó (${Math.round((sum.ok / sum.total) * 100)}%)${sum.mistakes > 0 ? ` · ${sum.mistakes} hibás` : ''}${sum.done < sum.total ? ` · ${sum.done}/${sum.total} kész` : ''}`
    : `${tasks.length} feladat (kézi áttekintés)`;
  return { who, score, sum, tasks };
}

function renderReviewBar() {
  const bar = $('reviewBar');
  if (!bar) return;
  const show = reviewWorkMode && !isStudent && taskJobs(state).length > 0;
  bar.hidden = !show;
  if (!show) return;
  const { who, score, sum, tasks } = buildReviewSummary();
  if ($('reviewWho')) $('reviewWho').textContent = who;
  if ($('reviewScore')) {
    $('reviewScore').textContent = score;
    $('reviewScore').classList.toggle('is-ok', sum.total > 0 && sum.done === sum.total && sum.mistakes === 0);
    $('reviewScore').classList.toggle('is-bad', sum.mistakes > 0);
  }
  if ($('reviewChips')) {
    $('reviewChips').innerHTML = tasks.map((t) => {
      const cls = t.st === 'ok' ? 'is-ok' : t.st === 'bad' ? 'is-bad' : (t.hasInk ? 'is-ink' : '');
      const mark = t.st === 'ok' ? '✓' : t.st === 'bad' ? '✕' : (t.hasInk ? '✎' : '—');
      return `<button type="button" class="reviewchip ${cls}" data-review-uid="${escHtml(t.uid)}"><span>${escHtml(t.no)} ${escHtml(t.title)}</span><b>${mark}</b></button>`;
    }).join('');
  }
}

function syncPrintRoot(qrUrl = qrUrlForState()) {
  $('printRoot').innerHTML = sheetHTML({ ...state, answers: isStudent ? false : state.answers, qrUrl });
  if (reviewWorkMode && !isStudent) {
    const firstHead = $('printRoot').querySelector('.page:not(.page--answer) .sheet-head');
    if (firstHead) {
      const { who, score, tasks } = buildReviewSummary();
      const box = document.createElement('div');
      box.className = 'reviewbar reviewbar--print';
      box.innerHTML = `<div class="reviewbar__top"><div class="reviewbar__meta"><span class="reviewbar__badge">Értékelő összesítő</span><span class="reviewbar__who">${escHtml(who)}</span></div><strong class="reviewbar__score">${escHtml(score)}</strong></div>`
        + `<div class="reviewbar__chips">${tasks.map((t) => {
          const cls = t.st === 'ok' ? 'is-ok' : t.st === 'bad' ? 'is-bad' : (t.hasInk ? 'is-ink' : '');
          const mark = t.st === 'ok' ? '✓' : t.st === 'bad' ? '✕' : (t.hasInk ? '✎' : '—');
          return `<span class="reviewchip ${cls}">${escHtml(t.no)} ${escHtml(t.title)} <b>${mark}</b></span>`;
        }).join('')}</div>`;
      firstHead.after(box);
    }
  }
  if (!$('printWork')?.checked && !isStudent && !reviewWorkMode) return;
  const pi = new Interactions($('printRoot'));
  pi.attach();
  pi.importState(interactions.exportState());
  for (const c of $('previewStage').querySelectorAll('.page:not(.page--answer) canvas.ink-task')) {
    const key = c.dataset.task;
    if (!key || !(ink.strokes.get(key)?.length)) continue;
    const targetBody = [...$('printRoot').querySelectorAll('.page:not(.page--answer) .task[data-uid]')].find((t) => t.dataset.uid === key)?.querySelector('.task__body');
    if (!targetBody) continue;
    const img = document.createElement('img');
    img.className = 'ink-print';
    img.src = c.toDataURL('image/png');
    img.alt = '';
    targetBody.appendChild(img);
  }
}

function render() {
  const missing = state.items
    .map((it) => it.id)
    .filter((id) => {
      const t = TASKS[id];
      return t && (typeof t.isReady === 'function' ? !t.isReady(state) : (!t.build && t.load));
    });
  if (missing.length) {
    ensureTasksLoaded(missing, state).then(() => render());
    return;
  }
  const genKey = [state.level, state.seed, state.side, state.sideKep, state.oraMode, state.vakterkepMode, state.vakterkepLayer, state.kozigazgatasMode, state.kozigazgatasLayer, state.megyeiMode, state.megyeiCounty, state.megyeiLayer, state.termeszetMode, state.termeszetLayer, state.europaTermeszetMode, ...REGION_MAPS.map((r) => state[r.optKey]), state.budapestMode, state.anatomiaMode, state.anatomiaTopic, state.customWords, state.customMsg].join('|');
  const isFirst = lastGenKey === null;
  let restoreInter = null;
  if (isFirst) {
    if (pendingWork) {
      if (pendingWork.ink && typeof pendingWork.ink === 'object') {
        ink.strokes.clear();
        for (const [k, v] of Object.entries(pendingWork.ink)) if (Array.isArray(v) && v.length) ink.strokes.set(k, v);
      }
      restoreInter = pendingWork.inter || null;
      pendingWork = null;
      if (openedReviewWork && !initialReviewWorkKey) initialReviewWorkKey = workKeyOf();
    } else {
      const saved = loadSavedWork();
      if (saved && saved.key === workKeyOf()) {
        if (saved.ink && typeof saved.ink === 'object') {
          ink.strokes.clear();
          for (const [k, v] of Object.entries(saved.ink)) if (Array.isArray(v) && v.length) ink.strokes.set(k, v);
        }
        restoreInter = saved.inter || null;
      }
    }
  } else if (genKey !== lastGenKey) {
    ink.clear();
  } else {
    restoreInter = interactions.exportState();
  }
  lastGenKey = genKey;

  const qrUrl = qrUrlForState();
  $('previewStage').innerHTML = sheetHTML({
    ...state,
    editable: !isStudent,
    headEditable: true,
    answers: isStudent ? false : state.answers,
    qrUrl,
  });

  ink.attach();
  interactions.attach();
  if (restoreInter) interactions.importState(restoreInter);
  // a #printRoot rejtve van nyomtatásig — szerkesztéskor csak töröljük a régit, nyomtatáskor épül újra
  $('printRoot').innerHTML = '';
  measureBase();
  refreshUndo();

  const pages = $('previewStage').querySelectorAll('.page').length;
  const total = taskJobs(state).length;
  $('pageInfo').textContent = total
    ? `${pages} oldal · ${total} feladat · ${LEVELS[state.level]}`
    : `nincs kiválasztott feladat · ${LEVELS[state.level]}`;
  // üres lapot ne lehessen kinyomtatni, és a megoldókulcs is értelmetlen
  const btn = $('printBtn');
  if (btn) {
    btn.disabled = total === 0;
    btn.title = total ? 'Nyomtatás / PDF' : 'Előbb válassz legalább egy feladatot';
  }
  const ansBtn = $('answers');
  if (ansBtn) {
    ansBtn.disabled = total === 0;
    ansBtn.title = total === 0 ? 'Nincs mit megoldókulcsozni' : '';
  }

  history.replaceState(null, '', queryForState());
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
  const lbl = $('zoomLabel');
  if (lbl) lbl.textContent = Math.round(zoom * 100) + '%';
  if ($('zoomOut')) $('zoomOut').disabled = zoom <= 0.41;
  if ($('zoomIn')) $('zoomIn').disabled = zoom >= 2.39;
  if ($('zoomFit')) $('zoomFit').hidden = Math.abs(zoom - 1) < 0.01;
}

function setZoom(z) {
  zoom = Math.min(2.4, Math.max(0.4, Math.round(z * 20) / 20));
  fitAll();
  requestAnimationFrame(fitAll);
}

let classBatch = [];
let activeBatchIdx = -1;

function openSingleWork(parsed) {
  if (!parsed || parsed.kind !== 'work' || typeof parsed.state !== 'string') return false;
  const decoded = decodeStateFromRaw(parsed.state);
  if (!decoded) return false;
  Object.assign(state, decoded);
  if (parsed.head && typeof parsed.head === 'object') {
    state.head = {
      name: String(parsed.head.name || '').slice(0, 48),
      date: String(parsed.head.date || '').slice(0, 48),
      group: String(parsed.head.group || '').slice(0, 48),
    };
  }
  pendingWork = { head: state.head, inter: parsed.inter || null, ink: parsed.ink || null };
  reviewWorkMode = true;
  if ($('printWork')) $('printWork').checked = true;
  lastGenKey = null;
  syncForm();
  render();
  if (!ink.active) $('inkBtn')?.click();
  return true;
}

async function evaluateWorkRecord(parsed) {
  const decoded = decodeStateFromRaw(parsed.state);
  if (!decoded) return null;
  await ensureTasksLoaded(decoded.items.map((it) => it.id), decoded);
  const head = {
    name: String(parsed.head?.name || '').slice(0, 48),
    date: String(parsed.head?.date || '').slice(0, 48),
    group: String(parsed.head?.group || '').slice(0, 48),
  };
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:0;width:794px;visibility:hidden;pointer-events:none';
  host.setAttribute('aria-hidden', 'true');
  document.body.appendChild(host);
  try {
    host.innerHTML = sheetHTML({ ...decoded, answers: false, editable: false, headEditable: false });
    const ev = new Interactions(host);
    ev.attach();
    ev.importState(parsed.inter || {});
    const sum = ev.getSummary();
    const inkMap = parsed.ink && typeof parsed.ink === 'object' ? parsed.ink : {};
    const tasks = [...host.querySelectorAll('.page:not(.page--answer) .task[data-kind]')].map((el) => {
      const uid = el.dataset.uid || '';
      const st = el.dataset.taskStatus || '';
      const title = el.querySelector('.task__title')?.childNodes?.[0]?.textContent?.trim() || el.dataset.kind || '';
      const hasInk = Boolean(uid && Array.isArray(inkMap[uid]) && inkMap[uid].length);
      const mark = st === 'ok' ? '✓' : st === 'bad' ? '✕' : (hasInk ? '✎' : '—');
      const cls = st === 'ok' ? 'is-ok' : st === 'bad' ? 'is-bad' : (hasInk ? 'is-ink' : '');
      return { title, mark, cls };
    });
    const pct = sum.total > 0 ? Math.round((sum.ok / sum.total) * 100) : null;
    return {
      raw: parsed,
      name: head.name || 'Névtelen tanuló',
      group: head.group || '',
      date: head.date || parsed.savedAt || '',
      sum,
      pct,
      tasks,
    };
  } finally {
    host.remove();
  }
}

function renderClassSummary() {
  const bar = $('classReviewBar');
  if (!bar) return;
  const show = classBatch.length > 0 && !isStudent;
  bar.hidden = !show;
  if (!show) return;
  const graded = classBatch.filter((r) => r.pct != null);
  const avg = graded.length ? Math.round(graded.reduce((s, r) => s + r.pct, 0) / graded.length) : null;
  if ($('classSummaryStats')) {
    $('classSummaryStats').textContent = avg != null
      ? `${classBatch.length} tanuló · Átlag: ${avg}%`
      : `${classBatch.length} tanuló`;
  }
  const wrap = $('classTableWrap');
  if (!wrap) return;
  wrap.innerHTML = `<table class="classtable">
    <thead><tr><th>Név</th><th>Csoport</th><th>Dátum</th><th>Eredmény</th><th>Feladatok</th><th></th></tr></thead>
    <tbody>${classBatch.map((r, i) => {
      const scoreText = r.sum.total > 0
        ? `${r.sum.ok}/${r.sum.total} (${r.pct}%)${r.sum.mistakes > 0 ? ` · ${r.sum.mistakes} hibás` : ''}`
        : 'kézi';
      const chips = r.tasks.map((t, ti) => `<span class="classchip ${t.cls}" title="${escHtml(t.title)}">${ti + 1}. ${t.mark}</span>`).join('');
      return `<tr class="${i === activeBatchIdx ? 'is-active' : ''}">
        <td><strong>${escHtml(r.name)}</strong></td>
        <td>${escHtml(r.group || '—')}</td>
        <td>${escHtml(r.date || '—')}</td>
        <td class="classtable__num">${escHtml(scoreText)}</td>
        <td><div class="classchips">${chips}</div></td>
        <td><button type="button" class="linkbtn" data-open-batch="${i}">Megnyitás</button></td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

function buildClassCsv() {
  if (!classBatch.length) return '';
  const maxTasks = Math.max(0, ...classBatch.map((r) => r.tasks.length));
  const cols = ['Név', 'Csoport', 'Dátum', 'Jó', 'Kész', 'Összesen', 'Hibás', 'Százalék (%)'];
  for (let i = 0; i < maxTasks; i++) {
    const title = classBatch.find((r) => r.tasks[i]?.title)?.tasks[i].title || `Feladat ${i + 1}`;
    cols.push(`${i + 1}. ${title}`);
  }
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [cols.map(cell).join(';')];
  for (const r of classBatch) {
    const row = [r.name, r.group, r.date, r.sum.ok, r.sum.done, r.sum.total, r.sum.mistakes, r.pct ?? ''];
    for (let i = 0; i < maxTasks; i++) row.push(r.tasks[i]?.mark || '');
    lines.push(row.map(cell).join(';'));
  }
  return '\uFEFF' + lines.join('\r\n');
}

/* ── húzással történő átrendezés a sorrendlistában ────────── */
function bindOrderDrag() {
  const list = $('orderList');
  let drag = null;

  const insertAt = (y) => {
    const rows = [...list.querySelectorAll('.orderitem')];
    for (let i = 0; i < rows.length; i++) {
      const b = rows[i].getBoundingClientRect();
      if (y <= b.top + b.height / 2) return i;
    }
    return rows.length;
  };

  const clearMarkers = () => {
    list.querySelectorAll('.orderitem').forEach((r) => r.classList.remove('is-dragging', 'is-over', 'is-over-bottom'));
  };

  list.addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-drag-handle]');
    if (!handle) return;
    e.preventDefault();
    const from = Number(handle.dataset.dragHandle);
    const row = handle.closest('.orderitem');
    if (!row) return;
    try { handle.setPointerCapture(e.pointerId); } catch { /* szintetikus */ }
    drag = { from, pos: from, handle };
    row.classList.add('is-dragging');
  });

  list.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const pos = insertAt(e.clientY);
    drag.pos = pos;
    const rows = [...list.querySelectorAll('.orderitem')];
    const active = pos !== drag.from && pos !== drag.from + 1;
    rows.forEach((r, i) => {
      r.classList.toggle('is-over', active && i === pos);
      r.classList.toggle('is-over-bottom', active && pos === rows.length && i === rows.length - 1);
    });
  });

  const finish = () => {
    if (!drag) return;
    const { from, pos } = drag;
    drag = null;
    clearMarkers();
    const to = pos > from ? pos - 1 : pos;
    if (to !== from) moveItem(from, to);
  };

  list.addEventListener('pointerup', finish);
  list.addEventListener('pointercancel', finish);
}

/* ── események ───────────────────────────────────────────── */
function bind() {
  bindOrderDrag();

  $('controls').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-tab]');
    if (tab) { setTab(tab.dataset.tab); setMobView(tab.dataset.tab); return; }

    const cat = e.target.closest('[data-cat]');
    if (cat) { activeCat = cat.dataset.cat; renderCategories(); renderCatalog(); return; }

    const add = e.target.closest('[data-add]');
    if (add) { addItem(add.dataset.add); return; }

    const step = e.target.closest('[data-step]');
    if (step) {
      const id = step.dataset.type;
      if (Number(step.dataset.step) > 0) addItem(id);
      else removeLastOf(id);
      return;
    }

    const act = e.target.closest('[data-item-act]');
    if (act) {
      const idx = Number(act.dataset.idx);
      const op = act.dataset.itemAct;
      if (op === 'up') moveItem(idx, idx - 1);
      else if (op === 'down') moveItem(idx, idx + 1);
      else if (op === 'regen') regenItem(idx);
      else if (op === 'dup') dupItem(idx);
      else if (op === 'del') removeItem(idx);
      return;
    }

    if (e.target.id === 'saveTplBtn') {
      if (!state.items.length) return;
      const name = ($('saveName')?.value || '').trim() || `Lap (${state.items.length} feladat)`;
      const next = [{ name: name.slice(0, 28), level: state.level, airy: Boolean(state.airy), items: structuredClone(state.items) }, ...loadSavedSets().filter((x) => x.name !== name)];
      writeSavedSets(next);
      renderSavedSets();
      return;
    }

    const loadTpl = e.target.closest('[data-load-tpl]');
    if (loadTpl) {
      const tpl = loadSavedSets()[Number(loadTpl.dataset.loadTpl)];
      if (!tpl) return;
      ink.clear();
      state.items = normalizeItems(tpl.items);
      if ([1, 2, 3].includes(Number(tpl.level))) state.level = Number(tpl.level);
      if (typeof tpl.airy === 'boolean') state.airy = tpl.airy;
      syncForm();
      render();
      return;
    }

    if (e.target.id === 'exportSetsBtn') {
      const saved = loadSavedSets();
      const sets = saved.length
        ? saved
        : (state.items.length ? [{ name: 'Jelenlegi lap', level: state.level, airy: Boolean(state.airy), items: structuredClone(state.items) }] : []);
      if (!sets.length) return;
      downloadJson('agytornasz-osszeallitasok.json', { app: 'agytornasz', v: 1, exportedAt: new Date().toISOString().slice(0, 10), sets });
      renderSavedSets(`${sets.length} összeállítás exportálva.`);
      return;
    }

    if (e.target.id === 'importSetsBtn' || e.target.id === 'batchWorkBtn') {
      const inp = $('importSetsFile');
      if (inp) {
        inp.dataset.mode = e.target.id === 'batchWorkBtn' ? 'batch' : '';
        inp.click();
      }
      return;
    }

    if (e.target.id === 'tukorKepPick') {
      $('tukorKepFile')?.click();
      return;
    }

    if (e.target.id === 'tukorKepClear') {
      state.customImage = null;
      saveCustomImage();
      renderBuilder();
      render();
      return;
    }

    const delTpl = e.target.closest('[data-del-tpl]');
    if (delTpl) {
      const idx = Number(delTpl.dataset.delTpl);
      const arr = loadSavedSets();
      arr.splice(idx, 1);
      writeSavedSets(arr);
      renderSavedSets();
    }
  });

  $('controls').addEventListener('change', async (e) => {
    if (e.target.id === 'typeSearch' || e.target.id === 'saveName' || e.target.id === 'tukorKepScale') return;
    if (e.target.id === 'importSetsFile') {
      const files = [...(e.target.files || [])];
      const forceBatch = e.target.dataset.mode === 'batch' || e.target.dataset.mode === 'append';
      const appendBatch = e.target.dataset.mode === 'append';
      e.target.dataset.mode = '';
      e.target.value = '';
      if (!files.length) return;
      try {
        const parsedFiles = [];
        for (const f of files) {
          try {
            parsedFiles.push(JSON.parse(await f.text()));
          } catch { /* hibás fájl kihagyása */ }
        }
        if (!parsedFiles.length) {
          renderSavedSets('Érvénytelen vagy hibás JSON fájl.');
          return;
        }
        const workFiles = parsedFiles.filter((p) => p?.kind === 'work' && typeof p.state === 'string');
        if (workFiles.length > 1 || (forceBatch && workFiles.length >= 1)) {
          const rows = [];
          for (const wf of workFiles) {
            const ev = await evaluateWorkRecord(wf);
            if (ev) rows.push(ev);
          }
          if (!rows.length) {
            renderSavedSets('Nem található érvényes diák-megoldás.');
            return;
          }
          classBatch = appendBatch ? [...classBatch, ...rows] : rows;
          classBatch.sort((a, b) => a.name.localeCompare(b.name, 'hu'));
          activeBatchIdx = 0;
          openSingleWork(classBatch[0].raw);
          renderClassSummary();
          renderSavedSets(`${classBatch.length} diák megoldása összesítve.`);
          return;
        }
        const parsed = parsedFiles[0];
        if (parsed?.kind === 'work' && typeof parsed.state === 'string') {
          if (!openSingleWork(parsed)) {
            renderSavedSets('Érvénytelen diák-megoldás fájl.');
            return;
          }
          const who = state.head.name || state.head.group || 'tanuló';
          renderSavedSets(`Megoldás betöltve (${who}).`);
          return;
        }
        const rawList = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.sets) ? parsed.sets : [parsed];
        const imported = rawList.map(sanitizeTemplate).filter(Boolean);
        if (!imported.length) {
          renderSavedSets('Nem található érvényes összeállítás a fájlban.');
          return;
        }
        const byName = new Set(imported.map((x) => x.name));
        const merged = [...imported, ...loadSavedSets().filter((x) => !byName.has(x.name))];
        writeSavedSets(merged);
        if (!state.items.length || imported.length === 1) {
          const first = imported[0];
          ink.clear();
          state.items = normalizeItems(first.items);
          state.level = first.level;
          if (typeof first.airy === 'boolean') state.airy = first.airy;
          syncForm();
          render();
        }
        renderSavedSets(`${imported.length} összeállítás importálva.`);
      } catch {
        renderSavedSets('Érvénytelen vagy hibás JSON fájl.');
      }
      return;
    }
    if (e.target.id === 'tukorKepFile') {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        state.customImage = await loadRasterImage(file);
        saveCustomImage();
        renderBuilder();
        render();
      } catch { /* hibás képfájl esetén marad a jelenlegi */ }
      return;
    }
    if (e.target.dataset?.itemLevel != null) {
      const idx = Number(e.target.dataset.itemLevel);
      const it = state.items[idx];
      if (!it) return;
      const lvl = Number(e.target.value);
      if ([1, 2, 3].includes(lvl)) it.l = lvl;
      else delete it.l;
      e.target.classList.toggle('is-custom', Boolean(it.l));
      render();
      return;
    }
    if (e.target.id === 'printWork') { syncPrintRoot(); return; }
    readForm();
    render();
  });

  $('sheetBar')?.addEventListener('change', () => {
    readForm();
    render();
  });

  let t = null;
  $('controls').addEventListener('input', (e) => {
    if (e.target.id === 'typeSearch') {
      searchQuery = e.target.value;
      renderCatalog();
      return;
    }
    if (e.target.id === 'tukorKepScale') {
      state.customImageScale = Math.max(35, Math.min(100, Number(e.target.value) || 80));
      if ($('tukorKepScaleVal')) $('tukorKepScaleVal').textContent = `${state.customImageScale}%`;
      saveCustomImage();
      render();
      return;
    }
    if (e.target.id === 'saveName') return;
    if (e.target.tagName !== 'INPUT' || e.target.type !== 'text') return;
    clearTimeout(t);
    t = setTimeout(() => {
      readForm();
      const idx = e.target.dataset.itemMsg ?? e.target.dataset.itemWords;
      if (idx != null) {
        const it = state.items[Number(idx)];
        const prev = document.querySelector(`[data-item-preview="${idx}"]`);
        if (it && prev) prev.textContent = itemPreviewText(it);
      }
      render();
    }, 220);
  });

  document.querySelectorAll('[data-types]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.dataset.types;
      const ids = TASK_LIST.map((x) => x.id);
      const picked =
        mode === 'all' ? ids.slice(0, MAX_TASKS) :
        mode === 'random' ? [...ids].sort(() => Math.random() - 0.5).slice(0, 3) :
        [];
      state.items = picked.map((id) => ({ id, v: 0 }));
      renderBuilder();
      readForm();
      render();
    });
  });

  $('shuffleOrder').addEventListener('click', () => {
    for (let i = state.items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [state.items[i], state.items[j]] = [state.items[j], state.items[i]];
    }
    renderOrderList();
    render();
  });

  $('packOrder').addEventListener('click', packOrder);

  // gyors műveletek közvetlenül a jobb oldali előnézetből
  $('previewStage').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-task-act]');
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const op = btn.dataset.taskAct;
    if (op === 'up') moveItem(idx, idx - 1);
    else if (op === 'down') moveItem(idx, idx + 1);
    else if (op === 'regen') regenItem(idx);
    else if (op === 'del') removeItem(idx);
  });

  // a lap fejlécének közvetlen helybeni kitöltése (újrarenderelés nélkül)
  $('previewStage').addEventListener('input', (e) => {
    const inp = e.target.closest('[data-head]');
    if (!inp) return;
    const key = inp.dataset.head;
    const val = inp.value;
    state.head[key] = val.trim();
    if (key === 'name' && state.head.name) {
      document.querySelectorAll('#previewStage input[data-head="name"]').forEach((el) => el.classList.remove('is-missing'));
    }
    document.querySelectorAll(`#previewStage input[data-head="${key}"]`).forEach((el) => {
      if (el !== inp) el.value = val;
    });
    document.querySelectorAll(`[data-head-out="${key}"]`).forEach((el) => {
      el.textContent = state.head[key];
    });
    renderReviewBar();
    scheduleSaveWork();
    history.replaceState(null, '', queryForState());
  });

  $('reroll').addEventListener('click', () => {
    state.seed = Math.floor(Math.random() * 9000) + 1000;
    $('variant').value = String(state.seed);
    render();
  });

  $('variant').addEventListener('change', () => { readForm(); render(); });

  document.querySelectorAll('.mobtab[data-mobview]').forEach((btn) => {
    btn.addEventListener('click', () => setMobView(btn.dataset.mobview));
  });

  const doPrint = () => { syncPrintRoot(); window.print(); };
  $('printBtn')?.addEventListener('click', doPrint);

  const fallbackCopy = (text) => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    return ok;
  };
  const copyWithFeedback = async (btn, url) => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      copied = fallbackCopy(url);
    }
    if (copied) {
      const old = btn.textContent;
      btn.textContent = 'Vágólapon';
      setTimeout(() => { btn.textContent = old; }, 1800);
    } else {
      window.prompt('Másold ki a linket:', url);
      if (!isStudent && $('printHint')) {
        $('printHint').textContent = 'A böngésző tiltotta a vágólapot — a link a felugró mezőből másolható.';
      }
    }
  };
  $('copyLink').addEventListener('click', () =>
    copyWithFeedback($('copyLink'), location.origin + location.pathname + '?s=' + encodeState(state))
  );
  $('copyStudentLink')?.addEventListener('click', () =>
    copyWithFeedback($('copyStudentLink'), location.origin + location.pathname + '?s=' + encodeState({ ...state, answers: false }) + '&m=lap')
  );

  // diák megoldásának exportálása / megosztása tanári ellenőrzésre
  const buildWorkPayload = () => {
    const inter = interactions.exportState();
    const inkObj = {};
    for (const [k, v] of ink.strokes) if (Array.isArray(v) && v.length) inkObj[k] = v;
    const out = {};
    if (state.head?.name || state.head?.date || state.head?.group) out.head = state.head;
    if (Object.keys(inter).length) out.inter = inter;
    if (Object.keys(inkObj).length) out.ink = inkObj;
    return out;
  };
  const workFileName = () => {
    const raw = (state.head?.name || state.head?.group || 'diak')
      .toLocaleLowerCase('hu-HU')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `${raw || 'diak'}-megoldas.json`;
  };
  const downloadWorkFile = () => {
    const w = buildWorkPayload();
    downloadJson(workFileName(), {
      app: 'agytornasz',
      kind: 'work',
      v: 1,
      savedAt: new Date().toISOString().slice(0, 10),
      summary: interactions.getSummary(),
      state: encodeState({ ...state, answers: true }),
      head: state.head,
      inter: w.inter || {},
      ink: w.ink || {},
    });
  };
  let warnedNoNameUntil = 0;
  const checkStudentNameReady = (btn) => {
    if (!isStudent || (state.head?.name || '').trim()) return true;
    if (Date.now() < warnedNoNameUntil) {
      warnedNoNameUntil = 0;
      return true;
    }
    warnedNoNameUntil = Date.now() + 6000;
    const nameInp = document.querySelector('#previewStage input[data-head="name"]');
    if (nameInp) {
      nameInp.classList.add('is-missing');
      nameInp.scrollIntoView({ block: 'center', behavior: 'smooth' });
      nameInp.focus({ preventScroll: true });
    }
    if (btn) {
      const old = btn.textContent;
      btn.textContent = 'Írd be a neved!';
      setTimeout(() => { if (btn.textContent === 'Írd be a neved!') btn.textContent = old; }, 2400);
    }
    return false;
  };
  $('exportWorkBtn')?.addEventListener('click', () => {
    const btn = $('exportWorkBtn');
    if (!checkStudentNameReady(btn)) return;
    downloadWorkFile();
    const old = btn.textContent;
    btn.textContent = 'Letöltve';
    setTimeout(() => { btn.textContent = old; }, 1800);
  });
  $('copyWorkLinkBtn')?.addEventListener('click', async () => {
    const btn = $('copyWorkLinkBtn');
    if (!checkStudentNameReady(btn)) return;
    const w = buildWorkPayload();
    const token = await packWorkToken(w);
    const url = `${location.origin}${location.pathname}?s=${encodeState({ ...state, answers: true })}&w=${token}`;
    if (url.length > 12000) {
      downloadWorkFile();
      const old = btn.textContent;
      btn.textContent = 'Fájl letöltve';
      setTimeout(() => { btn.textContent = old; }, 2000);
      return;
    }
    copyWithFeedback(btn, url);
  });

  $('reviewBatchBtn')?.addEventListener('click', () => {
    const inp = $('importSetsFile');
    if (inp) { inp.dataset.mode = 'batch'; inp.click(); }
  });
  $('classAddMoreBtn')?.addEventListener('click', () => {
    const inp = $('importSetsFile');
    if (inp) { inp.dataset.mode = 'append'; inp.click(); }
  });
  $('classCloseBtn')?.addEventListener('click', () => {
    classBatch = [];
    activeBatchIdx = -1;
    renderClassSummary();
  });
  $('classCsvBtn')?.addEventListener('click', () => {
    const csv = buildClassCsv();
    if (!csv) return;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `osztaly-osszesito-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  $('classTableWrap')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-batch]');
    if (!btn) return;
    const idx = Number(btn.dataset.openBatch);
    const rec = classBatch[idx];
    if (!rec) return;
    activeBatchIdx = idx;
    openSingleWork(rec.raw);
    renderClassSummary();
  });

  // nagyítás
  $('zoomIn').addEventListener('click', () => setZoom(zoom + 0.2));
  $('zoomOut').addEventListener('click', () => setZoom(zoom - 0.2));
  $('zoomFit').addEventListener('click', () => setZoom(1));

  // érintőképernyős rajz mód
  const setInkMode = (on) => {
    const active = ink.setActive(on);
    interactions.setActive(active);
    $('inkBtn').setAttribute('aria-pressed', active ? 'true' : 'false');
    $('inkBtn').classList.toggle('is-on', active);
    document.querySelector('.preview').classList.toggle('ink-on', active);
    $('inkTools').hidden = !active;
    refreshUndo();
  };
  $('inkBtn').addEventListener('click', () => setInkMode(!ink.active));
  refreshUndo = () => {
    const hasInter = Object.keys(interactions.exportState()).length > 0;
    $('inkUndo').disabled = !interactions.hasUndo;
    $('inkClear').disabled = !(ink.hasInk || interactions.hasUndo || hasInter);
    const prog = $('workProgress');
    if (prog) {
      const sum = interactions.getSummary();
      const show = (ink.active || isStudent) && sum.total > 0;
      prog.hidden = !show;
      if (show) {
        const pct = Math.round((sum.done / sum.total) * 100);
        if ($('workProgFill')) $('workProgFill').style.width = `${pct}%`;
        prog.classList.toggle('is-ok', sum.done === sum.total && sum.mistakes === 0);
        prog.classList.toggle('is-bad', sum.mistakes > 0);
        let txt = `${sum.done}/${sum.total} kész`;
        if (sum.done === sum.total && sum.mistakes === 0) txt = `Minden kész (${sum.ok}/${sum.total})`;
        else if (sum.mistakes > 0) txt += ` · ${sum.mistakes} hibás`;
        if ($('workProgText')) $('workProgText').textContent = txt;
      }
    }
    renderReviewBar();
  };
  const onWorkChange = () => { refreshUndo(); scheduleSaveWork(); };
  $('reviewClose')?.addEventListener('click', () => {
    reviewWorkMode = false;
    renderReviewBar();
  });
  $('reviewChips')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-review-uid]');
    const uid = btn?.dataset.reviewUid;
    if (!uid) return;
    const taskEl = [...document.querySelectorAll('#previewStage .page:not(.page--answer) .task[data-uid]')].find((el) => el.dataset.uid === uid);
    taskEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  interactions.onChange = onWorkChange;
  ink.onStroke = (idx, stroke) => {
    interactions.pushUndo(() => ink.removeStroke(idx, stroke));
    onWorkChange();
  };
  $('inkUndo').addEventListener('click', () => { interactions.undo(); onWorkChange(); });
  $('inkClear').addEventListener('click', () => {
    ink.clear();
    interactions.reset();
    reviewWorkMode = false;
    try { localStorage.removeItem(WORK_KEY); } catch { /* tiltva */ }
    $('printRoot').innerHTML = '';
    refreshUndo();
  });
  ink.onChange = onWorkChange;
  if (isStudent || openedReviewWork) setInkMode(true);
  if (openedReviewWork) {
    if ($('printWork')) $('printWork').checked = true;
    scheduleSaveWork();
  }
  refreshUndo();

  let rid = null;
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(rid);
    rid = requestAnimationFrame(() => { measureBase(); fitAll(); });
  });
  ro.observe(document.querySelector('.page-stack'));
  window.addEventListener('resize', () => { measureBase(); fitAll(); });

  window.addEventListener('beforeprint', () => { syncPrintRoot(); fitAll(); });
}

/* ── indítás ─────────────────────────────────────────────── */
await ensureTasksLoaded(state.items.map((it) => it.id), state);
setTab('catalog');
syncForm();
render();
bind();

// anonim, süti nélküli látogatottság-mérés — csak a Vercel által kiszolgált buildben
if (import.meta.env.PROD) inject();

// offline működés (PWA): csak éles buildben, hogy fejlesztés közben ne zavarja a HMR-t
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
