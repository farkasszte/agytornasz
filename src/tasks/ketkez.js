/* Kétkezes vonal: a lap két oldalán két vonal, amit egyszerre kell
   végighúzni (bal és jobb kéz). A jobb oldal vagy a bal tükörképe, vagy egy
   másik alakzat (ez a két külön feladattípus).

   30 különböző parametrikus görbecsalád (spirálok, rozetták, Lissajous-görbék,
   hurkok, görög minta, villám, kanyargó folyó, összetett ritmus stb.),
   szinttől függő sűrűséggel és egy lapon ismétlésmentes sorrenddel. */

import { svgWrap } from '../svg.js';
import { Rng } from '../rng.js';

const W = 1000, H = 640;
const BOX_W = 340, BOX_H = 470;
const MARGIN = 12;
const LEFT_X = 70;
const RIGHT_X = W - LEFT_X - BOX_W; // a jobb oldali doboz bal éle
const TOP_Y = 85;

/* ── görbe-családok ───────────────────────────────────────────── */

function norm(points) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) {
    minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
    minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
  }
  const w = Math.max(1e-6, maxX - minX), h = Math.max(1e-6, maxY - minY);
  const s = Math.min((BOX_W - 2 * MARGIN) / w, (BOX_H - 2 * MARGIN) / h);
  const ox = MARGIN + ((BOX_W - 2 * MARGIN) - w * s) / 2;
  const oy = MARGIN + ((BOX_H - 2 * MARGIN) - h * s) / 2;
  return points.map((p) => ({ x: ox + (p.x - minX) * s, y: oy + (p.y - minY) * s }));
}

function pathLen(points) {
  let d = 0;
  for (let i = 1; i < points.length; i++) d += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return d;
}

/* szögletes spirál befelé */
function spiralSquare(turns, gap) {
  const S = 100;
  const g = S * (gap / 100);
  const pts = [{ x: 0, y: 0 }];
  let l = 0, t = 0, r = S, b = S;
  for (let i = 0; i < turns; i++) {
    pts.push({ x: r, y: t });
    pts.push({ x: r, y: b });
    l += g;
    if (r - l < g) break;
    pts.push({ x: l, y: b });
    b -= g;
    if (b - t < g) break;
    pts.push({ x: l, y: t });
    r -= g;
    if (r - l < g) break;
    pts.push({ x: r, y: t });
    t += g;
    if (b - t < g) break;
  }
  return pts;
}

/* körspirál befelé */
function spiralRound(turns, steps = 220) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * turns * Math.PI * 2;
    const r = 100 * (1 - 0.86 * (i / steps));
    pts.push({ x: r * Math.cos(a), y: r * Math.sin(a) });
  }
  return pts;
}

/* háromszög-spirál befelé */
function spiralTri(turns) {
  const pts = [];
  const segs = turns * 3;
  let x = 0, y = 0;
  pts.push({ x, y });
  for (let i = 0; i < segs; i++) {
    const len = 100 * (1 - (i / (segs + 2)) * 0.82);
    const a = (i * 2 * Math.PI) / 3;
    x += len * Math.cos(a);
    y += len * Math.sin(a);
    pts.push({ x, y });
  }
  return pts;
}

/* S-alakú kettős spirál: az egyik csigavonal kifelé tekeredik, a másik befelé */
function spiralDouble(turns, half = 150) {
  const R = 50;
  const pts = [];
  for (let i = 0; i <= half; i++) {
    const u = i / half;
    const r = R * u;
    const a = Math.PI / 2 - (1 - u) * turns * Math.PI * 2;
    pts.push({ x: r * Math.cos(a), y: -R + r * Math.sin(a) });
  }
  for (let i = 1; i <= half; i++) {
    const u = i / half;
    const r = R * (1 - u);
    const b = -Math.PI / 2 - u * turns * Math.PI * 2;
    pts.push({ x: r * Math.cos(b), y: R + r * Math.sin(b) });
  }
  return pts;
}

/* virág-rozetta (k szirom) */
function rose(k, steps = 240) {
  const pts = [];
  const maxT = (k % 2 === 1 ? 1 : 2) * Math.PI;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * maxT;
    const r = 50 * Math.cos(k * t);
    pts.push({ x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) });
  }
  return pts;
}

