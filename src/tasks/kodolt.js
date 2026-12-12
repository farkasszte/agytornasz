/* Kódolt üzenet: minden betű helyett a szám áll, amit az ábécé-beli helyéből
   kapunk egy eltolással. A gyerek visszafejti a mondatot. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;
const ABC = 'AÁBCDEÉFGHIÍJKLMNOÓÖŐPQRSTUÚÜŰVZ'.split('');

const MESSAGES = [
  ['A NAP SÜT', 'A VÍZ HIDEG', 'MA JÓ NAP VAN', 'A KERT SZÉP'],
  ['OLVASS EGY KÖNYVET', 'A MACSKA ALSZIK', 'ÜLJ LE EGY KICSIT', 'SZÉP A TÁJ'],
  ['SÉTÁLJUNK A PARKBAN', 'A VONAT KÉSIK', 'MINDEN NAP TANULUNK', 'A MADÁR ÉNEKEL'],
];

export default {
  id: 'kodolt',
  name: 'Kódolt üzenet',
  hint: 'számokból betűk',
  build(rng, level, opts = {}) {
    const shift = [1, 2, 3][level - 1];
    const pool = MESSAGES[level - 1];
    let msg = rng.pick(pool);
    // csak az ábécében szereplő betűk maradhatnak
    msg = [...msg].filter((ch) => ch === ' ' || ABC.includes(ch)).join('').replace(/\s+/g, ' ').trim();
    const code = (ch) => ABC.indexOf(ch) + 1 + shift;

    const tokens = msg.split(' ');
    const cellW = 44, cellH = 34, gapY = 70;
    const perRow = 16;

    // tördelés számokká, szavanként
    const rows = [];
    let cur = [];
    for (const word of tokens) {
      const chars = [...word];
      if (cur.length + chars.length + (cur.length ? 1 : 0) > perRow) { rows.push(cur); cur = []; }
      if (cur.length) cur.push(null); // szóhatár
      cur.push(...chars);
    }
    if (cur.length) rows.push(cur);

    const body = (answers) => {
      let s = '';
      // szabály + a TELJES használt ábécé kulcsa (két sorban)
      s += text(40, 24, `A betű száma = az ábécében elfoglalt helye + ${shift}. A kulcs:`, { size: 16, anchor: 'start', fill: '#3b4344' });
      const keyPerLine = 18, keyW = 50, keyH = 44;
      ABC.forEach((ch, i) => {
        const line = Math.floor(i / keyPerLine), col = i % keyPerLine;
        const x = 50 + col * keyW, y = 34 + line * (keyH + 6);
        s += rect(x, y, keyW - 4, keyH, { stroke: '#d6dbd3', width: 1, rx: 3, fill: '#f7f8f5' });
        s += text(x + (keyW - 4) / 2, y + 14, ch, { size: 15, weight: 600 });
        s += text(x + (keyW - 4) / 2, y + 32, String(i + 1 + shift), { size: 14, fill: '#59625f' });
      });
      s += line(40, 140, W - 40, 140, '#dde1d9', 1.2);

      rows.forEach((row, ri) => {
        const y = 168 + ri * gapY;
        const startX = (W - row.length * cellW) / 2;
        row.forEach((ch, ci) => {
          const x = startX + ci * cellW;
          if (ch === null) return; // szóköz
          s += text(x + cellW / 2, y, String(code(ch)), { size: 26, weight: 600 });
          s += rect(x + 4, y + 22, cellW - 8, cellH, { stroke: '#9aa29e', width: 1.2, rx: 3, fill: '#ffffff' });
          if (answers) s += text(x + cellW / 2, y + 22 + cellH / 2, ch, { size: 20, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
        });
      });

      s += text(W / 2, H - 26, 'Fejtsd vissza a mondatot, és írd a betűket a négyzetekbe!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { message: msg, shift, code },
      title: 'Kódolt üzenet',
      instruction: `Minden szám egy betűt jelöl. A szabály: a betű ábécé-sorszáma + ${shift}. Fejtsd meg az üzenetet!`,
      weight: 1,
      body,
    };
  },
};
