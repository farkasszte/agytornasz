/* Képes keresztrejtvény: rövid magyar szavak keresztezik egymást, a
   meghatározás helyén a hozzájuk tartozó kép áll. */

import { svgWrap, text, rect } from '../svg.js';
import { ICONS } from '../icons.js';
import { iconSVG } from '../icon-render.js';

const W = 1000, H = 640;

const WORD_SPECS = [
  ['AGY', 'brain', 1], ['NAP', 'sun', 1], ['DOB', 'drum', 1], ['VÁR', 'castle', 1],
  ['HÁZ', 'house', 1], ['TEJ', 'milk', 1], ['ALMA', 'apple', 1], ['BOLT', 'store', 1],
  ['ATOM', 'atom', 1], ['SZEM', 'eye', 1], ['ÉREM', 'medal', 1], ['BÓJA', 'traffic-cone', 1],
  ['EGÉR', 'mouse', 1], ['IZZÓ', 'lightbulb', 1], ['PÓLÓ', 'shirt', 1], ['SÁTOR', 'tent', 1],
  ['FENYŐ', 'tree-pine', 1], ['VIRÁG', 'flower', 1], ['CSEPP', 'droplet', 1], ['TOJÁS', 'egg', 1],
  ['FOTEL', 'armchair', 2], ['LÁMPA', 'lamp', 2], ['LAKAT', 'lock', 2], ['PAJZS', 'shield', 2],
  ['KÖNYV', 'book-open', 2], ['TÁSKA', 'briefcase', 2], ['BOGÁR', 'bug', 2], ['VONAT', 'train-front', 2],
  ['DOBOZ', 'archive', 2], ['GYÉMÁNT', 'gem', 3], ['KORONA', 'crown', 2], ['HARANG', 'bell', 2],
  ['SERLEG', 'trophy', 2], ['MUFFIN', 'cupcake', 2], ['KANAPÉ', 'sofa', 2], ['NAPTÁR', 'calendar', 2],
  ['PECSÉT', 'stamp', 2], ['MÉRLEG', 'scale', 2], ['LAPTOP', 'laptop', 2], ['LOMBIK', 'flask-conical', 2],
  ['MACSKA', 'cat', 2], ['MOSOLY', 'smile', 2], ['KARÓRA', 'watch', 3], ['HORGONY', 'anchor', 3],
  ['BORÍTÉK', 'mail', 3], ['MONITOR', 'monitor', 3], ['TELEFON', 'smartphone', 3], ['AJÁNDÉK', 'gift', 3],
  ['ISKOLA', 'school', 3], ['TEMPLOM', 'church', 3],
];

const ICON_MAP = Object.fromEntries(ICONS.map((ic) => [ic.id, ic]));

function canPlace(board, N, word, r0, c0, dir) {
  const dr = dir === 'V' ? 1 : 0;
  const dc = dir === 'H' ? 1 : 0;
  const chars = [...word];
  const rEnd = r0 + (chars.length - 1) * dr;
  const cEnd = c0 + (chars.length - 1) * dc;
  if (r0 < 0 || c0 < 0 || rEnd >= N || cEnd >= N) return -1;

  // Szó előtti és utáni cella legyen üres
  const br = r0 - dr, bc = c0 - dc;
  if (br >= 0 && bc >= 0 && board[br][bc] !== null) return -1;
  const ar = rEnd + dr, ac = cEnd + dc;
  if (ar < N && ac < N && board[ar][ac] !== null) return -1;

  let crosses = 0;
  for (let i = 0; i < chars.length; i++) {
    const r = r0 + i * dr, c = c0 + i * dc;
    const cur = board[r][c];
    if (cur !== null) {
      if (cur !== chars[i]) return -1;
      crosses++;
    } else {
      // Nem keresztező cella mellett ne legyen párhuzamos szomszéd
      const p1r = r + dc, p1c = c + dr;
      const p2r = r - dc, p2c = c - dr;
      if (p1r >= 0 && p1c >= 0 && p1r < N && p1c < N && board[p1r][p1c] !== null) return -1;
      if (p2r >= 0 && p2c >= 0 && p2r < N && p2c < N && board[p2r][p2c] !== null) return -1;
    }
  }
  return crosses;
}

