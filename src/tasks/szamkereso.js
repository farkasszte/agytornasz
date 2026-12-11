import { svgWrap, text, line, rect } from '../svg.js';
import { PALETTE } from '../palette.js';

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];
const W = 1000, H = 640, SIDE = 540;

function seqAt(grid, r, c, dr, dc, len) {
  let s = '';
  for (let i = 0; i < len; i++) {
    const rr = r + dr * i, cc = c + dc * i;
    if (rr < 0 || cc < 0 || rr >= grid.length || cc >= grid.length) return null;
    s += grid[rr][cc] ?? '·';
  }
  return s;
}

function countOccurrences(grid, target) {
  let count = 0;
  const n = grid.length;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      for (const [dr, dc] of DIRS) {
        if (seqAt(grid, r, c, dr, dc, target.length) === target) count++;
      }
    }
  }
  return count;
}

function attempt(rng, n, count, len, unique = true) {
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const places = [];
  const used = new Set();

  const targets = [];
  while (targets.length < count) {
    let t = '';
    for (let i = 0; i < len; i++) t += String(rng.range(1, 9));
    if (!targets.includes(t) && !targets.some((x) => x.includes(t) || t.includes(x))) targets.push(t);
  }

  for (const t of targets) {
    let placed = false;
    for (let tries = 0; tries < 300 && !placed; tries++) {
      const [dr, dc] = rng.pick(DIRS);
      const rMin = dr >= 0 ? 0 : -(len - 1) * dr;
      const rMax = dr >= 0 ? n - 1 - (len - 1) * dr : n - 1;
      const cMin = dc >= 0 ? 0 : -(len - 1) * dc;
      const cMax = dc >= 0 ? n - 1 - (len - 1) * dc : n - 1;
      if (rMin > rMax || cMin > cMax) continue;
      const r0 = rng.range(rMin, rMax), c0 = rng.range(cMin, cMax);
      const cells = [];
      let free = true;
      for (let i = 0; i < len; i++) {
        const rr = r0 + dr * i, cc = c0 + dc * i;
        if (grid[rr][cc] !== null) { free = false; break; }
        cells.push([rr, cc]);
      }
      if (!free) continue;
      cells.forEach(([rr, cc], i) => { grid[rr][cc] = t[i]; });
      places.push({ target: t, cells, dir: [dr, dc] });
      placed = true;
    }
    if (!placed && !unique) continue;
    if (!placed) return null;
  }

  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (grid[r][c] === null) grid[r][c] = String(rng.range(1, 9));
  }

  if (unique) {
    for (const p of places) {
      if (countOccurrences(grid, p.target) !== 1) return null;
    }
  }
  return { grid, places, targets };
}

function draw(model, answers, n, color) {
  const cell = SIDE / n, gx = 26, gy = (H - SIDE) / 2;
  let s = '';

  if (answers) {
    model.places.forEach((p, pi) => {
      const col = color ? PALETTE[pi % PALETTE.length] : null;
      for (const [r, c] of p.cells) {
        s += rect(gx + c * cell + 1.6, gy + r * cell + 1.6, cell - 3.2, cell - 3.2, {
          fill: col ? col.tint : '#e6e8e3',
          stroke: col ? col.ink : 'none',
          width: col ? 1.1 : 0,
          rx: 3,
        });
      }
    });
  }

  for (let i = 0; i <= n; i++) {
    s += line(gx + i * cell, gy, gx + i * cell, gy + SIDE, '#d9ddd5', 1.1);
    s += line(gx, gy + i * cell, gx + SIDE, gy + i * cell, '#d9ddd5', 1.1);
  }
  s += rect(gx, gy, SIDE, SIDE, { stroke: '#14181a', width: 2.4 });

  const fs = cell * 0.55;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    s += text(gx + c * cell + cell / 2, gy + r * cell + cell / 2 + 1, model.grid[r][c], { size: fs, weight: 500, extra: ` data-cell="${r},${c}"` });
  }

  // kattintható cellarács (a kijelöléshez) — a számok fölött, átlátszóan
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    s += rect(gx + c * cell + 1.2, gy + r * cell + 1.2, cell - 2.4, cell - 2.4, {
      fill: 'transparent',
      extra: ` data-cell="${r},${c}"`,
    });
  }

  // jobb oldali lista
  const x = 616, w = 344;
  const rowH = 74;
  const targets = model.places.map((p) => p.target);
  const top = (H - targets.length * rowH) / 2 + 6;
  s += text(x, top - 34, 'Keresd meg ezeket:', { size: 17, anchor: 'start', fill: '#59625f' });
  targets.forEach((t, i) => {
    const y = top + i * rowH;
    const col = color ? PALETTE[i % PALETTE.length] : null;
    s += rect(x, y, w, rowH - 12, { stroke: col ? col.ink : '#c9cfc6', width: col ? 1.8 : 1.4, rx: 4, fill: '#ffffff', extra: ` data-target="${t}"` });
    if (col) s += `<rect x="${x}" y="${y + 2}" width="7" height="${rowH - 16}" rx="3" fill="${col.ink}"/>`;
    const step = 54;
    const startX = x + 14 + (w - 14 - (t.length - 1) * step) / 2;
    for (let k = 0; k < t.length; k++) {
      s += text(startX + k * step, y + (rowH - 12) / 2, t[k], { size: 34, weight: 500 });
    }
  });

  return svgWrap(W, H, s);
}

export default {
  id: 'szamkereso',
  name: 'Számkereső',
  hint: 'számsorok a rácsban',
  build(rng, level, opts = {}) {
    const conf = [
      { n: 12, count: 4, len: 3 },
      { n: 14, count: 5, len: 4 },
      { n: 16, count: 6, len: 4 },
    ][level - 1];

    let model = null;
    for (let i = 0; i < 60 && !model; i++) model = attempt(rng, conf.n, conf.count, conf.len, true);
    if (!model) model = attempt(rng, conf.n, conf.count, conf.len, false);
    if (!model) model = attempt(rng, 8, 3, 3, false);

    return {
      title: 'Számkereső',
      instruction:
        'Karikázd be a rácsban az alábbi számsorokat! Vízszintesen, függőlegesen és átlósan is bújhatnak, mindkét irányban.',
      weight: 1,
      body: (answers) => draw(model, answers, conf.n, opts.color),
    };
  },
};