/* Lissajous-hurok */
function lissajous(a, b, phase, steps = 280) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    pts.push({ x: 50 + 48 * Math.sin(a * t + phase), y: 50 + 48 * Math.sin(b * t) });
  }
  return pts;
}

/* lóhere / hullámos zárt pálya */
function trefoil(lobes, amp, steps = 220) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 34 + amp * Math.cos(lobes * t);
    pts.push({ x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) });
  }
  return pts;
}

/* nyolcas (lemniszkáta): szinttől függően 1, 2 vagy 3 füzéres nyolcas */
function eight(count = 1, stepsPer = 100) {
  const pts = [];
  const R = 48;
  for (let k = 0; k < count; k++) {
    const cy = R + k * 2 * R;
    for (let i = k === 0 ? 0 : 1; i <= stepsPer; i++) {
      const t = (i / stepsPer) * Math.PI;
      pts.push({ x: 50 + R * Math.sin(2 * t), y: cy - R * Math.cos(t) });
    }
  }
  for (let k = count - 1; k >= 0; k--) {
    const cy = R + k * 2 * R;
    for (let i = 1; i <= stepsPer; i++) {
      const t = Math.PI + (i / stepsPer) * Math.PI;
      pts.push({ x: 50 + R * Math.sin(2 * t), y: cy - R * Math.cos(t) });
    }
  }
  return pts;
}

/* befelé csavarodó szív-spirál */
function heartLoop(turns, stepsPer = 110) {
  const pts = [];
  const total = turns * stepsPer;
  for (let i = 0; i <= total; i++) {
    const u = i / total;
    const t = u * turns * Math.PI * 2;
    const s = 1 - 0.56 * u;
    const hx = 16 * Math.sin(t) ** 3;
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push({ x: 50 + hx * 2.8 * s, y: 50 + hy * 2.8 * s });
  }
  return pts;
}

/* bástya / négyszöghullám */
function meander(cycles) {
  const pts = [];
  const stepY = 100 / (cycles * 2);
  let y = 0;
  pts.push({ x: 0, y: 0 });
  for (let i = 0; i < cycles; i++) {
    pts.push({ x: 100, y });
    y += stepY;
    pts.push({ x: 100, y });
    pts.push({ x: 0, y });
    y += stepY;
    pts.push({ x: 0, y });
  }
  return pts;
}

/* görög minta (folyamatos, metszésmentes meander-egységek) */
function greekKey(units) {
  const pts = [];
  for (let k = 0; k < units; k++) {
    const y = k * 100;
    if (k === 0) pts.push({ x: 0, y });
    pts.push(
      { x: 86, y },
      { x: 86, y: y + 36 },
      { x: 54, y: y + 36 },
      { x: 54, y: y + 18 },
      { x: 24, y: y + 18 },
      { x: 24, y: y + 52 },
      { x: 86, y: y + 52 },
      { x: 86, y: y + 84 },
      { x: 54, y: y + 84 },
      { x: 54, y: y + 66 },
      { x: 0, y: y + 66 },
      { x: 0, y: y + 100 }
    );
  }
  return pts;
}

/* cikk-cakk */
function zigzag(n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push({ x: (i % 2) * 100, y: (100 * i) / n });
  return pts;
}

/* táguló cikk-cakk */
function zigzagVar(n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const amp = 14 + 36 * t;
    pts.push({ x: 50 + (i % 2 ? amp : -amp), y: 100 * t });
  }
  return pts;
}

/* lépcsők */
function staircase(n, run) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    pts.push({ x: (run * i) / n, y: (100 * i) / n });
    if (i < n) pts.push({ x: (run * i) / n, y: (100 * (i + 1)) / n });
  }
  return pts;
}

/* lépcsős piramis (fel, majd le) */
function pyramid(steps) {
  const pts = [{ x: 0, y: 100 }];
  const dx = 100 / (steps * 2);
  const dy = 100 / steps;
  for (let i = 0; i < steps; i++) {
    pts.push({ x: i * dx, y: 100 - (i + 1) * dy });
    pts.push({ x: (i + 1) * dx, y: 100 - (i + 1) * dy });
  }
  for (let i = 0; i < steps; i++) {
    pts.push({ x: (steps + i) * dx, y: (i + 1) * dy });
    pts.push({ x: (steps + i + 1) * dx, y: (i + 1) * dy });
  }
  return pts;
}

