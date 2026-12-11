/* Metszésmentes útvonal kötött sorrendű pontokon át.
   A megoldásvonal nem kötelezően egyenes: a pontokat adott sorrendben kell
   érinteni, de a vonal kanyaroghat. A* keresés rácsmezőn, rétegezett
   akadályokkal: a körök és a csapdák statikusak, a már megrajzolt szakaszok
   dinamikusak. A kész útvonalat ellenőrizzük, és ha metszést találunk,
   szigorúbb beállításokkal újrapróbáljuk. */

const CELL = 6;

function makeGrid(w, h) {
  const gw = Math.ceil(w / CELL) + 1;
  const gh = Math.ceil(h / CELL) + 1;
  return { gw, gh, stat: new Uint8Array(gw * gh), dyn: new Uint8Array(gw * gh) };
}

function cellIdx(g, x, y) {
  const cx = Math.round(x / CELL), cy = Math.round(y / CELL);
  if (cx < 0 || cy < 0 || cx >= g.gw || cy >= g.gh) return -1;
  return cy * g.gw + cx;
}

function forCircle(g, c, r, fn) {
  const x0 = Math.max(0, Math.floor((c.x - r) / CELL));
  const x1 = Math.min(g.gw - 1, Math.ceil((c.x + r) / CELL));
  const y0 = Math.max(0, Math.floor((c.y - r) / CELL));
  const y1 = Math.min(g.gh - 1, Math.ceil((c.y + r) / CELL));
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x * CELL - c.x, dy = y * CELL - c.y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r * r) fn(y * g.gw + x, Math.sqrt(d2));
    }
  }
}

function freeLine(g, a, b) {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const steps = Math.max(1, Math.ceil(len / (CELL * 0.5)));
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const i = cellIdx(g, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    if (i < 0 || g.stat[i] || g.dyn[i]) return false;
  }
  return true;
}

class Heap {
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(n) {
    const a = this.a;
    a.push(n);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].f <= a[i].f) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop() {
    const a = this.a;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = i * 2 + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l].f < a[m].f) m = l;
        if (r < a.length && a[r].f < a[m].f) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

const DIRS = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

function astar(g, from, to) {
  const start = cellIdx(g, from.x, from.y), goal = cellIdx(g, to.x, to.y);
  if (start < 0 || goal < 0) return null;
  const n = g.gw * g.gh;
  const gs = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const gx = goal % g.gw, gy = (goal / g.gw) | 0;
  const h = (i) => Math.hypot((i % g.gw) - gx, ((i / g.gw) | 0) - gy);
  gs[start] = 0;
  const open = new Heap();
  open.push({ i: start, f: h(start) });
  while (open.size) {
    const { i } = open.pop();
    if (done[i]) continue;
    if (i === goal) break;
    done[i] = 1;
    const x = i % g.gw, y = (i / g.gw) | 0;
    for (const [dx, dy, w] of DIRS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= g.gw || ny >= g.gh) continue;
      const j = ny * g.gw + nx;
      if (done[j] || g.stat[j] || g.dyn[j]) continue;
      if (dx && dy && (g.stat[y * g.gw + nx] || g.dyn[y * g.gw + nx] || g.stat[ny * g.gw + x] || g.dyn[ny * g.gw + x])) continue;
      const ng = gs[i] + w;
      if (ng < gs[j]) {
        gs[j] = ng;
        prev[j] = i;
        open.push({ i: j, f: ng + h(j) });
      }
    }
  }
  if (start !== goal && prev[goal] === -1) return null;
  const path = [];
  let cur = goal;
  while (cur !== -1) {
    path.push({ x: (cur % g.gw) * CELL, y: ((cur / g.gw) | 0) * CELL });
    cur = prev[cur];
    if (path.length > n) return null;
  }
  return path.reverse();
}

function shortcut(g, pts) {
  const out = [pts[0]];
  let i = 0;
  while (i < pts.length - 1) {
    let j = pts.length - 1;
    while (j > i + 1 && !freeLine(g, pts[i], pts[j])) j--;
    out.push(pts[j]);
    i = j;
  }
  return out;
}

