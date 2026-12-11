/* Kétkezes vonal: a lap két oldalán két vonal, amit egyszerre kell
   végighúzni (bal és jobb kéz). A jobb oldal vagy a bal tükörképe, vagy egy
   másik alakzat (ez a két külön feladattípus).

   A görbéket saját parametrikus generátorok adják: spirálok, cikk-cakk,
   hullám, hurkok, ívek, egymásba zárt sokszögek, nyolcas. Minden görbe
   pontsora normalizálva van a fél lap rácsára, a végét jelölő pontokkal. */

import { svgWrap } from '../svg.js';

const W = 1000, H = 640;
const BOX_W = 340, BOX_H = 470;
const MARGIN = 12;

/* ── görbe-családok (normalizált 0..1 koordinátán) ─────────────── */

function norm(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1e-6, maxX - minX), h = Math.max(1e-6, maxY - minY);
  const s = Math.min((BOX_W - 2 * MARGIN) / w, (BOX_H - 2 * MARGIN) / h);
  const ox = MARGIN + ((BOX_W - 2 * MARGIN) - w * s) / 2;
  const oy = MARGIN + ((BOX_H - 2 * MARGIN) - h * s) / 2;
  return points.map((p) => ({ x: ox + (p.x - minX) * s, y: oy + (p.y - minY) * s }));
}

function len(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return d;
}

/* szögletes spirál befelé: minden körben beljebb lép egy réssel */
function spiralSquare(turns, gap) {
  const S = 100;
  const g = (S * gap) / 100; // lépésköz: a fél oldal százaléka
  const pts = [{ x: 0, y: 0 }];
  let l = 0, t = 0, r = S, b = S;
  for (let i = 0; i < turns; i++) {
    pts.push({ x: r, y: t });            // jobbra
    pts.push({ x: r, y: b });            // le
    l += g;
    if (r - l < g) break;
    pts.push({ x: l, y: b });            // balra
    b -= g;
    if (b - t < g) break;
    pts.push({ x: l, y: t });            // fel
    r -= g;
    if (r - l < g) break;
    pts.push({ x: r, y: t });            // jobbra
    t += g;
    if (b - t < g) break;
  }
  return pts;
}

/* körspirál befelé */
function spiralRound(turns, steps = 220) {
  const pts = [];
  const cx = 0, cy = 0;
  const R = 100;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * Math.PI * 2;
    const r = R * (1 - 0.86 * (i / steps));
    pts.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) });
  }
  return pts;
}

/* cikk-cakk */
function zigzag(n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push({ x: i % 2 ? 100 : 0, y: (100 * i) / n });
  return pts;
}

/* hullám */
function wave(n, amp = 38) {
  const pts = [];
  const steps = 160;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: 50 + amp * Math.sin(t * n * Math.PI * 2), y: 100 * t });
  }
  return pts;
}

/* hurkok (rugó) */
function loops(n) {
  const pts = [];
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    pts.push({ x: 50 + 26 * Math.cos(a), y: 100 * t });
  }
  return pts;
}

/* ívek (egymásba forduló félkörök) */
function arcs(n, r = 50) {
  const pts = [];
  const seg = 24;
  for (let k = 0; k < n; k++) {
    const cy = r + k * 2 * r;
    const dir = k % 2 === 0 ? 1 : -1;
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI * (i / seg);
      pts.push({ x: 50 + dir * r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  }
  return pts;
}

/* egymásba zárt sokszögek, egy vonallal összekötve */
function nested(sides, count) {
  const pts = [];
  const cx = 50, cy = 50;
  for (let k = 0; k < count; k++) {
    const R = 48 - k * 13;
    const phase = -Math.PI / 2;
    for (let i = 0; i <= sides; i++) {
      const a = phase + (i / sides) * Math.PI * 2;
      pts.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) });
    }
  }
  return pts;
}

/* nyolcas (lemniszkáta) */
function eight(steps = 200) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    pts.push({ x: 50 + (52 * Math.cos(t)) / d, y: 50 + (52 * Math.sin(t) * Math.cos(t)) / d });
  }
  return pts;
}