/* tüskék (hegyes háromszögek sora) */
function spikes(n, amp) {
  const pts = [];
  for (let i = 0; i <= n * 2; i++) pts.push({ x: (100 * i) / (n * 2), y: i % 2 ? 100 - amp : 100 });
  return pts;
}

/* fűrészfog (aszimmetrikus emelkedés + függőleges esés) */
function sawtooth(n, amp) {
  const pts = [{ x: 0, y: 100 }];
  for (let i = 0; i < n; i++) {
    const x1 = ((i + 0.85) / n) * 100;
    const x2 = ((i + 1) / n) * 100;
    pts.push({ x: x1, y: 100 - amp });
    pts.push({ x: x2, y: 100 });
  }
  return pts;
}

/* cikázó villám (minden seednél más törtvonal) */
function lightning(rng, segs) {
  const pts = [{ x: 50, y: 0 }];
  for (let i = 1; i < segs; i++) {
    const dir = i % 2 ? 1 : -1;
    const x = 50 + dir * (22 + rng.float() * 28);
    const y = (100 * i) / segs + (rng.float() - 0.5) * (40 / segs);
    pts.push({ x, y });
  }
  pts.push({ x: 50, y: 100 });
  return pts;
}

/* hullám */
function wave(n, amp) {
  const pts = [];
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: 50 + amp * Math.sin(t * n * Math.PI * 2), y: 100 * t });
  }
  return pts;
}

/* hullám növekvő amplitúdóval */
function waveGrow(n, amp) {
  const pts = [];
  const steps = 180;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push({ x: 50 + amp * (0.3 + 0.7 * t) * Math.sin(t * n * Math.PI * 2), y: 100 * t });
  }
  return pts;
}

/* kettős frekvenciájú hullám */
function waveBeat(n, amp) {
  const pts = [];
  const steps = 240;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    pts.push({ x: 50 + amp * (0.64 * Math.sin(a) + 0.36 * Math.sin(2.5 * a)), y: 100 * t });
  }
  return pts;
}

/* hurkok (rugó): a haladási tengelyen is van visszakanyarodó tag, ezért a
   vonal tényleg hurkot vet — a puszta koszinusz csak hullám lenne */
function loops(n, amp) {
  const pts = [];
  const steps = 320;
  const pitch = 100 / n;
  const ax = Math.min(30, Math.max(12, amp));
  const ay = pitch * 0.62;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    pts.push({ x: 50 + ax * Math.cos(a), y: 100 * t + ay * Math.sin(a) });
  }
  return pts;
}

/* növekvő hurkok */
function loopsGrow(n) {
  const pts = [];
  const steps = 340;
  const pitch = 100 / n;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = t * n * Math.PI * 2;
    const scale = 0.45 + 0.7 * t;
    pts.push({ x: 50 + 26 * scale * Math.cos(a), y: 100 * t + pitch * 0.62 * scale * Math.sin(a) });
  }
  return pts;
}

/* ívek (egymásba forduló félkörök) */
function arcs(n, r = 50) {
  const pts = [];
  const seg = 26;
  for (let k = 0; k < n; k++) {
    const cy = r + k * 2 * r;
    const dir = k % 2 === 0 ? 1 : -1;
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI * (i / seg);
      pts.push({ x: 50 + dir * r * Math.cos(a), y: cy + r * Math.sin(a) });
    }
  }
  return pts;
}

/* púpok (sorozatos félkörök egy vonalon) */
function humps(n) {
  const pts = [];
  const seg = 18;
  for (let k = 0; k < n; k++) {
    for (let i = 0; i <= seg; i++) {
      const a = Math.PI * (i / seg);
      pts.push({ x: (100 * (k + i / seg)) / n, y: 100 - 60 * Math.sin(a) });
    }
  }
  return pts;
}

/* hullámzó karéjok zárt pályán */
function cloudLoop(m, steps = 260) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * Math.PI * 2;
    const r = 34 + 12 * Math.cos(m * t);
    pts.push({ x: 50 + r * Math.cos(t), y: 50 + r * Math.sin(t) });
  }
  return pts;
}

