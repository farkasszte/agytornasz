/* Színminta-kereső: egy többszínű rácson kell megtalálni a kártyákon
   szereplő 2×2-es mintákat (közepes és nehéz szinten elforgatva is).
   Minden kártya pontosan egy helyen szerepel a táblán. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const COLORS = [
  '#e24438', // piros
  '#f28b24', // narancs
  '#f2ca2c', // sárga
  '#27a258', // zöld
  '#2673db', // kék
  '#8b4cc9', // lila
];

const LABELS = ['A', 'B', 'C'];

function rotate2x2(p) {
  return [
    [p[1][0], p[0][0]],
    [p[1][1], p[0][1]],
  ];
}

function same2x2(a, b) {
  return a[0][0] === b[0][0] && a[0][1] === b[0][1] && a[1][0] === b[1][0] && a[1][1] === b[1][1];
}

/* Megkeresi a táblán az összes olyan 2×2-es blokk (r, c) bal felső sarkát,
   amely megegyezik a mintával (ha allowRotate igaz, bármely 90°-os forgatással). */
export function findPatternMatches(grid, pat, allowRotate = true) {
  const variants = [pat];
  if (allowRotate) {
    let cur = pat;
    for (let i = 0; i < 3; i++) {
      cur = rotate2x2(cur);
      if (!variants.some((v) => same2x2(v, cur))) variants.push(cur);
    }
  }
  const n = grid.length;
  const hits = [];
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const sub = [
        [grid[r][c], grid[r][c + 1]],
        [grid[r + 1][c], grid[r + 1][c + 1]],
      ];
      if (variants.some((v) => same2x2(v, sub))) hits.push([r, c]);
    }
  }
  return hits;
}

/* Színes vagy festéktakarékos fekete-fehér nyomtatóbarát cella kirajzolása.
   Minden FF jelkép (◇, üres, ✕, •, ○, +) 90°-ban forgatás-invariáns, így
   az elforgatott mintakártyákon sem okoz iránytévesztést. */
function tileSVG(x, y, s, colorIdx, isColor, stroke = '#ffffff', strokeW = 2) {
  if (isColor) {
    return rect(x, y, s, s, { fill: COLORS[colorIdx], stroke, width: strokeW, rx: 3 });
  }
  let out = rect(x, y, s, s, { fill: '#ffffff', stroke: '#14181a', width: strokeW, rx: 3 });
  const pad = s * 0.25;
  const cx = x + s / 2, cy = y + s / 2;
  if (colorIdx === 0) {
    // rombusz (üres belsejű)
    out += `<path d="M${cx.toFixed(1)} ${(y + pad).toFixed(1)} L${(x + s - pad).toFixed(1)} ${cy.toFixed(1)} L${cx.toFixed(1)} ${(y + s - pad).toFixed(1)} L${(x + pad).toFixed(1)} ${cy.toFixed(1)} Z" fill="none" stroke="#14181a" stroke-width="2.6" stroke-linejoin="round" pointer-events="none"/>`;
  } else if (colorIdx === 2) {
    // átlós X
    out += `<path d="M${(x + pad).toFixed(1)} ${(y + pad).toFixed(1)} L${(x + s - pad).toFixed(1)} ${(y + s - pad).toFixed(1)} M${(x + s - pad).toFixed(1)} ${(y + pad).toFixed(1)} L${(x + pad).toFixed(1)} ${(y + s - pad).toFixed(1)}" stroke="#14181a" stroke-width="2.6" stroke-linecap="round" pointer-events="none"/>`;
  } else if (colorIdx === 3) {
    // kis pont
    out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(s * 0.14).toFixed(1)}" fill="#14181a" pointer-events="none"/>`;
  } else if (colorIdx === 4) {
    // nyitott kör
    out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(s * 0.23).toFixed(1)}" fill="none" stroke="#14181a" stroke-width="2.6" pointer-events="none"/>`;
  } else if (colorIdx === 5) {
    // egyenes kereszt (+)
    out += `<path d="M${cx.toFixed(1)} ${(y + pad).toFixed(1)} V${(y + s - pad).toFixed(1)} M${(x + pad).toFixed(1)} ${cy.toFixed(1)} H${(x + s - pad).toFixed(1)}" stroke="#14181a" stroke-width="2.6" stroke-linecap="round" pointer-events="none"/>`;
  }
  return out;
}

