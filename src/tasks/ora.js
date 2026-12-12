/* Analóg óra gyakorló: kompakt 6–8 órás elrendezés, a gyerek leolvassa
   a mutatókról a pontos időt és beírja az óra : perc mezőkbe. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const pad2 = (n) => (n < 10 ? `0${n}` : String(n));

function clockSVG(cx, cy, R, h, m, level, isColor) {
  let s = '';
  // számlap külső kör
  s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#ffffff" stroke="#14181a" stroke-width="2.4"/>`;

  // percosztások (60 db)
  for (let i = 0; i < 60; i++) {
    const major = i % 5 === 0;
    if (!major && level === 1) continue; // 1. szinten elég az 5 perces osztás
    const ang = ((i * 6 - 90) * Math.PI) / 180;
    const rOut = R - 3;
    const len = major ? 9 : level === 3 ? 6 : 4.5;
    const rIn = rOut - len;
    const x1 = cx + Math.cos(ang) * rIn;
    const y1 = cy + Math.sin(ang) * rIn;
    const x2 = cx + Math.cos(ang) * rOut;
    const y2 = cy + Math.sin(ang) * rOut;
    const sw = major ? 2.4 : level === 3 ? 1.3 : 1;
    const col = major ? '#14181a' : level === 3 ? '#59625f' : '#aeb6b2';
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  }

  // óraszámok (1–12)
  const numR = R * 0.72;
  const numSize = level === 1 ? 18 : 16.5;
  for (let n = 1; n <= 12; n++) {
    const ang = ((n * 30 - 90) * Math.PI) / 180;
    const nx = cx + Math.cos(ang) * numR;
    const ny = cy + Math.sin(ang) * numR;
    s += text(nx, ny, String(n), { size: numSize, weight: 700, fill: '#14181a' });
  }

  // percmutató (hosszabb, vékonyabb) és óramutató (rövidebb, vastagabb, a percekkel együtt halad)
  const minAng = ((m * 6 - 90) * Math.PI) / 180;
  const hrAng = ((((h % 12) + m / 60) * 30 - 90) * Math.PI) / 180;
  const minCol = isColor ? '#1f4fbf' : '#2a3230';

  const mx = cx + Math.cos(minAng) * (R * 0.8);
  const my = cy + Math.sin(minAng) * (R * 0.8);
  const hx = cx + Math.cos(hrAng) * (R * 0.48);
  const hy = cy + Math.sin(hrAng) * (R * 0.48);

  s += `<line x1="${cx}" y1="${cy}" x2="${mx.toFixed(1)}" y2="${my.toFixed(1)}" stroke="${minCol}" stroke-width="3" stroke-linecap="round"/>`;
  s += `<line x1="${cx}" y1="${cy}" x2="${hx.toFixed(1)}" y2="${hy.toFixed(1)}" stroke="#14181a" stroke-width="5.2" stroke-linecap="round"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="5.2" fill="#14181a"/>`;
  return s;
}

function generateClocks(rng, level) {
  const count = level === 1 ? 6 : 8;
  const used = new Set();
  const list = [];

  if (level === 1) {
    const hrs = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, count);
    const mins = rng.shuffle([0, 0, 0, 30, 30, 30]);
    for (let i = 0; i < count; i++) list.push({ h: hrs[i], m: mins[i] });
    return list;
  }

  if (level === 2) {
    // negyedek, felek, egészek és egyéb 5 percesek keverve
    const poolM = rng.shuffle([15, 45, 0, 30, 5, 10, 20, 25, 35, 40, 50, 55]);
    const hrs = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    for (let i = 0; i < count; i++) {
      const h = hrs[i % 12];
      const m = poolM[i];
      list.push({ h, m });
    }
    return list;
  }

  // 3. szint: percre pontos idők (többsége nem 5-tel osztható, és óra végi közelítések is vannak)
  const hrs = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  for (let i = 0; i < count; i++) {
    const h = hrs[i % 12];
    let m;
    for (let k = 0; k < 20; k++) {
      if (i < 2) m = rng.range(51, 58); // óra végi mutatóállás gyakorlása
      else m = rng.range(1, 59);
      if (i < 6 && m % 5 === 0) continue;
      if (!used.has(`${h}:${m}`)) break;
    }
    used.add(`${h}:${m}`);
    list.push({ h, m });
  }
  return rng.shuffle(list);
}

export default {
  id: 'ora',
  name: 'Analóg óra',
  hint: 'óra és perc leolvasása',
  build(rng, level, opts = {}) {
    const clocks = generateClocks(rng, level);
    const cols = clocks.length === 6 ? 3 : 4;
    const rows = 2;
    const colW = cols === 3 ? 308 : 236;
    const gx = (W - cols * colW) / 2;
    const gy = 14;
    const rowH = 290;
    const R = cols === 3 ? 94 : 86;
    const isColor = opts.color !== false;

    const body = (answers) => {
      let s = '';
      clocks.forEach(({ h, m }, idx) => {
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        const cx = gx + c * colW + colW / 2;
        const cy = gy + r * rowH + (cols === 3 ? 112 : 106);

        s += clockSVG(cx, cy, R, h, m, level, isColor);

        // válaszmezők az óra alatt: [ óra ] : [ perc ]
        const boxW = 46;
        const boxH = cols === 3 ? 40 : 38;
        const gap = 14;
        const totalW = boxW * 2 + gap;
        const bx = cx - totalW / 2;
        const by = cy + R + 12;

        if (answers) {
          const ansCol = isColor ? '#c2402a' : '#14181a';
          s += rect(bx, by, boxW, boxH, { fill: '#fffdf3', stroke: '#c9a227', width: 1.6, rx: 6 });
          s += text(bx + boxW / 2, by + boxH / 2, String(h), { size: 22, weight: 700, fill: ansCol });
          s += text(cx, by + boxH / 2, ':', { size: 22, weight: 700, fill: '#14181a' });
          s += rect(bx + boxW + gap, by, boxW, boxH, { fill: '#fffdf3', stroke: '#c9a227', width: 1.6, rx: 6 });
          s += text(bx + boxW + gap + boxW / 2, by + boxH / 2, pad2(m), { size: 22, weight: 700, fill: ansCol });
        } else {
          s += rect(bx, by, boxW, boxH, {
            fill: '#fffdf3', stroke: '#c9a227', width: 1.6, rx: 6,
            extra: ` data-blank="1" data-v="${h}" data-min="1" data-max="12" data-title="Óra"`,
          });
          s += text(cx, by + boxH / 2, ':', { size: 22, weight: 700, fill: '#14181a' });
          s += rect(bx + boxW + gap, by, boxW, boxH, {
            fill: '#fffdf3', stroke: '#c9a227', width: 1.6, rx: 6,
            extra: ` data-blank="1" data-v="${m}" data-min="0" data-max="59" data-pad="2" data-title="Perc"`,
          });
        }
      });

      s += text(W / 2, H - 16, 'Olvasd le a mutatókról az időt, és írd be az óra : perc mezőkbe!', { size: 14.5, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { clocks, count: clocks.length },
      title: 'Analóg óra',
      instruction: level === 1
        ? 'Olvasd le az órákról, hány óra van (egész és fél órák), és írd be alájuk!'
        : level === 2
        ? 'Olvasd le a pontos időt 5 perces pontossággal, és írd az órák alá!'
        : 'Olvasd le percre pontosan az órák állását, és írd be a számokat!',
      weight: 1,
      body,
    };
  },
};
