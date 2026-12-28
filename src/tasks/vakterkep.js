/* Országos vaktérkép (Magyarország): 3 játékmód a magyarorszagjatek.hu mintájára.
   - Település választós: a térképen jelölt pontokhoz a 4 névből kiválasztani a megfelelőt
   - Hol van?: megadott települések helyét bejelölni ≤ 20 km pontossággal
   - Hiányzó település: a térképen jelölt pontok közül kitalálni, melyik név maradt ki
   Adatforrások: OpenStreetMap / geoHungary, Natural Earth, KSH / Wikidata. */

import { HU_BOX, HU_BORDER, HU_COUNTIES, HU_RIVERS, HU_LAKES, HU_CITIES } from '../data/hu-map.js';
import { svgWrap, text, rect, esc } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = ['A', 'B', 'C', 'D'];

export const CITIES = HU_CITIES.map(([name, x, y, lat, lon, pop, cap, county]) => ({
  name, x, y, lat, lon, pop, cap, county,
}));

export function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function tierPool(level) {
  if (level === 1) return CITIES.filter((c) => c.cap === 1);
  if (level === 2) return CITIES.filter((c) => c.pop >= 20000 || c.cap === 1);
  return CITIES;
}

function pickSpaced(rng, pool, count, minKm, preferCap = false) {
  const ordered = preferCap
    ? [...rng.shuffle(pool.filter((c) => c.cap)), ...rng.shuffle(pool.filter((c) => !c.cap))]
    : rng.shuffle(pool);

  for (const relax of [1, 0.75, 0.5, 0.25]) {
    const req = minKm * relax;
    const picked = [];
    for (const c of ordered) {
      if (picked.every((p) => haversineKm(p.lat, p.lon, c.lat, c.lon) >= req)) {
        picked.push(c);
        if (picked.length === count) return picked;
      }
    }
  }
  return ordered.slice(0, count);
}

export function mapBaseSVG(layer, isColor, { tx, ty, scale }) {
  const showCounties = layer === 'teljes' || layer === 'megyek';
  const showWater = layer === 'teljes' || layer === 'vizek';
  const landFill = isColor ? '#f8f9f3' : '#ffffff';
  const countyStroke = isColor ? '#bcc3b8' : '#c7ccc4';
  const waterCol = isColor ? '#4a7fb5' : '#68716d';
  const lakeFill = isColor ? '#cfe4f7' : '#e6e9e4';

  let s = `<g transform="translate(${tx} ${ty}) scale(${scale})">`;
  s += `<path d="${HU_BORDER}" fill="${landFill}" stroke="none"/>`;
  if (showCounties) {
    for (const co of HU_COUNTIES) {
      s += `<path d="${co.d}" fill="none" stroke="${countyStroke}" stroke-width="${(1.1 / scale).toFixed(2)}" stroke-linejoin="round"/>`;
    }
  }
  if (showWater) {
    for (const r of HU_RIVERS) {
      s += `<path d="${r}" fill="none" stroke="${waterCol}" stroke-width="${(2.1 / scale).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.88"/>`;
    }
    for (const lk of HU_LAKES) {
      s += `<path d="${lk}" fill="${lakeFill}" stroke="${waterCol}" stroke-width="${(1.3 / scale).toFixed(2)}" stroke-linejoin="round"/>`;
    }
  }
  s += `<path d="${HU_BORDER}" fill="none" stroke="#14181a" stroke-width="${(2.5 / scale).toFixed(2)}" stroke-linejoin="round"/>`;
  s += '</g>';

  // 100 km méretarány-skála a térkép bal alsó sarka alatt
  const degLon100 = 100 / (111.32 * HU_BOX.cosLat);
  const px100 = (degLon100 / (HU_BOX.maxLon - HU_BOX.minLon)) * HU_BOX.w * scale;
  const sx = tx + 8;
  const sy = ty + HU_BOX.h * scale + 20;
  s += `<line x1="${sx}" y1="${sy}" x2="${(sx + px100).toFixed(1)}" y2="${sy}" stroke="#454e4b" stroke-width="2"/>`;
  s += `<line x1="${sx}" y1="${sy - 4}" x2="${sx}" y2="${sy + 4}" stroke="#454e4b" stroke-width="2"/>`;
  s += `<line x1="${(sx + px100).toFixed(1)}" y1="${sy - 4}" x2="${(sx + px100).toFixed(1)}" y2="${sy + 4}" stroke="#454e4b" stroke-width="2"/>`;
  s += text(sx + px100 / 2, sy - 11, '100 km', { size: 12, weight: 600, fill: '#454e4b' });
  return s;
}

