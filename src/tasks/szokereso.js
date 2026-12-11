import { svgWrap, text, rect } from '../svg.js';
import { PALETTE } from '../palette.js';

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];

const THEMES = [
  { name: 'állatok', words: ['CICA', 'KUTYA', 'LÓ', 'TEHÉN', 'BIRKA', 'KECSKE', 'NYÚL', 'RÓKA', 'MEDVE', 'FARKAS', 'EGÉR', 'BAGOLY', 'HAL', 'MADÁR'] },
  { name: 'gyümölcsök', words: ['ALMA', 'KÖRTE', 'SZILVA', 'MEGGY', 'BARACK', 'SZŐLŐ', 'DINNYE', 'CITROM', 'BANÁN', 'MÁLNA', 'SÁRGABARACK', 'EPER'] },
  { name: 'iskola', words: ['TÁBLA', 'PAD', 'TANÁR', 'KRÉTA', 'FÜZET', 'KÖNYV', 'TÁSKA', 'ÓRA', 'CERUZA', 'RADÍR', 'TEREM', 'UDVAR', 'SZÉK'] },
  { name: 'természet', words: ['HEGY', 'FOLYÓ', 'ERDŐ', 'TENGER', 'FELHŐ', 'ESŐ', 'NAP', 'SZÉL', 'MEZŐ', 'VÖLGY', 'PATAK', 'SZIKLA', 'DOMB', 'MOCSÁR', 'NÁD', 'FORRÁS'] },
  { name: 'konyha', words: ['KANÁL', 'VILLA', 'TÁNYÉR', 'BÖGRE', 'FAZÉK', 'KÉS', 'SERPENYŐ', 'CUKOR', 'LISZT', 'TEJ', 'CSÉSZE', 'POHÁR', 'KANNA', 'TÁL', 'SZŰRŐ'] },
];

/* Súlyozott töltőbetűk: minden betű annyiszor szerepel, ahányszor a magyar
   szövegben előfordul (közelítő gyakoriság), így a rács életszerűbb. A Q, W,
   X, Y kimarad: magyar szóban alig van, csak feltűnő lenne. */
const FILLER = (
  'E'.repeat(10) + 'A'.repeat(9) + 'T'.repeat(7) + 'L'.repeat(6) + 'N'.repeat(6) +
  'S'.repeat(5) + 'K'.repeat(5) + 'Á'.repeat(4) + 'R'.repeat(4) + 'M'.repeat(4) +
  'I'.repeat(4) + 'O'.repeat(4) + 'É'.repeat(3) + 'Z'.repeat(3) + 'G'.repeat(3) +
  'V'.repeat(2) + 'B'.repeat(2) + 'D'.repeat(2) + 'J'.repeat(2) + 'H'.repeat(2) +
  'F' + 'C' + 'P' + 'U' + 'Í' + 'Ó' + 'Ö' + 'Ő' + 'Ú' + 'Ü' + 'Ű'
).split('');

function place(rng, grid, n, word) {
  const len = word.length;
  for (let tries = 0; tries < 500; tries++) {
    const [dr, dc] = rng.pick(DIRS);
    const rMin = dr >= 0 ? 0 : -(len - 1) * dr;
    const rMax = dr >= 0 ? n - 1 - (len - 1) * dr : n - 1;
    const cMin = dc >= 0 ? 0 : -(len - 1) * dc;
    const cMax = dc >= 0 ? n - 1 - (len - 1) * dc : n - 1;
    if (rMin > rMax || cMin > cMax) continue;

    const r0 = rng.range(rMin, rMax), c0 = rng.range(cMin, cMax);
    const cells = [];
    let ok = true, overlap = 0;
    for (let i = 0; i < len; i++) {
      const rr = r0 + dr * i, cc = c0 + dc * i;
      const cur = grid[rr][cc];
      if (cur && cur !== word[i]) { ok = false; break; }
      if (cur === word[i]) overlap++;
      cells.push([rr, cc]);
    }
    if (!ok) continue;
    if (overlap > len - 2) continue;
    cells.forEach(([rr, cc], i) => { grid[rr][cc] = word[i]; });
    return { word, cells, dir: [dr, dc] };
  }
  return null;
}

function draw(model, answers, n, color) {
  const cell = 580 / n, gx = 30, gy = (640 - 580) / 2;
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

  s += rect(gx, gy, cell * n, cell * n, { stroke: '#14181a', width: 2.4 });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      s += text(gx + c * cell + cell / 2, gy + r * cell + cell / 2 + 1, model.grid[r][c], {
        size: cell * 0.52, weight: 500, extra: ` data-cell="${r},${c}"`,
      });
    }
  }

  // kattintható cellarács (a kijelöléshez) — a betűk fölött, átlátszóan
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    s += rect(gx + c * cell + 1.2, gy + r * cell + 1.2, cell - 2.4, cell - 2.4, {
      fill: 'transparent',
      extra: ` data-cell="${r},${c}"`,
    });
  }

  const lx = gx + cell * n + 46;
  const rowH = Math.min(46, 520 / model.places.length);
  const top = (640 - model.places.length * rowH) / 2;
  s += text(lx, top - 26, 'Keresd meg:', { size: 16, anchor: 'start', fill: '#59625f' });
  model.places.forEach((p, i) => {
    const y = top + i * rowH;
    const col = color ? PALETTE[i % PALETTE.length] : null;
    s += rect(lx, y + rowH / 2 - 7, 14, 14, { stroke: col ? col.ink : '#9aa29e', width: 1.4, fill: col ? col.ink : 'none', rx: 2 });
    s += text(lx + 26, y + rowH / 2, p.word, { size: 19, anchor: 'start', weight: 500, extra: ` data-target="${p.word}"` });
  });

  return svgWrap(1000, 640, s);
}

export default {
  id: 'szokereso',
  name: 'Szókereső',
  hint: 'rejtett szavak',
  build(rng, level, opts = {}) {
    const n = [10, 12, 14][level - 1];
    const want = [8, 10, 12][level - 1];
    const theme = rng.pick(THEMES);
    const pool = rng.shuffle(theme.words.filter((w) => w.length >= 3 && w.length <= n - 1));
    const chosen = pool.slice(0, want).sort((a, b) => b.length - a.length);

    const grid = Array.from({ length: n }, () => Array(n).fill(null));
    const places = [];
    for (const w of chosen) {
      const p = place(rng, grid, n, w);
      if (p) places.push(p);
    }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      if (!grid[r][c]) grid[r][c] = FILLER[rng.int(FILLER.length)];
    }

    return {
      title: 'Szókereső',
      instruction: `Téma: ${theme.name}. Karikázd be a jobb oldali listában szereplő szavakat! Vízszintesen, függőlegesen és átlósan is futhatnak.`,
      weight: 1,
      body: (answers) => draw({ grid, places }, answers, n, opts.color),
    };
  },
};
