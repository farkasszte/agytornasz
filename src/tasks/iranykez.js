/* Kétkezes irány–jel: a középső sávban fentről lefelé irány és szám
   párok haladnak. Bal kézzel az irányt, jobb kézzel a számot kell megérinteni. */

import { text, rect } from '../svg.js';

const W = 1000, H = 640;

const DIRS = [
  { id: 'up', deg: 0, label: 'Fel' },
  { id: 'right', deg: 90, label: 'Jobbra' },
  { id: 'down', deg: 180, label: 'Le' },
  { id: 'left', deg: 270, label: 'Balra' },
  { id: 'ur', deg: 45, label: 'Jobbra fel' },
  { id: 'dr', deg: 135, label: 'Jobbra le' },
  { id: 'dl', deg: 225, label: 'Balra le' },
  { id: 'ul', deg: 315, label: 'Balra fel' },
];

const NUM_COLORS = ['#1f4fbf', '#bd3a2b', '#157a43', '#a2730a', '#6b3a9c'];

function arrowPath(cx, cy, r, deg) {
  const f = (n) => n.toFixed(1);
  // Alapból felfelé mutató nyíl (0°), majd elforgatva középpont körül
  const s = r * 0.72;
  const d = `M0,${f(-s)} L${f(s * 0.65)},${f(-s * 0.05)} H${f(s * 0.24)} V${f(s)} H${f(-s * 0.24)} V${f(-s * 0.05)} H${f(-s * 0.65)} Z`;
  return `<path d="${d}" transform="translate(${f(cx)} ${f(cy)}) rotate(${deg})" stroke-linejoin="round"/>`;
}

function scatterPositions(count, xMin, xMax, yMin, yMax, rng) {
  const pts = [];
  const stepY = (yMax - yMin) / Math.max(1, count - 1);
  const leftFirst = rng.chance(0.5);
  for (let i = 0; i < count; i++) {
    const col = (i % 2 === 0) === leftFirst ? 0 : 1;
    const baseX = col === 0 ? xMin + (xMax - xMin) * 0.25 : xMin + (xMax - xMin) * 0.75;
    const baseY = count === 1 ? (yMin + yMax) / 2 : yMin + i * stepY;
    const jx = (rng.float() - 0.5) * 28;
    const jy = (rng.float() - 0.5) * Math.min(16, stepY * 0.22);
    pts.push({ x: Math.round(baseX + jx), y: Math.round(baseY + jy) });
  }
  return pts;
}

