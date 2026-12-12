/* Feladatonkénti interakció: a szabadkézi vonal helyett a feladat saját
   szabálya szerint lehet dolgozni. Csak akkor aktív, ha a „Rajz mód" be van
   kapcsolva — így a nyomtatás és a megoldókulcs változatlan marad. */

import { openNumberPad, closeNumberPad } from './numpad.js';
import { INK_BLUE, INK_GREEN, INK_RED } from './palette.js';

const OK = INK_GREEN;
const BAD = INK_RED;
const INK = INK_BLUE;

export class Interactions {
  constructor(root) {
    this.root = root;
    this.active = false;
    /* Visszavonás: minden feladat a saját műveletét teszi be ide, így a
       „Vissza” gomb az egész lapon időrendben működik (a szabadkézi vonalak
       történetét az InkLayer vezeti, lásd main.js). */
    this.undoStack = [];
    this._applying = false;
    this.onChange = null; // a Vissza gomb állapotának frissítéséhez
    this._resetters = []; // feladatonkénti saját állapot (pl. megtalált szavak)
  }

  _pushUndo(fn) {
    if (this._applying) return;
    this.undoStack.push(fn);
    if (this.undoStack.length > 200) this.undoStack.shift();
    this.onChange?.(this);
  }

  get hasUndo() {
    return this.undoStack.length > 0;
  }

  /* külső forrás (pl. a szabadkézi vászon) is tehet a közös verembe */
  pushUndo(fn) {
    this._pushUndo(fn);
  }

  /* minden jelölés törlése a lapon (a „Törlés” gombhoz) */
  reset() {
    const root = this.root;
    closeNumberPad();
    root.querySelectorAll('text[data-user]').forEach((t) => t.remove());
    root.querySelectorAll('.seq__blank').forEach((b) => {
      b.dataset.answer = '';
      b.textContent = '';
      b.classList.remove('is-ok', 'is-bad');
    });
    root.querySelectorAll('rect[data-cell][data-mark]').forEach((c) => {
      c.dataset.mark = '0';
      c.setAttribute('fill', '#ffffff');
    });
    /* Csak a sudoku KIJELÖLŐ kerete jön le (az jellel azonosítható) — a
       tükörrajz és a nonogram rácsvonalai stroke-dal készülnek, azokat nem
       szabad törölni. */
    root.querySelectorAll('rect[data-cell][stroke="#1f4fbf"]').forEach((c) => {
      c.setAttribute('stroke', 'none');
      c.setAttribute('stroke-width', '0');
    });
    // nonogram: a jelölések, az állapotok és a visszajelző színek törlődnek
    root.querySelectorAll('[data-nmark]').forEach((el) => el.remove());
    root.querySelectorAll('rect[data-cell][data-state]').forEach((c) => {
      delete c.dataset.state;
      c.setAttribute('stroke', '#c9cfc6');
      c.setAttribute('stroke-width', '1');
    });
    // az áthúzás előbb visszaadja a halványított számjegyeket, aztán tűnik el
    root.querySelectorAll('[data-mark-strike]').forEach((el) => {
      for (const n of el._faded || []) n.removeAttribute('opacity');
      el.remove();
    });
    root.querySelectorAll('[data-trace],[data-mark-found],[data-mark-box]').forEach((el) => el.remove());
    root.querySelectorAll('[data-target]').forEach((el) => {
      delete el.dataset.struck;
      el.removeAttribute('opacity');
    });
    // a feladatok saját állapota (pl. a kereső megtalált-szó halmaza)
    for (const fn of this._resetters) fn();
    this.undoStack.length = 0;
    this.onChange?.(this);
  }

  undo() {
    const fn = this.undoStack.pop();
    if (!fn) return false;
    this._applying = true;
    try { fn(); } finally { this._applying = false; }
    this.onChange?.(this);
    return true;
  }