/* egymásba zárt sokszögek, egy vonallal összekötve */
function nested(sides, count) {
  const pts = [];
  const R0 = 48;
  for (let k = 0; k < count; k++) {
    const R = R0 - k * (R0 / (count + 0.4));
    const phase = -Math.PI / 2;
    for (let i = 0; i <= sides; i++) {
      const a = phase + (i / sides) * Math.PI * 2;
      pts.push({ x: 50 + R * Math.cos(a), y: 50 + R * Math.sin(a) });
    }
  }
  return pts;
}

/* csillagsokszög spirál (5–8 ágú) */
function starPoly(points, count) {
  const pts = [];
  const R0 = 50;
  for (let k = 0; k < count; k++) {
    const R = R0 - k * (R0 / (count + 0.5));
    for (let i = 0; i <= points * 2; i++) {
      const a = -Math.PI / 2 + (i / (points * 2)) * Math.PI * 2;
      const r = i % 2 ? R * 0.45 : R;
      pts.push({ x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a) });
    }
  }
  return pts;
}

/* kanyargó folyó: Chaikin-simított véletlen kanyarok */
function river(rng, bends) {
  let pts = [{ x: 50, y: 0 }];
  for (let i = 1; i < bends; i++) {
    const dir = i % 2 ? 1 : -1;
    pts.push({ x: 50 + dir * (22 + rng.float() * 26), y: (100 * i) / bends });
  }
  pts.push({ x: 50, y: 100 });
  for (let it = 0; it < 3; it++) {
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

/* összetett ritmus: 2–3 különböző motívum egymás után fűzve a középvonal mentén */
function combo(rng, level) {
  const parts = level === 1 ? 2 : 3;
  const motifs = rng.shuffle(['zigzag', 'wave', 'meander', 'loops', 'humps']).slice(0, parts);
  const segH = 100 / parts;
  const pts = [{ x: 50, y: 0 }];
  motifs.forEach((m, k) => {
    const y0 = k * segH;
    const y1 = (k + 1) * segH;
    if (m === 'zigzag') {
      const n = 4;
      for (let i = 1; i <= n; i++) {
        const x = i === n ? 50 : 50 + (i % 2 ? 38 : -38);
        pts.push({ x, y: y0 + (segH * i) / n });
      }
    } else if (m === 'wave') {
      const steps = 44;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        pts.push({ x: 50 + 40 * Math.sin(u * Math.PI * 4), y: y0 + segH * u });
      }
    } else if (m === 'meander') {
      const mid = (y0 + y1) / 2;
      pts.push({ x: 88, y: y0 }, { x: 88, y: mid }, { x: 12, y: mid }, { x: 12, y: y1 }, { x: 50, y: y1 });
    } else if (m === 'loops') {
      const steps = 64;
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const a = u * Math.PI * 4;
        pts.push({ x: 50 + 28 * Math.sin(a), y: y0 + segH * u - segH * 0.22 * Math.sin(a) });
      }
    } else {
      const seg = 18;
      for (let c = 0; c < 2; c++) {
        const dir = c % 2 === 0 ? 1 : -1;
        const cy0 = y0 + (c * segH) / 2;
        for (let i = 1; i <= seg; i++) {
          const a = Math.PI * (i / seg);
          pts.push({ x: 50 + dir * 36 * Math.sin(a), y: cy0 + ((segH / 2) * i) / seg });
        }
      }
    }
  });
  return pts;
}

/* A szint a kanyarok/sűrűség számát állítja: könnyű (1) lazább, nehéz (3)
   sűrűbb görbét ad — a rács és a vonalvastagság marad. */