const PIN_COLORS = ['#c2402a', '#1f4fbf', '#157a43'];

function buildValasztos(rng, level, layer, isColor) {
  const pool = tierPool(level);
  const targets = pickSpaced(rng, pool, 3, 62, level === 1);
  const targetNames = new Set(targets.map((t) => t.name));
  const distractorPool = rng.shuffle(pool.filter((c) => !targetNames.has(c.name)));

  let dCursor = 0;
  const questions = targets.map((t, i) => {
    const wrongs = [];
    while (wrongs.length < 3) {
      wrongs.push(distractorPool[dCursor % distractorPool.length]);
      dCursor++;
    }
    const choices = rng.shuffle([t, ...wrongs]).map((c) => c.name);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: i + 1 };
  });

  const geo = { tx: 16, ty: 44, scale: 0.67 };
  const mapX = (c) => geo.tx + c.x * geo.scale;
  const mapY = (c) => geo.ty + c.y * geo.scale;

  const body = (answers) => {
    let s = mapBaseSVG(layer, isColor, geo);

    // 3 számozott jelölő tű a térképen
    questions.forEach((q, qi) => {
      const cx = mapX(q.target);
      const cy = mapY(q.target);
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.4"/>`;
      s += text(cx, cy + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });
      if (answers) {
        s += rect(cx - 54, cy + 16, 108, 20, { fill: '#ffffff', fillOpacity: '0.92', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 26, q.target.name, { size: 12.5, weight: 700, fill: col });
      }
    });

    // Jobb oldali 3 kérdéskártya, kártyánként 4 válaszgombbal
    const rx = 708, rw = 278;
    questions.forEach((q, qi) => {
      const y0 = 26 + qi * 194;
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 180, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.4, rx: 10 });
      s += `<circle cx="${rx + 22}" cy="${y0 + 22}" r="11.5" fill="${col}"/>`;
      s += text(rx + 22, y0 + 22.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      s += text(rx + 42, y0 + 22.5, 'Melyik település ez?', { size: 14.5, weight: 700, fill: '#14181a', anchor: 'start' });

      q.choices.forEach((ch, ci) => {
        const by = y0 + 44 + ci * 32;
        const isAns = ci === q.ansIdx;
        const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
        const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
        const sw = answers && isAns ? 2.2 : 1.2;
        const txtCol = answers && isAns ? '#157a43' : '#14181a';
        s += rect(rx + 12, by, rw - 24, 27, {
          fill, stroke, width: sw, rx: 6,
          extra: answers ? '' : ` data-vk-choice="${qi}" data-ci="${ci}" data-ans="${isAns ? 1 : 0}"`,
        });
        s += text(rx + 24, by + 13.5, `${LETTERS[ci]}) ${ch}`, {
          size: 13.5, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
          extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
        });
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap / geoHungary, Natural Earth, KSH · Karikázd be vagy válaszd ki a térképen jelölt településeket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'valasztos', layer, questions },
    title: 'Vaktérkép (országos) — Település választós',
    instruction: level === 1
      ? 'Mely megyeszékhelyek láthatók a térképen megjelölve? Válaszd ki a négy lehetőség közül a helyeset!'
      : level === 2
        ? 'Mely 20 ezer fő feletti városok láthatók a térképen? Válassz a négy-négy lehetőség közül!'
        : 'Mely magyarországi városok láthatók a térképen megjelölve? Válassz a négy-négy lehetőség közül!',
    body,
  };
}

function buildHolVan(rng, level, layer, isColor) {
  const pool = tierPool(level);
  const targets = pickSpaced(rng, pool, 3, 65, level === 1);
  const geo = { tx: 14, ty: 44, scale: 0.74 };
  const mapX = (c) => geo.tx + c.x * geo.scale;
  const mapY = (c) => geo.ty + c.y * geo.scale;
  // 20 km sugarú kör SVG-egységben
  const degLon20 = 20 / (111.32 * HU_BOX.cosLat);
  const r20 = (degLon20 / (HU_BOX.maxLon - HU_BOX.minLon)) * HU_BOX.w * geo.scale;

  const body = (answers) => {
    let s = mapBaseSVG(layer, isColor, geo);

    // Kattintható térképfelület a „Hol van?” módhoz
    if (!answers) {
      s += rect(geo.tx, geo.ty, HU_BOX.w * geo.scale, HU_BOX.h * geo.scale, {
        fill: 'transparent', stroke: 'none',
        extra: ` data-vk-map="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="${r20.toFixed(2)}" data-minlon="${HU_BOX.minLon}" data-maxlon="${HU_BOX.maxLon}" data-minlat="${HU_BOX.minLat}" data-maxlat="${HU_BOX.maxLat}" data-boxw="${HU_BOX.w}" data-boxh="${HU_BOX.h}"`,
      });
    }

    if (answers) {
      targets.forEach((t, i) => {
        const cx = mapX(t), cy = mapY(t);
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r20.toFixed(1)}" fill="${col}" fill-opacity="0.12" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(cx, cy + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
        s += rect(cx - 52, cy + 13, 104, 19, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 22.5, t.name, { size: 12, weight: 700, fill: col });
      });
    }

    // Jobb oldali 3 megkeresendő település-kártya
    const rx = 772, rw = 214;
    s += text(rx + rw / 2, 46, 'Jelöld a térképen!', { size: 15, weight: 700, fill: '#14181a' });
    s += text(rx + rw / 2, 66, 'Eltérés legfeljebb 20 km', { size: 12.5, fill: '#59625f' });

    targets.forEach((t, i) => {
      const y0 = 92 + i * 144;
      const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 126, {
        fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.5, rx: 10,
        extra: answers ? '' : ` data-vk-target="${i}" data-name="${esc(t.name)}" data-lat="${t.lat}" data-lon="${t.lon}" data-x="${mapX(t).toFixed(1)}" data-y="${mapY(t).toFixed(1)}"`,
      });
      s += `<circle cx="${rx + 24}" cy="${y0 + 28}" r="13" fill="${col}"/>`;
      s += text(rx + 24, y0 + 28.5, String(i + 1), { size: 14, weight: 700, fill: '#ffffff' });
      s += text(rx + 46, y0 + 29, t.name, { size: 15.5, weight: 700, fill: '#14181a', anchor: 'start' });
      s += text(rx + 18, y0 + 62, t.county, { size: 12.5, fill: '#59625f', anchor: 'start' });
      s += text(rx + 18, y0 + 96, answers ? `✓ ${t.lat.toFixed(2)}° É, ${t.lon.toFixed(2)}° K` : 'Kattints vagy rajzolj a helyére', {
        size: 12, fill: answers ? col : '#68716d', anchor: 'start',
        extra: ` data-vk-status="${i}" pointer-events="none"`,
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap / geoHungary, Natural Earth, KSH · Jelöld a települések helyét a vaktérképen (20 km-es sugár)!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', layer, targets },
    title: 'Vaktérkép (országos) — Hol van?',
    instruction: 'Keresd meg és jelöld be a vaktérképen a megadott települések helyét (legfeljebb 20 km eltéréssel)!',
    body,
  };
}

function buildHianyzo(rng, level, layer, isColor) {
  const pool = tierPool(level);
  const dotCount = level === 1 ? 8 : 10;
  const shown = pickSpaced(rng, pool, dotCount, 38, level === 1);
  const shownSet = new Set(shown.map((c) => c.name));

  // A hiányzó település legyen jól elkülöníthető a jelölt pontoktól (>= 35 km)
  const missCandidates = rng.shuffle(pool.filter((c) => !shownSet.has(c.name)))
    .sort((a, b) => {
      const da = Math.min(...shown.map((s) => haversineKm(s.lat, s.lon, a.lat, a.lon)));
      const db = Math.min(...shown.map((s) => haversineKm(s.lat, s.lon, b.lat, b.lon)));
      return db - da;
    });
  const missing = missCandidates[0];
  // A 3 hibás opció viszont SZEREPEL a térképen lévő pontok között
  const presentChoices = rng.shuffle(shown).slice(0, 3);
  const choices = rng.shuffle([missing, ...presentChoices]).map((c) => c.name);
  const ansIdx = choices.indexOf(missing.name);

  const geo = { tx: 16, ty: 44, scale: 0.69 };
  const mapX = (c) => geo.tx + c.x * geo.scale;
  const mapY = (c) => geo.ty + c.y * geo.scale;

  const body = (answers) => {
    let s = mapBaseSVG(layer, isColor, geo);

    shown.forEach((c) => {
      const cx = mapX(c), cy = mapY(c);
      const isChoice = presentChoices.some((p) => p.name === c.name);
      const dotCol = isColor ? '#1f4fbf' : '#14181a';
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="6.8" fill="${dotCol}" stroke="#ffffff" stroke-width="2"/>`;
      if (answers && isChoice) {
        s += rect(cx - 50, cy + 10, 100, 18, { fill: '#ffffff', fillOpacity: '0.92', stroke: '#8c948f', width: 1, rx: 3 });
        s += text(cx, cy + 19, c.name, { size: 12, weight: 600, fill: '#3b4344' });
      }
    });

    if (answers) {
      const mx = mapX(missing), my = mapY(missing);
      const missCol = isColor ? '#c2402a' : '#14181a';
      s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="11" fill="none" stroke="${missCol}" stroke-width="2.6" stroke-dasharray="3 2.5"/>`;
      s += rect(mx - 54, my + 13, 108, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: missCol, width: 1.4, rx: 4 });
      s += text(mx, my + 23, missing.name, { size: 12.5, weight: 700, fill: missCol });
    }

    const rx = 724, rw = 262;
    s += rect(rx, 80, rw, 360, { fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.5, rx: 10 });
    s += text(rx + rw / 2, 118, 'Melyik település', { size: 17, weight: 700, fill: '#14181a' });
    s += text(rx + rw / 2, 141, 'NEM szerepel a térképen?', { size: 16, weight: 700, fill: '#14181a' });
    s += text(rx + rw / 2, 168, `${dotCount} település pontja látható jelölve`, { size: 12.5, fill: '#59625f' });

    choices.forEach((ch, ci) => {
      const by = 196 + ci * 56;
      const isAns = ci === ansIdx;
      const fill = answers && isAns ? '#e7f5eb' : '#ffffff';
      const stroke = answers && isAns ? '#157a43' : '#cfd5cd';
      const sw = answers && isAns ? 2.4 : 1.3;
      const txtCol = answers && isAns ? '#157a43' : '#14181a';
      s += rect(rx + 16, by, rw - 32, 42, {
        fill, stroke, width: sw, rx: 8,
        extra: answers ? '' : ` data-vk-miss="${ci}" data-ans="${isAns ? 1 : 0}"`,
      });
      s += text(rx + 32, by + 21, `${LETTERS[ci]}) ${ch}`, {
        size: 15.5, weight: answers && isAns ? 700 : 600, fill: txtCol, anchor: 'start',
        extra: ` pointer-events="none" data-vk-miss-label="${ci}"`,
      });
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap / geoHungary, Natural Earth, KSH · Keresd meg, melyik város pontja hiányzik a vaktérképről!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'hianyzo', layer, shown, missing, choices, ansIdx },
    title: 'Vaktérkép (országos) — Hiányzó település',
    instruction: 'A térképen több település helyét pontok jelölik. Válaszd ki azt az egy nevet, amelyik NEM látható a térképen!',
    body,
  };
}

export default {
  id: 'vakterkep',
  name: 'Vaktérkép (országos)',
  hint: 'Magyarország 3 játékmódban',
  build(rng, level, opts = {}) {
    const reqMode = ['valasztos', 'holvan', 'hianyzo', 'mix'].includes(opts.vakterkepMode)
      ? opts.vakterkepMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['valasztos', 'holvan', 'hianyzo'][(opts.index || 0) % 3]
      : reqMode;
    const layer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(opts.vakterkepLayer)
      ? opts.vakterkepLayer
      : 'teljes';
    const isColor = opts.color !== false;

    const built = mode === 'holvan'
      ? buildHolVan(rng, level, layer, isColor)
      : mode === 'hianyzo'
        ? buildHianyzo(rng, level, layer, isColor)
        : buildValasztos(rng, level, layer, isColor);

    return {
      ...built,
      kind: 'vakterkep',
      weight: 1,
    };
  },
};
