/* Útvonal-építés: egy kirakott ösvényből néhány darab hiányzik. A lap alján
   a darabbank betűzve; a gyerek beírja a hiányzó helyek betűjelét. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

/* egy darab: négyzet, a megadott oldalakon kivezetéssel */
function piece(x, y, s, exits, { stroke = '#14181a', width = 3.4, color = null } = {}) {
  const col = color || stroke;
  const st = `stroke="${col}" stroke-width="${width}" stroke-linecap="round"`;
  let g = `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.12}" fill="#ffffff" stroke="${col}" stroke-width="${width}"/>`;
  const mid = s / 2;
  const stub = s * 0.26;
  if (exits.includes('N')) g += `<line x1="${x + mid}" y1="${y}" x2="${x + mid}" y2="${y - stub}" ${st}/>`;
  if (exits.includes('S')) g += `<line x1="${x + mid}" y1="${y + s}" x2="${x + mid}" y2="${y + s + stub}" ${st}/>`;
  if (exits.includes('W')) g += `<line x1="${x}" y1="${y + mid}" x2="${x - stub}" y2="${y + mid}" ${st}/>`;
  if (exits.includes('E')) g += `<line x1="${x + s}" y1="${y + mid}" x2="${x + s + stub}" y2="${y + mid}" ${st}/>`;
  return g;
}

const keyOf = (exits) => [...exits].sort().join('');

