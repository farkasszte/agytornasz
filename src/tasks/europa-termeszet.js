/* Európa domborzati és vízrajzi vaktérképe (Natural Earth 50m, Public Domain):
   3 játékmód:
   - vizrajz: folyók, tavak és tengerek felismerése
   - domborzat: hegységek, síkságok, félszigetek és szigetek azonosítása
   - holvan: tájak, hegységek, vizek bejelölése a térképen */

import { EU_BOX, EU_CONTEXT, EU_COUNTRIES } from '../data/eu-map.js';
import { EU_RIVERS, EU_LAKES, EU_SEAS, EU_LANDFORMS } from '../data/eu-nature.js';
import { PIN_COLORS, bwPatterns, pickSpacedXY, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;
const BW_DASHES = ['', '9 4', '3 3'];
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const RIVERS = EU_RIVERS.map(([id, name, desc, tier, mx, my, lenPx, d]) => ({
  id, name, desc, tier, x: mx, y: my, lenPx, d, kind: 'folyo', typeLabel: 'Folyó',
  small: lenPx < 65,
}));

const LAKES = EU_LAKES.map(([id, name, desc, tier, cx, cy, d]) => ({
  id, name, desc, tier, x: cx, y: cy, d, kind: 'to', typeLabel: 'Tó',
  small: true,
}));

const SEAS = EU_SEAS.map(([id, name, desc, tier, cx, cy, areaPx, d]) => ({
  id, name, desc, tier, x: cx, y: cy, areaPx, d, kind: 'tenger', typeLabel: 'Tenger / öböl',
  small: areaPx < 650,
}));

const KIND_LABELS = {
  hegy: 'Hegység',
  sik: 'Síkság / hátság',
  felsziget: 'Félsziget',
  sziget: 'Sziget',
};
const LANDFORMS = EU_LANDFORMS.map(([id, name, kind, desc, tier, cx, cy, areaPx, d]) => ({
  id, name, kind, desc, tier, x: cx, y: cy, areaPx, d,
  typeLabel: KIND_LABELS[kind] || 'Tájegység',
  small: areaPx < 650,
}));

const ALL_ITEMS = [...RIVERS, ...LAKES, ...SEAS, ...LANDFORMS];

function pickChoices(rng, target, samePool, level) {
  const others = samePool.filter((x) => x.id !== target.id);
  const candidates = level === 3 && others.length > 6
    ? [...others].sort((a, b) => Math.hypot(a.x - target.x, a.y - target.y) - Math.hypot(b.x - target.x, b.y - target.y)).slice(0, 7)
    : others;
  const wrongs = rng.shuffle(candidates).slice(0, 3);
  const choices = rng.shuffle([target, ...wrongs]).map((c) => c.name);
  return { choices, ansIdx: choices.indexOf(target.name) };
}

function euBaseSVG(isColor, geo, clipId) {
  const frameW = EU_BOX.w * geo.scale;
  const frameH = EU_BOX.h * geo.scale;
  const seaFill = isColor ? '#e8f1f8' : '#f3f4f0';
  const ctxFill = isColor ? '#e4e7df' : '#eaebe7';
  const ctxStroke = isColor ? '#c5cbc1' : '#c9cdc6';
  const landFill = isColor ? '#fafaf5' : '#ffffff';
  const landStroke = isColor ? '#b6bdb6' : '#9ca39f';
  const waterStroke = isColor ? '#96bbd6' : '#b8c0c4';

  let s = `<defs><clipPath id="${clipId}"><rect x="${geo.tx}" y="${geo.ty}" width="${frameW.toFixed(1)}" height="${frameH.toFixed(1)}" rx="10"/></clipPath></defs>`;
  s += rect(geo.tx, geo.ty, frameW, frameH, { fill: seaFill, stroke: '#cfd5cd', width: 1.5, rx: 10 });
  s += `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
  for (const d of EU_CONTEXT) {
    s += `<path d="${d}" fill="${ctxFill}" stroke="${ctxStroke}" stroke-width="${(0.75 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  }
  for (const c of EU_COUNTRIES) {
    s += `<path d="${c[9]}" fill="${landFill}" stroke="${landStroke}" stroke-width="${(0.75 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  }
  for (const r of RIVERS) {
    s += `<path d="${r.d}" fill="none" stroke="${waterStroke}" stroke-width="${(1.15 / geo.scale).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  for (const l of LAKES) {
    s += `<path d="${l.d}" fill="${waterStroke}" stroke="none"/>`;
  }
  s += '</g></g>';
  return s;
}

function placeBadges(list, geo) {
  const frameW = EU_BOX.w * geo.scale;
  const frameH = EU_BOX.h * geo.scale;
  const xLo = geo.tx + 18, xHi = geo.tx + frameW - 18;
  const yLo = geo.ty + 18, yHi = geo.ty + frameH - 22;
  const placed = [];

  return list.map((item) => {
    const t = item.target || item;
    const mx = clamp(geo.tx + t.x * geo.scale, geo.tx + 10, geo.tx + frameW - 10);
    const my = clamp(geo.ty + t.y * geo.scale, geo.ty + 10, geo.ty + frameH - 10);
    if (!t.small) {
      const res = { mx, my, bx: clamp(mx, xLo, xHi), by: clamp(my, yLo, yHi), offset: false };
      placed.push(res);
      return res;
    }

    let best = null;
    let bestScore = -1e9;
    const dist = 30;
    for (let k = 0; k < 12; k++) {
      const ang = (Math.PI * 2 * k) / 12;
      const bx = clamp(mx + Math.cos(ang) * dist, xLo, xHi);
      const by = clamp(my + Math.sin(ang) * dist, yLo, yHi);
      const actualD = Math.hypot(bx - mx, by - my);
      if (actualD < 16) continue;
      let score = actualD * 0.4;
      for (const p of placed) {
        score += Math.min(48, Math.hypot(bx - p.bx, by - p.by)) * 2.0;
        score += Math.min(40, Math.hypot(bx - p.mx, by - p.my)) * 1.2;
      }
      for (const o of list) {
        const ot = o.target || o;
        if (ot === t) continue;
        score += Math.min(40, Math.hypot(bx - (geo.tx + ot.x * geo.scale), by - (geo.ty + ot.y * geo.scale))) * 1.4;
      }
      if (score > bestScore) {
        bestScore = score;
        best = { mx, my, bx, by, offset: true };
      }
    }
    const chosen = best || { mx, my, bx: clamp(mx + 26, xLo, xHi), by: clamp(my - 18, yLo, yHi), offset: true };
    placed.push(chosen);
    return chosen;
  });
}

function drawBadgeAndAnswer(pos, label, pin, col, geo, showAns) {
  let s = '';
  if (pos.offset) {
    s += `<circle cx="${pos.mx.toFixed(1)}" cy="${pos.my.toFixed(1)}" r="3.5" fill="${col}" stroke="#ffffff" stroke-width="1.2"/>`;
    s += `<line x1="${pos.mx.toFixed(1)}" y1="${pos.my.toFixed(1)}" x2="${pos.bx.toFixed(1)}" y2="${pos.by.toFixed(1)}" stroke="${col}" stroke-width="1.8"/>`;
  }
  s += `<circle cx="${pos.bx.toFixed(1)}" cy="${pos.by.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
  s += text(pos.bx, pos.by + 0.5, String(pin), { size: 12, weight: 700, fill: '#ffffff' });
  if (showAns) {
    const lw = Math.max(88, label.length * 7.1 + 14);
    const lx = clamp(pos.bx - lw / 2, geo.tx + 6, geo.tx + EU_BOX.w * geo.scale - lw - 6);
    const ly = pos.by + 35 > geo.ty + EU_BOX.h * geo.scale - 6 ? pos.by - 34 : pos.by + 14;
    s += rect(lx, ly, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
    s += text(lx + lw / 2, ly + 10, label, { size: 12, weight: 700, fill: col });
  }
  return s;
}

function buildVizrajz(rng, level, isColor, uid) {
  const allWater = [...RIVERS, ...LAKES, ...SEAS];
  const pool = allWater.filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 95 : 115, (x) => x.x, (x) => x.y);

  const questions = targets.map((t, qi) => {
    const kindAtLv = pool.filter((x) => x.kind === t.kind);
    const samePool = kindAtLv.length >= 4 ? kindAtLv : allWater.filter((x) => x.kind === t.kind);
    const { choices, ansIdx } = pickChoices(rng, t, samePool, level);
    return { target: t, choices, ansIdx, pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `etv-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('et-bw');
    s += euBaseSVG(isColor, geo, `${scope}-clip`);

    s += `<g clip-path="url(#${scope}-clip)"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const dash = isColor ? '' : (BW_DASHES[qi % BW_DASHES.length] ? ` stroke-dasharray="${BW_DASHES[qi % BW_DASHES.length]}"` : '');
      if (q.target.kind === 'folyo') {
        s += `<path d="${q.target.d}" fill="none" stroke="#ffffff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" opacity="0.9"/>`;
        s += `<path d="${q.target.d}" fill="none" stroke="${col}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
      } else {
        const fill = isColor ? col : `url(#et-bw-${qi % 3})`;
        s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.40' : '0.68'}" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>`;
      }
    });
    s += '</g></g>';

    const badges = placeBadges(questions, geo);
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += drawBadgeAndAnswer(badges[qi], q.target.name, q.pin, col, geo, answers);
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik folyó, tó vagy tenger?',
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Nevezd meg a kijelölt európai folyókat, tavakat és tengereket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'vizrajz', questions },
    title: 'Vaktérkép (Európa táj és vízrajz) — Vízrajz',
    instruction: 'Mely európai folyók, tavak vagy tengerek láthatók kiemelve a térképen? Válassz a négy-négy lehetőség közül!',
    body,
  };
}

