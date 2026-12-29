/* Papírhajtogatás (Origami-teszt): négyzet alakú papír behajtása, kilyukasztása,
   majd a kiterített lapon keletkező szimmetrikus lyukak meghatározása.
   Minden hajtás egzakt 4×4-es rácsközéppontokra tükröz, túlnyúlás nélkül. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;
const CENTERS = [0.125, 0.375, 0.625, 0.875];
const EPS = 1e-6;

function reflectPoint([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = ((px - ax) * dx + (py - ay) * dy) / len2;
  const projX = ax + t * dx, projY = ay + t * dy;
  return [2 * projX - px, 2 * projY - py];
}

function pointInPoly([px, py], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distToSegment([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/* Előre definiált, túlnyúlásmentes hajtási láncok [0,1]×[0,1]-en.
   Minden lépés: { crease: [[ax,ay],[bx,by]], arrow: [[fx,fy],[tx,ty]], keepPoly: [[x,y],...] } */
function foldCatalog() {
  const L2R = { crease: [[0.5, 0], [0.5, 1]], arrow: [[0.22, 0.5], [0.78, 0.5]], keepPoly: [[0.5, 0], [1, 0], [1, 1], [0.5, 1]] };
  const R2L = { crease: [[0.5, 0], [0.5, 1]], arrow: [[0.78, 0.5], [0.22, 0.5]], keepPoly: [[0, 0], [0.5, 0], [0.5, 1], [0, 1]] };
  const T2B = { crease: [[0, 0.5], [1, 0.5]], arrow: [[0.5, 0.22], [0.5, 0.78]], keepPoly: [[0, 0.5], [1, 0.5], [1, 1], [0, 1]] };
  const B2T = { crease: [[0, 0.5], [1, 0.5]], arrow: [[0.5, 0.78], [0.5, 0.22]], keepPoly: [[0, 0], [1, 0], [1, 0.5], [0, 0.5]] };

  const D_TL2BR = { crease: [[0, 1], [1, 0]], arrow: [[0.24, 0.24], [0.76, 0.76]], keepPoly: [[1, 0], [1, 1], [0, 1]] };
  const D_BR2TL = { crease: [[0, 1], [1, 0]], arrow: [[0.76, 0.76], [0.24, 0.24]], keepPoly: [[0, 0], [1, 0], [0, 1]] };
  const D_TR2BL = { crease: [[0, 0], [1, 1]], arrow: [[0.76, 0.24], [0.24, 0.76]], keepPoly: [[0, 0], [1, 1], [0, 1]] };
  const D_BL2TR = { crease: [[0, 0], [1, 1]], arrow: [[0.24, 0.76], [0.76, 0.24]], keepPoly: [[0, 0], [1, 0], [1, 1]] };

  // Második átlós hajtások a háromszög-felekhez
  const D2_BR_IN = { crease: [[0, 0], [1, 1]], arrow: [[0.76, 0.24], [0.35, 0.65]], keepPoly: [[0.5, 0.5], [1, 1], [0, 1]] };
  const D2_TL_IN = { crease: [[0, 0], [1, 1]], arrow: [[0.24, 0.76], [0.65, 0.35]], keepPoly: [[0, 0], [1, 0], [0.5, 0.5]] };
  const D2_TR_IN = { crease: [[0, 1], [1, 0]], arrow: [[0.76, 0.76], [0.35, 0.35]], keepPoly: [[0, 0], [0.5, 0.5], [0, 1]] };
  const D2_BL_IN = { crease: [[0, 1], [1, 0]], arrow: [[0.24, 0.24], [0.65, 0.65]], keepPoly: [[1, 0], [1, 1], [0.5, 0.5]] };

  // Két ortogonális hajtás utáni negyed-négyzetek (4 választható sarok)
  const q1 = [L2R, { ...T2B, arrow: [[0.75, 0.22], [0.75, 0.78]], keepPoly: [[0.5, 0.5], [1, 0.5], [1, 1], [0.5, 1]] }];
  const q2 = [R2L, { ...T2B, arrow: [[0.25, 0.22], [0.25, 0.78]], keepPoly: [[0, 0.5], [0.5, 0.5], [0.5, 1], [0, 1]] }];
  const q3 = [T2B, { ...L2R, arrow: [[0.22, 0.75], [0.78, 0.75]], keepPoly: [[0.5, 0.5], [1, 0.5], [1, 1], [0.5, 1]] }];
  const q4 = [B2T, { ...R2L, arrow: [[0.78, 0.25], [0.22, 0.25]], keepPoly: [[0, 0], [0.5, 0], [0.5, 0.5], [0, 0.5]] }];

  // Negyed-négyzet 3. átlós hajtással -> egyenlő szárú derékszögű háromszög
  const d3a = [...q1, { crease: [[0.5, 0.5], [1, 1]], arrow: [[0.86, 0.64], [0.64, 0.86]], keepPoly: [[0.5, 0.5], [1, 1], [0.5, 1]] }];
  const d3b = [...q2, { crease: [[0.5, 0.5], [0, 1]], arrow: [[0.14, 0.64], [0.36, 0.86]], keepPoly: [[0.5, 0.5], [0.5, 1], [0, 1]] }];
  const d3c = [...q4, { crease: [[0, 0], [0.5, 0.5]], arrow: [[0.36, 0.14], [0.14, 0.36]], keepPoly: [[0, 0], [0.5, 0.5], [0, 0.5]] }];
  const d3d = [B2T, { ...L2R, arrow: [[0.22, 0.25], [0.78, 0.25]], keepPoly: [[0.5, 0], [1, 0], [1, 0.5], [0.5, 0.5]] },
    { crease: [[1, 0], [0.5, 0.5]], arrow: [[0.64, 0.14], [0.86, 0.36]], keepPoly: [[1, 0], [1, 0.5], [0.5, 0.5]] }];

  return {
    oneOrth: [[L2R], [R2L], [T2B], [B2T]],
    oneDiag: [[D_TL2BR], [D_BR2TL], [D_TR2BL], [D_BL2TR]],
    twoOrth: [q1, q2, q3, q4],
    twoDiag: [[D_TL2BR, D2_BR_IN], [D_BR2TL, D2_TL_IN], [D_TR2BL, D2_TR_IN], [D_BL2TR, D2_BL_IN]],
    threeStep: [d3a, d3b, d3c, d3d],
  };
}

