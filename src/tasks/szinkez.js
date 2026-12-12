/* Kétkezes szín–forma („Szín és forma”): középen fentről lefelé színes alakzatok
   haladnak egy sávban. Bal kézzel a színt (bal oldali körök), jobb kézzel a formát
   (jobb oldali sziluettek) kell megérinteni egyszerre — minden lépésnél. */

import { text, rect } from '../svg.js';

const W = 1000, H = 640;

const PALETTE_COLORS = [
  { hex: '#e23d32', name: 'Piros' },
  { hex: '#1f6fe0', name: 'Kék' },
  { hex: '#27a258', name: 'Zöld' },
  { hex: '#f3cb24', name: 'Sárga' },
  { hex: '#f28622', name: 'Narancs' },
  { hex: '#8446c8', name: 'Lila' },
  { hex: '#c83e82', name: 'Rózsaszín' },
];

const SHAPES = [
  { id: 'circle', name: 'Kör' },
  { id: 'square', name: 'Négyzet' },
  { id: 'triangle', name: 'Háromszög' },
  { id: 'star', name: 'Csillag' },
  { id: 'hexagon', name: 'Hatszög' },
  { id: 'heart', name: 'Szív' },
];

function shapePath(shapeId, cx, cy, r) {
  const f = (n) => n.toFixed(1);
  if (shapeId === 'circle') {
    const rr = r * 0.88;
    return `M${f(cx - rr)},${f(cy)} a${f(rr)},${f(rr)} 0 1,0 ${f(rr * 2)},0 a${f(rr)},${f(rr)} 0 1,0 ${f(-rr * 2)},0 Z`;
  }
  if (shapeId === 'square') {
    const s = r * 0.8;
    return `M${f(cx - s)},${f(cy - s)} H${f(cx + s)} V${f(cy + s)} H${f(cx - s)} Z`;
  }
  if (shapeId === 'triangle') {
    return `M${f(cx)},${f(cy - r * 0.88)} L${f(cx + r * 0.92)},${f(cy + r * 0.78)} L${f(cx - r * 0.92)},${f(cy + r * 0.78)} Z`;
  }
  if (shapeId === 'star') {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? r * 0.96 : r * 0.42;
      pts.push(`${f(cx + Math.cos(ang) * rad)},${f(cy + Math.sin(ang) * rad)}`);
    }
    return `M${pts.join(' L')} Z`;
  }
  if (shapeId === 'hexagon') {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      const rad = r * 0.92;
      pts.push(`${f(cx + Math.cos(ang) * rad)},${f(cy + Math.sin(ang) * rad)}`);
    }
    return `M${pts.join(' L')} Z`;
  }
  // heart
  return `M${f(cx)},${f(cy - r * 0.32)} C${f(cx - r * 0.26)},${f(cy - r * 0.92)} ${f(cx - r * 1.05)},${f(cy - r * 0.64)} ${f(cx - r * 0.92)},${f(cy - r * 0.02)} C${f(cx - r * 0.84)},${f(cy + r * 0.42)} ${f(cx - r * 0.32)},${f(cy + r * 0.68)} ${f(cx)},${f(cy + r * 0.9)} C${f(cx + r * 0.32)},${f(cy + r * 0.68)} ${f(cx + r * 0.84)},${f(cy + r * 0.42)} ${f(cx + r * 0.92)},${f(cy - r * 0.02)} C${f(cx + r * 1.05)},${f(cy - r * 0.64)} ${f(cx + r * 0.26)},${f(cy - r * 0.92)} ${f(cx)},${f(cy - r * 0.32)} Z`;
}

/* Festéktakarékos FF mintázatok (ha a színes nyomtatás ki van kapcsolva). */
function bwDefs(prefix) {
  return `<defs>
    <pattern id="${prefix}-p0" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#ffffff"/></pattern>
    <pattern id="${prefix}-p1" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#ffffff"/><path d="M0 4h8" stroke="#14181a" stroke-width="2.2"/></pattern>
    <pattern id="${prefix}-p2" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#ffffff"/><path d="M4 0v8" stroke="#14181a" stroke-width="2.2"/></pattern>
    <pattern id="${prefix}-p3" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#ffffff"/><path d="M-1 10l11-11" stroke="#14181a" stroke-width="2"/></pattern>
    <pattern id="${prefix}-p4" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#ffffff"/><circle cx="5" cy="5" r="2.2" fill="#14181a"/></pattern>
    <pattern id="${prefix}-p5" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#ffffff"/><path d="M0 4.5h9M4.5 0v9" stroke="#14181a" stroke-width="1.6"/></pattern>
    <pattern id="${prefix}-p6" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#ffffff"/><path d="M-1 -1l11 11" stroke="#14181a" stroke-width="2"/></pattern>
  </defs>`;
}

