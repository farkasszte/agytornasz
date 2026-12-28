/* Közös SVG-kártya kirajzoló a válaszgombos és térképes/ábrás feladatokhoz
   (Vaktérkép országos, közigazgatás, megyei és Anatómia). */

import { text, rect, esc } from '../svg.js';

export const LETTERS = ['A', 'B', 'C', 'D'];
export const PIN_COLORS = ['#c2402a', '#1f4fbf', '#157a43'];

export function bwPatterns(prefix = 'vk-bw') {
  return `<defs>`
    + `<pattern id="${prefix}-0" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`
    + `<line x1="0" y1="0" x2="0" y2="8" stroke="#2c3333" stroke-width="2.2"/></pattern>`
    + `<pattern id="${prefix}-1" width="9" height="9" patternUnits="userSpaceOnUse">`
    + `<circle cx="4.5" cy="4.5" r="1.9" fill="#2c3333"/></pattern>`
    + `<pattern id="${prefix}-2" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">`
    + `<line x1="0" y1="0" x2="0" y2="8" stroke="#2c3333" stroke-width="1.6"/>`
    + `<line x1="0" y1="0" x2="8" y2="0" stroke="#2c3333" stroke-width="1.6"/></pattern>`
    + `</defs>`;
}

export function pickSpacedXY(rng, pool, count, minDist, getX, getY) {
  const ordered = rng.shuffle(pool);
  for (const relax of [1, 0.75, 0.5, 0.25, 0]) {
    const req = minDist * relax;
    const picked = [];
    for (const item of ordered) {
      const ix = getX(item), iy = getY(item);
      if (picked.every((p) => Math.hypot(getX(p) - ix, getY(p) - iy) >= req)) {
        picked.push(item);
        if (picked.length === count) return picked;
      }
    }
  }
  return ordered.slice(0, count);
}

export function drawChoiceCardsSVG({
  questions,
  answers,
  isColor,
  rx,
  rw,
  yStart = 24,
  cardStep = 194,
  cardH = 180,
  btnStart = 44,
  btnStep = 32,
  btnH = 27,
  questionTitle = 'Melyik látható itt?',
  titleOf = null,
  formatChoice = (ch) => ch,
  baseFontSize = 13,
}) {
  let s = '';
  questions.forEach((q, qi) => {
    const y0 = yStart + qi * cardStep;
    const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
    const cardTitle = titleOf ? titleOf(q, qi) : questionTitle;
    s += rect(rx, y0, rw, cardH, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
    s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
    s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
    s += text(rx + 42, y0 + 22.5, cardTitle, {
      size: cardTitle.length > 24 ? 13 : 14.5, weight: 700, fill: '#14181a', anchor: 'start',
    });

    q.choices.forEach((rawCh, ci) => {
      const ch = formatChoice(rawCh);
      const by = y0 + btnStart + ci * btnStep;
      const isAns = ci === q.ansIdx;
      const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
      const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
      const sw = answers && isAns ? 2.2 : 1.2;
      const txtCol = answers && isAns ? '#157a43' : '#14181a';
      const fs = ch.length > 21 ? Math.min(12, baseFontSize) : ch.length > 16 ? Math.min(12.5, baseFontSize) : baseFontSize;
      s += rect(rx + 12, by, rw - 24, btnH, {
        fill, stroke, width: sw, rx: 6,
        extra: answers ? '' : ` data-vk-choice="${qi}" data-ci="${ci}" data-ans="${isAns ? 1 : 0}"`,
      });
      s += text(rx + 22, by + btnH / 2 + 0.5, `${LETTERS[ci]}) ${ch}`, {
        size: fs, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
        extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
      });
    });
  });
  return s;
}

export function drawLocateCardsSVG({
  targets,
  answers,
  isColor,
  rx,
  rw,
  heading,
  subheading,
  labelOf,
  subtitleOf,
  answerStatusOf,
  coordsOf,
}) {
  let s = '';
  s += text(rx + rw / 2, 46, heading, { size: 15, weight: 700, fill: '#14181a' });
  s += text(rx + rw / 2, 66, subheading, { size: 12.5, fill: '#59625f' });

  targets.forEach((t, i) => {
    const y0 = 92 + i * 144;
    const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
    const lbl = labelOf(t);
    const { x, y, lat, lon, zone, tol } = coordsOf(t);
    const geoAttrs = (lat != null && lon != null ? ` data-lat="${lat}" data-lon="${lon}"` : '')
      + (zone != null ? ` data-vk-zone="${esc(String(zone))}"` : '')
      + (tol != null ? ` data-vk-tol="${Number(tol)}"` : '');
    s += rect(rx, y0, rw, 126, {
      fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.5, rx: 10,
      extra: answers ? '' : ` data-vk-target="${i}" data-name="${esc(lbl)}"${geoAttrs} data-x="${x}" data-y="${y}"`,
    });
    s += `<circle cx="${rx + 22}" cy="${y0 + 28}" r="13" fill="${col}"/>`;
    s += text(rx + 22, y0 + 28.5, String(i + 1), { size: 14, weight: 700, fill: '#ffffff' });
    s += text(rx + 42, y0 + 29, lbl, { size: lbl.length > 15 ? 13.5 : 15, weight: 700, fill: '#14181a', anchor: 'start' });
    s += text(rx + 16, y0 + 62, subtitleOf(t), { size: 12.5, fill: '#59625f', anchor: 'start' });
    s += text(rx + 16, y0 + 96, answers ? answerStatusOf(t) : 'Kattints vagy rajzolj a helyére', {
      size: 12, fill: answers ? col : '#68716d', anchor: 'start',
      extra: ` data-vk-status="${i}" pointer-events="none"`,
    });
  });
  return s;
}
