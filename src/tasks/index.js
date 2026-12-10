import szamkereso from './szamkereso.js';
import szokereso from './szokereso.js';
import jelkod from './jelkod.js';
import labirintus from './labirintus.js';
import trail from './trail.js';
import sorozat from './sorozat.js';
import tukor from './tukor.js';
import sudoku from './sudoku.js';
import stroop from './stroop.js';

export const TASK_LIST = [
  szamkereso,
  szokereso,
  jelkod,
  labirintus,
  trail,
  sorozat,
  tukor,
  sudoku,
  stroop,
];

export const TASKS = Object.fromEntries(TASK_LIST.map((t) => [t.id, t]));

export const ICONS = {
  szamkereso:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16" stroke="currentColor" stroke-width="1.2"/>',
  szokereso:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M6 10l12-4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 7h.01M11 6h.01M15 5h.01M9 13h.01M13 12h.01M17 11h.01M8 17h.01M12 16h.01M16 15h.01" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  jelkod:
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/><path d="M12 4v2M12 18v2M4 12h2M18 12h2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  labirintus:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 4v6h6v5H8v5" fill="none" stroke="currentColor" stroke-width="1.6"/>',
  trail:
    '<circle cx="6" cy="6" r="2.2" fill="currentColor"/><circle cx="18" cy="8" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="9" cy="17" r="2.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 6.5l8 1M17 10l-6 5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>',
  sorozat:
    '<path d="M3 17l5-5 4 3 6-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="3" cy="17" r="1.6" fill="currentColor"/><circle cx="8" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/><circle cx="18" cy="7" r="1.6" fill="currentColor"/>',
  tukor:
    '<path d="M11 3v18" stroke="currentColor" stroke-width="1.6" stroke-dasharray="2 2"/><path d="M8 8h8v8H8z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 12H3M21 12h-5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  sudoku:
    '<path d="M4 4h16v16H4z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="1.6"/><rect x="5.5" y="5.5" width="4" height="4" fill="currentColor"/><rect x="13.5" y="13.5" width="4" height="4" fill="currentColor"/>',
  stroop:
    '<circle cx="9" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="15" cy="14" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 5l0 3M5 16h3" stroke="currentColor" stroke-width="1.4"/>',
};
