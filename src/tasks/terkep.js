/* Térképes nyomkereső („Kincstérkép”): egy n×n-es tereptérkép és 4–6 rövid nyom
   alapján meg kell találni azt az egyetlen mezőt, amelyre minden feltétel igaz. */

import { svgWrap, text, rect } from '../svg.js';
import { ICONS } from '../icons.js';
import { iconSVG } from '../icon-render.js';

const W = 1000, H = 640;

const ICON_BY_ID = Object.fromEntries(ICONS.map((ic) => [ic.id, ic]));

const LANDMARKS = [
  { id: 'castle', name: 'vár', ins: 'várral', from: 'a vártól' },
  { id: 'house', name: 'ház', ins: 'házzal', from: 'a háztól' },
  { id: 'tent', name: 'sátor', ins: 'sátorral', from: 'a sátortól' },
  { id: 'tree-pine', name: 'fenyő', ins: 'fenyővel', from: 'a fenyőtől' },
  { id: 'flower', name: 'virág', ins: 'virággal', from: 'a virágtól' },
  { id: 'sun', name: 'nap', ins: 'nappal', from: 'a naptól' },
  { id: 'crown', name: 'korona', ins: 'koronával', from: 'a koronától' },
  { id: 'anchor', name: 'horgony', ins: 'horgonnyal', from: 'a horgonytól' },
  { id: 'bell', name: 'harang', ins: 'haranggal', from: 'a harangtól' },
  { id: 'gem', name: 'gyémánt', ins: 'gyémánttal', from: 'a gyémánttól' },
  { id: 'apple', name: 'alma', ins: 'almával', from: 'az almától' },
  { id: 'gift', name: 'ajándék', ins: 'ajándékkal', from: 'az ajándéktól' },
];

const LM_BY_ID = Object.fromEntries(LANDMARKS.map((l) => [l.id, l]));

function findPositions(grid, id) {
  const pos = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid.length; c++) {
      if (grid[r][c] === id) pos.push([r, c]);
    }
  }
  return pos;
}

export function matchesMapClue(grid, r, c, cl) {
  const n = grid.length;
  switch (cl.op) {
    case 'onIcon': return grid[r][c] === cl.id;
    case 'edge': return r === 0 || r === n - 1 || c === 0 || c === n - 1;
    case 'notEdge': return r > 0 && r < n - 1 && c > 0 && c < n - 1;
    case 'notCorner': return !((r === 0 || r === n - 1) && (c === 0 || c === n - 1));
    case 'halfTop': return r < Math.floor(n / 2);
    case 'halfBot': return r >= Math.ceil(n / 2);
    case 'halfLeft': return c < Math.floor(n / 2);
    case 'halfRight': return c >= Math.ceil(n / 2);
    case 'adj4':
      return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]
        .some(([rr, cc]) => rr >= 0 && cc >= 0 && rr < n && cc < n && grid[rr][cc] === cl.id);
    case 'notAdj8': {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const rr = r + dr, cc = c + dc;
          if (rr >= 0 && cc >= 0 && rr < n && cc < n && grid[rr][cc] === cl.id) return false;
        }
      }
      return true;
    }
    case 'sameRow': return grid[r].includes(cl.id);
    case 'notSameRow': return !grid[r].includes(cl.id);
    case 'sameCol': return grid.some((row) => row[c] === cl.id);
    case 'notSameCol': return !grid.some((row) => row[c] === cl.id);
    case 'aboveAnchor': return r < cl.ar;
    case 'belowAnchor': return r > cl.ar;
    case 'leftAnchor': return c < cl.ac;
    case 'rightAnchor': return c > cl.ac;
    default: return false;
  }
}

/* Visszaadja az összes (r, c) koordinátát, amely minden nyomnak megfelel. */
export function solveMap(grid, clues) {
  const n = grid.length;
  const out = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (clues.every((cl) => matchesMapClue(grid, r, c, cl))) out.push([r, c]);
    }
  }
  return out;
}

function formatClue(cl, n) {
  const L = cl.id ? LM_BY_ID[cl.id] : null;
  switch (cl.op) {
    case 'onIcon': return `Egy ${L.name} jelén rejtőzik.`;
    case 'edge': return 'A térkép külső szélén van.';
    case 'notEdge': return 'Belül van (nem érinti a térkép szélét).';
    case 'notCorner': return 'Nincs a négy sarok egyikében sem.';
    case 'halfTop': return 'A felső két sor (1–2.) egyikében van.';
    case 'halfBot': return n === 4 ? 'Az alsó két sor (3–4.) egyikében van.' : 'Az alsó két sor (4–5.) egyikében van.';
    case 'halfLeft': return 'A bal oldali két oszlop (A–B) egyikében van.';
    case 'halfRight': return n === 4 ? 'A jobb oldali két oszlop (C–D) egyikében van.' : 'A jobb oldali két oszlop (D–E) egyikében van.';
    case 'adj4': return `Oldalszomszédos egy ${L.ins}.`;
    case 'notAdj8': return `Nincs körülötte ${L.name} (még átlósan sem).`;
    case 'sameRow': return `A sorában található ${L.name}.`;
    case 'notSameRow': return `A sorában nincs ${L.name}.`;
    case 'sameCol': return `Az oszlopában található ${L.name}.`;
    case 'notSameCol': return `Az oszlopában nincs ${L.name}.`;
    case 'aboveAnchor': return `Fentebb van ${L.from} (kisebb sorban).`;
    case 'belowAnchor': return `Lentebb van ${L.from} (nagyobb sorban).`;
    case 'leftAnchor': return `Balra van ${L.from} (előrébb az ABC-ben).`;
    case 'rightAnchor': return `Jobbra van ${L.from} (hátrébb az ABC-ben).`;
    default: return '';
  }
}

