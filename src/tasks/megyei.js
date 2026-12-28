/* Megyei vaktérkép: a választott megye nagyított vaktérképén 2 játékmód
   (magyarorszagjatek.hu kvid=1516, 1536 mintájára):
   - Település választós: a megye térképén jelölt 3 pont közül kitalálni a településnevet
   - Hol van?: a megadott 3 megyei település helyét bejelölni ≤ 20 km eltéréssel
   Adatforrások: OpenStreetMap, KSH / Praxisterkep, geoHungary. */

import { HU_BOX, HU_BORDER, HU_COUNTIES, HU_RIVERS, HU_LAKES } from '../data/hu-map.js';
import { HU_DISTRICTS, HU_COUNTY_POINTS } from '../data/hu-admin.js';
import { haversineKm } from './vakterkep.js';
import { svgWrap, text, rect, esc } from '../svg.js';

const W = 1000, H = 640;
const LETTERS = ['A', 'B', 'C', 'D'];
const PIN_COLORS = ['#c2402a', '#1f4fbf', '#157a43'];

function toLatLon(x, y) {
  return {
    lon: HU_BOX.minLon + (x / HU_BOX.w) * (HU_BOX.maxLon - HU_BOX.minLon),
    lat: HU_BOX.maxLat - (y / HU_BOX.h) * (HU_BOX.maxLat - HU_BOX.minLat),
  };
}

