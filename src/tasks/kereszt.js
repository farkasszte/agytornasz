/* Számkeresztrejtvény: egy vízszintes és egy függőleges számsor keresztezi
   egymást; a sorok összege adott, a számjegyek 1–9 közöttiek és nem
   ismétlődnek. A generátor ellenőrzi, hogy a megoldás egyedi legyen. */

import { svgWrap, text, rect, line } from '../svg.js';

const W = 1000, H = 640;

const perms = (len, prefix = []) => {
  if (prefix.length === len) return [prefix];
  const out = [];
  for (let d = 1; d <= 9; d++) if (!prefix.includes(d)) out.push(...perms(len, [...prefix, d]));
  return out;
};

/* a hosszonkénti sorozatok egyszer számolódnak (9P4 = 3024) */
const SEQ = new Map();
const seqs = (len) => {
  if (!SEQ.has(len)) SEQ.set(len, perms(len));
  return SEQ.get(len);
};

/* hány megoldás van a megadott összegekkel és előre kitöltött cellákkal */
export function solutions(vSum, hSum, vLen, hLen, fixedV, fixedH, vi, hi) {
  const ok = (seq, fixed) => fixed.every((f) => seq[f.idx] === f.val);
  let n = 0;
  for (const v of seqs(vLen)) {
    if (v.reduce((a, b) => a + b, 0) !== vSum) continue;
    if (!ok(v, fixedV)) continue;
    for (const h of seqs(hLen)) {
      if (h[hi] !== v[vi]) continue;
      if (h.reduce((a, b) => a + b, 0) !== hSum) continue;
      if (!ok(h, fixedH)) continue;
      n++;
      if (n > 1) return n;
    }
  }
  return n;
}

