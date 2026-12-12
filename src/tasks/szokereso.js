import { svgWrap, text, rect } from '../svg.js';
import { PALETTE } from '../palette.js';

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]];

const THEMES = [
  { name: 'állatok', words: ['CICA', 'KUTYA', 'TEHÉN', 'BIRKA', 'KECSKE', 'NYÚL', 'RÓKA', 'MEDVE', 'FARKAS', 'EGÉR', 'BAGOLY', 'HAL', 'MADÁR', 'SÜN', 'BÉKA', 'KACSA'] },
  { name: 'gyümölcsök', words: ['ALMA', 'KÖRTE', 'SZILVA', 'MEGGY', 'BARACK', 'SZŐLŐ', 'DINNYE', 'CITROM', 'BANÁN', 'MÁLNA', 'NARANCS', 'EPER', 'CSERESZNYE', 'RIBIZLI', 'SZEDER'] },
  { name: 'iskola', words: ['TÁBLA', 'PAD', 'TANÁR', 'KRÉTA', 'FÜZET', 'KÖNYV', 'TÁSKA', 'ÓRA', 'CERUZA', 'RADÍR', 'TEREM', 'UDVAR', 'SZÉK', 'TOLL', 'VONALZÓ'] },
  { name: 'természet', words: ['HEGY', 'FOLYÓ', 'ERDŐ', 'TENGER', 'FELHŐ', 'ESŐ', 'NAP', 'SZÉL', 'MEZŐ', 'VÖLGY', 'PATAK', 'SZIKLA', 'DOMB', 'MOCSÁR', 'NÁD', 'FORRÁS'] },
  { name: 'konyha', words: ['KANÁL', 'VILLA', 'TÁNYÉR', 'BÖGRE', 'FAZÉK', 'KÉS', 'SERPENYŐ', 'CUKOR', 'LISZT', 'TEJ', 'CSÉSZE', 'POHÁR', 'KANNA', 'TÁL', 'SZŰRŐ'] },
  { name: 'közlekedés', words: ['AUTÓ', 'BUSZ', 'VONAT', 'VILLAMOS', 'METRÓ', 'HAJÓ', 'REPÜLŐ', 'BICIKLI', 'MOTOR', 'ROLLER', 'KOMP', 'TAXI', 'TRAKTOR', 'KAMION', 'SÍN'] },
  { name: 'évszakok', words: ['TAVASZ', 'NYÁR', 'ŐSZ', 'TÉL', 'VIRÁG', 'HÓPEHELY', 'STRAND', 'SZÜRET', 'RÜGY', 'JÉG', 'FAGY', 'KÖD', 'ZÁPOR', 'HARMAT', 'LOMB', 'MELEG'] },
  { name: 'zene', words: ['ZONGORA', 'GITÁR', 'HEGEDŰ', 'DOB', 'FURULYA', 'FUVOLA', 'TROMBITA', 'HÁRFA', 'CSENGŐ', 'KÓRUS', 'DALLAM', 'RITMUS', 'HANG', 'KOTTA', 'ÉNEK', 'KONCERT'] },
  { name: 'űr', words: ['BOLYGÓ', 'CSILLAG', 'HOLD', 'RAKÉTA', 'ÜSTÖKÖS', 'GALAXIS', 'NAP', 'FÖLD', 'MARS', 'VÉNUSZ', 'SZATURNUSZ', 'METEOR', 'ŰRHAJÓ', 'KRÁTER', 'FÉNY', 'ÉGBOLT'] },
  { name: 'sport', words: ['FOCI', 'ÚSZÁS', 'FUTÁS', 'TENISZ', 'KOSÁR', 'SAKK', 'TORNA', 'VÍVÁS', 'EVEZÉS', 'ATLÉTIKA', 'SÍELÉS', 'LABDA', 'KAPU', 'VERSENY', 'EDZÉS', 'ÉREM'] },
  { name: 'testrészek', words: ['FEJ', 'KÉZ', 'LÁB', 'SZEM', 'FÜL', 'ORR', 'SZÁJ', 'KAR', 'UJJ', 'TÉRD', 'VÁLL', 'NYAK', 'HÁT', 'KÖNYÖK', 'BOKA', 'TENYÉR'] },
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

function parseCustomWords(raw) {
  if (!raw || typeof raw !== 'string') return [];
  const seen = new Set();
  const out = [];
  for (const part of raw.split(/[,;\n\r\t ]+/)) {
    const w = part.toLocaleUpperCase('hu-HU').replace(/[^A-ZÁÉÍÓÖŐÚÜŰ]/g, '');
    if (w.length < 2 || w.length > 16 || seen.has(w)) continue;
    seen.add(w);
    out.push(w);
    if (out.length >= 14) break;
  }
  return out;
}

function findOccurrences(grid, word) {
  const n = grid.length;
  const len = word.length;
  const out = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (grid[r][c] !== word[0]) continue;
      for (const [dr, dc] of DIRS) {
        const er = r + dr * (len - 1), ec = c + dc * (len - 1);
        if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
        let ok = true;
        const cells = [[r, c]];
        for (let i = 1; i < len; i++) {
          const rr = r + dr * i, cc = c + dc * i;
          if (grid[rr][cc] !== word[i]) { ok = false; break; }
          cells.push([rr, cc]);
        }
        if (ok) out.push({ cells });
      }
    }
  }
  return out;
}

