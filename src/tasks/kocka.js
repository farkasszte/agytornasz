/* Kockaháló: kiterített kocka-hálóból melyik összehajtott kocka készíthető el?
   Valódi 3D irányvektorokkal számolva ellenőrzi az oldalszomszédságot és a körüljárást. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

/* Mind a 11 szabályos 6 oldalú kockaháló [sor, oszlop] koordinátái. */
const NETS = [
  [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 1]],
  [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 1]],
  [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2]],
  [[0, 0], [1, 0], [1, 1], [1, 2], [1, 3], [2, 3]],
  [[0, 1], [1, 0], [1, 1], [1, 2], [1, 3], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [1, 2], [1, 3], [2, 3]],
  [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 3]],
  [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [2, 3]],
  [[0, 0], [0, 1], [0, 2], [1, 2], [1, 3], [1, 4]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
];

/* 90°-ban forgatás-invariáns jelképek (hogy 3D-ben ne zavarjon meg a fejtetőre állás). */
const MARKS = ['dot', 'cross', 'ring', 'diamond', 'plus', 'square'];

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const neg = (v) => [-v[0], -v[1], -v[2]];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const sameVec = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/* Összehajtja a 6 négyzetből álló hálót, és visszaadja mind a 24 érvényes
   (top, left, right) nézetet a 3D körüljárási szabály alapján. */
export function validCubeViews(cells, marks) {
  const dirs = new Array(cells.length).fill(null);
  const posMap = new Map(cells.map(([r, c], i) => [`${r},${c}`, i]));

  const queue = [{ idx: 0, normal: [0, 0, 1], right: [1, 0, 0], up: [0, -1, 0] }];
  dirs[0] = [0, 0, 1];

  while (queue.length) {
    const cur = queue.shift();
    const [r, c] = cells[cur.idx];
    const moves = [
      [r, c + 1, cur.right, neg(cur.normal), cur.up],
      [r, c - 1, neg(cur.right), cur.normal, cur.up],
      [r + 1, c, neg(cur.up), cur.right, cur.normal],
      [r - 1, c, cur.up, cur.right, neg(cur.normal)],
    ];
    for (const [nr, nc, nn, nrVec, nuVec] of moves) {
      const ni = posMap.get(`${nr},${nc}`);
      if (ni == null || dirs[ni]) continue;
      dirs[ni] = nn;
      queue.push({ idx: ni, normal: nn, right: nrVec, up: nuVec });
    }
  }

  const views = [];
  for (let t = 0; t < 6; t++) {
    for (let l = 0; l < 6; l++) {
      if (t === l || dot(dirs[t], dirs[l]) !== 0) continue;
      for (let r = 0; r < 6; r++) {
        if (sameVec(cross(dirs[r], dirs[l]), dirs[t])) {
          views.push([marks[t], marks[l], marks[r]]);
        }
      }
    }
  }
  return views;
}

function drawMark(kind, cx, cy, s, transform = '') {
  const r = s * 0.28;
  const f = (n) => n.toFixed(1);
  let el = '';
  if (kind === 'dot') {
    el = `<circle cx="0" cy="0" r="${f(r * 0.72)}" fill="#14181a"/>`;
  } else if (kind === 'ring') {
    el = `<circle cx="0" cy="0" r="${f(r * 0.92)}" fill="none" stroke="#14181a" stroke-width="2.8"/>`;
  } else if (kind === 'square') {
    el = `<rect x="${f(-r * 0.78)}" y="${f(-r * 0.78)}" width="${f(r * 1.56)}" height="${f(r * 1.56)}" fill="none" stroke="#14181a" stroke-width="2.8"/>`;
  } else if (kind === 'diamond') {
    el = `<path d="M0,${f(-r)} L${f(r)},0 L0,${f(r)} L${f(-r)},0 Z" fill="#14181a"/>`;
  } else if (kind === 'plus') {
    el = `<path d="M0,${f(-r * 0.92)} V${f(r * 0.92)} M${f(-r * 0.92)},0 H${f(r * 0.92)}" stroke="#14181a" stroke-width="3" stroke-linecap="round"/>`;
  } else {
    // cross
    const d = r * 0.78;
    el = `<path d="M${f(-d)},${f(-d)} L${f(d)},${f(d)} M${f(d)},${f(-d)} L${f(-d)},${f(d)}" stroke="#14181a" stroke-width="3" stroke-linecap="round"/>`;
  }
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) ${transform}" pointer-events="none">${el}</g>`;
}

