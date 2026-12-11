import { svgWrap, line } from '../svg.js';

const W = 800, H = 1040;

function carve(rng, cols, rows) {
  const h = Array.from({ length: rows + 1 }, () => Array(cols).fill(true));
  const v = Array.from({ length: rows }, () => Array(cols + 1).fill(true));
  const seen = Array.from({ length: rows }, () => Array(cols).fill(false));
  const stack = [[0, 0]];
  seen[0][0] = true;

  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const opts = [];
    if (r > 0 && !seen[r - 1][c]) opts.push([-1, 0]);
    if (r < rows - 1 && !seen[r + 1][c]) opts.push([1, 0]);
    if (c > 0 && !seen[r][c - 1]) opts.push([0, -1]);
    if (c < cols - 1 && !seen[r][c + 1]) opts.push([0, 1]);
    if (!opts.length) { stack.pop(); continue; }

    const [dr, dc] = rng.pick(opts);
    const nr = r + dr, nc = c + dc;
    if (dr === -1) h[r][c] = false;
    if (dr === 1) h[r + 1][c] = false;
    if (dc === -1) v[r][c] = false;
    if (dc === 1) v[r][c + 1] = false;
    seen[nr][nc] = true;
    stack.push([nr, nc]);
  }

  v[0][0] = false;              // bejárat, bal felső
  v[rows - 1][cols] = false;    // kijárat, jobb alsó
  return { h, v };
}

function solve(maze, cols, rows) {
  const { h, v } = maze;
  const prev = new Map();
  const key = (r, c) => r * cols + c;
  const q = [[0, 0]];
  const seen = new Set([key(0, 0)]);
  while (q.length) {
    const [r, c] = q.shift();
    if (r === rows - 1 && c === cols - 1) break;
    const moves = [];
    if (r > 0 && !h[r][c]) moves.push([r - 1, c]);
    if (r < rows - 1 && !h[r + 1][c]) moves.push([r + 1, c]);
    if (c > 0 && !v[r][c]) moves.push([r, c - 1]);
    if (c < cols - 1 && !v[r][c + 1]) moves.push([r, c + 1]);
    for (const [nr, nc] of moves) {
      if (seen.has(key(nr, nc))) continue;
      seen.add(key(nr, nc));
      prev.set(key(nr, nc), [r, c]);
      q.push([nr, nc]);
    }
  }
  const path = [];
  let cur = [rows - 1, cols - 1];
  while (cur) {
    path.push(cur);
    cur = prev.get(key(cur[0], cur[1]));
  }
  return path.reverse();
}

export default {
  id: 'labirintus',
  name: 'Labirintus',
  hint: 'út a kijáratig',
  build(rng, level, opts = {}) {
    const conf = [
      { cols: 13, rows: 19 },
      { cols: 17, rows: 25 },
      { cols: 23, rows: 33 },
    ][level - 1];
    const { cols, rows } = conf;
    const maze = carve(rng, cols, rows);
    const path = solve(maze, cols, rows);

    const cs = Math.min((W - 96) / cols, (H - 110) / rows);
    const ox = (W - cols * cs) / 2;
    const oy = (H - rows * cs) / 2;
    const sw = Math.max(2, cs * 0.11);

    const body = (answers) => {
      let s = '';
      const cx = (c) => ox + c * cs;
      const cy = (r) => oy + r * cs;

      for (let r = 0; r <= rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (maze.h[r][c]) s += line(cx(c) - sw / 2, cy(r), cx(c + 1) + sw / 2, cy(r), '#14181a', sw, ` data-wall="h,${r},${c}"`);
        }
      }
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c <= cols; c++) {
          if (maze.v[r][c]) s += line(cx(c), cy(r) - sw / 2, cx(c), cy(r + 1) + sw / 2, '#14181a', sw, ` data-wall="v,${r},${c}"`);
        }
      }

      // bejárat / kijárat nyilak
      const a = cs * 0.34;
      const startCol = opts.color ? '#157a43' : '#14181a';
      const endCol = opts.color ? '#bd3a2b' : '#14181a';
      s += `<path d="M${ox - sw * 2 - a} ${oy + cs / 2 - a} L${ox - sw * 2} ${oy + cs / 2} L${ox - sw * 2 - a} ${oy + cs / 2 + a}" fill="none" stroke="${startCol}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;
      s += `<path d="M${ox + cols * cs + sw * 2 - a} ${oy + rows * cs - cs / 2 - a} L${ox + cols * cs + sw * 2} ${oy + rows * cs - cs / 2} L${ox + cols * cs + sw * 2 - a} ${oy + rows * cs - cs / 2 + a}" fill="none" stroke="${endCol}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`;

      if (answers) {
        const pts = path.map(([r, c]) => `${cx(c) + cs / 2},${cy(r) + cs / 2}`).join(' ');
        s += `<polyline points="${pts}" fill="none" stroke="${opts.color ? '#c2402a' : '#8a9290'}" stroke-width="${Math.max(2, cs * 0.2)}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
      }

      return svgWrap(W, H, s, ` data-cs="${cs}" data-ox="${ox}" data-oy="${oy}" data-cols="${cols}" data-rows="${rows}"`);
    };

    return {
      title: 'Labirintus',
      instruction:
        'Találd meg az utat a bal felső sarokból a jobb alsóig! Tollal kövesd a vonalat — ha zsákutcába érsz, onnan vissza kell jönni.',
      weight: 2,
      body,
    };
  },
};