const CATALOG = foldCatalog();

function cellIdxFromPoint([x, y]) {
  let bestR = 0, bestC = 0, bestD = 1e9;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const d = Math.hypot(x - CENTERS[c], y - CENTERS[r]);
      if (d < bestD) { bestD = d; bestR = r; bestC = c; }
    }
  }
  return bestD < 0.08 ? [bestR, bestC] : null;
}

export function unfoldHoles(steps, punches) {
  let pts = punches.map(([r, c]) => [CENTERS[c], CENTERS[r]]);
  for (let i = steps.length - 1; i >= 0; i--) {
    const crease = steps[i].crease;
    const prevPoly = i === 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : steps[i - 1].keepPoly;
    const next = [];
    for (const p of pts) {
      next.push(p);
      const q = reflectPoint(p, crease);
      if (pointInPoly(q, prevPoly) && Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.05) {
        next.push(q);
      }
    }
    pts = next;
  }
  const seen = new Set();
  const out = [];
  for (const p of pts) {
    const rc = cellIdxFromPoint(p);
    if (!rc) continue;
    const key = `${rc[0]},${rc[1]}`;
    if (!seen.has(key)) { seen.add(key); out.push(rc); }
  }
  return out.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function validPunchCells(steps) {
  const finalPoly = steps[steps.length - 1].keepPoly;
  const creases = steps.map((s) => s.crease);
  const out = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const p = [CENTERS[c], CENTERS[r]];
      if (!pointInPoly(p, finalPoly)) continue;
      if (creases.some((cr) => distToSegment(p, cr) < 0.04)) continue;
      out.push([r, c]);
    }
  }
  return out;
}

function generateRow(rng, level) {
  let steps;
  let wantPunches;
  if (level === 1) {
    steps = rng.pick(rng.chance(0.5) ? CATALOG.oneOrth : CATALOG.oneDiag);
    wantPunches = steps[0].keepPoly.length === 4 ? rng.pick([1, 2]) : 1;
  } else if (level === 2) {
    steps = rng.pick(rng.chance(0.55) ? CATALOG.twoOrth : CATALOG.twoDiag);
    wantPunches = steps.length === 2 && steps[1].keepPoly.length === 4 ? 1 : rng.pick([1, 2]);
  } else {
    steps = rng.pick(rng.chance(0.65) ? CATALOG.threeStep : CATALOG.twoDiag);
    wantPunches = steps.length === 3 ? 1 : 2;
  }

  const valid = validPunchCells(steps);
  const punches = rng.shuffle(valid).slice(0, Math.min(wantPunches, valid.length));
  // ha 2 lyukat kérünk, és véletlenül pont átlós/fél tükörpár lenne, az is legális,
  // de tartsuk tisztán külön pozíciókon
  const holes = unfoldHoles(steps, punches);
  return { steps, punches, holes };
}

