import { sheetHTML } from './sheet.js';
import { inject } from '@vercel/analytics';

const frame = document.getElementById('heroStage');

function fitStage(stage) {
  const page = stage?.querySelector('.page');
  if (!page) return;
  const base = Number(stage.dataset.base) || stage.clientWidth;
  if (!base) return;
  const s = base / 793.7;
  page.style.setProperty('--ps', s);
  page.style.transformOrigin = 'top left';
  page.style.transform = `scale(${s})`;
  stage.style.height = Math.round(1122.5 * s) + 'px';
}

function measure() {
  if (!frame) return;
  frame.style.width = '';
  frame.dataset.base = String(frame.clientWidth);
  fitStage(frame);
}

if (frame) {
  const html = sheetHTML({
    counts: { sudoku: 1, trail: 1 },
    variants: {},
    level: 2,
    seed: 417,
    answers: false,
    head: { name: '', date: '', group: '' },
  });
  const tmp = document.createElement('div');
  tmp.innerHTML = html;
  const page = tmp.querySelector('.page');
  if (page) frame.appendChild(page);
  requestAnimationFrame(measure);
  new ResizeObserver(measure).observe(frame);
  window.addEventListener('resize', measure);
}

if (import.meta.env.PROD) inject();

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
