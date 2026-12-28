/* Európa vaktérkép: 3 játékmód Natural Earth 50m (Public Domain) adatokkal
   - Ország térkép: a kiemelt ország nevének kiválasztása 4 lehetőség közül
   - Fővárosok: a megjelölt európai ország fővárosának kiválasztása
   - Hol van?: megadott országok helyének bejelölése a térképen
   Adatforrás: Natural Earth (Public Domain). */

import { EU_BOX, EU_CONTEXT, EU_COUNTRIES } from '../data/eu-map.js';
import { PIN_COLORS, bwPatterns, pickSpacedXY, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const COUNTRIES = EU_COUNTRIES.map(([id, name, capital, tier, cx, cy, capX, capY, areaPx, d]) => ({
  id, name, capital, tier, cx, cy, capX, capY, areaPx, d,
}));

function pickDistractors(rng, target, pool, level) {
  const others = pool.filter((c) => c.id !== target.id);
  if (level === 3) {
    const near = [...others]
      .sort((a, b) => Math.hypot(a.cx - target.cx, a.cy - target.cy) - Math.hypot(b.cx - target.cx, b.cy - target.cy))
      .slice(0, 7);
    return rng.shuffle(near).slice(0, 3);
  }
  if (level === 1) {
    const far = [...others]
      .sort((a, b) => Math.hypot(b.cx - target.cx, b.cy - target.cy) - Math.hypot(a.cx - target.cx, a.cy - target.cy))
      .slice(0, 11);
    return rng.shuffle(far).slice(0, 3);
  }
  return rng.shuffle(others).slice(0, 3);
}

function badgePos(c, geo) {
  const mx = geo.tx + c.cx * geo.scale;
  const my = geo.ty + c.cy * geo.scale;
  if (c.areaPx >= 45) return { mx, my, bx: mx, by: my, offset: false };
  const midX = geo.tx + (EU_BOX.w * geo.scale) / 2;
  const midY = geo.ty + (EU_BOX.h * geo.scale) / 2;
  return {
    mx, my,
    bx: mx + (mx < midX ? 24 : -24),
    by: my + (my < midY ? 20 : -20),
    offset: true,
  };
}

function europeBaseSVG(isColor, geo, clipId) {
  const frameW = EU_BOX.w * geo.scale;
  const frameH = EU_BOX.h * geo.scale;
  const seaFill = isColor ? '#e8f1f8' : '#f3f4f0';
  const ctxFill = isColor ? '#e4e7df' : '#eaebe7';
  const ctxStroke = isColor ? '#c5cbc1' : '#c9cdc6';
  const landFill = isColor ? '#fafaf5' : '#ffffff';
  const landStroke = isColor ? '#6b7571' : '#555e5b';

  let s = `<defs><clipPath id="${clipId}"><rect x="${geo.tx}" y="${geo.ty}" width="${frameW.toFixed(1)}" height="${frameH.toFixed(1)}" rx="10"/></clipPath></defs>`;
  s += rect(geo.tx, geo.ty, frameW, frameH, { fill: seaFill, stroke: '#cfd5cd', width: 1.5, rx: 10 });
  s += `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
  for (const d of EU_CONTEXT) {
    s += `<path d="${d}" fill="${ctxFill}" stroke="${ctxStroke}" stroke-width="${(0.8 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  }
  for (const c of COUNTRIES) {
    s += `<path d="${c.d}" fill="${landFill}" stroke="${landStroke}" stroke-width="${(0.95 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  }
  s += '</g></g>';
  return s;
}

function highlightCountriesSVG(questions, isColor, geo) {
  let s = `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
  questions.forEach((q, qi) => {
    const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
    const fill = isColor ? col : `url(#eu-bw-${qi % 3})`;
    s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.46' : '0.72'}" stroke="${col}" stroke-width="${(2.6 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
  });
  s += '</g>';
  return s;
}

function buildOrszagTerkep(rng, level, isColor, uid) {
  const pool = COUNTRIES.filter((c) => c.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 72 : 105, (c) => c.cx, (c) => c.cy);

  const questions = targets.map((t, qi) => {
    const wrongs = pickDistractors(rng, t, pool, level).map((c) => c.name);
    const choices = rng.shuffle([t.name, ...wrongs]);
    return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `eu-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('eu-bw');
    s += europeBaseSVG(isColor, geo, `${scope}-clip`);
    s += highlightCountriesSVG(questions, isColor, geo);

    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const { mx, my, bx, by, offset } = badgePos(q.target, geo);
      if (offset) {
        s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="9" fill="none" stroke="${col}" stroke-width="1.8" stroke-dasharray="3 2"/>`;
        s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="2"/>`;
      }
      s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="12.5" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
      s += text(bx, by + 0.5, String(q.pin), { size: 13.5, weight: 700, fill: '#ffffff' });
      if (answers) {
        const lw = Math.max(92, q.target.name.length * 7.1 + 14);
        s += rect(bx - lw / 2, by + 15, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(bx, by + 25, q.target.name, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
      questionTitle: 'Melyik európai ország?',
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Nevezd meg a térképen kiemelt európai országokat!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'orszag-terkep', questions },
    title: 'Vaktérkép (Európa) — Ország térkép',
    instruction: level === 1
      ? 'Mely ismertebb európai országok láthatók kiemelve a térképen? Válassz a négy-négy lehetőség közül!'
      : 'Melyik európai ország látható kiemelten a térképen? Válaszd ki mindhárom jelölésnél a helyes választ!',
    body,
  };
}

function buildFovaros(rng, level, isColor, uid) {
  const pool = COUNTRIES.filter((c) => c.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 72 : 105, (c) => c.cx, (c) => c.cy);

  const questions = targets.map((t, qi) => {
    const wrongs = pickDistractors(rng, t, pool, level).map((c) => c.capital);
    const choices = rng.shuffle([t.capital, ...wrongs]);
    return { target: t, choices, ansIdx: choices.indexOf(t.capital), pin: qi + 1 };
  });

  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `euc-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('eu-bw');
    s += europeBaseSVG(isColor, geo, `${scope}-clip`);
    s += highlightCountriesSVG(questions, isColor, geo);

    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const capX = geo.tx + q.target.capX * geo.scale;
      const capY = geo.ty + q.target.capY * geo.scale;
      const { bx, by, offset } = badgePos(q.target, geo);
      if (offset) {
        s += `<line x1="${capX.toFixed(1)}" y1="${capY.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="1.8"/>`;
      }
      // Főváros jelölő pont
      s += `<circle cx="${capX.toFixed(1)}" cy="${capY.toFixed(1)}" r="4.8" fill="#ffffff" stroke="${col}" stroke-width="2.2"/>`;
      const pbx = offset ? bx : capX;
      const pby = offset ? by : capY - 17;
      s += `<circle cx="${pbx.toFixed(1)}" cy="${pby.toFixed(1)}" r="11.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
      s += text(pbx, pby + 0.5, String(q.pin), { size: 13, weight: 700, fill: '#ffffff' });
      if (answers) {
        const lbl = q.target.capital;
        const lw = Math.max(82, lbl.length * 7.1 + 14);
        s += rect(pbx - lw / 2, pby + 14, lw, 19, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(pbx, pby + 23.5, lbl, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
      titleOf: (q) => `${q.target.name} fővárosa:`,
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Válaszd ki a térképen jelölt országok fővárosát!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'fovaros', questions },
    title: 'Vaktérkép (Európa) — Fővárosok',
    instruction: 'Mi a térképen kiemelt európai országok fővárosa? Válaszd ki mindhárom ország esetén a helyes fővárost!',
    body,
  };
}

function buildHolVan(rng, level, isColor, uid) {
  const pool = COUNTRIES.filter((c) => c.tier <= level);
  const targets = pickSpacedXY(rng, pool, 3, 105, (c) => c.cx, (c) => c.cy);

  const geo = { tx: 14, ty: 24, scale: 1.0 };

  const body = (answers) => {
    const scope = `euh-${uid}-${answers ? 1 : 0}`;
    let s = isColor ? '' : bwPatterns('eu-bw');
    s += europeBaseSVG(isColor, geo, `${scope}-clip`);

    if (!answers) {
      s += `<g data-vk-map="1" data-vk-pixel="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="18">`;
      s += rect(geo.tx, geo.ty, EU_BOX.w * geo.scale, EU_BOX.h * geo.scale, { fill: 'transparent', stroke: 'none' });
      s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
      for (const c of COUNTRIES) {
        s += `<path d="${c.d}" fill="transparent" stroke="none" data-vk-zone="${c.id}"/>`;
        if (c.areaPx < 35) {
          s += `<circle cx="${c.cx}" cy="${c.cy}" r="14" fill="transparent" stroke="none" data-vk-zone="${c.id}"/>`;
        }
      }
      s += '</g></g>';
    } else {
      s += highlightCountriesSVG(targets.map((target) => ({ target })), isColor, geo);
      targets.forEach((t, i) => {
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        const { bx, by } = badgePos(t, geo);
        s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="11" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(bx, by + 0.5, String(i + 1), { size: 12.5, weight: 700, fill: '#ffffff' });
        const lw = Math.max(88, t.name.length * 7.1 + 14);
        s += rect(bx - lw / 2, by + 13, lw, 19, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(bx, by + 22.5, t.name, { size: 12, weight: 700, fill: col });
      });
    }

    s += drawLocateCardsSVG({
      targets, answers, isColor, rx: 676, rw: 310,
      heading: 'Jelöld a térképen!', subheading: 'Kattints a keresett országra',
      labelOf: (t) => t.name,
      subtitleOf: (t) => (level === 1 ? `Főváros: ${t.capital}` : 'Európai állam'),
      answerStatusOf: (t) => `✓ Főváros: ${t.capital}`,
      coordsOf: (t) => ({
        x: (geo.tx + t.cx * geo.scale).toFixed(1),
        y: (geo.ty + t.cy * geo.scale).toFixed(1),
        zone: t.id,
        tol: t.areaPx < 35 ? 18 : 8,
      }),
    });

    s += text(W / 2, H - 14, 'Forrás: Natural Earth (Public Domain) · Kattints vagy jelöld be a keresett európai országok helyét!', { size: 12.5, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'holvan', targets },
    title: 'Vaktérkép (Európa) — Hol van?',
    instruction: 'Keresd meg és jelöld be Európa vaktérképén a megadott három országot!',
    body,
  };
}

export default {
  id: 'europa',
  name: 'Vaktérkép (Európa)',
  hint: 'országok és fővárosok',
  build(rng, level, opts = {}) {
    const reqMode = ['orszag-terkep', 'fovaros', 'holvan', 'mix'].includes(opts.europaMode)
      ? opts.europaMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['orszag-terkep', 'fovaros', 'holvan'][(opts.index || 0) % 3]
      : reqMode;
    const isColor = opts.color !== false;
    const uid = opts.uid || 'eu';

    const built = mode === 'fovaros'
      ? buildFovaros(rng, level, isColor, uid)
      : mode === 'holvan'
        ? buildHolVan(rng, level, isColor, uid)
        : buildOrszagTerkep(rng, level, isColor, uid);

    return {
      ...built,
      kind: 'europa',
      weight: 1,
    };
  },
};
