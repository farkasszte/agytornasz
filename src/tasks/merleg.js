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
  if (kind === 'star') {
    // ötágú csillag, 10 váltakozó sugárral (nincs egyenes alja)
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? h : h * 0.42;
      pts.push(`${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`);
    }
    return `<path d="M ${pts.join(' L ')} Z" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  return '';
}

/* egy mérleg: bal serpenyő, jobb serpenyő */
function balance(cx, y, itemsLeft, itemsRight, opts = {}) {
  const w = 760;
  const arm = opts.arm ?? 74;
  const itemSize = opts.itemSize ?? 34;
  const boxH = opts.boxH ?? 44;
  let s = '';
  const leftX = cx - w / 2, rightX = cx + w / 2;
  s += line(leftX, y, rightX, y, '#14181a', 3.4);
  // tartó
  s += `<path d="M ${cx - 34} ${y + 74} L ${cx} ${y + 4} L ${cx + 34} ${y + 74} Z" fill="none" stroke="#14181a" stroke-width="3" stroke-linejoin="round"/>`;
  s += line(cx - 52, y + 78, cx + 52, y + 78, '#14181a', 3.4);
  // serpenyők: szélesebb lap, hogy a tárgyak kényelmesen elférjenek
  for (const side of [-1, 1]) {
    const px = cx + side * (w / 2);
    const panY = y + arm;
    /* V-alakú függesztés: a kötél a serpenyő két széléhez fut, így nem vág
       át a serpenyőn ülő alakzaton. */
    s += line(px, y, px - 64, panY - 8, '#14181a', 2.2);
    s += line(px, y, px + 64, panY - 8, '#14181a', 2.2);
    s += `<path d="M ${px - 86} ${panY - 8} L ${px + 86} ${panY - 8} L ${px + 66} ${panY + 14} L ${px - 66} ${panY + 14} Z" fill="#f2f4f1" stroke="#14181a" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  /* A tárgyak a serpenyőn ÜLNEK (a kar alatt), nem lógnak bele a karba. */
  const drawItems = (list, px) => {
    const n = list.length;
    const step = Math.max(28, itemSize + 10);
    const startX = px - ((n - 1) * step) / 2;
    let g = '';
    list.forEach((kind, i) => { g += shape(kind, startX + i * step, y + arm - itemSize * 0.7, itemSize); });
    return g;
  };
  if (itemsLeft) s += drawItems(itemsLeft, leftX);
  if (itemsRight === '?') {
    s += text(rightX, y + arm - itemSize * 0.75, '?', { size: itemSize * 1.2, weight: 700, fill: '#c9a227' });
    s += rect(rightX - 34, y + arm + 18, 68, boxH, {
      stroke: '#c9a227', width: 1.8, rx: 4, fill: '#fffdf3',
      extra: opts.answer == null ? ` data-blank="1" data-v="${opts.solution}"` : '',
    });
    if (opts.answer) s += text(rightX, y + arm + 40, String(opts.answer), { size: 28, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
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
    const c = level === 3 ? 1 + rng.int(2) : 0;
    const k = level === 3 ? 3 : 2;
    const sq = a + b;           // négyzet = a + b kör
    const star = sq + c;        // csillag = négyzet + c kör (csak L3)
    const answer = k * (level === 3 ? star : sq);

    const rep = (kind, n) => Array.from({ length: n }, () => kind);
    const rows = [
      { left: rep('circle', a), right: rep('triangle', 1) },
      { left: [...rep('triangle', 1), ...rep('circle', b)], right: rep('square', 1) },
    ];
    if (level === 3) {
      rows.push({ left: [...rep('square', 1), ...rep('circle', c)], right: rep('star', 1) });
      rows.push({ left: rep('star', k), right: '?', answer });
    } else {
      rows.push({ left: rep('square', k), right: '?', answer });
    }

    const body = (answers) => {
      let s = '';
      s += text(W / 2, 26, 'Egy kör pontosan 1 egységet nyom.', { size: 16, fill: '#59625f' });
      const rowGap = rows.length > 3 ? 140 : 176;
      const arm = rows.length > 3 ? 46 : 74;
      rows.forEach((row, i) => {
        const y = 68 + i * rowGap;
        s += text(40, y + 30, `${i + 1}.`, { size: 20, fill: '#59625f' });
        s += balance(W / 2, y + 36, row.left, row.right, {
          answer: answers ? row.answer : null,
          solution: row.answer,
          color: opts.color,
          arm: rows.length > 3 ? 46 : 74,
          itemSize: rows.length > 3 ? 26 : 34,
          boxH: rows.length > 3 ? 34 : 44,
        });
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
