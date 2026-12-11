import { svgWrap, text } from '../svg.js';
import { routeSequence, pathCrossings, isSimplePath as isSimple } from '../route.js';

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
/* Centripetális Catmull-Rom (alpha = 0,5): a tangens a pontok távolságával
   skálázódik, ezért a görbe nem lő túl a csomópontokon és nem csinál hurkot
   éles szögeknél — a klasszikus 1/4-es változat igen. */
function crControls(p0, p1, p2, p3, alpha = 0.5) {
  const d = (a, b) => Math.max(1e-3, Math.hypot(b.x - a.x, b.y - a.y)) ** alpha;
  const t0 = 0, t1 = t0 + d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3);
  const m1x = (t2 - t1) * ((p1.x - p0.x) / (t1 - t0) - (p2.x - p0.x) / (t2 - t0) + (p2.x - p1.x) / (t2 - t1));
  const m1y = (t2 - t1) * ((p1.y - p0.y) / (t1 - t0) - (p2.y - p0.y) / (t2 - t0) + (p2.y - p1.y) / (t2 - t1));
  const m2x = (t2 - t1) * ((p2.x - p1.x) / (t2 - t1) - (p3.x - p1.x) / (t3 - t1) + (p3.x - p2.x) / (t3 - t2));
  const m2y = (t2 - t1) * ((p2.y - p1.y) / (t2 - t1) - (p3.y - p1.y) / (t3 - t1) + (p3.y - p2.y) / (t3 - t2));
  return {
    c1: { x: p1.x + m1x / 3, y: p1.y + m1y / 3 },
    c2: { x: p2.x - m2x / 3, y: p2.y - m2y / 3 },
  };
}

/* Enyhe sarokkerekítés a bejárt útvonalra (Chaikin), hogy ne legyen
   szögletes — az útvonaltervezés adta pontláncot nem szabad Catmull-Rommal
   simítani, mert az átlóghatna a kikerült akadályokon. */
function chaikin(points, iterations = 1) {
  let pts = points;
  for (let it = 0; it < iterations; it++) {
    if (pts.length < 3) return pts;
    const out = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      out.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      out.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    out.push(pts[pts.length - 1]);
    pts = out;
  }
  return pts;
}

/* a szomszédos, gyakorlatilag egybeeső pontok kiszűrése (a Chaikin és a
   kerekítés miatt 0 px-es szakaszok keletkezhetnek) */
function dedupe(points, min = 0.6) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= min) out.push(p);
  }
  return out.length >= 2 ? out : points;
}

function polyPath(points) {
  if (!points.length) return '';
  return points.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
}

