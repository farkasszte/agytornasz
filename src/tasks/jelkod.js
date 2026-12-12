const SHAPES = [
  '<circle cx="12" cy="12" r="9"/>',
  '<rect x="3.4" y="3.4" width="17.2" height="17.2" rx="2"/>',
  '<path d="M12 3.2 21 20.4H3Z"/>',
  '<path d="M12 2.6 21.4 12 12 21.4 2.6 12Z"/>',
  '<path d="M12 2.4 20.3 7.2v9.6L12 21.6 3.7 16.8V7.2Z"/>',
  '<path d="M12 2.6 21.3 9.2 17.8 20.2H6.2L2.7 9.2Z"/>',
];

/* 48 variáció: 6 forma × körvonal/tömör × 4 belső jel */
function symbol(idx) {
  const shape = SHAPES[idx % 6];
  const filled = Math.floor(idx / 6) % 2 === 1;
  const mark = Math.floor(idx / 12) % 4;
  const ink = '#14181a';
  const markColor = filled ? '#ffffff' : ink;
  let inner = `<g fill="${filled ? ink : 'none'}" stroke="${filled ? 'none' : ink}" stroke-width="1.9" stroke-linejoin="round">${shape}</g>`;
  if (mark === 1) inner += `<circle cx="12" cy="12" r="3.1" fill="${markColor}"/>`;
  if (mark === 2) inner += `<rect x="10.9" y="6.4" width="2.2" height="11.2" fill="${markColor}"/>`;
  if (mark === 3) inner += `<rect x="6.4" y="10.9" width="11.2" height="2.2" fill="${markColor}"/>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;
}

const MESSAGES = [
  { t: 'ELŐBB NÉZZ, AZTÁN LÉPJ.', max: 1 },
  { t: 'A TÜRELEM TANULHATÓ.', max: 1 },
  { t: 'LASSAN JÁRJ, MESSZIRE LÁSS.', max: 1 },
  { t: 'KEVÉS PAPÍR, SOK ÖTLET.', max: 1 },
  { t: 'LASSÚ VÍZ PARTOT MOS.', max: 1 },
  { t: 'KIS KAPU, NAGY HÍR.', max: 1 },
  { t: 'EGY FAL, EGY KERT.', max: 1 },
  { t: 'REGGEL ARANY, ESTE SÁRGA.', max: 1 },
  { t: 'AKI KORÁN KEL, KÉSZÜL.', max: 1 },
  { t: 'KIS LÉPÉS IS ELŐRE VISZ.', max: 1 },
  { t: 'JÓ KEDVVEL KÖNNYEBB A MUNKA.', max: 1 },
  { t: 'NÉZZ KÖRÜL, OTT A NYOM.', max: 1 },
  { t: 'A JÓ MUNKA LASSÚ, DE BIZTOS.', max: 2 },
  { t: 'EGY KIS SZÜNET NAGYOT SEGÍT.', max: 2 },
  { t: 'A CSEND NÉHA A LEGJOBB VÁLASZ.', max: 2 },
  { t: 'MINDEN REJTÉLY MEGOLDHATÓ.', max: 2 },
  { t: 'KÉT KÉZ, TÍZ UJJ, EGY ÖTLET.', max: 2 },
  { t: 'A JÓ SZÓ MEGY, A ROSSZ MARAD.', max: 2 },
  { t: 'KÉTSZER MÉRJ, EGYSZER VÁGJ.', max: 2 },
  { t: 'NEM A SEBESSÉG, A PONTOSSÁG SZÁMÍT.', max: 2 },
  { t: 'A JÓ JÁTÉKHOZ CSAK CERUZA KELL.', max: 2 },
  { t: 'HA ELAKADSZ, NÉZD MEG MÁSHONNAN.', max: 2 },
  { t: 'MINDEN BETŰ A HELYÉRE KERÜL.', max: 2 },
  { t: 'TÜRELEMMEL KÖNNYEBB MEGTALÁLNI.', max: 2 },
  { t: 'MA NEM SIETÜNK, MA GONDOLKODUNK.', max: 3 },
  { t: 'A FIGYELEM GYAKOROLHATÓ, HA GYAKORLOD.', max: 3 },
  { t: 'NINCS BUTA KÉRDÉS, CSAK ROSSZ VÁLASZ.', max: 3 },
  { t: 'A KÍVÁNCSISÁG TÖBBET ÉR A SIETSÉGNÉL.', max: 3 },
  { t: 'EGY TISZTA LAP MINDIG ÚJ KEZDET.', max: 3 },
  { t: 'A REJTVÉNY NEM VERSENY, HANEM SZÜNET.', max: 3 },
  { t: 'NEM KELL MINDENT ELSŐRE LÁTNI.', max: 3 },
  { t: 'A JÓ KÉRDÉS FÉL MEGOLDÁS.', max: 3 },
  { t: 'CERUZÁVAL GONDOLKODNI KÖNNYEBB.', max: 3 },
  { t: 'MINDEN MINTÁBAN VAN EGY SZABÁLY.', max: 3 },
  { t: 'KÉT SZEM TÖBBET LÁT, DE EGY IS ELÉG.', max: 3 },
  { t: 'PRÓBÁLD ÚJRA, HA ELSŐRE NEM SIKERÜL.', max: 3 },
];

export default {
  id: 'jelkod',
  name: 'Jelkód',
  hint: 'titkos üzenet',
  build(rng, level, opts = {}) {
    const cleaned = String(opts.customMsg || '')
      .toLocaleUpperCase('hu-HU')
      .replace(/[^A-ZÁÉÍÓÖŐÚÜŰ ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 96);
    const customLetters = [...new Set(cleaned.replace(/ /g, '').split(''))];
    const pool = MESSAGES.filter((m) => m.max === level);
    const msg = customLetters.length >= 2
      ? cleaned
      : rng.pick(pool.length ? pool : MESSAGES).t.replace(/[,.!?;:]/g, '');
    const letters = [...new Set(msg.replace(/[^A-ZÁÉÍÓÖŐÚÜŰ]/g, '').split(''))];
    const symbols = new Map(rng.shuffle(letters).map((ch, i) => [ch, i]));

    const keyRows = [];
    for (let i = 0; i < letters.length; i += 9) keyRows.push(letters.slice(i, i + 9));

    const words = msg.split(' ');
    const lines = [];
    let cur = [];
    let curLen = 0;
    for (const w of words) {
      if (curLen && curLen + 1 + w.length > 24) { lines.push(cur); cur = []; curLen = 0; }
      if (cur.length) { cur.push(' '); curLen++; }
      cur.push(...w);
      curLen += w.length;
    }
    if (cur.length) lines.push(cur);

    const body = (answers) => {
      const key = keyRows
        .map(
          (row) =>
            `<div class="codekey__row">${row
              .map((ch) => `<div class="codekey__cell">${symbol(symbols.get(ch))}<b>${ch}</b></div>`)
              .join('')}</div>`
        )
        .join('');

      const code = lines
        .map(
          (line) =>
            `<div class="codemsg__line">${line
              .map((ch) =>
                ch === ' '
                  ? '<div class="codemsg__space"></div>'
                  : `<div class="codemsg__cell"${answers ? '' : ` data-jblank="1" data-sym="${symbols.get(ch)}" data-v="${ch}"`}>${symbol(symbols.get(ch))}<i>${answers ? ch : ''}</i></div>`
              )
              .join('')}</div>`
        )
        .join('');

      return `<div class="fill code-wrap"><div class="codekey">${key}</div><div class="codemsg">${code}</div></div>`;
    };

    return {
      title: 'Jelkód',
      instruction:
        'Fejtsd meg a titkos üzenetet! Minden jel egy betűt jelent — a kulcs fent van. Írd a jelek alá a betűket.',
      weight: 1,
      body,
    };
  },
};
