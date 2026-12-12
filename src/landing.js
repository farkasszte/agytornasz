import { renderPageHTML } from './page-render.js';
import { Rng } from './rng.js';
import { PALETTE } from './palette.js';
import { sudokuMini } from './tasks/sudoku.js';
import trail from './tasks/trail.js';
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
  const opts = { color: true, palette: PALETTE };
  const units = [
    { ...sudokuMini.build(new Rng('417|sudoku|0|0|2'), 2, opts), id: 'sudoku', uid: 'sudoku-0-0', no: 1 },
    { ...trail.build(new Rng('417|trail|0|0|2'), 2, opts), id: 'trail', uid: 'trail-0-0', no: 2 },
  ];
  const html = renderPageHTML(units, {
    cfg: { level: 2, seed: 417, color: true, head: { name: '', date: '', group: '' } },
    index: 1,
    total: 1,
    answer: false,
    totalJobs: 2,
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