function buildDomborzat(rng, level, isColor, uid) {
  const pool = LANDFORMS.filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 95 : 115, (x) => x.x, (x) => x.y);
  const groupOf = (k) => (k === 'hegy' || k === 'sik' ? 'domb' : 'szig');

  const questions = targets.map((t, qi) => {
    const grp = pool.filter((x) => groupOf(x.kind) === groupOf(t.kind));
    const samePool = grp.length >= 4 ? grp : LANDFORMS.filter((x) => groupOf(x.kind) === groupOf(t.kind));
    const { choices, ansIdx } = pickChoices(rng, t, samePool, level);
    return { target: t, choices, ansIdx, pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `etd-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('et-bw');
    s += euBaseSVG(isColor, geo, `${scope}-clip`);

    s += `<g clip-path="url(#${scope}-clip)"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const fill = isColor ? col : `url(#et-bw-${qi % 3})`;
      const dash = (q.target.kind === 'hegy' || q.target.kind === 'sik') ? ' stroke-dasharray="5 3"' : '';
      s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.36' : '0.64'}" stroke="${col}" stroke-width="2.2"${dash} stroke-linejoin="round"/>`;
    });
    s += '</g></g>';

    const badges = placeBadges(questions, geo);
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += drawBadgeAndAnswer(badges[qi], q.target.name, q.pin, col, geo, answers);
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik európai táj vagy sziget?',
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Nevezd meg a kijelölt hegységeket, síkságokat, félszigeteket és szigeteket!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'domborzat', questions },
    title: 'Vaktérkép (Európa táj és vízrajz) — Domborzat és tájak',
    instruction: 'Mely európai hegységek, síkságok, félszigetek vagy szigetek láthatók a térképen jelölve? Válassz a négy lehetőség közül!',
    body,
  };
}

