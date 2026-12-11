/* Kompakt számbeíró a lapokhoz. Nem billentyűzet: a számot húzással vagy
   −/+ gombokkal lehet állítani, így érintőképernyőn is elfér, és nem
   takarja el a feladatot. A sorozat és a minisudoku is ezt használja. */

let current = null;

export function closeNumberPad() {
  if (!current) return;
  const { pad, cleanup } = current;
  current = null;
  cleanup();
  pad.remove();
}

export function openNumberPad(anchor, opts = {}) {
  closeNumberPad();

  const { min = 0, max = 999, value = null, title = 'Szám', onCommit = null, onClear = null, avoid = null } = opts;
  let val = Number(value);
  if (!Number.isFinite(val)) val = min;
  val = Math.min(max, Math.max(min, val));

  const pad = document.createElement('div');
  pad.className = 'numfield';
  pad.setAttribute('role', 'dialog');
  pad.setAttribute('aria-label', title || 'Szám');
  pad.innerHTML = `
    <div class="numfield__row">
      <button type="button" class="numfield__btn" data-step="-1" aria-label="Csökkentés">−</button>
      <div class="numfield__val" tabindex="0" role="spinbutton">${val}</div>
      <button type="button" class="numfield__btn" data-step="1" aria-label="Növelés">+</button>
    </div>
    <button type="button" class="numfield__clear" data-act="clear">Törlés (üresre)</button>`;
  document.body.appendChild(pad);

  const valEl = pad.querySelector('.numfield__val');

  const show = () => {
    valEl.textContent = String(val);
    valEl.setAttribute('aria-valuenow', String(val));
    pad.querySelector('[data-step="-1"]').disabled = val <= min;
    pad.querySelector('[data-step="1"]').disabled = val >= max;
  };
  const set = (v) => { val = Math.min(max, Math.max(min, Math.round(v))); show(); };
  show();

  // elhelyezés az anchor alatt (vagy felette, ha nem fér el)
  const r = anchor.getBoundingClientRect();
  const w = pad.offsetWidth || 190;
  const h = pad.offsetHeight || 150;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const fits = (x, y) => x >= 8 && y >= 8 && x + w <= window.innerWidth - 8 && y + h <= window.innerHeight - 8;

  let left = null, top = null;
  // ha meg van adva egy kerülendő terület (pl. a sudoku blokk), előbb azon
  // kívül próbáljuk elhelyezni — jobbra, majd balra
  const avoidRect = avoid ? (avoid.getBoundingClientRect ? avoid.getBoundingClientRect() : avoid) : null;
  if (avoidRect) {
    const ty = clamp(r.top + r.height / 2 - h / 2, 8, window.innerHeight - h - 8);
    if (fits(avoidRect.right + 10, ty)) { left = avoidRect.right + 10; top = ty; }
    else if (fits(avoidRect.left - w - 10, ty)) { left = avoidRect.left - w - 10; top = ty; }
  }
  if (left === null) {
    left = clamp(r.left + r.width / 2 - w / 2, 8, window.innerWidth - w - 8);
    top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 8);
  }
  pad.style.left = `${Math.round(left)}px`;
  pad.style.top = `${Math.round(top)}px`;

  // −/+ : koppintás egyet lép, nyomva tartás ismétel
  const timers = new Map();
  const stopRepeat = (btn) => {
    const t = timers.get(btn);
    if (t) { clearInterval(t); timers.delete(btn); }
  };
  pad.querySelectorAll('[data-step]').forEach((btn) => {
    const step = Number(btn.dataset.step);
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      set(val + step);
      stopRepeat(btn);
      timers.set(btn, setInterval(() => set(val + step), 90));
    });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, () => stopRepeat(btn)));
  });

  // húzás: vízszintesen 1 / 8 px, felfelé 1 / 4 px
  let drag = null;
  valEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { valEl.setPointerCapture(e.pointerId); } catch { /* szintetikus */ }
    drag = { x: e.clientX, y: e.clientY, base: val };
  });
  valEl.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = drag.y - e.clientY;
    set(drag.base + Math.round(dx / 8) + Math.round(dy / 4));
  });
  const endDrag = () => { drag = null; };
  valEl.addEventListener('pointerup', endDrag);
  valEl.addEventListener('pointercancel', endDrag);
  valEl.addEventListener('pointerleave', endDrag);

  // billentyűzet (asztali kényelem): nyilak, számjegyek, Backspace, Enter
  let typed = '';
  const onKey = (e) => {
    if (e.key === 'ArrowUp') { e.preventDefault(); typed = ''; set(val + (e.shiftKey ? 10 : 1)); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); typed = ''; set(val - (e.shiftKey ? 10 : 1)); }
    else if (/^[0-9]$/.test(e.key)) {
      e.preventDefault();
      // az első számjegy lecseréli a meglévő értéket, a többi hozzáfűz
      const next = typed + e.key;
      if (Number(next) <= max) { typed = next; set(Number(next)); }
      else { typed = e.key; set(Number(e.key)); }
    }
    else if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault();
      // többjegyű bevitelnél az utolsó számjegyet törli, különben üresre állít
      if (!typed) typed = String(val);
      typed = typed.slice(0, -1);
      if (!typed) clearValue();
      else set(Number(typed));
    }
    else if (e.key === 'Enter') { e.preventDefault(); commit(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeNumberPad(); }
  };
  document.addEventListener('keydown', onKey);

  // koppintás máshova: lezárás (mentéssel)
  const onOutside = (e) => {
    if (!pad.contains(e.target) && e.target !== anchor && !anchor.contains?.(e.target)) commit();
  };
  document.addEventListener('pointerdown', onOutside, true);

  function commit() {
    const v = val;
    closeNumberPad();
    if (onCommit) onCommit(v);
  }

  function clearValue() {
    closeNumberPad();
    if (onClear) onClear();
    else if (onCommit) onCommit(null);
  }

  pad.querySelector('[data-act="clear"]').addEventListener('click', (e) => { e.preventDefault(); clearValue(); });

  valEl.focus({ preventScroll: true });

  current = {
    pad,
    cleanup() {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onOutside, true);
      for (const t of timers.values()) clearInterval(t);
      timers.clear();
    },
  };

  return { close: closeNumberPad, commit };
}
