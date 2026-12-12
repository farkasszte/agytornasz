/* Útvonal-építés: egy kirakott ösvényből néhány darab hiányzik. A lap alján
   a darabbank betűzve; a gyerek beírja a hiányzó helyek betűjelét. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

/* egy darab: négyzet, a megadott oldalakon kivezetéssel */
function piece(x, y, s, exits, { stroke = '#14181a', width = 3.4, color = null, stub = null } = {}) {
  const col = color || stroke;
  const st = `stroke="${col}" stroke-width="${width}" stroke-linecap="round"`;
  let g = `<rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s * 0.12}" fill="#ffffff" stroke="${col}" stroke-width="${width}"/>`;
  const mid = s / 2;
  const st2 = stub == null ? s * 0.26 : stub;
  if (exits.includes('N')) g += `<line x1="${x + mid}" y1="${y}" x2="${x + mid}" y2="${y - st2}" ${st}/>`;
  if (exits.includes('S')) g += `<line x1="${x + mid}" y1="${y + s}" x2="${x + mid}" y2="${y + s + st2}" ${st}/>`;
  if (exits.includes('W')) g += `<line x1="${x}" y1="${y + mid}" x2="${x - st2}" y2="${y + mid}" ${st}/>`;
  if (exits.includes('E')) g += `<line x1="${x + s}" y1="${y + mid}" x2="${x + s + st2}" y2="${y + mid}" ${st}/>`;
  return g;
}

const keyOf = (exits) => [...exits].sort().join('');

export default {
  id: 'utvonal',
  name: 'Útvonal-építés',
  hint: 'melyik darab hiányzik?',
  build(rng, level, opts = {}) {
    /* A bonyolultság a hiányzó elemek számával nő (3 / 6 / 9), és ezzel
       együtt hosszabb az út is — nem az történik, hogy minden elem hiányzik. */
    const n = [6, 8, 10][level - 1];
    const wantHoles = [3, 6, 9][level - 1];
    const wig = level === 1 ? 1 : 2; // nagyobb szinten kanyargósabb az ösvény

    /* Tisztán ortogonális, önmagát nem metsző út: oszloponként jobbra lép,
       majd az adott oszlopban függőlegesen. Így egy cella sem ismétlődik. */
    let r = rng.int(n);
    const path = [{ r, c: 0 }];
    for (let c = 0; c < n; c++) {
      if (c > 0) path.push({ r, c });
      const delta = rng.int(wig * 2 + 1) - wig;
      const target = Math.max(0, Math.min(n - 1, r + delta));
      const step = Math.sign(target - r);
      while (r !== target) { r += step; path.push({ r, c }); }
    }

    const onPath = new Set(path.map((p) => `${p.r},${p.c}`));
    const exitOf = (r, c) => {
      const e = [];
      if (onPath.has(`${r - 1},${c}`)) e.push('N');
      if (onPath.has(`${r + 1},${c}`)) e.push('S');
      if (onPath.has(`${r},${c - 1}`)) e.push('W');
      if (onPath.has(`${r},${c + 1}`)) e.push('E');
      return e;
    };

    /* Lyukak: lehetőleg KÜLÖNBÖZŐ kivezetés-mintával (kanyarok is jöhetnek,
       nem csak egyenes szakaszok), hogy a darabbankban mindegyik egyszer
       szerepeljen; ha elfogynak a változatok, ismétlődés is megengedett. */
    const cand = rng.shuffle(path.filter((p, i) => i > 0 && i < path.length - 1));
    const usedKeys = new Set();
    const holeCells = [];
    for (const p of cand) {
      if (holeCells.length >= wantHoles) break;
      const k = keyOf(exitOf(p.r, p.c));
      if (exitOf(p.r, p.c).length < 2 || usedKeys.has(k)) continue;
      usedKeys.add(k);
      holeCells.push(p);
    }
    for (const p of cand) {
      if (holeCells.length >= wantHoles) break;
      if (holeCells.includes(p) || exitOf(p.r, p.c).length < 2) continue;
      holeCells.push(p);
    }
    // maradjon látható útszakasz: legfeljebb az út 60%-a legyen lyuk
    const holes = Math.min(holeCells.length, Math.max(2, Math.floor(path.length * 0.6)));
    holeCells.length = holes;
    const holeKeys = holeCells.map((p) => keyOf(exitOf(p.r, p.c)));

    // darabbank: a helyes darabok egyszer + zavarók (kanonikus keyOf-sorrendben, így nem duplikálódik pl. NE/EN)
    const bank = [...new Set(holeKeys)];
    const distract = ['ENS', 'ENSW', 'EN', 'SW'].filter((k) => !bank.includes(k));
    while (bank.length < holes + 2 && distract.length) bank.push(distract.shift());
    // a darabok SORSZÁMMAL vannak jelölve (a számbeíró ezt kezeli)
    const bankOrder = rng.shuffle(bank.map((k, i) => ({ key: k, i })));
    const numberByKey = new Map();
    bankOrder.forEach((b, idx) => numberByKey.set(b.key, idx + 1));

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
          const pieceNo = numberByKey.get(hk);
          if (answers) {
            s += text(x + cell / 2, y + cell / 2, String(pieceNo ?? '?'), { size: cell * 0.5, weight: 600, fill: opts.color ? '#c2402a' : '#14181a' });
          } else {
            s += text(x + cell / 2, y + cell * 0.3, '?', { size: cell * 0.38, fill: '#c9a227' });
            s += rect(x + cell * 0.24, y + cell * 0.56, cell * 0.52, cell * 0.32, {
              stroke: '#c9a227', width: 1.4, rx: 3, fill: '#ffffff',
              extra: ` data-blank="1" data-v="${pieceNo ?? ''}"`,
            });
          }
        } else {
          const px = x + 4, py = y + 4, ps = cell - 8;
          s += `<rect x="${px}" y="${py}" width="${ps}" height="${ps}" rx="${ps * 0.14}" fill="#ffffff" stroke="#14181a" stroke-width="3"/>`;
          /* A csempék 8 px-re vannak egymástól (4 px behúzás oldalanként):
             a csonk pontosan a rést hidalja át, nem lóg a szomszédba. */
          const mid = ps / 2, stub = 8;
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
      /* A bank a darabok számához igazodik: 11 darab is elférjen egy sorban. */
      const pieces = bankOrder.length;
      const ps = pieces > 8 ? 46 : 52;
      const gapX = pieces > 1 ? Math.max(10, Math.min(34, (W - 240 - pieces * ps) / (pieces - 1))) : 34;
      const startX = 200;
      bankOrder.forEach((b, i) => {
        const x = startX + i * (ps + gapX);
        s += piece(x, by - 20, ps, b.key, { stub: Math.min(14, gapX / 2) });
        s += text(x + ps / 2, by + 54, String(i + 1), { size: 17, weight: 600 });
      });
      s += text(60, H - 22, 'Írd a kérdőjeles mező négyzetébe a hozzá illő darab sorszámát!', { size: 15, anchor: 'start', fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { holeKeys, path, bank: bankOrder.map((b, i) => ({ key: b.key, number: i + 1 })) },
      title: 'Útvonal-építés',
      instruction: 'Az ösvény balról indul és a csillaghoz vezet, de néhány darabja hiányzik. Keresd meg a darabbankban a hozzá illőt, és írd a sorszámát a mezőbe!',
      weight: 1,
      body,
    };
  },
};