function generateInstance(rng, level) {
  const n = level === 1 ? 6 : level === 2 ? 7 : 8;
  const colorCount = level === 3 ? 6 : 5;
  const cardCount = level === 1 ? 2 : 3;
  const allowRotate = level >= 2;

  for (let attempt = 0; attempt < 40; attempt++) {
    const grid = Array.from({ length: n }, () =>
      Array.from({ length: n }, () => rng.int(colorCount))
    );

    const blocks = [];
    for (let r = 0; r < n - 1; r++) {
      for (let c = 0; c < n - 1; c++) blocks.push([r, c]);
    }
    const shuffled = rng.shuffle(blocks);

    const cards = [];
    for (const [r, c] of shuffled) {
      if (cards.some((k) => Math.abs(k.r - r) < 2 && Math.abs(k.c - c) < 2)) continue;
      const raw = [
        [grid[r][c], grid[r][c + 1]],
        [grid[r + 1][c], grid[r + 1][c + 1]],
      ];
      // legalább 3 különböző szín legyen a 2×2-es mintában, hogy izgalmas legyen
      if (new Set(raw.flat()).size < 3) continue;
      if (findPatternMatches(grid, raw, allowRotate).length !== 1) continue;

      let shown = raw;
      const rotSteps = allowRotate ? rng.pick([1, 2, 3]) : 0;
      for (let t = 0; t < rotSteps; t++) shown = rotate2x2(shown);
      // 1-es szinten véletlenül se egyezzen meg egy elforgatott pár másik hellyel? Már allowRotate = false az L1-nél,
      // de extra biztosítékként itt is megnézzük, hogy nincs pontos ismétlés
      cards.push({ label: LABELS[cards.length], r, c, shown, rot: rotSteps * 90 });
      if (cards.length === cardCount) break;
    }

    if (cards.length === cardCount) {
      return { n, colorCount, allowRotate, grid, cards };
    }
  }
  throw new Error('szinminta: nem sikerult egyertelmu tablat generalni');
}

