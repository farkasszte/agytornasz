/* Belső konzisztencia-tesztek: a kirajzolt SVG-ből visszaolvasva
   ellenőrzi, hogy a rejtvény tényleg megoldható / helyes. */
import { TASK_LIST, ensureTasksLoaded } from '../src/tasks/index.js';
import { Rng } from '../src/rng.js';
import { ICONS, SIL_SAME } from '../src/icons.js';
import { pathCrossings } from '../src/route.js';
import { FAMILY_KEYS } from '../src/tasks/ketkez.js';
import { buildSheet, sheetHTML, packPages } from '../src/sheet.js';
import { solve as solveNonogram } from '../src/tasks/nonogram.js';
import { solutions as countKereszt } from '../src/tasks/kereszt.js';
import { solveMagic } from '../src/tasks/buvos.js';
import { solvePairing } from '../src/tasks/nyomozas.js';
import { solveMap } from '../src/tasks/terkep.js';
import { findPatternMatches } from '../src/tasks/szinminta.js';
import { solveShikaku } from '../src/tasks/shikaku.js';
import { HU_LAKES, HU_RIVERS } from '../src/data/hu-map.js';
import { HU_NATURE_RIVERS, HU_NATURE_LAKES, HU_LANDSCAPES } from '../src/data/hu-nature.js';
import { EU_RIVERS, EU_LAKES, EU_SEAS, EU_LANDFORMS } from '../src/data/eu-nature.js';
import { EU_COUNTRIES } from '../src/data/eu-map.js';
import { AF_ITEMS } from '../src/data/af-map.js';
import { AS_ITEMS } from '../src/data/as-map.js';
import { NA_ITEMS } from '../src/data/na-map.js';
import { SA_ITEMS } from '../src/data/sa-map.js';
import { OC_ITEMS } from '../src/data/oc-map.js';
import { US_ITEMS } from '../src/data/us-map.js';
import { BP_DISTRICTS, BP_BRIDGES } from '../src/data/bp-map.js';
import { HU_DISTRICTS, HU_COUNTY_SETTLEMENTS } from '../src/data/hu-admin.js';
import { COUNTY_NAMES } from '../src/tasks/megyei.js';
import { ANATOMY_TOPIC_IDS } from '../src/data/anat-meta.js';
import { validCubeViews } from '../src/tasks/kocka.js';
import { unfoldHoles } from '../src/tasks/hajtogatas.js';
import { qrMatrix, qrSVG } from '../src/qr.js';

await ensureTasksLoaded(TASK_LIST.map((t) => t.id));

const task = (id) => TASK_LIST.find((t) => t.id === id);

/* SVG-útvonal mintavételezése (M/L/C): a metszésvizsgálathoz pontlánc kell. */
function samplePath(d) {
  const toks = d.match(/[MLC]|-?[\d.]+/g) || [];
  const pts = [];
  let cur = null;
  for (let i = 0; i < toks.length;) {
    const t = toks[i++];
    if (t === 'M' || t === 'L') {
      cur = { x: Number(toks[i++]), y: Number(toks[i++]) };
      pts.push(cur);
    } else if (t === 'C') {
      const c1 = { x: Number(toks[i++]), y: Number(toks[i++]) };
      const c2 = { x: Number(toks[i++]), y: Number(toks[i++]) };
      const e = { x: Number(toks[i++]), y: Number(toks[i++]) };
      for (let s = 1; s <= 16; s++) {
        const u = s / 16, v = 1 - u;
        pts.push({
          x: v * v * v * cur.x + 3 * v * v * u * c1.x + 3 * v * u * u * c2.x + u * u * u * e.x,
          y: v * v * v * cur.y + 3 * v * v * u * c1.y + 3 * v * u * u * c2.y + u * u * u * e.y,
        });
      }
      cur = e;
    } else {
      i++;
    }
  }
  return pts;
}

function texts(html) {
  const out = [];
  const re = /<text([^>]*)>([^<]*)<\/text>/g;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1];
    const get = (k) => (attrs.match(new RegExp(k + '="([^"]*)"')) || [])[1];
    out.push({ x: Number(get('x')), y: Number(get('y')), fill: get('fill'), s: m[2] });
  }
  return out;
}

function gridFrom(html, side, gx, gy, n, onlyX) {
  const cells = texts(html).filter((t) => (onlyX == null || t.x < onlyX) && t.x >= gx - 1 && t.y >= gy - 1);
  const cell = side / n;
  const g = Array.from({ length: n }, () => Array(n).fill(null));
  for (const t of cells) {
    const c = Math.floor((t.x - gx) / cell);
    const r = Math.floor((t.y - gy) / cell);
    if (r >= 0 && r < n && c >= 0 && c < n) g[r][c] = t.s.trim();
  }
  return g;
}

let errors = 0;
const fail = (msg) => { errors++; console.log('HIBA:', msg); };

const crs = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
function segmentsCross(a, b, c, d) {
  const d1 = crs(c, d, a), d2 = crs(c, d, b), d3 = crs(a, b, c), d4 = crs(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}
function isSimple(points) {
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = i + 1; j < points.length - 1; j++) {
      if (j === i + 1) continue;
      if (segmentsCross(points[i], points[i + 1], points[j], points[j + 1])) return false;
    }
  }
  return true;
}

/* ── szókereső: minden listázott szó pontosan egyszer van a rácsban ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 25; seed++) {
    const n = [10, 12, 14][level - 1];
    const built = task('szokereso').build(new Rng(`word|${seed}|${level}`), level);
    const html = built.body(false);
    const g = gridFrom(html, 580, 30, (640 - 580) / 2, n, 620);
    const listed = texts(html).filter((t) => t.x > 620 && t.s.length > 1 && !/[ :]/.test(t.s)).map((t) => t.s);
    if (listed.length < 6) fail(`szókereső L${level}/${seed}: csak ${listed.length} szó`);
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
    for (const w of listed) {
      let count = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
        for (const [dr, dc] of dirs) {
          let ok = true;
          for (let i = 0; i < w.length; i++) {
            const rr = r + dr * i, cc = c + dc * i;
            if (rr < 0 || cc < 0 || rr >= n || cc >= n || g[rr][cc] !== w[i]) { ok = false; break; }
          }
          if (ok) count++;
        }
      }
      const expect = w === [...w].reverse().join('') ? 2 : 1;
      if (count !== expect) fail(`szókereső L${level}/${seed}: "${w}" előfordulása ${count} != ${expect}`);
    }
  }
}

/* ── szókereső: saját szólista (normál + palindrom) ── */
{
  const built = task('szokereso').build(new Rng('custom-words|1'), 1, { customWords: 'apa, körte, csillag, alma' });
  const html = built.body(false);
  const g = gridFrom(html, 580, 30, (640 - 580) / 2, 10, 620);
  const listed = texts(html).filter((t) => t.x > 620 && t.s.length > 1 && !/[ :]/.test(t.s)).map((t) => t.s);
  for (const w of ['APA', 'KÖRTE', 'CSILLAG', 'ALMA']) {
    if (!listed.includes(w)) fail(`szókereső saját: "${w}" nincs a listában`);
  }
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
  for (const w of listed) {
    let count = 0;
    for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
      for (const [dr, dc] of dirs) {
        let ok = true;
        for (let i = 0; i < w.length; i++) {
          const rr = r + dr * i, cc = c + dc * i;
          if (rr < 0 || cc < 0 || rr >= 10 || cc >= 10 || g[rr][cc] !== w[i]) { ok = false; break; }
        }
        if (ok) count++;
      }
    }
    const expect = w === [...w].reverse().join('') ? 2 : 1;
    if (count !== expect) fail(`szókereső saját: "${w}" előfordulása ${count} != ${expect}`);
  }
}

/* ── számkereső: minden cél-sorozat benne van ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 25; seed++) {
    const n = [12, 14, 16][level - 1];
    const built = task('szamkereso').build(new Rng(`num|${seed}|${level}`), level);
    const html = built.body(false);
    const g = gridFrom(html, 540, 26, 50, n, 600);
    const chips = texts(html).filter((t) => t.x > 600 && /^[0-9]$/.test(t.s));
    // chip sorok: azonos y-on lévő számjegyek
    const byY = new Map();
    for (const t of chips) {
      const k = Math.round(t.y);
      if (!byY.has(k)) byY.set(k, []);
      byY.get(k).push(t);
    }
    const seqs = [...byY.values()].map((arr) => arr.sort((a, b) => a.x - b.x).map((t) => t.s).join(''));
    if (seqs.length < 3) fail(`számkereső L${level}/${seed}: kevés cél (${seqs.length})`);
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
    for (const s of seqs) {
      let count = 0;
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) for (const [dr, dc] of dirs) {
        let ok = true;
        for (let i = 0; i < s.length; i++) {
          const rr = r + dr * i, cc = c + dc * i;
          if (rr < 0 || cc < 0 || rr >= n || cc >= n || g[rr][cc] !== s[i]) { ok = false; break; }
        }
        if (ok) count++;
      }
      if (count < 1) fail(`számkereső L${level}/${seed}: "${s}" nincs a rácsban`);
    }
  }
}

/* ── sudoku (mikro 4×4, mini 6×6, normál 9×9): érvényes megoldás ── */
const SUDOKUS = [
  { id: 'sudoku-4', n: 4, side: 460, bw: 2, bh: 2 },
  { id: 'sudoku', n: 6, side: 540, bw: 3, bh: 2 },
  { id: 'sudoku-9', n: 9, side: 576, bw: 3, bh: 3 },
];
for (const cfgS of SUDOKUS) {
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 12; seed++) {
    const n = cfgS.n;
    const SIDE = cfgS.side;
    const gx = (1000 - SIDE) / 2, gy = (640 - SIDE) / 2;
    const built = task(cfgS.id).build(new Rng(`sud|${seed}|${level}`), level);
    const sol = gridFrom(built.body(true), SIDE, gx, gy, n);
    const puz = gridFrom(built.body(false), SIDE, gx, gy, n);
    const bw = cfgS.bw, bh = cfgS.bh;
    const tag = `${cfgS.id} L${level}/${seed}`;
    const okSet = (arr) => new Set(arr.map(Number)).size === n && arr.every((v) => Number(v) >= 1 && Number(v) <= n);
    for (let r = 0; r < n; r++) if (!okSet(sol[r])) fail(`${tag}: rossz sor ${r}`);
    for (let c = 0; c < n; c++) if (!okSet(sol.map((row) => row[c]))) fail(`${tag}: rossz oszlop ${c}`);
    for (let br = 0; br < n / bh; br++) for (let bc = 0; bc < n / bw; bc++) {
      const box = [];
      for (let i = 0; i < bh; i++) for (let j = 0; j < bw; j++) box.push(sol[br * bh + i][bc * bw + j]);
      if (!okSet(box)) fail(`${tag}: rossz doboz`);
    }
    let clues = 0;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (puz[r][c]) { clues++; if (puz[r][c] !== sol[r][c]) fail(`${tag}: eltérő nyom`); }
    }
    if (clues > n * n - 4) fail(`${tag}: túl sok nyom (${clues})`);
  }
}
}

