/* Téglalap-felosztás (Shikaku): a rácsot úgy kell téglalapokra (vagy
   négyzetekre) vágni, hogy minden téglalapban pontosan egy szám álljon,
   amely megegyezik a téglalap mezőinek számával. */

import { svgWrap, text, rect } from '../svg.js';
import { PALETTE } from '../palette.js';

const W = 1000, H = 640;

function rectMask(n, r0, c0, w, h) {
  let m = 0n;
  for (let r = r0; r < r0 + h; r++) {
    for (let c = c0; c < c0 + w; c++) {
      m |= 1n << BigInt(r * n + c);
    }
  }
  return m;
}

/* Szigorú visszalépéses kereső: hányféleképpen osztható fel a tábla (legfeljebb limit-ig). */
export function solveShikaku(n, clues, limit = 2) {
  const clueAt = Array.from({ length: n }, () => Array(n).fill(-1));
  clues.forEach((cl, idx) => { clueAt[cl.r][cl.c] = idx; });

  const cands = clues.map((cl, idx) => {
    const out = [];
    const area = cl.v;
    for (let h = 1; h <= n; h++) {
      if (area % h !== 0) continue;
      const w = area / h;
      if (w > n) continue;
      const rMin = Math.max(0, cl.r - h + 1), rMax = Math.min(cl.r, n - h);
      const cMin = Math.max(0, cl.c - w + 1), cMax = Math.min(cl.c, n - w);
      for (let r0 = rMin; r0 <= rMax; r0++) {
        for (let c0 = cMin; c0 <= cMax; c0++) {
          let other = false;
          for (let r = r0; r < r0 + h && !other; r++) {
            for (let c = c0; c < c0 + w; c++) {
              if (clueAt[r][c] !== -1 && clueAt[r][c] !== idx) { other = true; break; }
            }
          }
          if (!other) out.push(rectMask(n, r0, c0, w, h));
        }
      }
    }
    return out;
  });

  if (cands.some((arr) => arr.length === 0)) return 0;

  const done = Array(clues.length).fill(false);
  let count = 0;

  const rec = (left, used) => {
    if (count >= limit) return;
    if (left === 0) { count++; return; }

    // MRV: azt a számot választjuk először, amelyhez a legkevesebb szabad téglalap maradt
    let bestIdx = -1, bestOpts = null;
    for (let i = 0; i < clues.length; i++) {
      if (done[i]) continue;
      const avail = [];
      for (const m of cands[i]) if ((used & m) === 0n) avail.push(m);
      if (avail.length === 0) return;
      if (!bestOpts || avail.length < bestOpts.length) {
        bestIdx = i;
        bestOpts = avail;
        if (avail.length === 1) break;
      }
    }

    done[bestIdx] = true;
    for (const m of bestOpts) {
      rec(left - 1, used | m);
      if (count >= limit) break;
    }
    done[bestIdx] = false;
  };

  rec(clues.length, 0n);
  return count;
}

function splitPartition(rng, n, minRects, maxArea) {
  let boxes = [{ r: 0, c: 0, h: n, w: n }];
  for (let step = 0; step < 60; step++) {
    const splittable = boxes.filter((b) => b.w * b.h > maxArea || (boxes.length < minRects && b.w * b.h >= 4));
    if (!splittable.length) break;
    const pick = rng.pick(splittable);
    const cuts = [];
    for (let ch = 1; ch < pick.h; ch++) {
      if (ch * pick.w >= 2 && (pick.h - ch) * pick.w >= 2) cuts.push({ dir: 'h', k: ch });
    }
    for (let cw = 1; cw < pick.w; cw++) {
      if (pick.h * cw >= 2 && pick.h * (pick.w - cw) >= 2) cuts.push({ dir: 'v', k: cw });
    }
    if (!cuts.length) break;
    const cut = rng.pick(cuts);
    const idx = boxes.indexOf(pick);
    if (cut.dir === 'h') {
      boxes.splice(idx, 1,
        { r: pick.r, c: pick.c, h: cut.k, w: pick.w },
        { r: pick.r + cut.k, c: pick.c, h: pick.h - cut.k, w: pick.w }
      );
    } else {
      boxes.splice(idx, 1,
        { r: pick.r, c: pick.c, h: pick.h, w: cut.k },
        { r: pick.r, c: pick.c + cut.k, h: pick.h, w: pick.w - cut.k }
      );
    }
  }
  return boxes;
}