function drawCurvedArrow([fx, fy], [tx, ty], ox, oy, size, color) {
  const x1 = ox + fx * size, y1 = oy + fy * size;
  const x2 = ox + tx * size, y2 = oy + ty * size;
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len, ny = dx / len;
  const bend = Math.min(18, len * 0.28);
  const cx = mx + nx * bend, cy = my + ny * bend;
  const ang = Math.atan2(y2 - cy, x2 - cx);
  const ah = 7;
  const p1x = x2 - ah * Math.cos(ang - 0.52), p1y = y2 - ah * Math.sin(ang - 0.52);
  const p2x = x2 - ah * Math.cos(ang + 0.52), p2y = y2 - ah * Math.sin(ang + 0.52);
  return `<path d="M${x1.toFixed(1)},${y1.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
    + `<path d="M${p1x.toFixed(1)},${p1y.toFixed(1)} L${x2.toFixed(1)},${y2.toFixed(1)} L${p2x.toFixed(1)},${p2y.toFixed(1)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
}

export default {
  id: 'hajtogatas',
  name: 'Papírhajtogatás',
  hint: 'kinyitott lyukak helye',
  build(rng, level, opts = {}) {
    const isColor = opts.color !== false;
    const rows = [generateRow(rng, level), generateRow(rng, level)];
    const foldCol = isColor ? '#1f4fbf' : '#454e4b';
    const holeCol = isColor ? '#c2402a' : '#14181a';

    const body = (answers) => {
      let s = '';
      const rowH = 282;
      const startY = 20;

      rows.forEach((row, rIdx) => {
        const ry = startY + rIdx * rowH;
        s += rect(24, ry, W - 48, rowH - 12, { fill: '#fafbf8', stroke: '#e1e5de', width: 1.2, rx: 10 });
        s += text(50, ry + 26, `${rIdx + 1}.`, { size: 17, weight: 700, fill: '#59625f' });

        // Bal oldal: hajtási lépések + végső lyukasztás
        const panels = row.steps.length + 1;
        const stepSize = panels <= 2 ? 132 : panels === 3 ? 116 : 98;
        const stepGap = panels <= 2 ? 48 : panels === 3 ? 34 : 24;
        const totalDiagW = panels * stepSize + (panels - 1) * stepGap;
        const diagAreaW = 550;
        const startX = 72 + Math.round((diagAreaW - totalDiagW) / 2);
        const stepY = ry + Math.round((rowH - 12 - stepSize) / 2);

        for (let pi = 0; pi < panels; pi++) {
          const px = startX + pi * (stepSize + stepGap);
          const curPoly = pi === 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : row.steps[pi - 1].keepPoly;
          // Eredeti négyzet szaggatott vázlata
          if (pi > 0) {
            s += rect(px, stepY, stepSize, stepSize, { fill: 'none', stroke: '#cfd5cd', width: 1.2, extra: ' stroke-dasharray="4 3"' });
          }
          // Aktuális papírlap sokszöge
          const pts = curPoly.map(([x, y]) => `${(px + x * stepSize).toFixed(1)},${(stepY + y * stepSize).toFixed(1)}`).join(' ');
          s += `<polygon points="${pts}" fill="${pi === 0 ? '#ffffff' : '#eef1eb'}" stroke="#14181a" stroke-width="1.9" stroke-linejoin="round"/>`;

          if (pi < row.steps.length) {
            const st = row.steps[pi];
            const [[ax, ay], [bx, by]] = st.crease;
            s += `<line x1="${(px + ax * stepSize).toFixed(1)}" y1="${(stepY + ay * stepSize).toFixed(1)}" x2="${(px + bx * stepSize).toFixed(1)}" y2="${(stepY + by * stepSize).toFixed(1)}" stroke="${foldCol}" stroke-width="2" stroke-dasharray="5 3"/>`;
            s += drawCurvedArrow(st.arrow[0], st.arrow[1], px, stepY, stepSize, foldCol);
            // Lépésköz nyíl jobbra
            const ax1 = px + stepSize + 5, ax2 = px + stepSize + stepGap - 6, ay0 = stepY + stepSize / 2;
            s += `<path d="M${ax1},${ay0} H${ax2} M${ax2 - 6},${ay0 - 5} L${ax2},${ay0} L${ax2 - 6},${ay0 + 5}" fill="none" stroke="#8a9290" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
          } else {
            // Utolsó előtti -> kiterített nézet felé mutató nagy nyíl + lyukak jelölése
            for (const [r, c] of row.punches) {
              const hx = px + CENTERS[c] * stepSize;
              const hy = stepY + CENTERS[r] * stepSize;
              s += `<circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${(stepSize * 0.068).toFixed(1)}" fill="${holeCol}"/>`;
            }
          }
        }

        // Elválasztó nyíl a végső lyukasztott lap és a válasz-négyzet között
        const sepX = 648;
        const sepY = ry + (rowH - 12) / 2;
        s += `<path d="M${sepX - 18},${sepY} H${sepX + 14} M${sepX + 6},${sepY - 7} L${sepX + 14},${sepY} L${sepX + 6},${sepY + 7}" fill="none" stroke="#59625f" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;

        // Jobb oldal: kiterített 4×4-es négyzet
        const ansSize = 204;
        const cell = ansSize / 4;
        const ansX = 706;
        const ansY = ry + Math.round((rowH - 12 - ansSize) / 2) - 6;
        const holeSet = new Set(row.holes.map(([r, c]) => `${r},${c}`));

        s += rect(ansX, ansY, ansSize, ansSize, { fill: '#ffffff', stroke: '#14181a', width: 2.2, rx: 3 });
        for (let k = 1; k < 4; k++) {
          const pX = (ansX + k * cell).toFixed(1);
          const pY = (ansY + k * cell).toFixed(1);
          const mid = k === 2;
          s += `<line x1="${pX}" y1="${ansY}" x2="${pX}" y2="${ansY + ansSize}" stroke="${mid ? '#b9c1b6' : '#e1e5de'}" stroke-width="${mid ? 1.4 : 1}" stroke-dasharray="${mid ? '5 3' : '3 3'}" pointer-events="none"/>`;
          s += `<line x1="${ansX}" y1="${pY}" x2="${ansX + ansSize}" y2="${pY}" stroke="${mid ? '#b9c1b6' : '#e1e5de'}" stroke-width="${mid ? 1.4 : 1}" stroke-dasharray="${mid ? '5 3' : '3 3'}" pointer-events="none"/>`;
        }

        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const cx = ansX + c * cell + cell / 2;
            const cy = ansY + r * cell + cell / 2;
            const isHole = holeSet.has(`${r},${c}`);
            if (answers) {
              if (isHole) {
                s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${(cell * 0.25).toFixed(1)}" fill="${holeCol}"/>`;
              } else {
                s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2" fill="#d7dcd4"/>`;
              }
            } else {
              s += rect(ansX + c * cell, ansY + r * cell, cell, cell, {
                fill: 'transparent', stroke: 'none', width: 0,
                extra: ` data-fold-row="${rIdx}" data-fold-cell="${r},${c}" data-ans="${isHole ? '1' : '0'}" data-target-count="${holeSet.size}" data-cx="${cx.toFixed(1)}" data-cy="${cy.toFixed(1)}"`,
              });
              s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="2.2" fill="#cfd5cd" pointer-events="none"/>`;
            }
          }
        }
        s += text(ansX + ansSize / 2, ansY + ansSize + 15, `Keresendő: ${holeSet.size} lyuk`, { size: 13, fill: '#59625f' });
      });

      s += text(W / 2, H - 14, 'Kövesd a hajtások sorrendjét, majd jelöld be a kiterített lapon, hova kerülnek a lyukak!', { size: 14.5, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { rows },
      title: 'Papírhajtogatás',
      instruction: 'Hajtsd össze fejben a négyzet alakú papírt a nyilak szerint, majd jelöld be a kinyitott lapon a lyukakat!',
      weight: 1,
      body,
    };
  },
};
