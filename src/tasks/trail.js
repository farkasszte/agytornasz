import { svgWrap, text } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* A pontok rács-cellákban ülnek, a sorrend pedig Hamilton-út a rácson:
   minden cellát pontosan egyszer érint, ezért a vonal nem metszheti önmagát.
   A kis jitter csak díszítés; metszés esetén újragenerálunk. */

function neighbours(i, cols, rows) {
  const c = i % cols, r = (i / cols) | 0, out = [];
  if (c > 0) out.push(i - 1);
  if (c < cols - 1) out.push(i + 1);
  if (r > 0) out.push(i - cols);
  if (r < rows - 1) out.push(i + cols);
  return out;
}

function hamiltonian(rng, cols, rows) {
  const n = cols * rows;
  const used = new Array(n).fill(false);
  const path = [];

  const dfs = (i) => {
    used[i] = true;
    path.push(i);
    if (path.length === n) return true;

    const cand = rng
      .shuffle(neighbours(i, cols, rows).filter((j) => !used[j]))
      .map((j) => ({ j, deg: neighbours(j, cols, rows).filter((k) => !used[k]).length }))
      .sort((a, b) => a.deg - b.deg); // Warnsdorff: a zsákutca előbb

    for (const { j } of cand) if (dfs(j)) return true;

    used[i] = false;
    path.pop();
    return false;
  };

  return dfs(rng.int(n)) ? path : null;
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function cuts(a, b, c, d) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b);
  const d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function isSimple(points) {
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = i + 1; j < points.length - 1; j++) {
      if (j === i + 1) continue; // közös végpont, nem metszés
      if (cuts(points[i], points[i + 1], points[j], points[j + 1])) return false;
    }
  }
  return true;
}

function snakePath(cols, rows) {
  const path = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) path.push(r * cols + (r % 2 ? cols - 1 - c : c));
  }
  return path;
}

export default {
  id: 'trail',
  name: 'Szám–betű vonal',
  hint: '1 → A → 2 → B …',
  build(rng, level, opts = {}) {
    const [cols, rows] = [[4, 3], [4, 4], [5, 4]][level - 1];
    const cw = W / cols, ch = H / rows;

    const place = (path, jitter) =>
      path.map((cell, i) => {
        const c = cell % cols, r = (cell / cols) | 0;
        const isNum = i % 2 === 0;
        return {
          x: cw * (c + 0.5) + (rng.float() - 0.5) * cw * jitter,
          y: ch * (r + 0.5) + (rng.float() - 0.5) * ch * jitter,
          label: isNum ? String(Math.floor(i / 2) + 1) : LETTERS[Math.floor(i / 2)],
          filled: !isNum,
        };
      });

    let nodes = null;
    for (let attempt = 0; attempt < 60 && !nodes; attempt++) {
      let path = null;
      for (let k = 0; k < 8 && !path; k++) path = hamiltonian(rng, cols, rows);
      if (!path) continue;
      const cand = place(path, attempt < 45 ? 0.14 : 0);
      if (isSimple(cand)) nodes = cand;
    }

    // biztonsági háló: a kígyó-út rácson garantáltan metszésmentes
    if (!nodes) nodes = place(snakePath(cols, rows), 0);

    const body = (answers) => {
      let s = '';
      if (answers) {
        const pts = nodes.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(' ');
        s += `<polyline points="${pts}" fill="none" stroke="#c2402a" stroke-width="3.4" stroke-dasharray="9 7" opacity=".9"/>`;
      }
      const r = Math.min(30, Math.min(cw, ch) * 0.24);
      const numCol = opts.color ? '#1f4fbf' : '#14181a';
      const letCol = opts.color ? '#bd3a2b' : '#14181a';
      for (const n of nodes) {
        const ring = n.filled ? letCol : '#14181a';
        const fill = n.filled ? letCol : (opts.color ? '#ffffff' : '#ffffff');
        const textFill = n.filled ? '#ffffff' : (opts.color ? numCol : '#14181a');
        s += `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${ring}" stroke-width="${opts.color ? 2.6 : 2.2}"/>`;
        s += text(n.x, n.y + 1, n.label, {
          size: r * 0.92,
          cls: n.filled ? 'tsk-letter' : 'tsk-num',
          fill: textFill,
          weight: 600,
        });
      }
      return svgWrap(W, H, s);
    };

    return {
      title: 'Szám–betű vonal',
      instruction:
        'Kösd össze a pontokat sorban: 1 → A → 2 → B → 3 → C, egészen a végéig. A vonal nem keresztezi önmagát, és nem kell felemelni a ceruzát.',
      weight: 1,
      body,
    };
  },
};
