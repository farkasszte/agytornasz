/* Minimális, függőségmentes QR-kód generátor (ISO/IEC 18004, Byte mód, L hibajavítás, 1–20. verzió).
   A feladatlap sarkába szánt megoldókulcs-linket vektoros SVG-ként adja vissza. */

const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) {
  EXP[i] = x;
  EXP[i + 255] = x;
  LOG[x] = i;
  x = (x << 1) ^ (x & 128 ? 0x11d : 0);
}
const gfMul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rsPoly(deg) {
  let p = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(p.length + 1).fill(0);
    for (let j = 0; j < p.length; j++) {
      next[j] ^= p[j];
      next[j + 1] ^= gfMul(p[j], EXP[i]);
    }
    p = next;
  }
  return p;
}

function rsRemainder(data, ecLen) {
  const gen = rsPoly(ecLen);
  const res = new Uint8Array(data.length + ecLen);
  res.set(data);
  for (let i = 0; i < data.length; i++) {
    const factor = res[i];
    if (!factor) continue;
    for (let j = 0; j < gen.length; j++) res[i + j] ^= gfMul(gen[j], factor);
  }
  return res.slice(data.length);
}

/* Verzió 1..20, EC L szint: [összesAdatBájt, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data] */
const SPEC_L = [
  null,
  [19, 7, 1, 19, 0, 0],
  [34, 10, 1, 34, 0, 0],
  [55, 15, 1, 55, 0, 0],
  [80, 20, 1, 80, 0, 0],
  [108, 26, 1, 108, 0, 0],
  [136, 18, 2, 68, 0, 0],
  [156, 20, 2, 78, 0, 0],
  [194, 24, 2, 97, 0, 0],
  [232, 30, 2, 116, 0, 0],
  [274, 18, 2, 68, 2, 69],
  [324, 20, 4, 81, 0, 0],
  [370, 24, 2, 92, 2, 93],
  [428, 26, 4, 107, 0, 0],
  [461, 30, 3, 115, 1, 116],
  [523, 22, 5, 87, 1, 88],
  [589, 24, 5, 98, 1, 99],
  [647, 28, 1, 107, 5, 108],
  [721, 30, 5, 120, 1, 121],
  [795, 28, 3, 113, 4, 114],
  [861, 28, 3, 107, 5, 108],
];

