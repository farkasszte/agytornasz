/* Közigazgatás (Magyarország megyéi és járásai): 3 játékmód a magyarorszagjatek.hu mintájára.
   - Megye (település alapján): 4 településnév alapján kiválasztani a megyét
   - Megye térkép: a térképen kiemelt megyék nevét kiválasztani
   - Járás térkép: a térképen kiemelt járások nevét kiválasztani
   Adatforrások: OpenStreetMap, KSH / Praxisterkep, geoHungary. */

import { HU_BOX, HU_COUNTIES } from '../data/hu-map.js';
import { HU_DISTRICTS, HU_COUNTY_SETTLEMENTS } from '../data/hu-admin.js';
import { mapBaseSVG } from './vakterkep.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = ['A', 'B', 'C', 'D'];
const PIN_COLORS = ['#c2402a', '#1f4fbf', '#157a43'];

const COUNTY_CENTERS = {
  Baranya: [309, 552],
  'Bács-Kiskun': [482, 437],
  'Békés': [722, 401],
  'Borsod-Abaúj-Zemplén': [716, 84],
  'Csongrád-Csanád': [608, 468],
  'Fejér': [357, 315],
  'Győr-Moson-Sopron': [172, 204],
  'Hajdú-Bihar': [788, 242],
  Heves: [601, 173],
  'Komárom-Esztergom': [324, 212],
  'Nógrád': [503, 130],
  Pest: [495, 282],
  Somogy: [221, 463],
  'Szabolcs-Szatmár-Bereg': [880, 128],
  'Jász-Nagykun-Szolnok': [635, 287],
  Tolna: [357, 450],
  Vas: [94, 311],
  'Veszprém': [226, 316],
  Zala: [115, 411],
};

const COUNTY_MAP = new Map(HU_COUNTIES.filter((c) => c.name !== 'Budapest').map((c) => {
  const [cx, cy] = COUNTY_CENTERS[c.name];
  return [c.name, { name: c.name, d: c.d, cx, cy }];
}));

const COUNTIES = [...COUNTY_MAP.values()];

const DISTRICTS = HU_DISTRICTS.map(([name, county, pop, cx, cy, area, d]) => ({
  name, county, pop, cx, cy, area, d,
}));

const SETTLEMENTS = HU_COUNTY_SETTLEMENTS.map(([county, gt, lt]) => ({ county, gt, lt }));

function bwPatterns() {
  return `<defs>`
    + `<pattern id="kz-bw-0" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">`
    + `<line x1="0" y1="0" x2="0" y2="8" stroke="#2c3333" stroke-width="2.2"/></pattern>`
    + `<pattern id="kz-bw-1" width="9" height="9" patternUnits="userSpaceOnUse">`
    + `<circle cx="4.5" cy="4.5" r="1.9" fill="#2c3333"/></pattern>`
    + `<pattern id="kz-bw-2" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">`
    + `<line x1="0" y1="0" x2="0" y2="8" stroke="#2c3333" stroke-width="1.6"/>`
    + `<line x1="0" y1="0" x2="8" y2="0" stroke="#2c3333" stroke-width="1.6"/></pattern>`
    + `</defs>`;
}

function pickSpacedGeo(rng, pool, count, minSvgDist) {
  const shuffled = rng.shuffle(pool);
  for (const relax of [1, 0.75, 0.5, 0.25, 0]) {
    const req = minSvgDist * relax;
    const picked = [];
    for (const item of shuffled) {
      if (picked.every((p) => Math.hypot(p.cx - item.cx, p.cy - item.cy) >= req)) {
        picked.push(item);
        if (picked.length === count) return picked;
      }
    }
  }
  return shuffled.slice(0, count);
}

function pickDistractors(rng, target, allItems, level, keyFn) {
  const tKey = keyFn(target);
  const others = allItems.filter((x) => keyFn(x) !== tKey);
  if (level === 3) {
    // Nehéz szinten a közeli területek közül választunk megtévesztőket
    const near = [...others]
      .sort((a, b) => Math.hypot(a.cx - target.cx, a.cy - target.cy) - Math.hypot(b.cx - target.cx, b.cy - target.cy))
      .slice(0, 7);
    return rng.shuffle(near).slice(0, 3);
  }
  if (level === 1) {
    // Könnyű szinten távolabbi térségekből jönnek a hibás opciók
    const far = [...others]
      .sort((a, b) => Math.hypot(b.cx - target.cx, b.cy - target.cy) - Math.hypot(a.cx - target.cx, a.cy - target.cy))
      .slice(0, 12);
    return rng.shuffle(far).slice(0, 3);
  }
  return rng.shuffle(others).slice(0, 3);
}