/* ── tükör: a jobb oldal a bal tükörképe ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 15; seed++) {
    const n = [8, 10, 12][level - 1];
    const built = task('tukor').build(new Rng(`mir|${seed}|${level}`), level);
    const rects = (html) => [...html.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*fill="(#[0-9a-f]+)"/g)];
    const on = (html) => {
      const set = new Set();
      const cell = 540 / n, gx = (1000 - 540) / 2, gy = (640 - 540) / 2;
      for (const m of rects(html)) {
        if (m[5] !== '#14181a') continue;
        const c = Math.round((Number(m[1]) - gx) / cell), r = Math.round((Number(m[2]) - gy) / cell);
        set.add(r * n + c);
      }
      return set;
    };
    const ans = on(built.body(true));
    if (ans.size === 0) fail(`tükör L${level}/${seed}: üres megoldás`);
    for (const k of ans) {
      const r = Math.floor(k / n), c = k % n;
      const mirror = r * n + (n - 1 - c);
      if (!ans.has(mirror)) fail(`tükör L${level}/${seed}: hiányzó tükörkép`);
    }
  }
}

/* ── vonal: a címkék 1,A,2,B sorrendben vannak, a vonal nem metszi magát ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 50; seed++) {
    const pairs = [6, 8, 10][level - 1];
    const built = task('trail').build(new Rng(`trail|${seed}|${level}`), level);
    const html = built.body(false);
    const labels = [...html.matchAll(/dominant-baseline="central"[^>]*>([^<]+)</g)].map((m) => m[1]);
    if (labels.length !== pairs * 2) fail(`vonal L${level}/${seed}: ${labels.length} pont`);
    labels.forEach((l, i) => {
      const expect = i % 2 === 0 ? String(i / 2 + 1) : 'ABCDEFGHIJ'[Math.floor(i / 2)];
      if (l !== expect) fail(`vonal L${level}/${seed}: ${i}. címke ${l} != ${expect}`);
    });

    // a megoldásvonal nem metszheti önmagát (a körök sorrendje adja a láncot)
    const body = built.body(true);
    // a megoldásvonal színe a módtól függ: színes #c2402a, mono #8a9290
    if (!/stroke="#(?:c2402a|8a9290)"/.test(body)) fail(`vonal L${level}/${seed}: nincs megoldásvonal`);
    const pts = [...body.matchAll(/<circle ([^>]*class="node"[^>]*)\/>/g)].map((m) => ({
      x: Number(m[1].match(/cx="([-\d.]+)"/)[1]),
      y: Number(m[1].match(/cy="([-\d.]+)"/)[1]),
    }));
    if (pts.length !== pairs * 2) fail(`vonal L${level}/${seed}: ${pts.length} pont a vonalon`);
    if (!isSimple(pts)) fail(`vonal L${level}/${seed}: a vonal önmagát metszi`);
  }
}

/* ── labirintus: van megoldás-útvonal, és a bejárat/kijárat nyitott ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 10; seed++) {
    const built = task('labirintus').build(new Rng(`maze|${seed}|${level}`), level);
    const html = built.body(true);
    const m = html.match(/<polyline points="([^"]+)"[^>]*stroke="#(?:c2402a|8a9290)"/);
    if (!m) { fail(`labirintus L${level}/${seed}: nincs megoldás`); continue; }
    const pts = m[1].split(' ').filter(Boolean);
    const need = [19, 25, 33][level - 1] + [13, 17, 23][level - 1] - 1;
    if (pts.length < need) fail(`labirintus L${level}/${seed}: rövid út (${pts.length})`);
  }
}

/* ── tükörrajz: a megadott fél oldala és a rácspontok ── */
for (const level of [1, 2, 3]) {
  for (const side of ['left', 'right']) {
    // hálós változat: a kitöltendő (data-cell) cellák a másik oldalon vannak
    const g = task('tukor').build(new Rng(`side|${side}|${level}`), level, { side, index: 0 });
    const html = g.body(false);
    const half = [8, 10, 12][level - 1] / 2;
    const cols = [...html.matchAll(/data-cell="(\d+),(\d+)"/g)].map((m) => Number(m[2]));
    if (cols.length) {
      const allLeft = cols.every((c) => c < half);
      const allRight = cols.every((c) => c >= half);
      if (side === 'left' && !allRight) fail(`tükör háló L${level} bal: a kitöltendő cella nem a jobb oldalon van`);
      if (side === 'right' && !allLeft) fail(`tükör háló L${level} jobb: a kitöltendő cella nem a bal oldalon van`);
    }
  }
}

/* ── kétkezes vonal: két görbe, tükörkép vagy különböző ── */
{
  const pts = (d) => [...d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
  for (const id of ['ketkez', 'ketkez-par']) {
    for (const level of [1, 2, 3]) {
      for (let seed = 1; seed <= 8; seed++) {
        const built = task(id).build(new Rng(`kk|${seed}|${level}`), level);
        const html = built.body(false);
        const key = built.body(true);
        const paths = [...html.matchAll(/<path d="([^"]+)"/g)].map((m) => pts(m[1]));
        if (paths.length !== 2) { fail(`${id} L${level}/${seed}: két vonal kell (${paths.length})`); continue; }
        const [a, b] = paths;
        if (a.length < 5 || b.length < 5) fail(`${id} L${level}/${seed}: túl kevés pont`);
        // a két vonal ne lógjon ki a lapról
        for (const p of [...a, ...b]) {
          if (p.x < 40 || p.x > 960 || p.y < 40 || p.y > 600) fail(`${id} L${level}/${seed}: kilóg (${Math.round(p.x)},${Math.round(p.y)})`);
        }
        const mirror = (arr) => arr.map((p) => ({ x: 1000 - p.x, y: p.y }));
        const dist = (p, arr) => Math.min(...arr.map((q) => Math.hypot(q.x - p.x, q.y - p.y)));
        const mirrored = mirror(a);
        const err = Math.max(...mirrored.map((p) => dist(p, b)));
        if (id === 'ketkez') {
          if (err > 1.5) fail(`${id} L${level}/${seed}: a jobb oldal nem tükörkép (${err.toFixed(1)} px)`);
        } else if (err < 3) {
          fail(`${id} L${level}/${seed}: a két vonal túl hasonló`);
        }
        const dots = (html.match(/<circle/g) || []).length;
        if (dots !== 4) fail(`${id} L${level}/${seed}: 4 végpont kell (${dots})`);
        // a kulcs nem lehet azonos a feladatlappal (irányjelzők)
        if (key.length <= html.length) fail(`${id} L${level}/${seed}: a kulcs nem ad többet`);
        const arrowHead = (key.match(/<path d="M[^Z]+Z"/g) || []).length;
        if (arrowHead < 2) fail(`${id} L${level}/${seed}: nincs irányjelző a kulcson`);
      }
    }
  }
}

/* ── tükörrajz B: kész ikonokból készülő fél kép ── */
for (const ic of ICONS) {
  if (!ic.body || ic.body.length < 12) fail(`tükör ikon ${ic.id}: üres ábra`);
  if (!/<(path|circle|rect|line|polyline|polygon|ellipse)/.test(ic.body)) fail(`tükör ikon ${ic.id}: nincs rajzolat`);
  if (!ic.name || !ic.name.trim()) fail(`tükör ikon ${ic.id}: nincs neve`);
}
if (ICONS.length < 100) fail(`tükör ikon: csak ${ICONS.length} ábra van, legalább 100 kell`);
/* minden ábra a vastagabb vonallal készül (a felhasználó így kérte) */
if (!ICONS.every((i) => typeof i.name === 'string' && i.name.length)) fail('tükör ikon: hiányzó név');

/* a feladatlap csak a fél képet tartalmazza (kivágás), a kulcs a tükörképet is */
for (const level of [1, 2, 3]) {
  for (const ic of ICONS.slice(0, 6)) {
    for (const side of ['left', 'right']) {
      const built = task('tukor').build(new Rng(`ic|${ic.id}|${level}`), level, { mirror: 'shape', shape: ic.id, side });
      const lapp = built.body(false);
      const kulcs = built.body(true);
      // a fél kép beágyazott <svg> viewporttal van kivágva — nincs clipPath,
      // tehát nincs duplikálható ID a lapon és a kulcson
      const halves = (html) => (html.match(/<svg [^>]*overflow="hidden"/g) || []).length;
      if (halves(lapp) !== 1) fail(`tükör ikon ${ic.id} L${level} ${side}: a feladatlapon 1 fél kép kell (${halves(lapp)})`);
      if (halves(kulcs) !== 2) fail(`tükör ikon ${ic.id} L${level} ${side}: a kulcson 2 fél kép kell (${halves(kulcs)})`);
      if (/clipPath/.test(lapp + kulcs)) fail(`tükör ikon ${ic.id} L${level} ${side}: clipPath maradt (duplikálható ID)`);
      if (/(^|\s)id="/.test(lapp + kulcs)) fail(`tükör ikon ${ic.id} L${level} ${side}: azonosító a SVG-ben`);
      if (kulcs.length <= lapp.length) fail(`tükör ikon ${ic.id} L${level} ${side}: nincs megoldás a kulcson`);
      if (!built.title.includes(ic.name)) fail(`tükör ikon ${ic.id} L${level} ${side}: a név hiányzik a címből`);
      if (!kulcs.includes('stroke="#c2402a"') && !kulcs.includes('stroke="#8a9290"')) {
        fail(`tükör ikon ${ic.id} L${level} ${side}: hiányzó megoldás-szín`);
      }
    }
  }
}

/* ── jelkód: minden jelhez van betű, és minden betű ott van a kulcsban ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 5; seed++) {
    const html = task('jelkod').build(new Rng(`jk|${seed}|${level}`), level).body(true);
    const key = [...html.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
    const msg = [...html.matchAll(/<i>([^<]*)<\/i>/g)].map((m) => m[1]).filter(Boolean);
    if (!key.length) { fail(`jelkód L${level}/${seed}: üres kulcs`); continue; }
    if (!msg.length) { fail(`jelkód L${level}/${seed}: üres üzenet`); continue; }
    if (new Set(key).size !== key.length) fail(`jelkód L${level}/${seed}: ismétlődő betű a kulcsban`);
    const missing = [...new Set(msg)].filter((ch) => !key.includes(ch));
    if (missing.length) fail(`jelkód L${level}/${seed}: ${missing.length} betű nincs a kulcsban (${missing.join('')})`);
    if (!/^[A-ZÁÉÍÓÖŐÚÜŰ]+$/.test(msg.join(''))) fail(`jelkód L${level}/${seed}: idegen karakter az üzenetben`);
  }
}

/* ── számsorozat: nincs ismétlődő sor, és legalább 3 szám látszik ── */
for (const level of [1, 2, 3]) {
  for (let seed = 1; seed <= 6; seed++) {
    const html = task('sorozat').build(new Rng(`sz|${seed}|${level}`), level).body(true);
    const rows = [...html.matchAll(/<div class="seq__row">([\s\S]*?)<\/div>/g)].map((m) => m[1]);
    if (!rows.length) { fail(`sorozat L${level}/${seed}: nincs sor`); continue; }
    // a teljes sor (látható + kitöltött) számít, nem csak a két hiányzó
    const keys = rows.map((r) => [...r.matchAll(/<span class="seq__(?:val|blank)"[^>]*>(\d+)<\/span>/g)].map((x) => x[1]).join(','));
    if (new Set(keys).size !== keys.length) fail(`sorozat L${level}/${seed}: ismétlődő sor van a lapon`);
    for (const r of rows) {
      const shown = (r.match(/<span class="seq__val">/g) || []).length;
      if (shown < 3) fail(`sorozat L${level}/${seed}: csak ${shown} látható szám — nem kitalálható`);
    }
  }
}

/* ── szám–betű vonal: a megoldás metszésmentes ── */
for (const id of ['trail', 'trail-letter']) {
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const html = task(id).build(new Rng(`tl|${seed}|${level}`), level).body(true);
      const paths = [...html.matchAll(/<path d="([^"]+)"[^>]*stroke-width="2.8"/g)].map((m) => m[1]);
      if (!paths.length) { fail(`${id} L${level}/${seed}: nincs megoldásvonal`); continue; }
      const pts = samplePath(paths[0]);
      if (pts.length < 3) { fail(`${id} L${level}/${seed}: túl rövid megoldásvonal`); continue; }
      const cross = pathCrossings(pts);
      if (cross > 0) fail(`${id} L${level}/${seed}: a megoldás ${cross} helyen metszi magát`);
      // ne essen vissza a statikus kör-elrendezésre, és legyen csapda a lapon
      const nodes = [...html.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="30"/g)]
        .map((m) => ({ x: +m[1], y: +m[2] }));
      const radii = nodes.map((p) => Math.hypot(p.x - 500, p.y - 320));
      if (Math.max(...radii) - Math.min(...radii) < 25) {
        fail(`${id} L${level}/${seed}: kör-elrendezésre esett vissza`);
      }
      if (!/stroke-dasharray/.test(html)) fail(`${id} L${level}/${seed}: nincs csapda a lapon`);
    }
  }
}

