/* Egybetűs bevitel a laphoz: a mezőre koppintva valódi <input> nyílik, így
   a fizikai billentyűzet és a telefon beépített virtuális billentyűzete is
   működik. Külön betűválasztó felület nincs. */

let current = null;

export function closeLetterPad() {
  if (!current) return;
  const { input, cleanup } = current;
  current = null;
  cleanup();
  input.remove();
}

export function openLetterPad(anchor, opts = {}) {
  closeLetterPad();

  const {
    value = '', allowed = null, onCommit = null,
    onNext = null, onPrev = null, onClose = null,
  } = opts;
  const rect = anchor.getBoundingClientRect();

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'letterfield';
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('autocorrect', 'off');
  input.setAttribute('autocapitalize', 'characters');
  input.setAttribute('spellcheck', 'false');
  input.setAttribute('aria-label', 'Betű');
  input.setAttribute('enterkeyhint', onNext ? 'next' : 'done');
  input.value = String(value || '');

  // a mező a lap adott négyzetére ül; pinTop esetén a felső él a célponthoz igazodik,
  // így nem takarja el a fölötte álló jelképet (pl. jelkódnál)
  const pad = opts.minSize ? 4 : 10;
  const size = Math.max(opts.minSize || 30, Math.min(56, rect.height + pad));
  const w = Math.max(size, Math.min(rect.width + pad, 76));
  input.style.width = `${Math.round(w)}px`;
  input.style.height = `${Math.round(size)}px`;
  input.style.fontSize = `${Math.round(size * 0.62)}px`;
  const left = Math.max(8, Math.min(rect.left + rect.width / 2 - w / 2, window.innerWidth - w - 8));
  const rawTop = opts.pinTop ? rect.top - 1 : rect.top + rect.height / 2 - size / 2;
  const top = Math.max(8, Math.min(rawTop, window.innerHeight - size - 8));
  input.style.left = `${Math.round(left)}px`;
  input.style.top = `${Math.round(top)}px`;

  document.body.appendChild(input);

  const isLetter = (ch) => /^\p{L}$/u.test(ch);
  const normalize = (raw) => {
    const chars = [...String(raw || '')];
    for (let i = chars.length - 1; i >= 0; i--) {
      const ch = chars[i].toLocaleUpperCase('hu-HU');
      if (!isLetter(ch)) continue;
      if (allowed && !allowed.has(ch)) continue;
      return ch;
    }
    return '';
  };

  let composing = false;
  const commit = (moveDir = 0) => {
    const v = normalize(input.value);
    closeLetterPad();
    if (onCommit) onCommit(v || null);
    if (onClose) onClose();
    if (moveDir > 0 && onNext) onNext();
    else if (moveDir < 0 && onPrev) onPrev();
  };
  const cancel = () => {
    closeLetterPad();
    if (onClose) onClose();
  };

  input.addEventListener('compositionstart', () => { composing = true; });
  input.addEventListener('compositionend', () => {
    composing = false;
    const v = normalize(input.value);
    if (input.value !== v) input.value = v;
    if (v && onNext) commit(1);
  });
  input.addEventListener('input', () => {
    if (composing) return;
    // azonnal nagybetűs, egyetlen betűre szűrve; érvényes betűnél továbblép
    const v = normalize(input.value);
    if (input.value !== v) input.value = v;
    if (v && onNext) commit(1);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); commit(e.key === 'ArrowRight' ? 1 : 0); }
    else if (e.key === 'Tab') { e.preventDefault(); commit(e.shiftKey ? -1 : 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); commit(-1); }
    else if (e.key === 'Backspace' && input.value === '' && onPrev) { e.preventDefault(); commit(-1); }
    else if (e.key === 'Escape') { e.preventDefault(); cancel(); }
  });
  const onBlur = () => commit(0);
  input.addEventListener('blur', onBlur);

  current = {
    input,
    cleanup() {
      input.removeEventListener('blur', onBlur);
    },
  };

  input.focus({ preventScroll: true });
  input.select();
  return { close: cancel, commit: () => commit(0) };
}