function putWord(board, word, r0, c0, dir) {
  const dr = dir === 'V' ? 1 : 0;
  const dc = dir === 'H' ? 1 : 0;
  const chars = [...word];
  for (let i = 0; i < chars.length; i++) board[r0 + i * dr][c0 + i * dc] = chars[i];
}

function generateCrossword(rng, level) {
  const [N, targetCount] = level === 1 ? [7, 4] : level === 2 ? [8, 5] : [9, 6];
  const eligible = WORD_SPECS.filter(([, iconId, maxL]) => maxL <= level + (level === 1 ? 0 : 1) && ICON_MAP[iconId]);

  for (let attempt = 0; attempt < 50; attempt++) {
    const pool = rng.shuffle(eligible);
    const board = Array.from({ length: N }, () => Array(N).fill(null));
    const placed = [];

    const first = pool[0];
    const startC = Math.max(0, Math.floor((N - [...first[0]].length) / 2));
    const startR = Math.floor(N / 2);
    putWord(board, first[0], startR, startC, 'H');
    placed.push({ word: first[0], iconId: first[1], r: startR, c: startC, dir: 'H' });

    const usedWords = new Set([first[0]]);
    for (let pass = 0; pass < 3 && placed.length < targetCount; pass++) {
      for (const cand of pool) {
        if (placed.length >= targetCount) break;
        if (usedWords.has(cand[0])) continue;
        const chars = [...cand[0]];
        const options = [];
        for (const p of placed) {
          const ndir = p.dir === 'H' ? 'V' : 'H';
          const pChars = [...p.word];
          for (let pi = 0; pi < pChars.length; pi++) {
            for (let ci = 0; ci < chars.length; ci++) {
              if (pChars[pi] !== chars[ci]) continue;
              const nr = p.dir === 'H' ? p.r - ci : p.r + pi;
              const nc = p.dir === 'H' ? p.c + pi : p.c - ci;
              const cx = canPlace(board, N, cand[0], nr, nc, ndir);
              if (cx > 0) options.push({ r: nr, c: nc, dir: ndir, cx });
            }
          }
        }
        if (!options.length) continue;
        const pick = rng.pick(options);
        putWord(board, cand[0], pick.r, pick.c, pick.dir);
        placed.push({ word: cand[0], iconId: cand[1], r: pick.r, c: pick.c, dir: pick.dir });
        usedWords.add(cand[0]);
      }
    }

    if (placed.length === targetCount) {
      // Sorszámozás olvasási sorrendben (balról jobbra, fentről lefelé)
      placed.sort((a, b) => a.r - b.r || a.c - b.c || (a.dir === 'H' ? -1 : 1));
      const numAt = new Map();
      let nextNo = 1;
      for (const p of placed) {
        const key = `${p.r},${p.c}`;
        if (!numAt.has(key)) numAt.set(key, nextNo++);
        p.no = numAt.get(key);
      }
      return { N, board, placed };
    }
  }
  throw new Error('kepes: nem sikerult keresztrejtvenyt kesziteni');
}

