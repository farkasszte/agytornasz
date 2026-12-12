/* Bűvös négyzet: minden sor, oszlop és a két főátló összege megegyezik.
   A generátor szigorú visszalépéses kereséssel ellenőrzi, hogy pontosan
   egyetlen megoldás létezzen. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const BASE_3 = [
  [8, 1, 6],
  [3, 5, 7],
  [4, 9, 2],
];

// klasszikus Dürer-féle 4×4-es bűvös négyzet (minden sor, oszlop és főátló = 34)
const BASE_4 = [
  [16, 3, 2, 13],
  [5, 10, 11, 8],
  [9, 6, 7, 12],
  [4, 15, 14, 1],
];

function transformSquare(grid, rng, base, step) {
  let g = grid.map((r) => [...r]);
  if (rng.chance(0.5)) g = g.map((r) => [...r].reverse());
  const rot = rng.int(4);
  for (let i = 0; i < rot; i++) g = g[0].map((_, c) => g.map((r) => r[c]).reverse());
  return g.map((r) => r.map((v) => base + step * (v - 1)));
}

/* Hány érvényes kitöltése van a bűvös négyzetnek a megadott értékkészletből. */
export function solveMagic(partial, pool, targetSum, limit = 2) {
  const n = partial.length;
  const grid = partial.map((r) => [...r]);
  const used = new Set();
  const blanks = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] == null) blanks.push([r, c]);
      else used.add(grid[r][c]);
    }
  }
  const avail = pool.filter((v) => !used.has(v));

  const lineOk = (vals) => {
    let sum = 0, miss = 0;
    for (const v of vals) {
      if (v == null) miss++;
      else sum += v;
    }
    if (miss === 0) return sum === targetSum;
    return sum < targetSum;
  };

  const cellOk = (r, c) => {
    if (!lineOk(grid[r])) return false;
    if (!lineOk(grid.map((row) => row[c]))) return false;
    if (r === c && !lineOk(grid.map((row, i) => row[i]))) return false;
    if (r + c === n - 1 && !lineOk(grid.map((row, i) => row[n - 1 - i]))) return false;
    return true;
  };

  let count = 0;
  const pickNextIdx = () => {
    let bestIdx = -1, bestEmpty = 99;
    for (let i = 0; i < blanks.length; i++) {
      const [r, c] = blanks[i];
      if (grid[r][c] != null) continue;
      const rMiss = grid[r].filter((v) => v == null).length;
      const cMiss = grid.filter((row) => row[c] == null).length;
      const m = Math.min(rMiss, cMiss);
      if (m < bestEmpty) { bestEmpty = m; bestIdx = i; }
    }
    return bestIdx;
  };

  const rec = (left) => {
    if (count >= limit) return;
    if (left === 0) { count++; return; }
    const idx = pickNextIdx();
    const [r, c] = blanks[idx];
    for (let i = 0; i < avail.length; i++) {
      const v = avail[i];
      if (used.has(v)) continue;
      grid[r][c] = v;
      used.add(v);
      if (cellOk(r, c)) rec(left - 1);
      used.delete(v);
      grid[r][c] = null;
      if (count >= limit) return;
    }
  };
  rec(blanks.length);
  return count;
}

export default {
  id: 'buvos',
  name: 'Bűvös négyzet',
  hint: 'sor, oszlop, átló egyforma',
  build(rng, level, opts = {}) {
    const n = level === 3 ? 4 : 3;
    const base = level === 1 ? 1 : level === 2 ? 1 + rng.int(6) : 1 + rng.int(4);
    const step = level === 2 ? rng.pick([1, 2]) : 1;
    const grid = transformSquare(n === 3 ? BASE_3 : BASE_4, rng, base, step);
    const magicSum = grid[0].reduce((a, b) => a + b, 0);
    const pool = grid.flat().sort((a, b) => a - b);
    const wantHoles = [4, 5, 7][level - 1];

    const coords = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) coords.push([r, c]);

    const partial = grid.map((r) => [...r]);
    const holeSet = new Set();
    for (const [r, c] of rng.shuffle(coords)) {
      if (holeSet.size >= wantHoles) break;
      const save = partial[r][c];
      partial[r][c] = null;
      if (solveMagic(partial, pool, magicSum, 2) === 1) {
        holeSet.add(`${r},${c}`);
      } else {
        partial[r][c] = save;
      }
    }

    const cell = n === 3 ? 116 : 96;
    const side = n * cell;
    const gx = (W - side) / 2;
    const gy = 112;
    const minV = pool[0], maxV = pool[pool.length - 1];
    const poolLabel = step === 1 ? `${minV}–${maxV}` : `${minV}–${maxV} (kettesével)`;

    const body = (answers) => {
      let s = '';
      s += text(W / 2, 42, `Bűvös összeg = ${magicSum}   ·   Használt számok: ${poolLabel}`, { size: 19, weight: 600, fill: '#3b4344' });

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = gx + c * cell, y = gy + r * cell;
          const isHole = holeSet.has(`${r},${c}`);
          const val = grid[r][c];
          s += rect(x, y, cell, cell, {
            stroke: isHole ? '#c9a227' : '#cfd5cd',
            width: isHole ? 1.8 : 1.2,
            fill: isHole ? '#fffdf3' : '#ffffff',
            extra: isHole && !answers ? ` data-blank="1" data-v="${val}"` : '',
          });
          if (!isHole || answers) {
            s += text(x + cell / 2, y + cell / 2 + 1, String(val), {
              size: n === 3 ? 38 : 32,
              weight: 600,
              fill: isHole ? (opts.color ? '#c2402a' : '#14181a') : '#14181a',
            });
          }
        }
      }
      s += rect(gx, gy, side, side, { stroke: '#14181a', width: 2.6 });
      s += text(W / 2, H - 34, `Minden sor, oszlop és a két főátló összege ${magicSum}. Minden szám pontosan egyszer szerepel.`, { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { n, grid, partial, pool, magicSum, holes: holeSet.size },
      title: 'Bűvös négyzet',
      instruction: `Töltsd ki a hiányzó mezőket úgy, hogy minden sor, oszlop és a két főátló összege is ${magicSum} legyen!`,
      weight: 1,
      body,
    };
  },
};