/* ── kétkezes vonal: tényleg hurok, és a szint számít ── */
{
  /* A `transform()` 30%-ban 90°-kal elforgatja az alakot, ezért a hurok
     tengelye seedfüggő: a nagyobb visszakanyarodást nézzük a két tengelyen. */
  const turns = (fam, level) => {
    const html = task('ketkez').build(new Rng(`lp|1|${level}`), level, { family: fam }).body(false);
    const d = (html.match(/<path d="([^"]+)"/) || [])[1];
    const pts = [...d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
    const onAxis = (k) => {
      let t = 0, prev = 0, back = 0, maxBack = 0;
      for (let i = 1; i < pts.length; i++) {
        const dv = pts[i][k] - pts[i - 1][k];
        if (Math.abs(dv) < 0.05) continue;
        const s = Math.sign(dv);
        if (prev && s !== prev) t++;
        prev = s;
        back = s < 0 ? back - dv : 0;
        maxBack = Math.max(maxBack, back);
      }
      return { t, maxBack };
    };
    const x = onAxis('x'), y = onAxis('y');
    return { t: Math.max(x.t, y.t), maxBack: Math.max(x.maxBack, y.maxBack) };
  };
  for (const fam of ['loops', 'loopsGrow']) {
    const a = turns(fam, 1), b = turns(fam, 3);
    if (a.maxBack < 20) fail(`kétkezes ${fam} L1: nincs visszakanyarodás — ez csak hullám`);
    if (a.t >= b.t) fail(`kétkezes ${fam}: a szint nem emeli a kanyarok számát (${a.t} → ${b.t})`);
  }
}

/* ── kétkezes vonal: mind a 30 család minden szinten érvényes, és egy lapon nincs ismétlés ── */
{
  for (const fam of FAMILY_KEYS) {
    for (const level of [1, 2, 3]) {
      const built = task('ketkez').build(new Rng(`fam|${fam}|${level}`), level, { family: fam });
      const html = built.body(false);
      const key = built.body(true);
      const paths = [...html.matchAll(/<path d="([^"]+)"/g)]
        .map((m) => [...m[1].matchAll(/([-\d.]+) ([-\d.]+)/g)].map((p) => ({ x: +p[1], y: +p[2] })));
      if (paths.length !== 2) { fail(`kétkezes ${fam} L${level}: két vonal kell`); continue; }
      for (const arr of paths) {
        if (arr.length < 5) fail(`kétkezes ${fam} L${level}: kevés pont (${arr.length})`);
        for (const p of arr) {
          if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < 40 || p.x > 960 || p.y < 40 || p.y > 600) {
            fail(`kétkezes ${fam} L${level}: kilóg (${Math.round(p.x)},${Math.round(p.y)})`);
            break;
          }
        }
      }
      if ((html.match(/<circle/g) || []).length !== 4) fail(`kétkezes ${fam} L${level}: 4 végpont kell`);
      if ((key.match(/<path d="M[^Z]+Z"/g) || []).length < 2) fail(`kétkezes ${fam} L${level}: nincs irányjelző a kulcson`);
    }
  }
  const sheet = buildSheet({ counts: { ketkez: 6 }, level: 2, seed: 42, head: {} });
  const svgs = sheet.pages.flat().map((u) => u.body(false));
  if (new Set(svgs).size !== 6) fail(`kétkezes lapon ismétlődő görbe (${new Set(svgs).size}/6)`);
}

/* ── tükörrajz és tükörkép: külön oldalválasztó beállítás ── */
{
  const sheet = buildSheet({
    counts: { tukor: 1, 'tukor-kep': 1 },
    level: 2,
    seed: 123,
    side: 'left',
    sideKep: 'right',
    head: {},
  });
  const units = sheet.pages.flat();
  const gridHtml = units.find((u) => u.id === 'tukor').body(false);
  const kepHtml = units.find((u) => u.id === 'tukor-kep').body(false);
  const gridCols = [...gridHtml.matchAll(/data-cell="\d+,(\d+)"/g)].map((m) => Number(m[1]));
  if (!gridCols.length || !gridCols.every((c) => c >= 5)) fail('tükör side=left: kitöltendő cella nem a jobb oldalon van');
  const kepX = Number((kepHtml.match(/<svg x="([\d.]+)"[^>]*overflow="hidden"/) || [])[1]);
  if (!(kepX >= 500)) fail(`tükörkép sideKep=right: megadott fél nem a jobb oldalon van (x=${kepX})`);
}

/* ── kétkezes nyolcas: a szint növeli a füzérek (és kanyarok) számát (1/2/3) ── */
{
  const eights = (level) => {
    const html = task('ketkez').build(new Rng(`eight|${level}`), level, { family: 'eight' }).body(false);
    const d = (html.match(/<path d="([^"]+)"/) || [])[1];
    const pts = [...d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
    for (const p of pts) {
      if (p.x < 40 || p.x > 960 || p.y < 40 || p.y > 600) fail(`kétkezes eight L${level}: kilóg`);
    }
    const turns = (k) => {
      let t = 0, prev = 0;
      for (let i = 1; i < pts.length; i++) {
        const dv = pts[i][k] - pts[i - 1][k];
        if (Math.abs(dv) < 0.05) continue;
        const s = Math.sign(dv);
        if (prev && s !== prev) t++;
        prev = s;
      }
      return t;
    };
    return Math.max(turns('x'), turns('y'));
  };
  const l1 = eights(1), l2 = eights(2), l3 = eights(3);
  if (!(l1 < l2 && l2 < l3)) fail(`kétkezes eight: a szint nem növeli a nyolcasok számát (${l1} → ${l2} → ${l3})`);
}

/* ── jelkód: saját titkos üzenet ── */
{
  const html = task('jelkod').build(new Rng('custom-msg|1'), 1, { customMsg: 'Boldog szülinapot!' }).body(true);
  const key = [...html.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1]);
  const msg = [...html.matchAll(/<i>([^<]*)<\/i>/g)].map((m) => m[1]).filter(Boolean).join('');
  if (msg !== 'BOLDOGSZÜLINAPOT') fail(`jelkód saját üzenet: "${msg}" != BOLDOGSZÜLINAPOT`);
  const missing = [...new Set(msg)].filter((ch) => !key.includes(ch));
  if (missing.length) fail(`jelkód saját üzenet: hiányzó betűk a kulcsból (${missing.join('')})`);
}