export default {
  id: 'szinminta',
  name: 'Színminta-kereső',
  hint: 'hol bújik a 2×2-es minta?',
  build(rng, level, opts = {}) {
    const { n, allowRotate, grid, cards } = generateInstance(rng, level);
    const isColor = opts.color !== false;
    const cs = n === 6 ? 84 : n === 7 ? 72 : 64;
    const boardW = n * cs;
    const gx = 48;
    const gy = 48 + Math.round((512 - boardW) / 2);

    const body = (answers) => {
      let s = '';

      // 1. Külső táblakeret + színes/nyomtatható négyzetek
      s += rect(gx - 5, gy - 5, boardW + 10, boardW + 10, {
        fill: isColor ? '#1c2224' : '#ffffff',
        stroke: '#14181a',
        width: 2.2,
        rx: 6,
      });

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = gx + c * cs;
          const y = gy + r * cs;
          s += tileSVG(x, y, cs, grid[r][c], isColor, isColor ? '#ffffff' : '#14181a', isColor ? 2 : 1.3);
        }
      }

      // 2. Interaktív 2×2 metszéspont-célpontok a Rajz módhoz
      if (!answers) {
        const hitR = cs * 0.44;
        for (let r = 0; r < n - 1; r++) {
          for (let c = 0; c < n - 1; c++) {
            const vx = gx + (c + 1) * cs;
            const vy = gy + (r + 1) * cs;
            s += `<circle cx="${vx}" cy="${vy}" r="${hitR.toFixed(1)}" fill="transparent" data-sm-vertex="${r},${c}" pointer-events="all"/>`;
          }
        }
      } else {
        // Megoldókulcs: mindegyik kártya 2×2-es kerete + betűjele
        cards.forEach((card) => {
          const fx = gx + card.c * cs;
          const fy = gy + card.r * cs;
          const fw = cs * 2;
          s += `<rect x="${fx + 2}" y="${fy + 2}" width="${fw - 4}" height="${fw - 4}" fill="none" stroke="#ffffff" stroke-width="6" rx="5" pointer-events="none"/>`;
          s += `<rect x="${fx + 2}" y="${fy + 2}" width="${fw - 4}" height="${fw - 4}" fill="none" stroke="#14181a" stroke-width="3" rx="5" pointer-events="none"/>`;
          const bx = fx + cs, by = fy + cs;
          s += `<circle cx="${bx}" cy="${by}" r="16" fill="#ffffff" stroke="#14181a" stroke-width="2.2" pointer-events="none"/>`;
          s += text(bx, by, card.label, { size: 17, weight: 700, fill: '#14181a' });
        });
      }

      // 3. Mintakártyák jobb oldalon
      const px = gx + boardW + 40;
      const pw = W - px - 36;
      s += text(px, 64, 'Keresd meg a mintákat:', { size: 19, weight: 700, fill: '#14181a', anchor: 'start' });
      s += text(px, 88, allowRotate ? 'Elforgatva is szerepelhetnek (90°/180°)' : 'Pontos irányban (nem forgatható)', {
        size: 14.5, weight: 500, fill: '#59625f', anchor: 'start',
      });

      const cardH = cards.length === 2 ? 176 : 134;
      const cardGap = cards.length === 2 ? 24 : 16;
      const startY = 114;
      const mini = cards.length === 2 ? 52 : 44;

      cards.forEach((card, idx) => {
        const cy = startY + idx * (cardH + cardGap);
        s += rect(px, cy, pw, cardH, {
          fill: '#f8f9f5',
          stroke: '#cfd5cd',
          width: 1.6,
          rx: 10,
          extra: answers ? '' : ` data-sm-card="${idx}" data-ans="${card.r},${card.c}" data-label="${card.label}"`,
        });

        // Kártya betűjele (A, B, C)
        s += `<circle cx="${px + 34}" cy="${cy + cardH / 2}" r="16" fill="#e8ece4" stroke="#b8c0b4" stroke-width="1.2" pointer-events="none" data-sm-badge="${idx}"/>`;
        s += text(px + 34, cy + cardH / 2, card.label, {
          size: 16, weight: 700, fill: '#14181a', extra: ' pointer-events="none"',
        });

        // 2×2-es mintanégyzetek
        const mx = px + 76;
        const my = cy + (cardH - mini * 2) / 2;
        for (let r = 0; r < 2; r++) {
          for (let c = 0; c < 2; c++) {
            s += `<g pointer-events="none">${tileSVG(mx + c * mini, my + r * mini, mini, card.shown[r][c], isColor, isColor ? '#ffffff' : '#14181a', isColor ? 2 : 1.3)}</g>`;
          }
        }
        s += `<rect x="${mx}" y="${my}" width="${mini * 2}" height="${mini * 2}" fill="none" stroke="#14181a" stroke-width="1.8" rx="3" pointer-events="none"/>`;

        if (!answers) {
          s += text(mx + mini * 2 + 20, cy + cardH / 2, 'Kattints a táblán!', {
            size: 14, weight: 500, fill: '#59625f', anchor: 'start',
            extra: ` data-sm-status="${idx}" pointer-events="none"`,
          });
        }
      });

      s += text(W / 2, H - 20, 'Keresd meg a rácson mindegyik 2×2-es mintát, és jelöld be a négyes közepére kattintva!', {
        size: 14.5, fill: '#59625f',
      });

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" data-gx="${gx}" data-gy="${gy}" data-cs="${cs}" data-n="${n}">${s}</svg>`;
    };

    return {
      model: { n, allowRotate, grid, cards },
      title: 'Színminta-kereső',
      instruction: allowRotate
        ? 'Keresd meg a rácson a kártyákon látható 2×2-es mintákat (elforgatva is előfordulhatnak)!'
        : 'Keresd meg a rácson a kártyákon látható 2×2-es mintákat pontosan ugyanabban az állásban!',
      weight: 1,
      body,
    };
  },
};
