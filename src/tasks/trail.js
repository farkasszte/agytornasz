import { svgWrap, text } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/* A pontok szétszórva ülnek a lapon (minimális távolsággal), a sorrendet
   pedig 2-opt „metszés-bontás” adja: amíg két szakasz keresztezi egymást,
   megfordítjuk a köztük lévő ívet. Így a vonal egyszerű, de nem rácsos —
   a következő pontot tényleg keresni kell. */

/* Bridson-féle Poisson-korong mintavétel: egyenletes, de nem rácsos pontok,
   garantált minimális távolsággal. A végén farthest-point kiválasztás adja
   a kért számú, egyenletesen fedő pontot. */
function bridson(rng, x0, y0, bw, bh, r) {
  const cell = r / Math.SQRT2;
  const gw = Math.ceil(bw / cell), gh = Math.ceil(bh / cell);
  const grid = new Array(gw * gh).fill(null);
  const pts = [], active = [];

  const put = (p) => {
    pts.push(p);
    grid[Math.floor((p.y - y0) / cell) * gw + Math.floor((p.x - x0) / cell)] = p;
    active.push(p);
  };
  const free = (p) => {
    const gx = Math.floor((p.x - x0) / cell), gy = Math.floor((p.y - y0) / cell);
    for (let y = Math.max(0, gy - 2); y <= Math.min(gh - 1, gy + 2); y++) {
      for (let x = Math.max(0, gx - 2); x <= Math.min(gw - 1, gx + 2); x++) {
        const q = grid[y * gw + x];
        if (q && Math.hypot(q.x - p.x, q.y - p.y) < r) return false;
      }
    }
    return true;
  };

  put({ x: x0 + rng.float() * bw, y: y0 + rng.float() * bh });
  let guard = 0;
  while (active.length && guard++ < 20000) {
    const ai = rng.int(active.length);
    const p = active[ai];
    let found = false;
    for (let k = 0; k < 30; k++) {
      const a = rng.float() * Math.PI * 2, rad = r * (1 + rng.float());
      const q = { x: p.x + Math.cos(a) * rad, y: p.y + Math.sin(a) * rad };
      if (q.x < x0 || q.y < y0 || q.x > x0 + bw || q.y > y0 + bh) continue;
      if (free(q)) { put(q); found = true; break; }
    }
    if (!found) active.splice(ai, 1);
  }
  return pts;
}

function farthest(rng, pts, n) {
  const chosen = [pts[rng.int(pts.length)]];
  const d = pts.map((p) => Math.hypot(p.x - chosen[0].x, p.y - chosen[0].y));
  while (chosen.length < n) {
    let bi = 0;
    for (let i = 1; i < pts.length; i++) if (d[i] > d[bi]) bi = i;
    const p = pts[bi];
    chosen.push(p);
    for (let i = 0; i < pts.length; i++) d[i] = Math.min(d[i], Math.hypot(pts[i].x - p.x, pts[i].y - p.y));
  }
  return chosen;
}

