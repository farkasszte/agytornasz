const KINDS = {
  1: ['add', 'sub', 'double', 'triple'],
  2: ['add', 'sub', 'double', 'triple', 'alt', 'steps'],
  3: ['add', 'sub', 'double', 'triple', 'alt', 'steps', 'square', 'fib'],
};

function series(rng, kind) {
  const vals = [];
  if (kind === 'add') {
    const a = rng.range(2, 12), d = rng.range(2, 9);
    for (let i = 0; i < 5; i++) vals.push(a + d * i);
  } else if (kind === 'sub') {
    const d = rng.range(2, 8), a = d * 5 + rng.range(2, 9);
    for (let i = 0; i < 5; i++) vals.push(a - d * i);
  } else if (kind === 'double') {
    const a = rng.range(1, 5);
    for (let i = 0; i < 5; i++) vals.push(a * 2 ** i);
  } else if (kind === 'triple') {
    const a = rng.range(1, 3);
    for (let i = 0; i < 5; i++) vals.push(a * 3 ** i);
  } else if (kind === 'alt') {
    // a két lépés nem lehet azonos, különben sima számtani sorozat lenne
    const a = rng.range(2, 9), d1 = rng.range(2, 6);
    let d2 = rng.range(2, 6);
    while (d2 === d1) d2 = rng.range(2, 6);
    let v = a;
    for (let i = 0; i < 6; i++) { vals.push(v); v += i % 2 === 0 ? d1 : d2; }
  } else if (kind === 'steps') {
    // növekvő lépésköz: 6 érték, így 4 látszik — 3 számból a szabály
    // többértelmű lenne (bármelyik három pont illeszkedik egy másodfokúra)
    const a = rng.range(1, 8), d = rng.range(1, 3);
    let v = a;
    for (let i = 0; i < 6; i++) { vals.push(v); v += d + i; }
  } else if (kind === 'square') {
    const k = rng.range(2, 6);
    for (let i = 0; i < 5; i++) vals.push((k + i) ** 2);
  } else if (kind === 'fib') {
    let a = rng.range(1, 4), b = rng.range(2, 6);
    vals.push(a, b);
    for (let i = 0; i < 4; i++) { const c = a + b; vals.push(c); a = b; b = c; }
  }
  return vals;
}

export default {
  id: 'sorozat',
  name: 'Számsorozatok',
  hint: 'mi jön a következő helyre?',
  build(rng, level) {
    const rowsCount = [8, 10, 12][level - 1];
    const order = rng.shuffle([...KINDS[level], ...KINDS[level]]);
    const rows = [];
    const seen = new Set();
    for (let i = 0; i < rowsCount; i++) {
      // ne ismétlődjön ugyanaz a sorozat egy lapon
      let vals = series(rng, order[i % order.length]);
      for (let t = 0; t < 12 && seen.has(vals.join(',')); t++) {
        vals = series(rng, order[i % order.length]);
      }
      seen.add(vals.join(','));
      rows.push(vals);
    }

    const body = (answers) => {
      const html = rows
        .map((vals, idx) => {
          const blanks = 2;
          const shown = vals.slice(0, vals.length - blanks);
          const hidden = vals.slice(vals.length - blanks);
          const parts = [];
          shown.forEach((v) => parts.push(`<span class="seq__val">${v}</span>`));
          hidden.forEach((v, i) => parts.push(`<span class="seq__blank" data-row="${idx}" data-i="${i}" data-v="${v}">${answers ? v : ''}</span>`));
          return `<div class="seq__row"><span class="seq__idx">${idx + 1}.</span>${parts.join('<span class="seq__sep">,</span>')}</div>`;
        })
        .join('');
      return `<div class="fill seq">${html}</div>`;
    };

    return {
      title: 'Számsorozatok',
      instruction: 'Találd ki a szabályt, és írd a vonalakra a hiányzó két számot! A sorozat ugyanazzal a szabállyal folytatódik.',
      weight: 1,
      body,
    };
  },
};