/* ── Papírhajtogatás: szimmetrikus lyukak, nincs kicímzett / határon kívüli lyuk ── */
{
  const hMeta = task('hajtogatas');
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 8; seed++) {
      const b = hMeta.build(new Rng(`haj|${level}|${seed}`), level, { color: seed % 2 === 0 });
      const rows = b.model.rows;
      if (rows.length !== 2) fail(`hajtogatas L${level}: 2 sor kell (${rows.length})`);
      for (const row of rows) {
        if (!row.holes.length) fail(`hajtogatas L${level}: nincs lyuk`);
        const recomputed = unfoldHoles(row.steps, row.punches);
        if (JSON.stringify(recomputed) !== JSON.stringify(row.holes)) {
          fail(`hajtogatas L${level}: visszanyitás eltér (${JSON.stringify(recomputed)} vs ${JSON.stringify(row.holes)})`);
        }
        // Legalább annyi kiterített lyuk legyen, ahányat a hajtások száma (2^k) és a vágás indukál
        if (row.holes.length < row.punches.length * 2) {
          fail(`hajtogatas L${level}: túl kevés szimmetrikus lyuk (${row.holes.length})`);
        }
      }
      const html = b.body(false);
      const ans = b.body(true);
      if ((html.match(/data-fold-cell="/g) || []).length !== 32) fail(`hajtogatas L${level}: 32 kattintható cella kell`);
      if (ans.includes('data-fold-cell="')) fail(`hajtogatas L${level}: megoldókulcsban ne legyen aktív cella`);
    }
  }
}

/* ── okos lapkitöltés és példányonkénti változat ── */
{
  const sCompact = buildSheet({
    items: [
      { id: 'szamkereso', v: 0 },
      { id: 'labirintus', v: 0 },
      { id: 'sorozat', v: 0 },
    ],
    level: 2,
    seed: 99,
    head: {},
  });
  const compactOrder = sCompact.pages.map((p) => p.map((u) => u.id));
  if (JSON.stringify(compactOrder) !== '[["szamkereso","sorozat"],["labirintus"]]') {
    fail(`okos lapkitöltés hibás: ${JSON.stringify(compactOrder)}`);
  }

  const s1 = buildSheet({
    items: [
      { id: 'szamkereso', v: 0 },
      { id: 'labirintus', v: 0 },
      { id: 'szamkereso', v: 0 },
      { id: 'sorozat', v: 0 },
    ],
    level: 2,
    seed: 99,
    head: {},
  });
  const order = s1.pages.map((p) => p.map((u) => u.id));
  if (JSON.stringify(order) !== '[["szamkereso","szamkereso"],["labirintus"],["sorozat"]]') {
    fail(`lapösszeállítás hibás: ${JSON.stringify(order)}`);
  }
  const s2 = buildSheet({
    items: [
      { id: 'szamkereso', v: 0 },
      { id: 'labirintus', v: 0 },
      { id: 'szamkereso', v: 1 },
      { id: 'sorozat', v: 0 },
    ],
    level: 2,
    seed: 99,
    head: {},
  });
  if (s1.pages[0][0].body(false) !== s2.pages[0][0].body(false)) {
    fail('példány-újragenerálás: az első számkereső is megváltozott');
  }
  if (s1.pages[0][1].body(false) === s2.pages[0][1].body(false)) {
    fail('példány-újragenerálás: a második számkereső nem változott');
  }
}

/* ── új logikai típusok: belső konzisztencia ── */
{
  // nonogram: a nyomok a kigenerált képből jönnek, és a kulcs annyi mezőt tölt
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const built = task('nonogram').build(new Rng(`ng|${seed}|${level}`), level);
      const m = built.model;
      const runs = (line) => {
        const out = []; let n = 0;
        for (const v of line) { if (v) n++; else if (n) { out.push(n); n = 0; } }
        if (n) out.push(n);
        return out.length ? out : [0];
      };
      if (m.grid.length !== m.size) fail(`nonogram L${level}/${seed}: rossz méret`);
      m.grid.forEach((row, r) => {
        if (runs(row).join() !== m.rowClues[r].join()) fail(`nonogram L${level}/${seed}: sor-nyom eltér (${r})`);
      });
      for (let c = 0; c < m.size; c++) {
        if (runs(m.grid.map((row) => row[c])).join() !== m.colClues[c].join()) fail(`nonogram L${level}/${seed}: oszlop-nyom eltér (${c})`);
      }
      const filledModel = m.grid.flat().filter(Boolean).length;
      const filledKey = (built.body(true).match(/fill="#(?:c2402a|14181a)"/g) || []).length;
      // a kulcson a rácsvonalak és a cellák is szerepelnek, ezért csak az arányt nézzük
      if (filledModel < 4) fail(`nonogram L${level}/${seed}: túl kevés kitöltött mező`);
      if (filledKey < filledModel) fail(`nonogram L${level}/${seed}: a kulcs kevesebb mezőt tölt (${filledKey} < ${filledModel})`);
    }
  }

  // számkereszt: az összegek stimmelnek, és egy sorban nincs ismétlődés
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 8; seed++) {
      const built = task('kereszt').build(new Rng(`kx|${seed}|${level}`), level);
      const m = built.model;
      if (m.v.length !== m.vLen || m.h.length !== m.hLen) fail(`kereszt L${level}/${seed}: rossz hossz`);
      if (m.v.reduce((a, b) => a + b, 0) !== m.vSum) fail(`kereszt L${level}/${seed}: függőleges összeg`);
      if (m.h.reduce((a, b) => a + b, 0) !== m.hSum) fail(`kereszt L${level}/${seed}: vízszintes összeg`);
      if (new Set(m.v).size !== m.vLen) fail(`kereszt L${level}/${seed}: ismétlődő számjegy (függőleges)`);
      if (new Set(m.h).size !== m.hLen) fail(`kereszt L${level}/${seed}: ismétlődő számjegy (vízszintes)`);
      if (m.h[m.hi] !== m.v[m.vi]) fail(`kereszt L${level}/${seed}: a kereszteződés nem egyezik`);
      for (const d of [...m.v, ...m.h]) if (!(d >= 1 && d <= 9)) fail(`kereszt L${level}/${seed}: tartományon kívüli számjegy`);
    }
  }

  // útvonal: minden lyukhoz van a bankban azonos kivezetésű darab
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const built = task('utvonal').build(new Rng(`uv|${seed}|${level}`), level);
      const m = built.model;
      for (const key of m.holeKeys) {
        if (!m.bank.some((b) => b.key === key)) fail(`útvonal L${level}/${seed}: hiányzó darab a bankból (${key})`);
      }
      if (m.bank.length < m.holeKeys.length) fail(`útvonal L${level}/${seed}: kevés banki darab`);
    }
  }
}

/* ── az új típusok determinizmusa és szerkezeti ellenőrzései ── */
{
  const NEW = ['szamolj', 'kakukk', 'arnyek', 'forgatas', 'utvonal', 'kodolt', 'nonogram', 'merleg', 'kereszt', 'tukor-atlo', 'kulonbseg', 'buvos', 'nyomozas', 'terkep', 'szinminta', 'szinkez', 'ora', 'shikaku', 'kocka', 'kepes', 'iranykez'];

  // 1) determinizmus: ugyanaz a seed kétszer ugyanazt a lapot adja
  for (const id of NEW) {
    for (const level of [1, 2, 3]) {
      for (let seed = 1; seed <= 3; seed++) {
        const a = task(id).build(new Rng(`det|${id}|${seed}|${level}`), level).body(false);
        const b = task(id).build(new Rng(`det|${id}|${seed}|${level}`), level).body(false);
        if (a !== b) fail(`${id} L${level}/${seed}: nem determinisztikus`);
      }
    }
  }

  // 2) útvonal: a pontlánc ortogonális, szomszédos és nem ismétlődik
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 8; seed++) {
      const m = task('utvonal').build(new Rng(`uv2|${seed}|${level}`), level).model;
      const seen = new Set();
      for (let i = 0; i < m.path.length; i++) {
        const p = m.path[i];
        const key = `${p.r},${p.c}`;
        if (seen.has(key)) fail(`útvonal L${level}/${seed}: ismétlődő cella (${key})`);
        seen.add(key);
        if (i) {
          const q = m.path[i - 1];
          if (Math.abs(p.r - q.r) + Math.abs(p.c - q.c) !== 1) fail(`útvonal L${level}/${seed}: nem szomszédos lépés`);
        }
      }
      if (m.path[0].c !== 0) fail(`útvonal L${level}/${seed}: nem bal szélen indul`);
      const wantHoles = [3, 6, 9][level - 1];
      if (m.holeKeys.length !== wantHoles) fail(`útvonal L${level}/${seed}: ${m.holeKeys.length} lyuk, ${wantHoles} kell`);
      if (m.holeKeys.length > Math.floor(m.path.length * 0.6)) fail(`útvonal L${level}/${seed}: az út ${Math.round(100 * m.holeKeys.length / m.path.length)}%-a lyuk`);
      const nums = m.bank.map((b) => b.number);
      if (new Set(nums).size !== nums.length) fail(`útvonal L${level}/${seed}: ismétlődő sorszám a bankban`);
      if (new Set(m.bank.map((b) => [...b.key].sort().join(''))).size !== m.bank.length) fail(`útvonal L${level}/${seed}: ismétlődő darab a bankban`);
      if (m.path[m.path.length - 1].c !== 3 + 2 * level) fail(`útvonal L${level}/${seed}: nem a jobb szélen ér véget`);
    }
  }

  // 3) számkereszt: a kereszteződés a feladatlapon ÜRES
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const built = task('kereszt').build(new Rng(`kx2|${seed}|${level}`), level);
      const m = built.model;
      const html = built.body(false);
      const cell = 76;
      const gx = 500 - (m.hLen * cell) / 2;
      const crossX = gx + m.hi * cell + cell / 2;
      const crossY = 200 + m.vi * cell + cell / 2;
      // a metszéspont cellájában nem lehet szám a feladatlapon
      const re = new RegExp(`<text x="${crossX}" y="${crossY}"`);
      if (re.test(html)) fail(`kereszt L${level}/${seed}: a metszéspontban szám van`);
    }
  }

  // 4) nonogram: a jelzések a viewBox-on belül vannak
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 4; seed++) {
      const html = task('nonogram').build(new Rng(`ng2|${seed}|${level}`), level).body(false);
      for (const m of html.matchAll(/<text x="([\d.]+)" y="([\d.]+)"/g)) {
        const x = +m[1], y = +m[2];
        if (x < 0 || x > 1000 || y < 0 || y > 640) fail(`nonogram L${level}/${seed}: jelzés a lapon kívül (${x},${y})`);
      }
    }
  }

  // 5) forgatás: pontosan annyi lyuk, amennyi kell
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const m = task('forgatas').build(new Rng(`fg|${seed}|${level}`), level).model;
      if (m.holes !== m.expected) fail(`forgatás L${level}/${seed}: ${m.holes} lyuk, ${m.expected} kell`);
    }
  }

  // 6) kódolt üzenet: minden betű benne van az ábécében (W, X, Y is)
  const ABC = 'AÁBCDEÉFGHIÍJKLMNOÓÖŐPQRSTUÚÜŰVWXYZ';
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 6; seed++) {
      const b = task('kodolt').build(new Rng(`ko|${seed}|${level}`), level);
      const m = b.model;
      const html = b.body(false);
      // a kulcsban a SIMA sorszámok szerepelnek (nincs rájuk számolva az eltolás)
      const first = html.match(/font-size="14"[^>]*>(\d+)</);
      if (!first || first[1] !== '1') fail(`kódolt L${level}/${seed}: a kulcs első sorszáma nem 1`);
      if (![2, 3, 4, 5, 6].includes(m.shift)) fail(`kódolt L${level}/${seed}: rossz eltolás (${m.shift})`);
      for (const ch of m.message.replace(/ /g, '')) {
        if (!ABC.includes(ch)) fail(`kódolt L${level}/${seed}: ismeretlen betű (${ch})`);
      }
      if (m.message.length < 6) fail(`kódolt L${level}/${seed}: túl rövid üzenet`);
    }
  }
  const cm = task('kodolt').build(new Rng('ko-custom'), 2, { customMsg: 'Saját üzenet' });
  if (cm.model.message !== 'SAJÁT ÜZENET') fail(`kódolt customMsg: ${cm.model.message}`);
  if (!cm.body(false).includes('data-code="')) fail('kódolt: hiányzó data-code');
  const gyMsg = task('kodolt').build(new Rng('ko-gy'), 2, { customMsg: 'Ülj le egy kicsit, kutya!' });
  if (gyMsg.model.message !== 'ÜLJ LE EGY KICSIT KUTYA') fail(`kódolt gy/ty/sz csonkolás: ${gyMsg.model.message}`);
}

/* ── árnyék: egy lapon nincs két azonos sziluett ── */
{
  const groups = new Map();
  SIL_SAME.forEach((g, i) => g.forEach((id) => groups.set(id, i)));
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('arnyek').build(new Rng(`ar2|${seed}|${level}`), level);
      const m = b.model;
      const ids = m.icons || [];
      const usedGroups = new Set();
      for (const id of ids) {
        const g = groups.get(id);
        if (g == null) continue;
        if (usedGroups.has(g)) fail(`árnyék L${level}/${seed}: két azonos sziluett (${id})`);
        usedGroups.add(g);
      }
    }
  }
}

