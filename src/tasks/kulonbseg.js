/* Különbségkereső: két szinte azonos geometriai szimbólumrács egymás mellett,
   néhány apró eltéréssel. A gyerek megkeresi és bekarikázza a különbségeket. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

const KINDS = ['tri', 'arrow', 'arc', 'split', 'square', 'diamond'];
const ASYM_KINDS = new Set(['tri', 'arrow', 'arc', 'split']);

function cellGlyph(cx, cy, s, { kind, rot, filled, dot }) {
  const r = s * 0.28;
  const sw = 2.6;
  const fill = filled ? '#14181a' : 'none';
  let shape = '';
  if (kind === 'tri') {
    shape = `<path d="M 0 ${(-r).toFixed(1)} L ${(r * 0.92).toFixed(1)} ${(r * 0.82).toFixed(1)} L ${(-r * 0.92).toFixed(1)} ${(r * 0.82).toFixed(1)} Z" fill="${fill}" stroke="#14181a" stroke-width="${sw}" stroke-linejoin="round"/>`;
  } else if (kind === 'arrow') {
    shape = `<path d="M 0 ${(-r).toFixed(1)} L ${(r * 0.82).toFixed(1)} 0 L ${(r * 0.34).toFixed(1)} 0 L ${(r * 0.34).toFixed(1)} ${(r * 0.95).toFixed(1)} L ${(-r * 0.34).toFixed(1)} ${(r * 0.95).toFixed(1)} L ${(-r * 0.34).toFixed(1)} 0 L ${(-r * 0.82).toFixed(1)} 0 Z" fill="${fill}" stroke="#14181a" stroke-width="${sw}" stroke-linejoin="round"/>`;
  } else if (kind === 'arc') {
    shape = `<path d="M ${(-r).toFixed(1)} ${(r * 0.45).toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${r.toFixed(1)} ${(r * 0.45).toFixed(1)} Z" fill="${fill}" stroke="#14181a" stroke-width="${sw}" stroke-linejoin="round"/>`;
  } else if (kind === 'split') {
    shape = `<rect x="${(-r * 0.85).toFixed(1)}" y="${(-r * 0.85).toFixed(1)}" width="${(r * 1.7).toFixed(1)}" height="${(r * 1.7).toFixed(1)}" rx="3" fill="none" stroke="#14181a" stroke-width="${sw}"/>`
      + `<path d="M ${(-r * 0.85).toFixed(1)} ${(-r * 0.85).toFixed(1)} L ${(r * 0.85).toFixed(1)} ${(-r * 0.85).toFixed(1)} L ${(-r * 0.85).toFixed(1)} ${(r * 0.85).toFixed(1)} Z" fill="#14181a"/>`;
  } else if (kind === 'square') {
    shape = `<rect x="${(-r * 0.82).toFixed(1)}" y="${(-r * 0.82).toFixed(1)}" width="${(r * 1.64).toFixed(1)}" height="${(r * 1.64).toFixed(1)}" rx="3" fill="${fill}" stroke="#14181a" stroke-width="${sw}"/>`;
  } else {
    shape = `<path d="M 0 ${(-r).toFixed(1)} L ${r.toFixed(1)} 0 L 0 ${r.toFixed(1)} L ${(-r).toFixed(1)} 0 Z" fill="${fill}" stroke="#14181a" stroke-width="${sw}" stroke-linejoin="round"/>`;
  }
  const dotEl = dot ? `<circle cx="${(s * 0.3).toFixed(1)}" cy="${(-s * 0.3).toFixed(1)}" r="${(s * 0.065).toFixed(1)}" fill="#14181a"/>` : '';
  const effRot = ASYM_KINDS.has(kind) ? rot : 0;
  return `<g transform="translate(${cx.toFixed(1)} ${cy.toFixed(1)})">${`<g transform="rotate(${effRot})">${shape}</g>`}${dotEl}</g>`;
}

const visualSig = (g) => `${g.kind}|${ASYM_KINDS.has(g.kind) ? g.rot : 0}|${g.kind === 'split' ? 1 : Number(!!g.filled)}|${Number(!!g.dot)}`;

function mutateCell(rng, cell, level) {
  const ops = ['kind', 'dot'];
  if (cell.kind !== 'split') ops.push('filled');
  if (ASYM_KINDS.has(cell.kind)) ops.push('rot');
  // nehéz szinten előnyben a finomabb eltérések (forgatás, pont, kitöltés)
  const order = level === 1 ? rng.shuffle(ops) : rng.shuffle(ops.filter((o) => o !== 'kind')).concat(['kind']);
  for (const op of order) {
    const cand = { ...cell };
    if (op === 'rot') cand.rot = (cell.rot + rng.pick([90, 180, 270])) % 360;
    else if (op === 'filled') cand.filled = !cell.filled;
    else if (op === 'dot') cand.dot = !cell.dot;
    else cand.kind = rng.pick(KINDS.filter((k) => k !== cell.kind));
    if (visualSig(cand) !== visualSig(cell)) return cand;
  }
  return { ...cell, dot: !cell.dot };
}

export default {
  id: 'kulonbseg',
  name: 'Különbségkereső',
  hint: 'keresd az eltéréseket',
  build(rng, level, opts = {}) {
    const n = [4, 5, 5][level - 1];
    const diffs = [3, 4, 5][level - 1];

    const gridA = Array.from({ length: n }, () =>
      Array.from({ length: n }, () => {
        const kind = rng.pick(KINDS);
        return {
          kind,
          rot: ASYM_KINDS.has(kind) ? rng.pick([0, 90, 180, 270]) : 0,
          filled: rng.chance(0.45),
          dot: rng.chance(level === 1 ? 0.25 : 0.45),
        };
      })
    );
    const gridB = gridA.map((row) => row.map((c) => ({ ...c })));

    const coords = [];
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) coords.push([r, c]);
    const picked = rng.shuffle(coords).slice(0, diffs);
    const diffSet = new Set(picked.map(([r, c]) => `${r},${c}`));
    for (const [r, c] of picked) {
      gridB[r][c] = mutateCell(rng, gridA[r][c], level);
    }

    const cell = n === 4 ? 96 : 78;
    const side = n * cell;
    const gxA = 56;
    const gxB = W - 56 - side;
    const gy = 78;

    const body = (answers) => {
      let s = '';
      s += text(gxA + side / 2, 42, 'Minta (A)', { size: 19, weight: 600, fill: '#3b4344' });
      s += text(gxB + side / 2, 42, `Keresd meg a ${diffs} eltérést! (B)`, { size: 19, weight: 600, fill: '#3b4344' });
      s += line(W / 2, 34, W / 2, gy + side + 12, '#dde1d9', 1.4);

      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const xa = gxA + c * cell, ya = gy + r * cell;
          const xb = gxB + c * cell, yb = gy + r * cell;
          s += rect(xa, ya, cell, cell, { stroke: '#cfd5cd', width: 1.1, fill: '#ffffff' });
          s += cellGlyph(xa + cell / 2, ya + cell / 2, cell, gridA[r][c]);

          const isDiff = diffSet.has(`${r},${c}`);
          const cx = (xb + cell / 2).toFixed(1), cy = (yb + cell / 2).toFixed(1);
          const rad = (cell * 0.44).toFixed(1);
          s += rect(xb, yb, cell, cell, {
            stroke: '#cfd5cd',
            width: 1.1,
            fill: '#ffffff',
            extra: answers ? '' : ` data-diff-cell="${r},${c}" data-diff="${isDiff ? 1 : 0}" data-cx="${cx}" data-cy="${cy}" data-r="${rad}"`,
          });
          s += `<g pointer-events="none">${cellGlyph(xb + cell / 2, yb + cell / 2, cell, gridB[r][c])}</g>`;
          if (answers && isDiff) {
            s += `<circle cx="${cx}" cy="${cy}" r="${rad}" fill="none" stroke="${opts.color ? '#c2402a' : '#14181a'}" stroke-width="3" stroke-dasharray="6 4"/>`;
          }
        }
      }

      s += rect(gxA, gy, side, side, { stroke: '#14181a', width: 2.2 });
      s += rect(gxB, gy, side, side, { stroke: '#14181a', width: 2.2 });
      s += text(W / 2, H - 30, `A jobb oldali (B) ábrán pontosan ${diffs} mező eltér az A mintától. Karikázd be őket!`, { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: {
        n,
        diffs,
        diffCells: picked,
        sigA: gridA.map((r) => r.map(visualSig)),
        sigB: gridB.map((r) => r.map(visualSig)),
      },
      title: 'Különbségkereső',
      instruction: `Hasonlítsd össze a két rácsot! A jobb oldaliban pontosan ${diffs} mező különbözik — keresd meg és karikázd be őket!`,
      weight: 1,
      body,
    };
  },
};
