/* Emberi anatómia feladatlap-generátor: 14 témakör,
   2 játékmód (Névválasztós, Mutasd meg!), 3 nehézségi szint (magyar → pontosított → latin).
   Források: Wikimedia Commons (PD / CC BY-SA 3.0), Bioicons / Servier (CC BY 3.0) & DBCLS (CC BY 4.0). */

import { ANATOMY_TOPICS, ANATOMY_TOPIC_IDS } from '../data/anat-meta.js';
import { PIN_COLORS, drawChoiceCardsSVG, drawLocateCardsSVG } from './choice-ui.js';
import { svgWrap, text, rect } from '../svg.js';

const W = 1000, H = 640;

const SVG_CACHE = new Map();
const LOADERS = {
  csontvaz: () => import('../data/anat-csontvaz.js'),
  izomzat: () => import('../data/anat-izomzat.js'),
  agy: () => import('../data/anat-agy.js'),
  emeszto: () => import('../data/anat-emeszto.js'),
  sziv: () => import('../data/anat-sziv.js'),
  legzo: () => import('../data/anat-legzo.js'),
  vese: () => import('../data/anat-vese.js'),
  fog: () => import('../data/anat-fog.js'),
  sejt: () => import('../data/anat-sejt.js'),
  kez: () => import('../data/anat-kez.js'),
  idegsejt: () => import('../data/anat-idegsejt.js'),
  szem: () => import('../data/anat-szem.js'),
  ful: () => import('../data/anat-ful.js'),
  bor: () => import('../data/anat-bor.js'),
};

export async function ensureAnatomyTopics(topic = 'mix') {
  const want = ANATOMY_TOPIC_IDS.includes(topic) ? [topic] : ANATOMY_TOPIC_IDS;
  await Promise.all(want.map(async (id) => {
    if (!SVG_CACHE.has(id)) {
      const mod = await LOADERS[id]();
      SVG_CACHE.set(id, mod.default);
    }
  }));
}

export function isAnatomyReady(topic = 'mix') {
  const want = ANATOMY_TOPIC_IDS.includes(topic) ? [topic] : ANATOMY_TOPIC_IDS;
  return want.every((id) => SVG_CACHE.has(id));
}

function labelFor(part, level) {
  return level === 1 ? part[1] : level === 2 ? part[2] : part[3];
}