const FAMILIES = {
  spiralSquare: (rng, level) => spiralSquare(level + 1 + rng.int(2), [16, 13, 11, 9][rng.int(4)]),
  spiralRound: (rng, level) => spiralRound(1.5 + level * 0.9 + rng.int(3) * 0.25),
  spiralTri: (rng, level) => spiralTri(level + 2),
  spiralDouble: (rng, level) => spiralDouble(1.2 + level * 0.7),
  rose: (rng, level) => rose([3, 2, 5][level - 1]),
  lissajous: (rng, level) => {
    const pairs = [[[1, 2], [2, 3]], [[2, 3], [3, 4]], [[3, 4], [3, 5]]][level - 1];
    const [a, b] = rng.pick(pairs);
    return lissajous(a, b, rng.chance(0.5) ? Math.PI / 4 : Math.PI / 2);
  },
  trefoil: (rng, level) => trefoil(level + 2, 13 + rng.int(6)),
  eight: (rng, level) => eight(level),
  heartLoop: (rng, level) => heartLoop(level),
  meander: (rng, level) => meander(level + 1 + rng.int(2)),
  greekKey: (rng, level) => greekKey(level + 1),
  zigzag: (rng, level) => zigzag(3 + level * 2 + rng.int(3)),
  zigzagVar: (rng, level) => zigzagVar(4 + level * 2 + rng.int(2)),
  staircase: (rng, level) => staircase(2 + level * 2 + rng.int(3), 60 + rng.int(35)),
  pyramid: (rng, level) => pyramid(level + 2),
  spikes: (rng, level) => spikes(2 + level * 2 + rng.int(3), 40 + rng.int(40)),
  sawtooth: (rng, level) => sawtooth(2 + level * 2 + rng.int(2), 55 + rng.int(35)),
  lightning: (rng, level) => lightning(rng, 4 + level * 2),
  wave: (rng, level) => wave(1.5 + level * 0.7 + rng.int(3) * 0.25, 26 + rng.int(18)),
  waveGrow: (rng, level) => waveGrow(2 + level * 0.7 + rng.int(2) * 0.4, 20 + rng.int(16)),
  waveBeat: (rng, level) => waveBeat(1.5 + level * 0.6, 28 + rng.int(16)),
  loops: (rng, level) => loops(2 + level + rng.int(3), 18 + rng.int(14)),
  loopsGrow: (rng, level) => loopsGrow(2 + level + rng.int(2)),
  arcs: (rng, level) => arcs(1 + level + rng.int(2)),
  humps: (rng, level) => humps(2 + level + rng.int(2)),
  cloudLoop: (rng, level) => cloudLoop(4 + level * 2),
  nestedPoly: (rng, level) => nested(rng.pick([3, 4, 5, 6]), 1 + level),
  star: (rng, level) => starPoly(4 + level + rng.int(2), 1 + level),
  river: (rng, level) => river(rng, 4 + level * 2),
  combo: (rng, level) => combo(rng, level),
};

export const FAMILY_KEYS = Object.keys(FAMILIES);

/* Tükrözés X/Y irányban, forgatás és az irány megfordítása (pl. kifelé
   tekeredő spirál vagy zsugorodó cikk-cakk) — így ugyanaz a család is
   sokféle módon jelenik meg. */
function transform(pts, rng) {
  let out = pts;
  if (rng.chance(0.45)) out = out.map((p) => ({ x: -p.x, y: p.y }));
  if (rng.chance(0.45)) out = out.map((p) => ({ x: p.x, y: -p.y }));
  if (rng.chance(0.3)) out = out.map((p) => ({ x: p.y, y: p.x }));
  if (rng.chance(0.45)) out = out.slice().reverse();
  return out;
}

function makeShape(rng, level, key) {
  const pts = transform(FAMILIES[key](rng, level), rng);
  return { key, pts: norm(pts) };
}

/* ── rajzolás ─────────────────────────────────────────────────── */

/* bal doboz: LEFT_X + x; jobb doboz: tükrözve vagy ugyanúgy eltolva */
function sx(x, mode) {
  if (mode === 'left') return LEFT_X + x;
  if (mode === 'mirror') return W - (LEFT_X + x);
  return RIGHT_X + x;
}

const svgPath = (pts, mode) =>
  'M ' + pts.map((p) => `${sx(p.x, mode).toFixed(1)} ${(TOP_Y + p.y).toFixed(1)}`).join(' L ');