function generateInstance(rng, level) {
  const [n, minRects, maxArea] = level === 1 ? [5, 5, 6] : level === 2 ? [6, 7, 8] : [7, 8, 9];
  for (let attempt = 0; attempt < 40; attempt++) {
    const boxes = splitPartition(rng, n, minRects, maxArea);
    if (boxes.some((b) => b.w * b.h > maxArea || b.w * b.h < 2)) continue;
    const clues = boxes.map((b) => ({
      r: b.r + rng.int(b.h),
      c: b.c + rng.int(b.w),
      v: b.w * b.h,
    }));
    if (solveShikaku(n, clues, 2) === 1) return { n, boxes, clues };
  }
  throw new Error('shikaku: nem sikerult egyertelmu felosztast generalni');
}

export default {
  id: 'shikaku',
  name: 'Téglalap-felosztás',
  hint: 'rács vágása területekre',
  build(rng, level, opts = {}) {
    const { n, boxes, clues } = generateInstance(rng, level);
    const cell = n === 5 ? 88 : n === 6 ? 76 : 66;
    const side = n * cell;
    const gx = Math.round((W - side) / 2);
    const gy = Math.round((H - side - 32) / 2);
    const isColor = opts.color !== false;

    const body = (answers) => {
      let s = '';
      const clueMap = new Map(clues.map((cl) => [`${cl.r},${cl.c}`, cl.v]));

      // Megoldókulcs téglalapjai a cellák alatt
      if (answers) {
        boxes.forEach((b, i) => {
          const fill = isColor ? PALETTE[i % PALETTE.length].tint : '#eef1eb';
          const stroke = isColor ? PALETTE[i % PALETTE.length].ink : '#14181a';
          s += rect(gx + b.c * cell + 2, gy + b.r * cell + 2, b.w * cell - 4, b.h * cell - 4, {
            fill, stroke, width: 2.6, rx: 4,
          });
        });
      }

      // Rácscellák + számok
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const v = clueMap.get(`${r},${c}`);
          const x = gx + c * cell, y = gy + r * cell;
          s += rect(x, y, cell, cell, {
            fill: answers ? 'none' : '#ffffff',
            stroke: '#b9c0b7',
            width: 1.2,
            extra: answers ? '' : ` data-cell="${r},${c}"${v != null ? ` data-v="${v}"` : ''}`,
          });
          if (v != null) {
            s += text(x + cell / 2, y + cell / 2, String(v), {
              size: Math.round(cell * 0.44), weight: 700, fill: '#14181a',
              extra: ' pointer-events="none"',
            });
          }
        }
      }

      s += rect(gx, gy, side, side, { fill: 'none', stroke: '#14181a', width: 2.2 });
      s += text(W / 2, H - 18, 'Oszd fel a rácsot téglalapokra: minden részben egy szám legyen, és annyi mezőből álljon!', {
        size: 14.5, fill: '#59625f',
      });
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="100%" height="100%" data-gx="${gx}" data-gy="${gy}" data-cs="${cell}" data-n="${n}">${s}</svg>`;
    };

    return {
      model: { n, boxes, clues },
      title: 'Téglalap-felosztás',
      instruction: 'Vágd fel a teljes rácsot téglalapokra úgy, hogy mindegyikben pontosan egy szám legyen, amely a mezők számát mutatja!',
      weight: 1,
      body,
    };
  },
};
