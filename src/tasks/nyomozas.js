/* Logikai párosító („Kié micsoda?”): adott néhány rövid nyom, amelyekből
   kizárásos következtetéssel egyértelműen kideríthető, kihez melyik
   tulajdonság tartozik. A generátor visszalépéses kereséssel ellenőrzi,
   hogy pontosan egyetlen érvényes párosítás létezzen. */

import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const PEOPLE = ['Anna', 'Bence', 'Csilla', 'Dávid', 'Emese', 'Gábor'];

function az(word) {
  return /^[aáeéiíoóöőuúüű]/i.test(word) ? `az ${word}` : `a ${word}`;
}

function azNum(idx) {
  return idx === 0 || idx === 4 ? `az ${idx + 1}.` : `a ${idx + 1}.`;
}

function cap(s) {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/* Kategóriák rövid, jól olvasható címkékkel és ragozott mondatrészekkel,
   hogy minden generált magyar mondat hibátlanul hangozzon. */
const CATEGORIES = [
  {
    id: 'szin',
    label: 'Szín',
    role: 'a kedvenc színe',
    values: ['Piros', 'Kék', 'Zöld', 'Sárga', 'Lila'],
    eqPerson: (p, v) => `${p} kedvenc színe ${az(v.toLowerCase())}.`,
    neqPerson: (p, v) => `${p} kedvenc színe nem ${az(v.toLowerCase())}.`,
    eqHouse: (h, v) => `${cap(azNum(h))} ház színe ${v.toLowerCase()}.`,
    neqHouse: (h, v) => `${cap(azNum(h))} ház nem ${v.toLowerCase()}.`,
    who: (v) => `akinek ${v.toLowerCase()} a színe`,
    whoHouse: (v) => `aki ${az(v.toLowerCase())} házban lakik`,
    aki: (v) => `akinek ${v.toLowerCase()} a háza`,
    has: (v) => `háza színe ${v.toLowerCase()}`,
    notHas: (v) => `háza nem ${v.toLowerCase()}`,
  },
  {
    id: 'allat',
    label: 'Állat',
    role: 'az állata',
    values: ['Kutya', 'Cica', 'Nyuszi', 'Hörcsög', 'Teknős'],
    eqPerson: (p, v) => `${p} állata ${az(v.toLowerCase())}.`,
    neqPerson: (p, v) => `${p} állata nem ${az(v.toLowerCase())}.`,
    eqHouse: (h, v) => `${cap(azNum(h))} házban él ${az(v.toLowerCase())}.`,
    neqHouse: (h, v) => `Nem ${azNum(h)} házban él ${az(v.toLowerCase())}.`,
    who: (v) => `akinek ${v.toLowerCase()} az állata`,
    whoHouse: (v) => `akinek ${v.toLowerCase()} az állata`,
    aki: (v) => `akinek ${v.toLowerCase()} az állata`,
    has: (v) => `állata ${az(v.toLowerCase())}`,
    notHas: (v) => `állata nem ${az(v.toLowerCase())}`,
  },
  {
    id: 'gyumolcs',
    label: 'Gyümölcs',
    role: 'a kedvenc gyümölcse',
    values: ['Alma', 'Körte', 'Banán', 'Eper', 'Szilva'],
    eqPerson: (p, v) => `${p} kedvenc gyümölcse ${az(v.toLowerCase())}.`,
    neqPerson: (p, v) => `${p} kedvenc gyümölcse nem ${az(v.toLowerCase())}.`,
    eqHouse: (h, v) => `${cap(azNum(h))} ház lakójának kedvence ${az(v.toLowerCase())}.`,
    neqHouse: (h, v) => `${cap(azNum(h))} ház lakójának kedvence nem ${az(v.toLowerCase())}.`,
    who: (v) => `akinek ${v.toLowerCase()} a gyümölcse`,
    whoHouse: (v) => `akinek ${v.toLowerCase()} a gyümölcse`,
    aki: (v) => `akinek ${v.toLowerCase()} a gyümölcse`,
    has: (v) => `kedvenc gyümölcse ${az(v.toLowerCase())}`,
    notHas: (v) => `kedvenc gyümölcse nem ${az(v.toLowerCase())}`,
  },
  {
    id: 'hangszer',
    label: 'Hangszer',
    role: 'a hangszere',
    values: ['Gitár', 'Zongora', 'Fuvola', 'Hegedű', 'Dob'],
    eqPerson: (p, v) => `${p} hangszere ${az(v.toLowerCase())}.`,
    neqPerson: (p, v) => `${p} hangszere nem ${az(v.toLowerCase())}.`,
    eqHouse: (h, v) => `${cap(azNum(h))} házból szól ${az(v.toLowerCase())}.`,
    neqHouse: (h, v) => `Nem ${azNum(h)} házból szól ${az(v.toLowerCase())}.`,
    who: (v) => `akinek ${v.toLowerCase()} a hangszere`,
    whoHouse: (v) => `akinek ${v.toLowerCase()} a hangszere`,
    aki: (v) => `akinek ${v.toLowerCase()} a hangszere`,
    has: (v) => `hangszere ${az(v.toLowerCase())}`,
    notHas: (v) => `hangszere nem ${az(v.toLowerCase())}`,
  },
  {
    id: 'sport',
    label: 'Sport',
    role: 'a kedvenc sportja',
    values: ['Foci', 'Úszás', 'Tenisz', 'Sakk', 'Kosár'],
    eqPerson: (p, v) => `${p} sportja ${az(v.toLowerCase())}.`,
    neqPerson: (p, v) => `${p} sportja nem ${az(v.toLowerCase())}.`,
    eqHouse: (h, v) => `${cap(azNum(h))} ház lakója ${az(v.toLowerCase())} kedvelője.`,
    neqHouse: (h, v) => `${cap(azNum(h))} ház lakójának sportja nem ${az(v.toLowerCase())}.`,
    who: (v) => `akinek ${v.toLowerCase()} a sportja`,
    whoHouse: (v) => `akinek ${v.toLowerCase()} a sportja`,
    aki: (v) => `akinek ${v.toLowerCase()} a sportja`,
    has: (v) => `sportja ${az(v.toLowerCase())}`,
    notHas: (v) => `sportja nem ${az(v.toLowerCase())}`,
  },
];

const PERSON_CAT = {
  id: 'lako',
  label: 'Lakó',
  role: 'a lakó',
  eqHouse: (h, v) => `${v} ${azNum(h)} házban lakik.`,
  neqHouse: (h, v) => `${v} nem ${azNum(h)} házban lakik.`,
  whoHouse: (v) => v,
  aki: (v) => `${v} házától`,
  isName: true,
};

function permutations(n) {
  const res = [];
  const used = Array(n).fill(false);
  const cur = [];
  const rec = () => {
    if (cur.length === n) { res.push([...cur]); return; }
    for (let i = 0; i < n; i++) {
      if (used[i]) continue;
      used[i] = true;
      cur.push(i);
      rec();
      used[i] = false;
      cur.pop();
    }
  };
  rec();
  return res;
}

const PERMS = { 3: permutations(3), 4: permutations(4) };

function colOf(perm, val) {
  return perm.indexOf(val);
}

function clueSatisfied(assign, n, cl) {
  switch (cl.op) {
    case 'eq': return assign[cl.cat][cl.col] === cl.val;
    case 'neq': return assign[cl.cat][cl.col] !== cl.val;
    case 'link': return colOf(assign[cl.c1], cl.v1) === colOf(assign[cl.c2], cl.v2);
    case 'nlink': return colOf(assign[cl.c1], cl.v1) !== colOf(assign[cl.c2], cl.v2);
    case 'leftOf': return colOf(assign[cl.c1], cl.v1) + 1 === colOf(assign[cl.c2], cl.v2);
    case 'adj': return Math.abs(colOf(assign[cl.c1], cl.v1) - colOf(assign[cl.c2], cl.v2)) === 1;
    case 'edge': {
      const idx = colOf(assign[cl.cat], cl.val);
      return idx === 0 || idx === n - 1;
    }
    default: return true;
  }
}

function clueMaxCat(cl) {
  if (cl.op === 'eq' || cl.op === 'neq' || cl.op === 'edge') return cl.cat;
  return Math.max(cl.c1, cl.c2);
}

/* Hány megoldás elégíti ki a nyomokat (legfeljebb limit-ig számol). */
export function solvePairing(n, catsCount, clues, limit = 2) {
  const perms = PERMS[n] || permutations(n);
  const byDepth = Array.from({ length: catsCount }, () => []);
  for (const cl of clues) byDepth[clueMaxCat(cl)].push(cl);

  const assign = Array(catsCount);
  let count = 0;

  const rec = (depth) => {
    if (count >= limit) return;
    if (depth === catsCount) { count++; return; }
    const checks = byDepth[depth];
    for (let i = 0; i < perms.length; i++) {
      assign[depth] = perms[i];
      let ok = true;
      for (let j = 0; j < checks.length; j++) {
        if (!clueSatisfied(assign, n, checks[j])) { ok = false; break; }
      }
      if (ok) rec(depth + 1);
      if (count >= limit) return;
    }
  };
  rec(0);
  return count;
}

function formatClue(cl, cats, cols, houseMode) {
  if (cl.op === 'eq') {
    return houseMode
      ? cats[cl.cat].eqHouse(cl.col, cats[cl.cat].values[cl.val])
      : cats[cl.cat].eqPerson(cols[cl.col], cats[cl.cat].values[cl.val]);
  }
  if (cl.op === 'neq') {
    return houseMode
      ? cats[cl.cat].neqHouse(cl.col, cats[cl.cat].values[cl.val])
      : cats[cl.cat].neqPerson(cols[cl.col], cats[cl.cat].values[cl.val]);
  }
  if (cl.op === 'edge') {
    return `${cap(cat1Name(cats[cl.cat], cats[cl.cat].values[cl.val]))} a két szélső ház egyikében lakik.`;
  }
  const cat1 = cats[cl.c1], cat2 = cats[cl.c2];
  const v1 = cat1.values[cl.v1], v2 = cat2.values[cl.v2];
  if (cl.op === 'link') {
    if (cat1.isName) return `${v1} ${cat2.has(v2)}.`;
    if (cat2.isName) return `${v2} ${cat1.has(v1)}.`;
    return `${cap(houseMode ? cat1.whoHouse(v1) : cat1.who(v1))}, annak ${v2.toLowerCase()} ${cat2.role}.`;
  }
  if (cl.op === 'nlink') {
    if (cat1.isName) return `${v1} ${cat2.notHas(v2)}.`;
    if (cat2.isName) return `${v2} ${cat1.notHas(v1)}.`;
    return `${cap(houseMode ? cat1.whoHouse(v1) : cat1.who(v1))}, annak nem ${v2.toLowerCase()} ${cat2.role}.`;
  }
  if (cl.op === 'adj') {
    return `${cap(cat1.whoHouse(v1))} és ${cat2.whoHouse(v2)} közvetlen szomszédok.`;
  }
  if (cl.op === 'leftOf') {
    if (cat2.isName) {
      return `${cap(cat1.whoHouse(v1))} közvetlenül balra lakik ${cat2.aki(v2)}.`;
    }
    return `${cap(cat1.whoHouse(v1))} közvetlenül balra lakik attól, ${cat2.aki(v2)}.`;
  }
  return '';
}

function cat1Name(cat, val) {
  return cat.isName ? val : cat.whoHouse(val);
}

function buildCandidates(n, cats, sol, houseMode) {
  const pool = [];
  const k = cats.length;
  for (let c = 0; c < k; c++) {
    for (let col = 0; col < n; col++) {
      const trueV = sol[c][col];
      pool.push({ op: 'eq', cat: c, col, val: trueV, weight: houseMode ? 1.5 : 1 });
      for (let v = 0; v < n; v++) {
        if (v !== trueV) pool.push({ op: 'neq', cat: c, col, val: v, weight: 1.2 });
      }
    }
  }
  for (let c1 = 0; c1 < k; c1++) {
    for (let c2 = c1 + 1; c2 < k; c2++) {
      for (let col = 0; col < n; col++) {
        const v1 = sol[c1][col], v2 = sol[c2][col];
        pool.push({ op: 'link', c1, v1, c2, v2, weight: 2.0 });
        for (let other = 0; other < n; other++) {
          if (other !== col) {
            pool.push({ op: 'nlink', c1, v1, c2, v2: sol[c2][other], weight: 1.1 });
          }
        }
      }
    }
  }
  if (houseMode) {
    for (let c = 0; c < k; c++) {
      pool.push({ op: 'edge', cat: c, val: sol[c][0], weight: 1.9 });
      pool.push({ op: 'edge', cat: c, val: sol[c][n - 1], weight: 1.9 });
    }
    for (let c1 = 0; c1 < k; c1++) {
      for (let c2 = 0; c2 < k; c2++) {
        for (let col = 0; col < n - 1; col++) {
          if (c1 === c2 && col > 0) continue;
          const v1 = sol[c1][col], v2 = sol[c2][col + 1];
          pool.push({ op: 'leftOf', c1, v1, c2, v2, weight: 2.3 });
          if (c1 <= c2) pool.push({ op: 'adj', c1, v1, c2, v2, weight: 1.8 });
        }
      }
    }
  }
  return pool;
}

function generateInstance(rng, level) {
  const houseMode = level === 3;
  const n = level === 1 ? 3 : 4;
  const catsCount = level === 3 ? 3 : 2;
  const people = rng.shuffle(PEOPLE).slice(0, n);
  const pickedCats = rng.shuffle(CATEGORIES).slice(0, level === 3 ? 2 : 2);
  const cats = houseMode
    ? [{ ...PERSON_CAT, values: people }, ...pickedCats.map((c) => ({ ...c, values: rng.shuffle(c.values).slice(0, n) }))]
    : pickedCats.map((c) => ({ ...c, values: rng.shuffle(c.values).slice(0, n) }));
  const cols = houseMode ? Array.from({ length: n }, (_, i) => `${i + 1}. ház`) : people;

  const perms = PERMS[n];
  for (let attempt = 0; attempt < 50; attempt++) {
    const sol = Array.from({ length: catsCount }, () => [...rng.pick(perms)]);
    const candidates = rng.shuffle(buildCandidates(n, cats, sol, houseMode))
      .filter((cl) => formatClue(cl, cats, cols, houseMode).length <= 74);
    candidates.sort((a, b) => b.weight - a.weight + (rng.next() - 0.5) * 1.4);

    // Lépésenkénti mohó kiválasztás: mindig a megoldásteret legjobban szűkítő nyomot keressük
    const chosen = [];
    const usedClues = new Set();
    let curCount = 20000;
    const minClues = level === 1 ? 3 : level === 2 ? 4 : 5;
    const maxClues = level === 1 ? 5 : level === 2 ? 6 : 7;
    const maxEq = level === 1 ? 1 : level === 2 ? 2 : 3;

    for (let step = 0; step < maxClues && (curCount > 1 || chosen.length < minClues); step++) {
      const eqUsed = chosen.filter((x) => x.op === 'eq').length;
      const limitChecks = curCount <= 800 ? candidates.length : 36;
      let best = null, bestSols = curCount, bestScore = -1e9;
      let checked = 0;
      for (let idx = 0; idx < candidates.length && checked < limitChecks; idx++) {
        if (usedClues.has(idx)) continue;
        const cl = candidates[idx];
        if (cl.op === 'eq' && eqUsed >= maxEq) continue;
        checked++;
        const sols = solvePairing(n, catsCount, [...chosen, cl], curCount + 1);
        if (sols <= 0 || sols >= curCount) continue;
        const score = (curCount - sols) * (0.7 + cl.weight * 0.3);
        if (score > bestScore) { bestScore = score; best = idx; bestSols = sols; }
      }
      if (best === null) break;
      usedClues.add(best);
      chosen.push(candidates[best]);
      curCount = bestSols;
      if (curCount === 1 && chosen.length >= minClues) break;
    }

    if (solvePairing(n, catsCount, chosen, 2) !== 1) continue;

    // Felesleges nyomok kiszűrése, de legalább minClues megtartása
    for (let i = chosen.length - 1; i >= 0 && chosen.length > minClues; i--) {
      const reduced = chosen.filter((_, j) => j !== i);
      if (solvePairing(n, catsCount, reduced, 2) === 1) chosen.splice(i, 1);
    }

    const clueTexts = chosen.map((cl) => formatClue(cl, cats, cols, houseMode));
    if (clueTexts.some((t) => !t)) continue;
    return { n, catsCount, houseMode, cols, cats, sol, clues: chosen, clueTexts };
  }
  throw new Error('nyomozas: nem sikerult egyertelmu feladvanyt kesziteni');
}

export default {
  id: 'nyomozas',
  name: 'Kié micsoda?',
  hint: 'logikai párosítás nyomok alapján',
  build(rng, level, opts = {}) {
    const data = generateInstance(rng, level);
    const { n, catsCount, cols, cats, sol, clues, clueTexts } = data;

    const body = (answers) => {
      let s = '';

      // 1. Nyomok doboza felül
      const cardX = 36, cardY = 14, cardW = W - 72;
      const rowH = clueTexts.length <= 4 ? 42 : clueTexts.length <= 6 ? 35 : 31;
      const cardH = 36 + clueTexts.length * rowH + 12;
      s += rect(cardX, cardY, cardW, cardH, { fill: '#f8f9f5', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += text(cardX + 20, cardY + 22, 'Nyomok:', { size: 17, weight: 700, fill: '#14181a', anchor: 'start' });
      clueTexts.forEach((line, idx) => {
        const cy = cardY + 48 + idx * rowH;
        s += `<circle cx="${cardX + 30}" cy="${cy}" r="11" fill="#e8ece4" stroke="#b8c0b4" stroke-width="1"/>`;
        s += text(cardX + 30, cy, `${idx + 1}`, { size: 13, weight: 700, fill: '#2a3230' });
        s += text(cardX + 52, cy, line, { size: clueTexts.length <= 6 ? 17 : 16, weight: 500, fill: '#14181a', anchor: 'start' });
      });

      // 2. Választábla középen
      const labelW = 148;
      const colW = n === 3 ? 210 : 186;
      const tableW = labelW + n * colW;
      const tx = (W - tableW) / 2;
      const headH = 46;
      const cellH = catsCount === 2 ? 76 : 64;
      const ty = cardY + cardH + 18;

      // Oszlopfejlécek (személyek vagy házak)
      s += rect(tx, ty, labelW, headH, { fill: '#eef1eb', stroke: '#b8c0b4', width: 1.4, rx: 6 });
      s += text(tx + labelW / 2, ty + headH / 2, data.houseMode ? 'Házsor' : 'Név', { size: 16, weight: 700, fill: '#59625f' });
      cols.forEach((colName, c) => {
        const cx = tx + labelW + c * colW;
        s += rect(cx, ty, colW, headH, { fill: '#eef1eb', stroke: '#b8c0b4', width: 1.4, rx: 6 });
        s += text(cx + colW / 2, ty + headH / 2, colName, { size: 19, weight: 700, fill: '#14181a' });
      });

      // Kategóriasorok + kitölthető cellák
      cats.forEach((cat, r) => {
        const ry = ty + headH + r * cellH;
        s += rect(tx, ry, labelW, cellH, { fill: '#f3f5f0', stroke: '#b8c0b4', width: 1.4, rx: 6 });
        s += text(tx + labelW / 2, ry + cellH / 2, cat.label, { size: 17, weight: 700, fill: '#2a3230' });

        for (let c = 0; c < n; c++) {
          const cx = tx + labelW + c * colW;
          const ansText = cat.values[sol[r][c]];
          const optsAttr = cat.values.join('|');
          if (answers) {
            s += rect(cx + 3, ry + 3, colW - 6, cellH - 6, { fill: '#fffdf3', stroke: '#c9a227', width: 1.8, rx: 6 });
            s += text(cx + colW / 2, ry + cellH / 2, ansText, {
              size: 19, weight: 700, fill: opts.color ? '#c2402a' : '#14181a',
            });
          } else {
            s += rect(cx + 3, ry + 3, colW - 6, cellH - 6, {
              fill: '#fffdf3', stroke: '#c9a227', width: 1.8, rx: 6,
              extra: ` data-pz-cell="${r},${c}" data-ans="${ansText}" data-opts="${optsAttr}"`,
            });
            s += text(cx + colW / 2, ry + cellH / 2, '?', {
              size: 26, weight: 600, fill: '#c9a227',
              extra: ` data-pz-val="${r},${c}" pointer-events="none"`,
            });
          }
        }
      });

      // 3. Választható elemek listája a tábla alatt (hogy papíron is megoldható legyen)
      const legendY = ty + headH + catsCount * cellH + 26;
      const lines = cats.map((cat) => `${cat.label}: ${cat.values.join(' · ')}`);
      if (lines.length <= 2) {
        s += text(W / 2, legendY + 4, lines.join('    |    '), { size: 15, weight: 500, fill: '#454e4b' });
      } else {
        s += text(W / 2, legendY - 2, `${lines[0]}    |    ${lines[1]}`, { size: 15, weight: 500, fill: '#454e4b' });
        s += text(W / 2, legendY + 22, lines[2], { size: 15, weight: 500, fill: '#454e4b' });
      }

      s += text(W / 2, H - 18, 'Keresd ki a nyomok alapján, mi hová tartozik! (Kitöltés módban kattintással léptetheted a válaszokat)', { size: 14, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { n, catsCount, clues, sol },
      title: 'Kié micsoda?',
      instruction: 'Olvasd el a nyomokat, és töltsd ki a táblázatot úgy, hogy minden feltétel teljesüljön!',
      weight: 1,
      body,
    };
  },
};