export default {
  id: 'kepes',
  name: 'Képes keresztrejtvény',
  hint: 'ikonokból szavak a rácsba',
  build(rng, level, opts = {}) {
    const { N, board, placed } = generateCrossword(rng, level);
    const isColor = opts.color !== false;

    // Előállítjuk a befoglaló téglalapot, hogy szellős legyen a rács
    let minR = N, maxR = -1, minC = N, maxC = -1;
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (board[r][c] !== null) {
          minR = Math.min(minR, r); maxR = Math.max(maxR, r);
          minC = Math.min(minC, c); maxC = Math.max(maxC, c);
        }
      }
    }
    const bw = maxC - minC + 1;
    const bh = maxR - minR + 1;
    const cs = Math.min(Math.floor(500 / bw), Math.floor(500 / bh), 68);
    const gx = 36 + Math.round((516 - bw * cs) / 2);
    const gy = 34 + Math.round((536 - bh * cs) / 2);

    // Minden cellához eltároljuk, mely szavakhoz tartozik (sorrendben haladáshoz)
    const cellWords = new Map();
    placed.forEach((p, wIdx) => {
      const dr = p.dir === 'V' ? 1 : 0, dc = p.dir === 'H' ? 1 : 0;
      const len = [...p.word].length;
      for (let i = 0; i < len; i++) {
        const key = `${p.r + i * dr},${p.c + i * dc}`;
        if (!cellWords.has(key)) cellWords.set(key, []);
        cellWords.get(key).push(`${wIdx}:${i}`);
      }
    });

    const startNum = new Map();
    for (const p of placed) startNum.set(`${p.r},${p.c}`, p.no);

    const body = (answers) => {
      let s = '';

      // 1. Keresztrejtvény cellák bal oldalon
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const ch = board[r][c];
          if (ch === null) continue;
          const x = gx + (c - minC) * cs;
          const y = gy + (r - minR) * cs;
          const no = startNum.get(`${r},${c}`);
          const wList = (cellWords.get(`${r},${c}`) || []).join(',');

          s += rect(x, y, cs, cs, {
            fill: '#ffffff', stroke: '#14181a', width: 1.8, rx: 3,
            extra: answers ? '' : ` data-kp-cell="${r},${c}" data-v="${ch}" data-words="${wList}"`,
          });

          if (no != null) {
            s += text(x + 6, y + 10, String(no), {
              size: Math.max(12, Math.round(cs * 0.22)), weight: 700, fill: '#59625f', anchor: 'start',
              extra: ' pointer-events="none"',
            });
          }

          if (answers) {
            s += text(x + cs / 2, y + cs / 2 + 2, ch, {
              size: Math.round(cs * 0.5), weight: 700, fill: isColor ? '#c2402a' : '#14181a',
            });
          }
        }
      }

      // 2. Képes meghatározások jobb oldalon (Vízszintes / Függőleges)
      const px = 576, py = 26, pw = W - px - 28;
      const ph = 556;
      s += rect(px, py, pw, ph, { fill: '#f8f9f5', stroke: '#cfd5cd', width: 1.4, rx: 10 });

      const horiz = placed.filter((p) => p.dir === 'H');
      const vert = placed.filter((p) => p.dir === 'V');

      const drawGroup = (title, items, colX, colW, startY) => {
        let out = text(colX, startY, title, { size: 16, weight: 700, fill: '#14181a', anchor: 'start' });
        const slotH = items.length ? Math.min(130, Math.floor((ph - 70) / Math.max(horiz.length, vert.length, 2))) : 90;
        const iconSize = Math.min(54, Math.max(38, slotH - 32));
        items.forEach((p, idx) => {
          const iy = startY + 26 + idx * slotH;
          const ic = ICON_MAP[p.iconId];
          out += rect(colX, iy, colW, slotH - 12, { fill: '#ffffff', stroke: '#d6dbd4', width: 1.2, rx: 8 });
          out += `<circle cx="${colX + 20}" cy="${iy + 20}" r="12" fill="#e8ece4" stroke="#b8c0b4" stroke-width="1"/>`;
          out += text(colX + 20, iy + 20, String(p.no), { size: 13, weight: 700, fill: '#2a3230' });
          out += text(colX + colW - 12, iy + 20, `(${[...p.word].length})`, { size: 13, weight: 600, fill: '#68716d', anchor: 'end' });
          if (ic) {
            out += iconSVG(ic, {
              x: colX + Math.round((colW - iconSize) / 2),
              y: iy + Math.round((slotH - 12 - iconSize) / 2) + 8,
              size: iconSize,
              width: 2.3,
              stroke: '#14181a',
            });
          }
        });
        return out;
      };

      const colW = (pw - 44) / 2;
      s += drawGroup('→ Vízszintes', horiz, px + 16, colW, py + 28);
      s += drawGroup('↓ Függőleges', vert, px + 28 + colW, colW, py + 28);

      s += text(W / 2, H - 18, 'Írd be a képek magyar nevét a sorszámozott sorokba és oszlopokba!', {
        size: 14.5, fill: '#59625f',
      });
      return svgWrap(W, H, s);
    };

    return {
      model: { N, board, placed },
      title: 'Képes keresztrejtvény',
      instruction: 'Nevezd meg a jobb oldali képeket, és írd be a betűket a megfelelő sorszámú rácssorokba!',
      weight: 1,
      body,
    };
  },
};