function drawIsoCube(cx, cy, R, [topM, leftM, rightM]) {
  const dx = R * 0.866;
  const dy = R * 0.5;
  const T = [cx, cy - R];
  const R1 = [cx + dx, cy - dy];
  const B = [cx, cy + R];
  const L1 = [cx - dx, cy - dy];
  const R2 = [cx + dx, cy + dy];
  const L2 = [cx - dx, cy + dy];
  const C = [cx, cy];

  const poly = (pts, fill) =>
    `<polygon points="${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}" fill="${fill}" stroke="#14181a" stroke-width="2" stroke-linejoin="round" pointer-events="none"/>`;

  let s = '';
  s += poly([T, R1, C, L1], '#ffffff');
  s += poly([L1, C, B, L2], '#f1f3ef');
  s += poly([C, R1, R2, B], '#e4e8e1');

  // Az izometrikus lapokra vetített transzformációk
  const topC = [cx, cy - dy];
  const leftC = [cx - dx * 0.5, cy + dy * 0.5];
  const rightC = [cx + dx * 0.5, cy + dy * 0.5];

  s += drawMark(topM, topC[0], topC[1], R * 0.8, 'scale(0.95 0.55) rotate(45)');
  s += drawMark(leftM, leftC[0], leftC[1], R * 0.8, 'skewY(30) scale(0.84 0.95)');
  s += drawMark(rightM, rightC[0], rightC[1], R * 0.8, 'skewY(-30) scale(0.84 0.95)');
  return s;
}

function transformNet(cells, rng) {
  let out = cells.map(([r, c]) => [r, c]);
  if (rng.chance(0.5)) out = out.map(([r, c]) => [r, -c]);
  const rot = rng.int(4);
  for (let i = 0; i < rot; i++) out = out.map(([r, c]) => [c, -r]);
  const minR = Math.min(...out.map((p) => p[0]));
  const minC = Math.min(...out.map((p) => p[1]));
  return out.map(([r, c]) => [r - minR, c - minC]);
}

function generateRow(rng, level) {
  const netIdx = level === 1 ? rng.int(5) : rng.int(NETS.length);
  const cells = transformNet(NETS[netIdx], rng);
  const marks = rng.shuffle(MARKS);
  const views = validCubeViews(cells, marks);
  const viewKey = (v) => v.join('|');
  const validSet = new Set(views.map(viewKey));

  const correct = rng.pick(views);
  const distractors = [];

  // 1) Rossz körüljárási irány (tükörkép kocka: felcserélt bal és jobb lap)
  const flipped = [correct[0], correct[2], correct[1]];
  if (!validSet.has(viewKey(flipped))) distractors.push(flipped);

  // 2) További hamis kockák: két szemben lévő lap összeér, vagy rossz szomszédság
  for (let k = 0; distractors.length < 3 && k < 120; k++) {
    const tri = rng.shuffle(marks).slice(0, 3);
    const key = viewKey(tri);
    if (!validSet.has(key) && !distractors.some((d) => viewKey(d) === key)) {
      distractors.push(tri);
    }
  }

  const options = rng.shuffle([correct, ...distractors.slice(0, 3)]);
  const answerIdx = options.findIndex((o) => viewKey(o) === viewKey(correct));
  return { cells, marks, options, answerIdx };
}

