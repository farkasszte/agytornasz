/* Kétkezes vonal: a lap két oldalán két vonal, amit egyszerre kell
   végighúzni (bal és jobb kéz). A jobb oldal vagy a bal tükörképe, vagy egy
   másik alakzat (ez a két külön feladattípus).

   A görbéket saját parametrikus generátorok adják: spirálok, cikk-cakk,
   hullám, hurkok, ívek, lépcsők, púpok, tüskék, egymásba zárt sokszögek,
   nyolcas. A paraméterek (kanyarok, amplitúdó, irány) a seedtől függenek,
   így sok változat van; a pontsor a fél lap dobozára van igazítva. */

import { svgWrap } from '../svg.js';

const W = 1000, H = 640;
const BOX_W = 340, BOX_H = 470;
const MARGIN = 12;
const LEFT_X = 70;
const RIGHT_X = W - LEFT_X - BOX_W; // a jobb oldali doboz bal éle
const TOP_Y = 85;

/* ── görbe-családok ───────────────────────────────────────────── */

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

function pathLen(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return d;
}

/* szögletes spirál befelé */
function spiralSquare(turns, gap) {
  const S = 100;
  const g = S * (gap / 100);
  const pts = [{ x: 0, y: 0 }];
  let l = 0, t = 0, r = S, b = S;
  for (let i = 0; i < turns; i++) {
    pts.push({ x: r, y: t });
    pts.push({ x: r, y: b });
    l += g;
    if (r - l < g) break;
    pts.push({ x: l, y: b });
    b -= g;
    if (b - t < g) break;
    pts.push({ x: l, y: t });
    r -= g;
    if (r - l < g) break;
    pts.push({ x: r, y: t });
    t += g;
    if (b - t < g) break;
  }
  return pts;
}

/* körspirál befelé */
function spiralRound(turns, steps = 220) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * Math.PI * 2;
    const r = 100 * (1 - 0.86 * (i / steps));
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return pts;
}

/* cikk-cakk */
function zigzag(n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push({ x: (i % 2) * 100, y: (100 * i) / n });
  return pts;
}

/* hullám */
function wave(n, amp) {
  const pts = [];
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: 50 + amp * Math.sin(t * n * Math.PI * 2), y: 100 * t });
  }
  return pts;
}

/* hullám növekvő amplitúdóval */
function waveGrow(n, amp) {
  const pts = [];
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: 50 + amp * (0.3 + 0.7 * t) * Math.sin(t * n * Math.PI * 2), y: 100 * t });
  }
  return pts;
}

/* hurkok (rugó) */
function loops(n, amp) {
  const pts = [];
  const steps = 260;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    pts.push({ x: 50 + amp * Math.cos(a), y: 100 * t });
  }
  return pts;
}

/* ívek (egymásba forduló félkörök) */
function arcs(n, r = 50) {
  const pts = [];
  const seg = 26;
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

/* lépcsők */
function staircase(n, run) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    pts.push({ x: (run * i) / n, y: (100 * i) / n });
    if (i < n) pts.push({ x: (run * i) / n, y: (100 * (i + 1)) / n });
  }
  return pts;
}

/* púpok (sorozatos félkörök egy vonalon) */
function humps(n) {
  const pts = [];
  const seg = 18;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI * (i / seg);
      pts.push({ x: (100 * (k + i / seg)) / n, y: 100 - 60 * Math.sin(a) });
    }
  }
  return pts;
}

/* tüskék (hegyes háromszögek sora) */
function spikes(n, amp) {
  const pts = [];
  for (let i = 0; i <= n * 2; i++) pts.push({ x: (100 * i) / (n * 2), y: i % 2 ? 100 - amp : 100 });
  return pts;
}

/* egymásba zárt sokszögek, egy vonallal összekötve */
function nested(sides, count) {
  const pts = [];
  const R0 = 48;
  for (let k = 0; k < count; k++) {
    const R = R0 - k * (R0 / (count + 0.4));
    const phase = -Math.PI / 2;
    for (let i = 0; i <= sides; i++) {
      const a = phase + (i / sides) * Math.PI * 2;
      pts.push({ x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) });
    }
  }
  return pts;
}

