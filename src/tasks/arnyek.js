/* Árnyékpárosítás: bal oldalon körvonalas ábrák, jobb oldalon tömör
   árnyékok összekeverve. A gyerek vonallal köti össze a párokat. */

import { svgWrap, text, line } from '../svg.js';
import { ICONS, SIL_SAME } from '../icons.js';
import { iconSVG, silhouette } from '../icon-render.js';

const W = 1000, H = 640;

export default {
  id: 'arnyek',
  name: 'Árnyékpárosítás',
  hint: 'melyik az árnyéka?',
  build(rng, level, opts = {}) {
    const pairs = [4, 6, 8][level - 1];
    /* Egy lapon nem szerepelhet két azonos sziluettű ikon: az árnyékuk
       megkülönböztethetetlen lenne (dice-*, smile/target, building/speaker…). */
    const silOf = new Map();
    SIL_SAME.forEach((grp, gi) => grp.forEach((id) => silOf.set(id, gi)));
    const used = new Set();
    const icons = [];
    for (const ic of rng.shuffle(ICONS)) {
      const g = silOf.get(ic.id);
      if (g != null && used.has(g)) continue;
      if (g != null) used.add(g);
      icons.push(ic);
      if (icons.length >= pairs) break;
    }

    // jobb oldalon ugyanazok az árnyékok, más sorrendben; a nehéz szinten
    // néhányat elforgatunk, hogy ne legyen tükrözés-alapú a megoldás
    let right = rng.shuffle(icons.map((ic) => ic.id));
    if (right.join() === icons.map((i) => i.id).join()) right = [...right.slice(1), right[0]];
    const rightIcons = right.map((id) => icons.find((i) => i.id === id));
    // a véletlen a body-n KÍVÜL dől el, hogy a lap determinisztikus legyen
    const rots = rightIcons.map(() => (level === 3 && rng.chance(0.25) ? 90 : 0));

    // a méret a rendelkezésre álló magasságból jön, hogy az utolsó ikon
    // se lógjon ki a lap alján
    const top = 40, bottom = H - 56;
    const avail = bottom - top;
    const size = Math.min(84, Math.max(36, (avail / pairs) * 0.74));
    const step = pairs > 1 ? (avail - size) / (pairs - 1) : 0;

    const body = (answers) => {
      let s = '';
      const lx = 96, rx = W - 110 - size;
      const boxS = Math.round(Math.min(46, Math.max(34, size * 0.7)));
      const bx = lx + size + 24;
      // bal: körvonal + válasz-négyzet; jobb: sorszámozott tömör árnyék
      icons.forEach((ic, i) => {
        const y = top + i * step;
        const j = rightIcons.findIndex((r) => r.id === ic.id);
        const matchNum = j + 1;
        s += iconSVG(ic, { x: lx, y, size, width: 3 });
        s += text(lx - 26, y + size / 2, String.fromCharCode(65 + i), { size: 16, fill: '#59625f' });

        const by = y + (size - boxS) / 2;
        s += `<rect x="${bx}" y="${by.toFixed(1)}" width="${boxS}" height="${boxS}" rx="5" fill="#ffffff" stroke="#9aa29e" stroke-width="1.6"${answers ? '' : ` data-blank="1" data-v="${matchNum}"`}/>`;
        if (answers) {
          s += text(bx + boxS / 2, by + boxS / 2 + 1, String(matchNum), {
            size: Math.round(boxS * 0.56), weight: 600, fill: opts.color ? '#c2402a' : '#14181a',
          });
        }
      });
      rightIcons.forEach((ic, i) => {
        const y = top + i * step;
        s += silhouette(ic, { x: rx, y, size, rotate: rots[i] });
        s += text(rx + size + 24, y + size / 2, String(i + 1), { size: 16, fill: '#59625f' });
      });

      if (answers) {
        // a megoldás: bal i → jobb j halvány ívvel is mutatva
        icons.forEach((ic, i) => {
          const j = rightIcons.findIndex((r) => r.id === ic.id);
          if (j < 0) return;
          const y1 = top + i * step + size / 2;
          const y2 = top + j * step + size / 2;
          s += `<path d="M ${bx + boxS + 10} ${y1.toFixed(1)} C ${(bx + boxS + 150).toFixed(1)} ${y1.toFixed(1)}, ${(rx - 150).toFixed(1)} ${y2.toFixed(1)}, ${rx - 12} ${y2.toFixed(1)}" fill="none" stroke="${opts.color ? '#c2402a' : '#8a9290'}" stroke-width="1.8" opacity="0.45" stroke-dasharray="7 5"/>`;
        });
      }

      s += line(W / 2 + 30, 24, W / 2 + 30, H - 34, '#dde1d9', 1.2);
      s += text(W / 2, H - 14, 'Írd minden ábra mellé a négyzetbe a megfelelő árnyék sorszámát (vagy kösd össze őket)!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    const matches = icons.map((ic) => rightIcons.findIndex((r) => r.id === ic.id) + 1);
    return {
      model: { icons: icons.map((i) => i.id), order: right, matches },
      title: 'Árnyékpárosítás',
      instruction: 'Keresd meg minden ábra árnyékát a jobb oldalon, és írd az ábra melletti négyzetbe a sorszámát!',
      weight: 1,
      body,
    };
  },
};
