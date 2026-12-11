/* Mérleg: láncolt helyettesítés képekkel. Három mérleg adja a szabályt,
   az utolsó kérdésre a gyerek írja a választ. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

/* egyszerű alakzatok a mérleghez */
function shape(kind, x, y, s, color = '#14181a') {
  const h = s / 2;
  if (kind === 'circle') return `<circle cx="${x}" cy="${y}" r="${h}" fill="none" stroke="${color}" stroke-width="3"/>`;
  if (kind === 'square') return `<rect x="${x - h}" y="${y - h}" width="${s}" height="${s}" fill="none" stroke="${color}" stroke-width="3"/>`;
  if (kind === 'triangle') return `<path d="M ${x} ${y - h} L ${x + h} ${y + h} L ${x - h} ${y + h} Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  return `<path d="M ${x} ${y - h} L ${x + h * 0.35} ${y + h * 0.35} L ${x + h} ${y + h * 0.35} L ${x + h * 0.5} ${y + h * 0.85} L ${x + h * 0.75} ${y + h} L ${x - h * 0.75} ${y + h} L ${x - h * 0.5} ${y + h * 0.85} L ${x - h} ${y + h * 0.35} L ${x - h * 0.35} ${y + h * 0.35} Z" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round"/>`;
}

/* egy mérleg: bal serpenyő, jobb serpenyő */
function balance(cx, y, itemsLeft, itemsRight, opts = {}) {
  const w = 720, arm = 40;
  let s = '';
  const leftX = cx - w / 2, rightX = cx + w / 2;
  s += line(leftX, y, rightX, y, '#14181a', 3.4);
  // tartó
  s += `<path d="M ${cx - 34} ${y + 74} L ${cx} ${y + 4} L ${cx + 34} ${y + 74} Z" fill="none" stroke="#14181a" stroke-width="3" stroke-linejoin="round"/>`;
  s += line(cx - 52, y + 78, cx + 52, y + 78, '#14181a', 3.4);
  // serpenyők
  for (const side of [-1, 1]) {
    const px = cx + side * (w / 2);
    s += line(px, y, px, y + arm - 12, '#14181a', 2.4);
    s += `<path d="M ${px - 60} ${y + arm - 12} L ${px + 60} ${y + arm - 12} L ${px + 46} ${y + arm + 6} L ${px - 46} ${y + arm + 6} Z" fill="#f2f4f1" stroke="#14181a" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  // tárgyak a serpenyő fölött
  const drawItems = (list, px) => {
    const n = list.length;
    const step = 46;
    const startX = px - ((n - 1) * step) / 2;
    let g = '';
    list.forEach((kind, i) => { g += shape(kind, startX + i * step, y + arm - 34, 34); });
    return g;
  };
  if (itemsLeft) s += drawItems(itemsLeft, leftX);
  if (itemsRight === '?') {
    s += text(rightX, y + arm - 34, '?', { size: 40, weight: 700, fill: '#c9a227' });
    s += rect(rightX - 34, y + arm + 12, 68, 46, { stroke: '#c9a227', width: 1.8, rx: 4, fill: '#fffdf3' });
    if (opts.answer) s += text(rightX, y + arm + 35, String(opts.answer), { size: 30, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
  } else if (itemsRight) {
    s += drawItems(itemsRight, rightX);
  }
  return s;
}

export default {
  id: 'merleg',
  name: 'Mérleg',
  hint: 'mennyit nyom?',
  build(rng, level, opts = {}) {
    // ● = 1 egység; a = hány ● ér egy ▲-t; b = mennyivel nehezebb a ■
    const a = level === 1 ? 2 + rng.int(2) : 2 + rng.int(3);
    const b = level === 1 ? 1 : 1 + rng.int(2);
    const k = level === 3 ? 3 : 2;
    const tri = a, sq = a + b, answer = k * sq;

    const rep = (kind, n) => Array.from({ length: n }, () => kind);
    const rows = [
      { left: rep('circle', a), right: rep('triangle', 1) },
      { left: [...rep('triangle', 1), ...rep('circle', b)], right: rep('square', 1) },
      { left: rep('square', k), right: '?', answer },
    ];

    const body = (answers) => {
      let s = '';
      s += text(W / 2, 26, 'Egy kör pontosan 1 egységet nyom.', { size: 16, fill: '#59625f' });
      rows.forEach((row, i) => {
        const y = 80 + i * 176;
        s += text(40, y + 30, `${i + 1}.`, { size: 20, fill: '#59625f' });
        s += balance(W / 2, y + 40, row.left, row.right, { answer: answers ? row.answer : null, color: opts.color });
      });
      s += text(W / 2, H - 26, 'Írd a kérdőjel helyére, hány kört ér a kérdéses alakzat!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      title: 'Mérleg',
      instruction: 'A mérlegek kiegyensúlyozottak. Számold ki, hány kört ér a kérdőjeles alakzat, és írd a négyzetbe!',
      weight: 1,
      body,
    };
  },
};