/* csillagsokszög spirál (5–8 ágú) */
function starPoly(points, count) {
  const pts = [];
  const R0 = 50;
  for (let k = 0; k < count; k++) {
    const R = R0 - k * (R0 / (count + 0.5));
    for (let i = 0; i <= points * 2; i++) {
      const a = -Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
      const r = i % 2 ? R * 0.45 : R;
      pts.push({ x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) });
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

/* hurkok egy vízszintes tengelyen */
function coilAcross(n, amp) {
  const pts = [];
  const steps = 260;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    pts.push({ x: 100 * t, y: 50 + amp * Math.cos(a) });
  }
  return pts;
}

const FAMILIES = {
  spiralSquare: (rng, level) => spiralSquare([2, 3, 4, 5][rng.int(4)], [16, 12, 10, 8][rng.int(4)]),
  spiralRound: (rng, level) => spiralRound(2 + rng.int(3) * 0.75),
  zigzag: (rng, level) => zigzag(5 + rng.int(7)),
  wave: (rng, level) => wave(2 + rng.int(4) * 0.5, 26 + rng.int(18)),
  waveGrow: (rng, level) => waveGrow(3 + rng.int(3) * 0.5, 20 + rng.int(16)),
  loops: (rng, level) => loops(3 + rng.int(6), 18 + rng.int(14)),
  arcs: (rng, level) => arcs(2 + rng.int(4)),
  staircase: (rng, level) => staircase(4 + rng.int(6), 60 + rng.int(35)),
  humps: (rng, level) => humps(3 + rng.int(4)),
  spikes: (rng, level) => spikes(3 + rng.int(5), 40 + rng.int(40)),
  tri: () => nested(3, 3),
  hex: (rng) => nested(6, 2 + rng.int(2)),
  quad: (rng) => nested(4, 3 + rng.int(2)),
  star: (rng) => starPoly(5 + rng.int(3), 2 + rng.int(2)),
  eight: () => eight(),
  coilAcross: (rng) => coilAcross(3 + rng.int(4), 22 + rng.int(14)),
};

const FAMILY_KEYS = Object.keys(FAMILIES);

/* néha tükrözzük függőlegesen vagy forgassuk el a görbét — így több
   változat van, és a gyerek minden irányban gyakorol */
function transform(pts, rng) {
  const flipY = rng.chance(0.4);
  const rot = rng.chance(0.3);
  let out = flipY ? pts.map((p) => ({ x: p.x, y: -p.y })) : pts;
  if (rot) out = out.map((p) => ({ x: p.y, y: p.x }));
  return out;
}

function makeShape(rng, level, key) {
  const pts = transform(FAMILIES[key](rng, level), rng);
  return { key, pts: norm(pts) };
}

/* ── rajzolás ─────────────────────────────────────────────────── */

/* bal doboz: LEFT_X + x; jobb doboz: tükrözve vagy ugyanúgy eltolva */
function sx(x, mode) {
  if (mode === 'left') return LEFT_X + x;
  if (mode === 'mirror') return W - (LEFT_X + x);
  return RIGHT_X + x;
}

const svgPath = (pts, mode) =>
  'M ' + pts.map((p) => `${sx(p.x, mode).toFixed(1)} ${(TOP_Y + p.y).toFixed(1)}`).join(' L ');

const dot = (x, y, r, fill) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`;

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
        const leftLen = pathLen(left.pts);
        // más családból jöjjön, és a hossza se legyen azonos
        const others = FAMILY_KEYS.filter((k) => k !== left.key);
        let best = null, bestDiff = Infinity;
        for (let i = 0; i < 20; i++) {
          const key = others[i % others.length];
          const cand = makeShape(rng, level, key);
          const d = Math.abs(pathLen(cand.pts) - leftLen) / leftLen;
          if (d < bestDiff) { best = cand; bestDiff = d; }
          if (d < 0.1) break;
        }
        right = best;
      } else {
        right = left;
      }

      const colorL = opts.color ? '#c2402a' : '#14181a';
      const colorR = opts.color ? '#1f4fbf' : '#14181a';
      const modeR = pair === 'different' ? 'right' : 'mirror';

      const body = () => {
        let s = '';
        s += `<path d="${svgPath(left.pts, 'left')}" fill="none" stroke="${colorL}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        s += `<path d="${svgPath(right.pts, modeR)}" fill="none" stroke="${colorR}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;

        // kezdő- és végpont: a nagyobb pont a kezdés
        const p0L = left.pts[0], p1L = left.pts[left.pts.length - 1];
        const p0R = right.pts[0], p1R = right.pts[right.pts.length - 1];
        s += dot(sx(p0L.x, 'left'), TOP_Y + p0L.y, 7.5, colorL);
        s += dot(sx(p1L.x, 'left'), TOP_Y + p1L.y, 5, colorL);
        s += dot(sx(p0R.x, modeR), TOP_Y + p0R.y, 7.5, colorR);
        s += dot(sx(p1R.x, modeR), TOP_Y + p1R.y, 5, colorR);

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