function scatter(rng, n, pad) {
  const bw = W - 2 * pad, bh = H - 2 * pad;
  let r = Math.sqrt((0.62 * bw * bh) / n);
  for (let tries = 0; tries < 30; tries++) {
    const pts = bridson(rng, pad, pad, bw, bh, r);
    if (pts.length >= n) return farthest(rng, pts, n);
    r *= 0.93;
  }
  return null;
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

/* 2-opt a hosszra: a metszés-bontás után rövidebb, kevésbé cikkcakkos lánc.
   Csak akkor fogadunk el egy fordítást, ha nem hoz létre metszést. */
function sharpest(pts, order) {
  let min = 180;
  for (let i = 1; i < order.length - 1; i++) {
    const a = pts[order[i - 1]], b = pts[order[i]], c = pts[order[i + 1]];
    const v1 = { x: a.x - b.x, y: a.y - b.y };
    const v2 = { x: c.x - b.x, y: c.y - b.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const m = Math.hypot(v1.x, v1.y) * Math.hypot(v2.x, v2.y) || 1;
    const ang = (Math.acos(Math.max(-1, Math.min(1, dot / m))) * 180) / Math.PI;
    if (ang < min) min = ang;
  }
  return min;
}

function pathLength(pts, order) {
  let s = 0;
  for (let i = 1; i < order.length; i++) s += Math.hypot(pts[order[i - 1]].x - pts[order[i]].x, pts[order[i - 1]].y - pts[order[i]].y);
  return s;
}

function shorten(pts, order) {
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const length = (o) => {
    let s = 0;
    for (let i = 1; i < o.length; i++) s += dist(pts[o[i - 1]], pts[o[i]]);
    return s;
  };
  let best = length(order);
  for (let pass = 0; pass < 6; pass++) {
    let improved = false;
    for (let i = 0; i < order.length - 2; i++) {
      for (let j = i + 2; j < order.length; j++) {
        const cand = [...order.slice(0, i + 1), ...order.slice(i + 1, j + 1).reverse(), ...order.slice(j + 1)];
        const l = length(cand);
        if (l < best - 0.5 && isSimple(cand.map((k) => pts[k]))) {
          order = cand;
          best = l;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return order;
}

/* A pontokon átfutó sima görbe (Catmull-Rom → köbös Bézier), hogy a
   megoldásvonal ívezzen, ne törjön meg minden pontnál. */
function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || points[i + 1];
    const c1x = p1.x + (p2.x - p0.x) / 4;
    const c1y = p1.y + (p2.y - p0.y) / 4;
    const c2x = p2.x - (p3.x - p1.x) / 4;
    const c2y = p2.y - (p3.y - p1.y) / 4;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/* A kirajzolt görbe mintái (pont + érintő), hogy a csapdákat az útvonal
   mellé, a vonal két oldalára lehessen tenni — így a vonalat át kell
   fűzni közöttük. */
function curveSamples(points, perSeg = 24) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || points[i + 1];
    const c1 = { x: p1.x + (p2.x - p0.x) / 4, y: p1.y + (p2.y - p0.y) / 4 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 4, y: p2.y - (p3.y - p1.y) / 4 };
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg, mt = 1 - t;
      const x = mt * mt * mt * p1.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p2.x;
      const y = mt * mt * mt * p1.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p2.y;
      const dx = 3 * mt * mt * (c1.x - p1.x) + 6 * mt * t * (c2.x - c1.x) + 3 * t * t * (p2.x - c2.x);
      const dy = 3 * mt * mt * (c1.y - p1.y) + 6 * mt * t * (c2.y - c1.y) + 3 * t * t * (p2.y - c2.y);
      const l = Math.hypot(dx, dy) || 1;
      out.push({ x, y, tx: dx / l, ty: dy / l });
    }
  }
  return out;
}

function decoysAlong(nodes, m, rng) {
  const samples = curveSamples(nodes);
  if (!samples.length) return [];
  const out = [];
  const step = Math.max(3, Math.floor(samples.length / (m * 2)));
  let side = 1, i = step, guard = 0;
  while (out.length < m && guard++ < samples.length * 2) {
    const s = samples[i % samples.length];
    i += step;
    const off = 36 + rng.float() * 8;
    const p = { x: s.x - s.ty * off * side, y: s.y + s.tx * off * side };
    side = -side;
    if (p.x < 46 || p.y < 46 || p.x > W - 46 || p.y > H - 46) continue;
    if (nodes.some((n) => Math.hypot(n.x - p.x, n.y - p.y) < 58)) continue;
    // a vonal bármely pontjától legalább 30 px — ne érjen hozzá egy visszakanyarodó szakaszhoz
    if (samples.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 30)) continue;
    if (out.some((d) => Math.hypot(d.x - p.x, d.y - p.y) < 44)) continue;
    out.push(p);
  }
  return out;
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
    const decoyCount = [10, 13, 16][level - 1];
    const pad = 70;

    const tag = (i) => {
      const isNum = i % 2 === 0;
      return {
        label: isNum ? String(Math.floor(i / 2) + 1) : LETTERS[Math.floor(i / 2)],
        filled: !isNum,
      };
    };

    // több indulásból a legnagyobb legkisebb szögű láncot tartjuk meg
    let nodes = null, bestApex = -1, bestLen = Infinity;
    for (let attempt = 0; attempt < 12; attempt++) {
      const pts = scatter(rng, total, pad);
      if (!pts) continue;
      for (let k = 0; k < 6; k++) {
        const order = shorten(pts, untangle(pts, rng));
        const cand = order.map((pi, i) => ({ x: pts[pi].x, y: pts[pi].y, ...tag(i) }));
        if (!isSimple(cand)) continue;
        const apex = sharpest(pts, order);
        const len = pathLength(pts, order);
        if (apex > bestApex + 3 || (apex >= bestApex - 3 && len < bestLen - 1)) {
          nodes = cand;
          bestApex = apex;
          bestLen = len;
        }
      }
      if (bestApex >= 32) break;
    }

    // csapdák az útvonal mellé: a vonalat át kell fűzni közöttük
    const decoys = nodes ? decoysAlong(nodes, decoyCount, rng) : [];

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
        s += `<path d="${smoothPath(nodes)}" fill="none" stroke="#c2402a" stroke-width="2.8" stroke-linecap="round" opacity=".85"/>`;
      }
      const r = 30;
      const numCol = opts.color ? '#1f4fbf' : '#14181a';
      const letCol = opts.color ? '#bd3a2b' : '#14181a';
      for (const n of nodes) {
        const ring = n.filled ? letCol : '#14181a';
        const fill = n.filled ? letCol : (opts.color ? '#ffffff' : '#ffffff');
        const textFill = n.filled ? '#ffffff' : (opts.color ? numCol : '#14181a');
        s += `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${ring}" stroke-width="${opts.color ? 2.6 : 2.2}" class="node"/>`;
        s += text(n.x, n.y + 1, n.label, {
          size: r * 0.92,
          cls: n.filled ? 'tsk-letter' : 'tsk-num',
          fill: textFill,
          weight: 600,
        });
      }

      // csapdák: üres, szaggatott körök — nem állomások
      for (const d of decoys) {
        s += `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="21" fill="#ffffff" stroke="#9aa29e" stroke-width="1.7" stroke-dasharray="4 3"/>`;
      }

      return svgWrap(W, H, s);
    };

    return {
      title: 'Szám–betű vonal',
      instruction:
        'Kösd össze a pontokat sorban: 1 → A → 2 → B → 3 → C, egészen a végéig. Az üres, szaggatott körök csapdák: a vonal nem mehet át rajtuk, ki kell kerülni őket. A vonal nem keresztezi önmagát, és nem kell felemelni a ceruzát.',
      weight: 1,
      body,
    };
  },
};
