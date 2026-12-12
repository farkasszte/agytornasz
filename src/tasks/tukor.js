import { svgWrap, rect, esc } from '../svg.js';
import { ICONS, ICON_VIEWBOX } from '../icons.js';

const W = 1000, H = 640, SIDE = 540;

/* Rács a fél ábrákhoz: 24 × 16 mező, 36 px — a tengely középen. */
const COLS = 24, ROWS = 16, CELL = 36;

/* Átlós tükörrajz: a minta a főátló egyik felén van, a másikat a gyerek
   tölti ki — a cella (r,c) tükörképe a (c,r). */
function diagTask(rng, level, opts = {}) {
  const n = [4, 5, 6][level - 1];
  const cell = SIDE / n;
  const gx = (W - SIDE) / 2;
  const gy = (H - SIDE) / 2;
  const density = [0.34, 0.38, 0.42][level - 1];
  // a panel „megadott fél" beállítása: bal = felső háromszög, jobb = alsó
  const upperGiven = opts.side === 'left' ? true : opts.side === 'right' ? false : (opts.index ?? 0) % 2 === 0;

  // a minta: csak a felső háromszög (c > r) értékeit sorsoljuk
  const src = Array.from({ length: n }, (_, r) =>
    Array.from({ length: n }, (_, c) => (c > r ? rng.chance(density) : false)));
  // legyen mit tükrözni: legalább 2 kitöltött cella
  let filledCount = src.flat().filter(Boolean).length;
  while (filledCount < 2) {
    const r = rng.int(n - 1), c = r + 1 + rng.int(n - r - 1);
    if (!src[r][c]) { src[r][c] = true; filledCount++; }
  }
  const valAt = (r, c) => (c > r ? src[r][c] : c < r ? src[c][r] : src[r][c]);

  const body = (answers) => {
    let s = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const val = valAt(r, c);
        const given = r === c ? true : (upperGiven ? c > r : c < r);
        const filled = given ? val : (answers && val);
        s += rect(gx + c * cell, gy + r * cell, cell, cell, {
          fill: r === c ? '#eef1ee' : (filled ? '#14181a' : '#ffffff'),
          stroke: '#cfd5cd',
          width: 1.1,
          extra: given || r === c ? '' : ` data-cell="${r},${c}" data-v="${val ? 1 : 0}"`,
        });
      }
    }
    /* Az átló a cellák FÖLÖTT, halvány szaggatott vonallal: nem takarja el
       a mintát, de látszik, hol a tengely. */
    const axis = opts.color ? '#1f4fbf' : '#14181a';
    s += `<line x1="${gx}" y1="${gy}" x2="${gx + SIDE}" y2="${gy + SIDE}" stroke="${axis}" stroke-width="2" opacity="0.55" stroke-dasharray="7 6"/>`;
    return svgWrap(W, H, s);
  };

  return {
    kind: 'tukor',
    title: 'Átlós tükörrajz',
    instruction: upperGiven
      ? 'A vonal fölötti minta tükörképe a vonal alatti rész. Színezd ki a vonal alatt azokat a négyzeteket, amelyek az átlóra tükrözve oda kerülnek!'
      : 'A vonal alatti minta tükörképe a vonal fölötti rész. Színezd ki a vonal fölött azokat a négyzeteket, amelyek az átlóra tükrözve oda kerülnek!',
    weight: 1,
    body,
  };
}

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

    /* ── B változat: fél kép kiegészítése (saját raszterkép vagy ikonok) ── */
    if (opts.mirror === 'shape') {
      const gx = (W - COLS * CELL) / 2;
      const gy = (H - ROWS * CELL) / 2;
      const axisX = gx + (COLS / 2) * CELL;
      const gridW = COLS * CELL;
      const gridH = ROWS * CELL;
      const cx = axisX;

      const drawGridAndAxis = (s) => {
        let out = '';
        for (let c = 0; c <= COLS; c++) {
          out += `<line x1="${gx + c * CELL}" y1="${gy}" x2="${gx + c * CELL}" y2="${gy + gridH}" stroke="#e4e8e1" stroke-width="1"/>`;
        }
        for (let r = 0; r <= ROWS; r++) {
          out += `<line x1="${gx}" y1="${gy + r * CELL}" x2="${gx + gridW}" y2="${gy + r * CELL}" stroke="#e4e8e1" stroke-width="1"/>`;
        }
        out += s;
        const axis = opts.color ? '#1f4fbf' : '#14181a';
        out += `<line x1="${axisX}" y1="${gy - 16}" x2="${axisX}" y2="${gy + gridH + 16}" stroke="${axis}" stroke-width="2.6"/>`;
        out += `<path d="M${axisX - 54} ${gy - 26} L${axisX + 54} ${gy - 26}" stroke="${axis}" stroke-width="1.6"/>`;
        out += `<path d="M${axisX - 54} ${gy - 26} l10 -5 v10 z" fill="${axis}"/>`;
        out += `<path d="M${axisX + 54} ${gy - 26} l-10 -5 v10 z" fill="${axis}"/>`;
        return svgWrap(W, H, out);
      };

      const givenLeft = side === 'left';
      const customImg = opts.customImage;
      if (customImg && customImg.src && customImg.w > 0 && customImg.h > 0) {
        const pct = Math.max(0.3, Math.min(1, (Number(opts.customImageScale) || 80) / 100));
        const fit = Math.min(gridW / customImg.w, gridH / customImg.h);
        const drawW = customImg.w * fit * pct;
        const drawH = customImg.h * fit * pct;
        const x0 = cx - drawW / 2;
        const y0 = gy + (gridH - drawH) / 2;
        const halfW = drawW / 2;
        const halfBox = (bx, inner) =>
          `<svg x="${bx.toFixed(2)}" y="${y0.toFixed(2)}" width="${halfW.toFixed(2)}" height="${drawH.toFixed(2)}" overflow="hidden">${inner}</svg>`;
        const filterAttr = opts.color === false ? ' style="filter:grayscale(1) contrast(1.1)"' : '';
        const srcEsc = esc(customImg.src);

        const body = (answers) => {
          let s = '';
          const givenX = givenLeft ? x0 : cx;
          const givenImgX = givenLeft ? 0 : -halfW;
          s += halfBox(
            givenX,
            `<image href="${srcEsc}" x="${givenImgX.toFixed(2)}" y="0" width="${drawW.toFixed(2)}" height="${drawH.toFixed(2)}" preserveAspectRatio="none"${filterAttr}/>`
          );
          if (answers) {
            const ansX = givenLeft ? cx : x0;
            const flipTx = givenLeft ? halfW : drawW;
            s += halfBox(
              ansX,
              `<image href="${srcEsc}" x="0" y="0" width="${drawW.toFixed(2)}" height="${drawH.toFixed(2)}" preserveAspectRatio="none" opacity=".6"${filterAttr} transform="translate(${flipTx.toFixed(2)} 0) scale(-1 1)"/>`
            );
          }
          return drawGridAndAxis(s);
        };

        return {
          kind: 'tukor-shape',
          title: customImg.name ? `Tükörkép: ${customImg.name}` : 'Tükörkép: saját kép',
          instruction: givenLeft
            ? 'A bal oldali képnek csak a fele látszik. Rajzold meg a jobb oldalon a tükörképét, hogy kirajzolódjon a teljes kép! A rács segít az arányokban.'
            : 'A jobb oldali képnek csak a fele látszik. Rajzold meg a bal oldalon a tükörképét, hogy kirajzolódjon a teljes kép! A rács segít az arányokban.',
          weight: 1,
          body,
        };
      }

      const icon = opts.shape ? (ICONS.find((s) => s.id === opts.shape) || ICONS[0]) : rng.pick(ICONS);

      // a kép mérete szintenként nő (1. szint 10 mező, 2. 13, 3. 15)
      const box = [10, 13, 15][level - 1] * CELL;
      const x0 = cx - box / 2;
      const scale = box / ICON_VIEWBOX;

      // függőleges igazítás: a felső tengelymetszés essen rácsvonalra, hogy a
      // gyerek onnan tudja folytatni a rajzot (legfeljebb fél mező eltolás)
      let y0 = gy + (ROWS * CELL) / 2 - box / 2;
      if (icon.ax != null) {
        const hit = y0 + icon.ax * scale;
        const target = gy + Math.round((hit - gy) / CELL) * CELL;
        y0 += target - hit;
        const top = gy - 2, bottom = gy + ROWS * CELL + 2;
        y0 = Math.min(Math.max(y0, top), bottom - box);
      }

      /* Egységes vonalvastagság a lapon (a felhasználó kérése: 3 px). */
      const pxWant = 3;
      const lineW = (pxWant * ICON_VIEWBOX) / box;

      /* A fél kép kivágása beágyazott <svg> viewporttal történik: az
         automatikusan vág, és nincs szükség clipPath-azonosítóra. */
      const halfBox = (bx, w, inner) =>
        `<svg x="${bx.toFixed(2)}" y="${y0.toFixed(2)}" width="${w.toFixed(2)}" height="${box.toFixed(2)}" overflow="hidden">${inner}</svg>`;
      const iconAt = (tx, ty, sx, sy, stroke) =>
        `<g fill="none" stroke="${stroke}" stroke-width="${lineW.toFixed(4)}" stroke-linecap="round" stroke-linejoin="round" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})">${icon.body}</g>`;

      const body = (answers) => {
        let s = '';
        // a megadott fél: a kép azon fele, amelyik látszik
        const givenX = givenLeft ? x0 : cx;
        s += halfBox(givenX, box / 2, iconAt(x0 - givenX, 0, scale, scale, '#14181a'));

        // a tükörkép: ugyanaz a kép tükrözve, a másik oldalra vágva
        if (answers) {
          const ansX = givenLeft ? cx : x0;
          const ansColor = opts.color ? '#c2402a' : '#8a9290';
          s += halfBox(ansX, box / 2, iconAt(2 * cx - x0 - ansX, 0, -scale, scale, ansColor)).replace('<svg ', '<svg opacity=".9" ');
        }
        return drawGridAndAxis(s);
      };

      return {
        // külön kind: itt nincs kattintható négyzet, szabadkézi rajz marad
        kind: 'tukor-shape',
        title: `Tükörrajz: ${icon.name}`,
        instruction: givenLeft
          ? 'A bal oldali képnek csak a fele látszik. Rajzold meg a jobb oldalon a tükörképét, hogy kirajzolódjon a teljes kép! A rács segít az arányokban.'
          : 'A jobb oldali képnek csak a fele látszik. Rajzold meg a bal oldalon a tükörképét, hogy kirajzolódjon a teljes kép! A rács segít az arányokban.',
        weight: 1,
        body,
      };
    }

    /* ── A változat: négyzetek tükrözése ────────────────────────── */
    const n = [8, 10, 12][level - 1];
    // átlós tükör: a főátlóra tükrözünk (a cella (r,c) párja a (c,r))
    if (opts.axis === 'diag') return diagTask(rng, level, opts);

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