function scopeSvg(svgStr, scopeId) {
  const safe = scopeId.replace(/[^a-zA-Z0-9_-]/g, '');
  return svgStr
    .replace(/\bid="([^"]+)"/g, (_, id) => `id="${safe}_${id}"`)
    .replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${safe}_${id})`)
    .replace(/\b(xlink:href|href)="#([^"]+)"/g, (_, attr, id) => `${attr}="#${safe}_${id}"`);
}

function pickSpacedParts(rng, pool, count, scale, minCanvasDist) {
  const ordered = rng.shuffle(pool);
  for (const relax of [1, 0.75, 0.5, 0.25, 0]) {
    const req = minCanvasDist * relax;
    const picked = [];
    for (const p of ordered) {
      if (picked.every((q) => Math.hypot((p[4] - q[4]) * scale, (p[5] - q[5]) * scale) >= req)) {
        picked.push(p);
        if (picked.length === count) return picked;
      }
    }
  }
  return ordered.slice(0, count);
}

function fitDiagram(vb, vp, padX = 16, padY = 14) {
  const [vbX, vbY, vbW, vbH] = vb;
  const scale = Math.min((vp.w - padX * 2) / vbW, (vp.h - padY * 2) / vbH);
  const tx = vp.x + (vp.w - vbW * scale) / 2 - vbX * scale;
  const ty = vp.y + (vp.h - vbH * scale) / 2 - vbY * scale;
  return { scale, tx, ty };
}

function renderDiagramFrame(topic, artSvg, vp, geo, isColor, clipId) {
  const bwStyle = isColor ? '' : ' style="filter:grayscale(1) contrast(1.16)"';
  let s = `<defs><clipPath id="${clipId}"><rect x="${vp.x}" y="${vp.y}" width="${vp.w}" height="${vp.h}" rx="10"/></clipPath></defs>`;
  s += rect(vp.x, vp.y, vp.w, vp.h, { fill: '#fbfbf7', stroke: 'none', rx: 10 });
  s += `<g clip-path="url(#${clipId})"><g transform="translate(${geo.tx.toFixed(2)} ${geo.ty.toFixed(2)}) scale(${geo.scale.toFixed(4)})"${bwStyle}>${artSvg}</g></g>`;
  s += rect(vp.x, vp.y, vp.w, vp.h, { fill: 'none', stroke: '#cfd5cd', width: 1.5, rx: 10 });
  const badgeW = Math.max(130, topic.name.length * 10 + 34);
  s += rect(vp.x, 8, badgeW, 26, { fill: '#f4f6f0', stroke: '#cfd5cd', width: 1.1, rx: 6 });
  s += text(vp.x + 12, 21.5, topic.name, { size: 13.5, weight: 700, fill: '#14181a', anchor: 'start' });
  return s;
}

function buildValasztos(rng, topic, artRaw, level, isColor, uid) {
  const pool = level === 1
    ? topic.parts.filter((p) => p[6] <= 1)
    : topic.parts;

  const vp = { x: 16, y: 42, w: 618, h: 552 };
  const geo = fitDiagram(topic.vb, vp, 58, 16);
  const picked = pickSpacedParts(rng, pool, 3, geo.scale, 58).sort((a, b) => a[5] - b[5]);

  const midX = topic.vb[0] + topic.vb[2] * 0.52;
  const minY = vp.y + 24, maxY = vp.y + vp.h - 24;
  const sideY = { left: [], right: [] };
  const spacedY = (side, targetY) => {
    const prev = sideY[side];
    let y = Math.max(minY, Math.min(maxY, targetY));
    if (prev.length && Math.abs(y - prev[prev.length - 1]) < 46) {
      y = prev[prev.length - 1] + 46;
      if (y > maxY) {
        // Ha alul kifutna, toljuk feljebb a meglévőket is
        y = maxY;
        for (let k = prev.length - 1; k >= 0; k--) {
          const limit = y - (prev.length - k) * 46;
          if (prev[k] > limit) prev[k] = Math.max(minY, limit);
        }
      }
    }
    prev.push(y);
    return prev.length - 1;
  };

  const questions = picked.map((part, qi) => {
    const others = rng.shuffle(pool.filter((p) => p[0] !== part[0]));
    const wrongs = others.slice(0, 3);
    const choices = rng.shuffle([part, ...wrongs]).map((p) => labelFor(p, level));
    const ansLabel = labelFor(part, level);
    const mx = geo.tx + part[4] * geo.scale;
    const my = geo.ty + part[5] * geo.scale;
    const side = part[4] < midX ? 'left' : 'right';
    const bx = side === 'left' ? vp.x + 28 : vp.x + vp.w - 28;
    const slotIdx = spacedY(side, my);
    return {
      part,
      ansLabel,
      choices,
      ansIdx: choices.indexOf(ansLabel),
      pin: qi + 1,
      mx, my, bx, side, slotIdx,
    };
  });
  for (const q of questions) q.by = sideY[q.side][q.slotIdx];

  const body = (answers) => {
    const scope = `an-${uid}-${answers ? 1 : 0}`;
    const art = scopeSvg(artRaw, scope);
    let s = renderDiagramFrame(topic, art, vp, geo, isColor, `${scope}-clip`);

    // Jelzővonalak és sorszámozott jelvények
    questions.forEach((q, qi) => {
      const col = isColor ? PIN_COLORS[qi % PIN_COLORS.length] : '#14181a';
      s += `<line x1="${q.bx.toFixed(1)}" y1="${q.by.toFixed(1)}" x2="${q.mx.toFixed(1)}" y2="${q.my.toFixed(1)}" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`;
      s += `<circle cx="${q.mx.toFixed(1)}" cy="${q.my.toFixed(1)}" r="5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
      s += `<circle cx="${q.bx.toFixed(1)}" cy="${q.by.toFixed(1)}" r="13.5" fill="${col}" stroke="#ffffff" stroke-width="2.2"/>`;
      s += text(q.bx, q.by + 0.5, String(q.pin), { size: 14, weight: 700, fill: '#ffffff' });

      if (answers) {
        const lbl = q.ansLabel;
        const lw = Math.max(88, lbl.length * 6.8 + 14);
        const lx = q.side === 'left' ? q.bx + 17 : q.bx - 17 - lw;
        const ly = q.by - 10;
        s += rect(lx, ly, lw, 20, { fill: '#ffffff', fillOpacity: '0.94', stroke: col, width: 1.2, rx: 4 });
        s += text(lx + lw / 2, ly + 10.5, lbl, { size: 12, weight: 700, fill: col });
      }
    });

    s += drawChoiceCardsSVG({
      questions, answers, isColor, rx: 656, rw: 330, yStart: 26,
      questionTitle: 'Melyik rész látható itt?',
    });

    s += text(W / 2, H - 14, `Forrás: ${topic.source} · Válaszd ki a számozott jelölésekhez tartozó anatómiai részt!`, { size: 12, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'valasztos', topic: topic.id, level, questions },
    title: `Anatómia — ${topic.name} (választós)`,
    instruction: level === 3
      ? `Nevezd meg latinul a(z) ${topic.name.toLowerCase()} ábráján jelölt három anatómiai részt!`
      : `Mely részek láthatók a(z) ${topic.name.toLowerCase()} ábráján megjelölve? Válaszd ki mindháromnál a helyeset!`,
    body,
  };
}

