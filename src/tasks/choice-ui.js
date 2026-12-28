/* Közös SVG-kártya kirajzoló a válaszgombos és térképes/ábrás feladatokhoz
   (Vaktérkép országos, közigazgatás, megyei és Anatómia). */

import { text, rect, esc } from '../svg.js';

export const LETTERS = ['A', 'B', 'C', 'D'];
export const PIN_COLORS = ['#c2402a', '#1f4fbf', '#157a43'];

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
  formatChoice = (ch) => ch,
  baseFontSize = 13,
}) {
  let s = '';
  questions.forEach((q, qi) => {
    const y0 = yStart + qi * cardStep;
    const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
    s += rect(rx, y0, rw, cardH, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
    s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
    s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
    s += text(rx + 42, y0 + 22.5, questionTitle, { size: 14.5, weight: 700, fill: '#14181a', anchor: 'start' });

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
    const { x, y, lat, lon } = coordsOf(t);
    const geoAttrs = lat != null && lon != null ? ` data-lat="${lat}" data-lon="${lon}"` : '';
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