export default {
  id: 'kereszt',
  name: 'Számkereszt',
  hint: 'összegek találkoznak',
  build(rng, level, opts = {}) {
    const vLen = [3, 3, 4][level - 1];
    const hLen = [3, 4, 4][level - 1];
    const vi = level === 1 ? 1 : 1; // a kereszteződés a függőleges 2. cellája
    const hi = 1;

    /* A megoldást addig adjuk meg cellánként, amíg egyedivé nem válik —
       így a rejtvény kitalálható, de nem triviális. */
    let v = null, h = null, vSum = 0, hSum = 0, fixedV = [], fixedH = [];
    for (let attempt = 0; attempt < 40 && !v; attempt++) {
      const dv = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, vLen);
      // a vízszintes a megosztott számjegy NÉLKÜL sorsol, azt beszúrjuk
      const rest = rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== dv[vi])).slice(0, hLen - 1);
      const dh = [...rest];
      dh.splice(hi, 0, dv[vi]);
      if (new Set(dh).size !== hLen) continue;
      const vs = dv.reduce((a, b) => a + b, 0);
      const hs = dh.reduce((a, b) => a + b, 0);
      const vf = [], hf = [];
      // a jelölteket megkeverjük, hogy ne mindig a bal szélső cellák legyenek megadva
      const vCand = rng.shuffle([...Array(vLen).keys()].filter((i) => i !== vi));
      const hCand = rng.shuffle([...Array(hLen).keys()].filter((i) => i !== hi));
      let guard = 0;
      while (solutions(vs, hs, vLen, hLen, vf, hf, vi, hi) > 1 && guard++ < 10) {
        if (guard % 2 === 1 && vCand.length) { const i = vCand.shift(); vf.push({ idx: i, val: dv[i] }); }
        else if (hCand.length) { const i = hCand.shift(); hf.push({ idx: i, val: dh[i] }); }
        else if (vCand.length) { const i = vCand.shift(); vf.push({ idx: i, val: dv[i] }); }
        else break;
      }
      if (solutions(vs, hs, vLen, hLen, vf, hf, vi, hi) === 1) {
        v = dv; h = dh; vSum = vs; hSum = hs; fixedV = vf; fixedH = hf;
      }
    }
    if (!v) {
      // biztonsági háló: kézzel ellenőrzött, egyedi példa a méretnek megfelelően
      v = [3, 5, 2, 7].slice(0, vLen);
      // a vízszintes a megosztott számjegyet nem tartalmazhatja máshol
      const pool = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => d !== v[vi]);
      h = pool.slice(0, hLen - 1);
      h.splice(hi, 0, v[vi]);
      vSum = v.reduce((a, b) => a + b, 0);
      hSum = h.reduce((a, b) => a + b, 0);
      fixedV = [{ idx: 0, val: v[0] }];
      fixedH = [{ idx: 0, val: h[0] }];
      // a háló is egyedi legyen: cellánként adjunk meg, amíg az nem lesz
      let guard = 0;
      while (solutions(vSum, hSum, vLen, hLen, fixedV, fixedH, vi, hi) > 1 && guard++ < 10) {
        const vi2 = [0, 1, 2, 3].find((i) => i < vLen && i !== vi && !fixedV.some((f) => f.idx === i));
        const hi2 = [0, 1, 2, 3].find((i) => i < hLen && i !== hi && !fixedH.some((f) => f.idx === i));
        if (guard % 2 === 1 && vi2 != null) fixedV.push({ idx: vi2, val: v[vi2] });
        else if (hi2 != null) fixedH.push({ idx: hi2, val: h[hi2] });
        else break;
      }
    }

    const cell = 76;
    const gx = W / 2 - (hLen * cell) / 2;
    const gy = 200;

    const body = (answers) => {
      let s = '';
      // a kereszteződés cellája a függőleges vi., a vízszintes hi. indexénél
      const crossCol = gx + hi * cell;
      const crossRow = gy + (vi - 0) * cell; // a függőleges felső cellájától
      const vTop = crossRow - vi * cell;

      // cellák
      const isGivenV = new Set(fixedV.map((f) => f.idx));
      const isGivenH = new Set(fixedH.map((f) => f.idx));
      const blank = (x, y, val) => rect(x, y, cell, cell, {
        stroke: '#14181a', width: 2, fill: '#ffffff',
        extra: answers ? '' : ` data-blank="1" data-v="${val}"`,
      });
      for (let i = 0; i < vLen; i++) {
        const x = crossCol, y = vTop + i * cell;
        s += isGivenV.has(i) ? rect(x, y, cell, cell, { stroke: '#14181a', width: 2, fill: '#ffffff' }) : blank(x, y, v[i]);
        if (isGivenV.has(i) || answers) {
          s += text(x + cell / 2, y + cell / 2, String(v[i]), {
            size: 34, weight: 600,
            fill: answers && !isGivenV.has(i) ? (opts.color ? '#c2402a' : '#14181a') : '#14181a',
          });
        }
      }
      for (let i = 0; i < hLen; i++) {
        if (i === hi) continue; // a kereszteződést már kirajzoltuk
        const x = gx + i * cell, y = crossRow;
        s += isGivenH.has(i) ? rect(x, y, cell, cell, { stroke: '#14181a', width: 2, fill: '#ffffff' }) : blank(x, y, h[i]);
        if (isGivenH.has(i) || answers) {
          s += text(x + cell / 2, y + cell / 2, String(h[i]), {
            size: 34, weight: 600,
            fill: answers && !isGivenH.has(i) ? (opts.color ? '#c2402a' : '#14181a') : '#14181a',
          });
        }
      }
      /* A kereszteződés soha nem előre kitöltött cella: a feladatlapon üres
         marad, csak a megoldókulcson jelenik meg a számjegy. */
      s += blank(crossCol, crossRow, v[vi]);
      if (answers) {
        s += text(crossCol + cell / 2, crossRow + cell / 2, String(v[vi]), {
          size: 34, weight: 600, fill: opts.color ? '#c2402a' : '#14181a',
        });
      }

      // összegek
      s += text(crossCol + cell / 2, vTop - 26, `= ${vSum}`, { size: 22, weight: 600, fill: '#3b4344' });
      s += line(crossCol + 6, vTop - 10, crossCol + cell - 6, vTop - 10, '#3b4344', 2);
      s += text(gx - 26, crossRow + cell / 2, `${hSum} =`, { size: 22, weight: 600, fill: '#3b4344', anchor: 'end' });
      s += line(gx - 10, crossRow + 6, gx - 10, crossRow + cell - 6, '#3b4344', 2);

      s += text(W / 2, H - 60, 'Minden sor összege adott. A számjegyek 1 és 9 között vannak, és egy sorban nem ismétlődnek.', { size: 15, fill: '#59625f' });
      s += text(W / 2, H - 30, 'Töltsd ki a hiányzó számjegyeket!', { size: 15, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { v, h, vSum, hSum, vi, hi, vLen, hLen, fixedV, fixedH },
      title: 'Számkereszt',
      instruction: 'A vízszintes és a függőleges sor keresztezi egymást. Mindkét sor összege adott; a számjegyek 1–9 közöttiek, és nem ismétlődnek.',
      weight: 1,
      body,
    };
  },
};