export default {
  id: 'kocka',
  name: 'Kockaháló',
  hint: 'melyik kocka hajtható ki belőle?',
  build(rng, level, opts = {}) {
    const rowCount = level === 1 ? 1 : 2;
    const rows = Array.from({ length: rowCount }, () => generateRow(rng, level));
    const labels = ['A', 'B', 'C', 'D'];
    const isColor = opts.color !== false;

    const body = (answers) => {
      let s = '';
      const rowH = rowCount === 1 ? 520 : 284;
      const startY = rowCount === 1 ? 48 : 22;

      rows.forEach((row, rIdx) => {
        const ry = startY + rIdx * rowH;
        const maxR = Math.max(...row.cells.map((p) => p[0])) + 1;
        const maxC = Math.max(...row.cells.map((p) => p[1])) + 1;
        const netAreaW = 290;
        const netAreaH = rowCount === 1 ? 340 : 246;
        const cs = Math.min(Math.floor(netAreaW / maxC), Math.floor(netAreaH / maxR), rowCount === 1 ? 76 : 58);
        const nw = maxC * cs, nh = maxR * cs;
        const nx = 44 + Math.round((netAreaW - nw) / 2);
        const ny = ry + Math.round((rowH - nh) / 2);

        if (rowCount > 1) {
          s += rect(26, ry, W - 52, rowH - 12, { fill: '#fafbf8', stroke: '#e1e5de', width: 1.2, rx: 10 });
          s += text(52, ry + 24, `${rIdx + 1}.`, { size: 17, weight: 700, fill: '#59625f' });
        }

        // Háló négyzetek + jelek
        row.cells.forEach(([r, c], i) => {
          const x = nx + c * cs, y = ny + r * cs;
          s += rect(x, y, cs, cs, { fill: '#ffffff', stroke: '#14181a', width: 2 });
          s += drawMark(row.marks[i], x + cs / 2, y + cs / 2, cs * 0.9);
        });

        // 4 választható 3D kocka jobb oldalon
        const optAreaX = 368;
        const optW = 144;
        const optGap = 10;
        const cubeR = rowCount === 1 ? 56 : 48;
        const cardH = rowCount === 1 ? 220 : 186;
        const cardY = ry + Math.round((rowH - (rowCount > 1 ? 12 : 0) - cardH) / 2);

        row.options.forEach((opt, ci) => {
          const ox = optAreaX + ci * (optW + optGap);
          const isAns = ci === row.answerIdx;
          const stroke = answers && isAns ? (isColor ? '#c2402a' : '#14181a') : '#cfd5cd';
          const fill = answers && isAns ? (isColor ? '#fde8e4' : '#eef1eb') : '#ffffff';
          const sw = answers && isAns ? 3 : 1.5;

          s += rect(ox, cardY, optW, cardH, {
            fill, stroke, width: sw, rx: 10,
            extra: answers ? '' : ` data-kocka-row="${rIdx}" data-kocka-col="${ci}" data-ans="${isAns ? '1' : '0'}" data-cx="${ox + optW / 2}" data-cy="${cardY + cardH / 2}"`,
          });
          s += text(ox + 22, cardY + 22, labels[ci], { size: 17, weight: 700, fill: answers && isAns && isColor ? '#c2402a' : '#454e4b' });
          s += drawIsoCube(ox + optW / 2, cardY + cardH / 2 + 12, cubeR, opt);
        });
      });

      s += text(W / 2, H - 16, 'Képzeld el, hogy befelé (el a nézőtől) hajtod be a háló lapjait! Melyik kockát kapod?', {
        size: 14.5, fill: '#59625f',
      });
      return svgWrap(W, H, s);
    };

    return {
      model: { rows },
      title: 'Kockaháló',
      instruction: 'Válaszd ki mindegyik hálónál azt az egyetlen kockát (A–D), amelyik összehajtható belőle!',
      weight: 1,
      body,
    };
  },
};