const ALIGN = [
  [], [],
  [6, 18], [6, 22], [6, 26], [6, 30], [6, 34],
  [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50], [6, 30, 54],
  [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70], [6, 26, 50, 74],
  [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
];

function bchFormat(ecBits, mask) {
  const data = (ecBits << 3) | mask;
  let d = data << 10;
  for (let i = 4; i >= 0; i--) if ((d >> (i + 10)) & 1) d ^= 0x537 << i;
  return ((data << 10) | d) ^ 0x5412;
}

function bchVersion(v) {
  let d = v << 12;
  for (let i = 5; i >= 0; i--) if ((d >> (i + 12)) & 1) d ^= 0x1f25 << i;
  return (v << 12) | d;
}

const MASKS = [
  (r, c) => (r + c) % 2 === 0,
  (r) => r % 2 === 0,
  (_, c) => c % 3 === 0,
  (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
  (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
  (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0,
];

function penalty(grid) {
  const n = grid.length;
  let score = 0, dark = 0;
  for (let r = 0; r < n; r++) {
    let rRun = 1, cRun = 1;
    for (let c = 0; c < n; c++) {
      if (grid[r][c]) dark++;
      if (c > 0) {
        if (grid[r][c] === grid[r][c - 1]) rRun++;
        else { if (rRun >= 5) score += 3 + (rRun - 5); rRun = 1; }
        if (grid[c][r] === grid[c - 1][r]) cRun++;
        else { if (cRun >= 5) score += 3 + (cRun - 5); cRun = 1; }
      }
      if (r < n - 1 && c < n - 1) {
        const v = grid[r][c];
        if (v === grid[r][c + 1] && v === grid[r + 1][c] && v === grid[r + 1][c + 1]) score += 3;
      }
    }
    if (rRun >= 5) score += 3 + (rRun - 5);
    if (cRun >= 5) score += 3 + (cRun - 5);
  }
  const has1011101 = (arr, i, step) => {
    const at = (k) => arr(i + k * step);
    return at(0) === 1 && at(1) === 0 && at(2) === 1 && at(3) === 1 && at(4) === 1 && at(5) === 0 && at(6) === 1;
  };
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - 11; c++) {
      const rowZero = (k, s) => (grid[r][k] === 0 && grid[r][k + s] === 0 && grid[r][k + 2 * s] === 0 && grid[r][k + 3 * s] === 0);
      if (has1011101((idx) => grid[r][idx], c, 1) && (rowZero(c + 7, 1) || (c >= 4 && rowZero(c - 4, 1)))) score += 40;
      if (has1011101((idx) => grid[r][idx], c + 4, 1) && rowZero(c, 1)) score += 40;
      const colZero = (k, s) => (grid[k][r] === 0 && grid[k + s][r] === 0 && grid[k + 2 * s][r] === 0 && grid[k + 3 * s][r] === 0);
      if (has1011101((idx) => grid[idx][r], c, 1) && (colZero(c + 7, 1) || (c >= 4 && colZero(c - 4, 1)))) score += 40;
      if (has1011101((idx) => grid[idx][r], c + 4, 1) && colZero(c, 1)) score += 40;
    }
  }
  const pct = (dark * 100) / (n * n);
  const k5 = Math.min(Math.abs(Math.floor(pct / 5) * 5 - 50), Math.abs(Math.ceil(pct / 5) * 5 - 50)) / 5;
  return score + k5 * 10;
}

export function qrMatrix(text) {
  const bytes = new TextEncoder().encode(String(text));
  let ver = 0;
  for (let v = 1; v < SPEC_L.length; v++) {
    const hdrBytes = v <= 9 ? 2 : 3;
    if (bytes.length + hdrBytes <= SPEC_L[v][0]) { ver = v; break; }
  }
  if (!ver) return null;

  const [totalData, ecLen, g1B, g1D, g2B, g2D] = SPEC_L[ver];
  const bits = [];
  const pushBits = (val, len) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, ver <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  const dataBytes = [];
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0;
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j];
    dataBytes.push(byte);
  }
  for (let pad = 0; dataBytes.length < totalData; pad++) dataBytes.push(pad % 2 === 0 ? 0xec : 0x11);

  const blocks = [], ecs = [];
  let off = 0;
  for (let i = 0; i < g1B; i++) { const sl = dataBytes.slice(off, off + g1D); blocks.push(sl); ecs.push(rsRemainder(sl, ecLen)); off += g1D; }
  for (let i = 0; i < g2B; i++) { const sl = dataBytes.slice(off, off + g2D); blocks.push(sl); ecs.push(rsRemainder(sl, ecLen)); off += g2D; }

  const stream = [];
  const maxD = Math.max(g1D, g2D);
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.length) stream.push(b[i]);
  for (let i = 0; i < ecLen; i++) for (const e of ecs) stream.push(e[i]);

  const n = ver * 4 + 17;
  const grid = Array.from({ length: n }, () => Array(n).fill(0));
  const fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const setFixed = (r, c, v) => {
    if (r >= 0 && c >= 0 && r < n && c < n) { grid[r][c] = v ? 1 : 0; fixed[r][c] = true; }
  };

  const finder = (r0, c0) => {
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const dark = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      setFixed(r0 + r, c0 + c, dark);
    }
  };
  finder(0, 0);
  finder(0, n - 7);
  finder(n - 7, 0);

  const align = ALIGN[ver];
  for (const r of align) for (const c of align) {
    if (fixed[r][c]) continue;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      setFixed(r + dr, c + dc, Math.abs(dr) === 2 || Math.abs(dc) === 2 || (dr === 0 && dc === 0));
    }
  }

  for (let i = 8; i < n - 8; i++) { setFixed(6, i, i % 2 === 0); setFixed(i, 6, i % 2 === 0); }
  setFixed(4 * ver + 9, 8, 1);

  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { setFixed(8, i, 0); setFixed(i, 8, 0); }
    if (i < 8) setFixed(8, n - 1 - i, 0);
    if (i < 7) setFixed(n - 1 - i, 8, 0);
  }
  if (ver >= 7) {
    const vb = bchVersion(ver);
    for (let i = 0; i < 18; i++) {
      const bit = (vb >> i) & 1;
      setFixed(Math.floor(i / 3), n - 11 + (i % 3), bit);
      setFixed(n - 11 + (i % 3), Math.floor(i / 3), bit);
    }
  }

  // adatok elhelyezése cikk-cakkban
  let bi = 0;
  for (let col = n - 1; col > 0; col -= 2) {
    if (col === 6) col--;
    const up = ((n - 1 - col) / 2) % 2 === 0;
    for (let step = 0; step < n; step++) {
      const r = up ? n - 1 - step : step;
      for (let dc = 0; dc < 2; dc++) {
        const c = col - dc;
        if (fixed[r][c]) continue;
        const byteIdx = bi >> 3;
        const bit = byteIdx < stream.length ? (stream[byteIdx] >> (7 - (bi & 7))) & 1 : 0;
        grid[r][c] = bit;
        bi++;
      }
    }
  }

  let best = null, bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const cand = grid.map((row, r) => row.map((v, c) => (fixed[r][c] ? v : v ^ (MASKS[m](r, c) ? 1 : 0))));
    const fmt = bchFormat(0b01, m); // EC L = 01
    for (let i = 0; i < 15; i++) {
      const bit = (fmt >> i) & 1;
      if (i < 6) cand[8][i] = bit;
      else if (i === 6) cand[8][7] = bit;
      else if (i === 7) cand[8][8] = bit;
      else if (i === 8) cand[7][8] = bit;
      else cand[14 - i][8] = bit;

      if (i < 8) cand[n - 1 - i][8] = bit;
      else cand[8][n - 15 + i] = bit;
    }
    const sc = penalty(cand);
    if (sc < bestScore) { bestScore = sc; best = cand; }
  }
  return best;
}

export function qrSVG(text, { margin = 2, fill = '#14181a', label = 'Megoldókulcs QR-kódja' } = {}) {
  const mat = qrMatrix(text);
  if (!mat) return '';
  const n = mat.length;
  const total = n + margin * 2;
  const parts = [];
  for (let r = 0; r < n; r++) {
    let run = 0;
    for (let c = 0; c <= n; c++) {
      if (c < n && mat[r][c]) run++;
      else if (run > 0) {
        parts.push(`M${c - run + margin} ${r + margin}h${run}v1h-${run}z`);
        run = 0;
      }
    }
  }
  return `<svg class="sheet-qr__svg" viewBox="0 0 ${total} ${total}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${label}"><rect width="${total}" height="${total}" fill="#ffffff"/><path d="${parts.join('')}" fill="${fill}" shape-rendering="crispEdges"/></svg>`;
}