  attach() {
    closeNumberPad();
    this.undoStack = [];
    this._resetters = [];
    this.root.querySelectorAll('.task[data-kind]').forEach((task) => {
      const kind = task.dataset.kind;
      if (kind === 'tukor') this._tukor(task);
      else if (kind === 'sorozat') this._sorozat(task);
      else if (kind === 'szamkereso' || kind === 'szokereso') this._szamkereso(task);
      else if (kind === 'labirintus') this._labirintus(task);
      else if (kind === 'sudoku') this._sudoku(task);
      else if (kind === 'nonogram') this._nonogram(task);
      this._blanks(task); // a számbeírós mezők (számlálás, mérleg, számkereszt, útvonal)
    });
  }

  setActive(on) {
    this.active = !!on;
    if (!this.active) closeNumberPad(); // ne maradjon lebegő számbeíró
  }

  /* ── tükör: kattintás = fest / radíroz; ha megvan a szükséges darab, zöld/piros ── */
  _tukor(task) {
    const cells = [...task.querySelectorAll('rect[data-cell]')];
    const targetCount = cells.filter((c) => c.dataset.v === '1').length;

    const refresh = () => {
      const markedCount = cells.filter((c) => c.dataset.mark === '1').length;
      const check = targetCount > 0 && markedCount >= targetCount;
      for (const c of cells) {
        if (c.dataset.mark !== '1') {
          c.setAttribute('fill', '#ffffff');
        } else if (!check) {
          c.setAttribute('fill', '#14181a');
        } else {
          c.setAttribute('fill', c.dataset.v === '1' ? OK : BAD);
        }
      }
    };

    const paint = (cell, on) => {
      cell.dataset.mark = on ? '1' : '0';
      refresh();
    };

    cells.forEach((cell) => {
      cell.style.cursor = 'pointer';
      cell.addEventListener('click', () => {
        if (!this.active) return;
        const was = cell.dataset.mark === '1';
        paint(cell, !was);
        this._pushUndo(() => paint(cell, was));
      });
    });
  }

  /* ── számsorozat: a hiányzó helyre koppintva kompakt számbeíró nyílik ── */
  _sorozat(task) {
    task.querySelectorAll('.seq__blank').forEach((span) => {
      span.addEventListener('click', () => {
        if (!this.active) return;
        // kezdőérték: a korábbi beírás, különben a sor utolsó látható száma
        // (sosem a megoldás, mert az elárulná a választ)
        let start = Number(span.dataset.answer);
        if (!Number.isFinite(start) || span.dataset.answer === '') {
          const row = span.closest('.seq__row');
          const shown = row ? [...row.querySelectorAll('.seq__val')] : [];
          start = Number(shown[shown.length - 1]?.textContent) || 0;
        }
        const apply = (v) => {
          if (v == null) {
            span.dataset.answer = '';
            span.textContent = '';
          } else {
            span.dataset.answer = String(v);
            span.textContent = String(v);
          }
          // amíg a sor nincs teljesen kitöltve, nincs helyesség-visszajelzés
          const row = span.closest('.seq__row');
          const blanks = row ? [...row.querySelectorAll('.seq__blank')] : [span];
          const full = blanks.every((b) => String(b.dataset.answer || '').trim() !== '');
          for (const b of blanks) {
            b.classList.remove('is-ok', 'is-bad');
            if (!full) continue;
            const ok = Number(b.dataset.answer) === Number(b.dataset.v);
            b.classList.add(ok ? 'is-ok' : 'is-bad');
          }
        };
        openNumberPad(span, {
          min: 0,
          max: 999,
          value: start,
          title: 'Hiányzó szám',
          onCommit: (v) => {
            const prev = span.dataset.answer === '' || span.dataset.answer == null ? null : Number(span.dataset.answer);
            apply(v);
            this._pushUndo(() => apply(prev));
          },
        });
      });
    });
  }

