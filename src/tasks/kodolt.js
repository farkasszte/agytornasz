/* Kódolt üzenet: minden betű helyett a szám áll, amit az ábécé-beli helyéből
   kapunk egy eltolással. A gyerek visszafejti a mondatot. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;
const ABC = 'AÁBCDEÉFGHIÍJKLMNOÓÖŐPQRSTUÚÜŰVWXYZ'.split('');

const MESSAGES = [
  [
    'A NAP SÜT', 'A VÍZ HIDEG', 'MA JÓ NAP VAN', 'A KERT SZÉP',
    'KÉK AZ ÉG', 'SÜT A HOLD', 'FRISS A SZÉL', 'ZÖLD A FŰ',
    'SZÉP A REGGEL', 'PIROS AZ ALMA', 'VAN EGY KUTYA', 'MÉLY A TÓ',
  ],
  [
    'OLVASS EGY KÖNYVET', 'A MACSKA ALSZIK', 'ÜLJ LE EGY KICSIT', 'SZÉP A TÁJ',
    'SZÁLL A MADÁR', 'MOSOLYOG A NAP', 'CSENDES AZ ERDŐ', 'MELEG A TEA',
    'FÚJ A SZÉL A HEGYEN', 'RAJZOLJ EGY HÁZAT', 'NYÁRON SÜT A NAP', 'TÉLEN ESIK A HÓ',
  ],
  [
    'SÉTÁLJUNK A PARKBAN', 'A VONAT KÉSIK', 'MINDEN NAP TANULUNK', 'A MADÁR ÉNEKEL',
    'TÜRELEMMEL SOKAT ÉRSZ', 'KERESSÜK MEG A NYOMOT', 'OKOSAN LÉPJ ELŐRE', 'ZSIRÁF ÁLL A RÉTEN',
    'KIS LÉPÉS IS HALADÁS', 'NÉZZ KÖRÜL ALAPOSAN', 'JÓ KEDVVEL KÖNNYEBB', 'FIGYELD A MINTÁT JÓL',
  ],
];

export default {
  id: 'kodolt',
  name: 'Kódolt üzenet',
  hint: 'számokból betűk',
  build(rng, level, opts = {}) {
    // az eltolás feladatonként változik (könnyű 2–3, közepes 3–4, nehéz 4–6)
    const shift = rng.pick(level === 1 ? [2, 3] : level === 2 ? [3, 4] : [4, 5, 6]);
    const pool = MESSAGES[level - 1];
    const clean = (s) => [...String(s || '').toLocaleUpperCase('hu-HU')]
      .filter((ch) => ch === ' ' || ABC.includes(ch))
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    const custom = clean(opts.customMsg);
    let msg = custom.replace(/ /g, '').length >= 3 ? custom.slice(0, 64).trim() : rng.pick(pool);
    msg = clean(msg) || rng.pick(pool);
    const code = (ch) => ABC.indexOf(ch) + 1 + shift;

    const tokens = msg.split(' ');
    const cellW = 44, cellH = 34;
    const perRow = 16;

    // tördelés számokká, szavanként
    const rows = [];
    let cur = [];
    for (const word of tokens) {
      const chars = [...word];
      if (cur.length && cur.length + chars.length + 1 > perRow) { rows.push(cur); cur = []; }
      if (cur.length) cur.push(null); // szóhatár
      cur.push(...chars);
    }
    if (cur.length) rows.push(cur);
    const gapY = rows.length > 4 ? 62 : 70;

    const body = (answers) => {
      let s = '';
      // szabály + a TELJES használt 35 betűs ábécé kulcsa (két sorban: 18 + 17)
      s += text(40, 24, `A szám = a betű ábécé-sorszáma + ${shift}. A sorszámok a kulcsban:`, { size: 16, anchor: 'start', fill: '#3b4344' });
      const keyPerLine = 18, keyW = 50, keyH = 44;
      ABC.forEach((ch, i) => {
        const ln = Math.floor(i / keyPerLine), col = i % keyPerLine;
        const x = 50 + col * keyW, y = 34 + ln * (keyH + 6);
        s += rect(x, y, keyW - 4, keyH, { stroke: '#d6dbd3', width: 1, rx: 3, fill: '#f7f8f5' });
        s += text(x + (keyW - 4) / 2, y + 14, ch, { size: 15, weight: 600 });
        s += text(x + (keyW - 4) / 2, y + 32, String(i + 1), { size: 14, fill: '#59625f' });
      });
      s += line(40, 140, W - 40, 140, '#dde1d9', 1.2);

      rows.forEach((row, ri) => {
        const y = 168 + ri * gapY;
        const startX = (W - row.length * cellW) / 2;
        row.forEach((ch, ci) => {
          const x = startX + ci * cellW;
          if (ch === null) return; // szóköz
          s += text(x + cellW / 2, y, String(code(ch)), { size: 26, weight: 600 });
          s += rect(x + 4, y + 22, cellW - 8, cellH, {
            stroke: '#9aa29e', width: 1.2, rx: 3, fill: '#ffffff',
            // betűmező: a fizikai/telefonos billentyűzet írja (nincs betűválasztó)
            extra: answers ? '' : ` data-blank="1" data-mode="letter" data-code="${code(ch)}" data-v="${ch}"`,
          });
          if (answers) s += text(x + cellW / 2, y + 22 + cellH / 2, ch, { size: 20, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
        });
      });

      s += text(W / 2, H - 26, 'Fejtsd vissza a mondatot, és írd a betűket a négyzetekbe!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { message: msg, shift, code },
      title: 'Kódolt üzenet',
      instruction: `Minden szám egy betűt jelöl: a betű ábécé-sorszáma + ${shift}. A kulcsban a sima sorszámok állnak — számolj hozzá! A megoldókulcs a megfejtést mutatja.`,
      weight: 1,
      body,
    };
  },
};
