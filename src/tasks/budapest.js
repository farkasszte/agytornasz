/* Budapest vaktérkép: 3 játékmód OpenStreetMap adatokkal
   - Kerület térkép: a kiemelt budapesti kerület felismerése
   - Duna-hidak: a főbb budapesti Duna-hidak felismerése északról délre
   - Hol van?: a megadott budapesti kerületek megkeresése a térképen
   Adatforrás: OpenStreetMap (ODbL 1.0). */

import { BP_BOX, BP_DANUBE, BP_DISTRICTS, BP_BRIDGES } from '../data/bp-map.js';
import { PIN_COLORS, bwPatterns, pickSpacedXY, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const SHORT_ALIAS = {
  'Rózsadomb – Pasarét': 'Rózsadomb',
  'Óbuda-Békásmegyer': 'Óbuda',
  'Belváros-Lipótváros': 'Belváros',
  'Angyalföld – Vizafogó': 'Angyalföld',
  'Rákospalota – Újpalota': 'Rákospalota',
  'Mátyásföld – Árpádföld': 'Mátyásföld',
  'Pestszentlőrinc-Pestszentimre': 'Pestszentlőrinc',
};

const DISTRICTS = BP_DISTRICTS.map(([roman, fullName, alias, tier, cx, cy, areaPx, d]) => ({
  roman,
  fullName,
  alias,
  shortAlias: SHORT_ALIAS[alias] || alias,
  tier,
  cx,
  cy,
  areaPx,
  d,
}));

const BRIDGES = BP_BRIDGES.map(([id, name, desc, tier, x, y], idx) => ({
  id, name, desc, tier, x, y, order: idx,
}));

function districtChoiceLabel(d, level) {
  return level === 3 ? `${d.roman}. kerület` : `${d.roman}. (${d.shortAlias})`;
}

function budapestBaseSVG(isColor, geo, clipId, highlightQs = []) {
  const frameW = BP_BOX.w * geo.scale;
  const frameH = BP_BOX.h * geo.scale;
  const bgFill = isColor ? '#f3f5ef' : '#f4f5f2';
  const landFill = isColor ? '#fcfcf8' : '#ffffff';
  const strokeCol = isColor ? '#7b8480' : '#68716d';
  const riverOuter = isColor ? '#b6d6f2' : '#d8dcd8';
  const riverInner = isColor ? '#6da4d8' : '#8b9490';

  let s = `<defs><clipPath id="${clipId}"><rect x="${geo.tx}" y="${geo.ty}" width="${frameW.toFixed(1)}" height="${frameH.toFixed(1)}" rx="10"/></clipPath></defs>`;
  s += rect(geo.tx, geo.ty, frameW, frameH, { fill: bgFill, stroke: '#cfd5cd', width: 1.5, rx: 10 });
  s += `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;

  // Kerületek alapszíne
  for (const d of DISTRICTS) {
    s += `<path d="${d.d}" fill="${landFill}" stroke="none"/>`;
  }

  // Kiemelt kerületek (ha vannak)
  highlightQs.forEach((q, qi) => {
    const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
    const fill = isColor ? col : `url(#bp-bw-${qi % 3})`;
    s += `<path d="${q.d}" fill="${fill}" fill-opacity="${isColor ? '0.42' : '0.70'}" stroke="none"/>`;
  });

  // Duna folyóvonal (a határok és a kiemelés fölött finoman áttetszően, hogy a szigetek és két part tiszta maradjon)
  for (const rd of BP_DANUBE) {
    s += `<path d="${rd}" fill="none" stroke="${riverOuter}" stroke-width="${(9 / geo.scale).toFixed(2)}" stroke-linecap="round" opacity="0.72"/>`;
    s += `<path d="${rd}" fill="none" stroke="${riverInner}" stroke-width="${(4.2 / geo.scale).toFixed(2)}" stroke-linecap="round" opacity="0.82"/>`;
  }

  // Kerülethatárok kirajzolása felülre
  for (const d of DISTRICTS) {
    s += `<path d="${d.d}" fill="none" stroke="${strokeCol}" stroke-width="${(1.1 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  }
  highlightQs.forEach((q, qi) => {
    const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
    s += `<path d="${q.d}" fill="none" stroke="${col}" stroke-width="${(2.8 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  });

  s += '</g></g>';
  return s;
}

function buildKeruletTerkep(rng, level, isColor, uid) {
  const pool = DISTRICTS.filter((d) => d.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 115, (d) => d.cx, (d) => d.cy);

  const questions = targets.map((t, qi) => {
    const others = pool.filter((d) => d.roman !== t.roman);
    const distractors = level === 3
      ? rng.shuffle([...others].sort((a, b) => Math.hypot(a.cx - t.cx, a.cy - t.cy) - Math.hypot(b.cx - t.cx, b.cy - t.cy)).slice(0, 7)).slice(0, 3)
      : rng.shuffle(others).slice(0, 3);
    const ansLabel = districtChoiceLabel(t, level);
    const choices = rng.shuffle([t, ...distractors]).map((d) => districtChoiceLabel(d, level));
    return { target: t, choices, ansIdx: choices.indexOf(ansLabel), ansLabel, pin: qi + 1 };
  });

  const geo = { tx: 16, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `bpk-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('bp-bw');
    s += budapestBaseSVG(isColor, geo, `${scope}-clip`, questions.map((q) => q.target));

    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const mx = geo.tx + q.target.cx * geo.scale;
      const my = geo.ty + q.target.cy * geo.scale;
      const isSmall = q.target.areaPx < 650;
      const bx = isSmall ? mx + (mx < 330 ? -36 : 36) : mx;
      const by = isSmall ? my + (my < 300 ? -24 : 24) : my;

      if (isSmall) {
        s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="6" fill="${col}" stroke="#ffffff" stroke-width="1.8"/>`;
        s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="2"/>`;
      }
      s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
      s += text(bx, by + 0.5, String(q.pin), { size: 13.5, weight: 700, fill: '#ffffff' });

      if (answers) {
        const lw = Math.max(88, q.ansLabel.length * 7 + 14);
        s += rect(bx - lw / 2, by + 16, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(bx, by + 26, q.ansLabel, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 676, rw: 310, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik budapesti kerület?',
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap (ODbL 1.0) · Nevezd meg a térképen kiemelt budapesti kerületeket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'kerulet-terkep', questions },
    title: 'Vaktérkép (Budapest) — Kerület térkép',
    instruction: level === 3
      ? 'Mely budapesti kerületek láthatók kiemelve a térképen? Válaszd ki a pontos római számot!'
      : 'Mely budapesti kerületek láthatók kiemelve a térképen? Válassz a négy-négy lehetőség közül!',
    body,
  };
}

function buildHidak(rng, level, isColor, uid) {
  const pool = BRIDGES.filter((b) => b.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 42, (b) => b.x, (b) => b.y).sort((a, b) => a.order - b.order);

  const questions = targets.map((t, qi) => {
    const others = pool.filter((b) => b.id !== t.id);
    const distractors = rng.shuffle(others).slice(0, 3);
    const choices = rng.shuffle([t, ...distractors]).map((b) => b.name);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
  });

  const geo = { tx: 16, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `bph-${uid}-${answers ? 1 : 0}`;
    let s = budapestBaseSVG(isColor, geo, `${scope}-clip`);

    // A Duna hídjaihoz váltakozó bal/jobb oldali kivezetés, hogy a jelvények sose fedjék egymást
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const hx = geo.tx + q.target.x * geo.scale;
      const hy = geo.ty + q.target.y * geo.scale;
      const side = qi % 2 === 0 ? -1 : 1;
      const bx = hx + side * 46;
      const by = hy;

      // Híd keresztvonás a Dunán
      s += `<line x1="${(hx - 11).toFixed(1)}" y1="${hy.toFixed(1)}" x2="${(hx + 11).toFixed(1)}" y2="${hy.toFixed(1)}" stroke="${col}" stroke-width="4.2" stroke-linecap="round"/>`;
      s += `<line x1="${hx.toFixed(1)}" y1="${hy.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="2" stroke-dasharray="3 2"/>`;
      s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
      s += text(bx, by + 0.5, String(q.pin), { size: 13.5, weight: 700, fill: '#ffffff' });

      if (answers) {
        const lw = Math.max(100, q.target.name.length * 7.1 + 14);
        const lx = side < 0 ? bx - lw - 16 : bx + 16;
        s += rect(lx, by - 10, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(lx + lw / 2, by, q.target.name, { size: 11.8, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 676, rw: 310, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik budapesti Duna-híd?',
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap (ODbL 1.0) · Nevezd meg a térképen északról délre jelölt Duna-hidakat!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'hidak', questions },
    title: 'Vaktérkép (Budapest) — Duna-hidak',
    instruction: 'Melyik budapesti Duna-híd látható az egyes jelöléseknél? Válassz a négy-négy lehetőség közül!',
    body,
  };
}

function buildHolVan(rng, level, isColor, uid) {
  const pool = DISTRICTS.filter((d) => d.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 115, (d) => d.cx, (d) => d.cy);

  const geo = { tx: 16, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `bphv-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('bp-bw');
    s += budapestBaseSVG(isColor, geo, `${scope}-clip`, answers ? targets : []);

    if (!answers) {
      s += `<g data-vk-map="1" data-vk-pixel="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="20">`;
      s += rect(geo.tx, geo.ty, BP_BOX.w * geo.scale, BP_BOX.h * geo.scale, { fill: 'transparent', stroke: 'none' });
      s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      for (const d of DISTRICTS) {
        s += `<path d="${d.d}" fill="transparent" stroke="none" data-vk-zone="${d.roman}"/>`;
      }
      s += '</g></g>';
    } else {
      targets.forEach((t, i) => {
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        const cx = geo.tx + t.cx * geo.scale;
        const cy = geo.ty + t.cy * geo.scale;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(cx, cy + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
        const lbl = `${t.roman}. (${t.shortAlias})`;
        const lw = Math.max(88, lbl.length * 7 + 14);
        s += rect(cx - lw / 2, cy + 13, lw, 19, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 22.5, lbl, { size: 12, weight: 700, fill: col });
      });
    }

    s += drawLocateCardsSVG({
      targets, answers, isColor, rx: 676, rw: 310,
      heading: 'Jelöld a térképen!', subheading: 'Kattints a keresett kerületre',
      labelOf: (t) => `${t.roman}. kerület`,
      subtitleOf: (t) => (level <= 2 ? t.shortAlias : 'Budapesti kerület'),
      answerStatusOf: (t) => `✓ ${t.roman}. (${t.shortAlias})`,
      coordsOf: (t) => ({
        x: (geo.tx + t.cx * geo.scale).toFixed(1),
        y: (geo.ty + t.cy * geo.scale).toFixed(1),
        zone: t.roman,
        tol: t.areaPx < 650 ? 20 : 8,
      }),
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap (ODbL 1.0) · Keresd meg és jelöld be a megadott budapesti kerületeket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', targets },
    title: 'Vaktérkép (Budapest) — Hol van?',
    instruction: 'Keresd meg és jelöld be Budapest vaktérképén a megadott három kerületet!',
    body,
  };
}

export default {
  id: 'budapest',
  name: 'Vaktérkép (Budapest)',
  hint: '23 kerület és Duna-hidak',
  build(rng, level, opts = {}) {
    const reqMode = ['kerulet-terkep', 'hidak', 'holvan', 'mix'].includes(opts.budapestMode)
      ? opts.budapestMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['kerulet-terkep', 'hidak', 'holvan'][(opts.index || 0) % 3]
      : reqMode;
    const isColor = opts.color !== false;
    const uid = opts.uid || 'bp';

    const built = mode === 'hidak'
      ? buildHidak(rng, level, isColor, uid)
      : mode === 'holvan'
        ? buildHolVan(rng, level, isColor, uid)
        : buildKeruletTerkep(rng, level, isColor, uid);

    return {
      ...built,
      kind: 'budapest',
      weight: 1,
    };
  },
};