export default {
  id: 'utvonal',
  name: 'Útvonal-építés',
  hint: 'melyik darab hiányzik?',
  build(rng, level, opts = {}) {
    const n = [5, 6, 7][level - 1];
    const holes = [2, 3, 3][level - 1];

    // önönmagát nem metsző út balról jobbra (oszloponként egy mező)
    let path = null;
    for (let attempt = 0; attempt < 40 && !path; attempt++) {
      const cols = [];
      let r = rng.int(n);
      for (let c = 0; c < n; c++) {
        cols.push(r);
        const dr = rng.pick([-1, 0, 1]);
        const nr = Math.max(0, Math.min(n - 1, r + dr));
        r = nr;
      }
      // a lépések közti oszlopok kitöltése (függőleges szakasz)
      const cells = [];
      let ok = true;
      for (let c = 0; c < n; c++) {
        const target = cols[c];
        const from = cells.length ? cells[cells.length - 1] : { r: target, c };
        if (c === 0) { cells.push({ r: target, c }); continue; }
        const prev = cells[cells.length - 1];
        const step = target > prev.r ? 1 : target < prev.r ? -1 : 0;
        if (step === 0) { cells.push({ r: prev.r, c }); continue; }
        let rr = prev.r;
        while (rr !== target) { rr += step; cells.push({ r: rr, c }); }
      }
      if (ok && cells.length >= n) path = cells;
    }
    if (!path) path = Array.from({ length: n }, (_, c) => ({ r: Math.floor(n / 2), c }));

    const onPath = new Set(path.map((p) => `${p.r},${p.c}`));
    const exitOf = (r, c) => {
      const e = [];
      if (onPath.has(`${r - 1},${c}`)) e.push('N');
      if (onPath.has(`${r + 1},${c}`)) e.push('S');
      if (onPath.has(`${r},${c - 1}`)) e.push('W');
      if (onPath.has(`${r},${c + 1}`)) e.push('E');
      return e;
    };

    // a lyukak: belső útszakaszok (2 kivezetéssel)
    const inner = path.filter((p) => exitOf(p.r, p.c).length === 2);
    const holeCells = rng.shuffle(inner).slice(0, holes);
    const holeKeys = holeCells.map((p) => keyOf(exitOf(p.r, p.c)));

    // darabbank: a helyes darabok + zavarók, betűzve
    const bank = [...holeKeys];
    const distract = ['NES', 'NESW', 'NE', 'SW'].filter((k) => !bank.includes(k));
    while (bank.length < holes + 2 && distract.length) bank.push(distract.shift());
    const letters = 'ABCDE'.split('');
    const bankOrder = rng.shuffle(bank.map((k, i) => ({ key: k, i })));
    const letterOf = new Map();
    bankOrder.forEach((b, idx) => letterOf.set(b.key, letters[idx]));

    // a darabbank is férjen el a lap alján
    const cell = Math.min(74, 520 / n, (H - 40 - 150) / n);
    const gx = (W - n * cell) / 2;
    const gy = 40;

    const body = (answers) => {
      let s = '';
      // rács
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = gx + c * cell, y = gy + r * cell;
          s += rect(x, y, cell, cell, { stroke: '#e3e7e1', width: 1 });
        }
      }
      // az út
      path.forEach((p) => {
        const x = gx + p.c * cell, y = gy + p.r * cell;
        const ex = exitOf(p.r, p.c);
        const hole = holeCells.some((h) => h.r === p.r && h.c === p.c);
        if (hole) {
          s += rect(x + 4, y + 4, cell - 8, cell - 8, { stroke: '#c9a227', width: 2.2, rx: 6, fill: '#fffdf3' });
          const hk = keyOf(ex);
          if (answers) {
            s += text(x + cell / 2, y + cell / 2, letterOf.get(hk) || '?', { size: cell * 0.5, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
          } else {
            s += text(x + cell / 2, y + cell / 2 - 6, '?', { size: cell * 0.42, fill: '#c9a227' });
            s += rect(x + cell * 0.28, y + cell * 0.66, cell * 0.44, cell * 0.24, { stroke: '#c9a227', width: 1.4, rx: 3, fill: '#ffffff' });
          }
        } else {
          const px = x + 4, py = y + 4, ps = cell - 8;
          s += `<rect x="${px}" y="${py}" width="${ps}" height="${ps}" rx="${ps * 0.14}" fill="#ffffff" stroke="#14181a" stroke-width="3"/>`;
          const mid = ps / 2, stub = cell * 0.4;
          const st = 'stroke="#14181a" stroke-width="3" stroke-linecap="round"';
          if (ex.includes('N')) s += `<line x1="${px + mid}" y1="${py}" x2="${px + mid}" y2="${py - stub}" ${st}/>`;
          if (ex.includes('S')) s += `<line x1="${px + mid}" y1="${py + ps}" x2="${px + mid}" y2="${py + ps + stub}" ${st}/>`;
          if (ex.includes('W')) s += `<line x1="${px}" y1="${py + mid}" x2="${px - stub}" y2="${py + mid}" ${st}/>`;
          if (ex.includes('E')) s += `<line x1="${px + ps}" y1="${py + mid}" x2="${px + ps + stub}" y2="${py + mid}" ${st}/>`;
        }
      });
      // start / cél
      const first = path[0], last = path[path.length - 1];
      s += text(gx + first.c * cell + cell / 2, gy + first.r * cell + cell / 2, '▶', { size: 20, fill: '#157a43' });
      s += text(gx + last.c * cell + cell / 2, gy + last.r * cell + cell / 2, '★', { size: 22, fill: '#c2402a' });

      // darabbank
      const by = gy + n * cell + 34;
      s += line(60, by - 16, W - 60, by - 16, '#dde1d9', 1.2);
      s += text(60, by + 6, 'Darabbank:', { size: 16, anchor: 'start', fill: '#3b4344' });
      const ps = 52;
      bankOrder.forEach((b, i) => {
        const x = 210 + i * 96;
        s += piece(x, by - 20, ps, b.key);
        s += text(x + ps / 2, by + 56, letters[i], { size: 18, weight: 600 });
      });
      s += text(60, H - 24, 'Írd a kérdőjeles mezők négyzetébe a hozzá illő darab betűjelét!', { size: 15, anchor: 'start', fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { holeKeys, bank: bankOrder.map((b, i) => ({ key: b.key, letter: letters[i] })) },
      title: 'Útvonal-építés',
      instruction: 'Az ösvény balról indul és a csillaghoz vezet, de néhány darabja hiányzik. Keresd meg a darabbankban a hozzá illőt, és írd a betűjelét a mezőbe!',
      weight: 1,
      body,
    };
  },
};
