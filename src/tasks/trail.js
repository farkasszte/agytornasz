import { svgWrap, text } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

export default {
  id: 'trail',
  name: 'Szám–betű vonal',
  hint: '1 → A → 2 → B …',
  build(rng, level, opts = {}) {
    const pairs = [6, 8, 10][level - 1];
    const total = pairs * 2;
    const cols = 5;
    const rows = Math.ceil(total / cols);

    const slots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slots.push([r, c]);
    const chosen = rng.sample(slots, total);

    const cw = W / cols, ch = H / rows;
    const nodes = chosen.map(([r, c], i) => {
      const jx = (rng.float() - 0.5) * cw * 0.34;
      const jy = (rng.float() - 0.5) * ch * 0.34;
      const isNum = i % 2 === 0;
      return {
        x: cw * (c + 0.5) + jx,
        y: ch * (r + 0.5) + jy,
        label: isNum ? String(Math.floor(i / 2) + 1) : LETTERS[Math.floor(i / 2)],
        filled: !isNum,
      };
    });

    const body = (answers) => {
      let s = '';
      if (answers) {
        const pts = nodes.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(' ');
        s += `<polyline points="${pts}" fill="none" stroke="#c2402a" stroke-width="3.4" stroke-dasharray="9 7" opacity=".9"/>`;
      }
      const r = Math.min(30, Math.min(cw, ch) * 0.24);
      const numCol = opts.color ? '#1f4fbf' : '#14181a';
      const letCol = opts.color ? '#bd3a2b' : '#14181a';
      for (const n of nodes) {
        const ring = n.filled ? letCol : '#14181a';
        const fill = n.filled ? letCol : (opts.color ? '#ffffff' : '#ffffff');
        const textFill = n.filled ? '#ffffff' : (opts.color ? numCol : '#14181a');
        s += `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${ring}" stroke-width="${opts.color ? 2.6 : 2.2}"/>`;
        s += text(n.x, n.y + 1, n.label, {
          size: r * 0.92,
          cls: n.filled ? 'tsk-letter' : 'tsk-num',
          fill: textFill,
          weight: 600,
        });
      }
      return svgWrap(W, H, s);
    };

    return {
      title: 'Szám–betű vonal',
      instruction:
        'Kösd össze a pontokat sorban: 1 → A → 2 → B → 3 → C, egészen a végéig. A vonal ne keresztezze önmagát, és lehetőleg ne emeld fel a ceruzát.',
      weight: 1,
      body,
    };
  },
};