function buildHolVan(rng, level, isColor, uid) {
  const pool = ALL_ITEMS.filter((x) => x.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 110, (x) => x.x, (x) => x.y);
  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `eth-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('et-bw');
    s += euBaseSVG(isColor, geo, `${scope}-clip`);

    if (!answers) {
      s += `<g data-vk-map="1" data-vk-pixel="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="22">`;
      s += rect(geo.tx, geo.ty, EU_BOX.w * geo.scale, EU_BOX.h * geo.scale, { fill: 'transparent', stroke: 'none' });
      s += `<g clip-path="url(#${scope}-clip)"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      for (const item of pool) {
        if (item.kind === 'folyo') {
          s += `<path d="${item.d}" fill="none" stroke="transparent" stroke-width="20" stroke-linecap="round" data-vk-zone="${item.id}"/>`;
        } else {
          s += `<path d="${item.d}" fill="transparent" stroke="none" data-vk-zone="${item.id}"/>`;
        }
      }
      s += '</g></g></g>';
    } else {
      s += `<g clip-path="url(#${scope}-clip)"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      targets.forEach((t, i) => {
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        if (t.kind === 'folyo') {
          s += `<path d="${t.d}" fill="none" stroke="${col}" stroke-width="3.6" stroke-linecap="round"/>`;
        } else {
          const fill = isColor ? col : `url(#et-bw-${i % 3})`;
          s += `<path d="${t.d}" fill="${fill}" fill-opacity="0.38" stroke="${col}" stroke-width="2.2"/>`;
        }
      });
      s += '</g></g>';
      const badges = placeBadges(targets, geo);
      targets.forEach((t, i) => {
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        s += drawBadgeAndAnswer(badges[i], t.name, i + 1, col, geo, true);
      });
    }

    s += drawLocateCardsSVG({
      targets, answers, isColor, rx: 672, rw: 314,
      heading: 'Jelöld a térképen!', subheading: 'Kattints a vízre vagy a tájra',
      labelOf: (t) => t.name,
      subtitleOf: (t) => t.typeLabel,
      answerStatusOf: (t) => `✓ ${t.typeLabel}`,
      coordsOf: (t) => ({
        x: (geo.tx + t.x * geo.scale).toFixed(1),
        y: (geo.ty + t.y * geo.scale).toFixed(1),
        zone: t.id,
        tol: t.kind === 'folyo' ? 20 : 22,
      }),
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Jelöld az európai vizek, hegységek, félszigetek vagy szigetek helyét!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', targets },
    title: 'Vaktérkép (Európa táj és vízrajz) — Hol van?',
    instruction: 'Keresd meg és jelöld be a vaktérképen a megadott három európai folyó, tenger, hegység vagy sziget helyét!',
    body,
  };
}

export default {
  id: 'europa-termeszet',
  name: 'Vaktérkép (Európa táj és vízrajz)',
  hint: 'folyók, tengerek, hegységek, szigetek',
  build(rng, level, opts = {}) {
    const reqMode = ['vizrajz', 'domborzat', 'holvan', 'mix'].includes(opts.europaTermeszetMode)
      ? opts.europaTermeszetMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['vizrajz', 'domborzat', 'holvan'][(opts.index || 0) % 3]
      : reqMode;
    const isColor = opts.color !== false;
    const uid = opts.uid || mode;

    const built = mode === 'domborzat'
      ? buildDomborzat(rng, level, isColor, uid)
      : mode === 'holvan'
        ? buildHolVan(rng, level, isColor, uid)
        : buildVizrajz(rng, level, isColor, uid);

    return {
      ...built,
      kind: 'europa-termeszet',
      weight: 1,
    };
  },
};
