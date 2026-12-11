/* Feladatonkénti interakció: a szabadkézi vonal helyett a feladat saját
   szabálya szerint lehet dolgozni. Csak akkor aktív, ha a „Rajz mód" be van
   kapcsolva — így a nyomtatás és a megoldókulcs változatlan marad. */

const OK = '#157a43';
const BAD = '#bd3a2b';
const INK = '#1f4fbf';

export class Interactions {
  constructor(root) {
    this.root = root;
    this.active = false;
  }

  attach() {
    this.root.querySelectorAll('.task[data-kind]').forEach((task) => {
      const kind = task.dataset.kind;
      if (kind === 'tukor') this._tukor(task);
      else if (kind === 'sorozat') this._sorozat(task);
      else if (kind === 'szamkereso') this._szamkereso(task);
      else if (kind === 'labirintus') this._labirintus(task);
    });
  }

  setActive(on) {
    this.active = !!on;
  }

  /* ── tükör: kattintás = fest / radíroz ── */
  _tukor(task) {
    task.querySelectorAll('rect[data-cell]').forEach((cell) => {
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => {
        if (!this.active) return;
        const on = cell.dataset.mark === '1';
        cell.dataset.mark = on ? '0' : '1';
        cell.setAttribute('fill', on ? '#ffffff' : '#14181a');
      });
    });
  }

  /* ── számsorozat: a hiányzó helyre kattintva számot lehet írni ── */
  _sorozat(task) {
    task.querySelectorAll('.seq__blank').forEach((span) => {
      span.addEventListener('click', () => {
        if (!this.active || span.dataset.open === '1') return;
        span.dataset.open = '1';
        const input = document.createElement('input');
        input.type = 'text';
        input.inputMode = 'numeric';
        input.className = 'seq__input';
        input.value = span.dataset.answer || '';
        span.textContent = '';
        span.appendChild(input);
        input.focus();
        input.select?.();
        const commit = () => {
          if (span.dataset.open !== '1') return;
          span.dataset.open = '0';
          const v = input.value.trim();
          span.dataset.answer = v;
          span.textContent = v;
          const ok = v !== '' && Number(v) === Number(span.dataset.v);
          span.classList.toggle('is-ok', ok);
          span.classList.toggle('is-bad', v !== '' && !ok);
        };
        input.addEventListener('blur', commit);
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
        });
      });
    });
  }

  /* ── számkereső: húzás a rácson, a kijelölt számot ellenőrzi ── */
  _szamkereso(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    const targets = [...svg.querySelectorAll('[data-target]')].map((r) => r.dataset.target);
    let start = null;

    const pick = (e) =>
      e.target?.closest?.('rect[data-cell]') ||
      document.elementFromPoint(e.clientX, e.clientY)?.closest?.('rect[data-cell]') ||
      null;

    svg.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const cell = pick(e);
      if (!cell) return;
      e.preventDefault();
      start = cell;
      this._mark(svg, cells, null);
    });

    svg.addEventListener('pointerup', (e) => {
      if (!this.active || !start) return;
      const cell = pick(e);
      const from = start;
      start = null;
      if (!cell) return;
      this._markLine(svg, cells, from, cell, targets);
    });
  }

  /* A kijelölés külső keret a cellacsoport körül — a cellákat nem tölti ki,
     így a számok olvashatók maradnak. */
  _mark(svg, cells, line) {
    for (const cell of cells) {
      cell.setAttribute('fill', 'transparent');
      cell.setAttribute('stroke', 'none');
    }
    svg.querySelector('[data-mark-box]')?.remove();
    if (!line) return;

    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const { cell } of line) {
      const b = cell.getBBox();
      x1 = Math.min(x1, b.x);
      y1 = Math.min(y1, b.y);
      x2 = Math.max(x2, b.x + b.width);
      y2 = Math.max(y2, b.y + b.height);
    }
    const box = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    box.setAttribute('x', (x1 - 1.5).toFixed(1));
    box.setAttribute('y', (y1 - 1.5).toFixed(1));
    box.setAttribute('width', (x2 - x1 + 3).toFixed(1));
    box.setAttribute('height', (y2 - y1 + 3).toFixed(1));
    box.setAttribute('rx', '3');
    box.setAttribute('fill', 'none');
    box.setAttribute('stroke', line.ok ? OK : BAD);
    box.setAttribute('stroke-width', '3');
    box.setAttribute('pointer-events', 'none');
    box.setAttribute('data-mark-box', '1');
    svg.appendChild(box);
  }

  _markLine(svg, cells, a, b, targets) {
    const [r1, c1] = a.dataset.cell.split(',').map(Number);
    const [r2, c2] = b.dataset.cell.split(',').map(Number);
    const dr = Math.sign(r2 - r1), dc = Math.sign(c2 - c1);
    const len = Math.max(Math.abs(r2 - r1), Math.abs(c2 - c1));
    if (dr !== 0 && dc !== 0 && Math.abs(r2 - r1) !== Math.abs(c2 - c1)) return;
    const line = [];
    for (let i = 0; i <= len; i++) {
      const r = r1 + dr * i, c = c1 + dc * i;
      const cell = svg.querySelector(`rect[data-cell="${r},${c}"]`);
      if (!cell) return;
      const t = svg.querySelector(`text[data-cell="${r},${c}"]`);
      line.push({ cell, r, c, ch: t ? t.textContent : '' });
    }
    const word = line.map((x) => x.ch).join('');
    line.ok = targets.includes(word);
    this._mark(svg, cells, line);
  }

  /* ── labirintus: húzás a járatban, falérzékenységgel ── */
  _labirintus(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const cs = Number(svg.dataset.cs), ox = Number(svg.dataset.ox), oy = Number(svg.dataset.oy);
    const rows = Number(svg.dataset.rows), cols = Number(svg.dataset.cols);
    if (!cs) return;
    const walls = new Set([...svg.querySelectorAll('[data-wall]')].map((l) => l.dataset.wall));

    let poly = null;
    let pts = [];
    let lastCell = null;

    const toSvg = (e) => {
      const p = svg.createSVGPoint();
      p.x = e.clientX;
      p.y = e.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    };
    const cellAt = (p) => {
      const c = Math.floor((p.x - ox) / cs);
      const r = Math.floor((p.y - oy) / cs);
      if (r < 0 || c < 0 || r >= rows || c >= cols) return null;
      return [r, c];
    };
    const blocked = (fr, fc, tr, tc) => {
      if (tr === fr - 1) return walls.has(`h,${fr},${fc}`);
      if (tr === fr + 1) return walls.has(`h,${tr},${fc}`);
      if (tc === fc - 1) return walls.has(`v,${fr},${fc}`);
      if (tc === fc + 1) return walls.has(`v,${fr},${tc}`);
      return true;
    };

    const start = (e) => {
      if (!this.active) return;
      const p = toSvg(e);
      const cell = cellAt(p);
      if (!cell) return;
      e.preventDefault();
      try { svg.setPointerCapture?.(e.pointerId); } catch { /* szintetikus esemény */ }
      poly?.remove();
      poly = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      poly.setAttribute('fill', 'none');
      poly.setAttribute('stroke', INK);
      poly.setAttribute('stroke-width', String(Math.max(2, cs * 0.2)));
      poly.setAttribute('stroke-linecap', 'round');
      poly.setAttribute('stroke-linejoin', 'round');
      poly.setAttribute('opacity', '0.9');
      poly.setAttribute('data-trace', '1');
      svg.appendChild(poly);
      pts = [p];
      lastCell = cell;
      poly.setAttribute('points', `${p.x},${p.y}`);
    };

    const move = (e) => {
      if (!this.active || !poly) return;
      const p = toSvg(e);
      const cell = cellAt(p);
      if (!cell) return;
      const [lr, lc] = lastCell;
      if (cell[0] !== lr || cell[1] !== lc) {
        if (blocked(lr, lc, cell[0], cell[1])) {
          poly.setAttribute('stroke', BAD);
          poly = null; // falnak ütközött: itt megáll a vonal
          return;
        }
        lastCell = cell;
      }
      pts.push(p);
      poly.setAttribute('points', pts.map((q) => `${q.x},${q.y}`).join(' '));
    };

    const end = () => { poly = null; };

    svg.addEventListener('pointerdown', start);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);
  }
}
