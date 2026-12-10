import { svgWrap, text } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* A pontok szétszórva ülnek a lapon (minimális távolsággal), a sorrendet
   pedig 2-opt „metszés-bontás” adja: amíg két szakasz keresztezi egymást,
   megfordítjuk a köztük lévő ívet. Így a vonal egyszerű, de nem rácsos —
   a következő pontot tényleg keresni kell. */

function scatter(rng, n, pad, minDist) {
  const pts = [];
  for (let guard = 0; pts.length < n && guard < 4000; guard++) {
    const x = pad + rng.float() * (W - 2 * pad);
    const y = pad + rng.float() * (H - 2 * pad);
    if (pts.every((p) => Math.hypot(p.x - x, p.y - y) >= minDist)) pts.push({ x, y });
  }
  return pts.length === n ? pts : null;
}

function untangle(pts, rng) {
  let order = rng.shuffle([...pts.keys()]);
  for (let pass = 0; pass < 300; pass++) {
    let changed = false;
    for (let i = 0; i < order.length - 1; i++) {
      for (let j = i + 2; j < order.length - 1; j++) {
        if (cuts(pts[order[i]], pts[order[i + 1]], pts[order[j]], pts[order[j + 1]])) {
          const mid = order.slice(i + 1, j + 1).reverse();
          order = [...order.slice(0, i + 1), ...mid, ...order.slice(j + 1)];
          changed = true;
        }
      }
    }
    if (!changed) return order;
  }
  return order;
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function cuts(a, b, c, d) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b);
  const d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function isSimple(points) {
  for (let i = 0; i < points.length - 1; i++) {
    for (let j = i + 1; j < points.length - 1; j++) {
      if (j === i + 1) continue; // közös végpont, nem metszés
      if (cuts(points[i], points[i + 1], points[j], points[j + 1])) return false;
    }
  }
  return true;
}

export default {
  id: 'trail',
  name: 'Szám–betű vonal',
  hint: '1 → A → 2 → B …',
  build(rng, level, opts = {}) {
    const total = [12, 16, 20][level - 1];
    const pad = 70;
    const minDist = total <= 12 ? 112 : total <= 16 ? 98 : 88;

    const tag = (i) => {
      const isNum = i % 2 === 0;
      return {
        label: isNum ? String(Math.floor(i / 2) + 1) : LETTERS[Math.floor(i / 2)],
        filled: !isNum,
      };
    };

    let nodes = null;
    for (let attempt = 0; attempt < 40 && !nodes; attempt++) {
      const pts = scatter(rng, total, pad, minDist);
      if (!pts) continue;
      const order = untangle(pts, rng);
      const cand = order.map((pi, i) => ({ x: pts[pi].x, y: pts[pi].y, ...tag(i) }));
      if (isSimple(cand)) nodes = cand;
    }

    // biztonsági háló: kör mentén, szög szerint — garantáltan metszésmentes
    if (!nodes) {
      const cx = W / 2, cy = H / 2, R = Math.min(W - 2 * pad, H - 2 * pad) / 2;
      nodes = Array.from({ length: total }, (_, i) => {
        const a = (i / total) * Math.PI * 2 - Math.PI / 2;
        return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, ...tag(i) };
      });
    }

    const body = (answers) => {
      let s = '';
      if (answers) {
        const pts = nodes.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(' ');
        s += `<polyline points="${pts}" fill="none" stroke="#c2402a" stroke-width="3.4" stroke-dasharray="9 7" opacity=".9"/>`;
      }
      const r = 30;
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
        'Kösd össze a pontokat sorban: 1 → A → 2 → B → 3 → C, egészen a végéig. A vonal nem keresztezi önmagát, és nem kell felemelni a ceruzát.',
      weight: 1,
      body,
    };
  },
};