function buildCandidates(grid, tr, tc, anchor, usedLms) {
  const n = grid.length;
  const raw = [
    { op: 'edge', weight: 1.6 },
    { op: 'notEdge', weight: 1.6 },
    { op: 'notCorner', weight: 1.0 },
    { op: 'halfTop', weight: 1.5 },
    { op: 'halfBot', weight: 1.5 },
    { op: 'halfLeft', weight: 1.5 },
    { op: 'halfRight', weight: 1.5 },
  ];

  for (const lm of usedLms) {
    const count = findPositions(grid, lm.id).length;
    if (count >= 2 && grid[tr][tc] === lm.id) raw.push({ op: 'onIcon', id: lm.id, weight: 2.0 });
    raw.push({ op: 'adj4', id: lm.id, weight: 2.2 });
    raw.push({ op: 'notAdj8', id: lm.id, weight: 1.7 });
    if (grid[tr][tc] !== lm.id) {
      raw.push({ op: 'sameRow', id: lm.id, weight: 1.8 });
      raw.push({ op: 'sameCol', id: lm.id, weight: 1.8 });
    }
    raw.push({ op: 'notSameRow', id: lm.id, weight: 1.5 });
    raw.push({ op: 'notSameCol', id: lm.id, weight: 1.5 });
  }

  if (anchor) {
    const { id, r: ar, c: ac } = anchor;
    raw.push({ op: 'aboveAnchor', id, ar, ac, weight: 2.1 });
    raw.push({ op: 'belowAnchor', id, ar, ac, weight: 2.1 });
    raw.push({ op: 'leftAnchor', id, ar, ac, weight: 2.1 });
    raw.push({ op: 'rightAnchor', id, ar, ac, weight: 2.1 });
  }

  return raw
    .filter((cl) => matchesMapClue(grid, tr, tc, cl))
    .map((cl) => ({ ...cl, text: formatClue(cl, n) }));
}

function generateInstance(rng, level) {
  const n = level === 1 ? 4 : 5;
  const minClues = level === 1 ? 3 : level === 2 ? 4 : 4;
  const maxClues = level === 1 ? 5 : level === 2 ? 6 : 6;

  for (let attempt = 0; attempt < 30; attempt++) {
    const grid = Array.from({ length: n }, () => Array(n).fill(null));
    const rawCoords = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) rawCoords.push([r, c]);
    const coords = rng.shuffle(rawCoords);

    const lms = rng.shuffle(LANDMARKS).slice(0, level === 1 ? 6 : 7);
    // Az első jelképet egyszer tesszük le („egyedi viszonyítási pont”)
    const anchorLm = lms[0];
    const [ar, ac] = coords[0];
    grid[ar][ac] = anchorLm.id;
    const anchor = { id: anchorLm.id, r: ar, c: ac };

    // A térkép minden további mezőjét egyenletesen kitöltjük a maradék jelképekkel
    const rest = lms.slice(1);
    for (let ptr = 1; ptr < coords.length; ptr++) {
      const [rr, cc] = coords[ptr];
      grid[rr][cc] = rest[(ptr - 1) % rest.length].id;
    }

    // Célmező kiválasztása: ne maga az egyedi viszonyítási pont legyen
    const candTargets = coords.filter(([r, c]) => !(r === ar && c === ac));
    const [tr, tc] = rng.pick(candTargets);

    const pool = rng.shuffle(buildCandidates(grid, tr, tc, anchor, lms));
    pool.sort((a, b) => b.weight - a.weight + (rng.next() - 0.5) * 1.3);

    const chosen = [];
    let cands = solveMap(grid, chosen).length;
    const usedOps = new Set();

    for (const cl of pool) {
      if (chosen.length >= maxClues) break;
      // Ne legyen 2 egymásnak teljesen hasonló fél-táblás kizárás ugyanazon kincsnél, ha más is van
      if (usedOps.has(cl.op) && cl.op.startsWith('notSame')) continue;
      const next = [...chosen, cl];
      const nextCands = solveMap(grid, next).length;
      if (nextCands < cands) {
        chosen.push(cl);
        usedOps.add(cl.op);
        cands = nextCands;
        if (cands === 1 && chosen.length >= minClues) break;
      }
    }

    if (solveMap(grid, chosen).length !== 1) continue;

    for (let i = chosen.length - 1; i >= 0 && chosen.length > minClues; i--) {
      const reduced = chosen.filter((_, j) => j !== i);
      if (solveMap(grid, reduced).length === 1) chosen.splice(i, 1);
    }

    return { n, grid, tr, tc, clues: chosen };
  }
  throw new Error('terkep: nem sikerult egyertelmu terkepet kesziteni');
}