export default {
  id: 'iranykez',
  name: 'Kétkezes irány–jel',
  hint: 'bal kézzel irány, jobb kézzel szám',
  build(rng, level, opts = {}) {
    const [stepCount, dirCount, numCount] = level === 1 ? [6, 4, 4] : level === 2 ? [8, 4, 5] : [10, 8, 5];
    const isColor = opts.color !== false;

    const dirPool = Array.from({ length: dirCount }, (_, i) => i);
    const numPool = Array.from({ length: numCount }, (_, i) => i);

    const steps = [];
    const reqD = rng.shuffle(dirPool);
    const reqN = rng.shuffle(numPool);
    for (let i = 0; i < stepCount; i++) {
      let d = i < reqD.length ? reqD[i] : rng.pick(dirPool);
      let n = i < reqN.length ? reqN[i] : rng.pick(numPool);
      if (i > 0 && d === steps[i - 1].c && n === steps[i - 1].s) {
        d = rng.pick(dirPool.filter((x) => x !== d));
      }
      steps.push({ c: d, s: n });
    }
    const orderedSteps = rng.shuffle(steps);

    const leftOrder = rng.shuffle(dirPool);
    const rightOrder = rng.shuffle(numPool);
    const leftPts = scatterPositions(leftOrder.length, 58, 370, 96, 518, rng);
    const rightPts = scatterPositions(rightOrder.length, 630, 942, 96, 518, rng);

    const body = (answers) => {
      let s = '';

      s += text(214, 32, 'Bal kéz: Irány', { size: 17, weight: 700, fill: '#454e4b' });
      s += text(786, 32, 'Jobb kéz: Ujj / Szám', { size: 17, weight: 700, fill: '#454e4b' });

      // Bal oldal: irány-nyilak körben
      const dirR = dirCount <= 4 ? 42 : 31;
      leftOrder.forEach((dIdx, i) => {
        const pt = leftPts[i];
        const col = isColor ? '#1f4fbf' : '#14181a';
        s += `<g data-sk-left="${dIdx}" data-cx="${pt.x}" data-cy="${pt.y}" data-r="${dirR}">`;
        s += `<circle cx="${pt.x}" cy="${pt.y}" r="${dirR}" fill="#f8f9f5" stroke="${col}" stroke-width="2.2"/>`;
        s += `<g fill="${col}" pointer-events="none">${arrowPath(pt.x, pt.y, dirR * 0.74, DIRS[dIdx].deg)}</g>`;
        s += '</g>';

        if (answers) {
          const hits = orderedSteps.map((st, idx) => (st.c === dIdx ? idx + 1 : 0)).filter(Boolean);
          if (hits.length) {
            s += `<rect x="${pt.x - 28}" y="${pt.y + dirR - 6}" width="56" height="20" rx="10" fill="#ffffff" stroke="#14181a" stroke-width="1.3" pointer-events="none"/>`;
            s += text(pt.x, pt.y + dirR + 4, hits.join(','), { size: 12, weight: 700, fill: '#14181a' });
          }
        }
      });

      // Jobb oldal: számjegyek körben (1–5)
      const numR = numCount <= 4 ? 44 : 40;
      rightOrder.forEach((nIdx, i) => {
        const pt = rightPts[i];
        const col = isColor ? NUM_COLORS[nIdx % NUM_COLORS.length] : '#14181a';
        s += `<g data-sk-right="${nIdx}" data-cx="${pt.x}" data-cy="${pt.y}" data-r="${numR}">`;
        s += `<circle cx="${pt.x}" cy="${pt.y}" r="${numR}" fill="#ffffff" stroke="${col}" stroke-width="2.6"/>`;
        s += text(pt.x, pt.y + 1, String(nIdx + 1), {
          size: Math.round(numR * 0.92), weight: 700, fill: col, extra: ' pointer-events="none"',
        });
        s += '</g>';

        if (answers) {
          const hits = orderedSteps.map((st, idx) => (st.s === nIdx ? idx + 1 : 0)).filter(Boolean);
          if (hits.length) {
            s += `<rect x="${pt.x - 28}" y="${pt.y + numR - 6}" width="56" height="20" rx="10" fill="#ffffff" stroke="#14181a" stroke-width="1.3" pointer-events="none"/>`;
            s += text(pt.x, pt.y + numR + 4, hits.join(','), { size: 12, weight: 700, fill: '#14181a' });
          }
        }
      });

      // Középső feladatsáv: [sorszám] [nyíl] [szám]
      const trackX = 436, trackW = 128;
      const trackY = 26, trackH = 540;
      s += rect(trackX, trackY, trackW, trackH, { fill: '#ffffff', stroke: '#8f9894', width: 1.8, rx: 18 });

      const innerPad = 14;
      const rowH = (trackH - innerPad * 2) / stepCount;
      const arrowR = Math.min(20, rowH * 0.34);

      orderedSteps.forEach((st, idx) => {
        const cy = trackY + innerPad + rowH * (idx + 0.5);
        const dCol = isColor ? '#1f4fbf' : '#14181a';
        const nCol = isColor ? NUM_COLORS[st.s % NUM_COLORS.length] : '#14181a';
        s += `<g data-sk-step="${idx}" data-c="${st.c}" data-s="${st.s}" data-cy="${cy.toFixed(1)}">`;
        s += text(trackX + 20, cy, `${idx + 1}.`, { size: 13, weight: 700, fill: '#7c8582' });
        s += `<g fill="${dCol}">${arrowPath(trackX + 60, cy, arrowR, DIRS[st.c].deg)}</g>`;
        s += text(trackX + 100, cy + 1, String(st.s + 1), { size: Math.min(26, Math.round(rowH * 0.52)), weight: 700, fill: nCol });
        s += '</g>';
      });

      if (!answers) {
        s += `<g class="fg-ui" data-sk-banner="1">
          <rect x="330" y="574" width="340" height="32" rx="16" fill="#eef3ff" stroke="#1f4fbf" stroke-width="1.4" data-sk-pill="1"/>
          <text x="500" y="590" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" fill="#1f4fbf" data-sk-msg="1">1. lépés: válassz egy irányt és egy számot!</text>
        </g>`;
      }

      s += text(W / 2, H - 14, 'Haladj fentről lefelé: bal kézzel érintsd a nyíl irányát, jobb kézzel a számot egyszerre!', {
        size: 14.5, fill: '#59625f',
      });

      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" data-tx="436" data-tw="128">${s}</svg>`;
    };

    return {
      model: { stepCount, dirCount, numCount, steps: orderedSteps, leftOrder, rightOrder },
      title: 'Kétkezes irány–jel',
      instruction: 'Haladj a középső sávban fentről lefelé: mutass bal kézzel a megfelelő nyílra, jobb kézzel a megfelelő számra!',
      weight: 1,
      body,
    };
  },
};