function expectedCount(word) {
  return word === [...word].reverse().join('') ? 2 : 1;
}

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

function attempt(rng, n, words) {
  const grid = Array.from({ length: n }, () => Array(n).fill(null));
  const places = [];
  for (const w of words) {
    const p = place(rng, grid, n, w);
    if (p) places.push(p);
  }
  const locked = Array.from({ length: n }, () => Array(n).fill(false));
  for (const p of places) {
    for (const [r, c] of p.cells) locked[r][c] = true;
  }
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!grid[r][c]) grid[r][c] = FILLER[rng.int(FILLER.length)];
    }
  }

  for (let pass = 0; pass < 24; pass++) {
    let changed = false;
    for (const p of places) {
      const occ = findOccurrences(grid, p.word);
      if (occ.length <= expectedCount(p.word)) continue;
      const placedKey = p.cells.map(([r, c]) => `${r},${c}`).join(';');
      const revKey = p.cells.slice().reverse().map(([r, c]) => `${r},${c}`).join(';');
      for (const o of occ) {
        const k = o.cells.map(([r, c]) => `${r},${c}`).join(';');
        if (k === placedKey || k === revKey) continue;
        const freeCells = o.cells.filter(([r, c]) => !locked[r][c]);
        if (!freeCells.length) continue;
        const [rr, cc] = rng.pick(freeCells);
        const cur = grid[rr][cc];
        let next = FILLER[rng.int(FILLER.length)];
        for (let t = 0; t < 8 && next === cur; t++) next = FILLER[rng.int(FILLER.length)];
        if (next !== cur) {
          grid[rr][cc] = next;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  const unique = places.every((p) => findOccurrences(grid, p.word).length === expectedCount(p.word));
  return { grid, places, unique };
}

function draw(model, answers, n, color, airy = false) {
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

  // kattintható rács (airy értékét a paraméter adja)
  s += rect(gx, gy, cell * n, cell * n, { stroke: '#14181a', width: 2.4 });
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      s += text(gx + c * cell + cell / 2, gy + r * cell + cell / 2 + 1, model.grid[r][c], {
        size: cell * (airy ? 0.57 : 0.52), weight: airy ? 600 : 500, extra: ` data-cell="${r},${c}"`,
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
  const rowH = Math.min(46, 520 / Math.max(1, model.places.length));
  const top = (640 - model.places.length * rowH) / 2;
  s += text(lx, top - 26, 'Keresd meg:', { size: airy ? 18 : 16, anchor: 'start', fill: '#59625f' });
  model.places.forEach((p, i) => {
    const y = top + i * rowH;
    const col = color ? PALETTE[i % PALETTE.length] : null;
    s += rect(lx, y + rowH / 2 - 7, 14, 14, { stroke: col ? col.ink : '#9aa29e', width: 1.4, fill: col ? col.ink : 'none', rx: 2 });
    s += text(lx + 26, y + rowH / 2, p.word, { size: airy ? 21.5 : 19, anchor: 'start', weight: airy ? 600 : 500, extra: ` data-target="${p.word}"` });
  });

  return svgWrap(1000, 640, s);
}

export default {
  id: 'szokereso',
  name: 'Szókereső',
  hint: 'rejtett szavak',
  build(rng, level, opts = {}) {
    const baseN = [10, 12, 14][level - 1];
    const want = [8, 10, 12][level - 1];
    const custom = parseCustomWords(opts.customWords);
    let n = baseN;
    let themeName;
    let chosen;

    if (custom.length) {
      n = Math.min(16, Math.max(baseN, ...custom.map((w) => w.length)));
      themeName = 'saját szólista';
      chosen = custom.filter((w) => w.length <= n).sort((a, b) => b.length - a.length);
    } else {
      const theme = rng.pick(THEMES);
      themeName = theme.name;
      const pool = rng.shuffle(theme.words.filter((w) => w.length >= 3 && w.length <= n - 1));
      chosen = pool.slice(0, want).sort((a, b) => b.length - a.length);
    }

    let best = null;
    for (let i = 0; i < 12; i++) {
      const cand = attempt(rng, n, chosen);
      if (!best || cand.places.length > best.places.length) best = cand;
      if (cand.unique && cand.places.length === chosen.length) { best = cand; break; }
    }

    return {
      title: 'Szókereső',
      instruction: `Téma: ${themeName}. Karikázd be a jobb oldali listában szereplő szavakat! Vízszintesen, függőlegesen és átlósan is futhatnak.`,
      weight: 1,
      body: (answers) => draw({ grid: best.grid, places: best.places }, answers, n, opts.color, Boolean(opts.airy)),
    };
  },
};
