/* Apró SVG-segédek: minden feladat SVG-be (vagy HTML-be) rajzol,
   így a nyomtatás vektoros marad. */

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function svgWrap(w, h, inner, extra = '') {
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg" role="img"${extra}>${inner}</svg>`;
}

export function text(x, y, s, { size = 20, cls = 'tsk-num', anchor = 'middle', weight = null, fill = null, opacity = null, extra = '' } = {}) {
  const w = weight ? ` font-weight="${weight}"` : '';
  // inline style: erősebb, mint a .tsk-* osztályok CSS fill-je
  const f = fill ? ` style="fill:${fill}"` : '';
  const o = opacity != null ? ` opacity="${opacity}"` : '';
  return `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" text-anchor="${anchor}" dominant-baseline="central"${w}${f}${o}${extra}>${esc(s)}</text>`;
}

export function line(x1, y1, x2, y2, stroke = '#14181a', width = 3, extra = '') {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="square"${extra}/>`;
}

export const BRAND_MARK = '<svg class="sheet-brand__mark" viewBox="0 0 32 32" aria-hidden="true">'
  + '<rect x="1" y="1" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2"/>'
  + '<path d="M16 2v28M2 16h28" stroke="currentColor" stroke-width="1.2" opacity=".4"/>'
  + '<rect x="5.2" y="5.2" width="6.6" height="6.6" fill="currentColor"/>'
  + '<circle cx="23.4" cy="8.5" r="3.4" fill="none" stroke="currentColor" stroke-width="2"/>'
  + '<path d="M8.5 19.6l3.6 6.6H4.9z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/>'
  + '<path d="M23.4 19.4l3.7 3.7-3.7 3.7-3.7-3.7z" fill="currentColor"/>'
  + '</svg>';

export function rect(x, y, w, h, { fill = 'none', stroke = 'none', width = 0, rx = 0, extra = '' } = {}) {
  const sw = width ? ` stroke-width="${width}"` : '';
  const st = stroke !== 'none' ? ` stroke="${stroke}"` : '';
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${st}${sw}${extra}/>`;
}
