/* Feladatonkénti interakció: a szabadkézi vonal helyett a feladat saját
   szabálya szerint lehet dolgozni. Csak akkor aktív, ha a „Rajz mód" be van
   kapcsolva — így a nyomtatás és a megoldókulcs változatlan marad. */

import { closeNumberPad, openNumberPad } from './numpad.js';
import { closeLetterPad, openLetterPad } from './letterpad.js';
import { INK_BLUE, INK_GREEN, INK_RED, PALETTE } from './palette.js';
import { haversineKm } from './geo.js';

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
    this._exporters = [];
    this._importers = new Map();
    this._statusProbes = [];
  }

  _reg(task, exportFn, importFn, suffix = '') {
    const uid = task?.dataset?.uid ? `${task.dataset.uid}${suffix}` : '';
    if (!uid) return;
    if (exportFn) this._exporters.push(() => ({ uid, data: exportFn() }));
    if (importFn) this._importers.set(uid, importFn);
  }

  _regStatus(task, fn) {
    if (!task || typeof fn !== 'function') return;
    this._statusProbes.push(() => {
      const st = fn();
      if (!st) return null;
      task.dataset.taskStatus = st.done ? (st.ok ? 'ok' : 'bad') : '';
      return st;
    });
  }

  getSummary() {
    let total = 0, done = 0, ok = 0;
    for (const probe of this._statusProbes) {
      const st = probe();
      if (!st) continue;
      total++;
      if (st.done) {
        done++;
        if (st.ok) ok++;
      }
    }
    return { total, done, ok, mistakes: done - ok };
  }

  exportState() {
    const out = {};
    for (const fn of this._exporters) {
      const { uid, data } = fn();
      if (data == null) continue;
      if (Array.isArray(data) && !data.length) continue;
      if (typeof data === 'object' && !Array.isArray(data) && !Object.keys(data).length) continue;
      out[uid] = data;
    }
    return out;
  }

  importState(map) {
    if (!map || typeof map !== 'object') return;
    this._applying = true;
    try {
      for (const [uid, data] of Object.entries(map)) {
        this._importers.get(uid)?.(data);
      }
    } finally {
      this._applying = false;
    }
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
    closeLetterPad();
    const scopes = [...root.querySelectorAll('.page:not(.page--answer)')];
    for (const scope of scopes.length ? scopes : [root]) {
      scope.querySelectorAll('text[data-user]').forEach((t) => t.remove());
      scope.querySelectorAll('.seq__blank').forEach((b) => {
        b.dataset.answer = '';
        b.textContent = '';
        b.classList.remove('is-ok', 'is-bad');
      });
      scope.querySelectorAll('rect[data-cell][data-mark]').forEach((c) => {
        c.dataset.mark = '0';
        c.setAttribute('fill', '#ffffff');
      });
      /* Csak a sudoku KIJELÖLŐ kerete jön le (az jellel azonosítható) — a
         tükörrajz és a nonogram rácsvonalai stroke-dal készülnek, azokat nem
         szabad törölni. */
      scope.querySelectorAll('rect[data-cell][stroke="#1f4fbf"]').forEach((c) => {
        c.setAttribute('stroke', 'none');
        c.setAttribute('stroke-width', '0');
      });
      // nonogram, kakukk, különbség, térkép, színminta, színkéz, shikaku, kockaháló, hajtogatás, óra, vaktérkép és jelkód jelölések törlése
      scope.querySelectorAll('[data-nmark],[data-kakukk-mark],[data-diff-mark],[data-map-mark],[data-sm-mark],[data-sm-hover],[data-sk-mark],[data-shikaku-mark],[data-shikaku-preview],[data-kocka-mark],[data-fold-mark],[data-clock-user],[data-vk-pin]').forEach((el) => el.remove());
      scope.querySelectorAll('.task[data-task-status]').forEach((el) => delete el.dataset.taskStatus);
      scope.querySelectorAll('[data-blank],[data-jblank]').forEach((el) => el.classList.remove('is-peer', 'is-active-blank'));
      scope.querySelectorAll('[data-jblank] i').forEach((el) => {
        el.textContent = '';
        el.classList.remove('is-ok', 'is-bad');
      });
      scope.querySelectorAll('rect[data-cell][data-state]').forEach((c) => {
        delete c.dataset.state;
        c.setAttribute('stroke', '#c9cfc6');
        c.setAttribute('stroke-width', '1');
      });
      // az áthúzás előbb visszaadja a halványított számjegyeket, aztán tűnik el
      scope.querySelectorAll('[data-mark-strike]').forEach((el) => {
        for (const n of el._faded || []) n.removeAttribute('opacity');
        el.remove();
      });
      scope.querySelectorAll('[data-trace],[data-mark-found],[data-mark-box]').forEach((el) => el.remove());
      scope.querySelectorAll('[data-target]').forEach((el) => {
        delete el.dataset.struck;
        el.removeAttribute('opacity');
      });
    }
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
    closeLetterPad();
    this.undoStack = [];
    this._resetters = [];
    this._exporters = [];
    this._importers = new Map();
    this._statusProbes = [];
    const taskNodes = this.root.querySelectorAll('.page:not(.page--answer) .task[data-kind]');
    (taskNodes.length ? taskNodes : this.root.querySelectorAll('.task[data-kind]')).forEach((task) => {
      delete task.dataset.taskStatus;
      const kind = task.dataset.kind;
      if (kind === 'tukor') this._tukor(task);
      else if (kind === 'sorozat') this._sorozat(task);
      else if (kind === 'szamkereso' || kind === 'szokereso') this._szamkereso(task);
      else if (kind === 'labirintus') this._labirintus(task);
      else if (kind === 'sudoku') this._sudoku(task);
      else if (kind === 'nonogram') this._nonogram(task);
      else if (kind === 'forgatas') this._forgatas(task);
      else if (kind === 'kakukk') this._kakukk(task);
      else if (kind === 'kulonbseg') this._kulonbseg(task);
      else if (kind === 'nyomozas') this._nyomozas(task);
      else if (kind === 'terkep') this._terkep(task);
      else if (kind === 'szinminta') this._szinminta(task);
      else if (kind === 'szinkez' || kind === 'iranykez') this._bimanual(task);
      else if (kind === 'shikaku') this._shikaku(task);
      else if (kind === 'kocka') this._kocka(task);
      else if (kind === 'hajtogatas') this._hajtogatas(task);
      else if (kind === 'kepes') this._kepes(task);
      else if (kind === 'jelkod') this._jelkod(task);
      else if (kind === 'ora') this._ora(task);
      else if (['vakterkep', 'kozigazgatas', 'megyei', 'anatomia', 'termeszet', 'europa', 'europa-termeszet', 'budapest', 'afrika', 'azsia', 'eszak-amerika', 'del-amerika', 'oceania', 'usa'].includes(kind)) this._vakterkep(task);
      this._blanks(task); // a szám- és betűbeírós mezők (számlálás, mérleg, számkereszt, útvonal, kódolt, árnyék, bűvös)
      this._bindA11y(task); // billentyűzetes fókusz és 2D rácsnavigáció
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

    if (cells.length && targetCount > 0) {
      this._regStatus(task, () => {
        const marked = cells.filter((c) => c.dataset.mark === '1').length;
        const done = marked >= targetCount;
        const ok = done && marked === targetCount && cells.every((c) => (c.dataset.mark === '1') === (c.dataset.v === '1'));
        return { done, ok };
      });
    }

    this._reg(
      task,
      () => cells.filter((c) => c.dataset.mark === '1').map((c) => c.dataset.cell),
      (arr) => {
        if (!Array.isArray(arr)) return;
        const want = new Set(arr);
        for (const c of cells) c.dataset.mark = want.has(c.dataset.cell) ? '1' : '0';
        refresh();
      }
    );
  }

  /* ── számsorozat: a hiányzó helyre koppintva kompakt számbeíró nyílik ── */
  _sorozat(task) {
    const spans = [...task.querySelectorAll('.seq__blank')];
    const applyTo = (span, v) => {
      if (v == null || v === '') {
        span.dataset.answer = '';
        span.textContent = '';
      } else {
        span.dataset.answer = String(v);
        span.textContent = String(v);
      }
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

    spans.forEach((span) => {
      span.addEventListener('click', () => {
        if (!this.active) return;
        let start = Number(span.dataset.answer);
        if (!Number.isFinite(start) || span.dataset.answer === '') {
          const row = span.closest('.seq__row');
          const shown = row ? [...row.querySelectorAll('.seq__val')] : [];
          start = Number(shown[shown.length - 1]?.textContent) || 0;
        }
        openNumberPad(span, {
          min: 0,
          max: 999,
          value: start,
          title: 'Hiányzó szám',
          onCommit: (v) => {
            const prev = span.dataset.answer === '' || span.dataset.answer == null ? null : Number(span.dataset.answer);
            applyTo(span, v);
            this._pushUndo(() => applyTo(span, prev));
          },
        });
      });
    });

    if (spans.length) {
      this._regStatus(task, () => {
        const done = spans.every((s) => String(s.dataset.answer || '').trim() !== '');
        const ok = done && spans.every((s) => Number(s.dataset.answer) === Number(s.dataset.v));
        return { done, ok };
      });
    }

    this._reg(
      task,
      () => {
        const vals = spans.map((s) => s.dataset.answer || '');
        return vals.some(Boolean) ? vals : null;
      },
      (vals) => {
        if (!Array.isArray(vals)) return;
        spans.forEach((s, i) => applyTo(s, vals[i] ?? ''));
      }
    );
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
      if (el.dataset.given !== '1') {
        el.addEventListener('focus', () => {
          if (this.active) select(el);
        });
        el.addEventListener('keydown', (e) => {
          if (!this.active) return;
          const [r, c] = el.dataset.cell.split(',').map(Number);
          if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) {
            e.preventDefault();
            const val = Number(e.key);
            const prev = userText(r, c)?.textContent;
            if (prev === String(val)) return;
            writeCell(r, c, val);
            this._pushUndo(() => writeCell(r, c, prev ? Number(prev) : null));
          } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
            e.preventDefault();
            const prev = userText(r, c)?.textContent;
            if (!prev) return;
            writeCell(r, c, null);
            this._pushUndo(() => writeCell(r, c, Number(prev)));
          }
        });
      }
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

    if (editable.length) {
      this._regStatus(task, () => {
        const done = isComplete();
        const ok = done && editable.every((c) => {
          const [r, col] = c.dataset.cell.split(',').map(Number);
          return Number(userText(r, col)?.textContent) === Number(c.dataset.v);
        });
        return { done, ok };
      });
    }

    this._reg(
      task,
      () => {
        const obj = {};
        for (const c of editable) {
          const [r, col] = c.dataset.cell.split(',').map(Number);
          const t = userText(r, col);
          if (t && t.textContent) obj[c.dataset.cell] = t.textContent;
        }
        return obj;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        for (const [k, v] of Object.entries(obj)) {
          const [r, col] = k.split(',').map(Number);
          if (Number.isFinite(r) && Number.isFinite(col)) writeCell(r, col, v);
        }
      }
    );
  }

  /* ── számkereső: húzás a rácson, a kijelölt számot ellenőrzi ── */
  _szamkereso(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    const targetEls = [...svg.querySelectorAll('[data-target]')];
    const targets = targetEls.map((r) => r.dataset.target);
    const found = new Set();
    const segments = new Map();
    // a „Törlés” a DOM mellett a megtalált halmazt is ürítse, különben a
    // korábbi találatot nem lehet újra kijelölni
    this._resetters.push(() => { found.clear(); segments.clear(); });
    let start = null;

    const commitFound = (res) => {
      if (!res || !res.ok || found.has(res.word)) return null;
      svg.querySelector('[data-mark-box]')?.remove();
      found.add(res.word);
      const first = res.line[0], last = res.line[res.line.length - 1];
      segments.set(res.word, [first.r, first.c, last.r, last.c]);
      const keep = this._outline(res.line, OK);
      keep.setAttribute('data-mark-found', '1');
      keep.setAttribute('stroke-width', '2.4');
      svg.appendChild(keep);
      this._strike(svg, res.word);
      return keep;
    };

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
      const keep = commitFound(res);
      if (!keep) { svg.querySelector('[data-mark-box]')?.remove(); return; }
      const strike = svg.querySelector(`[data-mark-strike="1"][data-for="${res.word}"]`);
      const target = svg.querySelector(`[data-target="${res.word}"]`);
      this._pushUndo(() => {
        keep.remove();
        found.delete(res.word);
        segments.delete(res.word);
        if (strike) {
          for (const n of strike._faded || []) n.removeAttribute('opacity');
          strike.remove();
        }
        if (target) target.dataset.struck = '0';
      });
    });

    if (targets.length) {
      this._regStatus(task, () => ({
        done: found.size >= targets.length,
        ok: found.size >= targets.length,
      }));
    }

    this._reg(
      task,
      () => (segments.size ? [...segments.values()] : null),
      (arr) => {
        if (!Array.isArray(arr)) return;
        found.clear();
        segments.clear();
        svg.querySelectorAll('[data-mark-found]').forEach((el) => el.remove());
        svg.querySelectorAll('[data-mark-strike]').forEach((el) => {
          for (const n of el._faded || []) n.removeAttribute('opacity');
          el.remove();
        });
        svg.querySelectorAll('[data-target]').forEach((el) => {
          delete el.dataset.struck;
          el.removeAttribute('opacity');
        });
        for (const seg of arr) {
          if (!Array.isArray(seg) || seg.length < 4) continue;
          const from = svg.querySelector(`rect[data-cell="${seg[0]},${seg[1]}"]`);
          const to = svg.querySelector(`rect[data-cell="${seg[2]},${seg[3]}"]`);
          if (!from || !to) continue;
          const res = this._markLine(svg, cells, from, to, targets);
          svg.querySelector('[data-mark-box]')?.remove();
          commitFound(res);
        }
      }
    );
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

  /* ── nonogram: koppintásra és húzásra üres → kitöltött → X → üres ── */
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
        c.setAttribute('stroke-width', all ? '2' : '1');
      }
    };

    const pick = (e) =>
      e.target?.closest?.('rect[data-cell]') ||
      document.elementFromPoint(e.clientX, e.clientY)?.closest?.('rect[data-cell]') ||
      null;

    let drag = null;
    const applyCell = (el, mode) => {
      if (!el || drag.seen.has(el)) return;
      drag.seen.add(el);
      const prev = el.dataset.state || '';
      if (prev === mode) return;
      el.dataset.state = mode;
      markOf(el, mode);
      drag.changes.push({ el, prev });
      check();
    };

    svg.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const cell = pick(e);
      if (!cell || !svg.contains(cell)) return;
      e.preventDefault();
      try { svg.setPointerCapture?.(e.pointerId); } catch { /* szintetikus */ }
      const cur = cell.dataset.state || '';
      const mode = cur === '' ? 'fill' : cur === 'fill' ? 'x' : '';
      drag = { mode, seen: new Set(), changes: [] };
      applyCell(cell, mode);
    });

    svg.addEventListener('pointermove', (e) => {
      if (!this.active || !drag) return;
      const cell = pick(e);
      if (cell && svg.contains(cell)) applyCell(cell, drag.mode);
    });

    const endDrag = () => {
      if (!drag) return;
      const { mode, changes } = drag;
      drag = null;
      if (!changes.length) return;
      this._pushUndo(() => {
        for (const ch of changes) {
          ch.el.dataset.state = ch.prev;
          markOf(ch.el, ch.prev);
        }
        check();
      });
    };
    svg.addEventListener('pointerup', endDrag);
    svg.addEventListener('pointercancel', endDrag);

    // billentyűzettel is kapcsolható egy-egy cella (Enter/Space: ciklus, X: X jel, Backspace/Del: törlés)
    for (const cell of cells) {
      cell.addEventListener('keydown', (e) => {
        if (!this.active) return;
        let next = null;
        if (e.key === 'Enter' || e.key === ' ') {
          const prev = cell.dataset.state || '';
          next = prev === '' ? 'fill' : prev === 'fill' ? 'x' : '';
        } else if (e.key === 'x' || e.key === 'X') {
          next = cell.dataset.state === 'x' ? '' : 'x';
        } else if (e.key === 'Backspace' || e.key === 'Delete') {
          next = '';
        }
        if (next === null) return;
        e.preventDefault();
        const prev = cell.dataset.state || '';
        if (prev === next) return;
        cell.dataset.state = next;
        markOf(cell, next);
        check();
        this._pushUndo(() => { cell.dataset.state = prev; markOf(cell, prev); check(); });
      });
    }

    this._regStatus(task, () => {
      const done = cells.every((c) => Boolean(c.dataset.state));
      const ok = done && cells.every((c) => (c.dataset.v === '1') === (c.dataset.state === 'fill'));
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const obj = {};
        for (const c of cells) if (c.dataset.state) obj[c.dataset.cell] = c.dataset.state;
        return obj;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        for (const c of cells) {
          const st = obj[c.dataset.cell] || '';
          if (st) { c.dataset.state = st; markOf(c, st); }
        }
        check();
      }
    );
  }

  /* ── forgatás-rács: elforgatások kiválasztása + korlátozott számú ellenőrzés ── */
  _forgatas(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const groups = [...svg.querySelectorAll('[data-hole-group]')];
    const checkBtn = svg.querySelector('[data-fg-check]');
    const checkLabel = svg.querySelector('[data-fg-label]');
    const checkRect = checkBtn?.querySelector('rect');
    if (!groups.length || !checkBtn || !checkLabel || !checkRect) return;

    const MAX_TRIES = 2;
    let triesLeft = MAX_TRIES;
    let solved = false;
    let locked = false;
    let statusMsg = '';
    const choice = new Map();

    const renderGroup = (g) => {
      const deg = choice.get(g) ?? null;
      const hole = g.querySelector('[data-hole]');
      const q = g.querySelector('[data-hole-q]');
      const ans = Number(hole.dataset.ans);
      if (q) q.setAttribute('opacity', deg == null ? '1' : '0');
      let boxStroke = '#c9a227';
      let iconColor = INK;
      if (solved) { boxStroke = OK; iconColor = OK; }
      else if (locked) {
        const ok = deg === ans;
        boxStroke = ok ? OK : BAD;
        iconColor = ok ? OK : BAD;
      }
      hole.setAttribute('stroke', boxStroke);
      g.querySelectorAll('[data-cand]').forEach((c) => {
        const match = deg != null && Number(c.dataset.cand) === deg;
        c.setAttribute('opacity', match ? '1' : '0');
        c.style.color = iconColor;
      });
    };

    const updateBtn = () => {
      const allFilled = groups.every((g) => choice.get(g) != null);
      if (solved) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#e7f5eb');
        checkRect.setAttribute('stroke', OK);
        checkLabel.setAttribute('style', `fill:${OK}`);
        checkLabel.textContent = 'Helyes!';
      } else if (locked) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#fbe9e7');
        checkRect.setAttribute('stroke', BAD);
        checkLabel.setAttribute('style', `fill:${BAD}`);
        checkLabel.textContent = 'Elfogyott a próba (Törlés: újrapróba)';
      } else if (!allFilled) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#f3f5f0');
        checkRect.setAttribute('stroke', '#c9cfc6');
        checkLabel.setAttribute('style', 'fill:#59625f');
        checkLabel.textContent = `Töltsd ki az összes mezőt (${triesLeft} próba)`;
      } else if (statusMsg) {
        checkBtn.setAttribute('aria-disabled', 'false');
        checkRect.setAttribute('fill', '#fbe9e7');
        checkRect.setAttribute('stroke', BAD);
        checkLabel.setAttribute('style', `fill:${BAD}`);
        checkLabel.textContent = statusMsg;
      } else {
        checkBtn.setAttribute('aria-disabled', 'false');
        checkRect.setAttribute('fill', '#e9efff');
        checkRect.setAttribute('stroke', INK);
        checkLabel.setAttribute('style', `fill:${INK}`);
        checkLabel.textContent = `Ellenőrzés (${triesLeft} próba)`;
      }
    };

    const resetState = () => {
      triesLeft = MAX_TRIES;
      solved = false;
      locked = false;
      statusMsg = '';
      choice.clear();
      groups.forEach(renderGroup);
      updateBtn();
    };
    this._resetters.push(resetState);
    updateBtn();

    groups.forEach((g) => {
      const hole = g.querySelector('[data-hole]');
      hole.style.cursor = 'pointer';
      hole.addEventListener('click', () => {
        if (!this.active || solved || locked) return;
        const prev = choice.get(g) ?? null;
        const next = prev == null ? 0 : (prev + 90) % 360;
        statusMsg = '';
        choice.set(g, next);
        renderGroup(g);
        updateBtn();
        this._pushUndo(() => {
          if (solved || locked) return;
          if (prev == null) choice.delete(g);
          else choice.set(g, prev);
          statusMsg = '';
          renderGroup(g);
          updateBtn();
        });
      });
    });

    checkBtn.style.cursor = 'pointer';
    checkBtn.addEventListener('click', () => {
      if (!this.active || solved || locked) return;
      if (!groups.every((g) => choice.get(g) != null)) return;
      const allOk = groups.every((g) => choice.get(g) === Number(g.querySelector('[data-hole]').dataset.ans));
      if (allOk) {
        solved = true;
        statusMsg = '';
        groups.forEach(renderGroup);
        updateBtn();
        this.onChange?.(this);
        return;
      }
      triesLeft--;
      if (triesLeft <= 0) {
        locked = true;
        groups.forEach(renderGroup);
      } else {
        statusMsg = `Hibás — még ${triesLeft} próba (ellenőrizd újra!)`;
      }
      updateBtn();
      this.onChange?.(this);
    });

    this._regStatus(task, () => ({
      done: solved || locked,
      ok: solved,
    }));

    this._reg(
      task,
      () => {
        const holes = {};
        groups.forEach((g) => {
          const v = choice.get(g);
          if (v != null) holes[g.dataset.holeGroup] = v;
        });
        if (!Object.keys(holes).length && triesLeft === MAX_TRIES && !solved && !locked) return null;
        return { holes, triesLeft, solved, locked, statusMsg };
      },
      (st) => {
        if (!st || typeof st !== 'object') return;
        triesLeft = Number.isFinite(st.triesLeft) ? st.triesLeft : MAX_TRIES;
        solved = !!st.solved;
        locked = !!st.locked;
        statusMsg = st.statusMsg || '';
        choice.clear();
        for (const g of groups) {
          const v = st.holes?.[g.dataset.holeGroup];
          if (v != null) choice.set(g, Number(v));
          renderGroup(g);
        }
        updateBtn();
      }
    );
  }

  /* ── kakukktojás: soronként egy jelvény bekarikázása ── */
  _kakukk(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const glyphs = [...svg.querySelectorAll('[data-kakukk-row]')];
    if (!glyphs.length) return;
    const rows = new Set(glyphs.map((g) => g.dataset.kakukkRow)).size;
    const picked = new Map();

    const refresh = () => {
      svg.querySelectorAll('[data-kakukk-mark]').forEach((el) => el.remove());
      const complete = picked.size === rows;
      for (const [r, el] of picked) {
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', el.dataset.cx);
        c.setAttribute('cy', el.dataset.cy);
        c.setAttribute('r', el.dataset.r);
        c.setAttribute('fill', 'none');
        c.setAttribute('stroke', complete ? (el.dataset.odd === '1' ? OK : BAD) : INK);
        c.setAttribute('stroke-width', '3.2');
        c.setAttribute('pointer-events', 'none');
        c.setAttribute('data-kakukk-mark', r);
        svg.appendChild(c);
      }
    };

    const setPick = (r, el) => {
      if (!el) picked.delete(r);
      else picked.set(r, el);
      refresh();
    };

    this._resetters.push(() => { picked.clear(); refresh(); });

    glyphs.forEach((g) => {
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => {
        if (!this.active) return;
        const r = g.dataset.kakukkRow;
        const prev = picked.get(r) || null;
        const next = prev === g ? null : g;
        setPick(r, next);
        this._pushUndo(() => setPick(r, prev));
      });
    });

    this._regStatus(task, () => {
      const done = picked.size === rows;
      const ok = done && [...picked.values()].every((el) => el.dataset.odd === '1');
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const obj = {};
        for (const [r, el] of picked) obj[r] = el.dataset.kakukkCol;
        return obj;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        picked.clear();
        for (const [r, col] of Object.entries(obj)) {
          const el = glyphs.find((g) => g.dataset.kakukkRow === r && g.dataset.kakukkCol === String(col));
          if (el) picked.set(r, el);
        }
        refresh();
      }
    );
  }

  /* ── különbségkereső: jobb oldali rácson az eltérések bekarikázása ── */
  _kulonbseg(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cells = [...svg.querySelectorAll('[data-diff-cell]')];
    if (!cells.length) return;
    const targetCount = cells.filter((c) => c.dataset.diff === '1').length;
    const marked = new Set();

    const refresh = () => {
      svg.querySelectorAll('[data-diff-mark]').forEach((el) => el.remove());
      const complete = targetCount > 0 && marked.size >= targetCount;
      for (const el of cells) {
        if (!marked.has(el)) continue;
        const c = document.createElementNS(NS, 'circle');
        c.setAttribute('cx', el.dataset.cx);
        c.setAttribute('cy', el.dataset.cy);
        c.setAttribute('r', el.dataset.r);
        c.setAttribute('fill', 'none');
        c.setAttribute('stroke', complete ? (el.dataset.diff === '1' ? OK : BAD) : INK);
        c.setAttribute('stroke-width', '3');
        c.setAttribute('pointer-events', 'none');
        c.setAttribute('data-diff-mark', el.dataset.diffCell);
        svg.appendChild(c);
      }
    };

    const setMark = (el, on) => {
      if (on) marked.add(el);
      else marked.delete(el);
      refresh();
    };

    this._resetters.push(() => { marked.clear(); refresh(); });

    cells.forEach((el) => {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        const was = marked.has(el);
        setMark(el, !was);
        this._pushUndo(() => setMark(el, was));
      });
    });

    if (targetCount > 0) {
      this._regStatus(task, () => {
        const done = marked.size >= targetCount;
        const ok = done && marked.size === targetCount && [...marked].every((el) => el.dataset.diff === '1');
        return { done, ok };
      });
    }

    this._reg(
      task,
      () => [...marked].map((el) => el.dataset.diffCell),
      (arr) => {
        if (!Array.isArray(arr)) return;
        const want = new Set(arr);
        marked.clear();
        for (const el of cells) if (want.has(el.dataset.diffCell)) marked.add(el);
        refresh();
      }
    );
  }

  /* ── jelkód: gyors betűbeírás HTML cellákba automatikus továbblépéssel ── */
  _jelkod(task) {
    const cells = [...task.querySelectorAll('[data-jblank]')];
    if (!cells.length) return;
    cells.forEach((el, i) => { el.dataset.jelIdx = String(i); });

    const check = () => {
      const full = cells.every((c) => (c.querySelector('i')?.textContent || '').trim() !== '');
      for (const c of cells) {
        const iEl = c.querySelector('i');
        if (!iEl) continue;
        iEl.classList.remove('is-ok', 'is-bad');
        if (!full) continue;
        const ok = iEl.textContent.trim().toUpperCase() === String(c.dataset.v).toUpperCase();
        iEl.classList.add(ok ? 'is-ok' : 'is-bad');
      }
    };

    const paint = (el, v) => {
      const iEl = el.querySelector('i');
      if (!iEl) return;
      iEl.textContent = v || '';
    };

    const findNextEmpty = (fromEl) => {
      const idx = cells.indexOf(fromEl);
      if (idx < 0 || cells.length <= 1) return null;
      for (let k = 1; k < cells.length; k++) {
        const cand = cells[(idx + k) % cells.length];
        if (!cand.querySelector('i')?.textContent) return cand;
      }
      return null;
    };
    const findPrev = (fromEl) => {
      const idx = cells.indexOf(fromEl);
      return idx > 0 ? cells[idx - 1] : null;
    };
    const setPeers = (sym, activeEl) => {
      for (const c of cells) {
        c.classList.toggle('is-active-blank', c === activeEl);
        c.classList.toggle('is-peer', Boolean(sym !== '' && sym != null) && c !== activeEl && c.dataset.sym === sym);
      }
    };

    const openCell = (el) => {
      if (!this.active) return;
      const iEl = el.querySelector('i');
      const apply = (v) => {
        const prev = iEl?.textContent || null;
        if (String(v ?? '') === String(prev ?? '')) return;
        paint(el, v);
        check();
        this._pushUndo(() => { paint(el, prev); check(); });
      };
      setPeers(el.dataset.sym ?? '', el);
      openLetterPad(iEl || el, {
        value: iEl?.textContent || '',
        minSize: 22,
        pinTop: true,
        onCommit: apply,
        onNext: () => {
          const next = findNextEmpty(el);
          if (next) openCell(next);
        },
        onPrev: () => {
          const prevEl = findPrev(el);
          if (prevEl) openCell(prevEl);
        },
        onClose: () => setPeers('', null),
      });
    };

    for (const el of cells) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => openCell(el));
    }

    this._regStatus(task, () => {
      const done = cells.every((c) => (c.querySelector('i')?.textContent || '').trim() !== '');
      const ok = done && cells.every((c) => c.querySelector('i')?.textContent.trim().toUpperCase() === String(c.dataset.v).toUpperCase());
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const vals = cells.map((c) => c.querySelector('i')?.textContent || '');
        return vals.some(Boolean) ? vals : null;
      },
      (vals) => {
        if (!Array.isArray(vals)) return;
        cells.forEach((c, i) => paint(c, vals[i] || ''));
        check();
      }
    );
  }

  /* ── logikai párosító („Kié micsoda?”): cellára kattintva lépteti a lehetséges értékeket ── */
  _nyomozas(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const cells = [...svg.querySelectorAll('rect[data-pz-cell]')];
    if (!cells.length) return;
    const chosen = new Map();

    const render = () => {
      const full = cells.every((c) => Boolean(chosen.get(c)));
      for (const c of cells) {
        const valEl = svg.querySelector(`text[data-pz-val="${c.dataset.pzCell}"]`);
        const v = chosen.get(c) || '';
        if (!v) {
          c.setAttribute('fill', '#fffdf3');
          c.setAttribute('stroke', '#c9a227');
          if (valEl) {
            valEl.textContent = '?';
            valEl.setAttribute('font-size', '26');
            valEl.setAttribute('font-weight', '600');
            valEl.setAttribute('style', 'fill:#c9a227');
          }
          continue;
        }
        const ok = v === c.dataset.ans;
        const stroke = full ? (ok ? OK : BAD) : INK;
        const fill = full ? (ok ? '#e7f5eb' : '#fdecea') : '#eef3ff';
        c.setAttribute('fill', fill);
        c.setAttribute('stroke', stroke);
        if (valEl) {
          valEl.textContent = v;
          valEl.setAttribute('font-size', '19');
          valEl.setAttribute('font-weight', '700');
          valEl.setAttribute('style', `fill:${stroke}`);
        }
      }
    };

    const setVal = (c, v) => {
      if (v) chosen.set(c, v);
      else chosen.delete(c);
      render();
    };

    this._resetters.push(() => { chosen.clear(); render(); });

    cells.forEach((c) => {
      c.style.cursor = 'pointer';
      c.addEventListener('click', () => {
        if (!this.active) return;
        const opts = (c.dataset.opts || '').split('|').filter(Boolean);
        if (!opts.length) return;
        const prev = chosen.get(c) || '';
        const idx = opts.indexOf(prev);
        const next = idx === -1 ? opts[0] : (idx + 1 < opts.length ? opts[idx + 1] : '');
        setVal(c, next);
        this._pushUndo(() => setVal(c, prev));
      });
      c.addEventListener('keydown', (e) => {
        if (!this.active || (e.key !== 'Backspace' && e.key !== 'Delete')) return;
        const prev = chosen.get(c) || '';
        if (!prev) return;
        e.preventDefault();
        setVal(c, '');
        this._pushUndo(() => setVal(c, prev));
      });
    });

    this._regStatus(task, () => {
      const done = cells.every((c) => Boolean(chosen.get(c)));
      const ok = done && cells.every((c) => chosen.get(c) === c.dataset.ans);
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const obj = {};
        for (const c of cells) {
          const v = chosen.get(c);
          if (v) obj[c.dataset.pzCell] = v;
        }
        return Object.keys(obj).length ? obj : null;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        chosen.clear();
        for (const c of cells) {
          const v = obj[c.dataset.pzCell];
          if (v) chosen.set(c, String(v));
        }
        render();
      }
    );
  }

  /* ── kincstérkép: kattintásra kizár (✕) vagy kincsnek jelöl (○), ellenőrzés 2 próbával ── */
  _terkep(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cells = [...svg.querySelectorAll('rect[data-map-cell]')];
    const checkBtn = svg.querySelector('[data-map-check]');
    const checkRect = checkBtn?.querySelector('rect');
    const checkLabel = svg.querySelector('[data-map-label]');
    if (!cells.length || !checkBtn || !checkRect || !checkLabel) return;

    const MAX_TRIES = 2;
    let triesLeft = MAX_TRIES;
    let solved = false;
    let locked = false;
    let statusMsg = '';
    const marks = new Map();

    const renderCell = (c) => {
      const id = c.dataset.mapCell;
      svg.querySelectorAll(`[data-map-mark="${id}"]`).forEach((el) => el.remove());
      const m = marks.get(c) || '';
      if (!m) {
        c.setAttribute('fill', '#ffffff');
        c.setAttribute('stroke', '#b9c0b7');
        c.setAttribute('stroke-width', '1.4');
        return;
      }
      const x = Number(c.getAttribute('x'));
      const y = Number(c.getAttribute('y'));
      const w = Number(c.getAttribute('width'));
      const h = Number(c.getAttribute('height'));
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('data-map-mark', id);
      g.setAttribute('pointer-events', 'none');

      if (m === 'x') {
        c.setAttribute('fill', '#f5f6f3');
        c.setAttribute('stroke', '#c9cfc6');
        c.setAttribute('stroke-width', '1.4');
        const p = w * 0.24;
        const l1 = document.createElementNS(NS, 'line');
        l1.setAttribute('x1', String(x + p)); l1.setAttribute('y1', String(y + p));
        l1.setAttribute('x2', String(x + w - p)); l1.setAttribute('y2', String(y + h - p));
        l1.setAttribute('stroke', '#9aa3a0'); l1.setAttribute('stroke-width', '2.6');
        l1.setAttribute('stroke-linecap', 'round'); l1.setAttribute('opacity', '0.75');
        const l2 = document.createElementNS(NS, 'line');
        l2.setAttribute('x1', String(x + w - p)); l2.setAttribute('y1', String(y + p));
        l2.setAttribute('x2', String(x + p)); l2.setAttribute('y2', String(y + h - p));
        l2.setAttribute('stroke', '#9aa3a0'); l2.setAttribute('stroke-width', '2.6');
        l2.setAttribute('stroke-linecap', 'round'); l2.setAttribute('opacity', '0.75');
        g.append(l1, l2);
      } else if (m === 'pick') {
        const col = solved ? OK : locked ? (c.dataset.target === '1' ? OK : BAD) : INK;
        const fill = solved ? '#e7f5eb' : locked ? (c.dataset.target === '1' ? '#e7f5eb' : '#fdecea') : '#eef3ff';
        c.setAttribute('fill', fill);
        c.setAttribute('stroke', col);
        c.setAttribute('stroke-width', '2.8');
        const ring = document.createElementNS(NS, 'circle');
        ring.setAttribute('cx', String(x + w / 2));
        ring.setAttribute('cy', String(y + h / 2));
        ring.setAttribute('r', String(w * 0.41));
        ring.setAttribute('fill', 'none');
        ring.setAttribute('stroke', col);
        ring.setAttribute('stroke-width', '3.2');
        g.appendChild(ring);
      }
      svg.appendChild(g);
    };

    const updateBtn = () => {
      const picks = cells.filter((c) => marks.get(c) === 'pick');
      if (solved) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#e7f5eb');
        checkRect.setAttribute('stroke', OK);
        checkLabel.setAttribute('style', `fill:${OK}`);
        checkLabel.textContent = 'Megvan a kincs!';
      } else if (locked) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#fbe9e7');
        checkRect.setAttribute('stroke', BAD);
        checkLabel.setAttribute('style', `fill:${BAD}`);
        checkLabel.textContent = 'Elfogyott a próba (Törlés: újrapróba)';
      } else if (picks.length === 0) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#f3f5f0');
        checkRect.setAttribute('stroke', '#c9cfc6');
        checkLabel.setAttribute('style', 'fill:#59625f');
        checkLabel.textContent = `Jelöld be a kincset! (${triesLeft} próba)`;
      } else if (picks.length > 1) {
        checkBtn.setAttribute('aria-disabled', 'true');
        checkRect.setAttribute('fill', '#fbe9e7');
        checkRect.setAttribute('stroke', BAD);
        checkLabel.setAttribute('style', `fill:${BAD}`);
        checkLabel.textContent = 'Csak 1 mezőt jelölj kincsnek!';
      } else if (statusMsg) {
        checkBtn.setAttribute('aria-disabled', 'false');
        checkRect.setAttribute('fill', '#fbe9e7');
        checkRect.setAttribute('stroke', BAD);
        checkLabel.setAttribute('style', `fill:${BAD}`);
        checkLabel.textContent = statusMsg;
      } else {
        checkBtn.setAttribute('aria-disabled', 'false');
        checkRect.setAttribute('fill', '#e9efff');
        checkRect.setAttribute('stroke', INK);
        checkLabel.setAttribute('style', `fill:${INK}`);
        checkLabel.textContent = `Ellenőrzés (${triesLeft} próba)`;
      }
    };

    const resetState = () => {
      triesLeft = MAX_TRIES;
      solved = false;
      locked = false;
      statusMsg = '';
      marks.clear();
      cells.forEach(renderCell);
      updateBtn();
    };
    this._resetters.push(resetState);
    updateBtn();

    const setMark = (c, m) => {
      if (m) marks.set(c, m);
      else marks.delete(c);
      statusMsg = '';
      renderCell(c);
      updateBtn();
    };

    cells.forEach((c) => {
      c.style.cursor = 'pointer';
      c.addEventListener('click', () => {
        if (!this.active || solved || locked) return;
        const prev = marks.get(c) || '';
        const next = prev === '' ? 'x' : prev === 'x' ? 'pick' : '';
        setMark(c, next);
        this._pushUndo(() => { if (!solved && !locked) setMark(c, prev); });
      });
      c.addEventListener('keydown', (e) => {
        if (!this.active || solved || locked) return;
        let next = null;
        if (e.key === 'x' || e.key === 'X') next = marks.get(c) === 'x' ? '' : 'x';
        else if (e.key === 'k' || e.key === 'K' || e.key === 'o' || e.key === 'O') next = marks.get(c) === 'pick' ? '' : 'pick';
        else if (e.key === 'Backspace' || e.key === 'Delete') next = '';
        if (next === null) return;
        e.preventDefault();
        const prev = marks.get(c) || '';
        if (prev === next) return;
        setMark(c, next);
        this._pushUndo(() => { if (!solved && !locked) setMark(c, prev); });
      });
    });

    checkBtn.style.cursor = 'pointer';
    checkBtn.addEventListener('click', () => {
      if (!this.active || solved || locked) return;
      const picks = cells.filter((c) => marks.get(c) === 'pick');
      if (picks.length !== 1) return;
      if (picks[0].dataset.target === '1') {
        solved = true;
        statusMsg = '';
        cells.forEach(renderCell);
        updateBtn();
        this.onChange?.(this);
        return;
      }
      triesLeft--;
      if (triesLeft <= 0) {
        locked = true;
        cells.forEach(renderCell);
      } else {
        statusMsg = `Nem ez a mező — még ${triesLeft} próba!`;
      }
      updateBtn();
      this.onChange?.(this);
    });

    this._regStatus(task, () => ({
      done: solved || locked,
      ok: solved,
    }));

    this._reg(
      task,
      () => {
        const obj = {};
        for (const c of cells) {
          const m = marks.get(c);
          if (m) obj[c.dataset.mapCell] = m;
        }
        if (!Object.keys(obj).length && triesLeft === MAX_TRIES && !solved && !locked) return null;
        return { marks: obj, triesLeft, solved, locked, statusMsg };
      },
      (st) => {
        if (!st || typeof st !== 'object') return;
        triesLeft = Number.isFinite(st.triesLeft) ? st.triesLeft : MAX_TRIES;
        solved = !!st.solved;
        locked = !!st.locked;
        statusMsg = st.statusMsg || '';
        marks.clear();
        for (const c of cells) {
          const m = st.marks?.[c.dataset.mapCell];
          if (m === 'x' || m === 'pick') marks.set(c, m);
          renderCell(c);
        }
        updateBtn();
      }
    );
  }

  /* ── színminta-kereső: a 2×2-es mintablokk középpontjára kattintva jelöl ── */
  _szinminta(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const gx = Number(svg.dataset.gx), gy = Number(svg.dataset.gy), cs = Number(svg.dataset.cs);
    const cards = [...svg.querySelectorAll('[data-sm-card]')];
    const vertices = [...svg.querySelectorAll('circle[data-sm-vertex]')];
    if (!cards.length || !vertices.length || !cs) return;

    let activeIdx = 0;
    const placements = new Map(); // cardIdx -> "r,c"

    const drawBox = (r, c, color, label, attrName, idxVal) => {
      const x = gx + c * cs;
      const y = gy + r * cs;
      const w = cs * 2;
      const g = document.createElementNS(NS, 'g');
      g.setAttribute(attrName, String(idxVal));
      g.setAttribute('pointer-events', 'none');

      const halo = document.createElementNS(NS, 'rect');
      halo.setAttribute('x', String(x + 2));
      halo.setAttribute('y', String(y + 2));
      halo.setAttribute('width', String(w - 4));
      halo.setAttribute('height', String(w - 4));
      halo.setAttribute('rx', '5');
      halo.setAttribute('fill', 'none');
      halo.setAttribute('stroke', '#ffffff');
      halo.setAttribute('stroke-width', '6');

      const inner = document.createElementNS(NS, 'rect');
      inner.setAttribute('x', String(x + 2));
      inner.setAttribute('y', String(y + 2));
      inner.setAttribute('width', String(w - 4));
      inner.setAttribute('height', String(w - 4));
      inner.setAttribute('rx', '5');
      inner.setAttribute('fill', 'none');
      inner.setAttribute('stroke', color);
      inner.setAttribute('stroke-width', '3.4');

      const badge = document.createElementNS(NS, 'circle');
      badge.setAttribute('cx', String(x + cs));
      badge.setAttribute('cy', String(y + cs));
      badge.setAttribute('r', '15');
      badge.setAttribute('fill', color);
      badge.setAttribute('stroke', '#ffffff');
      badge.setAttribute('stroke-width', '2');

      const txt = document.createElementNS(NS, 'text');
      txt.setAttribute('x', String(x + cs));
      txt.setAttribute('y', String(y + cs + 1));
      txt.setAttribute('text-anchor', 'middle');
      txt.setAttribute('dominant-baseline', 'central');
      txt.setAttribute('font-size', '16');
      txt.setAttribute('font-weight', '700');
      txt.setAttribute('style', 'fill:#ffffff');
      txt.textContent = label;

      g.append(halo, inner, badge, txt);
      return g;
    };

    const refresh = () => {
      svg.querySelectorAll('[data-sm-mark]').forEach((el) => el.remove());
      const complete = placements.size === cards.length;

      cards.forEach((card, idx) => {
        const chosen = placements.get(idx) || null;
        const ok = chosen === card.dataset.ans;
        const isAct = idx === activeIdx;
        const statusEl = svg.querySelector(`[data-sm-status="${idx}"]`);
        const badgeEl = svg.querySelector(`[data-sm-badge="${idx}"]`);

        let stroke = isAct ? INK : '#cfd5cd';
        let fill = isAct ? '#eef3ff' : '#f8f9f5';
        let badgeFill = isAct ? '#dbe7ff' : '#e8ece4';
        let status = isAct ? 'Keresd a táblán!' : 'Kattints a választáshoz';
        let statusCol = isAct ? INK : '#59625f';

        if (chosen) {
          if (complete) {
            stroke = ok ? OK : BAD;
            fill = ok ? '#e7f5eb' : '#fdecea';
            badgeFill = ok ? '#cfead6' : '#f8d0cc';
            status = ok ? 'Helyes!' : 'Nem ide illik';
            statusCol = stroke;
          } else {
            stroke = isAct ? INK : '#9aa3a0';
            fill = isAct ? '#eef3ff' : '#f3f5f0';
            status = 'Megjelölve (módosítható)';
            statusCol = isAct ? INK : '#454e4b';
          }
          const [r, c] = chosen.split(',').map(Number);
          const frameCol = complete ? (ok ? OK : BAD) : INK;
          svg.appendChild(drawBox(r, c, frameCol, card.dataset.label || '', 'data-sm-mark', idx));
        }

        card.setAttribute('stroke', stroke);
        card.setAttribute('stroke-width', isAct || complete ? '2.4' : '1.6');
        card.setAttribute('fill', fill);
        if (badgeEl) badgeEl.setAttribute('fill', badgeFill);
        if (statusEl) {
          statusEl.textContent = status;
          statusEl.setAttribute('style', `fill:${statusCol}`);
        }
      });
    };

    const showHover = (r, c) => {
      svg.querySelectorAll('[data-sm-hover]').forEach((el) => el.remove());
      if (!this.active) return;
      const g = drawBox(r, c, INK, cards[activeIdx]?.dataset.label || '', 'data-sm-hover', 1);
      g.setAttribute('opacity', '0.6');
      svg.appendChild(g);
    };

    svg.addEventListener('pointerleave', () => {
      svg.querySelectorAll('[data-sm-hover]').forEach((el) => el.remove());
    });

    this._resetters.push(() => {
      activeIdx = 0;
      placements.clear();
      refresh();
    });
    refresh();

    cards.forEach((card, idx) => {
      card.addEventListener('click', () => {
        if (!this.active) return;
        activeIdx = idx;
        refresh();
      });
    });

    const applySnapshot = (snap) => {
      placements.clear();
      for (const [k, v] of Object.entries(snap.map)) placements.set(Number(k), v);
      activeIdx = snap.activeIdx;
      refresh();
    };

    const snapshot = () => ({
      map: Object.fromEntries(placements),
      activeIdx,
    });

    vertices.forEach((v) => {
      v.addEventListener('pointerenter', () => {
        const [r, c] = v.dataset.smVertex.split(',').map(Number);
        showHover(r, c);
      });
      v.addEventListener('click', () => {
        if (!this.active) return;
        const coord = v.dataset.smVertex;
        const prev = snapshot();

        if (placements.get(activeIdx) === coord) {
          placements.delete(activeIdx);
        } else {
          for (const [k, val] of placements) {
            if (val === coord && k !== activeIdx) placements.delete(k);
          }
          placements.set(activeIdx, coord);
          const nextFree = cards.findIndex((_, i) => !placements.has(i));
          if (nextFree >= 0) activeIdx = nextFree;
        }
        svg.querySelectorAll('[data-sm-hover]').forEach((el) => el.remove());
        refresh();
        this._pushUndo(() => applySnapshot(prev));
      });
    });

    this._regStatus(task, () => {
      const done = placements.size === cards.length;
      const ok = done && cards.every((card, idx) => placements.get(idx) === card.dataset.ans);
      return { done, ok };
    });

    this._reg(
      task,
      () => (placements.size ? snapshot() : null),
      (st) => {
        if (!st || typeof st !== 'object' || !st.map) return;
        applySnapshot(st);
      }
    );
  }

  /* ── kétkezes párosító (Szín és forma + Irány–jel): bal+jobb együttes választás ── */
  _bimanual(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const tx = Number(svg.dataset.tx) || 446;
    const tw = Number(svg.dataset.tw) || 108;
    const noun = task.dataset.kind === 'iranykez' ? 'egy irányt és egy számot' : 'egy színt és egy formát';
    const steps = [...svg.querySelectorAll('[data-sk-step]')];
    const lefts = [...svg.querySelectorAll('[data-sk-left]')];
    const rights = [...svg.querySelectorAll('[data-sk-right]')];
    const pill = svg.querySelector('[data-sk-pill]');
    const msg = svg.querySelector('[data-sk-msg]');
    if (!steps.length || !lefts.length || !rights.length) return;

    let doneCount = 0;
    let pickLeft = null;
    let pickRight = null;
    let mismatch = false;

    const ring = (cx, cy, r, col) => {
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', String(cx));
      c.setAttribute('cy', String(cy));
      c.setAttribute('r', String(r));
      c.setAttribute('fill', 'none');
      c.setAttribute('stroke', col);
      c.setAttribute('stroke-width', '4');
      c.setAttribute('pointer-events', 'none');
      c.setAttribute('data-sk-mark', '1');
      return c;
    };

    const refresh = () => {
      svg.querySelectorAll('[data-sk-mark]').forEach((el) => el.remove());
      const rowH = (540 - 28) / steps.length;

      steps.forEach((st, idx) => {
        const cy = Number(st.dataset.cy);
        if (idx < doneCount) {
          st.setAttribute('opacity', '0.45');
          const chk = document.createElementNS(NS, 'path');
          chk.setAttribute('d', `M${tx + 10} ${(cy + 1).toFixed(1)} l5 5 l10 -11`);
          chk.setAttribute('fill', 'none');
          chk.setAttribute('stroke', OK);
          chk.setAttribute('stroke-width', '3');
          chk.setAttribute('stroke-linecap', 'round');
          chk.setAttribute('stroke-linejoin', 'round');
          chk.setAttribute('pointer-events', 'none');
          chk.setAttribute('data-sk-mark', 'done');
          svg.appendChild(chk);
        } else {
          st.removeAttribute('opacity');
          if (idx === doneCount) {
            const box = document.createElementNS(NS, 'rect');
            box.setAttribute('x', String(tx + 6));
            box.setAttribute('y', String((cy - rowH * 0.45).toFixed(1)));
            box.setAttribute('width', String(tw - 12));
            box.setAttribute('height', String((rowH * 0.9).toFixed(1)));
            box.setAttribute('rx', '10');
            box.setAttribute('fill', 'none');
            box.setAttribute('stroke', mismatch ? BAD : INK);
            box.setAttribute('stroke-width', '2.6');
            box.setAttribute('pointer-events', 'none');
            box.setAttribute('data-sk-mark', 'cur');
            svg.appendChild(box);
          }
        }
      });

      const pickCol = mismatch ? BAD : INK;
      if (pickLeft != null) {
        const el = lefts.find((l) => Number(l.dataset.skLeft) === pickLeft);
        if (el) svg.appendChild(ring(el.dataset.cx, el.dataset.cy, Number(el.dataset.r) + 7, pickCol));
      }
      if (pickRight != null) {
        const el = rights.find((r) => Number(r.dataset.skRight) === pickRight);
        if (el) svg.appendChild(ring(el.dataset.cx, el.dataset.cy, Number(el.dataset.r) + 8, pickCol));
      }

      if (pill && msg) {
        if (doneCount >= steps.length) {
          pill.setAttribute('fill', '#e7f5eb');
          pill.setAttribute('stroke', OK);
          msg.setAttribute('style', `fill:${OK}`);
          msg.textContent = `Kész! Mind a ${steps.length} lépés megvan!`;
        } else if (mismatch) {
          pill.setAttribute('fill', '#fbe9e7');
          pill.setAttribute('stroke', BAD);
          msg.setAttribute('style', `fill:${BAD}`);
          msg.textContent = 'Nem egyezik — próbáld újra!';
        } else {
          pill.setAttribute('fill', '#eef3ff');
          pill.setAttribute('stroke', INK);
          msg.setAttribute('style', `fill:${INK}`);
          msg.textContent = `${doneCount + 1}. lépés: válassz ${noun}!`;
        }
      }
    };

    const snapshot = () => ({ doneCount, pickLeft, pickRight, mismatch });
    const apply = (st) => {
      doneCount = Number(st.doneCount) || 0;
      pickLeft = st.pickLeft ?? null;
      pickRight = st.pickRight ?? null;
      mismatch = !!st.mismatch;
      refresh();
    };

    this._resetters.push(() => apply({ doneCount: 0, pickLeft: null, pickRight: null, mismatch: false }));
    refresh();

    const onSelect = (side, val) => {
      if (!this.active || doneCount >= steps.length) return;
      const prev = snapshot();
      if (mismatch) {
        pickLeft = null;
        pickRight = null;
        mismatch = false;
      }
      if (side === 'L') pickLeft = pickLeft === val ? null : val;
      else pickRight = pickRight === val ? null : val;

      if (pickLeft != null && pickRight != null) {
        const cur = steps[doneCount];
        if (pickLeft === Number(cur.dataset.c) && pickRight === Number(cur.dataset.s)) {
          doneCount++;
          pickLeft = null;
          pickRight = null;
          mismatch = false;
        } else {
          mismatch = true;
        }
      }
      refresh();
      this._pushUndo(() => apply(prev));
    };

    lefts.forEach((el) => el.addEventListener('click', () => onSelect('L', Number(el.dataset.skLeft))));
    rights.forEach((el) => el.addEventListener('click', () => onSelect('R', Number(el.dataset.skRight))));

    this._regStatus(task, () => ({
      done: doneCount >= steps.length,
      ok: doneCount >= steps.length,
    }));

    this._reg(
      task,
      () => (doneCount > 0 || pickLeft != null || pickRight != null ? snapshot() : null),
      (st) => { if (st && typeof st === 'object') apply(st); }
    );
  }

  /* ── shikaku (téglalap-felosztás): húzással téglalap, koppintással törlés ── */
  _shikaku(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const gx = Number(svg.dataset.gx), gy = Number(svg.dataset.gy);
    const cs = Number(svg.dataset.cs), n = Number(svg.dataset.n);
    const cells = [...svg.querySelectorAll('rect[data-cell]')];
    if (!cs || !n || !cells.length) return;

    const clues = cells
      .filter((c) => c.dataset.v != null)
      .map((c) => {
        const [r, col] = c.dataset.cell.split(',').map(Number);
        return { r, c: col, v: Number(c.dataset.v) };
      });

    let boxes = [];
    let dragStart = null;

    const overlaps = (a, b) => !(a.r + a.h <= b.r || b.r + b.h <= a.r || a.c + a.w <= b.c || b.c + b.w <= a.c);
    const inBox = (r, c, b) => r >= b.r && r < b.r + b.h && c >= b.c && c < b.c + b.w;

    const drawBox = (b, fill, stroke, op, attr) => {
      const el = document.createElementNS(NS, 'rect');
      el.setAttribute('x', String(gx + b.c * cs + 2));
      el.setAttribute('y', String(gy + b.r * cs + 2));
      el.setAttribute('width', String(b.w * cs - 4));
      el.setAttribute('height', String(b.h * cs - 4));
      el.setAttribute('rx', '4');
      el.setAttribute('fill', fill);
      el.setAttribute('fill-opacity', String(op));
      el.setAttribute('stroke', stroke);
      el.setAttribute('stroke-width', '2.6');
      el.setAttribute('pointer-events', 'none');
      el.setAttribute(attr, '1');
      return el;
    };

    const renderBoxes = () => {
      svg.querySelectorAll('[data-shikaku-mark]').forEach((el) => el.remove());
      const covered = boxes.reduce((s, b) => s + b.w * b.h, 0);
      const complete = covered === n * n;

      boxes.forEach((b, idx) => {
        const inside = clues.filter((cl) => inBox(cl.r, cl.c, b));
        const ok = inside.length === 1 && inside[0].v === b.w * b.h;
        const p = PALETTE[idx % PALETTE.length];
        const fill = complete ? (ok ? '#d1f0dc' : '#ffd9d3') : p.tint;
        const stroke = complete ? (ok ? OK : BAD) : p.ink;
        svg.appendChild(drawBox(b, fill, stroke, complete ? 0.52 : 0.45, 'data-shikaku-mark'));
      });
    };

    const cellAt = (e) => {
      const el = e.target?.closest?.('rect[data-cell]') ||
        document.elementFromPoint(e.clientX, e.clientY)?.closest?.('rect[data-cell]');
      if (!el) return null;
      return el.dataset.cell.split(',').map(Number);
    };

    const boxBetween = (a, b) => {
      const r = Math.min(a[0], b[0]), c = Math.min(a[1], b[1]);
      return { r, c, h: Math.abs(a[0] - b[0]) + 1, w: Math.abs(a[1] - b[1]) + 1 };
    };

    const clearPreview = () => svg.querySelectorAll('[data-shikaku-preview]').forEach((el) => el.remove());

    svg.addEventListener('pointerdown', (e) => {
      if (!this.active) return;
      const rc = cellAt(e);
      if (!rc) return;
      e.preventDefault();
      dragStart = rc;
      clearPreview();
      svg.appendChild(drawBox(boxBetween(rc, rc), '#d8e4ff', INK, 0.45, 'data-shikaku-preview'));
    });

    svg.addEventListener('pointermove', (e) => {
      if (!this.active || !dragStart) return;
      const rc = cellAt(e);
      if (!rc) return;
      clearPreview();
      const b = boxBetween(dragStart, rc);
      const blocked = boxes.some((o) => overlaps(o, b));
      svg.appendChild(drawBox(b, blocked ? '#ffd9d3' : '#d8e4ff', blocked ? BAD : INK, 0.45, 'data-shikaku-preview'));
    });

    const abort = () => { dragStart = null; clearPreview(); };
    svg.addEventListener('pointerleave', abort);
    svg.addEventListener('pointercancel', abort);

    svg.addEventListener('pointerup', (e) => {
      if (!this.active || !dragStart) return;
      const rc = cellAt(e);
      const from = dragStart;
      dragStart = null;
      clearPreview();
      if (!rc) return;
      const b = boxBetween(from, rc);
      const prev = boxes.map((x) => ({ ...x }));

      if (b.w === 1 && b.h === 1) {
        const hit = boxes.findIndex((o) => inBox(b.r, b.c, o));
        if (hit < 0) return;
        boxes.splice(hit, 1);
      } else {
        if (boxes.some((o) => overlaps(o, b))) return;
        boxes.push(b);
      }
      renderBoxes();
      this._pushUndo(() => { boxes = prev; renderBoxes(); });
    });

    this._resetters.push(() => { boxes = []; kbAnchor = null; clearPreview(); renderBoxes(); });

    // billentyűzetes téglalap-kijelölés: Enter/Space kezdi/zárja a téglalapot, Escape megszakítja
    let kbAnchor = null;
    for (const cell of cells) {
      cell.addEventListener('focus', () => {
        if (!this.active || !kbAnchor) return;
        const rc = cell.dataset.cell.split(',').map(Number);
        clearPreview();
        const b = boxBetween(kbAnchor, rc);
        const blocked = boxes.some((o) => overlaps(o, b));
        svg.appendChild(drawBox(b, blocked ? '#ffd9d3' : '#d8e4ff', blocked ? BAD : INK, 0.45, 'data-shikaku-preview'));
      });
      cell.addEventListener('keydown', (e) => {
        if (!this.active) return;
        const rc = cell.dataset.cell.split(',').map(Number);
        if (e.key === 'Escape' && kbAnchor) {
          e.preventDefault();
          kbAnchor = null;
          clearPreview();
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          const hit = boxes.findIndex((o) => inBox(rc[0], rc[1], o));
          if (hit < 0) return;
          e.preventDefault();
          kbAnchor = null;
          clearPreview();
          const prev = boxes.map((x) => ({ ...x }));
          boxes.splice(hit, 1);
          renderBoxes();
          this._pushUndo(() => { boxes = prev; renderBoxes(); });
          return;
        }
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!kbAnchor) {
          const hit = boxes.findIndex((o) => inBox(rc[0], rc[1], o));
          if (hit >= 0) {
            const prev = boxes.map((x) => ({ ...x }));
            boxes.splice(hit, 1);
            renderBoxes();
            this._pushUndo(() => { boxes = prev; renderBoxes(); });
            return;
          }
          kbAnchor = rc;
          clearPreview();
          svg.appendChild(drawBox(boxBetween(rc, rc), '#d8e4ff', INK, 0.45, 'data-shikaku-preview'));
        } else {
          const b = boxBetween(kbAnchor, rc);
          kbAnchor = null;
          clearPreview();
          if (b.w === 1 && b.h === 1) return;
          if (boxes.some((o) => overlaps(o, b))) return;
          const prev = boxes.map((x) => ({ ...x }));
          boxes.push(b);
          renderBoxes();
          this._pushUndo(() => { boxes = prev; renderBoxes(); });
        }
      });
    }

    this._regStatus(task, () => {
      const covered = boxes.reduce((s, b) => s + b.w * b.h, 0);
      const done = covered === n * n;
      const ok = done && boxes.every((b) => {
        const inside = clues.filter((cl) => inBox(cl.r, cl.c, b));
        return inside.length === 1 && inside[0].v === b.w * b.h;
      });
      return { done, ok };
    });

    this._reg(
      task,
      () => (boxes.length ? boxes : null),
      (arr) => {
        if (!Array.isArray(arr)) return;
        boxes = arr.filter((b) => b && b.w >= 1 && b.h >= 1);
        renderBoxes();
      }
    );
  }

  /* ── kockaháló: soronként egy kockakártya kiválasztása ── */
  _kocka(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cards = [...svg.querySelectorAll('[data-kocka-row]')];
    if (!cards.length) return;
    const rows = new Set(cards.map((c) => c.dataset.kockaRow)).size;
    const picked = new Map();

    const refresh = () => {
      svg.querySelectorAll('[data-kocka-mark]').forEach((el) => el.remove());
      const complete = picked.size === rows;
      for (const [r, el] of picked) {
        const rectEl = document.createElementNS(NS, 'rect');
        rectEl.setAttribute('x', el.getAttribute('x'));
        rectEl.setAttribute('y', el.getAttribute('y'));
        rectEl.setAttribute('width', el.getAttribute('width'));
        rectEl.setAttribute('height', el.getAttribute('height'));
        rectEl.setAttribute('rx', '10');
        rectEl.setAttribute('fill', 'none');
        rectEl.setAttribute('stroke', complete ? (el.dataset.ans === '1' ? OK : BAD) : INK);
        rectEl.setAttribute('stroke-width', '3.8');
        rectEl.setAttribute('pointer-events', 'none');
        rectEl.setAttribute('data-kocka-mark', r);
        svg.appendChild(rectEl);
      }
    };

    const setPick = (r, el) => {
      if (!el) picked.delete(r);
      else picked.set(r, el);
      refresh();
    };

    this._resetters.push(() => { picked.clear(); refresh(); });

    cards.forEach((el) => {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        const r = el.dataset.kockaRow;
        const prev = picked.get(r) || null;
        const next = prev === el ? null : el;
        setPick(r, next);
        this._pushUndo(() => setPick(r, prev));
      });
    });

    this._regStatus(task, () => {
      const done = picked.size === rows;
      const ok = done && [...picked.values()].every((el) => el.dataset.ans === '1');
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const obj = {};
        for (const [r, el] of picked) obj[r] = el.dataset.kockaCol;
        return Object.keys(obj).length ? obj : null;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        picked.clear();
        for (const [r, col] of Object.entries(obj)) {
          const el = cards.find((c) => c.dataset.kockaRow === r && c.dataset.kockaCol === String(col));
          if (el) picked.set(r, el);
        }
        refresh();
      }
    );
  }

  /* ── papírhajtogatás: kiterített lap lyukainak kijelölése kattintással ── */
  _hajtogatas(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cells = [...svg.querySelectorAll('[data-fold-cell]')];
    if (!cells.length) return;
    const byRow = new Map();
    for (const c of cells) {
      const r = c.dataset.foldRow;
      if (!byRow.has(r)) byRow.set(r, []);
      byRow.get(r).push(c);
    }
    const picked = new Map(); // row -> Set<"r,c">
    for (const r of byRow.keys()) picked.set(r, new Set());

    const refresh = () => {
      svg.querySelectorAll('[data-fold-mark]').forEach((el) => el.remove());
      for (const [r, list] of byRow) {
        const set = picked.get(r);
        const targetCount = Number(list[0]?.dataset.targetCount || 0);
        const complete = targetCount > 0 && set.size >= targetCount;
        for (const cellKey of set) {
          const el = list.find((c) => c.dataset.foldCell === cellKey);
          if (!el) continue;
          const dot = document.createElementNS(NS, 'circle');
          dot.setAttribute('cx', el.dataset.cx);
          dot.setAttribute('cy', el.dataset.cy);
          dot.setAttribute('r', '12.5');
          dot.setAttribute('fill', complete ? (el.dataset.ans === '1' ? OK : BAD) : INK);
          dot.setAttribute('pointer-events', 'none');
          dot.setAttribute('data-fold-mark', r);
          svg.appendChild(dot);
        }
      }
    };

    const toggle = (r, cellKey, on) => {
      const set = picked.get(r);
      if (!set) return;
      if (on) set.add(cellKey);
      else set.delete(cellKey);
      refresh();
    };

    this._resetters.push(() => {
      for (const set of picked.values()) set.clear();
      refresh();
    });

    cells.forEach((el) => {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => {
        if (!this.active) return;
        const r = el.dataset.foldRow;
        const key = el.dataset.foldCell;
        const set = picked.get(r);
        const was = set.has(key);
        toggle(r, key, !was);
        this._pushUndo(() => toggle(r, key, was));
      });
    });

    this._regStatus(task, () => {
      let done = true;
      let ok = true;
      for (const [r, list] of byRow) {
        const set = picked.get(r);
        const targetCount = Number(list[0]?.dataset.targetCount || 0);
        if (set.size < targetCount) { done = false; ok = false; break; }
        const rowOk = set.size === targetCount && list.every((c) => set.has(c.dataset.foldCell) === (c.dataset.ans === '1'));
        if (!rowOk) ok = false;
      }
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const out = {};
        for (const [r, set] of picked) if (set.size) out[r] = [...set];
        return Object.keys(out).length ? out : null;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        for (const [r, set] of picked) {
          set.clear();
          const arr = obj[r];
          if (Array.isArray(arr)) for (const k of arr) set.add(String(k));
        }
        refresh();
      }
    );
  }

  /* ── képes keresztrejtvény: betűbeírás szóirányban haladva ── */
  _kepes(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const cells = [...svg.querySelectorAll('[data-kp-cell]')];
    if (!cells.length) return;

    const valEl = (id) => svg.querySelector(`text[data-kp-user="${id}"]`);

    const paint = (el, v) => {
      const id = el.dataset.kpCell;
      const cur = valEl(id);
      if (!v) { cur?.remove(); return; }
      const x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y'));
      const w = Number(el.getAttribute('width')), h = Number(el.getAttribute('height'));
      const node = cur || document.createElementNS(NS, 'text');
      node.setAttribute('x', String(x + w / 2));
      node.setAttribute('y', String(y + h / 2 + 2));
      node.setAttribute('text-anchor', 'middle');
      node.setAttribute('dominant-baseline', 'central');
      node.setAttribute('font-size', String(Math.round(w * 0.5)));
      node.setAttribute('font-weight', '700');
      node.setAttribute('pointer-events', 'none');
      node.setAttribute('data-user', '1');
      node.setAttribute('data-kp-user', id);
      node.textContent = String(v).toUpperCase();
      if (!cur) svg.appendChild(node);
    };

    const check = () => {
      const full = cells.every((c) => Boolean(valEl(c.dataset.kpCell)?.textContent));
      for (const c of cells) {
        const t = valEl(c.dataset.kpCell);
        if (!t) continue;
        if (full) t.setAttribute('style', `fill:${t.textContent.toUpperCase() === c.dataset.v ? OK : BAD}`);
        else t.setAttribute('style', `fill:${INK}`);
      }
    };

    const wordsOf = (el) => (el.dataset.words || '').split(',').filter(Boolean).map((tok) => {
      const [wi, pos] = tok.split(':').map(Number);
      return { wi, pos };
    });

    const cellsInWord = (wi) => cells
      .map((c) => ({ c, hit: wordsOf(c).find((w) => w.wi === wi) }))
      .filter((x) => x.hit)
      .sort((a, b) => a.hit.pos - b.hit.pos)
      .map((x) => x.c);

    let activeWord = null;

    const findNext = (el) => {
      const ws = wordsOf(el);
      if (activeWord == null || !ws.some((w) => w.wi === activeWord)) activeWord = ws[0]?.wi ?? null;
      if (activeWord != null) {
        const seq = cellsInWord(activeWord);
        const idx = seq.indexOf(el);
        for (let k = idx + 1; k < seq.length; k++) {
          if (!valEl(seq[k].dataset.kpCell)?.textContent) return seq[k];
        }
      }
      const gi = cells.indexOf(el);
      for (let k = 1; k < cells.length; k++) {
        const cand = cells[(gi + k) % cells.length];
        if (!valEl(cand.dataset.kpCell)?.textContent) return cand;
      }
      return null;
    };

    const findPrev = (el) => {
      if (activeWord != null) {
        const seq = cellsInWord(activeWord);
        const idx = seq.indexOf(el);
        if (idx > 0) return seq[idx - 1];
      }
      const gi = cells.indexOf(el);
      return gi > 0 ? cells[gi - 1] : null;
    };

    const setHighlight = (el) => {
      for (const c of cells) {
        c.setAttribute('stroke', c === el ? INK : '#14181a');
        c.setAttribute('stroke-width', c === el ? '2.8' : '1.8');
      }
    };

    const openCell = (el) => {
      if (!this.active) return;
      const ws = wordsOf(el);
      if (activeWord == null || !ws.some((w) => w.wi === activeWord)) activeWord = ws[0]?.wi ?? null;
      const curText = valEl(el.dataset.kpCell)?.textContent || '';
      const apply = (v) => {
        const prev = valEl(el.dataset.kpCell)?.textContent || null;
        if (String(v ?? '') === String(prev ?? '')) return;
        paint(el, v);
        check();
        this._pushUndo(() => { paint(el, prev); check(); });
      };
      setHighlight(el);
      openLetterPad(el, {
        value: curText,
        minSize: 22,
        pinTop: true,
        onCommit: apply,
        onNext: () => { const nx = findNext(el); if (nx) openCell(nx); },
        onPrev: () => { const pr = findPrev(el); if (pr) openCell(pr); },
        onClose: () => setHighlight(null),
      });
    };

    cells.forEach((c) => {
      c.style.cursor = 'text';
      c.addEventListener('click', () => openCell(c));
    });

    this._resetters.push(() => { setHighlight(null); check(); });
    this._regStatus(task, () => {
      const done = cells.every((c) => Boolean(valEl(c.dataset.kpCell)?.textContent));
      const ok = done && cells.every((c) => valEl(c.dataset.kpCell)?.textContent.toUpperCase() === c.dataset.v);
      return { done, ok };
    });

    this._reg(
      task,
      () => {
        const obj = {};
        for (const c of cells) {
          const t = valEl(c.dataset.kpCell)?.textContent;
          if (t) obj[c.dataset.kpCell] = t;
        }
        return Object.keys(obj).length ? obj : null;
      },
      (obj) => {
        if (!obj || typeof obj !== 'object') return;
        for (const c of cells) paint(c, obj[c.dataset.kpCell] || null);
        check();
      }
    );
  }

  /* ── mutatórajzolós analóg óra: kattintással / húzással / billentyűzettel beállítható mutatók ── */
  _ora(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';
    const drawGroups = [...task.querySelectorAll('[data-clock-draw]')];
    if (!drawGroups.length) return;

    const items = drawGroups.map((g) => ({
      g,
      idx: g.dataset.clockDraw,
      cx: Number(g.dataset.cx),
      cy: Number(g.dataset.cy),
      R: Number(g.dataset.r),
      wantH: Number(g.dataset.h),
      wantM: Number(g.dataset.m),
      level: Number(g.dataset.level) || 2,
      dial: g.querySelector('[data-clock-dial]'),
      hBtn: g.querySelector('[data-clock-hand="h"]'),
      mBtn: g.querySelector('[data-clock-hand="m"]'),
      h: null,
      m: null,
      hand: 'h',
      manual: false,
    }));

    const stepOf = (lvl) => (lvl === 1 ? 30 : lvl === 2 ? 5 : 1);

    const blanksDoneAndOk = () => {
      const blanks = [...task.querySelectorAll('[data-blank]')];
      const done = blanks.every((b) => Boolean(svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`)?.textContent));
      const ok = done && blanks.every((b) => Number(svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`)?.textContent) === Number(b.dataset.v));
      return { done, ok };
    };

    const drawHands = (it, allDone) => {
      it.g.querySelectorAll('[data-clock-user]').forEach((el) => el.remove());
      const complete = allDone;
      const ok = it.h === it.wantH && it.m === it.wantM;

      for (const [key, btn] of [['h', it.hBtn], ['m', it.mBtn]]) {
        if (!btn) continue;
        const active = it.hand === key;
        const hasVal = key === 'h' ? it.h != null : it.m != null;
        btn.setAttribute('fill', active ? '#eef3ff' : hasVal ? '#f5f8f4' : '#ffffff');
        btn.setAttribute('stroke', active ? INK : '#b9c0b7');
        btn.setAttribute('stroke-width', active ? '2' : '1.4');
      }

      if (it.h == null && it.m == null) return;
      const layer = document.createElementNS(NS, 'g');
      layer.setAttribute('data-clock-user', it.idx);
      layer.setAttribute('pointer-events', 'none');

      if (it.m != null) {
        const minAng = ((it.m * 6 - 90) * Math.PI) / 180;
        const mx = it.cx + Math.cos(minAng) * (it.R * 0.8);
        const my = it.cy + Math.sin(minAng) * (it.R * 0.8);
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', String(it.cx));
        line.setAttribute('y1', String(it.cy));
        line.setAttribute('x2', mx.toFixed(1));
        line.setAttribute('y2', my.toFixed(1));
        line.setAttribute('stroke', complete ? (ok ? OK : BAD) : INK);
        line.setAttribute('stroke-width', '3.2');
        line.setAttribute('stroke-linecap', 'round');
        layer.appendChild(line);
      }
      if (it.h != null) {
        const hrAng = ((((it.h % 12) + (it.m ?? 0) / 60) * 30 - 90) * Math.PI) / 180;
        const hx = it.cx + Math.cos(hrAng) * (it.R * 0.48);
        const hy = it.cy + Math.sin(hrAng) * (it.R * 0.48);
        const line = document.createElementNS(NS, 'line');
        line.setAttribute('x1', String(it.cx));
        line.setAttribute('y1', String(it.cy));
        line.setAttribute('x2', hx.toFixed(1));
        line.setAttribute('y2', hy.toFixed(1));
        line.setAttribute('stroke', complete ? (ok ? OK : BAD) : '#14181a');
        line.setAttribute('stroke-width', '5.2');
        line.setAttribute('stroke-linecap', 'round');
        layer.appendChild(line);
      }
      const cap = document.createElementNS(NS, 'circle');
      cap.setAttribute('cx', String(it.cx));
      cap.setAttribute('cy', String(it.cy));
      cap.setAttribute('r', '5.2');
      cap.setAttribute('fill', complete ? (ok ? OK : BAD) : '#14181a');
      layer.appendChild(cap);
      it.g.appendChild(layer);
    };

    const refreshAll = () => {
      const bSt = blanksDoneAndOk();
      const allDone = bSt.done && items.every((d) => d.h != null && d.m != null);
      for (const it of items) drawHands(it, allDone);
    };

    const snapshot = () => items.map((d) => ({ h: d.h, m: d.m, hand: d.hand }));
    const applySnap = (snap) => {
      if (!Array.isArray(snap)) return;
      items.forEach((d, i) => {
        const s = snap[i];
        if (!s || typeof s !== 'object') {
          d.h = null; d.m = null; d.hand = 'h'; d.manual = false;
        } else {
          d.h = s.h == null ? null : Math.max(1, Math.min(12, Number(s.h) || 12));
          d.m = s.m == null ? null : Math.max(0, Math.min(59, Number(s.m) || 0));
          d.hand = s.hand === 'm' ? 'm' : 'h';
          d.manual = false;
        }
      });
      refreshAll();
    };

    const toSvg = (e) => {
      const p = svg.createSVGPoint();
      p.x = e.clientX;
      p.y = e.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    };

    const applyPointer = (it, p, hand) => {
      let deg = (Math.atan2(p.x - it.cx, it.cy - p.y) * 180) / Math.PI;
      if (deg < 0) deg += 360;
      if (hand === 'h') {
        let h = Math.round(deg / 30) % 12;
        if (h === 0) h = 12;
        it.h = h;
      } else {
        const step = stepOf(it.level);
        it.m = (Math.round(deg / (step * 6)) * step) % 60;
      }
      refreshAll();
    };

    for (const it of items) {
      it.g.setAttribute('tabindex', '0');
      it.g.setAttribute('role', 'group');
      it.g.setAttribute('aria-label', `Óra beállítása: ${it.wantH}:${it.wantM < 10 ? '0' : ''}${it.wantM}`);

      [it.hBtn, it.mBtn].forEach((btn, bi) => {
        if (!btn) return;
        btn.addEventListener('click', (e) => {
          if (!this.active) return;
          e.stopPropagation();
          it.hand = bi === 0 ? 'h' : 'm';
          it.manual = true;
          refreshAll();
        });
      });

      if (it.dial) {
        let dragging = null;
        it.dial.addEventListener('pointerdown', (e) => {
          if (!this.active) return;
          e.preventDefault();
          it.g.focus({ preventScroll: true });
          try { it.dial.setPointerCapture?.(e.pointerId); } catch { /* szintetikus */ }
          const p = toSvg(e);
          const dist = Math.hypot(p.x - it.cx, p.y - it.cy);
          let hand = it.hand;
          if (!it.manual && it.h != null && it.m != null) {
            hand = dist <= it.R * 0.54 ? 'h' : 'm';
          }
          it.hand = hand;
          dragging = { hand, prev: snapshot(), wasEmptyM: it.m == null };
          applyPointer(it, p, hand);
        });
        it.dial.addEventListener('pointermove', (e) => {
          if (!this.active || !dragging) return;
          applyPointer(it, toSvg(e), dragging.hand);
        });
        const endDrag = () => {
          if (!dragging) return;
          const { hand, prev, wasEmptyM } = dragging;
          dragging = null;
          if (!it.manual && hand === 'h' && wasEmptyM) it.hand = 'm';
          it.manual = false;
          refreshAll();
          this._pushUndo(() => applySnap(prev));
        };
        it.dial.addEventListener('pointerup', endDrag);
        it.dial.addEventListener('pointercancel', endDrag);
      }

      it.g.addEventListener('keydown', (e) => {
        if (!this.active) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          it.hand = it.hand === 'h' ? 'm' : 'h';
          it.manual = true;
          refreshAll();
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          if (it.h == null && it.m == null) return;
          e.preventDefault();
          const prev = snapshot();
          it.h = null; it.m = null; it.hand = 'h'; it.manual = false;
          refreshAll();
          this._pushUndo(() => applySnap(prev));
          return;
        }
        const delta = (e.key === 'ArrowRight' || e.key === 'ArrowUp') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowDown') ? -1 : 0;
        if (!delta) return;
        e.preventDefault();
        const prev = snapshot();
        if (it.hand === 'h') {
          const cur = it.h ?? 12;
          it.h = ((cur - 1 + delta + 12) % 12) + 1;
        } else {
          const step = stepOf(it.level);
          const cur = it.m ?? 0;
          it.m = (cur + delta * step + 60) % 60;
        }
        refreshAll();
        this._pushUndo(() => applySnap(prev));
      });
    }

    task.addEventListener('blank-change', refreshAll);
    this._resetters.push(() => {
      for (const d of items) { d.h = null; d.m = null; d.hand = 'h'; d.manual = false; }
      refreshAll();
    });
    refreshAll();

    this._regStatus(task, () => {
      const bSt = blanksDoneAndOk();
      const drawsDone = items.every((d) => d.h != null && d.m != null);
      const drawsOk = drawsDone && items.every((d) => d.h === d.wantH && d.m === d.wantM);
      return { done: bSt.done && drawsDone, ok: bSt.ok && drawsOk };
    });

    this._reg(
      task,
      () => (items.some((d) => d.h != null || d.m != null) ? snapshot() : null),
      (snap) => applySnap(snap),
      '_clocks'
    );
  }

  /* ── országos vaktérkép: 3 interaktív mód (választós, hol van? ≤ 20 km, hiányzó) ── */
  _vakterkep(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const NS = 'http://www.w3.org/2000/svg';

    // 1) Település választós mód (3 kérdés × 4 gomb)
    const choiceEls = [...svg.querySelectorAll('[data-vk-choice]')];
    if (choiceEls.length) {
      const qCount = new Set(choiceEls.map((e) => e.dataset.vkChoice)).size;
      const picked = new Map();

      const refresh = () => {
        const complete = picked.size === qCount;
        for (const el of choiceEls) {
          const qi = el.dataset.vkChoice;
          const ci = el.dataset.ci;
          const isPicked = picked.get(qi) === ci;
          const ok = el.dataset.ans === '1';
          const lbl = svg.querySelector(`[data-vk-label="${qi},${ci}"]`);
          if (!isPicked) {
            el.setAttribute('fill', '#ffffff');
            el.setAttribute('stroke', '#cfd5cd');
            el.setAttribute('stroke-width', '1.2');
            lbl?.setAttribute('style', 'fill:#14181a');
          } else if (!complete) {
            el.setAttribute('fill', '#eef3ff');
            el.setAttribute('stroke', INK);
            el.setAttribute('stroke-width', '2.2');
            lbl?.setAttribute('style', `fill:${INK}`);
          } else {
            const col = ok ? OK : BAD;
            el.setAttribute('fill', ok ? '#e7f5eb' : '#fdecea');
            el.setAttribute('stroke', col);
            el.setAttribute('stroke-width', '2.2');
            lbl?.setAttribute('style', `fill:${col}`);
          }
        }
      };

      const setPick = (qi, ci) => {
        if (ci == null) picked.delete(qi);
        else picked.set(qi, ci);
        refresh();
      };

      this._resetters.push(() => { picked.clear(); refresh(); });
      refresh();

      choiceEls.forEach((el) => {
        el.addEventListener('click', () => {
          if (!this.active) return;
          const qi = el.dataset.vkChoice;
          const ci = el.dataset.ci;
          const prev = picked.get(qi) ?? null;
          const next = prev === ci ? null : ci;
          setPick(qi, next);
          this._pushUndo(() => setPick(qi, prev));
        });
      });

      this._regStatus(task, () => {
        const done = picked.size === qCount;
        const ok = done && [...picked.entries()].every(([qi, ci]) => {
          const hit = choiceEls.find((e) => e.dataset.vkChoice === qi && e.dataset.ci === ci);
          return hit?.dataset.ans === '1';
        });
        return { done, ok };
      });
      this._reg(
        task,
        () => (picked.size ? Object.fromEntries(picked) : null),
        (obj) => {
          if (!obj || typeof obj !== 'object') return;
          picked.clear();
          for (const [k, v] of Object.entries(obj)) picked.set(String(k), String(v));
          refresh();
        }
      );
      return;
    }

    // 2) Hiányzó település mód (4 választógomb)
    const missEls = [...svg.querySelectorAll('[data-vk-miss]')];
    if (missEls.length) {
      let chosen = null;

      const refresh = () => {
        for (const el of missEls) {
          const ci = el.dataset.vkMiss;
          const isPicked = chosen === ci;
          const ok = el.dataset.ans === '1';
          const lbl = svg.querySelector(`[data-vk-miss-label="${ci}"]`);
          if (!isPicked) {
            el.setAttribute('fill', '#ffffff');
            el.setAttribute('stroke', '#cfd5cd');
            el.setAttribute('stroke-width', '1.3');
            lbl?.setAttribute('style', 'fill:#14181a');
          } else {
            const col = ok ? OK : BAD;
            el.setAttribute('fill', ok ? '#e7f5eb' : '#fdecea');
            el.setAttribute('stroke', col);
            el.setAttribute('stroke-width', '2.4');
            lbl?.setAttribute('style', `fill:${col}`);
          }
        }
      };

      const setChosen = (ci) => { chosen = ci; refresh(); };
      this._resetters.push(() => { chosen = null; refresh(); });
      refresh();

      missEls.forEach((el) => {
        el.addEventListener('click', () => {
          if (!this.active) return;
          const prev = chosen;
          const next = prev === el.dataset.vkMiss ? null : el.dataset.vkMiss;
          setChosen(next);
          this._pushUndo(() => setChosen(prev));
        });
      });

      this._regStatus(task, () => {
        const done = chosen != null;
        const ok = done && missEls.find((e) => e.dataset.vkMiss === chosen)?.dataset.ans === '1';
        return { done, ok };
      });
      this._reg(
        task,
        () => (chosen != null ? chosen : null),
        (v) => { chosen = v == null ? null : String(v); refresh(); }
      );
      return;
    }

    // 3) Hol van? mód (térképre bökés, ≤ 20 km pontosan mérve)
    const mapHit = svg.querySelector('[data-vk-map]');
    const targets = [...svg.querySelectorAll('[data-vk-target]')];
    if (!mapHit || !targets.length) return;

    const pixelMode = mapHit.dataset.vkPixel === '1';
    const tx = Number(mapHit.dataset.tx), ty = Number(mapHit.dataset.ty), scale = Number(mapHit.dataset.scale);
    const r20 = Number(mapHit.dataset.r20) || 20;
    const maxTol = pixelMode ? r20 : 20;
    const minLon = Number(mapHit.dataset.minlon), maxLon = Number(mapHit.dataset.maxlon);
    const minLat = Number(mapHit.dataset.minlat), maxLat = Number(mapHit.dataset.maxlat);
    const boxW = Number(mapHit.dataset.boxw), boxH = Number(mapHit.dataset.boxh);

    let activeIdx = 0;
    const pins = new Map(); // idx -> { x, y, km }

    const toLatLon = (sx, sy) => {
      const rx = (sx - tx) / scale;
      const ry = (sy - ty) / scale;
      const lon = minLon + (rx / boxW) * (maxLon - minLon);
      const lat = maxLat - (ry / boxH) * (maxLat - minLat);
      return { lat, lon };
    };

    const drawPin = (x, y, col, label, r = 10) => {
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('data-vk-pin', '1');
      g.setAttribute('pointer-events', 'none');
      const c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', x.toFixed(1));
      c.setAttribute('cy', y.toFixed(1));
      c.setAttribute('r', String(r));
      c.setAttribute('fill', col);
      c.setAttribute('stroke', '#ffffff');
      c.setAttribute('stroke-width', '2.2');
      const t = document.createElementNS(NS, 'text');
      t.setAttribute('x', x.toFixed(1));
      t.setAttribute('y', (y + 0.5).toFixed(1));
      t.setAttribute('text-anchor', 'middle');
      t.setAttribute('dominant-baseline', 'central');
      t.setAttribute('font-size', '12');
      t.setAttribute('font-weight', '700');
      t.setAttribute('style', 'fill:#ffffff');
      t.textContent = label;
      g.append(c, t);
      return g;
    };

    const refresh = () => {
      svg.querySelectorAll('[data-vk-pin]').forEach((el) => el.remove());
      const complete = pins.size === targets.length;

      targets.forEach((card, i) => {
        const pin = pins.get(i);
        const stEl = svg.querySelector(`[data-vk-status="${i}"]`);
        const isAct = i === activeIdx;
        const tol = Number(card.dataset.vkTol) || maxTol;
        const ok = pin && pin.km <= tol;

        if (complete) {
          const col = ok ? OK : BAD;
          card.setAttribute('fill', ok ? '#e7f5eb' : '#fdecea');
          card.setAttribute('stroke', col);
          card.setAttribute('stroke-width', '2.2');
          if (stEl) {
            stEl.textContent = pixelMode
              ? (ok ? '✓ Találat' : '✗ Eltért')
              : `${ok ? '✓' : '✗'} ${Math.round(pin.km)} km eltérés`;
            stEl.setAttribute('style', `fill:${col}`);
          }
          // Valódi hely + tűréshatár megjelenítése kiértékeléskor
          const wx = Number(card.dataset.x), wy = Number(card.dataset.y);
          const ring = document.createElementNS(NS, 'circle');
          ring.setAttribute('cx', String(wx));
          ring.setAttribute('cy', String(wy));
          ring.setAttribute('r', tol.toFixed(1));
          ring.setAttribute('fill', OK);
          ring.setAttribute('fill-opacity', '0.12');
          ring.setAttribute('stroke', OK);
          ring.setAttribute('stroke-width', '1.5');
          ring.setAttribute('stroke-dasharray', '4 3');
          ring.setAttribute('pointer-events', 'none');
          ring.setAttribute('data-vk-pin', '1');
          svg.appendChild(ring);
          if (!ok) {
            const line = document.createElementNS(NS, 'line');
            line.setAttribute('x1', pin.x.toFixed(1)); line.setAttribute('y1', pin.y.toFixed(1));
            line.setAttribute('x2', String(wx)); line.setAttribute('y2', String(wy));
            line.setAttribute('stroke', BAD); line.setAttribute('stroke-width', '1.6');
            line.setAttribute('stroke-dasharray', '3 3'); line.setAttribute('pointer-events', 'none');
            line.setAttribute('data-vk-pin', '1');
            svg.appendChild(line);
            svg.appendChild(drawPin(wx, wy, OK, '✓', 8));
          }
          svg.appendChild(drawPin(pin.x, pin.y, col, String(i + 1)));
        } else {
          card.setAttribute('fill', isAct ? '#eef3ff' : '#fbfbf7');
          card.setAttribute('stroke', isAct ? INK : '#cfd5cd');
          card.setAttribute('stroke-width', isAct ? '2.2' : '1.5');
          if (stEl) {
            stEl.textContent = pin ? 'Bejelölve (módosítható)' : isAct ? (pixelMode ? 'Kattints az ábrára!' : 'Kattints a térképre!') : 'Várakozik';
            stEl.setAttribute('style', `fill:${isAct ? INK : '#68716d'}`);
          }
          if (pin) svg.appendChild(drawPin(pin.x, pin.y, INK, String(i + 1)));
        }
      });
    };

    const snapshot = () => ({ activeIdx, pins: Object.fromEntries(pins) });
    const applySnap = (snap) => {
      pins.clear();
      if (snap?.pins) {
        for (const [k, v] of Object.entries(snap.pins)) {
          if (v && Number.isFinite(v.x) && Number.isFinite(v.y)) pins.set(Number(k), v);
        }
      }
      activeIdx = Number.isFinite(snap?.activeIdx) ? snap.activeIdx : 0;
      refresh();
    };

    this._resetters.push(() => { activeIdx = 0; pins.clear(); refresh(); });
    refresh();

    targets.forEach((card, i) => {
      card.addEventListener('click', () => {
        if (!this.active) return;
        activeIdx = i;
        refresh();
      });
    });

    mapHit.addEventListener('click', (e) => {
      if (!this.active) return;
      const p = svg.createSVGPoint();
      p.x = e.clientX; p.y = e.clientY;
      const sp = p.matrixTransform(svg.getScreenCTM().inverse());
      const card = targets[activeIdx];
      if (!card) return;
      const prev = snapshot();
      const zone = card.dataset.vkZone;
      const zoneHit = Boolean(
        zone && document.elementsFromPoint(e.clientX, e.clientY).some((el) => el.dataset?.vkZone === zone)
      );
      const km = zoneHit
        ? 0
        : pixelMode
          ? Math.hypot(sp.x - Number(card.dataset.x), sp.y - Number(card.dataset.y))
          : (() => {
              const { lat, lon } = toLatLon(sp.x, sp.y);
              return haversineKm(lat, lon, Number(card.dataset.lat), Number(card.dataset.lon));
            })();
      pins.set(activeIdx, { x: sp.x, y: sp.y, km });
      const nextFree = targets.findIndex((_, i) => !pins.has(i));
      if (nextFree >= 0) activeIdx = nextFree;
      refresh();
      this._pushUndo(() => applySnap(prev));
    });

    this._regStatus(task, () => {
      const done = pins.size === targets.length;
      const ok = done && targets.every((card, i) => (pins.get(i)?.km ?? 999) <= (Number(card.dataset.vkTol) || maxTol));
      return { done, ok };
    });
    this._reg(
      task,
      () => (pins.size ? snapshot() : null),
      (snap) => applySnap(snap)
    );
  }

  /* ── billentyűzetes fókusz, 2D rácsnavigáció és Enter/Space aktiválás ── */
  _bindA11y(task) {
    const NAV_SEL = 'rect[data-cell]:not([data-given="1"]), [data-map-cell], [data-pz-cell], [data-diff-cell], [data-kp-cell], [data-blank]';
    const targets = task.querySelectorAll(
      'rect[data-cell]:not([data-given="1"]), [data-blank], [data-jblank], [data-hole], [data-fg-check], [data-kakukk-row], [data-diff-cell], [data-pz-cell], [data-map-cell], [data-map-check], [data-sm-vertex], [data-sm-card], [data-sk-left], [data-sk-right], [data-kocka-row], [data-kp-cell], [data-vk-choice], [data-vk-miss], [data-vk-target], .seq__blank'
    );
    const navEls = [...task.querySelectorAll(NAV_SEL)];
    const centerOf = (el) => {
      if (el.dataset.cx != null && el.dataset.cy != null) return [Number(el.dataset.cx), Number(el.dataset.cy)];
      if (el.hasAttribute('x') && el.hasAttribute('width')) {
        return [
          Number(el.getAttribute('x')) + Number(el.getAttribute('width')) / 2,
          Number(el.getAttribute('y')) + Number(el.getAttribute('height')) / 2,
        ];
      }
      const b = el.getBoundingClientRect();
      return [b.left + b.width / 2, b.top + b.height / 2];
    };
    const moveArrow = (from, key) => {
      if (navEls.length <= 1) return false;
      const [fx, fy] = centerOf(from);
      let best = null;
      let bestScore = Infinity;
      for (const cand of navEls) {
        if (cand === from) continue;
        const [cx, cy] = centerOf(cand);
        const dx = cx - fx;
        const dy = cy - fy;
        let primary = 0, cross = 0;
        if (key === 'ArrowRight') { if (dx <= 2) continue; primary = dx; cross = Math.abs(dy); }
        else if (key === 'ArrowLeft') { if (dx >= -2) continue; primary = -dx; cross = Math.abs(dy); }
        else if (key === 'ArrowDown') { if (dy <= 2) continue; primary = dy; cross = Math.abs(dx); }
        else if (key === 'ArrowUp') { if (dy >= -2) continue; primary = -dy; cross = Math.abs(dx); }
        else return false;
        const score = primary + cross * 2.8;
        if (score < bestScore) { bestScore = score; best = cand; }
      }
      if (!best) return false;
      best.focus({ preventScroll: true });
      return true;
    };

    for (const el of targets) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (!el.hasAttribute('role')) el.setAttribute('role', 'button');
      if (el instanceof SVGElement) {
        el.addEventListener('mousedown', (e) => {
          if (!this.active) return;
          e.preventDefault();
          el.focus({ preventScroll: true });
        });
      }
      if (el.matches(NAV_SEL)) {
        el.addEventListener('keydown', (e) => {
          if (!this.active) return;
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown' || e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            if (moveArrow(el, e.key)) e.preventDefault();
          }
        });
      }
      if (el.matches('rect[data-cell]') && (task.dataset.kind === 'nonogram' || task.dataset.kind === 'shikaku')) continue;
      el.addEventListener('keydown', (e) => {
        if (!this.active || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        el.click();
      });
    }
  }

  /* ── szám- és betűbeírós mezők: számlálás, mérleg, számkereszt, útvonal, kódolt, árnyék ── */
  _blanks(task) {
    const svg = task.querySelector('svg');
    if (!svg) return;
    const blanks = [...task.querySelectorAll('[data-blank]')];
    if (!blanks.length) return;
    // minden mező kap stabil azonosítót, hogy a beírt értéket vissza tudjuk keresni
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
      const rawStr = String(v);
      node.textContent = el.dataset.pad === '2' && /^\d$/.test(rawStr) ? `0${rawStr}` : rawStr;
      if (!t) svg.appendChild(node);
    };

    const same = (el, t) => (el.dataset.mode === 'letter'
      ? t.textContent.toUpperCase() === String(el.dataset.v).toUpperCase()
      : Number(t.textContent) === Number(el.dataset.v));

    const check = () => {
      const all = blanks.every((b) => (svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`) || {}).textContent);
      for (const b of blanks) {
        const t = svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`);
        if (!t) continue;
        if (all) t.setAttribute('style', `fill:${same(b, t) ? OK : BAD}`);
        else t.removeAttribute('style');
      }
      task.dispatchEvent(new CustomEvent('blank-change'));
    };

    const letterBlanks = blanks.filter((b) => b.dataset.mode === 'letter');
    const isFilled = (b) => Boolean(svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`)?.textContent);
    const findNextEmpty = (fromEl) => {
      const idx = letterBlanks.indexOf(fromEl);
      if (idx < 0 || letterBlanks.length <= 1) return null;
      for (let k = 1; k < letterBlanks.length; k++) {
        const cand = letterBlanks[(idx + k) % letterBlanks.length];
        if (!isFilled(cand)) return cand;
      }
      return null;
    };
    const findPrev = (fromEl) => {
      const idx = letterBlanks.indexOf(fromEl);
      return idx > 0 ? letterBlanks[idx - 1] : null;
    };
    const setPeers = (code, activeEl) => {
      for (const b of blanks) {
        b.classList.toggle('is-active-blank', b === activeEl);
        b.classList.toggle('is-peer', Boolean(code) && b !== activeEl && b.dataset.code === code);
      }
    };

    const openBlank = (el) => {
      if (!this.active) return;
      const t = svg.querySelector(`text[data-blank-for="${el.dataset.blankId}"]`);
      const apply = (v) => {
        const curText = svg.querySelector(`text[data-blank-for="${el.dataset.blankId}"]`);
        const prev = curText ? curText.textContent : null;
        if (String(v ?? '') === String(prev ?? '')) return;
        paint(el, v);
        check();
        this._pushUndo(() => { paint(el, prev); check(); });
      };
      // betűs mező: gyors továbblépéssel a következő üres négyzetre és azonos kódszám-kiemeléssel
      if (el.dataset.mode === 'letter') {
        setPeers(el.dataset.code || '', el);
        openLetterPad(el, {
          value: t ? t.textContent : '',
          onCommit: apply,
          onNext: () => {
            const next = findNextEmpty(el);
            if (next) openBlank(next);
          },
          onPrev: () => {
            const prevEl = findPrev(el);
            if (prevEl) openBlank(prevEl);
          },
          onClose: () => setPeers('', null),
        });
        return;
      }
      const min = el.dataset.min != null ? Number(el.dataset.min) : 0;
      const max = el.dataset.max != null ? Number(el.dataset.max) : 99;
      openNumberPad(el, {
        min,
        max,
        value: t ? Number(t.textContent) : min,
        title: el.dataset.title || 'Válasz',
        onCommit: apply,
      });
    };

    for (const el of blanks) {
      el.style.cursor = 'pointer';
      el.addEventListener('click', () => openBlank(el));
      el.addEventListener('keydown', (e) => {
        if (!this.active || (e.key !== 'Backspace' && e.key !== 'Delete')) return;
        const cur = svg.querySelector(`text[data-blank-for="${el.dataset.blankId}"]`)?.textContent;
        if (!cur) return;
        e.preventDefault();
        paint(el, null);
        check();
        this._pushUndo(() => { paint(el, cur); check(); });
      });
    }

    if (task.dataset.kind !== 'ora' || !task.querySelector('[data-clock-draw]')) {
      this._regStatus(task, () => {
        const done = blanks.every((b) => Boolean(svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`)?.textContent));
        const ok = done && blanks.every((b) => {
          const t = svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`);
          return t && same(b, t);
        });
        return { done, ok };
      });
    }

    this._reg(
      task,
      () => {
        const vals = blanks.map((b) => svg.querySelector(`text[data-blank-for="${b.dataset.blankId}"]`)?.textContent || '');
        return vals.some(Boolean) ? vals : null;
      },
      (vals) => {
        if (!Array.isArray(vals)) return;
        blanks.forEach((b, i) => paint(b, vals[i] || null));
        check();
      }
    );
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
    let lastRawPt = null;

    const makeTrace = (points, isBad = false) => {
      svg.querySelectorAll('[data-trace]').forEach((el) => el.remove());
      const el = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
      el.setAttribute('fill', 'none');
      el.setAttribute('stroke', isBad ? BAD : INK);
      el.setAttribute('stroke-width', String(Math.max(2, cs * 0.2)));
      el.setAttribute('stroke-linecap', 'round');
      el.setAttribute('stroke-linejoin', 'round');
      el.setAttribute('opacity', '0.9');
      el.setAttribute('data-trace', '1');
      el.setAttribute('points', points.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' '));
      svg.appendChild(el);
      return el;
    };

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
      pts = [[p.x, p.y]];
      lastCell = cell;
      lastRawPt = null;
      poly = makeTrace(pts, false);
      const cur = poly; // a konkrét elemre hivatkozunk, nem a tömb végére
      this._pushUndo(() => cur.remove());
    };

    const move = (e) => {
      if (!this.active || !poly) return;
      const p = toSvg(e);
      const cell = cellAt(p);
      if (!cell) return;
      const [lr, lc] = lastCell;
      let cellChanged = false;
      if (cell[0] !== lr || cell[1] !== lc) {
        if (blocked(lr, lc, cell[0], cell[1])) {
          pts.push([p.x, p.y]);
          poly.setAttribute('points', pts.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' '));
          poly.setAttribute('stroke', BAD);
          poly = null; // falnak ütközött: itt megáll a vonal
          lastRawPt = null;
          return;
        }
        lastCell = cell;
        cellChanged = true;
      }
      const last = pts[pts.length - 1];
      if (!cellChanged && Math.hypot(p.x - last[0], p.y - last[1]) < cs * 0.16) {
        lastRawPt = [p.x, p.y];
        return;
      }
      pts.push([p.x, p.y]);
      lastRawPt = null;
      poly.setAttribute('points', pts.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' '));
    };

    const end = () => {
      if (poly && lastRawPt) {
        pts.push(lastRawPt);
        poly.setAttribute('points', pts.map((q) => `${Math.round(q[0])},${Math.round(q[1])}`).join(' '));
      }
      poly = null;
      lastRawPt = null;
    };

    svg.addEventListener('pointerdown', start);
    svg.addEventListener('pointermove', move);
    svg.addEventListener('pointerup', end);
    svg.addEventListener('pointercancel', end);

    const readTrace = () => {
      const cur = svg.querySelector('polyline[data-trace="1"]');
      if (!cur) return null;
      const raw = (cur.getAttribute('points') || '').trim();
      if (!raw) return null;
      const parsed = raw.split(/\s+/).map((s) => s.split(',').map((n) => Math.round(Number(n)))).filter((q) => q.length === 2 && Number.isFinite(q[0]) && Number.isFinite(q[1]));
      if (!parsed.length) return null;
      return { p: parsed, b: cur.getAttribute('stroke') === BAD ? 1 : 0 };
    };

    this._regStatus(task, () => {
      const tr = readTrace();
      if (!tr || !tr.p.length) return { done: false, ok: false };
      if (tr.b) return { done: true, ok: false };
      const firstCell = cellAt({ x: tr.p[0][0], y: tr.p[0][1] });
      const last = tr.p[tr.p.length - 1];
      const endCell = cellAt({ x: last[0], y: last[1] });
      const reachedEnd = Boolean(endCell && endCell[0] === rows - 1 && endCell[1] === cols - 1);
      const fromStart = Boolean(firstCell && firstCell[0] === 0 && firstCell[1] === 0);
      const done = reachedEnd || (firstCell && firstCell[0] === rows - 1 && firstCell[1] === cols - 1 && endCell && endCell[0] === 0 && endCell[1] === 0);
      return { done, ok: done && (fromStart ? reachedEnd : true) };
    });

    this._reg(
      task,
      readTrace,
      (val) => {
        svg.querySelectorAll('[data-trace]').forEach((el) => el.remove());
        if (val && Array.isArray(val.p) && val.p.length) makeTrace(val.p, Boolean(val.b));
      }
    );
  }
}
