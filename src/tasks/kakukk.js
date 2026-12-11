/* Kakukktojás: soronként öt kis jelvény, egyikük más szabály szerint készült
   (elforgatva, más pontszámmal vagy máshol van a rovátka). Be kell karikázni. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

/* kis jelvény: lekerekített négyzet, pontokkal és rovátkával */
function glyph(x, y, s, { rot = 0, dots = 1, tick = true } = {}) {
  const cx = x + s / 2, cy = y + s / 2;
  const inner = [];
  const pad = s * 0.18;
  inner.push(`<rect x="${(-s / 2 + pad).toFixed(1)}" y="${(-s / 2 + pad).toFixed(1)}" width="${(s - 2 * pad).toFixed(1)}" height="${(s - 2 * pad).toFixed(1)}" rx="${(s * 0.08).toFixed(1)}" fill="none" stroke="#14181a" stroke-width="${(s * 0.045).toFixed(1)}"/>`);

  /* A pontok szándékosan aszimmetrikusak: 180°-os forgatásra sem esnek
     egymásra, különben a „más" jelvény megkülönböztethetetlen lenne. */
  const dotR = s * 0.075;
  const at = (dx, dy) => inner.push(`<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="${dotR.toFixed(1)}" fill="#14181a"/>`);
  at(-s * 0.22, -s * 0.2);
  if (dots >= 2) at(s * 0.2, s * 0.26);
  if (dots >= 3) at(s * 0.26, -s * 0.1);

  if (tick) {
    // a rovátka a kereten KÍVÜL áll ki, így a 180°-os forgatás egyértelmű
    const yTop = -s / 2 + pad;
    inner.push(`<line x1="0" y1="${yTop.toFixed(1)}" x2="0" y2="${(yTop - s * 0.11).toFixed(1)}" stroke="#14181a" stroke-width="${(s * 0.06).toFixed(1)}" stroke-linecap="round"/>`);
  }
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot})">${inner.join('')}</g>`;
}

export default {
  id: 'kakukk',
  name: 'Kakukktojás',
  hint: 'melyik más?',
  build(rng, level, opts = {}) {
    const rows = [3, 4, 5][level - 1];
    const perRow = 5;
    const rule = level === 1 ? 'rotate' : level === 2 ? 'dots' : rng.pick(['rotate', 'dots', 'tick']);

    const items = [];
    for (let r = 0; r < rows; r++) {
      const odd = rng.int(perRow);
      const row = [];
      for (let c = 0; c < perRow; c++) {
        const isOdd = c === odd;
        if (rule === 'rotate') {
          // L1: 90° eltérés, L3: 180° (nehezebb észrevenni)
          row.push({ rot: isOdd ? (level === 3 ? 180 : 90) : 0, dots: 2, tick: true });
        } else if (rule === 'dots') {
          row.push({ rot: 0, dots: isOdd ? 3 : 2, tick: true });
        } else {
          row.push({ rot: 0, dots: 2, tick: !isOdd });
        }
      }
      items.push({ row, odd });
    }

    const body = (answers) => {
      let s = '';
      const size = 76;
      const gapY = (H - 60) / rows;
      const startX = (W - perRow * size - (perRow - 1) * 34) / 2;
      items.forEach((item, r) => {
        const y = 30 + r * gapY;
        s += text(startX - 44, y + size / 2, `${r + 1}.`, { size: 22, anchor: 'middle', fill: '#59625f' });
        item.row.forEach((g, c) => {
          const x = startX + c * (size + 34);
          s += glyph(x, y, size, g);
          if (answers && c === item.odd) {
            s += `<circle cx="${(x + size / 2).toFixed(1)}" cy="${(y + size / 2).toFixed(1)}" r="${(size * 0.72).toFixed(1)}" fill="none" stroke="${opts.color ? '#c2402a' : '#14181a'}" stroke-width="3.4" stroke-dasharray="7 5"/>`;
          }
        });
      });
      s += line(30, H - 26, W - 30, H - 26, '#dde1d9', 1.2);
      s += text(W / 2, H - 12, 'Karikázd be minden sorban azt az egyet, amelyik nem illik a többiekhez!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      title: 'Kakukktojás',
      instruction: 'Minden sorban négy jelvény ugyanabban a mintában készült, egy nem. Keresd meg és karikázd be!',
      weight: 1,
      body,
    };
  },
};
