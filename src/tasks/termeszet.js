/* Magyarország táj- és vízrajzi vaktérképe: 3 játékmód
   - Folyók és tavak: folyóvonalak és állóvizek felismerése
   - Tájegységek és hegységek: besraffozott tájak, dombságok, hegységek azonosítása
   - Hol van?: tájegységek, hegységek, folyók és tavak helyének bejelölése
   Adatforrások: OpenStreetMap (ODbL 1.0), Natural Earth. */

import { HU_BOX } from '../data/hu-map.js';
import { HU_NATURE_RIVERS, HU_NATURE_LAKES, HU_LANDSCAPES } from '../data/hu-nature.js';
import { mapBaseSVG } from './vakterkep.js';
import { PIN_COLORS, bwPatterns, pickSpacedXY, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const RIVERS = HU_NATURE_RIVERS.map(([id, name, desc, tier, mx, my, lenPx, d]) => ({
  id, name, desc, tier, x: mx, y: my, lenPx, d, kind: 'folyo', typeLabel: 'Folyó',
}));

const LAKES = HU_NATURE_LAKES.map(([id, name, desc, tier, cx, cy, d]) => ({
  id, name, desc, tier, x: cx, y: cy, d, kind: 'to', typeLabel: 'Tó',
}));

const KIND_LABELS = { hegy: 'Hegység', domb: 'Dombság', sik: 'Síkság / tájegység' };
const LANDSCAPES = HU_LANDSCAPES.map(([id, name, kind, sub, tier, cx, cy, d]) => ({
  id, name, kind, desc: sub, tier, x: cx, y: cy, d, typeLabel: KIND_LABELS[kind] || 'Tájegység',
}));

const BW_DASHES = ['', '9 4', '3 3'];

function pickChoices(rng, target, pool, level) {
  const others = pool.filter((x) => x.id !== target.id);
  const candidates = level === 3
    ? [...others].sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y)).slice(0, 7)
    : others;
  const wrongs = rng.shuffle(candidates).slice(0, 3);
  const choices = rng.shuffle([target, ...wrongs]).map((c) => c.name);
  return { choices, ansIdx: choices.indexOf(target.name) };
}

function mountainIcon(cx, cy, col) {
  return `<path d="M${(cx - 10).toFixed(1)} ${(cy + 6).toFixed(1)}L${(cx - 2.5).toFixed(1)} ${(cy - 7).toFixed(1)}L${(cx + 2).toFixed(1)} ${(cy + 1).toFixed(1)}L${(cx + 5).toFixed(1)} ${(cy - 4).toFixed(1)}L${(cx + 11).toFixed(1)} ${(cy + 6).toFixed(1)}Z" fill="${col}" fill-opacity="0.82" stroke="#ffffff" stroke-width="1.2" stroke-linejoin="round"/>`;
}

