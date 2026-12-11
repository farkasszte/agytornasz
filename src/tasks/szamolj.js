/* Számláld meg: zsúfolt mezőben többféle ikon, a lap alján annyi rubrika,
   ahány fajta — a gyerek beírja, melyikből mennyi van. */

import { svgWrap, text, rect, line } from '../svg.js';
import { ICONS } from '../icons.js';
import { iconSVG } from '../icon-render.js';

const W = 1000, H = 640;

export default {
  id: 'szamolj',
  name: 'Számláld meg',
  hint: 'mennyi van belőle?',
  build(rng, level, opts = {}) {
    const kinds = [3, 4, 5][level - 1];
    const perKind = [3, 5, 4 + level][level - 1];
    /* Egy családból (dice-3 / dice-5, sunrise / sunset) csak egy kerülhet a
       lapra, különben a gyerek jogosan nem tudja megkülönböztetni őket. */
    const family = (id) => {
      const base = id.replace(/-\d+$/, '');
      if (/^sun(rise|set)?$/.test(base)) return 'sun';
      return base;
    };
    const chosen = [];
    for (const ic of rng.shuffle(ICONS)) {
      if (chosen.length >= kinds) break;
      if (chosen.some((c) => family(c.id) === family(ic.id))) continue;
      chosen.push(ic);
    }

    // a mező rácsára helyezünk, hogy ne fedjék egymást
    const box = { x: 40, y: 24, w: W - 80, h: 430 };
    const cell = 76;
    const cols = Math.floor(box.w / cell), rows = Math.floor(box.h / cell);
    const slots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push([c, r]);
    const picked = rng.shuffle(slots);

    const counts = chosen.map((_, i) => {
      // változó darabszám: a szintek között nő a szórás
      const base = perKind + rng.range(-2, 3);
      return Math.max(2, Math.min(9, base));
    });
    const total = counts.reduce((a, b) => a + b, 0);
    if (total > picked.length) {
      // ha nem fér el, arányosan csökkentünk
      const k = picked.length / total;
      for (let i = 0; i < counts.length; i++) counts[i] = Math.max(2, Math.round(counts[i] * k));
    }

    const items = [];
    counts.forEach((n, ki) => { for (let i = 0; i < n; i++) items.push(ki); });
    const order = rng.shuffle(items);

    /* Minden véletlen a body-n kívül dől el: a lap akkor is ugyanaz, ha a
       feladatot kétszer rajzoljuk ki (feladatlap + megoldókulcs). */
    const placed = order.map((ki, i) => {
      const [c, r] = picked[i];
      return {
        ki,
        x: box.x + 8 + c * cell + rng.range(0, 8),
        y: box.y + 8 + r * cell + rng.range(0, 8),
        rotate: rng.chance(0.3) ? rng.pick([90, 180, 270]) : 0,
        mirror: rng.chance(0.2),
      };
    });

    const body = (answers) => {
      let s = '';
      s += rect(box.x, box.y, box.w, box.h, { stroke: '#c9cfc6', width: 1.6, rx: 6 });
      placed.forEach((p) => {
        s += iconSVG(chosen[p.ki], {
          x: p.x, y: p.y, size: 54, width: 2.6,
          rotate: p.rotate, mirror: p.mirror,
          stroke: '#14181a',
        });
      });

      // rubrikák a lap alján
      const y0 = 468;
      const colW = (W - 80) / kinds;
      s += line(60, y0 - 14, W - 60, y0 - 14, '#dde1d9', 1.2);
      chosen.forEach((ic, i) => {
        const cx = 60 + colW * i + colW / 2;
        s += iconSVG(ic, { x: cx - 30, y: y0 + 6, size: 60, width: 3 });
        const bx = cx - 34, by = y0 + 74;
        s += rect(bx, by, 68, 50, { stroke: '#9aa29e', width: 1.6, rx: 4, fill: '#ffffff', extra: answers ? '' : ` data-blank="1" data-v="${counts[i]}"` });
        if (answers) s += text(cx, by + 26, String(counts[i]), { size: 34, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
      });
      s += text(60, y0 + 146, 'Írd a négyzetbe, hány darab van az adott fajtából!', { size: 15, anchor: 'start', fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      title: 'Számláld meg',
      instruction: 'Számold meg, melyik fajtából mennyi van a mezőn, és írd a számot a kép alatti négyzetbe!',
      weight: 1,
      body,
    };
  },
};