/* ── forgatás: egy irány az egész lapon, soronként marad minta, van 90°/270° ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 50; seed++) {
      const m = task('forgatas').build(new Rng(`fg2|${seed}|${level}`), level).model;
      if (![-1, 1].includes(m.dir)) fail(`forgatás L${level}/${seed}: nincs irány`);
      const perRow = new Map();
      const visRots = new Set();
      for (const cl of m.rowsVisible) {
        const e = perRow.get(cl.r) || { hidden: 0, visible: 0 };
        if (cl.hidden) e.hidden++;
        else { e.visible++; visRots.add(cl.rot); }
        perRow.set(cl.r, e);
      }
      let sureRows = 0;
      for (const [r, e] of perRow) {
        if (e.visible < 1) fail(`forgatás L${level}/${seed}: a ${r}. sor teljesen üres`);
        if (e.visible >= 2) sureRows++;
      }
      if (!sureRows || (!visRots.has(90) && !visRots.has(270))) {
        fail(`forgatás L${level}/${seed}: az irány nem derül ki (${[...visRots].join(',')})`);
      }
    }
  }
}

/* ── átlós tükörrajz: kind='tukor', legalább 2 kitöltött és szerkeszthető cella ── */
{
  for (const level of [1, 2, 3]) {
    for (const side of ['left', 'right']) {
      for (let seed = 1; seed <= 8; seed++) {
        const b = task('tukor-atlo').build(new Rng(`td|${seed}|${level}|${side}`), level, { side });
        if (b.kind !== 'tukor') fail(`tukor-atlo L${level}/${seed}: kind=${b.kind}`);
        const html = b.body(false);
        const targets = (html.match(/data-v="1"/g) || []).length;
        if (targets < 2) fail(`tukor-atlo L${level}/${seed}/${side}: csak ${targets} célcella`);
      }
    }
  }
}

/* ── nonogram: nem triviális (nem átló/permutáció, van elég kitöltött mező) ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const m = task('nonogram').build(new Rng(`ng3|${seed}|${level}`), level).model;
      const size = m.size;
      const rowSums = m.grid.map((r) => r.reduce((a, b) => a + b, 0));
      const colSums = Array.from({ length: size }, (_, c) => m.grid.reduce((a, r) => a + r[c], 0));
      if (rowSums.every((x) => x === 1) && colSums.every((x) => x === 1)) {
        fail(`nonogram L${level}/${seed}: átló/permutációmátrix`);
      }
      const fill = rowSums.reduce((a, b) => a + b, 0) / (size * size);
      if (fill < 0.34) fail(`nonogram L${level}/${seed}: túl üres (${(fill * 100).toFixed(0)}%)`);
      if (m.trivial) fail(`nonogram L${level}/${seed}: triviálisnak jelölt rács`);
      if (solveNonogram(m.rowClues, m.colClues, size, 2) !== 1) fail(`nonogram L${level}/${seed}: nem egyedi megoldás`);
    }
  }
}

/* ── számkereszt: szigorúan egyedi megoldás ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const m = task('kereszt').build(new Rng(`kxu|${seed}|${level}`), level).model;
      if (countKereszt(m.vSum, m.hSum, m.vLen, m.hLen, m.fixedV, m.fixedH, m.vi, m.hi) !== 1) {
        fail(`kereszt L${level}/${seed}: nem egyedi megoldás`);
      }
    }
  }
}

/* ── kakukktojás: minden sorban 4 egyező + 1 eltérő szignatúra ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('kakukk').build(new Rng(`kk|${seed}|${level}`), level);
      for (const [r, row] of b.model.items.entries()) {
        const oddSig = row.sigs[row.odd];
        const baseSig = row.sigs[row.odd === 0 ? 1 : 0];
        if (row.sigs.filter((s) => s === baseSig).length !== 4 || oddSig === baseSig) {
          fail(`kakukk L${level}/${seed}/${r}: nem egyértelmű kakukktojás (${row.rule})`);
        }
      }
      if (!b.body(false).includes('data-kakukk-row=')) fail(`kakukk L${level}/${seed}: hiányzó interakciós attribútum`);
    }
  }
}

/* ── árnyék: minden bal ábrához tartozik beírható négyzet ── */
{
  for (const level of [1, 2, 3]) {
    const b = task('arnyek').build(new Rng(`arn|${level}`), level);
    const html = b.body(false);
    const blanks = [...html.matchAll(/data-blank="1" data-v="(\d+)"/g)].map((m) => Number(m[1]));
    if (blanks.join() !== b.model.matches.join()) fail(`árnyék L${level}: hiányzó vagy hibás válasz-négyzetek`);
  }
}