function buildVizrajz(rng, level, layer, isColor) {
  const pool = [...RIVERS, ...LAKES].filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 125, (x) => x.x, (x) => x.y);

  const questions = targets.map((t, qi) => {
    const samePool = pool.filter((x) => x.kind === t.kind).length >= 4
      ? pool.filter((x) => x.kind === t.kind)
      : pool;
    const { choices, ansIdx } = pickChoices(rng, t, samePool, level);
    return { target: t, choices, ansIdx, pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 58, scale: 0.67 };
  const mapX = (x) => geo.tx + x * geo.scale;
  const mapY = (y) => geo.ty + y * geo.scale;

  const body = (answers) => {
    let s = mapBaseSVG(layer, isColor, geo);

    // Kiemelt folyók és tavak kirajzolása fehér aláfestéssel, hogy az alaptérképen is élesen elváljanak
    s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const dash = isColor ? '' : (BW_DASHES[qi % BW_DASHES.length] ? ` stroke-dasharray="${BW_DASHES[qi % BW_DASHES.length]}"` : '');
      if (q.target.kind === 'folyo') {
        s += `<path d="${q.target.d}" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
        s += `<path d="${q.target.d}" fill="none" stroke="${col}" stroke-width="5.2" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
      } else {
        s += `<path d="${q.target.d}" fill="${col}" fill-opacity="${isColor ? '0.62' : '0.78'}" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round"/>`;
        s += `<path d="${q.target.d}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
    });
    s += '</g>';

    questions.forEach((q, qi) => {
      const cx = mapX(q.target.x), cy = mapY(q.target.y);
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.4"/>`;
      s += text(cx, cy + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });
      if (answers) {
        const lw = Math.max(88, q.target.name.length * 7.2 + 16);
        s += rect(cx - lw / 2, cy + 16, lw, 20, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 26, q.target.name, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 700, rw: 286, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik folyó vagy tó?',
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap, Natural Earth · Nevezd meg a kiemelt magyarországi folyókat és tavakat!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'vizrajz', layer, questions },
    title: 'Vaktérkép (táj és vízrajz) — Folyók és tavak',
    instruction: level === 1
      ? 'Mely nagy magyarországi folyók vagy tavak láthatók kiemelve a térképen? Válassz a négy lehetőség közül!'
      : 'Mely folyók vagy tavak láthatók kiemelve a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
    body,
  };
}

function buildTajHegy(rng, level, layer, isColor) {
  const pool = LANDSCAPES.filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 130, (x) => x.x, (x) => x.y);

  const questions = targets.map((t, qi) => {
    const { choices, ansIdx } = pickChoices(rng, t, pool, level);
    return { target: t, choices, ansIdx, pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 58, scale: 0.67 };
  const mapX = (x) => geo.tx + x * geo.scale;
  const mapY = (y) => geo.ty + y * geo.scale;

  const body = (answers) => {
    let s = isColor ? '' : bwPatterns('tn-bw');
    s += mapBaseSVG(layer, isColor, geo);

    s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const fill = isColor ? col : `url(#tn-bw-${qi % 3})`;
      s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.30' : '0.58'}" stroke="${col}" stroke-width="${(2.6 / geo.scale).toFixed(2)}" stroke-dasharray="6 4" stroke-linejoin="round"/>`;
    });
    s += '</g>';

    questions.forEach((q, qi) => {
      const cx = mapX(q.target.x), cy = mapY(q.target.y);
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      if (q.target.kind === 'hegy') {
        s += mountainIcon(cx - 16, cy + 4, col);
      }
      const bx = q.target.kind === 'hegy' ? cx + 8 : cx;
      const by = q.target.kind === 'hegy' ? cy - 6 : cy;
      s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="13" fill="${col}" stroke="#ffffff" stroke-width="2.4"/>`;
      s += text(bx, by + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });
      if (answers) {
        const lw = Math.max(96, q.target.name.length * 7.2 + 16);
        s += rect(cx - lw / 2, cy + 16, lw, 20, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 26, q.target.name, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 700, rw: 286, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik táj vagy hegység?',
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap, Natural Earth · Nevezd meg a vaktérképen jelölt tájegységeket és hegységeket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'taj-hegy', layer, questions },
    title: 'Vaktérkép (táj és vízrajz) — Tájegységek és hegységek',
    instruction: 'Mely magyarországi hegységek, dombságok vagy síkságok láthatók a térképen jelölve? Válassz a négy-négy lehetőség közül!',
    body,
  };
}

function buildHolVan(rng, level, layer, isColor) {
  const pool = [...RIVERS, ...LAKES, ...LANDSCAPES].filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 145, (x) => x.x, (x) => x.y);

  const geo = { tx: 14, ty: 56, scale: 0.72 };
  const mapX = (x) => geo.tx + x * geo.scale;
  const mapY = (y) => geo.ty + y * geo.scale;

  const body = (answers) => {
    let s = isColor ? '' : bwPatterns('tn-bw');
    s += mapBaseSVG(layer, isColor, geo);

    if (!answers) {
      s += `<g data-vk-map="1" data-vk-pixel="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="26">`;
      s += rect(geo.tx, geo.ty, HU_BOX.w * geo.scale, HU_BOX.h * geo.scale, { fill: 'transparent', stroke: 'none' });
      s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      for (const item of pool) {
        if (item.kind === 'folyo') {
          s += `<path d="${item.d}" fill="none" stroke="transparent" stroke-width="26" stroke-linecap="round" data-vk-zone="${item.id}"/>`;
        } else {
          s += `<path d="${item.d}" fill="transparent" stroke="none" data-vk-zone="${item.id}"/>`;
        }
      }
      s += '</g></g>';
    } else {
      s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      targets.forEach((t, i) => {
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        if (t.kind === 'folyo') {
          s += `<path d="${t.d}" fill="none" stroke="${col}" stroke-width="5.2" stroke-linecap="round"/>`;
        } else {
          const fill = isColor ? col : `url(#tn-bw-${i % 3})`;
          s += `<path d="${t.d}" fill="${fill}" fill-opacity="0.38" stroke="${col}" stroke-width="2.6"/>`;
        }
      });
      s += '</g>';
      targets.forEach((t, i) => {
        const cx = mapX(t.x), cy = mapY(t.y);
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(cx, cy + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
        const lw = Math.max(92, t.name.length * 7.2 + 16);
        s += rect(cx - lw / 2, cy + 13, lw, 19, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(cx, cy + 22.5, t.name, { size: 12, weight: 700, fill: col });
      });
    }

    s += drawLocateCardsSVG({
      targets, answers, isColor, rx: 754, rw: 232,
      heading: 'Jelöld a térképen!', subheading: 'Kattints a folyóra vagy tájra',
      labelOf: (t) => t.name,
      subtitleOf: (t) => t.typeLabel,
      answerStatusOf: (t) => `✓ ${t.typeLabel}`,
      coordsOf: (t) => ({
        x: mapX(t.x).toFixed(1),
        y: mapY(t.y).toFixed(1),
        zone: t.id,
        tol: t.kind === 'folyo' ? 24 : 26,
      }),
    });

    s += text(W / 2, H - 14, 'Forrás: OpenStreetMap, Natural Earth · Jelöld a megadott folyók, tavak és tájegységek helyét!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', layer, targets },
    title: 'Vaktérkép (táj és vízrajz) — Hol van?',
    instruction: 'Keresd meg és jelöld be a vaktérképen a megadott folyók, tavak, hegységek vagy tájegységek helyét!',
    body,
  };
}

export default {
  id: 'termeszet',
  name: 'Vaktérkép (táj és vízrajz)',
  hint: 'folyók, tavak, hegységek és tájak',
  build(rng, level, opts = {}) {
    const reqMode = ['vizrajz', 'taj-hegy', 'holvan', 'mix'].includes(opts.termeszetMode)
      ? opts.termeszetMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['vizrajz', 'taj-hegy', 'holvan'][(opts.index || 0) % 3]
      : reqMode;
    const layer = ['teljes', 'megyek', 'vizek', 'hatar'].includes(opts.termeszetLayer)
      ? opts.termeszetLayer
      : 'teljes';
    const isColor = opts.color !== false;

    const built = mode === 'taj-hegy'
      ? buildTajHegy(rng, level, layer, isColor)
      : mode === 'holvan'
        ? buildHolVan(rng, level, layer, isColor)
        : buildVizrajz(rng, level, layer, isColor);

    return {
      ...built,
      kind: 'termeszet',
      weight: 1,
    };
  },
};
