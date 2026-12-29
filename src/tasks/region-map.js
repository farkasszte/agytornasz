/* Közös vaktérkép-generátor a kontinensekhez és az USA államaihoz (Natural Earth 50m).
   3 játékmód: Terület térkép (ország/állam), Fővárosok, Hol van? (poligon-zónás kattintással). */

import { PIN_COLORS, bwPatterns, pickSpacedXY, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

export function createRegionMapTask({
  id,
  name,
  hint,
  modeOptKey,
  box,
  context = [],
  frames = [],
  items: rawItems,
  terkepModeId = 'orszag-terkep',
  terkepTitle = 'Ország térkép',
  terkepQuestion = 'Melyik ország?',
  terkepInstr = 'Mely országok láthatók kiemelve a térképen? Válassz a négy-négy lehetőség közül!',
  fovarosInstr = 'Mi a térképen kiemelt területek fővárosa? Válaszd ki mindhárom esetén a helyes választ!',
  holvanInstr = 'Keresd meg és jelöld be a vaktérképen a megadott három területet!',
  holvanSub = 'Kattints a keresett területre',
  entityType = 'Ország',
  sourceLabel = 'Forrás: Natural Earth (Public Domain)',
  microDots = false,
}) {
  const ITEMS = rawItems.map(([itemId, itemName, capital, tier, cx, cy, capX, capY, areaPx, d]) => ({
    id: itemId, name: itemName, capital, tier, cx, cy, capX, capY, areaPx, d,
  }));

  const bwPfx = `${id.replace(/[^a-z0-9]/gi, '')}-bw`;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  function pickDistractors(rng, target, pool, level) {
    const others = pool.filter((c) => c.id !== target.id);
    if (level === 3 && others.length > 6) {
      const near = [...others]
        .sort((a, b) => Math.hypot(a.cx - target.cx, a.cy - target.cy) - Math.hypot(b.cx - target.cx, b.cy - target.cy))
        .slice(0, 7);
      return rng.shuffle(near).slice(0, 3);
    }
    if (level === 1 && others.length > 10) {
      const far = [...others]
        .sort((a, b) => Math.hypot(b.cx - target.cx, b.cy - target.cy) - Math.hypot(a.cx - target.cx, a.cy - target.cy))
        .slice(0, 11);
      return rng.shuffle(far).slice(0, 3);
    }
    return rng.shuffle(others).slice(0, 3);
  }

  function placeBadges(list, geo, anchorOf) {
    const frameW = box.w * geo.scale;
    const frameH = box.h * geo.scale;
    const xLo = geo.tx + 18, xHi = geo.tx + frameW - 18;
    const yLo = geo.ty + 18, yHi = geo.ty + frameH - 22;
    const placed = [];

    return list.map((item) => {
      const a = anchorOf(item);
      const mx = clamp(a.x, geo.tx + 10, geo.tx + frameW - 10);
      const my = clamp(a.y, geo.ty + 10, geo.ty + frameH - 10);
      if (item.target.areaPx >= 700) {
        const res = { mx, my, bx: clamp(mx, xLo, xHi), by: clamp(my, yLo, yHi), offset: false };
        placed.push(res);
        return res;
      }

      const dist = item.target.areaPx < 35 ? 28 : 34;
      let best = null;
      let bestScore = -1e9;
      for (let k = 0; k < 12; k++) {
        const ang = (Math.PI * 2 * k) / 12;
        const bx = clamp(mx + Math.cos(ang) * dist, xLo, xHi);
        const by = clamp(my + Math.sin(ang) * dist, yLo, yHi);
        const actualD = Math.hypot(bx - mx, by - my);
        if (actualD < 18) continue;

        let score = actualD * 0.4;
        // Prefer staying clear of previously placed badges and other selected targets
        for (const p of placed) {
          score += Math.min(48, Math.hypot(bx - p.bx, by - p.by)) * 2.0;
          score += Math.min(40, Math.hypot(bx - p.mx, by - p.my)) * 1.2;
        }
        for (const o of list) {
          if (o === item) continue;
          const oa = anchorOf(o);
          score += Math.min(40, Math.hypot(bx - oa.x, by - oa.y)) * 1.5;
        }
        // Prefer directions away from dense neighboring country centroids (e.g. open sea/gulf)
        let nearPenalty = 0;
        for (const c of ITEMS) {
          if (c.id === item.target.id) continue;
          const cxp = geo.tx + c.cx * geo.scale;
          const cyp = geo.ty + c.cy * geo.scale;
          const d = Math.hypot(bx - cxp, by - cyp);
          if (d < 42) nearPenalty += (42 - d) * 0.65;
        }
        score -= nearPenalty;
        if (score > bestScore) {
          bestScore = score;
          best = { mx, my, bx, by, offset: true };
        }
      }
      const chosen = best || {
        mx, my,
        bx: clamp(mx + 30, xLo, xHi),
        by: clamp(my - 20, yLo, yHi),
        offset: true,
      };
      placed.push(chosen);
      return chosen;
    });
  }

  function regionBaseSVG(isColor, geo, clipId) {
    const frameW = box.w * geo.scale;
    const frameH = box.h * geo.scale;
    const seaFill = isColor ? '#e8f1f8' : '#f3f4f0';
    const ctxFill = isColor ? '#e4e7df' : '#eaebe7';
    const ctxStroke = isColor ? '#c5cbc1' : '#c9cdc6';
    const landFill = isColor ? '#fafaf5' : '#ffffff';
    const landStroke = isColor ? '#6b7571' : '#555e5b';

    let s = `<defs><clipPath id="${clipId}"><rect x="${geo.tx}" y="${geo.ty}" width="${frameW.toFixed(1)}" height="${frameH.toFixed(1)}" rx="10"/></clipPath></defs>`;
    s += rect(geo.tx, geo.ty, frameW, frameH, { fill: seaFill, stroke: '#cfd5cd', width: 1.5, rx: 10 });
    s += `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    for (const d of context) {
      s += `<path d="${d}" fill="${ctxFill}" stroke="${ctxStroke}" stroke-width="${(0.8 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
    }
    for (const c of ITEMS) {
      s += `<path d="${c.d}" fill="${landFill}" stroke="${landStroke}" stroke-width="${(0.95 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
      if (microDots && c.areaPx < 30) {
        s += `<circle cx="${c.cx}" cy="${c.cy}" r="${(4.8 / geo.scale).toFixed(2)}" fill="none" stroke="${landStroke}" stroke-width="${(1.1 / geo.scale).toFixed(2)}" stroke-dasharray="2 2"/>`;
      }
    }
    for (const [fx, fy, fw, fh] of frames) {
      s += rect(fx, fy, fw, fh, { fill: 'none', stroke: '#9aa39f', width: 1.2 / geo.scale, rx: 6, extra: ' stroke-dasharray="4 3"' });
    }
    s += '</g></g>';
    return s;
  }

  function highlightSVG(questions, isColor, geo, clipId) {
    let s = `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      const fill = isColor ? col : `url(#${bwPfx}-${qi % 3})`;
      s += `<path d="${q.target.d}" fill="${fill}" fill-opacity="${isColor ? '0.46' : '0.72'}" stroke="${col}" stroke-width="${(2.6 / geo.scale).toFixed(2)}" stroke-linejoin="round"/>`;
    });
    s += '</g></g>';
    return s;
  }

  function buildTerkep(rng, level, isColor, uid) {
    const pool = ITEMS.filter((c) => c.tier <= level);
    const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 70 : 102, (c) => c.cx, (c) => c.cy);

    const questions = targets.map((t, qi) => {
      const wrongs = pickDistractors(rng, t, pool, level).map((c) => c.name);
      const choices = rng.shuffle([t.name, ...wrongs]);
      return { target: t, choices, ansIdx: choices.indexOf(t.name), pin: qi + 1 };
    });

    const geo = { tx: 14, ty: 24, scale: 1.0 };

    const body = (answers) => {
      const scope = `${bwPfx}t-${uid}-${answers ? 1 : 0}`;
      let s = isColor ? '' : bwPatterns(bwPfx);
      s += regionBaseSVG(isColor, geo, `${scope}-clip`);
      s += highlightSVG(questions, isColor, geo, `${scope}-clip`);

      const badges = placeBadges(questions, geo, (q) => ({
        x: geo.tx + q.target.cx * geo.scale,
        y: geo.ty + q.target.cy * geo.scale,
      }));

      questions.forEach((q, qi) => {
        const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
        const { mx, my, bx, by, offset } = badges[qi];
        if (offset) {
          if (q.target.areaPx < 35) {
            s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="8" fill="none" stroke="${col}" stroke-width="1.6" stroke-dasharray="3 2"/>`;
          } else {
            s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3.4" fill="${col}" stroke="#ffffff" stroke-width="1.2"/>`;
          }
          s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="1.8"/>`;
        }
        s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(bx, by + 0.5, String(q.pin), { size: 12, weight: 700, fill: '#ffffff' });
        if (answers) {
          const lw = Math.max(92, q.target.name.length * 7.1 + 14);
          const lx = clamp(bx - lw / 2, geo.tx + 6, geo.tx + box.w * geo.scale - lw - 6);
          const ly = by + 35 > geo.ty + box.h * geo.scale - 6 ? by - 34 : by + 14;
          s += rect(lx, ly, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
          s += text(lx + lw / 2, ly + 10, q.target.name, { size: 12, weight: 700, fill: col });
        }
      });

      s += drawChoiceCardsSVG({
        questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
        questionTitle: terkepQuestion,
      });

      s += text(W / 2, H - 14, `${sourceLabel} · ${terkepQuestion}`, { size: 12.5, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { mode: terkepModeId, questions },
      title: `${name} — ${terkepTitle}`,
      instruction: terkepInstr,
      body,
    };
  }

  function buildFovaros(rng, level, isColor, uid) {
    const pool = ITEMS.filter((c) => c.tier <= level);
    const targets = pickSpacedXY(rng, pool, 3, level === 3 ? 70 : 102, (c) => c.cx, (c) => c.cy);

    const questions = targets.map((t, qi) => {
      const wrongs = pickDistractors(rng, t, pool, level).map((c) => c.capital);
      const choices = rng.shuffle([t.capital, ...wrongs]);
      return { target: t, choices, ansIdx: choices.indexOf(t.capital), pin: qi + 1 };
    });

    const geo = { tx: 14, ty: 24, scale: 1.0 };

    const body = (answers) => {
      const scope = `${bwPfx}c-${uid}-${answers ? 1 : 0}`;
      let s = isColor ? '' : bwPatterns(bwPfx);
      s += regionBaseSVG(isColor, geo, `${scope}-clip`);
      s += highlightSVG(questions, isColor, geo, `${scope}-clip`);

      const badges = placeBadges(questions, geo, (q) => ({
        x: geo.tx + q.target.capX * geo.scale,
        y: geo.ty + q.target.capY * geo.scale,
      }));

      questions.forEach((q, qi) => {
        const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
        const capX = clamp(geo.tx + q.target.capX * geo.scale, geo.tx + 12, geo.tx + box.w * geo.scale - 12);
        const capY = clamp(geo.ty + q.target.capY * geo.scale, geo.ty + 12, geo.ty + box.h * geo.scale - 12);
        const { bx, by, offset } = badges[qi];
        if (offset) {
          s += `<line x1="${capX.toFixed(1)}" y1="${capY.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="1.7"/>`;
        }
        s += `<circle cx="${capX.toFixed(1)}" cy="${capY.toFixed(1)}" r="4.5" fill="#ffffff" stroke="${col}" stroke-width="2.1"/>`;
        const pbx = offset ? bx : clamp(capX, geo.tx + 18, geo.tx + box.w * geo.scale - 18);
        const pby = offset ? by : clamp(capY - 16, geo.ty + 16, geo.ty + box.h * geo.scale - 26);
        s += `<circle cx="${pbx.toFixed(1)}" cy="${pby.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(pbx, pby + 0.5, String(q.pin), { size: 12, weight: 700, fill: '#ffffff' });
        if (answers) {
          const lbl = q.target.capital;
          const lw = Math.max(82, lbl.length * 7.1 + 14);
          const lx = clamp(pbx - lw / 2, geo.tx + 6, geo.tx + box.w * geo.scale - lw - 6);
          const ly = pby + 34 > geo.ty + box.h * geo.scale - 6 ? pby - 33 : pby + 14;
          s += rect(lx, ly, lw, 19, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
          s += text(lx + lw / 2, ly + 9.5, lbl, { size: 12, weight: 700, fill: col });
        }
      });

      s += drawChoiceCardsSVG({
        questions, answers, isColor, rx: 672, rw: 314, yStart: 24, cardStep: 194, cardH: 182,
        titleOf: (q) => `${q.target.name} fővárosa:`,
      });

      s += text(W / 2, H - 14, `${sourceLabel} · Válaszd ki a térképen jelölt területek fővárosát!`, { size: 12.5, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { mode: 'fovaros', questions },
      title: `${name} — Fővárosok`,
      instruction: fovarosInstr,
      body,
    };
  }

  function buildHolVan(rng, level, isColor, uid) {
    const pool = ITEMS.filter((c) => c.tier <= level);
    const targets = pickSpacedXY(rng, pool, 3, 102, (c) => c.cx, (c) => c.cy);

    const geo = { tx: 14, ty: 24, scale: 1.0 };

    const body = (answers) => {
      const scope = `${bwPfx}h-${uid}-${answers ? 1 : 0}`;
      let s = isColor ? '' : bwPatterns(bwPfx);
      s += regionBaseSVG(isColor, geo, `${scope}-clip`);

      if (!answers) {
        s += `<g data-vk-map="1" data-vk-pixel="1" data-tx="${geo.tx}" data-ty="${geo.ty}" data-scale="${geo.scale}" data-r20="18">`;
        s += rect(geo.tx, geo.ty, box.w * geo.scale, box.h * geo.scale, { fill: 'transparent', stroke: 'none' });
        s += `<g transform="translate(${geo.tx} ${geo.ty}) scale(${geo.scale})">`;
        for (const c of ITEMS) {
          s += `<path d="${c.d}" fill="transparent" stroke="none" data-vk-zone="${c.id}"/>`;
          if (c.areaPx < 35) {
            s += `<circle cx="${c.cx}" cy="${c.cy}" r="14" fill="transparent" stroke="none" data-vk-zone="${c.id}"/>`;
          }
        }
        s += '</g></g>';
      } else {
        s += highlightSVG(targets.map((target) => ({ target })), isColor, geo, `${scope}-clip`);
        const badges = placeBadges(targets.map((target) => ({ target })), geo, (t) => ({
          x: geo.tx + t.target.cx * geo.scale,
          y: geo.ty + t.target.cy * geo.scale,
        }));
        targets.forEach((t, i) => {
          const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
          const { mx, my, bx, by, offset } = badges[i];
          if (offset) {
            s += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3.2" fill="${col}" stroke="#ffffff" stroke-width="1.1"/>`;
            s += `<line x1="${mx.toFixed(1)}" y1="${my.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="1.6"/>`;
          }
          s += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
          s += text(bx, by + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
          const lw = Math.max(88, t.name.length * 7.1 + 14);
          const lx = clamp(bx - lw / 2, geo.tx + 6, geo.tx + box.w * geo.scale - lw - 6);
          const ly = by + 33 > geo.ty + box.h * geo.scale - 6 ? by - 32 : by + 13;
          s += rect(lx, ly, lw, 19, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
          s += text(lx + lw / 2, ly + 9.5, t.name, { size: 12, weight: 700, fill: col });
        });
      }

      s += drawLocateCardsSVG({
        targets, answers, isColor, rx: 676, rw: 310,
        heading: 'Jelöld a térképen!', subheading: holvanSub,
        labelOf: (t) => t.name,
        subtitleOf: (t) => (level === 1 ? `Főváros: ${t.capital}` : entityType),
        answerStatusOf: (t) => `✓ Főváros: ${t.capital}`,
        coordsOf: (t) => ({
          x: (geo.tx + t.cx * geo.scale).toFixed(1),
          y: (geo.ty + t.cy * geo.scale).toFixed(1),
          zone: t.id,
          tol: t.areaPx < 35 ? 18 : 8,
        }),
      });

      s += text(W / 2, H - 14, `${sourceLabel} · Kattints vagy jelöld be a keresett helyeket!`, { size: 12.5, fill: '#59625f' });
      return svgWrap(W, H, s);
    };

    return {
      model: { mode: 'holvan', targets },
      title: `${name} — Hol van?`,
      instruction: holvanInstr,
      body,
    };
  }

  return {
    id,
    name,
    hint,
    build(rng, level, opts = {}) {
      const req = opts[modeOptKey];
      const reqMode = [terkepModeId, 'fovaros', 'holvan', 'mix'].includes(req) ? req : 'mix';
      const mode = reqMode === 'mix'
        ? [terkepModeId, 'fovaros', 'holvan'][(opts.index || 0) % 3]
        : reqMode;
      const isColor = opts.color !== false;
      const uid = opts.uid || id;

      const built = mode === 'fovaros'
        ? buildFovaros(rng, level, isColor, uid)
        : mode === 'holvan'
          ? buildHolVan(rng, level, isColor, uid)
          : buildTerkep(rng, level, isColor, uid);

      return {
        ...built,
        kind: id,
        weight: 1,
      };
    },
  };
}
