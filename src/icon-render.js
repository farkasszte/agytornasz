/* Ikon-rajzolás a feladatokhoz: a 24×24-es Lucide ábrát adott méretbe,
   elforgatva / tükrözve rajzolja. A vonalvastagság képernyő-pxben értendő
   (a csoport skálázása miatt vissza kell osztani). */

import { ICON_VIEWBOX } from './icons.js';

export function iconSVG(icon, {
  x = 0, y = 0, size = 60,
  stroke = '#14181a', fill = 'none', width = 3,
  rotate = 0, mirror = false,
} = {}) {
  const s = size / ICON_VIEWBOX;
  const cx = x + size / 2, cy = y + size / 2;
  const t = `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${rotate}) scale(${(mirror ? -s : s).toFixed(4)} ${s.toFixed(4)}) translate(${-ICON_VIEWBOX / 2} ${-ICON_VIEWBOX / 2})`;
  const w = stroke === 'none' ? '' : ` stroke="${stroke}" stroke-width="${(width / s).toFixed(3)}" stroke-linecap="round" stroke-linejoin="round"`;
  return `<g transform="${t}" fill="${fill}"${w}>${icon.body}</g>`;
}

/* tömör sziluett (árnyék): kitöltött, körvonal nélkül */
export function silhouette(icon, opts = {}) {
  return iconSVG(icon, { ...opts, fill: '#14181a', stroke: 'none' });
}