function badgeOffset(cx, cy, tx, ty, scale) {
  const mx = tx + cx * scale;
  const my = ty + cy * scale;
  const centerMapX = tx + (HU_BOX.w * scale) / 2;
  const centerMapY = ty + (HU_BOX.h * scale) / 2;
  const dx = mx < centerMapX ? 22 : -22;
  const dy = my < centerMapY ? 20 : -20;
  return { mx, my, bx: mx + dx, by: my + dy };
}

function buildMegyeNev(rng, level, layer, isColor) {
  const chosenCounties = rng.shuffle(SETTLEMENTS).slice(0, 3);

  const questions = chosenCounties.map((entry, qi) => {
    const clean = (arr) => arr.filter((name) => name !== entry.county);
    let pool;
    if (level === 1) {
      pool = clean(entry.gt);
    } else if (level === 3) {
      pool = clean(entry.lt);
    } else {
      pool = clean([...entry.gt, ...entry.lt]);
    }
    const clues = rng.shuffle(pool).slice(0, 4);
    const tCounty = COUNTY_MAP.get(entry.county);
    const wrongs = pickDistractors(rng, tCounty, COUNTIES, level, (c) => c.name).map((c) => c.name);
    const choices = rng.shuffle([entry.county, ...wrongs]);
    return {
      county: entry.county,
      geoCounty: tCounty,
      clues,
      choices,
      ansIdx: choices.indexOf(entry.county),
      pin: qi + 1,
    };
  });

  const geo = { tx: 10, ty: 108, scale: 0.50 };
  const mapX = (c) => geo.tx + c.cx * geo.scale;
  const mapY = (c) => geo.ty + c.cy * geo.scale;

  const body = (answers) => {
    let s = isColor ? '' : bwPatterns();
    s += mapBaseSVG(layer, isColor, geo);

    if (answers) {
      s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      questions.forEach((q, qi) => {
        const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
        const fill = isColor ? col : `url(#kz-bw-${qi % 3})`;
        s += `<path d="${q.geoCounty.d}" fill="${fill}" fill-opacity="${isColor ? '0.38' : '0.65'}" stroke="${col}" stroke-width="${(3 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
      });
      s += '</g>';

      questions.forEach((q, qi) => {
        const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
        const cx = mapX(q.geoCounty), cy = mapY(q.geoCounty);
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="12" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
        s += text(cx, cy + 0.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      });
    } else {
      s += rect(18, 468, 484, 58, { fill: '#f7f8f3', stroke: '#cfd5cd', width: 1.2, rx: 8 });
      s += text(260, 489, 'Segítségül használd a vaktérképet!', { size: 13.5, weight: 700, fill: '#14181a' });
      s += text(260, 509, 'Olvasd el a 4 település nevét, majd válaszd ki a megfelelő megyét.', { size: 12.5, fill: '#59625f' });
    }

    const rx = 528, rw = 460;
    questions.forEach((q, qi) => {
      const y0 = 20 + qi * 198;
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 186, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
      s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      s += text(rx + 42, y0 + 22.5, 'Melyik megye települései?', { size: 14.5, weight: 700, fill: '#14181a', anchor: 'start' });

      // 4 település két sorban egy kiemelt dobozban
      s += rect(rx + 12, y0 + 40, rw - 24, 48, { fill: '#f2f4ee', stroke: '#dce1d8', width: 1, rx: 7 });
      s += text(rx + 24, y0 + 55, `• ${q.clues[0]}    • ${q.clues[1]}`, { size: 13, weight: 700, fill: '#14181a', anchor: 'start' });
      s += text(rx + 24, y0 + 75, `• ${q.clues[2]}    • ${q.clues[3]}`, { size: 13, weight: 700, fill: '#14181a', anchor: 'start' });

      // 2×2-es megyeválasztó gombok
      const bw = 212, bh = 36;
      q.choices.forEach((ch, ci) => {
        const colIdx = ci % 2, rowIdx = Math.floor(ci / 2);
        const bx = rx + 12 + colIdx * (bw + 12);
        const by = y0 + 98 + rowIdx * 42;
        const isAns = ci === q.ansIdx;
        const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
        const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
        const sw = answers && isAns ? 2.2 : 1.2;
        const txtCol = answers && isAns ? '#157a43' : '#14181a';
        s += rect(bx, by, bw, bh, {
          fill, stroke, width: sw, rx: 6,
          extra: answers ? '' : ` data-vk-choice="${qi}" data-ci="${ci}" data-ans="${isAns ? 1 : 0}"`,
        });
        s += text(bx + 11, by + 18.5, `${LETTERS[ci]}) ${ch}`, {
          size: 12.5, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
          extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
        });
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap, KSH / Praxisterkep · Melyik megyéhez tartozik a négy felsorolt település?', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'megye-nev', layer, questions },
    title: 'Vaktérkép (közigazgatás) — Megye (település alapján)',
    instruction: level === 1
      ? 'Melyik megyében található a négy 1000 főnél népesebb település? Válaszd ki a megfelelő megyét!'
      : level === 2
        ? 'Melyik megyéhez tartozik a négy megadott település? Válassz a négy lehetőség közül!'
        : 'Melyik megye kis lélekszámú (1000 fő alatti) településeit soroltuk fel? Válassz a négy lehetőség közül!',
    body,
  };
}

function buildMegyeTerkep(rng, level, layer, isColor) {
  const minDist = level === 3 ? 110 : 185;
  const targets = pickSpacedGeo(rng, COUNTIES, 3, minDist);

  const questions = targets.map((t, qi) => {
    const wrongs = pickDistractors(rng, t, COUNTIES, level, (c) => c.name).map((c) => c.name);
    const choices = rng.shuffle([t.name, ...wrongs]);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
  });

  const geo = { tx: 10, ty: 82, scale: 0.64 };
  const mapX = (c) => geo.tx + c.cx * geo.scale;
  const mapY = (c) => geo.ty + c.cy * geo.scale;

  const body = (answers) => {
    let s = isColor ? '' : bwPatterns();
    s += mapBaseSVG(layer, isColor, geo);

    // Kiemelt megyék színezése / mintázása
    s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const fill = isColor ? col : `url(#kz-bw-${qi % 3})`;
      s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.38' : '0.68'}" stroke="${col}" stroke-width="${(3.2 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
    });
    s += '</g>';

    // Számozott jelvények
    questions.forEach((q, qi) => {
      const cx = mapX(q.target), cy = mapY(q.target);
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.4"/>`;
      s += text(cx, cy + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });
      if (answers) {
        s += rect(cx - 64, cy + 16, 128, 20, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 26, q.target.name, { size: 12, weight: 700, fill: col });
      }
    });

    const rx = 668, rw = 318;
    questions.forEach((q, qi) => {
      const y0 = 22 + qi * 196;
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 184, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
      s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      s += text(rx + 42, y0 + 22.5, 'Melyik megye látható?', { size: 14.5, weight: 700, fill: '#14181a', anchor: 'start' });

      q.choices.forEach((ch, ci) => {
        const by = y0 + 44 + ci * 33;
        const isAns = ci === q.ansIdx;
        const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
        const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
        const sw = answers && isAns ? 2.2 : 1.2;
        const txtCol = answers && isAns ? '#157a43' : '#14181a';
        s += rect(rx + 12, by, rw - 24, 28, {
          fill, stroke, width: sw, rx: 6,
          extra: answers ? '' : ` data-vk-choice="${qi}" data-ci="${ci}" data-ans="${isAns ? 1 : 0}"`,
        });
        s += text(rx + 23, by + 14.5, `${LETTERS[ci]}) ${ch}`, {
          size: 13, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
          extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
        });
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap / geoHungary · Nevezd meg a térképen kiemelt megyéket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'megye-terkep', layer, questions },
    title: 'Vaktérkép (közigazgatás) — Megye térkép',
    instruction: 'Melyik megye látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes megyenevet!',
    body,
  };
}

function buildJarasTerkep(rng, level, layer, isColor) {
  let pool;
  if (level === 1) {
    pool = DISTRICTS.filter((d) => d.pop >= 45000 || d.area >= 2400);
  } else if (level === 2) {
    pool = DISTRICTS.filter((d) => d.pop >= 25000 || d.area >= 1500);
  } else {
    pool = DISTRICTS;
  }

  const targets = pickSpacedGeo(rng, pool, 3, 180);

  const questions = targets.map((t, qi) => {
    const wrongs = pickDistractors(rng, t, pool, level, (d) => d.name).map((d) => d.name);
    const choices = rng.shuffle([t.name, ...wrongs]);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
  });

  const geo = { tx: 10, ty: 82, scale: 0.64 };

  const body = (answers) => {
    let s = isColor ? '' : bwPatterns();
    s += mapBaseSVG(layer, isColor, geo);

    // Kiemelt járások színezése / mintázása
    s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const fill = isColor ? col : `url(#kz-bw-${qi % 3})`;
      s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.68' : '0.82'}" stroke="${col}" stroke-width="${(3.2 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
    });
    s += '</g>';

    // Kis járásoknál kivezetett jelvény, hogy ne takarja ki magát a területet
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const isSmall = q.target.area < 1500;
      const { mx, my, bx, by } = badgeOffset(q.target.cx, q.target.cy, geo.tx, geo.ty, geo.scale);
      const px = isSmall ? bx : mx;
      const py = isSmall ? by : my;

      if (isSmall) {
        s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="10.5" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="3 2"/>`;
        s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${col}" stroke-width="2"/>`;
      }
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="12.5" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
      s += text(px, py + 0.5, String(q.pin), { size: 13.5, weight: 700, fill: '#ffffff' });

      if (answers) {
        s += rect(px - 62, py + 15, 124, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(px, py + 25, `${q.target.name} járás`, { size: 12, weight: 700, fill: col });
      }
    });

    const rx = 668, rw = 318;
    questions.forEach((q, qi) => {
      const y0 = 22 + qi * 196;
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 184, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
      s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      s += text(rx + 42, y0 + 22.5, 'Melyik járás ez?', { size: 14.5, weight: 700, fill: '#14181a', anchor: 'start' });

      q.choices.forEach((ch, ci) => {
        const by = y0 + 44 + ci * 33;
        const isAns = ci === q.ansIdx;
        const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
        const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
        const sw = answers && isAns ? 2.2 : 1.2;
        const txtCol = answers && isAns ? '#157a43' : '#14181a';
        s += rect(rx + 12, by, rw - 24, 28, {
          fill, stroke, width: sw, rx: 6,
          extra: answers ? '' : ` data-vk-choice="${qi}" data-ci="${ci}" data-ans="${isAns ? 1 : 0}"`,
        });
        s += text(rx + 23, by + 14.5, `${LETTERS[ci]}) ${ch} járás`, {
          size: 13, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
          extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
        });
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap, KSH / Praxisterkep · Melyik járás látható kiemelten a térképen?', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'jaras-terkep', layer, questions },
    title: 'Vaktérkép (közigazgatás) — Járás térkép',
    instruction: level === 1
      ? 'Melyik nagyobb magyarországi járás látható kiemelten a térképen? Válassz a négy-négy lehetőség közül!'
      : level === 2
        ? 'Melyik járás látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!'
        : 'Melyik járás látható kiemelten a térképen? Válaszd ki a pontos járást a szomszédos térségek közül!',
    body,
  };
}

export default {
  id: 'kozigazgatas',
  name: 'Vaktérkép (közigazgatás)',
  hint: 'megyék és járások',
  build(rng, level, opts = {}) {
    const reqMode = ['megye-nev', 'megye-terkep', 'jaras-terkep', 'mix'].includes(opts.kozigazgatasMode)
      ? opts.kozigazgatasMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['megye-nev', 'megye-terkep', 'jaras-terkep'][(opts.index || 0) % 3]
      : reqMode;
    const layer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(opts.kozigazgatasLayer)
      ? opts.kozigazgatasLayer
      : 'teljes';
    const isColor = opts.color !== false;

    const built = mode === 'megye-nev'
      ? buildMegyeNev(rng, level, layer, isColor)
      : mode === 'megye-terkep'
        ? buildMegyeTerkep(rng, level, layer, isColor)
        : buildJarasTerkep(rng, level, layer, isColor);

    return {
      ...built,
      kind: 'kozigazgatas',
      weight: 1,
    };
  },
};