  /* ── minisudoku: cellára koppintva a számbeíró 1…n között léptet ── */
  _sudoku(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const gx = Number(svg.dataset.gx), gy = Number(svg.dataset.gy);
    const cs = Number(svg.dataset.cs), n = Number(svg.dataset.n);
    if (!cs) return;

    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    const editable = cells.filter((c) => c.dataset.given !== '1');

    const userText = (r, c) => svg.querySelector(`text[data-user="1"][data-cell="${r},${c}"]`);

    // a rács (a "blokk") képernyő-koordinátái: a számbeíró ezen kívülre kerüljön
    const gridRect = () => {
      const b = svg.getBoundingClientRect();
      const scale = Math.min(b.width / 1000, b.height / 640);
      const ox = b.left + (b.width - 1000 * scale) / 2;
      const oy = b.top + (b.height - 640 * scale) / 2;
      const side = cs * n;
      return {
        left: ox + gx * scale,
        top: oy + gy * scale,
        right: ox + (gx + side) * scale,
        bottom: oy + (gy + side) * scale,
      };
    };

    const isComplete = () =>
      editable.every((c) => {
        const [r, col] = c.dataset.cell.split(',').map(Number);
        const t = userText(r, col);
        return t && t.textContent.trim() !== '';
      });

    // amíg a rács nincs tele, nincs helyesség-visszajelzés
    const refresh = () => {
      const full = isComplete();
      for (const c of editable) {
        const [r, col] = c.dataset.cell.split(',').map(Number);
        const t = userText(r, col);
        if (!t) continue;
        const ok = Number(t.textContent) === Number(c.dataset.v);
        t.setAttribute('style', `fill:${full ? (ok ? OK : BAD) : '#1f4fbf'}`);
      }
    };

    const select = (el) => {
      for (const c of cells) {
        c.setAttribute('stroke', 'none');
        c.setAttribute('stroke-width', '0');
      }
      if (!el) return;
      el.setAttribute('stroke', '#1f4fbf');
      el.setAttribute('stroke-width', '3');
    };

    const writeCell = (r, c, v) => {
      if (v == null) {
        userText(r, c)?.remove();
        refresh();
        return;
      }
      let t = userText(r, c);
      if (!t) {
        t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', (gx + c * cs + cs / 2).toFixed(1));
        t.setAttribute('y', (gy + r * cs + cs / 2 + 1).toFixed(1));
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('dominant-baseline', 'central');
        t.setAttribute('font-size', String(cs * 0.52));
        t.setAttribute('font-weight', '500');
        t.setAttribute('pointer-events', 'none');
        t.setAttribute('data-user', '1');
        t.setAttribute('data-cell', `${r},${c}`);
        svg.appendChild(t);
      }
      t.textContent = String(v);
      refresh();
    };

    for (const el of cells) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        select(el);
        if (el.dataset.given === '1') return;
        const [r, c] = el.dataset.cell.split(',').map(Number);
        const existing = userText(r, c);
        openNumberPad(el, {
          min: 1,
          max: n,
          value: existing ? Number(existing.textContent) : 1,
          title: `${r + 1}. sor, ${c + 1}. oszlop`,
          avoid: gridRect(),
          onCommit: (v) => {
            const prev = userText(r, c)?.textContent;
            writeCell(r, c, v);
            this._pushUndo(() => writeCell(r, c, prev ? Number(prev) : null));
          },
        });
      });
    }
  }

  /* ── számkereső: húzás a rácson, a kijelölt számot ellenőrzi ── */
  _szamkereso(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    const targetEls = [...svg.querySelectorAll('[data-target]')];
    const targets = targetEls.map((r) => r.dataset.target);
    const found = new Set();
    // a „Törlés” a DOM mellett a megtalált halmazt is ürítse, különben a
    // korábbi találatot nem lehet újra kijelölni
    this._resetters.push(() => found.clear());
    let start = null;

    const pick = (e) =>
      e.target?.closest?.('rect[data-cell]') ||
      document.elementFromPoint(e.clientX, e.clientY)?.closest?.('rect[data-cell]') ||
      null;

    const clearPreview = () => this._mark(svg, cells, null);

    svg.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const cell = pick(e);
      if (!cell) return;
      e.preventDefault();
      start = cell;
      clearPreview();
    });

    /* élő előnézet: húzás közben látszik, mit jelöl ki a vonal */
    svg.addEventListener('pointermove', (e) => {
      if (!this.active || !start) return;
      const cell = pick(e);
      if (!cell) return;
      if (!this._markLine(svg, cells, start, cell, targets)) clearPreview();
    });

    /* A rácson kívül felengedett pointer ne hagyja beragadva a kezdőcellát:
       elhagyáskor vagy megszakításkor a kijelölés megszűnik. (Globális
       figyelő nem jó: az első feladat closure-ját rögzítené.) */
    const abortPreview = () => {
      if (!start) return;
      start = null;
      clearPreview();
    };
    svg.addEventListener('pointerleave', abortPreview);
    svg.addEventListener('pointercancel', abortPreview);

    svg.addEventListener('pointerup', (e) => {
      if (!this.active || !start) return;
      const cell = pick(e);
      const from = start;
      start = null;
      if (!cell) { clearPreview(); return; }
      const res = this._markLine(svg, cells, from, cell, targets);
      if (!res || !res.ok) { svg.querySelector('[data-mark-box]')?.remove(); return; }
      if (found.has(res.word)) { svg.querySelector('[data-mark-box]')?.remove(); return; }

      // az ideiglenes (piros/zöld) kijelölés megy, a találat körvonala marad
      svg.querySelector('[data-mark-box]')?.remove();
      // a helyes találat megmarad a táblában, és az oldalsávon áthúzzuk
      found.add(res.word);
      const keep = this._outline(res.line, OK);
      keep.setAttribute('data-mark-found', '1');
      keep.setAttribute('stroke-width', '2.4');
      svg.appendChild(keep);
      this._strike(svg, res.word);
      const strike = svg.querySelector(`[data-mark-strike="1"][data-for="${res.word}"]`);
      const target = svg.querySelector(`[data-target="${res.word}"]`);
      this._pushUndo(() => {
        keep.remove();
        found.delete(res.word);
        if (strike) {
          for (const n of strike._faded || []) n.removeAttribute('opacity');
          strike.remove();
        }
        if (target) target.dataset.struck = '0';
      });
    });
  }

  /* Az oldalsávon a megtalált szám/szó áthúzása. */
  _strike(svg, word) {
    const el = [...svg.querySelectorAll('[data-target]')].find((n) => n.dataset.target === word);
    if (!el || el.dataset.struck === '1') return;
    el.dataset.struck = '1';
    const isRect = el.tagName.toLowerCase() === 'rect';
    const faded = [];
    if (isRect) {
      // a számkeresőnél a cél egy fehér téglalap: a számjegyeket halványítjuk
      let node = el.nextElementSibling;
      /* A színes módban a számjegyek elé egy színes sáv kerül, ezért nem
       elég a közvetlen testvéreket nézni: a következő célpontig megyünk. */
    while (node && !node.hasAttribute?.('data-target')) {
      if (node.tagName.toLowerCase() === 'text') { node.setAttribute('opacity', '0.5'); faded.push(node); }
      node = node.nextElementSibling;
    }
    } else {
      el.setAttribute('opacity', '0.5');
      faded.push(el);
    }
    const b = el.getBBox();
    const y = b.y + b.height * 0.62;
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    line.setAttribute('x1', (b.x - 2).toFixed(1));
    line.setAttribute('x2', (b.x + b.width + 2).toFixed(1));
    line.setAttribute('y1', y.toFixed(1));
    line.setAttribute('y2', y.toFixed(1));
    line.setAttribute('stroke', isRect ? '#14181a' : (getComputedStyle(el).fill || OK));
    line.setAttribute('stroke-width', '2');
    line.setAttribute('stroke-linecap', 'round');
    line.setAttribute('pointer-events', 'none');
    line.setAttribute('data-mark-strike', '1');
    line.setAttribute('data-for', word);
    line._faded = faded; // a visszavonás visszaállítja a halványítást
    el.parentNode.appendChild(line);
  }

  /* A kijelölés a cellacsoport körvonala — nem befoglaló téglalap, tehát
     átlós találatnál is az átló látszik, nem a körülötte lévő tartomány.
     A cellákat nem tölti ki, így a betűk/számok olvashatók maradnak. */
  _mark(svg, cells, line) {
    for (const cell of cells) {
      cell.setAttribute('fill', 'transparent');
      cell.setAttribute('stroke', 'none');
    }
    svg.querySelector('[data-mark-box]')?.remove();
    if (!line) return;
    const p = this._outline(line, line.ok ? OK : BAD);
    p.setAttribute('data-mark-box', '1');
    svg.appendChild(p);
  }

  _outline(line, color) {
    const set = new Set(line.map((x) => `${x.r},${x.c}`));
    const geo = line.map(({ r, c, cell }) => {
      const b = cell.getBBox();
      return { r, c, x1: b.x, y1: b.y, x2: b.x + b.width, y2: b.y + b.height };
    });
    const byRC = new Map(geo.map((g) => [`${g.r},${g.c}`, g]));

    // A cellák kis réssel vannak rajzolva, ezért a szomszédos élek nem
    // találkoznak: a rést megmérjük és felezzük, hogy a körvonal összeérjen.
    let gap = 0;
    for (const g of geo) {
      const right = byRC.get(`${g.r},${g.c + 1}`);
      const down = byRC.get(`${g.r + 1},${g.c}`);
      if (right) gap = Math.max(gap, right.x1 - g.x2);
      if (down) gap = Math.max(gap, down.y1 - g.y2);
    }
    const pad = gap / 2;
    for (const g of geo) {
      g.x1 -= pad; g.y1 -= pad; g.x2 += pad; g.y2 += pad;
    }

    const q = (v) => Math.round(v * 10) / 10;
    const segs = [];
    for (const { r, c, x1, y1, x2, y2 } of geo) {
      if (!set.has(`${r - 1},${c}`)) segs.push([[q(x1), q(y1)], [q(x2), q(y1)]]);
      if (!set.has(`${r + 1},${c}`)) segs.push([[q(x2), q(y2)], [q(x1), q(y2)]]);
      if (!set.has(`${r},${c - 1}`)) segs.push([[q(x1), q(y2)], [q(x1), q(y1)]]);
      if (!set.has(`${r},${c + 1}`)) segs.push([[q(x2), q(y1)], [q(x2), q(y2)]]);
    }

    const byStart = new Map();
    for (const [a, b] of segs) {
      const k = `${a[0]},${a[1]}`;
      if (!byStart.has(k)) byStart.set(k, []);
      byStart.get(k).push(b);
    }

    let cur = segs[0][0];
    const d = [`M ${cur[0].toFixed(1)} ${cur[1].toFixed(1)}`];
    while (byStart.size) {
      const k = `${cur[0]},${cur[1]}`;
      const list = byStart.get(k);
      if (!list || !list.length) {
        // a kör lezárult (pl. átlós cellák, amelyek csak sarokponton érnek össze)
        byStart.delete(k);
        const nk = byStart.keys().next().value;
        if (!nk) break;
        const [x, y] = nk.split(',').map(Number);
        cur = [x, y];
        d.push(`M ${x.toFixed(1)} ${y.toFixed(1)}`);
        continue;
      }
      const next = list.pop();
      if (!list.length) byStart.delete(k);
      cur = next;
      d.push(`L ${cur[0].toFixed(1)} ${cur[1].toFixed(1)}`);
    }

    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d.join(' '));
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', color);
    path.setAttribute('stroke-width', '3');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('pointer-events', 'none');
    return path;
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
    return { ok: line.ok, word, line };
  }

  /* ── nonogram: koppintásra üres → kitöltött → X → üres ── */
  _nonogram(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    if (!cells.length) return;

    const markOf = (el, state) => {
      const key = el.dataset.cell;
      svg.querySelectorAll(`[data-nmark="${key}"]`).forEach((n) => n.remove());
      const x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y'));
      const w = Number(el.getAttribute('width')), h = Number(el.getAttribute('height'));
      if (state === 'fill') {
        const r = document.createElementNS(NS, 'rect');
        r.setAttribute('x', x + 2); r.setAttribute('y', y + 2);
        r.setAttribute('width', w - 4); r.setAttribute('height', h - 4);
        r.setAttribute('fill', INK);
        r.setAttribute('data-nmark', key);
        r.setAttribute('pointer-events', 'none');
        svg.appendChild(r);
      } else if (state === 'x') {
        const g = document.createElementNS(NS, 'g');
        g.setAttribute('data-nmark', key);
        g.setAttribute('pointer-events', 'none');
        const inset = Math.max(8, w * 0.26);
        g.innerHTML = `<line x1="${x + inset}" y1="${y + inset}" x2="${x + w - inset}" y2="${y + h - inset}" stroke="#8a9290" stroke-width="2.4" stroke-linecap="round"/>`
          + `<line x1="${x + w - inset}" y1="${y + inset}" x2="${x + inset}" y2="${y + h - inset}" stroke="#8a9290" stroke-width="2.4" stroke-linecap="round"/>`;
        svg.appendChild(g);
      }
    };

    const check = () => {
      const all = cells.every((c) => c.dataset.state);
      for (const c of cells) {
        const want = c.dataset.v === '1';
        const got = c.dataset.state === 'fill';
        if (all) c.setAttribute('stroke', want === got ? OK : BAD);
        else c.setAttribute('stroke', '#c9cfc6');
        if (all) c.setAttribute('stroke-width', '2');
        else c.setAttribute('stroke-width', '1');
      }
    };

    for (const el of cells) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        const prev = el.dataset.state || '';
        const next = prev === '' ? 'fill' : prev === 'fill' ? 'x' : '';
        el.dataset.state = next;
        markOf(el, next);
        this._pushUndo(() => { el.dataset.state = prev; markOf(el, prev); check(); });
        check();
      });
    }
  }

  /* ── számbeírós mezők: számlálás, mérleg, számkereszt, útvonal ── */
  _blanks(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const blanks = [...task.querySelectorAll('[data-blank]')];
    if (!blanks.length) return;
    // minden mező kap stabil azonosítót, hogy a beírt számot vissza tudjuk keresni
    blanks.forEach((el, i) => { el.dataset.blankId = String(i); });

    const paint = (el, v) => {
      const id = el.dataset.blankId;
      const t = svg.querySelector(`text[data-blank-for="${id}"]`);
      if (v == null) { t?.remove(); return; }
      const x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y'));
      const w = Number(el.getAttribute('width')), h = Number(el.getAttribute('height'));
      const node = t || document.createElementNS('http://www.w3.org/2000/svg', 'text');
      node.setAttribute('x', x + w / 2);
      node.setAttribute('y', y + h / 2 + 1);
      node.setAttribute('text-anchor', 'middle');
      node.setAttribute('dominant-baseline', 'central');
      node.setAttribute('font-size', String(Math.min(h * 0.6, 30)));
      node.setAttribute('font-weight', '600');
      node.setAttribute('pointer-events', 'none');
      node.setAttribute('data-user', '1');
      node.setAttribute('data-blank-for', id);
      node.textContent = String(v);
      if (!t) svg.appendChild(node);
    };

    const check = () => {
      const all = blanks.every((b) => (svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`) || {}).textContent);
      for (const b of blanks) {
        const t = svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`);
        if (!t) continue;
        if (all) t.setAttribute('style', `fill:${Number(t.textContent) === Number(b.dataset.v) ? OK : BAD}`);
        else t.removeAttribute('style');
      }
    };

    for (const el of blanks) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        const t = svg.querySelector(`text[data-blank-for="${el.dataset.blankId}"]`);
        openNumberPad(el, {
          min: 0,
          max: 99,
          value: t ? Number(t.textContent) : 0,
          title: 'Válasz',
          onCommit: (v) => {
            const prev = t ? Number(t.textContent) : null;
            paint(el, v);
            check();
            this._pushUndo(() => { paint(el, prev); check(); });
          },
        });
      });
    }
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
      const cur = poly; // a konkrét elemre hivatkozunk, nem a tömb végére
      this._pushUndo(() => cur.remove());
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