/* ── forgatás: interaktív lyukak és ellenőrző gomb ── */
{
  for (const level of [1, 2, 3]) {
    const b = task('forgatas').build(new Rng(`fgi|${level}`), level);
    const html = b.body(false);
    const holes = (html.match(/data-hole="/g) || []).length;
    if (holes !== b.model.expected) fail(`forgatás L${level}: ${holes} interaktív lyuk`);
    if (!html.includes('data-fg-check="1"')) fail(`forgatás L${level}: hiányzó ellenőrző gomb`);
  }
}

/* ── különbségkereső: pontosan diffs eltérő mező A és B között ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const b = task('kulonbseg').build(new Rng(`kul|${seed}|${level}`), level);
      const m = b.model;
      let actual = 0;
      for (let r = 0; r < m.n; r++) for (let c = 0; c < m.n; c++) if (m.sigA[r][c] !== m.sigB[r][c]) actual++;
      if (actual !== m.diffs) fail(`különbségkereső L${level}/${seed}: ${actual} eltérés (${m.diffs} helyett)`);
      const html = b.body(false);
      if ((html.match(/data-diff="1"/g) || []).length !== m.diffs) fail(`különbségkereső L${level}/${seed}: hibás DOM jelölés`);
    }
  }
}

/* ── bűvös négyzet: bűvös összeg + egyedi megoldás ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const m = task('buvos').build(new Rng(`buv|${seed}|${level}`), level).model;
      const n = m.n;
      for (let r = 0; r < n; r++) {
        if (m.grid[r].reduce((a, b) => a + b, 0) !== m.magicSum) fail(`bűvös L${level}/${seed}: sorösszeg (${r})`);
        if (m.grid.reduce((a, row) => a + row[r], 0) !== m.magicSum) fail(`bűvös L${level}/${seed}: oszlopösszeg (${r})`);
      }
      const d1 = m.grid.reduce((a, row, i) => a + row[i], 0);
      const d2 = m.grid.reduce((a, row, i) => a + row[n - 1 - i], 0);
      if (d1 !== m.magicSum || d2 !== m.magicSum) fail(`bűvös L${level}/${seed}: átlóösszeg`);
      if (new Set(m.grid.flat()).size !== n * n) fail(`bűvös L${level}/${seed}: ismétlődő szám`);
      if (solveMagic(m.partial, m.pool, m.magicSum, 2) !== 1) fail(`bűvös L${level}/${seed}: nem egyedi megoldás`);
    }
  }
}

/* ── jelkód: interaktív data-jblank és data-sym attribútumok ── */
{
  const jh = task('jelkod').build(new Rng('jk1'), 2).body(false);
  if (!jh.includes('data-jblank="1"') || !jh.includes('data-sym="')) fail('jelkód: hiányzó interaktív attribútumok');
}

/* ── kié micsoda? (logikai párosító): szigorúan 1 megoldás ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const b = task('nyomozas').build(new Rng(`nyo|${seed}|${level}`), level);
      const m = b.model;
      if (solvePairing(m.n, m.catsCount, m.clues, 2) !== 1) {
        fail(`nyomozas L${level}/${seed}: nem egyedi megoldás`);
      }
      const html = b.body(false);
      const cells = (html.match(/data-pz-cell="/g) || []).length;
      if (cells !== m.n * m.catsCount) fail(`nyomozas L${level}/${seed}: ${cells} mező (${m.n * m.catsCount} helyett)`);
      for (const mt of html.matchAll(/ y="([\d.]+)"/g)) {
        if (+mt[1] > 630) fail(`nyomozas L${level}/${seed}: kifut a lapról (y=${mt[1]})`);
      }
    }
  }
}

/* ── kincstérkép (térképes nyomkereső): szigorúan 1 érvényes célmező ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const b = task('terkep').build(new Rng(`trk|${seed}|${level}`), level);
      const m = b.model;
      const sols = solveMap(m.grid, m.clues);
      if (sols.length !== 1 || sols[0][0] !== m.target[0] || sols[0][1] !== m.target[1]) {
        fail(`terkep L${level}/${seed}: ${sols.length} megoldás (${JSON.stringify(sols)})`);
      }
      const html = b.body(false);
      const cells = (html.match(/data-map-cell="/g) || []).length;
      if (cells !== m.n * m.n) fail(`terkep L${level}/${seed}: ${cells} mező (${m.n * m.n} helyett)`);
      if (!html.includes('data-map-check="1"')) fail(`terkep L${level}/${seed}: hiányzó ellenőrző gomb`);
      for (const mt of html.matchAll(/ y="([\d.]+)"/g)) {
        if (+mt[1] > 630) fail(`terkep L${level}/${seed}: kifut a lapról (y=${mt[1]})`);
      }
    }
  }
}

/* ── színminta-kereső: minden 2×2-es kártya szigorúan egy helyen szerepel ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('szinminta').build(new Rng(`szm|${seed}|${level}`), level);
      const m = b.model;
      for (const card of m.cards) {
        const hits = findPatternMatches(m.grid, card.shown, m.allowRotate);
        if (hits.length !== 1 || hits[0][0] !== card.r || hits[0][1] !== card.c) {
          fail(`szinminta L${level}/${seed}/${card.label}: ${hits.length} találat (${JSON.stringify(hits)})`);
        }
      }
      const html = b.body(false);
      const verts = (html.match(/data-sm-vertex="/g) || []).length;
      if (verts !== (m.n - 1) * (m.n - 1)) fail(`szinminta L${level}/${seed}: ${verts} sarokpont`);
      const bw = task('szinminta').build(new Rng(`szm|${seed}|${level}`), level, { color: false }).body(false);
      if (!bw.includes('data-sm-card=')) fail(`szinminta L${level}/${seed}: fekete-fehér nézet hibás`);
    }
  }
}

/* ── szín és forma: minden lépés színe és formája szerepel a két oldalon ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('szinkez').build(new Rng(`skz|${seed}|${level}`), level);
      const m = b.model;
      const lSet = new Set(m.leftOrder);
      const rSet = new Set(m.rightOrder);
      for (const st of m.steps) {
        if (!lSet.has(st.c)) fail(`szinkez L${level}/${seed}: hiányzó bal szín (${st.c})`);
        if (!rSet.has(st.s)) fail(`szinkez L${level}/${seed}: hiányzó jobb forma (${st.s})`);
      }
      const html = b.body(false);
      if ((html.match(/data-sk-step="/g) || []).length !== m.stepCount) fail(`szinkez L${level}/${seed}: hibás lépésszám`);
      const bw = task('szinkez').build(new Rng(`skz|${seed}|${level}`), level, { color: false }).body(false);
      if (!bw.includes('<pattern ')) fail(`szinkez L${level}/${seed}: hiányzó FF mintázat`);
    }
  }
}

/* ── QR-kód generátor: keresőminták, időzítősor és SVG ── */
{
  for (const url of ['https://agytorna.hu/muhely/?s=abc', 'https://agytorna.hu/muhely/?s=' + 'x'.repeat(210)]) {
    const mat = qrMatrix(url);
    if (!mat) { fail(`QR: null (${url.length})`); continue; }
    const n = mat.length;
    if (mat[0][0] !== 1 || mat[3][3] !== 1 || mat[0][n - 1] !== 1 || mat[n - 1][0] !== 1) fail(`QR: hibás keresőminta`);
    if (mat[6][8] !== 1 || mat[6][9] !== 0 || mat[8][6] !== 1) fail('QR: hibás időzítő minta');
    if (mat[n - 8][8] !== 1) fail('QR: hiányzó sötét modul');
    const svg = qrSVG(url);
    if (!svg.includes('sheet-qr__svg') || !svg.includes('<path')) fail('QR: hibás SVG');
  }
}

/* ── mérleg: kiegyensúlyozott sorok, legfeljebb 4 sor, jó válasz ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 10; seed++) {
      const b = task('merleg').build(new Rng(`mg|${seed}|${level}`), level);
      const m = b.model;
      if (m.rows.length > 4) fail(`mérleg L${level}/${seed}: ${m.rows.length} sor`);
      let q = null;
      for (const row of m.rows) {
        const lv = row.left.reduce((a, k) => a + m.values[k], 0);
        if (row.right === '?') { q = row; continue; }
        const rv = row.right.reduce((a, k) => a + m.values[k], 0);
        if (lv !== rv) fail(`mérleg L${level}/${seed}: nem kiegyensúlyozott`);
      }
      if (!q) fail(`mérleg L${level}/${seed}: nincs kérdés`);
      if (q.answer !== q.left.reduce((a, k) => a + m.values[k], 0)) fail(`mérleg L${level}/${seed}: rossz válasz`);
      if (q.answer < 1 || q.answer > 60) fail(`mérleg L${level}/${seed}: a válasz tartományon kívül (${q.answer})`);
      // minden sor elférjen a lapon
      const html = b.body(false);
      for (const mt of html.matchAll(/ y="([\d.]+)"/g)) {
        if (+mt[1] > 630) fail(`mérleg L${level}/${seed}: kifut a lapról (y=${mt[1]})`);
      }
    }
  }
}

/* ── tükörkép saját raszterképpel: felezés és méretezés ── */
{
  const customImage = { src: 'data:image/png;base64,AAA', w: 400, h: 300, name: 'Minta' };
  const l80 = task('tukor-kep').build(new Rng('tkc1'), 2, { side: 'left', customImage, customImageScale: 80 });
  const r80 = task('tukor-kep').build(new Rng('tkc2'), 2, { side: 'right', customImage, customImageScale: 80 });
  const l40 = task('tukor-kep').build(new Rng('tkc3'), 2, { side: 'left', customImage, customImageScale: 40 });
  const lHtml = l80.body(false);
  const rHtml = r80.body(false);
  const lAns = l80.body(true);
  const lBox = lHtml.match(/<svg x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" overflow="hidden"><image /);
  const rBox = rHtml.match(/<svg x="([\d.]+)" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" overflow="hidden"><image /);
  const sBox = l40.body(false).match(/<svg x="[\d.]+" y="[\d.]+" width="([\d.]+)" height="([\d.]+)" overflow="hidden"><image /);
  if (!lBox || !rBox || !sBox) fail('tükörkép saját kép: hiányzó vágott <image> elem');
  else {
    if (Math.abs(Number(lBox[1]) + Number(lBox[2]) - 500) > 0.2) fail(`tükörkép bal saját kép nem a tengelyig ér (${lBox[1]}+${lBox[2]})`);
    if (Math.abs(Number(rBox[1]) - 500) > 0.2) fail(`tükörkép jobb saját kép nem a tengelytől indul (${rBox[1]})`);
    if (Math.abs(Number(sBox[1]) * 2 - Number(lBox[2])) > 0.2) fail(`tükörkép méretezés aránytalan (${sBox[1]} vs ${lBox[2]})`);
  }
  if ((lAns.match(/<image /g) || []).length !== 2 || !lAns.includes('scale(-1 1)')) {
    fail('tükörkép saját kép: megoldókulcs nem tükrözi a képet');
  }
}

/* ── feladatonkénti egyedi üzenet / szólista + sorrendtartás ── */
{
  const sA = buildSheet({
    items: [
      { id: 'jelkod', v: 0, m: 'ELSŐ ÜZENET' },
      { id: 'kodolt', v: 0, m: 'MÁSODIK TITOK' },
      { id: 'jelkod', v: 1, m: 'HARMADIK JEL' },
    ],
    level: 2,
    seed: 55,
    head: {},
  });
  const uA = sA.pages.flat();
  const ansOf = (u) => [...u.body(true).matchAll(/<i>([^<]+)<\/i>/g)].map((m) => m[1]).join('');
  const a0 = ansOf(uA[0]);
  const a2 = ansOf(uA[2]);
  if (!a0.includes('ELSŐ') || !a2.includes('HARMADIK') || a0 === a2) {
    fail(`jelkód egyedi üzenetek ütköztek/hibásak: "${a0}" vs "${a2}"`);
  }
  const kAns = [...uA[1].body(true).matchAll(/<text[^>]*font-weight="600"[^>]*>([A-ZÁÉÍÓÖŐÚÜŰ])<\/text>/g)].map((m) => m[1]).join('');
  if (!kAns.includes('MÁSODIK')) fail(`kódolt egyedi üzenet hibás: "${kAns}"`);

  // átrendezve a szövegek kövessék a saját feladatukat
  const sB = buildSheet({
    items: [
      { id: 'jelkod', v: 1, m: 'HARMADIK JEL' },
      { id: 'kodolt', v: 0, m: 'MÁSODIK TITOK' },
      { id: 'jelkod', v: 0, m: 'ELSŐ ÜZENET' },
    ],
    level: 2,
    seed: 55,
    head: {},
  });
  const uB = sB.pages.flat();
  if (!ansOf(uB[0]).includes('HARMADIK') || !ansOf(uB[2]).includes('ELSŐ')) {
    fail('átrendezés után a feladatszintű egyedi üzenet nem követte a feladatot');
  }
}

/* ── analóg óra: legalább 6 óra, érvényes óra/perc és két mező óránként ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('ora').build(new Rng(`ora|${seed}|${level}`), level);
      const m = b.model;
      if (m.clocks.length < 6) fail(`óra L${level}/${seed}: kevés óra (${m.clocks.length})`);
      const seen = new Set();
      for (const cl of m.clocks) {
        if (cl.h < 1 || cl.h > 12 || cl.m < 0 || cl.m > 59) fail(`óra L${level}/${seed}: érvénytelen idő (${cl.h}:${cl.m})`);
        if (level === 1 && cl.m !== 0 && cl.m !== 30) fail(`óra L1/${seed}: ${cl.m} nem egész/fél`);
        if (level === 2 && cl.m % 5 !== 0) fail(`óra L2/${seed}: ${cl.m} nem 5 perces`);
        seen.add(`${cl.h}:${cl.m}`);
      }
      if (seen.size !== m.clocks.length) fail(`óra L${level}/${seed}: ismétlődő időpont`);
      const html = b.body(false);
      const blanks = (html.match(/data-blank="1"/g) || []).length;
      const draws = (html.match(/data-clock-draw="/g) || []).length;
      if (blanks + draws * 2 !== m.clocks.length * 2) fail(`óra L${level}/${seed}: ${blanks} mező + ${draws} rajzóra (${m.clocks.length * 2} helyett)`);
      const bRead = task('ora').build(new Rng(`ora|${seed}|${level}`), level, { oraMode: 'read' });
      if ((bRead.body(false).match(/data-blank="1"/g) || []).length !== m.clocks.length * 2) fail(`óra read L${level}/${seed}: hibás mezőszám`);
      const bDraw = task('ora').build(new Rng(`ora|${seed}|${level}`), level, { oraMode: 'draw' });
      if ((bDraw.body(false).match(/data-clock-draw="/g) || []).length !== m.clocks.length) fail(`óra draw L${level}/${seed}: hibás óraszám`);
      for (const mt of html.matchAll(/ y="([\d.]+)"/g)) {
        if (+mt[1] > 630) fail(`óra L${level}/${seed}: kifut a lapról (y=${mt[1]})`);
      }
    }
  }
}

/* ── shikaku (téglalap-felosztás): teljes lefedés + szigorúan egyedi megoldás ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('shikaku').build(new Rng(`shk|${seed}|${level}`), level);
      const m = b.model;
      const areaSum = m.boxes.reduce((a, x) => a + x.w * x.h, 0);
      if (areaSum !== m.n * m.n) fail(`shikaku L${level}/${seed}: területösszeg ${areaSum} != ${m.n * m.n}`);
      if (solveShikaku(m.n, m.clues, 2) !== 1) fail(`shikaku L${level}/${seed}: nem egyedi megoldás`);
      const html = b.body(false);
      if ((html.match(/data-cell="/g) || []).length !== m.n * m.n) fail(`shikaku L${level}/${seed}: hibás cellaszám`);
    }
  }
}

/* ── kockaháló: szigorúan 1 érvényes kocka a 4 jelölt közül ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('kocka').build(new Rng(`kck|${seed}|${level}`), level);
      const m = b.model;
      for (const [r, row] of m.rows.entries()) {
        const validSet = new Set(validCubeViews(row.cells, row.marks).map((v) => v.join('|')));
        const valids = row.options.map((o, i) => (validSet.has(o.join('|')) ? i : -1)).filter((i) => i >= 0);
        if (valids.length !== 1 || valids[0] !== row.answerIdx) {
          fail(`kocka L${level}/${seed}/${r}: érvényes jelöltek ${JSON.stringify(valids)} (várt: ${row.answerIdx})`);
        }
      }
      const html = b.body(false);
      if ((html.match(/data-kocka-row="/g) || []).length !== m.rows.length * 4) fail(`kocka L${level}/${seed}: hibás jelöltszám`);
    }
  }
}

/* ── képes keresztrejtvény: kereszteződő szavak és egyező rácsbetűk ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('kepes').build(new Rng(`kps|${seed}|${level}`), level);
      const m = b.model;
      const words = m.placed.map((p) => p.word);
      if (new Set(words).size !== words.length) fail(`kepes L${level}/${seed}: ismétlődő szó`);
      for (const p of m.placed) {
        const dr = p.dir === 'V' ? 1 : 0, dc = p.dir === 'H' ? 1 : 0;
        const chars = [...p.word];
        for (let i = 0; i < chars.length; i++) {
          if (m.board[p.r + i * dr][p.c + i * dc] !== chars[i]) fail(`kepes L${level}/${seed}: betűeltérés (${p.word})`);
        }
      }
      const expectedCells = m.board.flat().filter(Boolean).length;
      const html = b.body(false);
      if ((html.match(/data-kp-cell="/g) || []).length !== expectedCells) fail(`kepes L${level}/${seed}: hibás mezőszám`);
    }
  }
}

/* ── kétkezes irány–jel: minden lépés iránya és száma megvan ── */
{
  for (const level of [1, 2, 3]) {
    for (let seed = 1; seed <= 12; seed++) {
      const b = task('iranykez').build(new Rng(`irk|${seed}|${level}`), level);
      const m = b.model;
      const lSet = new Set(m.leftOrder), rSet = new Set(m.rightOrder);
      for (const st of m.steps) {
        if (!lSet.has(st.c) || !rSet.has(st.s)) fail(`iranykez L${level}/${seed}: hiányzó elem`);
      }
      if ((b.body(false).match(/data-sk-step="/g) || []).length !== m.stepCount) fail(`iranykez L${level}/${seed}: lépésszám eltér`);
    }
  }
}

/* ── feladatonkénti nehézség és diszlexiabarát szellős mód ── */
{
  const sh = buildSheet({
    items: [{ id: 'sudoku', v: 0, l: 1 }, { id: 'sudoku', v: 0, l: 3 }],
    level: 2,
    seed: 101,
  });
  const units = sh.pages.flat();
  if (units.length !== 2) fail('feladatonkénti nehézség: hibás darabszám');
  if (units[0].jobLevel !== 1 || units[1].jobLevel !== 3) fail('feladatonkénti nehézség nem érvényesült');
  if (!units[0].customLevel || !units[1].customLevel) fail('customLevel jelző hiányzik');
  const htmlAiry = sheetHTML({ items: [{ id: 'szokereso', v: 0 }], level: 2, seed: 101, airy: true, head: {} });
  if (!htmlAiry.includes('page--airy')) fail('page--airy osztály hiányzik');
}

/* ── országos vaktérkép: 3 mód, 3 szint, 3 alaptérkép, érvényes adatok ── */
{
  for (const level of [1, 2, 3]) {
    for (const vakterkepMode of ['valasztos', 'holvan', 'hianyzo']) {
      for (const vakterkepLayer of ['teljes', 'megyek', 'vizek', 'hatar']) {
        const b = task('vakterkep').build(new Rng(`vk|${level}|${vakterkepMode}|${vakterkepLayer}`), level, { vakterkepMode, vakterkepLayer });
        const m = b.model;
        if (m.mode !== vakterkepMode) fail(`vakterkep mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (vakterkepMode === 'valasztos') {
          if (m.questions.length !== 3) fail(`vakterkep választós L${level}: ${m.questions.length} kérdés`);
          for (const q of m.questions) {
            if (new Set(q.choices).size !== 4) fail(`vakterkep választós L${level}: ismétlődő opció`);
            if (level === 1 && q.target.cap !== 1) fail(`vakterkep választós L1: ${q.target.name} nem megyeszékhely`);
            if (level === 2 && q.target.pop < 20000 && q.target.cap !== 1) fail(`vakterkep választós L2: ${q.target.name} < 20e (${q.target.pop})`);
          }
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail('vakterkep választós: hibás gombszám');
        } else if (vakterkepMode === 'holvan') {
          if (m.targets.length !== 3) fail(`vakterkep holvan L${level}: ${m.targets.length} cél`);
          if (level === 1 && m.targets.some((t) => t.cap !== 1)) fail('vakterkep holvan L1: nem csak megyeszékhely');
          if (!html.includes('data-vk-map="1"')) fail('vakterkep holvan: hiányzó térképmező');
        } else {
          const shownSet = new Set(m.shown.map((c) => c.name));
          if (shownSet.has(m.missing.name)) fail('vakterkep hiányzó: a hiányzó város a térképen van');
          if (level === 1 && m.missing.cap !== 1) fail(`vakterkep hiányzó L1: ${m.missing.name} nem megyeszékhely`);
          if (new Set(m.choices).size !== 4) fail('vakterkep hiányzó: ismétlődő választási lehetőség');
          const inShown = m.choices.filter((c) => shownSet.has(c)).length;
          if (inShown !== 3) fail(`vakterkep hiányzó: ${inShown} jelölt van a térképen 3 helyett`);
        }
        if (HU_LAKES.length < 4) fail(`vakterkep tavak hiányosak (${HU_LAKES.length})`);
        if (HU_RIVERS.length < 20) fail(`vakterkep folyók hiányosak (${HU_RIVERS.length})`);
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) {
            if (+mt[1] > 635) fail(`vakterkep ${vakterkepMode} L${level}: kifut a lapról (y=${mt[1]})`);
          }
        }
      }
    }
  }
}

/* ── közigazgatás: 3 mód (megye-nev, megye-terkep, jaras-terkep), 3 szint, színezett & ff ── */
{
  if (HU_DISTRICTS.length !== 174) fail(`kozigazgatas: 174 járás helyett ${HU_DISTRICTS.length}`);
  if (HU_COUNTY_SETTLEMENTS.length !== 19) fail(`kozigazgatas: 19 megye helyett ${HU_COUNTY_SETTLEMENTS.length}`);
  const countySettlementMap = new Map(HU_COUNTY_SETTLEMENTS.map(([c, gt, lt]) => [c, { gt: new Set(gt), lt: new Set(lt) }]));
  if (!countySettlementMap.get('Somogy')?.lt.has('Attala') || countySettlementMap.get('Tolna')?.lt.has('Attala')) {
    fail('Attala megyei besorolása hibás (Somogyhoz kell tartoznia)');
  }
  const kzMeta = task('kozigazgatas');
  if (/vármegy/i.test(`${kzMeta.name} ${kzMeta.hint}`)) fail('kozigazgatas meta: tiltott kifejezés');

  for (const level of [1, 2, 3]) {
    for (const kozigazgatasMode of ['megye-nev', 'megye-terkep', 'jaras-terkep']) {
      for (const color of [true, false]) {
        const b = kzMeta.build(new Rng(`kz|${level}|${kozigazgatasMode}|${color}`), level, {
          kozigazgatasMode,
          kozigazgatasLayer: 'teljes',
          color,
        });
        const m = b.model;
        if (m.mode !== kozigazgatasMode) fail(`kozigazgatas mód eltér: ${m.mode}`);
        if (m.questions.length !== 3) fail(`kozigazgatas ${kozigazgatasMode} L${level}: ${m.questions.length} kérdés`);

        const targetKeys = m.questions.map((q) => q.county || q.target.name);
        if (new Set(targetKeys).size !== 3) fail(`kozigazgatas ${kozigazgatasMode} L${level}: ismétlődő cél`);

        for (const q of m.questions) {
          if (new Set(q.choices).size !== 4) fail(`kozigazgatas ${kozigazgatasMode} L${level}: ismétlődő opció`);
          if (kozigazgatasMode === 'megye-nev') {
            if (q.clues.length !== 4 || new Set(q.clues).size !== 4) fail(`kozigazgatas megye-nev L${level}: hibás településszám`);
            const sets = countySettlementMap.get(q.county);
            for (const sName of q.clues) {
              if (sName === q.county) fail(`kozigazgatas megye-nev: egyező név (${sName})`);
              if (level === 1 && !sets.gt.has(sName)) fail(`kozigazgatas megye-nev L1: ${sName} nem >1000`);
              if (level === 3 && !sets.lt.has(sName)) fail(`kozigazgatas megye-nev L3: ${sName} nem <1000`);
            }
          }
        }

        const html = b.body(false);
        const ansHtml = b.body(true);
        if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`kozigazgatas ${kozigazgatasMode}: hibás gombszám`);
        for (const out of [html, ansHtml, b.title, b.instruction]) {
          if (/vármegy/i.test(out)) fail(`kozigazgatas ${kozigazgatasMode}: tiltott kifejezés az SVG/szövegben`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) {
            if (+mt[1] > 635) fail(`kozigazgatas ${kozigazgatasMode} L${level}: kifut a lapról (y=${mt[1]})`);
          }
        }
      }
    }
  }
}

/* ── megyei vaktérkép: mind a 19 megye × 2 mód × 3 szint ── */
{
  const mgMeta = task('megyei');
  if (COUNTY_NAMES.length !== 19) fail(`megyei: 19 megye helyett ${COUNTY_NAMES.length}`);
  if (/vármegy/i.test(`${mgMeta.name} ${mgMeta.hint}`)) fail('megyei meta: tiltott kifejezés');

  for (const megyeiCounty of COUNTY_NAMES) {
    for (const level of [1, 2, 3]) {
      for (const megyeiMode of ['valasztos', 'holvan']) {
        const b = mgMeta.build(new Rng(`mg|${megyeiCounty}|${level}|${megyeiMode}`), level, {
          megyeiMode,
          megyeiCounty,
          megyeiLayer: 'teljes',
          color: level % 2 === 1,
        });
        const m = b.model;
        if (m.county !== megyeiCounty) fail(`megyei megye eltér: ${m.county} !== ${megyeiCounty}`);
        if (m.mode !== megyeiMode) fail(`megyei mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (megyeiMode === 'valasztos') {
          if (m.questions.length !== 3) fail(`megyei választós ${megyeiCounty}: ${m.questions.length} kérdés`);
          for (const q of m.questions) {
            if (new Set(q.choices).size !== 4) fail(`megyei választós ${megyeiCounty} L${level}: ismétlődő opció`);
          }
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`megyei választós ${megyeiCounty}: hibás gombszám`);
        } else {
          if (m.targets.length !== 3) fail(`megyei holvan ${megyeiCounty}: ${m.targets.length} cél`);
          if (!html.includes('data-vk-map="1"')) fail(`megyei holvan ${megyeiCounty}: hiányzó térképmező`);
        }
        for (const out of [html, ansHtml, b.title, b.instruction]) {
          if (/vármegy/i.test(out)) fail(`megyei ${megyeiCounty}: tiltott kifejezés`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) {
            if (+mt[1] > 635) fail(`megyei ${megyeiCounty} ${megyeiMode} L${level}: kifut a lapról (y=${mt[1]})`);
          }
        }
      }
    }
  }
}

/* ── anatómia: 4 téma × 2 mód × 3 szint ── */
{
  const anMeta = task('anatomia');
  for (const anatomiaTopic of ANATOMY_TOPIC_IDS) {
    for (const level of [1, 2, 3]) {
      for (const anatomiaMode of ['valasztos', 'mutasd']) {
        const b = anMeta.build(new Rng(`an|${anatomiaTopic}|${level}|${anatomiaMode}`), level, {
          anatomiaMode,
          anatomiaTopic,
          color: level !== 2,
          uid: `${anatomiaTopic}-${level}-${anatomiaMode}`,
        });
        const m = b.model;
        if (m.topic !== anatomiaTopic) fail(`anatomia téma eltér: ${m.topic}`);
        if (m.mode !== anatomiaMode) fail(`anatomia mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (html.includes('<image')) fail(`anatomia ${anatomiaTopic}: nem megengedett raszteres <image>`);
        if (anatomiaMode === 'valasztos') {
          if (m.questions.length !== 3) fail(`anatomia választós ${anatomiaTopic}: ${m.questions.length} kérdés`);
          for (const q of m.questions) {
            if (new Set(q.choices).size !== 4) fail(`anatomia választós ${anatomiaTopic} L${level}: ismétlődő opció`);
          }
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`anatomia választós ${anatomiaTopic}: hibás gombszám`);
        } else {
          if (m.targets.length !== 3) fail(`anatomia mutasd ${anatomiaTopic}: ${m.targets.length} cél`);
          if (!html.includes('data-vk-pixel="1"')) fail(`anatomia mutasd ${anatomiaTopic}: hiányzó pixel-térkép`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) {
            if (+mt[1] > 635) fail(`anatomia ${anatomiaTopic} ${anatomiaMode} L${level}: kifut a lapról (y=${mt[1]})`);
          }
        }
      }
    }
  }
}

/* ── táj és vízrajz vaktérkép: 3 mód × 3 szint × színezett/ff ── */
{
  if (HU_NATURE_RIVERS.length < 22) fail(`termeszet: kevés folyó (${HU_NATURE_RIVERS.length})`);
  if (HU_NATURE_LAKES.length !== 4) fail(`termeszet: 4 tó helyett ${HU_NATURE_LAKES.length}`);
  if (HU_LANDSCAPES.length < 28) fail(`termeszet: kevés tájegység (${HU_LANDSCAPES.length})`);
  const tnMeta = task('termeszet');
  for (const level of [1, 2, 3]) {
    for (const termeszetMode of ['vizrajz', 'taj-hegy', 'holvan']) {
      for (const color of [true, false]) {
        const b = tnMeta.build(new Rng(`tn|${level}|${termeszetMode}|${color}`), level, { termeszetMode, termeszetLayer: 'teljes', color });
        const m = b.model;
        if (m.mode !== termeszetMode) fail(`termeszet mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (termeszetMode === 'holvan') {
          if (m.targets.length !== 3 || new Set(m.targets.map((t) => t.id)).size !== 3) fail(`termeszet holvan L${level}: ismétlődő cél`);
          if (!html.includes('data-vk-zone=')) fail(`termeszet holvan L${level}: hiányzó data-vk-zone`);
        } else {
          if (m.questions.length !== 3 || new Set(m.questions.map((q) => q.target.id)).size !== 3) fail(`termeszet ${termeszetMode}: ismétlődő cél`);
          for (const q of m.questions) if (new Set(q.choices).size !== 4) fail(`termeszet ${termeszetMode}: ismétlődő opció`);
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`termeszet ${termeszetMode}: hibás gombszám`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) if (+mt[1] > 635) fail(`termeszet ${termeszetMode} L${level}: kifut y=${mt[1]}`);
        }
      }
    }
  }
}

/* ── Európa, további 5 kontinens és az USA 50 állama: 3 mód × 3 szint × színezett/ff ── */
{
  const regions = [
    { id: 'europa', optKey: 'europaMode', terkep: 'orszag-terkep', items: EU_COUNTRIES, minItems: 40 },
    { id: 'afrika', optKey: 'afrikaMode', terkep: 'orszag-terkep', items: AF_ITEMS, minItems: 50 },
    { id: 'azsia', optKey: 'azsiaMode', terkep: 'orszag-terkep', items: AS_ITEMS, minItems: 45 },
    { id: 'eszak-amerika', optKey: 'eszakAmerikaMode', terkep: 'orszag-terkep', items: NA_ITEMS, minItems: 20 },
    { id: 'del-amerika', optKey: 'delAmerikaMode', terkep: 'orszag-terkep', items: SA_ITEMS, minItems: 12 },
    { id: 'oceania', optKey: 'oceaniaMode', terkep: 'orszag-terkep', items: OC_ITEMS, minItems: 14 },
    { id: 'usa', optKey: 'usaMode', terkep: 'allam-terkep', items: US_ITEMS, minItems: 50 },
  ];
  for (const r of regions) {
    if (r.items.length < r.minItems) fail(`${r.id}: kevés elem (${r.items.length} < ${r.minItems})`);
    for (const [, nm, , , cx, cy, capX, capY] of r.items) {
      if (cx < 8 || cx > 632 || cy < 8 || cy > 552) fail(`${r.id} ${nm}: középpont a kereten kívül (${cx}, ${cy})`);
      if (capX < 8 || capX > 632 || capY < 8 || capY > 552) fail(`${r.id} ${nm}: főváros a kereten kívül (${capX}, ${capY})`);
    }
    const meta = task(r.id);
    for (const level of [1, 2, 3]) {
      for (const mode of [r.terkep, 'fovaros', 'holvan']) {
        for (const color of [true, false]) {
          const b = meta.build(new Rng(`${r.id}|${level}|${mode}|${color}`), level, { [r.optKey]: mode, color, uid: `${r.id}-${level}-${mode}` });
          const m = b.model;
          if (m.mode !== mode) fail(`${r.id} mód eltér: ${m.mode}`);
          const html = b.body(false);
          const ansHtml = b.body(true);
          if (mode === 'holvan') {
            if (m.targets.length !== 3 || new Set(m.targets.map((t) => t.id)).size !== 3) fail(`${r.id} holvan L${level}: ismétlődő cél`);
            if (!html.includes('data-vk-zone=')) fail(`${r.id} holvan L${level}: hiányzó data-vk-zone`);
          } else {
            if (m.questions.length !== 3 || new Set(m.questions.map((q) => q.target.id)).size !== 3) fail(`${r.id} ${mode}: ismétlődő cél`);
            for (const q of m.questions) if (new Set(q.choices).size !== 4) fail(`${r.id} ${mode}: ismétlődő opció`);
            if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`${r.id} ${mode}: hibás gombszám`);
          }
          for (const out of [html, ansHtml]) {
            for (const mt of out.matchAll(/ y="([\d.]+)"/g)) if (+mt[1] > 635) fail(`${r.id} ${mode} L${level}: kifut y=${mt[1]}`);
          }
        }
      }
    }
  }
}

/* ── Budapest vaktérkép: 3 mód × 3 szint × színezett/ff ── */
{
  if (BP_DISTRICTS.length !== 23) fail(`budapest: 23 kerület helyett ${BP_DISTRICTS.length}`);
  if (BP_BRIDGES.length < 10) fail(`budapest: kevés híd (${BP_BRIDGES.length})`);
  const bpMeta = task('budapest');
  for (const level of [1, 2, 3]) {
    for (const budapestMode of ['kerulet-terkep', 'hidak', 'holvan']) {
      for (const color of [true, false]) {
        const b = bpMeta.build(new Rng(`bp|${level}|${budapestMode}|${color}`), level, { budapestMode, color, uid: `bp-${level}-${budapestMode}` });
        const m = b.model;
        if (m.mode !== budapestMode) fail(`budapest mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (budapestMode === 'holvan') {
          if (m.targets.length !== 3 || new Set(m.targets.map((t) => t.roman)).size !== 3) fail(`budapest holvan L${level}: ismétlődő cél`);
          if (!html.includes('data-vk-zone=')) fail(`budapest holvan L${level}: hiányzó data-vk-zone`);
        } else {
          if (m.questions.length !== 3) fail(`budapest ${budapestMode}: hibás kérdésszám`);
          for (const q of m.questions) if (new Set(q.choices).size !== 4) fail(`budapest ${budapestMode}: ismétlődő opció`);
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`budapest ${budapestMode}: hibás gombszám`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) if (+mt[1] > 635) fail(`budapest ${budapestMode} L${level}: kifut y=${mt[1]}`);
        }
      }
    }
  }
}

/* ── Európa domborzat és vízrajz: 3 mód × 3 szint × színezett/ff ── */
{
  if (EU_RIVERS.length < 22) fail(`europa-termeszet: kevés folyó (${EU_RIVERS.length})`);
  if (EU_LAKES.length < 8) fail(`europa-termeszet: kevés tó (${EU_LAKES.length})`);
  if (EU_SEAS.length < 14) fail(`europa-termeszet: kevés tenger (${EU_SEAS.length})`);
  if (EU_LANDFORMS.length < 22) fail(`europa-termeszet: kevés táj/hegység (${EU_LANDFORMS.length})`);
  const etMeta = task('europa-termeszet');
  for (const level of [1, 2, 3]) {
    for (const europaTermeszetMode of ['vizrajz', 'domborzat', 'holvan']) {
      for (const color of [true, false]) {
        const b = etMeta.build(new Rng(`et|${level}|${europaTermeszetMode}|${color}`), level, { europaTermeszetMode, color, uid: `et-${level}-${europaTermeszetMode}` });
        const m = b.model;
        if (m.mode !== europaTermeszetMode) fail(`europa-termeszet mód eltér: ${m.mode}`);
        const html = b.body(false);
        const ansHtml = b.body(true);
        if (europaTermeszetMode === 'holvan') {
          if (m.targets.length !== 3 || new Set(m.targets.map((t) => t.id)).size !== 3) fail(`europa-termeszet holvan L${level}: ismétlődő cél`);
          if (!html.includes('data-vk-zone=')) fail(`europa-termeszet holvan L${level}: hiányzó data-vk-zone`);
        } else {
          if (m.questions.length !== 3 || new Set(m.questions.map((q) => q.target.id)).size !== 3) fail(`europa-termeszet ${europaTermeszetMode}: ismétlődő cél`);
          for (const q of m.questions) if (new Set(q.choices).size !== 4) fail(`europa-termeszet ${europaTermeszetMode}: ismétlődő opció`);
          if ((html.match(/data-vk-choice="/g) || []).length !== 12) fail(`europa-termeszet ${europaTermeszetMode}: hibás gombszám`);
        }
        for (const out of [html, ansHtml]) {
          for (const mt of out.matchAll(/ y="([\d.]+)"/g)) if (+mt[1] > 635) fail(`europa-termeszet ${europaTermeszetMode} L${level}: kifut y=${mt[1]}`);
        }
      }
    }
  }
}

/* ── Okos lapkitöltés (üres féloldalak összevonása) ── */
{
  const packed = packPages([{ id: 'a', weight: 1 }, { id: 'b', weight: 2 }, { id: 'c', weight: 1 }]);
  if (packed.length !== 2 || packed[0].map((x) => x.id).join(',') !== 'a,c' || packed[1][0].id !== 'b') {
    fail(`packPages hibásan csomagolt: ${JSON.stringify(packed)}`);
  }
}

console.log(errors ? `\n${errors} hiba.` : '\nMinden belső ellenőrzés rendben.');
process.exit(errors ? 1 : 0);