function wrapClue(str, maxChars = 35) {
  const words = str.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= maxChars) cur += ` ${w}`;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
}

export default {
  id: 'terkep',
  name: 'Kincstérkép',
  hint: 'hol rejtőzik a kincs?',
  build(rng, level, opts = {}) {
    const { n, grid, tr, tc, clues } = generateInstance(rng, level);
    const cols = Array.from({ length: n }, (_, i) => String.fromCharCode(65 + i));
    const cell = n === 4 ? 108 : 88;
    const gx = 88;
    const gy = 88;
    const gw = n * cell;

    const body = (answers) => {
      let s = '';

      // 1. Térképrács bal oldalon (oszlop- és sorfejlécekkel)
      for (let c = 0; c < n; c++) {
        s += text(gx + c * cell + cell / 2, gy - 20, cols[c], { size: 19, weight: 700, fill: '#454e4b' });
      }
      for (let r = 0; r < n; r++) {
        s += text(gx - 22, gy + r * cell + cell / 2, String(r + 1), { size: 19, weight: 700, fill: '#454e4b' });
      }

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = gx + c * cell;
          const y = gy + r * cell;
          const isTarget = r === tr && c === tc;
          const lmId = grid[r][c];
          const fill = answers && isTarget ? (opts.color ? '#fde8e4' : '#eef1eb') : '#ffffff';
          const stroke = answers && isTarget ? (opts.color ? '#c2402a' : '#14181a') : '#b9c0b7';
          const width = answers && isTarget ? 2.8 : 1.4;

          s += rect(x, y, cell, cell, {
            fill, stroke, width, rx: 4,
            extra: answers ? '' : ` data-map-cell="${r},${c}" data-target="${isTarget ? '1' : '0'}"`,
          });

          if (lmId && ICON_BY_ID[lmId]) {
            const pad = n === 4 ? 22 : 18;
            s += `<g pointer-events="none">${iconSVG(ICON_BY_ID[lmId], {
              x: x + pad, y: y + pad, size: cell - pad * 2, width: 2.3,
              stroke: answers && isTarget && opts.color ? '#c2402a' : '#2a3230',
            })}</g>`;
          }

          if (answers && isTarget) {
            const cx = x + cell / 2, cy = y + cell / 2;
            const col = opts.color ? '#c2402a' : '#14181a';
            s += `<circle cx="${cx}" cy="${cy}" r="${cell * 0.41}" fill="none" stroke="${col}" stroke-width="3.2" stroke-dasharray="6 4" pointer-events="none"/>`;
          }
        }
      }

      // 2. Nyomok panel jobb oldalon
      const px = gx + gw + 32;
      const py = gy - 8;
      const pw = W - px - 28;
      const wrapped = clues.map((cl) => wrapClue(cl.text, 34));
      const totalLines = wrapped.reduce((acc, ls) => acc + ls.length, 0);
      const lineStep = totalLines > 10 ? 22 : 24;
      const gapClue = clues.length <= 4 ? 16 : 12;
      const panelH = Math.max(330, 56 + totalLines * lineStep + clues.length * gapClue + 10);

      s += rect(px, py, pw, panelH, { fill: '#f8f9f5', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += text(px + 20, py + 28, 'Nyomok a kincshez:', { size: 18, weight: 700, fill: '#14181a', anchor: 'start' });

      let curY = py + 62;
      wrapped.forEach((lines, idx) => {
        s += `<circle cx="${px + 28}" cy="${curY}" r="11" fill="#e8ece4" stroke="#b8c0b4" stroke-width="1"/>`;
        s += text(px + 28, curY, String(idx + 1), { size: 13, weight: 700, fill: '#2a3230' });
        lines.forEach((ln) => {
          s += text(px + 48, curY, ln, { size: 17, weight: 500, fill: '#14181a', anchor: 'start' });
          curY += lineStep;
        });
        curY += gapClue;
      });

      if (!answers) {
        const btnY = Math.min(H - 86, py + panelH + 18);
        s += `<g class="fg-ui" data-map-check="1" aria-disabled="true">
          <rect x="${px}" y="${btnY}" width="${pw}" height="38" rx="19" fill="#f3f5f0" stroke="#c9cfc6" stroke-width="1.4"/>
          <text x="${px + pw / 2}" y="${btnY + 19}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" fill="#59625f" data-map-label="1">Jelöld be a kincset! (2 próba)</text>
        </g>`;
      }

      s += text(W / 2, H - 20, 'Keresd meg az egyetlen mezőt, amelyre minden nyom igaz! (Kattintás: ✕ kizár / ○ kincs)', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { n, grid, target: [tr, tc], clues },
      title: 'Kincstérkép',
      instruction: 'Olvasd el a nyomokat, zárd ki a nem megfelelő mezőket, és keresd meg a kincs helyét!',
      weight: 1,
      body,
    };
  },
};
