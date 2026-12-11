import { svgWrap, rect } from '../svg.js';

const W = 1000, H = 640, SIDE = 540;

export default {
  id: 'tukor',
  name: 'Tükörrajz',
  hint: 'másold át a mintát',
  build(rng, level, opts = {}) {
    const n = [8, 10, 12][level - 1];
    const half = n / 2;
    const cell = SIDE / n;
    const gx = (W - SIDE) / 2;
    const gy = (H - SIDE) / 2;

    const left = Array.from({ length: n }, () => Array(half).fill(false));
    const density = [0.36, 0.4, 0.44][level - 1];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < half; c++) left[r][c] = rng.chance(density);
    }

    const body = (answers) => {
      let s = '';
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const mirrored = c >= half;
          const srcC = mirrored ? n - 1 - c : c;
          const filled = left[r][srcC] && (!mirrored || answers);
          s += rect(gx + c * cell, gy + r * cell, cell, cell, {
            fill: filled ? '#14181a' : '#ffffff',
            stroke: '#cfd5cd',
            width: 1.1,
            extra: mirrored ? ` data-cell="${r},${c}" data-v="${left[r][srcC] ? 1 : 0}"` : '',
          });
        }
      }

      // tükörtengely
      const axis = opts.color ? '#1f4fbf' : '#14181a';
      s += `<line x1="${gx + SIDE / 2}" y1="${gy - 14}" x2="${gx + SIDE / 2}" y2="${gy + SIDE + 14}" stroke="${axis}" stroke-width="2.6"/>`;
      s += `<path d="M${gx + SIDE / 2 - 54} ${gy - 26} L${gx + SIDE / 2 + 54} ${gy - 26}" stroke="${axis}" stroke-width="1.6"/>`;
      s += `<path d="M${gx + SIDE / 2 - 54} ${gy - 26} l10 -5 v10 z" fill="${axis}"/>`;
      s += `<path d="M${gx + SIDE / 2 + 54} ${gy - 26} l-10 -5 v10 z" fill="${axis}"/>`;

      return svgWrap(W, H, s);
    };

    return {
      title: 'Tükörrajz',
      instruction:
        'A bal oldali minta tükörképe a jobb oldal. Színezd ki a jobb oldalon azokat a négyzeteket, amelyek a tengelyre tükrözve oda kerülnek!',
      weight: 1,
      body,
    };
  },
};