/* Szétszórt, kétoszlopos elrendezés átfedés nélkül. */
function scatterPositions(count, xMin, xMax, yMin, yMax, rng) {
  const pts = [];
  const stepY = (yMax - yMin) / Math.max(1, count - 1);
  const leftFirst = rng.chance(0.5);
  for (let i = 0; i < count; i++) {
    const col = (i % 2 === 0) === leftFirst ? 0 : 1;
    const baseX = col === 0 ? xMin + (xMax - xMin) * 0.25 : xMin + (xMax - xMin) * 0.75;
    const baseY = count === 1 ? (yMin + yMax) / 2 : yMin + i * stepY;
    const jx = (rng.float() - 0.5) * 34;
    const jy = (rng.float() - 0.5) * Math.min(18, stepY * 0.22);
    pts.push({ x: Math.round(baseX + jx), y: Math.round(baseY + jy) });
  }
  return pts;
}

export default {
  id: 'szinkez',
  name: 'Szín és forma',
  hint: 'bal kézzel szín, jobb kézzel forma',
  build(rng, level, opts = {}) {
    const [stepCount, colorCount, shapeCount] = level === 1 ? [6, 5, 4] : level === 2 ? [8, 6, 5] : [10, 7, 6];
    const isColor = opts.color !== false;
    const prefix = `sk${rng.int(1e8)}`;

    const colorIdxList = rng.shuffle([...Array(PALETTE_COLORS.length).keys()]).slice(0, colorCount);
    const shapeIdxList = rng.shuffle([...Array(SHAPES.length).keys()]).slice(0, shapeCount);

    // Garantáljuk, hogy minden kirendelt szín és forma szerepeljen legalább egyszer, majd véletlenszerűen feltöltjük
    const steps = [];
    const reqC = rng.shuffle(colorIdxList);
    const reqS = rng.shuffle(shapeIdxList);
    for (let i = 0; i < stepCount; i++) {
      let c = i < reqC.length ? reqC[i] : rng.pick(colorIdxList);
      let sh = i < reqS.length ? reqS[i] : rng.pick(shapeIdxList);
      // Egymás utáni két elem ne legyen teljesen azonos
      if (i > 0 && c === steps[i - 1].c && sh === steps[i - 1].s) {
        c = rng.pick(colorIdxList.filter((x) => x !== c));
      }
      steps.push({ c, s: sh });
    }
    // Még egyszer megkeverjük a lépéseket, hogy a garantált első elemek ne legyenek mindig felül
    const orderedSteps = rng.shuffle(steps);

    const leftOrder = rng.shuffle(colorIdxList);
    const rightOrder = rng.shuffle(shapeIdxList);
    const leftPts = scatterPositions(leftOrder.length, 64, 368, 96, 518, rng);
    const rightPts = scatterPositions(rightOrder.length, 632, 936, 96, 518, rng);

    const body = (answers) => {
      let s = isColor ? '' : bwDefs(prefix);

      // Fejléc címkék a bal és jobb kézhez
      s += text(216, 32, isColor ? 'Bal kéz: Szín' : 'Bal kéz: Minta', { size: 17, weight: 700, fill: '#454e4b' });
      s += text(784, 32, 'Jobb kéz: Forma', { size: 17, weight: 700, fill: '#454e4b' });

      // Bal oldal: színes (vagy FF mintás) körök
      const circleR = colorCount <= 5 ? 42 : colorCount === 6 ? 38 : 35;
      leftOrder.forEach((cIdx, i) => {
        const pt = leftPts[i];
        const fill = isColor ? PALETTE_COLORS[cIdx].hex : `url(#${prefix}-p${cIdx})`;
        const stroke = isColor ? 'none' : '#14181a';
        const sw = isColor ? 0 : 2;
        s += `<circle cx="${pt.x}" cy="${pt.y}" r="${circleR}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" data-sk-left="${cIdx}" data-cx="${pt.x}" data-cy="${pt.y}" data-r="${circleR}"/>`;
        if (answers) {
          const hits = orderedSteps.map((st, idx) => (st.c === cIdx ? idx + 1 : 0)).filter(Boolean);
          if (hits.length) {
            const label = hits.join(',');
            s += `<rect x="${pt.x - 28}" y="${pt.y + circleR - 6}" width="56" height="20" rx="10" fill="#ffffff" stroke="#14181a" stroke-width="1.3" pointer-events="none"/>`;
            s += text(pt.x, pt.y + circleR + 4, label, { size: 12, weight: 700, fill: '#14181a' });
          }
        }
      });

      // Jobb oldal: fekete (vagy FF festéktakarékos) formák
      const shapeR = shapeCount <= 4 ? 45 : shapeCount === 5 ? 41 : 38;
      rightOrder.forEach((sIdx, i) => {
        const pt = rightPts[i];
        const sh = SHAPES[sIdx];
        const fill = isColor ? '#1c2224' : '#eef1eb';
        const stroke = '#14181a';
        const sw = isColor ? 0 : 2.6;
        s += `<path d="${shapePath(sh.id, pt.x, pt.y, shapeR)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" data-sk-right="${sIdx}" data-cx="${pt.x}" data-cy="${pt.y}" data-r="${shapeR}"/>`;
        if (answers) {
          const hits = orderedSteps.map((st, idx) => (st.s === sIdx ? idx + 1 : 0)).filter(Boolean);
          if (hits.length) {
            const label = hits.join(',');
            s += `<rect x="${pt.x - 28}" y="${pt.y + shapeR - 6}" width="56" height="20" rx="10" fill="#ffffff" stroke="#14181a" stroke-width="1.3" pointer-events="none"/>`;
            s += text(pt.x, pt.y + shapeR + 4, label, { size: 12, weight: 700, fill: '#14181a' });
          }
        }
      });

      // Középső függőleges feladatsáv
      const trackX = 446, trackW = 108;
      const trackY = 26, trackH = 540;
      s += rect(trackX, trackY, trackW, trackH, { fill: '#ffffff', stroke: '#8f9894', width: 1.8, rx: 18 });

      const innerPad = 14;
      const rowH = (trackH - innerPad * 2) / stepCount;
      const itemR = Math.min(27, rowH * 0.42);
      const itemCx = trackX + trackW / 2 + 6;

      orderedSteps.forEach((st, idx) => {
        const cy = trackY + innerPad + rowH * (idx + 0.5);
        const fill = isColor ? PALETTE_COLORS[st.c].hex : `url(#${prefix}-p${st.c})`;
        const stroke = isColor ? '#14181a' : '#14181a';
        const sw = isColor ? 0.8 : 1.6;
        s += `<g data-sk-step="${idx}" data-c="${st.c}" data-s="${st.s}" data-cy="${cy.toFixed(1)}">`;
        s += text(trackX + 19, cy, `${idx + 1}.`, { size: 13, weight: 700, fill: '#7c8582' });
        s += `<path d="${shapePath(SHAPES[st.s].id, itemCx, cy, itemR)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
        s += '</g>';
      });

      if (!answers) {
        s += `<g class="fg-ui" data-sk-banner="1">
          <rect x="330" y="574" width="340" height="32" rx="16" fill="#eef3ff" stroke="#1f4fbf" stroke-width="1.4" data-sk-pill="1"/>
          <text x="500" y="590" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" fill="#1f4fbf" data-sk-msg="1">1. lépés: válassz egy színt és egy formát!</text>
        </g>`;
      }

      s += text(W / 2, H - 14, 'Haladj fentről lefelé: bal kézzel érintsd a színt, jobb kézzel a formát egyszerre!', {
        size: 14.5, fill: '#59625f',
      });

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%">${s}</svg>`;
    };

    return {
      model: { stepCount, colorCount, shapeCount, steps: orderedSteps, leftOrder, rightOrder },
      title: 'Szín és forma',
      instruction: 'Haladj a középső oszlopban fentről lefelé: mutass bal kézzel a megfelelő színre, jobb kézzel a megfelelő formára!',
      weight: 1,
      body,
    };
  },
};
