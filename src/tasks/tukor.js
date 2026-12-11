import { svgWrap, rect } from '../svg.js';
import { SHAPES, HALF_W, HALF_H } from '../shapes.js';

const W = 1000, H = 640, SIDE = 540;

/* A fél ábrák rácsa: 2 × 12 oszlop, 16 sor — a megadott fél 12 × 16 mező. */
const COLS = HALF_W * 2, ROWS = HALF_H, CELL = 36;

export default {
  id: 'tukor',
  name: 'Tükörrajz',
  hint: 'másold át a mintát',
  build(rng, level, opts = {}) {
    // melyik oldalon van a megadott fél: bal, jobb vagy felváltva (a lapon
    // feladatonként váltunk, hogy a gyerek mindkét irányban gyakoroljon)
    const side = opts.side === 'right' ? 'right'
      : opts.side === 'left' ? 'left'
        : (Number(opts.index) || 0) % 2 === 0 ? 'left' : 'right';

    /* ── B változat: fél ábra tükrözése ─────────────────────────── */
    if (opts.mirror === 'shape') {
      const shape = opts.shape ? (SHAPES.find((s) => s.id === opts.shape) || SHAPES[0]) : rng.pick(SHAPES);
      const givenLeft = side === 'left';
      const gx = (W - COLS * CELL) / 2;
      const gy = (H - ROWS * CELL) / 2;
      const axisX = gx + (COLS / 2) * CELL;
      const dir = givenLeft ? -1 : 1; // a megadott fél a tengelytől erre felé esik
      const px = (u) => axisX + dir * u * CELL;
      const py = (v) => gy + v * CELL;
      const toPath = (pts) => 'M ' + pts.map(([u, v]) => `${px(u).toFixed(1)} ${py(v).toFixed(1)}`).join(' L ');

      // 1. szinten csak a körvonal, 2–3. szinten a belső részletek is (szem, száj)
      const marks = level > 1 ? (shape.marks || []) : [];

      const body = (answers) => {
        let s = '';
        // rács
        for (let c = 0; c <= COLS; c++) {
          s += `<line x1="${gx + c * CELL}" y1="${gy}" x2="${gx + c * CELL}" y2="${gy + ROWS * CELL}" stroke="#e4e8e1" stroke-width="1"/>`;
        }
        for (let r = 0; r <= ROWS; r++) {
          s += `<line x1="${gx}" y1="${gy + r * CELL}" x2="${gx + COLS * CELL}" y2="${gy + r * CELL}" stroke="#e4e8e1" stroke-width="1"/>`;
        }

        // a megadott fél (körvonal + belső részletek: szem, száj, minta)
        s += `<path d="${toPath(shape.pts)}" fill="none" stroke="#14181a" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
        for (const m of marks) {
          s += `<path d="${toPath(m)}" fill="none" stroke="#14181a" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
        }

        // a tükörkép (megoldás) — a részletekkel együtt
        if (answers) {
          const ansColor = opts.color ? '#c2402a' : '#8a9290';
          const mirror = (pts) => pts.map(([u, v]) => [-u, v]);
          s += `<path d="${toPath(mirror(shape.pts))}" fill="none" stroke="${ansColor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>`;
          for (const m of marks) {
            s += `<path d="${toPath(mirror(m))}" fill="none" stroke="${ansColor}" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" opacity=".9"/>`;
          }
        }

        // tükörtengely
        const axis = opts.color ? '#1f4fbf' : '#14181a';
        s += `<line x1="${axisX}" y1="${gy - 16}" x2="${axisX}" y2="${gy + ROWS * CELL + 16}" stroke="${axis}" stroke-width="2.6"/>`;
        s += `<path d="M${axisX - 54} ${gy - 26} L${axisX + 54} ${gy - 26}" stroke="${axis}" stroke-width="1.6"/>`;
        s += `<path d="M${axisX - 54} ${gy - 26} l10 -5 v10 z" fill="${axis}"/>`;
        s += `<path d="M${axisX + 54} ${gy - 26} l-10 -5 v10 z" fill="${axis}"/>`;

        return svgWrap(W, H, s);
      };

      return {
        // külön kind: itt nincs kattintható négyzet, szabadkézi rajz marad
        kind: 'tukor-shape',
        title: 'Tükörrajz',
        instruction: givenLeft
          ? 'A bal oldali fél ábra egy tárgy (állat, növény, épület) fele. Rajzold meg a jobb oldalon a tükörképét a rácsvonalak mentén, hogy kirajzolódjon a teljes ábra!'
          : 'A jobb oldali fél ábra egy tárgy (állat, növény, épület) fele. Rajzold meg a bal oldalon a tükörképét a rácsvonalak mentén, hogy kirajzolódjon a teljes ábra!',
        weight: 1,
        body,
      };
    }

    /* ── A változat: négyzetek tükrözése ────────────────────────── */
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
          const isLeftHalf = c < half;
          const srcC = isLeftHalf ? c : n - 1 - c;
          const val = left[r][srcC];
          const given = side === 'left' ? isLeftHalf : !isLeftHalf;
          const filled = given ? val : (answers && val);
          s += rect(gx + c * cell, gy + r * cell, cell, cell, {
            fill: filled ? '#14181a' : '#ffffff',
            stroke: '#cfd5cd',
            width: 1.1,
            extra: given ? '' : ` data-cell="${r},${c}" data-v="${val ? 1 : 0}"`,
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
      instruction: side === 'left'
        ? 'A bal oldali minta tükörképe a jobb oldal. Színezd ki a jobb oldalon azokat a négyzeteket, amelyek a tengelyre tükrözve oda kerülnek!'
        : 'A jobb oldali minta tükörképe a bal oldal. Színezd ki a bal oldalon azokat a négyzeteket, amelyek a tengelyre tükrözve oda kerülnek!',
      weight: 1,
      body,
    };
  },
};
