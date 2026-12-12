/* Mérleg: láncolt helyettesítés képekkel. Három mérleg adja a szabályt,
   az utolsó kérdésre a gyerek írja a választ. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

const NAME = { circle: 'kör', hexagon: 'hatszög', triangle: 'háromszög', square: 'négyzet', star: 'csillag' };

/* egyszerű alakzatok a mérleghez */
function shape(kind, x, y, s, color = '#14181a') {
  const h = s / 2;
  if (kind === 'circle') return `<circle cx="${x}" cy="${y}" r="${h}" fill="none" stroke="${color}" stroke-width="3"/>`;
  if (kind === 'square') return `<rect x="${x - h}" y="${y - h}" width="${s}" height="${s}" fill="none" stroke="${color}" stroke-width="3"/>`;
  if (kind === 'triangle') return `<path d="M ${x} ${y - h} L ${x + h} ${y + h} L ${x - h} ${y + h} Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  if (kind === 'hexagon') {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 3;
      pts.push(`${(x + h * Math.cos(ang)).toFixed(1)} ${(y + h * Math.sin(ang)).toFixed(1)}`);
    }
    return `<path d="M ${pts.join(' L ')} Z" fill="none" stroke="${color}" stroke-width="3" stroke-linejoin="round"/>`;
  }
  if (kind === 'star') {
    // ötágú csillag, 10 váltakozó sugárral (nincs egyenes alja)
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 === 0 ? h : h * 0.42;
      pts.push(`${(x + rr * Math.cos(a)).toFixed(1)} ${(y + rr * Math.sin(a)).toFixed(1)}`);
    }
    return `<path d="M ${pts.join(' L ')} Z" fill="none" stroke="${color}" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  return '';
}

/* egy mérleg: bal serpenyő, jobb serpenyő */
function balance(cx, y, itemsLeft, itemsRight, opts = {}) {
  const w = 760;
  const arm = opts.arm ?? 74;
  const boxH = opts.boxH ?? 44;
  const leftX = cx - w / 2, rightX = cx + w / 2;
  const rightCount = Array.isArray(itemsRight) ? itemsRight.length : 0;
  const nMax = Math.max(itemsLeft.length, rightCount, 1);
  // sok alakzat esetén kisebb ikonok, hogy elférjenek a serpenyőn
  const itemSize = Math.min(opts.itemSize ?? 34, Math.max(17, 150 / nMax - 6));
  const step = itemSize + Math.max(7, itemSize * 0.3);
  let s = '';
  s += line(leftX, y, rightX, y, '#14181a', 3.4);
  // tartó
  s += `<path d="M ${cx - 34} ${y + 74} L ${cx} ${y + 4} L ${cx + 34} ${y + 74} Z" fill="none" stroke="#14181a" stroke-width="3" stroke-linejoin="round"/>`;
  s += line(cx - 52, y + 78, cx + 52, y + 78, '#14181a', 3.4);
  // serpenyők: szélesebb lap, hogy a tárgyak kényelmesen elférjenek
  for (const side of [-1, 1]) {
    const px = cx + side * (w / 2);
    const panY = y + arm;
    /* V-alakú függesztés: a kötél a serpenyő két széléhez fut, így nem vág
       át a serpenyőn ülő alakzaton. */
    s += line(px, y, px - 64, panY - 8, '#14181a', 2.2);
    s += line(px, y, px + 64, panY - 8, '#14181a', 2.2);
    s += `<path d="M ${px - 86} ${panY - 8} L ${px + 86} ${panY - 8} L ${px + 66} ${panY + 14} L ${px - 66} ${panY + 14} Z" fill="#f2f4f1" stroke="#14181a" stroke-width="2.6" stroke-linejoin="round"/>`;
  }
  /* A tárgyak a serpenyőn ÜLNEK (a kar alatt), nem lógnak bele a karba. */
  const drawItems = (list, px) => {
    const n = list.length;
    const startX = px - ((n - 1) * step) / 2;
    let g = '';
    list.forEach((kind, i) => { g += shape(kind, startX + i * step, y + arm - itemSize * 0.7, itemSize); });
    return g;
  };
  if (itemsLeft.length) s += drawItems(itemsLeft, leftX);
  if (itemsRight === '?') {
    s += text(rightX, y + arm - itemSize * 0.75, '?', { size: itemSize * 1.2, weight: 700, fill: '#c9a227' });
    s += rect(rightX - 34, y + arm + 18, 68, boxH, {
      stroke: '#c9a227', width: 1.8, rx: 4, fill: '#fffdf3',
      extra: opts.answer == null ? ` data-blank="1" data-v="${opts.solution}"` : '',
    });
    if (opts.answer != null) {
      s += text(rightX, y + arm + 18 + boxH / 2, String(opts.answer), {
        size: 26, weight: 600, fill: opts.color ? '#c2402a' : '#14181a',
      });
    }
  } else if (itemsRight.length) {
    s += drawItems(itemsRight, rightX);
  }
  return s;
}