const FAMILIES = {
  spiralSquare: (rng, level) => spiralSquare([2, 3, 4][level - 1], [9, 8, 7][level - 1]),
  spiralRound: (rng, level) => spiralRound([2.5, 3.5, 4.5][level - 1]),
  zigzag: (rng, level) => zigzag([6, 8, 10][level - 1]),
  wave: (rng, level) => wave([2.5, 3.5, 4.5][level - 1]),
  loops: (rng, level) => loops([4, 6, 8][level - 1]),
  arcs: (rng, level) => arcs([3, 4, 5][level - 1]),
  tri: () => nested(3, 3),
  hex: () => nested(6, 3),
  quad: () => nested(4, 4),
  eight: () => eight(),
};

const FAMILY_KEYS = Object.keys(FAMILIES);

function makeShape(rng, level, key) {
  const pts = FAMILIES[key](rng, level);
  return { key, pts: norm(pts) };
}

/* ── rajzolás ─────────────────────────────────────────────────── */

const toPath = (pts, mirror) =>
  'M ' + pts.map((p) => `${(mirror ? W - (70 + p.x) : 70 + p.x).toFixed(1)} ${(85 + p.y).toFixed(1)}`).join(' L ');

function dot(x, y, r, fill) {
  return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`;
}

function makeKetkez({ id, name, hint, pair }) {
  return {
    id,
    name,
    hint,
    build(rng, level, opts = {}) {
      const leftKey = opts.family && FAMILIES[opts.family] ? opts.family : rng.pick(FAMILY_KEYS);
      const left = makeShape(rng, level, leftKey);

      let right;
      if (pair === 'different') {
        // másik alakzat, de hasonló hosszúságú vonal — hogy a két kéz
        // ugyanabban az ütemben tudjon haladni
        const leftLen = len(left.pts);
        let best = null, bestDiff = Infinity;
        for (let i = 0; i < 14; i++) {
          const key = rng.pick(FAMILY_KEYS);
          const cand = makeShape(rng, level, key);
          const d = Math.abs(len(cand.pts) - leftLen) / leftLen;
          if (d < bestDiff) { best = cand; bestDiff = d; }
          if (d < 0.12) break;
        }
        right = best;
      } else {
        right = left;
      }

      const colorL = opts.color ? '#c2402a' : '#14181a';
      const colorR = opts.color ? '#1f4fbf' : '#14181a';

      const body = () => {
        let s = '';
        const dL = toPath(left.pts, false);
        const dR = toPath(right.pts, pair === 'different' ? false : true);
        s += `<path d="${dL}" fill="none" stroke="${colorL}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        s += `<path d="${dR}" fill="none" stroke="${colorR}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;

        // kezdő- és végpont: a nagyobb pont a kezdés
        const p0L = left.pts[0], p1L = left.pts[left.pts.length - 1];
        const p0R = right.pts[0], p1R = right.pts[right.pts.length - 1];
        const xr = (p, mirror) => (mirror ? W - (70 + p.x) : 70 + p.x);
        s += dot(70 + p0L.x, 85 + p0L.y, 7.5, colorL);
        s += dot(70 + p1L.x, 85 + p1L.y, 5, colorL);
        s += dot(xr(p0R, pair !== 'different'), 85 + p0R.y, 7.5, colorR);
        s += dot(xr(p1R, pair !== 'different'), 85 + p1R.y, 5, colorR);

        return svgWrap(W, H, s);
      };

      return {
        kind: 'ketkez',
        title: pair === 'different' ? `${name}: két különböző vonal` : name,
        instruction:
          pair === 'different'
            ? 'Tegyél egy-egy ujjad a két nagy pontra, és egyszerre húzd végig mindkét vonalat — a két kéz ugyanabban az ütemben haladjon, akkor is, ha a vonalak különbözőek!'
            : 'Tegyél egy-egy ujjad a két nagy pontra, és egyszerre húzd végig mindkét vonalat. A két vonal egymás tükörképe, a két kéz egyszerre mozogjon!',
        weight: 1,
        body,
      };
    },
  };
}

export const ketkezMirror = makeKetkez({
  id: 'ketkez',
  name: 'Kétkezes vonal',
  hint: 'két kéz, tükörkép',
  pair: 'mirror',
});

export const ketkezDifferent = makeKetkez({
  id: 'ketkez-par',
  name: 'Kétkezes vonal',
  hint: 'két kéz, két különböző vonal',
  pair: 'different',
});

export default ketkezMirror;
