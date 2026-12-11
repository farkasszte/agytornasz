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
    // soronként a forgás iránya is változhat (a nehéz szinten)
    const dirs = Array.from({ length: rows }, () => (level === 3 && rng.chance(0.5) ? -1 : 1));
    const cell = 150;
    const gap = 14;
    const gw = cols * cell + (cols - 1) * gap;
    const gh = rows * cell + (rows - 1) * gap;
    const gx = (W - gw) / 2;
    const gy = (H - gh) / 2 - 12;

    const cells = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      cells.push({ r, c, rot: ((dirs[r] * c) % 4 + 4) % 4 * 90 });
    }
    /* A lyukak külön sorba kerülnek, hogy minden sorban maradjon minta,
       amiből a forgásirány kiolvasható; az első cella mindig látszik. */
    const perRow = Array.from({ length: rows }, (_, r) => cells.map((c, i) => (c.r === r ? i : -1)).filter((i) => i >= 0));
    const holeIdx = new Set();
    const rowOrder = rng.shuffle([...Array(rows).keys()]);
    for (let k = 0; holeIdx.size < holes && k < 50; k++) {
      const r = rowOrder[k % rows];
      const free = perRow[r].filter((i) => i !== 0 && !holeIdx.has(i));
      if (!free.length) continue;
      holeIdx.add(rng.pick(free));
    }

    const body = (answers) => {
      let s = '';
      cells.forEach((cl, i) => {
        const x = gx + cl.c * (cell + gap);
        const y = gy + cl.r * (cell + gap);
        const hole = holeIdx.has(i);
        s += rect(x, y, cell, cell, { stroke: hole ? '#c9a227' : '#cfd5cd', width: hole ? 2.2 : 1.4, rx: 6, fill: hole ? '#fffdf3' : '#ffffff' });
        if (hole) {
          if (answers) s += iconSVG(icon, { x: x + 24, y: y + 24, size: cell - 48, width: 3, rotate: cl.rot, stroke: opts.color ? '#c2402a' : '#14181a' });
          else s += text(x + cell / 2, y + cell / 2, '?', { size: 46, fill: '#c9a227' });
        } else {
          s += iconSVG(icon, { x: x + 24, y: y + 24, size: cell - 48, width: 3, rotate: cl.rot });
        }
      });
      s += text(W / 2, H - 34, 'Az ábra celláról cellára ugyanabba az irányba fordul. Rajzold be a hiányzókat!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { holes: holeIdx.size, expected: holes, icon: icon.id },
      title: 'Forgatás-rács',
      instruction: 'Figyeld meg, merre fordul az ábra, és rajzold be a hiányzó cellákba a folytatást!',
      weight: 1,
      body,
    };
  },
};
