/* Kakukktojás: soronként öt geometriai jelvény, egyikük más szabály szerint
   készült (tükrözés / kiralitás, relatív belső elrendezés vagy forma).
   Közepes és nehéz szinten minden elem el van forgatva, így a szabályt
   mentális forgatással kell felismerni. */

import { svgWrap, text, line } from '../svg.js';

const W = 1000, H = 640;

const CORNERS = {
  tl: [-0.21, -0.21],
  tr: [0.21, -0.21],
  br: [0.21, 0.21],
  bl: [-0.21, 0.21],
};

/* Aszimmetrikus jelvény: külső keret + kifelé álló rovátka + belső L-kampó
   + pontok / belső alakzat. Elforgatva és/vagy tükrözve jelenik meg. */
function glyph(x, y, s, spec) {
  const {
    rot = 0,
    mirror = false,
    tickSide = 'right',
    dotAt = 'tr',
    ringAt = 'br',
    ringShape = 'circle', // 'circle' | 'diamond'
    extraDot = null,
    hookBar = false,
  } = spec;
  const cx = x + s / 2, cy = y + s / 2;
  const inner = [];
  const half = s * 0.36;
  const sw = (s * 0.045).toFixed(1);

  // külső keret
  inner.push(`<rect x="${(-half).toFixed(1)}" y="${(-half).toFixed(1)}" width="${(2 * half).toFixed(1)}" height="${(2 * half).toFixed(1)}" rx="${(s * 0.08).toFixed(1)}" fill="#ffffff" stroke="#14181a" stroke-width="${sw}"/>`);

  // kifelé álló aszimmetrikus rovátka a felső élen
  const tx = tickSide === 'right' ? s * 0.14 : tickSide === 'left' ? -s * 0.14 : 0;
  inner.push(`<line x1="${tx.toFixed(1)}" y1="${(-half).toFixed(1)}" x2="${tx.toFixed(1)}" y2="${(-half - s * 0.11).toFixed(1)}" stroke="#14181a" stroke-width="${(s * 0.06).toFixed(1)}" stroke-linecap="round"/>`);

  // belső L-kampó (balról lefelé és jobbra, erős kiralitás)
  const h = s * 0.18;
  inner.push(`<path d="M ${(-h).toFixed(1)} ${(-h * 0.6).toFixed(1)} L ${(-h).toFixed(1)} ${h.toFixed(1)} L ${(h * 0.35).toFixed(1)} ${h.toFixed(1)}" fill="none" stroke="#14181a" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`);
  if (hookBar) {
    inner.push(`<line x1="${(-h).toFixed(1)}" y1="0" x2="0" y2="0" stroke="#14181a" stroke-width="${(s * 0.04).toFixed(1)}" stroke-linecap="round"/>`);
  }

  // teli pont(ok)
  const r = s * 0.068;
  const dot = (cKey) => {
    const [kx, ky] = CORNERS[cKey];
    inner.push(`<circle cx="${(kx * s).toFixed(1)}" cy="${(ky * s).toFixed(1)}" r="${r.toFixed(1)}" fill="#14181a"/>`);
  };
  if (dotAt) dot(dotAt);
  if (extraDot) dot(extraDot);

  // üres jel (kör vagy rombusz)
  if (ringAt) {
    const [kx, ky] = CORNERS[ringAt];
    const px = kx * s, py = ky * s;
    if (ringShape === 'diamond') {
      const d = r * 1.15;
      inner.push(`<path d="M ${px.toFixed(1)} ${(py - d).toFixed(1)} L ${(px + d).toFixed(1)} ${py.toFixed(1)} L ${px.toFixed(1)} ${(py + d).toFixed(1)} L ${(px - d).toFixed(1)} ${py.toFixed(1)} Z" fill="none" stroke="#14181a" stroke-width="${(s * 0.038).toFixed(1)}"/>`);
    } else {
      inner.push(`<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="#14181a" stroke-width="${(s * 0.038).toFixed(1)}"/>`);
    }
  }

  const sx = mirror ? -1 : 1;
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)}) rotate(${rot}) scale(${sx} 1)">${inner.join('')}</g>`;
}

/* Forgatás-invariáns szignatúra: megkülönbözteti a tükrözést és minden belső
   szabályt, de az elforgatástól (0/90/180/270) független. */