const dot = (x, y, r, fill) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`;

/* Irányjelző nyilak a megoldókulcson: a vonal mentén haladva mutatják,
   merre kell a kéznek mennie (a tükörképnél ez a lényeg). */
function arrows(pts, mode, color) {
  let s = '';
  if (pts.length < 2) return s;
  for (const t of [0.2, 0.5, 0.8]) {
    // a nyíl egy KONKRÉT szakaszon ül (a rá következő pont irányába), nem
    // a szomszédos pontokon átvágva — így töröttvonalon is jó az irány
    const i = Math.min(pts.length - 2, Math.max(0, Math.round(t * (pts.length - 2))));
    const a = { x: sx(pts[i].x, mode), y: TOP_Y + pts[i].y };
    const b = { x: sx(pts[i + 1].x, mode), y: TOP_Y + pts[i + 1].y };
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1.5) continue;
    const ux = dx / len, uy = dy / len;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    const L = 10, Wd = 5.2;
    const tip = { x: mx + (ux * L) / 2, y: my + (uy * L) / 2 };
    const base = { x: mx - (ux * L) / 2, y: my - (uy * L) / 2 };
    s += `<path d="M${tip.x.toFixed(1)} ${tip.y.toFixed(1)} L${(base.x - uy * Wd).toFixed(1)} ${(base.y + ux * Wd).toFixed(1)} L${(base.x + uy * Wd).toFixed(1)} ${(base.y - ux * Wd).toFixed(1)} Z" fill="${color}"/>`;
  }
  return s;
}

function makeKetkez({ id, name, hint, pair }) {
  return {
    id,
    name,
    hint,
    build(rng, level, opts = {}) {
      let leftKey;
      if (opts.family && FAMILIES[opts.family]) {
        leftKey = opts.family;
      } else if (opts.deckSeed) {
        const deck = new Rng(opts.deckSeed).shuffle(FAMILY_KEYS);
        leftKey = deck[(Number(opts.index) || 0) % deck.length];
      } else {
        leftKey = rng.pick(FAMILY_KEYS);
      }
      const left = makeShape(rng, level, leftKey);

      let right;
      if (pair === 'different') {
        // másik alakzat, de hasonló hosszúságú vonal — hogy a két kéz
        // ugyanabban az ütemben tudjon haladni
        const leftLen = pathLen(left.pts);
        const others = rng.shuffle(FAMILY_KEYS.filter((k) => k !== left.key));
        let best = null, bestDiff = Infinity;
        for (let i = 0; i < 24; i++) {
          const key = others[i % others.length];
          const cand = makeShape(rng, level, key);
          const d = Math.abs(pathLen(cand.pts) - leftLen) / leftLen;
          if (d < bestDiff) { best = cand; bestDiff = d; }
          if (d < 0.12) break;
        }
        right = best;
      } else {
        right = left;
      }

      const colorL = opts.color ? '#c2402a' : '#14181a';
      const colorR = opts.color ? '#1f4fbf' : '#14181a';
      const modeR = pair === 'different' ? 'right' : 'mirror';

      const body = (answers) => {
        let s = '';
        s += `<path d="${svgPath(left.pts, 'left')}" fill="none" stroke="${colorL}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        s += `<path d="${svgPath(right.pts, modeR)}" fill="none" stroke="${colorR}" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>`;
        // a kulcson irányjelzők mutatják a haladást
        if (answers) {
          s += arrows(left.pts, 'left', colorL);
          s += arrows(right.pts, modeR, colorR);
        }

        // kezdő- és végpont: a nagyobb pont a kezdés
        const p0L = left.pts[0], p1L = left.pts[left.pts.length - 1];
        const p0R = right.pts[0], p1R = right.pts[right.pts.length - 1];
        s += dot(sx(p0L.x, 'left'), TOP_Y + p0L.y, 7.5, colorL);
        s += dot(sx(p1L.x, 'left'), TOP_Y + p1L.y, 5, colorL);
        s += dot(sx(p0R.x, modeR), TOP_Y + p0R.y, 7.5, colorR);
        s += dot(sx(p1R.x, modeR), TOP_Y + p1R.y, 5, colorR);

        return svgWrap(W, H, s);
      };

      return {
        kind: 'ketkez',
        title: name,
        instruction:
          pair === 'different'
            ? 'Tegyél egy-egy ujjadat a két nagy pontra, és egyszerre húzd végig mindkét vonalat — a két kéz ugyanabban az ütemben haladjon, akkor is, ha a vonalak különbözőek!'
            : 'Tegyél egy-egy ujjadat a két nagy pontra, és egyszerre húzd végig mindkét vonalat. A két vonal egymás tükörképe, a két kéz egyszerre mozogjon!',
        weight: 1,
        body,
      };
    },
  };
}

export const ketkezMirror = makeKetkez({
  id: 'ketkez',
  name: 'Kétkezes vonal (tükör)',
  hint: 'két kéz, egymás tükörképe',
  pair: 'mirror',
});

export const ketkezDifferent = makeKetkez({
  id: 'ketkez-par',
  name: 'Kétkezes vonal (eltérő)',
  hint: 'két kéz, két különböző vonal',
  pair: 'different',
});

export default ketkezMirror;
