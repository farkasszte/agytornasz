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

/* Tömör sziluett (árnyék). A Lucide ikonok NYITOTT vonalak: a puszta
   kitöltés lyukas, felismerhetetlen foltokat adna, ezért az alakot vastag,
   lekerekített körvonallal „húzzuk tele” — így a sziluett zárt és
   felismerhető marad. */
export function silhouette(icon, opts = {}) {
  const size = opts.size ?? 60;
  const width = Math.max(4.5, size * 0.16);
  return iconSVG(icon, { ...opts, fill: '#14181a', stroke: '#14181a', width });
}