function buildMutasd(rng, topic, artRaw, level, isColor, uid) {
  const pool = level === 1
    ? topic.parts.filter((p) => p[6] <= 1)
    : topic.parts;

  const vp = { x: 16, y: 42, w: 710, h: 552 };
  const geo = fitDiagram(topic.vb, vp, 16, 14);
  const hitR = level === 1 ? 30 : 25;
  const targets = pickSpacedParts(rng, pool, 3, geo.scale, 68);

  const body = (answers) => {
    const scope = `am-${uid}-${answers ? 1 : 0}`;
    const art = scopeSvg(artRaw, scope);
    let s = renderDiagramFrame(topic, art, vp, geo, isColor, `${scope}-clip`);

    if (!answers) {
      s += rect(vp.x, vp.y, vp.w, vp.h, {
        fill: 'transparent', stroke: 'none',
        extra: ` data-vk-map="1" data-vk-pixel="1" data-r20="${hitR}"`,
      });
    } else {
      targets.forEach((t, i) => {
        const cx = geo.tx + t[4] * geo.scale;
        const cy = geo.ty + t[5] * geo.scale;
        const col = isColor ? PIN_COLORS[i % PIN_COLORS.length] : '#14181a';
        const lbl = labelFor(t, level);
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${hitR}" fill="${col}" fill-opacity="0.14" stroke="${col}" stroke-width="1.6" stroke-dasharray="4 3"/>`;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="10.5" fill="${col}" stroke="#ffffff" stroke-width="2"/>`;
        s += text(cx, cy + 0.5, String(i + 1), { size: 12, weight: 700, fill: '#ffffff' });
        const lw = Math.max(92, lbl.length * 7 + 16);
        const lx = Math.max(vp.x + 8, Math.min(vp.x + vp.w - lw - 8, cx - lw / 2));
        s += rect(lx, cy + 14, lw, 20, { fill: '#ffffff', fillOpacity: '0.95', stroke: col, width: 1.2, rx: 4 });
        s += text(lx + lw / 2, cy + 24, lbl, { size: 12, weight: 700, fill: col });
      });
    }

    s += drawLocateCardsSVG({
      targets, answers, isColor, rx: 744, rw: 242,
      heading: 'Jelöld az ábrán!', subheading: 'Bökj vagy karikázd be a helyét',
      labelOf: (t) => labelFor(t, level),
      subtitleOf: (t) => (level === 3 ? (answers ? `Magyarul: ${t[1]}` : `${topic.name} · latin`) : topic.name),
      answerStatusOf: () => '✓ Helye az ábrán jelölve',
      coordsOf: (t) => ({
        x: (geo.tx + t[4] * geo.scale).toFixed(1),
        y: (geo.ty + t[5] * geo.scale).toFixed(1),
      }),
    });

    s += text(W / 2, H - 14, `Forrás: ${topic.source} · Keresd meg és jelöld az ábrán a kért anatómiai részeket!`, { size: 12, fill: '#59625f' });
    return svgWrap(W, H, s);
  };

  return {
    model: { mode: 'mutasd', topic: topic.id, level, hitR, targets },
    title: `Anatómia — ${topic.name} (Mutasd meg!)`,
    instruction: level === 3
      ? `Keresd meg és jelöld a(z) ${topic.name.toLowerCase()} ábráján a latinul megadott anatómiai részeket!`
      : `Keresd meg és jelöld a(z) ${topic.name.toLowerCase()} ábráján a három megadott rész helyét!`,
    body,
  };
}

export default {
  id: 'anatomia',
  name: 'Anatómia',
  hint: '14 témakör: csontváz, szervrendszerek, sejt…',
  build(rng, level, opts = {}) {
    const reqMode = ['valasztos', 'mutasd', 'mix'].includes(opts.anatomiaMode)
      ? opts.anatomiaMode
      : 'mix';
    const mode = reqMode === 'mix'
      ? ['valasztos', 'mutasd'][(opts.index || 0) % 2]
      : reqMode;
    const reqTopic = ANATOMY_TOPIC_IDS.includes(opts.anatomiaTopic)
      ? opts.anatomiaTopic
      : 'mix';
    const topicId = reqTopic === 'mix'
      ? ANATOMY_TOPIC_IDS[(opts.index || 0) % ANATOMY_TOPIC_IDS.length]
      : reqTopic;

    const topic = ANATOMY_TOPICS[topicId];
    const artRaw = SVG_CACHE.get(topicId);
    if (!artRaw) throw new Error(`Hiányzó anatómia SVG-csomag: ${topicId}`);

    const isColor = opts.color !== false;
    const uid = opts.uid || `${mode}-${topicId}`;

    const built = mode === 'mutasd'
      ? buildMutasd(rng, topic, artRaw, level, isColor, uid)
      : buildValasztos(rng, topic, artRaw, level, isColor, uid);

    return {
      ...built,
      kind: 'anatomia',
      weight: 1,
    };
  },
};
