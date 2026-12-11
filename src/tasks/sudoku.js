import { svgWrap, text, line, rect } from '../svg.js';

function valid(g, n, bw, bh, r, c, v) {
  for (let i = 0; i < n; i++) if (g[r][i] === v || g[i][c] === v) return false;
  const br = Math.floor(r / bh) * bh, bc = Math.floor(c / bw) * bw;
  for (let i = 0; i < bh; i++) for (let j = 0; j < bw; j++) if (g[br + i][bc + j] === v) return false;
  return true;
}

function makeSolution(n, bw, bh, rng) {
  const g = Array.from({ length: n }, () => Array(n).fill(0));
  const vals = Array.from({ length: n }, (_, i) => i + 1);
  function rec(pos) {
    if (pos === n * n) return true;
    const r = Math.floor(pos / n), c = pos % n;
    for (const v of rng.shuffle(vals)) {
      if (valid(g, n, bw, bh, r, c, v)) {
        g[r][c] = v;
        if (rec(pos + 1)) return true;
        g[r][c] = 0;
      }
    }
    return false;
  }
  rec(0);
  return g;
}

function countSolutions(grid, n, bw, bh, limit = 2) {
  const g = grid.map((r) => r.slice());
  let count = 0;
  function rec() {
    let er = -1, ec = -1;
    outer: for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (g[r][c] === 0) { er = r; ec = c; break outer; }
    }
    if (er === -1) { count++; return; }
    for (let v = 1; v <= n; v++) {
      if (valid(g, n, bw, bh, er, ec, v)) {
        g[er][ec] = v;
        rec();
        g[er][ec] = 0;
        if (count >= limit) return;
      }
    }
  }
  rec();
  return count;
}

export default {
  id: 'sudoku',
  name: 'Minisudoku',
  hint: '4×4 vagy 6×6',
  build(rng, level, opts = {}) {
    const n = level === 1 ? 4 : 6;
    const bh = 2, bw = n === 4 ? 2 : 3;
    const solution = makeSolution(n, bw, bh, rng);
    const puzzle = solution.map((r) => r.slice());

    const targetRemove = [7, 13, 17][level - 1];
    const cells = rng.shuffle(
      Array.from({ length: n * n }, (_, i) => [Math.floor(i / n), i % n])
    );
    let removed = 0;
    for (const [r, c] of cells) {
      if (removed >= targetRemove) break;
      if (puzzle[r][c] === 0) continue;
      const keep = puzzle[r][c];
      puzzle[r][c] = 0;
      if (countSolutions(puzzle, n, bw, bh, 2) !== 1) puzzle[r][c] = keep;
      else removed++;
    }

    const SIDE = n === 4 ? 480 : 540;
    const cell = SIDE / n;
    const gx = (1000 - SIDE) / 2, gy = (640 - SIDE) / 2;

    const body = (answers) => {
      let s = '';
      if (opts.color) {
        for (let br = 0; br < n / bh; br++) {
          for (let bc = 0; bc < n / bw; bc++) {
            if ((br + bc) % 2 === 0) {
              s += rect(gx + bc * bw * cell, gy + br * bh * cell, bw * cell, bh * cell, { fill: '#eff4fc' });
            }
          }
        }
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const v = puzzle[r][c];
          if (v) {
            s += text(gx + c * cell + cell / 2, gy + r * cell + cell / 2 + 1, String(v), { size: cell * 0.52, weight: 500 });
          } else if (answers) {
            s += text(gx + c * cell + cell / 2, gy + r * cell + cell / 2 + 1, String(solution[r][c]), {
              size: cell * 0.52, weight: 500, fill: opts.color ? '#c2402a' : '#8a9290',
            });
          }
        }
      }
      // vékony rács
      for (let i = 0; i <= n; i++) {
        s += line(gx, gy + i * cell, gx + SIDE, gy + i * cell, '#cfd5cd', 1.1);
        s += line(gx + i * cell, gy, gx + i * cell, gy + SIDE, '#cfd5cd', 1.1);
      }
      // vastag dobozhatárok
      for (let i = 0; i <= n; i++) {
        const w = i % bh === 0 ? 3.2 : 0;
        if (w) s += line(gx, gy + i * cell, gx + SIDE, gy + i * cell, '#14181a', w);
        const w2 = i % bw === 0 ? 3.2 : 0;
        if (w2) s += line(gx + i * cell, gy, gx + i * cell, gy + SIDE, '#14181a', w2);
      }
      s += rect(gx, gy, SIDE, SIDE, { stroke: '#14181a', width: 3.2 });

      // kattintható cellák a rajz módhoz (a nyomtatást nem érinti)
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          s += rect(gx + c * cell + 0.6, gy + r * cell + 0.6, cell - 1.2, cell - 1.2, {
            fill: 'transparent',
            extra: ` data-cell="${r},${c}" data-v="${solution[r][c]}"${puzzle[r][c] ? ' data-given="1"' : ''}`,
          });
        }
      }

      return svgWrap(1000, 640, s, ` data-gx="${gx}" data-gy="${gy}" data-cs="${cell}" data-n="${n}"`);
    };

    return {
      title: `Minisudoku ${n}×${n}`,
      instruction: `Töltsd ki a rácsot úgy, hogy minden sorban, minden oszlopban és minden vastag vonallal határolt téglalapban az 1–${n} számok pontosan egyszer szerepeljenek!`,
      weight: 1,
      body,
    };
  },
};