const expand = (items) => {
  const out = [];
  for (const it of items) for (let i = 0; i < it.n; i++) out.push(it.k);
  return out;
};
const valueOf = (items, V) => items.reduce((sum, it) => sum + it.n * V[it.k], 0);

export default {
  id: 'merleg',
  name: 'Mérleg',
  hint: 'mennyit nyom?',
  build(rng, level, opts = {}) {
    // az egységalak feladatonként vált (kör vagy hatszög), értéke 1
    const unit = rng.pick(['circle', 'hexagon']);
    const a = 2 + rng.int(2);                     // háromszög = a egység (2–3)
    const b = level === 1 ? 1 : 1 + rng.int(2);   // négyzet = háromszög + b
    const c = level === 1 ? 0 : 1 + rng.int(2);   // csillag  = négyzet + c
    const V = { [unit]: 1, triangle: a, square: a + b, star: a + b + c };

    // a kérdés: a serpenyőn álló alakzatok ÖSSZÉRTÉKE a válasz
    const qPool = [];
    if (level === 1) {
      qPool.push(
        [{ k: 'square', n: 2 }],
        [{ k: 'square', n: 3 }],
        [{ k: 'square', n: 1 }, { k: 'triangle', n: 1 }]
      );
    } else if (level === 2) {
      qPool.push(
        [{ k: 'square', n: 2 }],
        [{ k: 'square', n: 1 }, { k: 'triangle', n: 1 }],
        [{ k: 'star', n: 2 }],
        [{ k: 'star', n: 1 }, { k: 'square', n: 1 }]
      );
    } else {
      qPool.push(
        [{ k: 'star', n: 2 }],
        [{ k: 'star', n: 3 }],
        [{ k: 'star', n: 1 }, { k: 'square', n: 1 }, { k: 'triangle', n: 1 }],
        [{ k: 'square', n: 2 }, { k: 'triangle', n: 1 }],
        [{ k: 'star', n: 1 }, { k: unit, n: 2 }]
      );
    }
    const q = rng.pick(qPool);
    const answer = valueOf(q, V);

    /* Szabály-mérlegek — legfeljebb HÁROM, hogy a kérdéssel együtt négy sor
       maradjon (ennél több nem fér ki a lapra). A háromszög és a négyzet
       mindig kiderül; a csillag csak akkor kap mérleget, ha kell. */
    const needsStar = q.some((it) => it.k === 'star');
    const rel = [];
    rel.push({ l: [{ k: 'triangle', n: 1 }], r: [{ k: unit, n: a }] });
    rel.push({ l: [{ k: 'triangle', n: 1 }, { k: unit, n: b }], r: [{ k: 'square', n: 1 }] });
    if (needsStar) {
      rel.push({ l: [{ k: 'square', n: 1 }, { k: unit, n: c }], r: [{ k: 'star', n: 1 }] });
      // a csillag nem kell a válaszhoz? ilyenkor jöhet a csillag helyett a szorzós lépcső
    } else if (level === 3 && a === 2 && rng.chance(0.55)) {
      rel.push({ l: [{ k: 'triangle', n: 2 }], r: [{ k: unit, n: 4 }] });
    }

    // a sorok: szabály-mérlegek (véletlen oldalfelállással) + a kérdés
    const rows = rel.map((r2) => (rng.chance(0.5)
      ? { left: expand(r2.l), right: expand(r2.r), answer: null }
      : { left: expand(r2.r), right: expand(r2.l), answer: null }));
    rows.push({ left: expand(q), right: '?', answer });

    const body = (answers) => {
      let s = '';
      s += text(W / 2, 26, `Egy ${NAME[unit]} pontosan 1 egységet nyom.`, { size: 16, fill: '#59625f' });
      const many = rows.length > 3;
      const rowGap = many ? 140 : 176;
      const arm = many ? 46 : 74;
      rows.forEach((row, i) => {
        const y = 68 + i * rowGap;
        s += text(40, y + 30, `${i + 1}.`, { size: 20, fill: '#59625f' });
        s += balance(W / 2, y + 36, row.left, row.right, {
          answer: answers ? row.answer : null,
          solution: row.answer,
          color: opts.color,
          arm,
          itemSize: many ? 26 : 34,
          boxH: many ? 34 : 44,
        });
      });
      s += text(W / 2, H - 26, 'Írd a négyzetbe, hány egységet nyom a kérdőjeles serpenyő!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { unit, values: V, answer, rows },
      title: 'Mérleg',
      instruction: 'A mérlegek kiegyensúlyozottak. Számold ki a kérdőjeles serpenyő értékét, és írd a négyzetbe!',
      weight: 1,
      body,
    };
  },
};