/* Douglas–Peucker: a kollineáris pontok kiesnek, így az útvonal rövid lesz */
function simplify(points, eps = 0.7) {
  if (points.length < 3) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let best = -1, bestD = 0;
    const p = points[a], q = points[b];
    const dx = q.x - p.x, dy = q.y - p.y;
    const L2 = dx * dx + dy * dy || 1;
    for (let i = a + 1; i < b; i++) {
      const t = Math.max(0, Math.min(1, ((points[i].x - p.x) * dx + (points[i].y - p.y) * dy) / L2));
      const d = Math.hypot(points[i].x - (p.x + t * dx), points[i].y - (p.y + t * dy));
      if (d > bestD) { bestD = d; best = i; }
    }
    if (bestD > eps && best > 0) {
      keep[best] = 1;
      stack.push([a, best], [best, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

function crosses(a, b, c, d) {
  const cr = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function crossingCount(pts, limit = Infinity) {
  let n = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    for (let j = i + 1; j < pts.length - 1; j++) {
      if (j === i + 1) continue;
      if (crosses(pts[i], pts[i + 1], pts[j], pts[j + 1])) {
        n++;
        if (n >= limit) return n;
      }
    }
  }
  return n;
}

export function isSimplePath(pts) {
  return isSimple(pts);
}

export function pathCrossings(pts) {
  return crossingCount(pts);
}

function isSimple(pts) {
  return crossingCount(pts, 1) === 0;
}

function attempt(order, nodes, decoys, opts) {
  const { nodeR, decoyR, pad, gate, width, height } = opts;
  const g = makeGrid(width, height);
  for (const n of nodes) forCircle(g, n, nodeR, (i) => { g.stat[i] = 1; });
  if (decoyR > 0) for (const d of decoys) forCircle(g, d, decoyR, (i) => { g.stat[i] = 1; });

  const segs = [];
  for (let k = 0; k < order.length - 1; k++) {
    const a = order[k], b = order[k + 1];

    // a két végpont körül kis kaput nyitunk, hogy a keresés ki tud lépni
    const saved = [];
    for (const p of [a, b]) {
      forCircle(g, p, nodeR + 8, (i, dist) => {
        if (!g.stat[i] && !g.dyn[i]) return;
        if (dist > gate && g.dyn[i] && !g.stat[i]) return; // idegen szakaszt nem szabadítunk fel
        saved.push([i, g.stat[i], g.dyn[i]]);
        g.stat[i] = 0;
        g.dyn[i] = 0;
      });
    }
    const path = astar(g, a, b);
    for (const [i, s, d] of saved) { g.stat[i] = s; g.dyn[i] = d; }
    if (!path) return null;

    const line = [{ x: a.x, y: a.y }, ...shortcut(g, path), { x: b.x, y: b.y }];
    segs.push(line);

    // a szakasz dinamikus akadály lesz (a kapu környékét kihagyva)
    for (let i = 0; i < line.length - 1; i++) {
      const p = line[i], q = line[i + 1];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      const steps = Math.max(1, Math.ceil(len / (CELL * 0.5)));
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const pt = { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
        // a végpontok környékét is jelöljük: a kapufeloldás a következő
        // szakasznál úgyis felszabadítja a saját belépőjét
        forCircle(g, pt, pad, (i) => { g.dyn[i] = 1; });
      }
    }
  }

  const flat = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    for (let k = i === 0 ? 0 : 1; k < s.length; k++) flat.push(s[k]);
  }
  // az egyszerűsítés húrjai átvághatnak más szakaszokat: csak akkor
  // használjuk, ha nem hoz be metszést
  for (const eps of [0.7, 0.3, 0]) {
    const pts = eps ? simplify(flat, eps) : flat;
    if (isSimple(pts)) return pts;
  }
  return flat;
}

/* Adott sorrendű pontlánc metszésmentes útvonala.
   nodes: az összes kör (akadály), decoys: csapdák, order: a bejárandó pontok. */
export function routeSequence(order, { nodes = [], decoys = [], width = 1000, height = 640 } = {}) {
  const base = { width, height, nodeR: 34 };
  // fokozatosan engedünk a csapdák méretéből: sűrű lapon így is lesz út
  const tries = [
    { ...base, decoyR: 34, pad: 22, gate: 12 },
    { ...base, decoyR: 34, pad: 28, gate: 9 },
    { ...base, decoyR: 30, pad: 26, gate: 8 },
    { ...base, decoyR: 30, pad: 32, gate: 8 },
    { ...base, decoyR: 26, pad: 26, gate: 8 },
    { ...base, nodeR: 32, decoyR: 22, pad: 24, gate: 8 },
    { ...base, decoyR: 18, pad: 22, gate: 7 },
    { ...base, decoyR: 0, pad: 24, gate: 7 },
  ];
  // a vonal iránya nem számít: a másik végéről indítva más (esetleg
  // metszésmentes) megoldás adódhat
  const reversed = order.slice().reverse();
  let best = null, bestN = Infinity;
  for (const opts of tries) {
    for (const seq of [order, reversed]) {
      const pts = attempt(seq, nodes, decoys, opts);
      if (!pts) continue;
      const out = seq === order ? pts : pts.slice().reverse();
      const n = crossingCount(out, bestN);
      if (n === 0) return out;
      if (n < bestN) { bestN = n; best = out; }
    }
  }
  return best;
}