const signature = (spec) => JSON.stringify([
  !!spec.mirror,
  spec.tickSide || 'right',
  spec.dotAt || null,
  spec.ringAt || null,
  spec.ringShape || 'circle',
  spec.extraDot || null,
  !!spec.hookBar,
]);

function makeRow(rng, level, rule) {
  const rots = level === 1 ? [0, 0, 0, 0, 0] : rng.shuffle([0, 90, 180, 270, rng.pick([0, 90, 180, 270])]);
  const base = {
    mirror: false,
    tickSide: 'right',
    dotAt: 'tr',
    ringAt: 'br',
    ringShape: 'circle',
    extraDot: null,
    hookBar: level === 3,
  };
  let oddDiff = {};

  if (rule === 'dots') {
    oddDiff = { extraDot: 'bl' };
  } else if (rule === 'tick-pos') {
    oddDiff = { tickSide: 'left' };
  } else if (rule === 'ring-shape') {
    oddDiff = { ringShape: 'diamond' };
  } else if (rule === 'chiral') {
    oddDiff = { mirror: true };
  } else if (rule === 'rel-corner') {
    base.ringAt = 'br';
    oddDiff = { ringAt: 'bl' };
  } else if (rule === 'swap-mark') {
    base.dotAt = 'tr';
    base.ringAt = 'br';
    oddDiff = { dotAt: 'br', ringAt: 'tr' };
  } else if (rule === 'rel-diag') {
    base.extraDot = 'bl';
    oddDiff = { extraDot: 'tl' };
  }

  const odd = rng.int(5);
  const row = Array.from({ length: 5 }, (_, c) => {
    const spec = c === odd ? { ...base, ...oddDiff, rot: rots[c] } : { ...base, rot: rots[c] };
    return { ...spec, sig: signature(spec) };
  });
  return { row, odd, rule };
}

export default {
  id: 'kakukk',
  name: 'Kakukktojás',
  hint: 'melyik más?',
  build(rng, level, opts = {}) {
    const pools = {
      1: ['dots', 'tick-pos', 'ring-shape', 'chiral'],
      2: ['chiral', 'rel-corner', 'ring-shape', 'tick-pos'],
      3: ['chiral', 'swap-mark', 'tick-pos', 'rel-diag', 'rel-corner'],
    };
    const rows = [4, 4, 5][level - 1];
    const pickedRules = rng.shuffle(pools[level]).slice(0, rows);
    const items = pickedRules.map((rule) => makeRow(rng, level, rule));

    const body = (answers) => {
      let s = '';
      const size = 74;
      const gap = 34;
      const top = 24;
      const gapY = (H - 56 - top) / rows;
      const startX = (W - 5 * size - 4 * gap) / 2;
      items.forEach((item, r) => {
        const y = top + r * gapY + (gapY - size) / 2;
        s += text(startX - 44, y + size / 2, `${r + 1}.`, { size: 22, anchor: 'middle', fill: '#59625f' });
        item.row.forEach((g, c) => {
          const x = startX + c * (size + gap);
          const cx = (x + size / 2).toFixed(1), cy = (y + size / 2).toFixed(1);
          const rad = (size * 0.64).toFixed(1);
          s += `<g${answers ? '' : ` data-kakukk-row="${r}" data-kakukk-col="${c}" data-odd="${c === item.odd ? 1 : 0}" data-cx="${cx}" data-cy="${cy}" data-r="${rad}"`}>`;
          s += glyph(x, y, size, g);
          s += '</g>';
          if (answers && c === item.odd) {
            s += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${opts.color ? '#c2402a' : '#14181a'}" stroke-width="3.2" stroke-dasharray="7 5"/>`;
          }
        });
      });
      s += line(30, H - 26, W - 30, H - 26, '#dde1d9', 1.2);
      s += text(W / 2, H - 12, 'Karikázd be minden sorban azt az egyet, amelyik nem illik a többiekhez (figyelj az elforgatásra és a tükrözésre)!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { items: items.map((it) => ({ odd: it.odd, rule: it.rule, sigs: it.row.map((g) => g.sig) })) },
      title: 'Kakukktojás',
      instruction: 'Minden sorban négy jelvény ugyanaz (legfeljebb elforgatva), egy viszont tükörképes vagy más felépítésű. Keresd meg és karikázd be!',
      weight: 1,
      body,
    };
  },
};
