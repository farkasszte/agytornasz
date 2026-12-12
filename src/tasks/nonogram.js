/* Nonogram (kép-logika): a sor- és oszlopszámok alapján ki kell színezni a
   képet. A generátor ellenőrzi, hogy a megoldás egyedi legyen. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

/* egy sor összes mintája, amely megfelel a nyomoknak */
function rowPatterns(size, runs) {
  // üres sor: pontosan egy minta (csupa 0), nem duplikált sorok
  if (runs.length === 1 && runs[0] === 0) return [Array(size).fill(0)];
  const out = [];
  const place = (idx, runIdx, acc) => {
    if (runIdx === runs.length) { out.push([...acc]); return; }
    const len = runs[runIdx];
    const rest = runs.slice(runIdx + 1).reduce((a, b) => a + b + 1, 0);
    for (let start = idx; start + len + rest <= size; start++) {
      const next = [...acc];
      for (let i = 0; i < start - idx; i++) next.push(0);
      for (let i = 0; i < len; i++) next.push(1);
      place(start + len + 1, runIdx + 1, next);
    }
  };
  place(0, 0, []);
  return out.map((r) => { while (r.length < size) r.push(0); return r; });
}

function runsOf(line) {
  const r = [];
  let n = 0;
  for (const v of line) { if (v) n++; else if (n) { r.push(n); n = 0; } }
  if (n) r.push(n);
  return r.length ? r : [0];
}

export function solve(rowClues, colClues, size, limit = 2) {
  const rowOpts = rowClues.map((c) => rowPatterns(size, c));
  let count = 0;
  const grid = Array.from({ length: size }, () => Array(size).fill(0));
  /* Oszlop-ellenőrzés részleges rácson: a lezárt nyomok egyezzenek, a futó
     ne lépje túl a célt, és az utolsó sornál a teljes sor egyezzen. */
  const colOk = (c, upto) => {
    const col = grid.slice(0, upto + 1).map((r) => r[c]);
    const target = colClues[c];
    const partial = runsOf(col);
    const closed = upto === size - 1 ? partial.length : partial.length - 1;
    for (let i = 0; i < closed; i++) {
      if (i >= target.length || partial[i] !== target[i]) return false;
    }
    if (closed < partial.length && partial[closed] > (target[closed] ?? 0)) return false;
    if (upto === size - 1) return partial.join() === target.join();
    return true;
  };
  const rec = (r) => {
    if (count >= limit) return;
    if (r === size) { count++; return; }
    for (const opt of rowOpts[r]) {
      grid[r] = opt;
      let ok = true;
      for (let c = 0; c < size; c++) if (!colOk(c, r)) { ok = false; break; }
      if (ok) rec(r + 1);
      if (count >= limit) return;
    }
    grid[r] = Array(size).fill(0);
  };
  rec(0);
  return count;
}

/* Kézi tartalék-minták (akkor, ha a véletlen nem ad egyedi megoldást).
   Nem átló: az minden sorban egyetlen 1-est ad, amit a gyerek azonnal kitalál. */
const TEMPLATES = {
  5: [
    '01010|11111|11111|01110|00100',
    '00100|01110|11111|00100|00100',
    '00100|01110|11111|11011|11111',
    '01110|10101|11111|10001|01110',
  ],
  6: [
    '011010|111111|111111|111111|011110|001100',
    '001100|011110|111111|011110|001100|001100',
    '001100|011110|111111|111111|011000|001000',
    '011110|100001|101101|100001|011110|001100',
  ],
  7: [
    '0110110|1111111|1111111|1111111|0111110|0011100|0001000',
    '0001000|0011100|0111110|1111111|0011100|0011100|0011100',
    '0001000|0011100|0111110|1111111|1111111|1101011|1111111',
    '0000000|0110000|1111000|1111110|1111000|0110000|0000000',
    '0111110|1000001|1011101|1010101|1011101|1000001|0111110',
    '0011000|0111100|1111110|1111111|0011100|0011000|0010000',
  ],
};
const toGrid = (txt) => txt.split('|').map((row) => [...row].map((ch) => (ch === '1' ? 1 : 0)));
const fromGrid = (g) => g.map((r) => r.join('')).join('|');

/* Nem triviális-e: a csupa-egyes sor (permutációmátrix / átló) kizárva. */
function isTrivial(g, size) {
  const rowSums = g.map((r) => r.reduce((a, b) => a + b, 0));
  const colSums = Array.from({ length: size }, (_, c) => g.reduce((a, r) => a + r[c], 0));
  if (rowSums.every((n) => n === 1) && colSums.every((n) => n === 1)) return true; // átló / permutáció
  const fill = rowSums.reduce((a, b) => a + b, 0) / (size * size);
  if (fill < 0.34) return true; // túl üres: alig van mit kiszínezni
  return false;
}