function smoothPath(points) {
  if (points.length < 2) return '';
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || points[i + 1];
    const { c1, c2 } = crControls(p0, p1, p2, p3);
    d += ` C ${c1.x.toFixed(1)} ${c1.y.toFixed(1)}, ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/* A csapdák a szakaszokra esnek, a vonal pedig félkörös kitérővel kerüli
   ki őket: a szakaszt felbontjuk (előtte / mellette / utána), és a görbe
   ezeken a kerülő pontokon megy át. Ha a kitérő metszést okozna, a csapda
   kimarad — a vonal egyszerűsége fontosabb. */
/* A kirajzolt görbe mintái (ugyanaz a Catmull-Rom, mint a smoothPath),
   hogy a kitérő tényleg elkerülje a csapdát — a pontok távolsága nem elég,
   a görbe belóghat a csapda fölé. */
function curveSamples(points, perSeg = 20) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || points[i + 1];
    const { c1, c2 } = crControls(p0, p1, p2, p3);
    for (let k = 0; k < perSeg; k++) {
      const t = k / perSeg, mt = 1 - t;
      out.push({
        x: mt * mt * mt * p1.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * p2.x,
        y: mt * mt * mt * p1.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * p2.y,
      });
    }
  }
  return out;
}

/* A megoldás vonala A* poligon: a metszésmentességet a TÖRÉSPONTOKON kell
   mérni (a router azt garantálja). Catmull-Rom a sűrű A* pontokra nem való —
   szinte mindig belóg és önmetszést csinál —, ezért csak sarokkerekítés
   (Chaikin) jöhet szóba, és az is csak akkor, ha metszésmentes marad. */
/* Az A* néha hajtűt hagy (oda-vissza 1–2 px-en belül); ez a metszés-
   vizsgálatot hamisan elbuktatja, ezért kisimítjuk. */
function despike(points) {
  const out = [];
  for (const p of points) {
    out.push(p);
    while (out.length >= 3) {
      const c = out[out.length - 3], b = out[out.length - 2], a = out[out.length - 1];
      const ab = Math.hypot(b.x - c.x, b.y - c.y);
      const bc = Math.hypot(a.x - b.x, a.y - b.y);
      const ac = Math.hypot(a.x - c.x, a.y - c.y);
      if (ac < Math.max(ab, bc) * 0.75) out.splice(out.length - 2, 1);
      else break;
    }
  }
  return out;
}

function cleanPath(points) {
  return dedupe(despike(dedupe(points)));
}

/* A kirajzolható jelölt-vonalak, a legszebből a legegyszerűbb felé. Minden
   jelöltet megmérünk: a legkevesebb metszésű nyer (és ha van 0 metszésű,
   az). Így a hajtű-eltávolítás vagy a kerekítés sem hozhat be metszést. */
function pathCandidates(points) {
  const raw = dedupe(points);
  const out = [raw];
  if (raw.length >= 3) {
    out.push(cleanPath(raw)); // hajtű nélkül
    for (const it of [2, 1]) out.push(dedupe(chaikin(cleanPath(raw), it)));
  }
  return out;
}

function bestPath(points) {
  let best = null, bestCross = Infinity;
  for (const cand of pathCandidates(points)) {
    if (cand.length < 2) continue;
    const cr = pathCrossings(cand);
    if (cr < bestCross) { best = cand; bestCross = cr; }
    if (cr === 0) break;
  }
  return { pts: best || [], cross: bestCross };
}

function simplePathD(points) {
  const best = bestPath(points);
  return best.pts.length >= 2 ? polyPath(best.pts) : '';
}

function buildPts(nodes, placed) {
  const out = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    out.push(nodes[i]);
    const c = placed.find((p) => p.seg === i);
    if (c) out.push(c.before, c.apex, c.after);
  }
  out.push(nodes[nodes.length - 1]);
  return out;
}

function routeWithDecoys(nodes, rng, want) {
  const R = 40;
  let placed = [];

  for (let i = 0; i < nodes.length - 1 && placed.length < want; i++) {
    if (rng.float() >= 0.8) continue;
    const a = nodes[i], b = nodes[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    if (len < 116) continue; // rövid szakaszon a kitérő nem fér el a csomópontok között
    const ux = dx / len, uy = dy / len;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const off = Math.min(R * 1.05, len * 0.28, len / 2 - 34);

    // mindkét oldalt megpróbáljuk: a rövidebb kitérő lóg be kevésbé a szomszédok közé
    let best = null, bestLen = Infinity;
    for (const side of [1, -1]) {
      const before = { x: mid.x - ux * off, y: mid.y - uy * off };
      const apex = { x: mid.x - uy * R * side, y: mid.y + ux * R * side };
      const after = { x: mid.x + ux * off, y: mid.y + uy * off };
      const cand = { seg: i, mid, before, apex, after };

      const trial = buildPts(nodes, [...placed, cand]);
      if (!isSimple(trial)) continue;
      const samples = curveSamples(trial);
      if (samples.some((q) => Math.hypot(q.x - mid.x, q.y - mid.y) < 28)) continue;
      let plen = 0;
      for (let k = 1; k < samples.length; k++) {
        plen += Math.hypot(samples[k].x - samples[k - 1].x, samples[k].y - samples[k - 1].y);
      }
      if (plen < bestLen) { best = cand; bestLen = plen; }
    }
    if (best) placed.push(best);
  }

  // a végleges görbe a későbbi pontoktól eltérhet: ami mégis közel kerül, kiesik
  for (let pass = 0; pass < 8; pass++) {
    const samples = curveSamples(buildPts(nodes, placed));
    const bad = placed.find((c) => samples.some((q) => Math.hypot(q.x - c.mid.x, q.y - c.mid.y) < 28));
    if (!bad) break;
    placed = placed.filter((c) => c !== bad);
  }

  return { pts: buildPts(nodes, placed), decoys: placed.map((c) => c.mid) };
}

function cross(o, a, b) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function cuts(a, b, c, d) {
  const d1 = cross(c, d, a), d2 = cross(c, d, b);
  const d3 = cross(a, b, c), d4 = cross(a, b, d);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

export default {
  id: 'trail',
  name: 'Szám–betű vonal',
  hint: '1 → A → 2 → B …',
  build(rng, level, opts = {}) {
    const total = [12, 16, 20][level - 1];
    const decoyCount = [8, 10, 12][level - 1];
    const pad = 70;

    // A körök címkéje a helyükhöz kötött (1, A, 2, B, …) — a sorrendváltás
    // nem rendezi át a lapot, csak a megoldásvonal járja be más sorrendben.
    const letterFirst = opts.order === 'letter';
    const tag = (i) => {
      const isNum = i % 2 === 0;
      const k = Math.floor(i / 2);
      return {
        label: isNum ? String(k + 1) : LETTERS[k],
        filled: !isNum,
      };
    };

    // több indulásból a legnagyobb legkisebb szögű láncot tartjuk meg
    const makeLayout = () => {
      let cand = null, bestApex = -1, bestLen = Infinity;
      for (let attempt = 0; attempt < 12; attempt++) {
        const pts = scatter(rng, total, pad);
        if (!pts) continue;
        for (let k = 0; k < 6; k++) {
          const order = shorten(pts, untangle(pts, rng));
          const c = order.map((pi, i) => ({ x: pts[pi].x, y: pts[pi].y, ...tag(i) }));
          if (!isSimple(c)) continue;
          const apex = sharpest(pts, order);
          const len = pathLength(pts, order);
          if (apex > bestApex + 3 || (apex >= bestApex - 3 && len < bestLen - 1)) {
            cand = c;
            bestApex = apex;
            bestLen = len;
          }
        }
        if (bestApex >= 32) break;
      }
      // csapdák az útvonalra: a vonal félkörös kitérővel kerüli ki őket
      const r = cand ? routeWithDecoys(cand, rng, decoyCount) : { pts: [], decoys: [] };
      return { nodes: cand, route: r };
    };

    const letterSeqOf = (list) =>
      list.map((n, i) => ({ n, rank: i % 2 === 0 ? i + 1 : i - 1 }))
        .sort((a, b) => a.rank - b.rank)
        .map((x) => x.n);

    // A lap csak akkor jó, ha az A1B2 sorrendhez is van metszésmentes
    // megoldás — különben új elrendezést sorsolunk. Mindkét sorrend
    // ugyanazt a lapot kapja, ezért a váltás nem rendezi át a köröket.
    let layout = null;
    for (let attempt = 0; attempt < 10; attempt++) {
      const cand = makeLayout();
      if (!cand.nodes) continue; // a szórást nem sikerült kirakni: újra
      // mindkét sorrend ugyanazt a lapot kapja, ezért mindkettőnek
      // metszésmentesnek kell lennie. Előbb az olcsóbb ellenőrzés: a szám-
      // sorrend görbéje; csak ha az rendben van, tervezzük meg a betűutat
      // (az A* a drága művelet).
      const crossNum = bestPath(cand.route.pts.length ? cand.route.pts : cand.nodes).cross;
      let routed = null;
      let cross = crossNum;
      if (crossNum === 0) {
        routed = routeSequence(letterSeqOf(cand.nodes), {
          nodes: cand.nodes, decoys: cand.route.decoys, width: W, height: H,
        });
        cross = routed ? bestPath(routed).cross : Infinity;
      }
      // csak a metszésmentes elrendezést fogadjuk el; ha nincs ilyen, a
      // kör menti biztonsági háló jön (az mindig metszésmentes)
      if (cross === 0) { layout = { ...cand, routed }; break; }
    }
    let nodes = layout ? layout.nodes : null;
    const route = layout ? layout.route : { pts: [], decoys: [] };
    let decoys = route.decoys;

    // biztonsági háló: kör mentén, szög szerint — garantáltan metszésmentes
    if (!nodes) {
      const cx = W / 2, cy = H / 2, R = Math.min(W - 2 * pad, H - 2 * pad) / 2;
      nodes = Array.from({ length: total }, (_, i) => {
        const a = (i / total) * Math.PI * 2 - Math.PI / 2;
        return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, ...tag(i) };
      });
    }

    // A1B2: a körök sorrendje más, ezért a vonalat útvonaltervezéssel
    // vezetjük végig (metszésmentesen) — a lap ugyanaz marad.
    let routedPts = (layout && layout.routed) || null;

    const segDist = (p, a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y;
      const len2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2));
      return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
    };
    const nearPath = (d, pts) => pts.some((p, i) => i > 0 && segDist(d, pts[i - 1], p) < 44);

    /* Ha a csapdák miatt nincs metszésmentes betűút (vagy a kapott út mégis
       metszi magát), csapdák nélkül tervezünk, és a vonalhoz túl közeli
       csapdákat levesszük a rajzról — így nem marad metsző megoldás. */
    const planLetter = () => {
      const seq = letterSeqOf(nodes);
      const crossWith = routedPts ? bestPath(routedPts).cross : Infinity;
      if (crossWith === 0) return;
      const free = routeSequence(seq, { nodes, decoys: [], width: W, height: H });
      if (!free) return;
      if (bestPath(free).cross < crossWith) {
        routedPts = free;
        decoys = decoys.filter((d) => !nearPath(d, free));
      }
    };
    planLetter();

    // a szám-sorrend vonala is legyen metszésmentes; ha nem, csapdák nélkül
    // újratervezzük (a csapdák a rajzon maradhatnak, csak nem zavarják az utat)
    let numPts = route.pts.length ? route.pts : null;
    const planNum = () => {
      if (!numPts) return;
      const cross = bestPath(numPts).cross;
      if (cross === 0) return;
      // a routeSequence csomópont-objektumokat vár, nem indexeket
      const free = routeSequence(nodes, { nodes, decoys: [], width: W, height: H });
      if (free && bestPath(free).cross < cross) numPts = free;
    };
    planNum();

    const body = (answers) => {
      let s = '';
      if (answers) {
        let pts;
        if (letterFirst) {
          if (!routedPts) {
            const seq = letterSeqOf(nodes);
            routedPts = routeSequence(seq, { nodes, decoys, width: W, height: H }) || seq;
          }
          pts = routedPts;
        } else {
          pts = numPts || nodes;
        }
        const d = simplePathD(pts);
        s += `<path d="${d}" fill="none" stroke="${opts.color ? '#c2402a' : '#8a9290'}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`;
      }
      const r = 30;
      const numCol = opts.color ? '#1f4fbf' : '#14181a';
      const letCol = opts.color ? '#bd3a2b' : '#14181a';
      for (const n of nodes) {
        const ring = n.filled ? letCol : '#14181a';
        const fill = n.filled ? letCol : '#ffffff';
        const textFill = n.filled ? '#ffffff' : (opts.color ? numCol : '#14181a');
        s += `<circle cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" r="${r}" fill="${fill}" stroke="${ring}" stroke-width="${opts.color ? 2.6 : 2.2}" class="node"/>`;
        s += text(n.x, n.y + 1, n.label, {
          size: r * 0.92,
          cls: n.filled ? 'tsk-letter' : 'tsk-num',
          fill: textFill,
          weight: 600,
        });
      }

      // csapdák: üres, szaggatott körök az útvonalon — a vonal kikerüli őket
      for (const d of decoys) {
        s += `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="20" fill="#ffffff" stroke="#9aa29e" stroke-width="1.7" stroke-dasharray="4 3"/>`;
      }

      return svgWrap(W, H, s);
    };

    return {
      title: 'Szám–betű vonal',
      instruction: letterFirst
        ? 'Kösd össze a pontokat sorban: A → 1 → B → 2 → C → 3, egészen a végéig. Az üres, szaggatott körök csapdák: a vonal nem mehet át rajtuk, ki kell kerülni őket. A vonal kanyaroghat, de nem keresztezi önmagát, és nem kell felemelni a ceruzát.'
        : 'Kösd össze a pontokat sorban: 1 → A → 2 → B → 3 → C, egészen a végéig. Az üres, szaggatott körök csapdák: a vonal nem mehet át rajtuk, ki kell kerülni őket. A vonal nem keresztezi önmagát, és nem kell felemelni a ceruzát.',
      weight: 1,
      body,
    };
  },
};
