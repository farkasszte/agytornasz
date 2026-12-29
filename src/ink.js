/* Érintőképernyős „toll": feladatonkénti vászon, amin ujjal vagy tollal
   lehet dolgozni. A vonalakat feladatonként tárolja, és a feladat
   méretéhez igazítja — így a szabadkézi mód csak azokon a feladatokon
   jelenik meg, amelyeknek nincs saját interakciójuk. */

import { INK_BLUE } from './palette.js';

const PEN = INK_BLUE;
const WIDTH = 6; // canvas px (2× méret)
const SCALE = 2;

export class InkLayer {
  constructor(root) {
    this.root = root;
    this.strokes = new Map(); // taskIndex -> [stroke, …]
    /* A visszavonás egységes: minden vonás a közös verembe kerül
       (`onStroke`), így a Vissza az egész lapon időrendben működik. */
    this.onStroke = null;
    this.active = false;
    this.current = null;
    this.onChange = null;
  }

  attach() {
    // egyetlen globális figyelő: a vásznon kívül felengedett pointer se
    // hagyja „beragadva” a vonalat (a vásznankénti listener szivárogna)
    if (!this._globalBound) {
      this._globalBound = true;
      window.addEventListener('pointerup', () => { if (this._endStroke) this._endStroke(); });
    }
    const bodies = [...this.root.querySelectorAll('.page:not(.page--answer) .task__body')];
    bodies.forEach((body, i) => {
      if (body.querySelector('canvas.ink-task')) return;
      const key = body.closest('.task')?.dataset.uid || String(i);
      const c = document.createElement('canvas');
      c.className = 'ink-task';
      c.width = Math.max(2, Math.round(body.clientWidth * SCALE));
      c.height = Math.max(2, Math.round(body.clientHeight * SCALE));
      c.dataset.task = key;
      c.setAttribute('aria-hidden', 'true');
      body.appendChild(c);
      this._bind(c, key);
    });
    this.redraw();
  }

  setActive(on) {
    this.active = !!on;
    this.root.classList.toggle('ink-on', this.active);
    return this.active;
  }

  clear() {
    this.strokes.clear();
    this.redraw();
  }

  /* egy konkrét vonás törlése (a közös visszavonási veremből hívva) */
  removeStroke(idx, stroke) {
    const arr = this.strokes.get(idx) || [];
    const i = arr.indexOf(stroke);
    if (i >= 0) arr.splice(i, 1);
    if (!arr.length) this.strokes.delete(idx);
    this._paint(idx);
    this._changed();
  }

  get hasInk() {
    for (const arr of this.strokes.values()) if (arr.length) return true;
    return false;
  }

  redraw() {
    const canvases = [...this.root.querySelectorAll('.page:not(.page--answer) .task__body > canvas.ink-task')];
    canvases.forEach((c) => this._paint(c.dataset.task, c));
    this._changed();
  }

  _changed() {
    if (this.onChange) this.onChange(this);
  }

  _paint(key, canvas) {
    const c = canvas || [...this.root.querySelectorAll('.page:not(.page--answer) canvas.ink-task')].find((el) => el.dataset.task === String(key));
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = PEN;
    ctx.lineWidth = WIDTH;
    const arr = this.strokes.get(key) || [];
    for (const st of arr) {
      if (!st.points.length) continue;
      ctx.beginPath();
      ctx.moveTo(st.points[0][0] * c.width, st.points[0][1] * c.height);
      if (st.points.length === 1) {
        ctx.lineTo(st.points[0][0] * c.width + 0.1, st.points[0][1] * c.height);
      } else {
        for (let i = 1; i < st.points.length; i++) ctx.lineTo(st.points[i][0] * c.width, st.points[i][1] * c.height);
      }
      ctx.stroke();
    }
  }

  _pt(canvas, e) {
    const r = canvas.getBoundingClientRect();
    const round = (v) => Math.round(v * 10000) / 10000;
    return [
      round((e.clientX - r.left) / Math.max(1, r.width)),
      round((e.clientY - r.top) / Math.max(1, r.height)),
    ];
  }

  _bind(canvas, key) {
    const start = (e) => {
      if (!this.active) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* szintetikus esemény */ }
      this.current = { points: [this._pt(canvas, e)] };
      this._endStroke = () => end(); // a globális pointerup hívja
      if (!this.strokes.has(key)) this.strokes.set(key, []);
      this.strokes.get(key).push(this.current);
      this._paint(key, canvas);
    };

    const move = (e) => {
      if (!this.current) return;
      e.preventDefault();
      const p = this._pt(canvas, e);
      const last = this.current.points[this.current.points.length - 1];
      const dx = (p[0] - last[0]) * canvas.width, dy = (p[1] - last[1]) * canvas.height;
      if (dx * dx + dy * dy < 4) return;
      this.current.points.push(p);
      this._paint(key, canvas);
    };

    const end = (e) => {
      if (!this.current) return;
      const stroke = this.current;
      // a rögzítés feloldása dobhat (szintetikus esemény, már feloldott pointer)
      try { canvas.releasePointerCapture?.(e?.pointerId); } catch { /* nem baj */ }
      this.current = null;
      this._endStroke = null;
      // a vonás a közös verembe kerül (időrendben visszavonható)
      if (stroke.points.length) this.onStroke?.(key, stroke);
      this._changed();
    };

    canvas.addEventListener('pointerdown', start);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);

  }
}