export default {
  id: 'nonogram',
  name: 'Nonogram',
  hint: 'színezd ki a képet',
  build(rng, level, opts = {}) {
    const size = [5, 6, 7][level - 1];
    let grid = null, rowClues = null, colClues = null;

    for (let attempt = 0; attempt < 240; attempt++) {
      const density = 0.46 + rng.range(0, 20) / 100;
      const g = Array.from({ length: size }, () =>
        Array.from({ length: size }, () => (rng.next() < density ? 1 : 0)));
      if (isTrivial(g, size)) continue; // átló/permutáció kizárva
      const rows = g.map(runsOf);
      const cols = Array.from({ length: size }, (_, c) => runsOf(g.map((r) => r[c])));
      // túl sok üres sor/oszlop nem szép
      if (rows.filter((r) => r[0] === 0).length > 1) continue;
      if (cols.filter((c) => c[0] === 0).length > 1) continue;
      if (solve(rows, cols, size, 2) === 1) { grid = g; rowClues = rows; colClues = cols; break; }
    }
    if (!grid) {
      /* Tartalék: kézi minta (forgatva/tükrözve), majd 1–6 cella átbillentése
         — minden lépés után ellenőrizzük, hogy a megoldás egyedi maradt.
         Így nem ismétlődik ugyanaz a rács, és nem lesz belőle triviális átló. */
      const unique = (g) => {
        if (isTrivial(g, size)) return false;
        const r = g.map(runsOf);
        const c = Array.from({ length: size }, (_, i) => runsOf(g.map((row) => row[i])));
        return solve(r, c, size, 2) === 1;
      };
      for (const txt of rng.shuffle(TEMPLATES[size].slice())) {
        let g = toGrid(txt);
        if (rng.chance(0.5)) g = g.map((r) => [...r].reverse());
        const rot = rng.int(4);
        for (let i = 0; i < rot; i++) g = g[0].map((_, c) => g.map((r) => r[c]).reverse());
        if (!unique(g)) continue;
        const flips = 1 + rng.int(6);
        for (let i = 0; i < flips; i++) {
          const rr = rng.int(size), cc = rng.int(size);
          g[rr][cc] = g[rr][cc] ? 0 : 1;
          if (!unique(g)) g[rr][cc] = g[rr][cc] ? 0 : 1; // visszaállítás
        }
        grid = g;
        rowClues = g.map(runsOf);
        colClues = Array.from({ length: size }, (_, c) => runsOf(g.map((r) => r[c])));
        break;
      }
    }
    if (!grid) {
      /* utolsó háló: sávos minta (nem átló), a megoldás egyedi */
      grid = Array.from({ length: size }, (_, r) => Array.from({ length: size }, (_, c) => (c <= r ? 1 : 0)));
      rowClues = grid.map(runsOf);
      colClues = Array.from({ length: size }, (_, c) => runsOf(grid.map((r) => r[c])));
    }

    const body = (answers) => {
      let s = '';
      // a margók a leghosszabb jelzéssorból jönnek, hogy semmi ne lógjon ki
      const maxRow = Math.max(...rowClues.map((r) => r.length));
      const maxCol = Math.max(...colClues.map((c) => c.length));
      const left = 30 + maxRow * 24;
      const topPad = 24 + maxCol * 22;
      const cell = Math.min(64, (W - left - 40) / size, (H - topPad - 60) / size);
      const gx = left, gy = topPad;

      // oszlopfők
      colClues.forEach((cl, c) => {
        cl.forEach((n, i) => {
          s += text(gx + c * cell + cell / 2, gy - 12 - (cl.length - 1 - i) * 20, String(n), { size: 16, fill: '#3b4344' });
        });
      });
      // sorfők
      rowClues.forEach((rl, r) => {
        rl.forEach((n, i) => {
          s += text(gx - 14 - (rl.length - 1 - i) * 22, gy + r * cell + cell / 2, String(n), { size: 16, anchor: 'end', fill: '#3b4344' });
        });
      });

      for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) {
        const x = gx + c * cell, y = gy + r * cell;
        s += rect(x, y, cell, cell, {
          stroke: '#c9cfc6', width: 1,
          extra: answers ? '' : ` data-cell="${r},${c}" data-v="${grid[r][c]}"`,
        });
        if (answers && grid[r][c]) s += rect(x + 2, y + 2, cell - 4, cell - 4, { fill: opts.color ? '#c2402a' : '#14181a' });
      }
      s += rect(gx, gy, size * cell, size * cell, { stroke: '#14181a', width: 2.4 });
      s += text(W / 2, H - 26, 'Színezd ki azokat a mezőket, amelyek megfelelnek a sor- és oszlopszámoknak!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      title: 'Nonogram',
      instruction: 'A sorok és oszlopok melletti számok azt mondják meg, hány egymás utáni mező van kitöltve. Színezd ki a képet!',
      weight: 1,
      body,
      model: { size, grid, rowClues, colClues, trivial: isTrivial(grid, size) },
    };
  },
};