function outerBBox(d) {
  const outer = d.split('Z')[0];
  const pts = outer.match(/-?[\d.]+/g) || [];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < pts.length; i += 2) {
    const x = Number(pts[i]), y = Number(pts[i + 1]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

const COUNTY_GEO = new Map(
  HU_COUNTIES.filter((c) => c.name !== 'Budapest').map((c) => [
    c.name,
    { name: c.name, d: c.d, bb: outerBBox(c.d) },
  ])
);

const COUNTY_SETTLEMENTS = new Map(
  HU_COUNTY_POINTS.map(([county, list]) => [
    county,
    list.map(([name, pop, x, y]) => {
      const { lat, lon } = toLatLon(x, y);
      return { name, pop, x, y, lat, lon, county };
    }),
  ])
);

export const COUNTY_NAMES = [...COUNTY_GEO.keys()].sort((a, b) => a.localeCompare(b, 'hu-HU'));

function countyTierPool(county, level) {
  const all = COUNTY_SETTLEMENTS.get(county) || [];
  if (level === 1) {
    const ge5 = all.filter((s) => s.pop >= 5000);
    return ge5.length >= 8 ? ge5 : all.slice(0, Math.min(8, all.length));
  }
  if (level === 2) {
    const ge15 = all.filter((s) => s.pop >= 1500);
    return ge15.length >= 16 ? ge15 : all.slice(0, Math.min(16, all.length));
  }
  const lt5 = all.filter((s) => s.pop > 0 && s.pop < 5000);
  return lt5.length >= 8 ? lt5 : all;
}

function pickSpaced(rng, pool, count, minKm) {
  const ordered = rng.shuffle(pool);
  for (const relax of [1, 0.75, 0.5, 0.25, 0.1, 0]) {
    const req = minKm * relax;
    const picked = [];
    for (const s of ordered) {
      if (picked.every((p) => haversineKm(p.lat, p.lon, s.lat, s.lon) >= req)) {
        picked.push(s);
        if (picked.length === count) return picked;
      }
    }
  }
  return ordered.slice(0, count);
}

function computeViewport(countyGeo, vp) {
  const { bb } = countyGeo;
  const padX = Math.max(8, bb.w * 0.11);
  const padY = Math.max(8, bb.h * 0.11);
  const scale = Math.min(vp.w / (bb.w + 2 * padX), vp.h / (bb.h + 2 * padY));
  const tx = vp.x + (vp.w - bb.w * scale) / 2 - bb.minX * scale;
  const ty = vp.y + (vp.h - bb.h * scale) / 2 - bb.minY * scale;
  return { tx, ty, scale };
}

function zoomedCountySVG(countyGeo, layer, isColor, vp, clipId) {
  const geo = computeViewport(countyGeo, vp);
  const { tx, ty, scale } = geo;
  const showNeighbors = layer === 'teljes' || layer === 'megyek';
  const showWater = layer === 'teljes' || layer === 'vizek';
  const bgOutside = isColor ? '#eef1eb' : '#f4f5f2';
  const otherHuFill = isColor ? '#e5e9e1' : '#ebebeb';
  const countyFill = isColor ? '#fcfdf9' : '#ffffff';
  const neighborStroke = isColor ? '#bcc3b8' : '#c6cbc4';
  const districtStroke = isColor ? '#c5ccc2' : '#cfd4cd';
  const waterCol = isColor ? '#4a7fb5' : '#68716d';
  const lakeFill = isColor ? '#cfe4f7' : '#e6e9e4';

  let s = `<defs><clipPath id="${clipId}"><rect x="${vp.x}" y="${vp.y}" width="${vp.w}" height="${vp.h}" rx="10"/></clipPath></defs>`;
  s += `<g clip-path="url(#${clipId})">`;
  s += rect(vp.x, vp.y, vp.w, vp.h, { fill: bgOutside, stroke: 'none' });
  s += `<g transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${scale.toFixed(4)})">`;

  if (showNeighbors) {
    s += `<path d="${HU_BORDER}" fill="${otherHuFill}" stroke="none"/>`;
    for (const co of HU_COUNTIES) {
      if (co.name === countyGeo.name) continue;
      s += `<path d="${co.d}" fill="${co.name === 'Budapest' ? (isColor ? '#dfe4dc' : '#e3e6e0') : 'none'}" stroke="${neighborStroke}" stroke-width="${(1.1 / scale).toFixed(2)}" stroke-linejoin="round"/>`;
    }
  }

  // Kiemelt célmegye alapkitöltése
  s += `<path d="${countyGeo.d}" fill="${countyFill}" stroke="none"/>`;

  // Megyén belüli járáshatárok (halvány kontextus a teljes / megyehatáros nézetben)
  if (showNeighbors) {
    for (const dist of HU_DISTRICTS) {
      if (dist[1] !== countyGeo.name) continue;
      s += `<path d="${dist[6]}" fill="none" stroke="${districtStroke}" stroke-width="${(0.95 / scale).toFixed(2)}" stroke-dasharray="${(4 / scale).toFixed(1)} ${(3 / scale).toFixed(1)}" stroke-linejoin="round"/>`;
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

  // A célmegye karakteres kontúrja
  s += `<path d="${countyGeo.d}" fill="none" stroke="#14181a" stroke-width="${(2.6 / scale).toFixed(2)}" stroke-linejoin="round"/>`;
  s += '</g>';

  // Pest megye közepén Budapest jelölése diszkréten
  if (countyGeo.name === 'Pest' && showNeighbors) {
    const bpx = tx + 444 * scale;
    const bpy = ty + 236 * scale;
    if (bpx > vp.x + 20 && bpx < vp.x + vp.w - 20 && bpy > vp.y + 20 && bpy < vp.y + vp.h - 20) {
      s += text(bpx, bpy, 'Bp.', { size: 12, weight: 600, fill: '#68716d' });
    }
  }
  s += '</g>';

  // Keret és megye címke a bal felső sarkon
  s += rect(vp.x, vp.y, vp.w, vp.h, { fill: 'none', stroke: '#cfd5cd', width: 1.5, rx: 10 });
  s += rect(vp.x, 8, Math.max(180, countyGeo.name.length * 9 + 74), 26, { fill: '#f4f6f0', stroke: '#cfd5cd', width: 1.1, rx: 6 });
  s += text(vp.x + 12, 21.5, `${countyGeo.name} megye`, { size: 13.5, weight: 700, fill: '#14181a', anchor: 'start' });

  // 20 km méretarány-skála pontosan számolva a nagyítással
  const degLon20 = 20 / (111.32 * HU_BOX.cosLat);
  const px20 = (degLon20 / (HU_BOX.maxLon - HU_BOX.minLon)) * HU_BOX.w * scale;
  const sx = vp.x + 10;
  const sy = vp.y + vp.h + 22;
  s += `<line x1="${sx}" y1="${sy}" x2="${(sx + px20).toFixed(1)}" y2="${sy}" stroke="#454e4b" stroke-width="2"/>`;
  s += `<line x1="${sx}" y1="${sy - 4}" x2="${sx}" y2="${sy + 4}" stroke="#454e4b" stroke-width="2"/>`;
  s += `<line x1="${(sx + px20).toFixed(1)}" y1="${sy - 4}" x2="${(sx + px20).toFixed(1)}" y2="${sy + 4}" stroke="#454e4b" stroke-width="2"/>`;
  s += text(sx + px20 / 2, sy - 11, '20 km', { size: 12, weight: 600, fill: '#454e4b' });

  return { svg: s, geo, px20 };
}

function buildCountyValasztos(rng, countyName, level, layer, isColor, uid) {
  const countyGeo = COUNTY_GEO.get(countyName);
  const pool = countyTierPool(countyName, level);
  const targets = pickSpaced(rng, pool, 3, 24);
  const targetNames = new Set(targets.map((t) => t.name));
  const distractorPool = rng.shuffle(pool.filter((s) => !targetNames.has(s.name)));

  let dCursor = 0;
  const questions = targets.map((t, qi) => {
    const wrongs = [];
    while (wrongs.length < 3) {
      wrongs.push(distractorPool[dCursor % distractorPool.length]);
      dCursor++;
    }
    const choices = rng.shuffle([t, ...wrongs]).map((c) => c.name);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
  });

  const vp = { x: 12, y: 40, w: 642, h: 540 };
  const body = (answers) => {
    const { svg: baseSvg, geo } = zoomedCountySVG(countyGeo, layer, isColor, vp, `mgv-${uid}-${answers ? 1 : 0}`);
    let s = baseSvg;
    const mapX = (c) => geo.tx + c.x * geo.scale;
    const mapY = (c) => geo.ty + c.y * geo.scale;

    questions.forEach((q, qi) => {
      const cx = mapX(q.target), cy = mapY(q.target);
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.4"/>`;
      s += text(cx, cy + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });
      if (answers) {
        const lw = Math.max(96, q.target.name.length * 7.8 + 18);
        const lx = Math.max(vp.x + 6, Math.min(vp.x + vp.w - lw - 6, cx - lw / 2));
        s += rect(lx, cy + 16, lw, 20, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(lx + lw / 2, cy + 26, q.target.name, { size: 12, weight: 700, fill: col });
      }
    });

    const rx = 670, rw = 316;
    questions.forEach((q, qi) => {
      const y0 = 24 + qi * 194;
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
        s += text(rx + 22, by + 13.5, `${LETTERS[ci]}) ${ch}`, {
          size: ch.length > 16 ? 12.5 : 13.5, weight: answers && isAns ? 700 : 500, fill: txtCol, anchor: 'start',
          extra: ` pointer-events="none" data-vk-label="${qi},${ci}"`,
        });
      });
    });

    s += text(W / 2, H - 14, `Forrás: OpenStreetMap, KSH / Praxisterkep · Válaszd ki a ${countyName} megyében jelölt településeket!`, { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'valasztos', county: countyName, layer, questions },
    title: `Vaktérkép (megyei) — ${countyName} (választós)`,
    instruction: level === 1
      ? `Mely nagyobb települések láthatók ${countyName} megye térképén? Válaszd ki a négy lehetőség közül a helyeset!`
      : level === 2
        ? `Mely települések láthatók ${countyName} megye térképén? Válassz a négy-négy lehetőség közül!`
        : `Mely 5000 főnél kisebb települések láthatók ${countyName} megye térképén? Válassz a négy-négy lehetőség közül!`,
    body,
  };
}

function buildCountyHolVan(rng, countyName, level, layer, isColor, uid) {
  const countyGeo = COUNTY_GEO.get(countyName);
  const pool = countyTierPool(countyName, level);
  const targets = pickSpaced(rng, pool, 3, 24);

  const vp = { x: 12, y: 40, w: 724, h: 540 };
  const body = (answers) => {
    const { svg: baseSvg, geo, px20 } = zoomedCountySVG(countyGeo, layer, isColor, vp, `mgh-${uid}-${answers ? 1 : 0}`);
    let s = baseSvg;
    const mapX = (c) => geo.tx + c.x * geo.scale;
    const mapY = (c) => geo.ty + c.y * geo.scale;

    if (!answers) {
      s += rect(vp.x, vp.y, vp.w, vp.h, {
        fill: 'transparent', stroke: 'none',
        extra: ` data-vk-map="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="${px20.toFixed(2)}" data-minlon="${HU_BOX.minLon}" data-maxlon="${HU_BOX.maxLon}" data-minlat="${HU_BOX.minLat}" data-maxlat="${HU_BOX.maxLat}" data-boxw="${HU_BOX.w}" data-boxh="${HU_BOX.h}"`,
      });
    } else {
      targets.forEach((t, i) => {
        const cx = mapX(t), cy = mapY(t);
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${px20.toFixed(1)}" fill="${col}" fill-opacity="0.12" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(cx, cy + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
        const lw = Math.max(96, t.name.length * 7.8 + 16);
        const lx = Math.max(vp.x + 6, Math.min(vp.x + vp.w - lw - 6, cx - lw / 2));
        s += rect(lx, cy + 13, lw, 19, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(lx + lw / 2, cy + 22.5, t.name, { size: 12, weight: 700, fill: col });
      });
    }

    const rx = 752, rw = 234;
    s += text(rx + rw / 2, 46, 'Jelöld a megyén!', { size: 15, weight: 700, fill: '#14181a' });
    s += text(rx + rw / 2, 66, 'Eltérés legfeljebb 20 km', { size: 12.5, fill: '#59625f' });

    targets.forEach((t, i) => {
      const y0 = 92 + i * 144;
      const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
      s += rect(rx, y0, rw, 126, {
        fill: '#fbfbf7', stroke: '#cfd5cd', width: 1.5, rx: 10,
        extra: answers ? '' : ` data-vk-target="${i}" data-name="${esc(t.name)}" data-lat="${t.lat}" data-lon="${t.lon}" data-x="${mapX(t).toFixed(1)}" data-y="${mapY(t).toFixed(1)}"`,
      });
      s += `<circle cx="${rx + 22}" cy="${y0 + 28}" r="13" fill="${col}"/>`;
      s += text(rx + 22, y0 + 28.5, String(i + 1), { size: 14, weight: 700, fill: '#ffffff' });
      s += text(rx + 42, y0 + 29, t.name, { size: t.name.length > 15 ? 13.5 : 15, weight: 700, fill: '#14181a', anchor: 'start' });
      s += text(rx + 16, y0 + 62, `${countyName} megye`, { size: 12.5, fill: '#59625f', anchor: 'start' });
      s += text(rx + 16, y0 + 96, answers ? `✓ ${t.lat.toFixed(2)}° É, ${t.lon.toFixed(2)}° K` : 'Kattints vagy rajzolj a helyére', {
        size: 12, fill: answers ? col : '#68716d', anchor: 'start',
        extra: ` data-vk-status="${i}" pointer-events="none"`,
      });
    });

    s += text(W / 2, H - 14, `Forrás: OpenStreetMap, KSH / Praxisterkep · Jelöld a települések helyét ${countyName} megye térképén (20 km)!`, { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', county: countyName, layer, targets },
    title: `Vaktérkép (megyei) — ${countyName} (Hol van?)`,
    instruction: `Keresd meg és jelöld be ${countyName} megye vaktérképén a megadott települések helyét (legfeljebb 20 km eltéréssel)!`,
    body,
  };
}

export default {
  id: 'megyei',
  name: 'Vaktérkép (megyei)',
  hint: 'megyén belüli települések',
  build(rng, level, opts = {}) {
    const reqMode = ['valasztos', 'holvan', 'mix'].includes(opts.megyeiMode)
      ? opts.megyeiMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['valasztos', 'holvan'][(opts.index || 0) % 2]
      : reqMode;
    const layer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(opts.megyeiLayer)
      ? opts.megyeiLayer
      : 'teljes';
    const county = COUNTY_GEO.has(opts.megyeiCounty)
      ? opts.megyeiCounty
      : COUNTY_NAMES[rng.int(0, COUNTY_NAMES.length - 1)];
    const isColor = opts.color !== false;
    const uid = opts.uid || `${mode}-${county}`;

    const built = mode === 'holvan'
      ? buildCountyHolVan(rng, county, level, layer, isColor, uid)
      : buildCountyValasztos(rng, county, level, layer, isColor, uid);

    return {
      ...built,
      kind: 'megyei',
      weight: 1,
    };
  },
};
