/* Forgatás-rács: ugyanaz az ábra celláról cellára 90°-kal fordul; a
   hiányzó cellákat a gyerek rajzolja be. */

import { svgWrap, text, rect } from '../svg.js';
import { ICONS, ROT_ASYMMETRIC } from '../icons.js';
import { iconSVG } from '../icon-render.js';

const W = 1000, H = 640;

export default {
  id: 'forgatas',
  name: 'Forgatás-rács',
  hint: 'merre fordul tovább?',
  build(rng, level, opts = {}) {
    const [cols, rows, holes] = level === 1 ? [2, 2, 1] : level === 2 ? [3, 3, 2] : [3, 3, 3];
    // csak olyan ábra, amin a 90°/180°-os forgatás látszik (mérve)
    const icon = rng.pick(ICONS.filter((i) => ROT_ASYMMETRIC.has(i.id)));
    /* Egy irány az egész lapon — a felirat is ezt ígéri („ugyanabba az
       irányba fordul"). Soronkénti irány mellett a középső cella lyukként
       megoldhatatlan volt: 90° és 270° is illeszkedett. */
    const dir = rng.chance(0.5) ? -1 : 1;
    const dirs = Array.from({ length: rows }, () => dir);
    const cell = 150;
    const gap = 14;
    const gw = cols * cell + (cols - 1) * gap;
    const gh = rows * cell + (rows - 1) * gap;
    const gx = (W - gw) / 2;
    const gy = (H - gh) / 2 - 24;

    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      cells.push({ r, c, rot: ((dirs[r] * c) % 4 + 4) % 4 * 90 });
    }
    /* A lyukak külön sorba kerülnek, hogy minden sorban maradjon minta,
       az első cella mindig látszik, és legalább egy negyedfordulatos (90°/270°)
       cella látható marad — különben a 0° és 180° közti irány nem eldönthető. */
    const perRow = Array.from({ length: rows }, (_, r) => cells.map((c, i) => (c.r === r ? i : -1)).filter((i) => i >= 0));
    const holeIdx = new Set();
    const isQuarter = (i) => cells[i].rot === 90 || cells[i].rot === 270;
    const rowOrder = rng.shuffle([...Array(rows).keys()]);
    for (let k = 0; holeIdx.size < holes && k < 50; k++) {
      const r = rowOrder[k % rows];
      const qLeft = cells.filter((_, i) => !holeIdx.has(i) && isQuarter(i)).length;
      const free = perRow[r].filter((i) => i !== 0 && !holeIdx.has(i) && !(isQuarter(i) && qLeft <= 1));
      if (!free.length) continue;
      holeIdx.add(rng.pick(free));
    }

    const body = (answers) => {
      let s = '';
      cells.forEach((cl, i) => {
        const x = gx + cl.c * (cell + gap);
        const y = gy + cl.r * (cell + gap);
        const hole = holeIdx.has(i);
        if (hole && !answers) {
          s += `<g data-hole-group="${i}">`;
          s += rect(x, y, cell, cell, {
            stroke: '#c9a227', width: 2.2, rx: 6, fill: '#fffdf3',
            extra: ` data-hole="${i}" data-ans="${cl.rot}"`,
          });
          s += text(x + cell / 2, y + cell / 2, '?', { size: 46, fill: '#c9a227', extra: ` data-hole-q="${i}" pointer-events="none"` });
          for (const deg of [0, 90, 180, 270]) {
            s += `<g data-cand="${deg}" opacity="0" pointer-events="none" style="color:#1f4fbf">${iconSVG(icon, { x: x + 24, y: y + 24, size: cell - 48, width: 3, rotate: deg, stroke: 'currentColor' })}</g>`;
          }
          s += '</g>';
        } else {
          s += rect(x, y, cell, cell, { stroke: hole ? '#c9a227' : '#cfd5cd', width: hole ? 2.2 : 1.4, rx: 6, fill: hole ? '#fffdf3' : '#ffffff' });
          s += iconSVG(icon, { x: x + 24, y: y + 24, size: cell - 48, width: 3, rotate: cl.rot, stroke: hole && opts.color ? '#c2402a' : '#14181a' });
        }
      });
      if (!answers) {
        const btnY = gy + gh + 16;
        s += `<g class="fg-ui" data-fg-check="1" aria-disabled="true">
          <rect x="${W / 2 - 148}" y="${btnY}" width="296" height="34" rx="17" fill="#f3f5f0" stroke="#c9cfc6" stroke-width="1.4"/>
          <text x="${W / 2}" y="${btnY + 17}" text-anchor="middle" dominant-baseline="central" font-size="14" font-weight="600" fill="#59625f" data-fg-label="1">Töltsd ki az összes mezőt (2 próba)</text>
        </g>`;
      }
      s += text(W / 2, H - 22, 'Az ábra celláról cellára ugyanabba az irányba fordul. Rajzold be (vagy forgasd ki) a hiányzókat!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { holes: holeIdx.size, expected: holes, icon: icon.id, dir, rowsVisible: cells.map((cl, i) => ({ r: cl.r, hidden: holeIdx.has(i), rot: cl.rot })) },
      title: 'Forgatás-rács',
      instruction: 'Figyeld meg, merre fordul az ábra, és rajzold be a hiányzó cellákba a folytatást!',
      weight: 1,
      body,
    };
  },
};
