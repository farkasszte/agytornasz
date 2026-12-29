/* Böngészős UI-füstteszt (külső tesztcsomag nélkül, beépített Chrome CDP-vel).
   Futtatás: bun run test:ui
   Ellenőrzi: éles buildet indít, ellenőrzi az elementFromPoint találatokat,
   a nemogram-húzást, a kódolt/jelkód/bűvös/különbség/forgatás/árnyék
   interakciókat, a QR-kódot, a helyi munkamentést és a kitöltött nyomtatást. */

import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const PREVIEW_PORT = 3212;
const CDP_PORT = 9229;

function findBrowser() {
  const candidates = [];
  if (process.env.CHROME_BIN) candidates.push(process.env.CHROME_BIN);
  const local = process.env.LOCALAPPDATA;
  if (local) {
    const pw = join(local, 'ms-playwright');
    if (existsSync(pw)) {
      for (const d of readdirSync(pw).sort().reverse()) {
        if (d.startsWith('chromium-')) {
          candidates.push(join(pw, d, 'chrome-win64', 'chrome.exe'));
          candidates.push(join(pw, d, 'chrome-win', 'chrome.exe'));
          candidates.push(join(pw, d, 'chrome-linux', 'chrome'));
        }
        if (d.startsWith('chromium_headless_shell-')) {
          candidates.push(join(pw, d, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'));
        }
      }
    }
  }
  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  );
  for (const p of candidates) if (p && existsSync(p)) return p;
  throw new Error('Nem található Chromium / Chrome böngésző a UI-teszthez (állítsd be a CHROME_BIN változót).');
}

async function waitForHttp(url, timeoutMs = 15000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return await r.text();
    } catch { /* még indul */ }
    await Bun.sleep(150);
  }
  throw new Error(`Időtúllépés: ${url}`);
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const out = await this.send('Runtime.evaluate', {
      expression: `(${expr})()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (out.exceptionDetails) {
      throw new Error(out.exceptionDetails.exception?.description || out.exceptionDetails.text);
    }
    return out.result?.value;
  }
  async mouseClick(x, y) {
    await this.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await this.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
    await this.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
  }
  async keyChar(ch) {
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: ch });
    await this.send('Input.dispatchKeyEvent', { type: 'char', text: ch, unmodifiedText: ch });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key: ch });
  }
  async keyCode(key, code, vk) {
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code, windowsVirtualKeyCode: vk });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk });
  }
}

const assert = (cond, msg) => {
  if (!cond) throw new Error(`UI HIBA: ${msg}`);
};

const browserBin = findBrowser();
const userDir = join(tmpdir(), `agytorna-ui-${Date.now()}`);
mkdirSync(userDir, { recursive: true });

if (!existsSync(resolve('dist/muhely/index.html'))) {
  const build = Bun.spawnSync(['bun', 'run', 'build'], { stdout: 'pipe', stderr: 'pipe' });
  if (build.exitCode !== 0) throw new Error(build.stderr.toString());
}

const preview = Bun.spawn([
  process.execPath,
  resolve('node_modules/vite/bin/vite.js'),
  'preview', '--host', '127.0.0.1', '--port', String(PREVIEW_PORT), '--strictPort',
], {
  stdout: 'pipe',
  stderr: 'pipe',
});

let browser = null;
try {
  await waitForHttp(`http://127.0.0.1:${PREVIEW_PORT}/muhely/`);
  browser = Bun.spawn([
    browserBin,
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDir}`,
    'about:blank',
  ], { stdout: 'pipe', stderr: 'pipe' });

  const listJson = await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const pageTarget = JSON.parse(listJson).find((t) => t.type === 'page');
  if (!pageTarget) throw new Error('Nincs nyitott Chrome lap');

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  const cdp = new CDP(ws);
  await cdp.send('Runtime.enable');
  await cdp.send('Page.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });

  const stateParam = encodeURIComponent(JSON.stringify({
    i: ['kodolt', 'jelkod', 'nonogram', 'forgatas', 'kakukk', 'arnyek', 'kulonbseg', 'buvos', 'nyomozas', 'terkep', 'szinminta', 'szinkez', 'ora', 'shikaku', 'kocka', 'kepes', 'iranykez', 'tukor-kep'],
    a: 0,
  }));
  const url = `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${stateParam}`;
  await cdp.send('Page.navigate', { url });
  await Bun.sleep(900);

  // 1) QR-kód, elrendezés (2 fejléc, nincs gap az oldalsáv fölött, új bal panel opciók) és Kitöltés mód bekapcsolása
  const layout = await cdp.eval(() => {
    const top = document.querySelector('.topbar--app')?.getBoundingClientRect();
    const panel = document.querySelector('.panel--app')?.getBoundingClientRect();
    const bar = document.querySelector('.sheetbar')?.getBoundingClientRect();
    const segTexts = [...document.querySelectorAll('.seg--compact label span')].map((el) => el.textContent.trim());
    const inkBtn = document.getElementById('inkBtn');
    const fold = document.getElementById('optFold');
    const closedBefore = fold ? !fold.open : false;
    fold?.querySelector('summary')?.click();
    const openedAfter = fold ? fold.open : false;
    fold?.querySelector('summary')?.click();
    return {
      panelGap: panel && top ? Math.round(panel.top - top.bottom) : -1,
      barGap: bar && top ? Math.round(bar.top - top.bottom) : -1,
      barH: bar ? Math.round(bar.height) : -1,
      hasThirdBar: Boolean(document.querySelector('.preview__bar')),
      hasQr: Boolean(document.querySelector('#previewStage .sheet-foot--qr .sheet-qr__svg')),
      hasTopPrint: Boolean(document.getElementById('topPrintBtn')),
      hasAgeSmalls: document.querySelectorAll('.seg--compact small').length > 0,
      segTexts,
      inkText: inkBtn?.textContent.trim(),
      inkInPanel: Boolean(inkBtn?.closest('.panel--app')),
      inkHasTitle: Boolean(inkBtn?.getAttribute('title')),
      noInkBanner: !document.getElementById('inkHint'),
      inkToolsInPanel: Boolean(document.getElementById('inkTools')?.closest('.panel--app')),
      copyLinkHasTitle: Boolean(document.getElementById('copyLink')?.getAttribute('title')),
      optFoldOk: closedBefore && openedAfter,
    };
  });
  assert(layout.panelGap === 0, `rés az oldalsáv fölött: ${layout.panelGap}px`);
  assert(layout.barGap === 0 && !layout.hasThirdBar && layout.barH <= 64, `fejléc-elrendezés hibás: ${JSON.stringify(layout)}`);
  assert(layout.hasQr, 'hiányzik a QR-kód a lap láblécéből');
  assert(!layout.hasTopPrint, 'topPrintBtn még mindig létezik a fejlécben');
  assert(!layout.hasAgeSmalls && layout.segTexts.join(',') === 'Könnyű,Közepes,Nehéz', `életkor jelölés/szint hibás: ${JSON.stringify(layout.segTexts)}`);
  assert(layout.inkText === 'Kitöltés' && layout.inkInPanel && layout.inkHasTitle && layout.noInkBanner && layout.inkToolsInPanel, `Kitöltés / eszköz gombok hibásak: ${JSON.stringify(layout)}`);
  assert(layout.copyLinkHasTitle, 'hiányzik a Link másolása gomb tooltipje');
  assert(layout.optFoldOk, 'Lapbeállítások chevron összecsukás nem működik');

  await cdp.eval(() => { document.getElementById('inkBtn').click(); });
  await Bun.sleep(100);

  // 2) Valódi elementFromPoint találat minden interaktív feladattípusra
  const hits = await cdp.eval(() => {
    const mid = (sel) => {
      const el = document.querySelector('#previewStage ' + sel);
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    };
    return {
      kodolt: Boolean(mid('[data-kind="kodolt"] [data-blank]')?.hasAttribute('data-blank')),
      jelkod: Boolean(mid('[data-kind="jelkod"] [data-jblank]')?.closest?.('[data-jblank]')),
      nonogram: Boolean(mid('[data-kind="nonogram"] rect[data-cell]')?.hasAttribute('data-cell')),
      forgatasHole: Boolean(mid('[data-kind="forgatas"] [data-hole]')?.hasAttribute('data-hole')),
      forgatasBtn: Boolean(mid('[data-kind="forgatas"] [data-fg-check]')?.closest?.('[data-fg-check]')),
      kakukk: Boolean(mid('[data-kind="kakukk"] [data-kakukk-row]')?.closest?.('[data-kakukk-row]')),
      arnyek: Boolean(mid('[data-kind="arnyek"] [data-blank]')?.hasAttribute('data-blank')),
      kulonbseg: Boolean(mid('[data-kind="kulonbseg"] [data-diff-cell]')?.hasAttribute('data-diff-cell')),
      buvos: Boolean(mid('[data-kind="buvos"] [data-blank]')?.hasAttribute('data-blank')),
      nyomozas: Boolean(mid('[data-kind="nyomozas"] [data-pz-cell]')?.hasAttribute('data-pz-cell')),
      terkepCell: Boolean(mid('[data-kind="terkep"] [data-map-cell]')?.hasAttribute('data-map-cell')),
      terkepBtn: Boolean(mid('[data-kind="terkep"] [data-map-check]')?.closest?.('[data-map-check]')),
      szinminta: Boolean(mid('[data-kind="szinminta"] [data-sm-vertex]')?.hasAttribute('data-sm-vertex')),
      szinkezL: Boolean(mid('[data-kind="szinkez"] [data-sk-left]')?.hasAttribute('data-sk-left')),
      szinkezR: Boolean(mid('[data-kind="szinkez"] [data-sk-right]')?.hasAttribute('data-sk-right')),
      ora: Boolean(mid('[data-kind="ora"] [data-blank]')?.hasAttribute('data-blank')),
      shikaku: Boolean(mid('[data-kind="shikaku"] rect[data-cell]')?.hasAttribute('data-cell')),
      kocka: Boolean(mid('[data-kind="kocka"] [data-kocka-row]')?.hasAttribute('data-kocka-row')),
      kepes: Boolean(mid('[data-kind="kepes"] [data-kp-cell]')?.hasAttribute('data-kp-cell')),
      iranykezL: Boolean(mid('[data-kind="iranykez"] [data-sk-left]')?.closest?.('[data-sk-left]')),
      iranykezR: Boolean(mid('[data-kind="iranykez"] [data-sk-right]')?.closest?.('[data-sk-right]')),
    };
  });
  for (const [k, ok] of Object.entries(hits)) assert(ok, `elementFromPoint elakadt ennél: ${k}`);

  const centerOf = (sel) => cdp.eval(`() => {
    const el = document.querySelector('#previewStage ${sel}');
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }`);

  // 3) Kódolt gyors gépelés + peer kiemelés
  const kPt = await centerOf('[data-kind="kodolt"] [data-blank]');
  await cdp.mouseClick(kPt.x, kPt.y);
  const peers = await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="kodolt"] [data-blank].is-peer').length);
  assert(peers >= 1, 'kodolt peer kiemelés nem aktív');
  await cdp.keyChar('a');
  await cdp.keyChar('b');
  await cdp.keyCode('Enter', 'Enter', 13);
  const kVals = await cdp.eval(() => [...document.querySelectorAll('#previewStage [data-kind="kodolt"] text[data-user="1"]')].map((e) => e.textContent));
  assert(kVals.join(',') === 'A,B', `kodolt gyors gépelés hibás: ${kVals.join(',')}`);

  // 4) Jelkód gépelés (a mező ne takarja el a fölötte álló jelképet)
  const jPt = await centerOf('[data-kind="jelkod"] [data-jblank]');
  await cdp.mouseClick(jPt.x, jPt.y);
  const jCheck = await cdp.eval(() => {
    const lf = document.querySelector('.letterfield')?.getBoundingClientRect();
    const sym = document.querySelector('#previewStage [data-kind="jelkod"] [data-jblank] svg')?.getBoundingClientRect();
    return {
      hasLf: Boolean(lf),
      hasSym: Boolean(sym),
      lfTop: lf ? Math.round(lf.top) : null,
      lfH: lf ? Math.round(lf.height) : null,
      symBot: sym ? Math.round(sym.bottom) : null,
    };
  });
  assert(jCheck.hasLf && jCheck.hasSym && (jCheck.symBot - jCheck.lfTop) <= 2, `jelkod input kitakarja a jelképet: ${JSON.stringify(jCheck)}`);
  await cdp.keyChar('k');
  await cdp.keyCode('Enter', 'Enter', 13);
  const jVal = await cdp.eval(() => document.querySelector('#previewStage [data-kind="jelkod"] [data-jblank] i')?.textContent);
  assert(jVal === 'K', `jelkod bevitel hibás: ${jVal}`);

  // 5) Nonogram húzás 3 cellán
  const nPts = await cdp.eval(() => [...document.querySelectorAll('#previewStage [data-kind="nonogram"] rect[data-cell^="0,"]')].slice(0, 3).map((el) => {
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nPts[0].x, y: nPts[0].y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: nPts[0].x, y: nPts[0].y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nPts[1].x, y: nPts[1].y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: nPts[2].x, y: nPts[2].y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: nPts[2].x, y: nPts[2].y, button: 'left', clickCount: 1 });
  const nCount = await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="nonogram"] [data-nmark]').length);
  assert(nCount === 3, `nonogram húzás ${nCount} cellát jelölt 3 helyett`);

  // 6) Forgatás kattintási költség (2 próba)
  const fCount = await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="forgatas"] [data-hole]').length);
  for (let i = 0; i < fCount; i++) {
    const h = await cdp.eval(`() => {
      const el = document.querySelectorAll('#previewStage [data-kind="forgatas"] [data-hole]')[${i}];
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, ans: Number(el.dataset.ans) };
    }`);
    await cdp.mouseClick(h.x, h.y);
    if (h.ans === 0) await cdp.mouseClick(h.x, h.y);
  }
  const fBtn = await centerOf('[data-kind="forgatas"] [data-fg-check]');
  await cdp.mouseClick(fBtn.x, fBtn.y);
  const fMsg1 = await cdp.eval(() => document.querySelector('#previewStage [data-kind="forgatas"] [data-fg-label]')?.textContent);
  assert(fMsg1?.includes('1 próba'), `forgatás 1. hibaüzenet váratlan: ${fMsg1}`);
  await cdp.mouseClick(fBtn.x, fBtn.y);
  const fMsg2 = await cdp.eval(() => document.querySelector('#previewStage [data-kind="forgatas"] [data-fg-label]')?.textContent);
  assert(fMsg2?.includes('Elfogyott'), `forgatás lezárás váratlan: ${fMsg2}`);

  // 7) Különbségkereső & Bűvös négyzet
  const dPt = await centerOf('[data-kind="kulonbseg"] [data-diff-cell]');
  await cdp.mouseClick(dPt.x, dPt.y);
  assert(await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="kulonbseg"] [data-diff-mark]').length) === 1, 'különbségkereső kattintás nem jelölt');

  const bPt = await centerOf('[data-kind="buvos"] [data-blank]');
  await cdp.mouseClick(bPt.x, bPt.y);
  await cdp.keyChar('5');
  await cdp.keyCode('Enter', 'Enter', 13);
  const bVal = await cdp.eval(() => document.querySelector('#previewStage [data-kind="buvos"] text[data-user="1"]')?.textContent);
  assert(bVal === '5', `bűvös négyzet számbevitel hibás: ${bVal}`);

  // 7b) Logikai párosító (Kié micsoda?) + Kincstérkép
  const pzPt = await centerOf('[data-kind="nyomozas"] [data-pz-cell]');
  await cdp.mouseClick(pzPt.x, pzPt.y);
  const pzVal = await cdp.eval(() => document.querySelector('#previewStage [data-kind="nyomozas"] [data-pz-val]')?.textContent);
  assert(pzVal && pzVal !== '?', `nyomozás kattintás nem lépett értéket: ${pzVal}`);

  const mCell = await centerOf('[data-kind="terkep"] [data-map-cell][data-target="0"]');
  await cdp.mouseClick(mCell.x, mCell.y); // X (kizárás)
  assert(await cdp.eval(() => Boolean(document.querySelector('#previewStage [data-kind="terkep"] [data-map-mark] line'))), 'térkép 1. kattintás nem X-elt');
  await cdp.mouseClick(mCell.x, mCell.y); // kincs-jelölés
  assert(await cdp.eval(() => Boolean(document.querySelector('#previewStage [data-kind="terkep"] [data-map-mark] circle'))), 'térkép 2. kattintás nem karikázott');
  const mBtn = await centerOf('[data-kind="terkep"] [data-map-check]');
  await cdp.mouseClick(mBtn.x, mBtn.y);
  const mMsg = await cdp.eval(() => document.querySelector('#previewStage [data-kind="terkep"] [data-map-label]')?.textContent);
  assert(mMsg?.includes('1 próba'), `térkép ellenőrzés váratlan üzenet: ${mMsg}`);

  // 7c) Színminta-kereső: 2×2-es minta jelölése sarokpontra kattintva
  const smPt = await centerOf('[data-kind="szinminta"] [data-sm-vertex]');
  await cdp.mouseClick(smPt.x, smPt.y);
  assert(await cdp.eval(() => Boolean(document.querySelector('#previewStage [data-kind="szinminta"] [data-sm-mark]'))), 'színminta kattintás nem jelölt');

  // 7d) Szín és forma: 1. lépés helyes bal+jobb párosítása
  const skPair = await cdp.eval(() => {
    const s0 = document.querySelector('#previewStage [data-kind="szinkez"] [data-sk-step="0"]');
    return { c: s0.dataset.c, s: s0.dataset.s };
  });
  const skLPt = await centerOf(`[data-kind="szinkez"] [data-sk-left="${skPair.c}"]`);
  await cdp.mouseClick(skLPt.x, skLPt.y);
  const skRPt = await centerOf(`[data-kind="szinkez"] [data-sk-right="${skPair.s}"]`);
  await cdp.mouseClick(skRPt.x, skRPt.y);
  const skMsg = await cdp.eval(() => document.querySelector('#previewStage [data-kind="szinkez"] [data-sk-msg]')?.textContent);
  assert(skMsg?.includes('2. lépés'), `szín és forma 1. lépés nem lépett tovább: ${skMsg}`);

  // 7e) Tükörkép saját raszterkép feltöltése, felezése és méretezése
  await cdp.eval(async () => {
    const cv = document.createElement('canvas');
    cv.width = 80; cv.height = 60;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#1f4fbf'; ctx.fillRect(0, 0, 40, 60);
    ctx.fillStyle = '#c2402a'; ctx.fillRect(40, 0, 40, 60);
    const blob = await new Promise((res) => cv.toBlob(res, 'image/png'));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], 'tesztkep.png', { type: 'image/png' }));
    const inp = document.getElementById('tukorKepFile');
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await Bun.sleep(250);
  const hasCustom = await cdp.eval(() => ({
    w: Number(document.querySelector('#previewStage [data-kind="tukor-shape"] image')?.getAttribute('width') || 0),
    slider: Boolean(document.getElementById('tukorKepScale')),
  }));
  const w80 = hasCustom.w;
  assert(w80 > 100 && hasCustom.slider, `tükörkép saját kép nem jelent meg: ${JSON.stringify(hasCustom)}`);
  await cdp.eval(() => {
    const rng = document.getElementById('tukorKepScale');
    rng.value = '40';
    rng.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const w40 = await cdp.eval(() => Number(document.querySelector('#previewStage [data-kind="tukor-shape"] image')?.getAttribute('width') || 0));
  assert(w40 > 0 && Math.abs(w40 * 2 - w80) < 2, `tükörkép csúszka nem méretezte a képet: ${w40} vs ${w80}`);
  await cdp.eval(() => { document.getElementById('tukorKepClear')?.click(); });
  assert(await cdp.eval(() => !document.querySelector('#previewStage [data-kind="tukor-shape"] image')), 'tükörkép törlés nem állította vissza az ábrát');

  // 7f) Külön egyedi titkos üzenetek (kodolt #1 vs jelkod #2) + sorrend-csere megtartja a szöveget
  await cdp.eval(() => {
    const i0 = document.querySelector('[data-item-msg="0"]');
    const i1 = document.querySelector('[data-item-msg="1"]');
    if (!i0 || !i1) throw new Error('Hiányzó per-task data-item-msg mezők');
    i0.value = 'ELSŐ SOR';
    i0.dispatchEvent(new Event('input', { bubbles: true }));
    i1.value = 'MÁSODIK SOR';
    i1.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await Bun.sleep(300);
  await cdp.eval(() => {
    document.querySelector('[data-item-act="down"][data-idx="0"]')?.click();
  });
  const movedCheck = await cdp.eval(() => ({
    msg0: document.querySelector('[data-item-msg="0"]')?.value,
    msg1: document.querySelector('[data-item-msg="1"]')?.value,
    firstKind: document.querySelector('#previewStage .task')?.dataset.kind,
  }));
  assert(
    movedCheck.msg0 === 'MÁSODIK SOR' && movedCheck.msg1 === 'ELSŐ SOR' && movedCheck.firstKind === 'jelkod',
    `sorrendcsere nem tartotta meg a feladathoz kötött egyedi szöveget: ${JSON.stringify(movedCheck)}`
  );
  // visszaállítjuk eredeti sorrendre és üresre a további lépésekhez
  await cdp.eval(() => {
    document.querySelector('[data-item-act="up"][data-idx="1"]')?.click();
    const i0 = document.querySelector('[data-item-msg="0"]');
    const i1 = document.querySelector('[data-item-msg="1"]');
    i0.value = ''; i0.dispatchEvent(new Event('change', { bubbles: true }));
    i1.value = ''; i1.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await Bun.sleep(100);

  // 7g) Analóg óra: perc mezőbe 5 beírása -> 05 formátum
  const oPt = await centerOf('[data-kind="ora"] [data-blank][data-pad="2"]');
  await cdp.mouseClick(oPt.x, oPt.y);
  await cdp.keyChar('5');
  await cdp.keyCode('Enter', 'Enter', 13);
  const oVal = await cdp.eval(() => document.querySelector('#previewStage [data-kind="ora"] text[data-user="1"]')?.textContent);
  assert(oVal === '05', `analóg óra percformázás hibás: ${oVal}`);

  // 7h) Téglalap-felosztás (Shikaku): 2 cella áthúzása létrehozza a téglalapot
  const shPts = await cdp.eval(() => [0, 1].map((c) => {
    const el = document.querySelector(`#previewStage [data-kind="shikaku"] rect[data-cell="0,${c}"]`);
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }));
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: shPts[0].x, y: shPts[0].y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: shPts[0].x, y: shPts[0].y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: shPts[1].x, y: shPts[1].y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: shPts[1].x, y: shPts[1].y, button: 'left', clickCount: 1 });
  assert(await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="shikaku"] [data-shikaku-mark]').length) === 1, 'shikaku téglalap húzása nem rajzolt');

  // 7i) Kockaháló + Képes keresztrejtvény + Kétkezes irány–jel
  const koPt = await centerOf('[data-kind="kocka"] [data-kocka-row="0"]');
  await cdp.mouseClick(koPt.x, koPt.y);
  assert(await cdp.eval(() => Boolean(document.querySelector('#previewStage [data-kind="kocka"] [data-kocka-mark="0"]'))), 'kockaháló kattintás nem jelölt');

  const kpPt = await centerOf('[data-kind="kepes"] [data-kp-cell]');
  await cdp.mouseClick(kpPt.x, kpPt.y);
  await cdp.keyChar('a');
  await cdp.keyCode('Enter', 'Enter', 13);
  assert(await cdp.eval(() => document.querySelector('#previewStage [data-kind="kepes"] text[data-kp-user]')?.textContent) === 'A', 'képes keresztrejtvény bevitel hibás');

  const irPair = await cdp.eval(() => {
    const s0 = document.querySelector('#previewStage [data-kind="iranykez"] [data-sk-step="0"]');
    return { c: s0.dataset.c, s: s0.dataset.s };
  });
  const irLPt = await centerOf(`[data-kind="iranykez"] [data-sk-left="${irPair.c}"]`);
  await cdp.mouseClick(irLPt.x, irLPt.y);
  const irRPt = await centerOf(`[data-kind="iranykez"] [data-sk-right="${irPair.s}"]`);
  await cdp.mouseClick(irRPt.x, irRPt.y);
  const irMsg = await cdp.eval(() => document.querySelector('#previewStage [data-kind="iranykez"] [data-sk-msg]')?.textContent);
  assert(irMsg?.includes('2. lépés'), `irány–jel 1. lépés nem lépett tovább: ${irMsg}`);

  // 7b) Mutatórajzolós óra + haladásjelző sáv + billentyűzetes rácsnavigáció
  const drawDial = await centerOf('[data-kind="ora"] [data-clock-draw]');
  assert(drawDial.x > 0, 'ora mutatórajzoló dial nem található');
  await cdp.mouseClick(drawDial.x, drawDial.y - 30);
  await cdp.keyCode('Enter', 'Enter', 13);
  await cdp.keyCode('ArrowRight', 'ArrowRight', 39);
  const oraDraw = await cdp.eval(() => ({
    userHands: document.querySelectorAll('#previewStage [data-kind="ora"] [data-clock-user]').length,
    progShown: !document.getElementById('workProgress')?.hidden,
    progText: document.getElementById('workProgText')?.textContent || '',
  }));
  assert(oraDraw.userHands >= 1 && oraDraw.progShown && /\d+\/\d+/.test(oraDraw.progText), `óra mutatórajzolás / haladásjelző hibás: ${JSON.stringify(oraDraw)}`);

  // billentyűzetes nyíl navigáció nonogram cellák között + Space jelölés
  await cdp.eval(() => document.querySelector('#previewStage [data-kind="nonogram"] rect[data-cell="0,0"]')?.focus());
  await cdp.keyCode('ArrowRight', 'ArrowRight', 39);
  await cdp.keyCode(' ', 'Space', 32);
  const kbNonogram = await cdp.eval(() => ({
    focusedCell: document.activeElement?.getAttribute('data-cell'),
    state01: document.querySelector('#previewStage [data-kind="nonogram"] rect[data-cell="0,1"]')?.dataset?.state,
  }));
  assert(kbNonogram.focusedCell === '0,1' && kbNonogram.state01 === 'x', `billentyűzetes nonogram navigáció hibás: ${JSON.stringify(kbNonogram)}`);

  // 8) Szabadkézi vonal + kitöltött nyomtatás + helyi mentés F5 után
  const cBox = await centerOf('[data-kind="tukor-shape"] canvas.ink-task');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cBox.x - 30, y: cBox.y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: cBox.x - 30, y: cBox.y, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cBox.x + 30, y: cBox.y });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: cBox.x + 30, y: cBox.y, button: 'left', clickCount: 1 });

  await cdp.eval(() => {
    const cb = document.getElementById('printWork');
    cb.checked = true;
    cb.dispatchEvent(new Event('change', { bubbles: true }));
  });
  const printHasWork = await cdp.eval(() => ({
    img: Boolean(document.querySelector('#printRoot .ink-print')),
    kodolt: document.querySelectorAll('#printRoot [data-kind="kodolt"] text[data-user="1"]').length,
    nonogram: document.querySelectorAll('#printRoot [data-kind="nonogram"] [data-nmark]').length,
  }));
  assert(printHasWork.img && printHasWork.kodolt === 2 && printHasWork.nonogram === 3, `kitöltött nyomtatás hiányos: ${JSON.stringify(printHasWork)}`);

  // várunk az 150ms-os autosave-re, majd Page.reload
  await Bun.sleep(300);
  await cdp.send('Page.reload');
  await Bun.sleep(900);
  const restored = await cdp.eval(() => ({
    kodolt: document.querySelectorAll('#previewStage [data-kind="kodolt"] text[data-user="1"]').length,
    nonogram: document.querySelectorAll('#previewStage [data-kind="nonogram"] [data-nmark]').length,
    clearDisabled: document.getElementById('inkClear').disabled,
  }));
  assert(restored.kodolt === 2 && restored.nonogram === 3 && !restored.clearDisabled, `munkamentés visszatöltése hibás: ${JSON.stringify(restored)}`);

  // 9) Osztály-link (?m=lap): szerkesztő rejtve, rajz mód automatikusan bekapcsolva, nincs kulcs/QR
  const studentUrl = `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['kodolt'], a: 1 }))}&m=lap`;
  await cdp.send('Page.navigate', { url: studentUrl });
  await Bun.sleep(900);
  const student = await cdp.eval(() => ({
    cls: document.body.classList.contains('student-mode'),
    panelHidden: document.querySelector('.panel--app')?.offsetParent === null,
    tools: document.querySelectorAll('.task__tool').length,
    inkOn: document.querySelector('.preview')?.classList.contains('ink-on'),
    qrCount: document.querySelectorAll('#previewStage .sheet-qr__svg').length,
    ansPages: document.querySelectorAll('#previewStage .page--answer').length,
  }));
  assert(
    student.cls && student.panelHidden && student.tools === 0 && student.inkOn && student.qrCount === 0 && student.ansPages === 0,
    `tanulói mód hibás: ${JSON.stringify(student)}`
  );
  const skPt = await centerOf('[data-kind="kodolt"] [data-blank]');
  await cdp.mouseClick(skPt.x, skPt.y);
  await cdp.keyChar('m');
  await cdp.keyCode('Enter', 'Enter', 13);
  assert(
    await cdp.eval(() => document.querySelector('#previewStage [data-kind="kodolt"] text[data-user="1"]')?.textContent) === 'M',
    'tanulói módban nem működik a közvetlen kitöltés'
  );
  const stActions = await cdp.eval(() => ({
    shown: !document.getElementById('studentActions')?.hidden,
    hasLink: Boolean(document.getElementById('copyWorkLinkBtn')),
    hasExport: Boolean(document.getElementById('exportWorkBtn')),
  }));
  assert(stActions.shown && stActions.hasLink && stActions.hasExport, `tanulói export gombok hiányoznak: ${JSON.stringify(stActions)}`);

  // tanári ?w=... ellenőrző link: visszaállítja a diák nevét és válaszát megoldókulccsal és tanári összesítő sávval együtt
  const reviewUrl = `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['kodolt'], a: 1 }))}&w=${encodeURIComponent(JSON.stringify({ head: { name: 'Kiss Peti' }, inter: { 'kodolt-0-0': ['M'] } }))}`;
  await cdp.send('Page.navigate', { url: reviewUrl });
  await Bun.sleep(700);
  const reviewed = await cdp.eval(() => ({
    name: document.querySelector('#previewStage input[data-head="name"]')?.value,
    val: document.querySelector('#previewStage [data-kind="kodolt"] text[data-user="1"]')?.textContent,
    inkOn: document.querySelector('.preview')?.classList.contains('ink-on'),
    ansPages: document.querySelectorAll('#previewStage .page--answer').length,
    barShown: !document.getElementById('reviewBar')?.hidden,
    who: document.getElementById('reviewWho')?.textContent,
    score: document.getElementById('reviewScore')?.textContent,
    chips: document.querySelectorAll('#reviewChips .reviewchip').length,
  }));
  assert(
    reviewed.name === 'Kiss Peti' && reviewed.val === 'M' && reviewed.inkOn && reviewed.ansPages === 1
      && reviewed.barShown && reviewed.who?.includes('Kiss Peti') && reviewed.chips === 1 && Boolean(reviewed.score),
    `tanári ellenőrző link / összesítő hibás: ${JSON.stringify(reviewed)}`
  );

  // nyitólap (#heroStage) két mintafeladata hiba nélkül kirajzolódik
  await cdp.send('Page.navigate', { url: `http://127.0.0.1:${PREVIEW_PORT}/` });
  await Bun.sleep(600);
  const landingTasks = await cdp.eval(() => document.querySelectorAll('#heroStage .task').length);
  assert(landingTasks === 2, `nyitólap hero minta hibás (${landingTasks} feladat)`);

  // 10) URL elfedés: az egyedi üzenet nem olvasható ki szabad szemmel a ?s=... paraméterből, de visszafejtődik
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: [{ id: 'jelkod', m: 'TITKOS ÜZENET' }] }))}`,
  });
  await Bun.sleep(700);
  const obfCheck = await cdp.eval(() => ({
    search: location.search,
    keyCount: document.querySelectorAll('#previewStage [data-kind="jelkod"] [data-jblank]').length,
  }));
  assert(
    obfCheck.search.includes('?s=z') && !obfCheck.search.includes('TITKOS') && obfCheck.keyCount === 12,
    `URL elfedés hibás: ${JSON.stringify(obfCheck)}`
  );
  await cdp.send('Page.reload');
  await Bun.sleep(700);
  const decodedMsg = await cdp.eval(() => document.querySelector('[data-item-msg="0"]')?.value);
  assert(decodedMsg === 'TITKOS ÜZENET', `z-kódolt URL visszafejtés hibás: ${decodedMsg}`);

  // 11) Feladatonkénti nehézség, diszlexiabarát szellős mód, export/import gombok és sudoku billentyűzet
  await cdp.eval(() => {
    const tabOrd = document.querySelector('[data-tab="order"]');
    tabOrd?.click();
    const sel = document.querySelector('[data-item-level="0"]');
    if (sel) {
      sel.value = '1';
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
    const airy = document.getElementById('airyOn');
    if (airy) {
      airy.checked = true;
      airy.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await Bun.sleep(200);
  const optsCheck = await cdp.eval(() => ({
    airyPage: document.querySelector('#previewStage .page')?.classList.contains('page--airy'),
    noLevelOnSheet: !document.querySelector('#previewStage .task__tag')
      && !/könnyű|közepes|nehéz/i.test(document.querySelector('#previewStage .sheet-brand')?.textContent || ''),
    hasSheetLogo: Boolean(document.querySelector('#previewStage .sheet-brand__mark'))
      && (document.querySelector('#previewStage .sheet-brand b')?.textContent === 'Agytornász')
      && (document.querySelector('.topbar--app .brand__name')?.textContent === 'Agytornász'),
    itemLvlSaved: document.querySelector('[data-item-level="0"]')?.value === '1',
    hasExport: Boolean(document.getElementById('exportSetsBtn')),
    hasImport: Boolean(document.getElementById('importSetsBtn')),
    urlHasLvl: location.search.includes('?s=z'),
  }));
  assert(optsCheck.airyPage && optsCheck.noLevelOnSheet && optsCheck.hasSheetLogo && optsCheck.itemLvlSaved && optsCheck.hasExport && optsCheck.hasImport && optsCheck.urlHasLvl, `új opciók hibásak: ${JSON.stringify(optsCheck)}`);

  // sudoku közvetlen billentyűzetes számbevitel
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['sudoku-4'] }))}&m=lap`,
  });
  await Bun.sleep(700);
  await cdp.eval(() => document.querySelector('#previewStage [data-kind="sudoku"] rect[data-cell]:not([data-given="1"])')?.focus());
  await cdp.keyChar('2');
  const sudTyped = await cdp.eval(() => document.querySelector('#previewStage [data-kind="sudoku"] text[data-user="1"]')?.textContent);
  assert(sudTyped === '2', `sudoku közvetlen billentyűbevitel hibás: ${sudTyped}`);

  // 12) Országos vaktérkép mindhárom módja interaktívan (Település választós, Hol van?, Hiányzó település)
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['vakterkep', 'vakterkep', 'vakterkep'], l: 1, a: 0 }))}&m=lap`,
  });
  await Bun.sleep(800);
  const vkCounts = await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="vakterkep"]').length);
  assert(vkCounts === 3, `vaktérkép 3 mód nem jelent meg: ${vkCounts}`);

  // 12a) Választós mód: kattintsunk mind a 3 helyes válaszra
  for (let qi = 0; qi < 3; qi++) {
    const pt = await centerOf(`[data-kind="vakterkep"] [data-vk-choice="${qi}"][data-ans="1"]`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  const vkValStatus = await cdp.eval(() => document.querySelector('#previewStage [data-kind="vakterkep"]')?.dataset?.taskStatus);
  assert(vkValStatus === 'ok', `vaktérkép választós státusz hibás: ${vkValStatus}`);

  // 12b) Hol van? mód: bökjünk pontosan a 3 cél koordinátájára
  for (let ti = 0; ti < 3; ti++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelectorAll('#previewStage [data-kind="vakterkep"]')[1];
      const svg = t.querySelector('svg');
      const card = t.querySelector('[data-vk-target="${ti}"]');
      svg.scrollIntoView({ block: 'center' });
      const p = svg.createSVGPoint();
      p.x = Number(card.dataset.x);
      p.y = Number(card.dataset.y);
      const sp = p.matrixTransform(svg.getScreenCTM());
      return { x: sp.x, y: sp.y };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  const vkHolStatus = await cdp.eval(() => ({
    st: document.querySelectorAll('#previewStage [data-kind="vakterkep"]')[1]?.dataset?.taskStatus,
    msg: document.querySelectorAll('#previewStage [data-kind="vakterkep"]')[1]?.querySelector('[data-vk-status="0"]')?.textContent,
  }));
  assert(vkHolStatus.st === 'ok' && vkHolStatus.msg?.includes('✓'), `vaktérkép holvan státusz hibás: ${JSON.stringify(vkHolStatus)}`);

  // 12c) Hiányzó település mód: válasszuk ki a helyes nevet
  const missPt = await cdp.eval(() => {
    const t = document.querySelectorAll('#previewStage [data-kind="vakterkep"]')[2];
    const el = t.querySelector('[data-vk-miss][data-ans="1"]');
    el.scrollIntoView({ block: 'center' });
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await cdp.mouseClick(missPt.x, missPt.y);
  const vkMissStatus = await cdp.eval(() => ({
    st: document.querySelectorAll('#previewStage [data-kind="vakterkep"]')[2]?.dataset?.taskStatus,
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(vkMissStatus.st === 'ok' && vkMissStatus.prog?.includes('Minden kész (3/3)'), `vaktérkép hiányzó státusz hibás: ${JSON.stringify(vkMissStatus)}`);

  // 12d) A Játékok fülön is azonnal látszik a vaktérkép játékmód- és alaptérkép-váltója
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['vakterkep'], l: 1, a: 0 }))}`,
  });
  await Bun.sleep(600);
  const vkInline = await cdp.eval(() => {
    const modeEl = document.getElementById('vkMode');
    const layerEl = document.getElementById('vkLayer');
    if (modeEl) {
      modeEl.value = 'holvan';
      modeEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (layerEl) {
      layerEl.value = 'megyek';
      layerEl.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return {
      visible: Boolean(modeEl && modeEl.offsetParent !== null && layerEl && layerEl.offsetParent !== null),
      hasMapHit: Boolean(document.querySelector('#previewStage [data-kind="vakterkep"] [data-vk-map]')),
    };
  });
  assert(vkInline.visible && vkInline.hasMapHit, `vaktérkép játékmód váltó nem látható a Játékok fülön: ${JSON.stringify(vkInline)}`);

  // 12e) Utolsó feladat elvétele (-) és Nullázás: a lap tényleg üres lesz (sheet-body--empty)
  await cdp.eval(() => document.querySelector('[data-step="-1"][data-type="vakterkep"]')?.click());
  await Bun.sleep(100);
  const emptyAfterStep = await cdp.eval(() => ({
    tasks: document.querySelectorAll('#previewStage .task').length,
    emptyBox: Boolean(document.querySelector('#previewStage .sheet-body--empty')),
  }));
  assert(emptyAfterStep.tasks === 0 && emptyAfterStep.emptyBox, `utolsó feladat elvétele után maradt feladat a lapon: ${JSON.stringify(emptyAfterStep)}`);

  await cdp.eval(() => document.querySelector('[data-types="random"]')?.click());
  await Bun.sleep(100);
  await cdp.eval(() => document.querySelector('[data-types="none"]')?.click());
  await Bun.sleep(100);
  const emptyAfterReset = await cdp.eval(() => ({
    tasks: document.querySelectorAll('#previewStage .task').length,
    emptyBox: Boolean(document.querySelector('#previewStage .sheet-body--empty')),
  }));
  assert(emptyAfterReset.tasks === 0 && emptyAfterReset.emptyBox, `Nullázás után maradt feladat a lapon: ${JSON.stringify(emptyAfterReset)}`);

  // 13) Közigazgatás (megye-nev, megye-terkep, jaras-terkep mix) valódi kattintással + inline opciók
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['kozigazgatas', 'kozigazgatas', 'kozigazgatas'], l: 2, a: 0 }))}`,
  });
  await Bun.sleep(600);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);

  const kzInline = await cdp.eval(() => {
    const modeEl = document.getElementById('kzMode');
    const layerEl = document.getElementById('kzLayer');
    return {
      visible: Boolean(modeEl && modeEl.offsetParent !== null && layerEl && layerEl.offsetParent !== null),
      count: document.querySelectorAll('#previewStage [data-kind="kozigazgatas"]').length,
    };
  });
  assert(kzInline.visible && kzInline.count === 3, `Közigazgatás inline opciók vagy feladatok hibásak: ${JSON.stringify(kzInline)}`);

  for (let ti = 0; ti < 3; ti++) {
    for (let qi = 0; qi < 3; qi++) {
      const pt = await cdp.eval(`() => {
        const t = document.querySelectorAll('#previewStage [data-kind="kozigazgatas"]')[${ti}];
        const el = t.querySelector('[data-vk-choice="${qi}"][data-ans="1"]');
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }`);
      await cdp.mouseClick(pt.x, pt.y);
    }
  }
  const kzDone = await cdp.eval(() => ({
    statuses: [...document.querySelectorAll('#previewStage [data-kind="kozigazgatas"]')].map((t) => t.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    kzDone.statuses.every((s) => s === 'ok') && kzDone.prog?.includes('Minden kész (3/3)'),
    `Közigazgatás interaktív kitöltés hibás: ${JSON.stringify(kzDone)}`
  );

  // 14) Megyei vaktérkép (választós + holvan Pest megyén, inline #mgMode/#mgCounty/#mgLayer)
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['megyei', 'megyei'], l: 1, a: 0, mgc: 'Pest' }))}`,
  });
  await Bun.sleep(600);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);

  const mgInline = await cdp.eval(() => {
    const m = document.getElementById('mgMode');
    const c = document.getElementById('mgCounty');
    const l = document.getElementById('mgLayer');
    return {
      visible: Boolean(m && m.offsetParent !== null && c && c.offsetParent !== null && l && l.offsetParent !== null),
      countyVal: c?.value,
      count: document.querySelectorAll('#previewStage [data-kind="megyei"]').length,
    };
  });
  assert(mgInline.visible && mgInline.countyVal === 'Pest' && mgInline.count === 2, `Megyei inline opciók hibásak: ${JSON.stringify(mgInline)}`);

  for (let qi = 0; qi < 3; qi++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelectorAll('#previewStage [data-kind="megyei"]')[0];
      const el = t.querySelector('[data-vk-choice="${qi}"][data-ans="1"]');
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  for (let ti = 0; ti < 3; ti++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelectorAll('#previewStage [data-kind="megyei"]')[1];
      const svg = t.querySelector('svg');
      const card = t.querySelector('[data-vk-target="${ti}"]');
      svg.scrollIntoView({ block: 'center' });
      const p = svg.createSVGPoint();
      p.x = Number(card.dataset.x);
      p.y = Number(card.dataset.y);
      const sp = p.matrixTransform(svg.getScreenCTM());
      return { x: sp.x, y: sp.y };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  const mgDone = await cdp.eval(() => ({
    statuses: [...document.querySelectorAll('#previewStage [data-kind="megyei"]')].map((t) => t.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    mgDone.statuses.every((s) => s === 'ok') && mgDone.prog?.includes('Minden kész (2/2)'),
    `Megyei vaktérkép interaktív kitöltés hibás: ${JSON.stringify(mgDone)}`
  );

  // 15) Anatómia (Névválasztós + Mutasd meg! Szív témakörön, inline #anMode/#anTopic)
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['anatomia', 'anatomia'], l: 1, a: 0, at: 'sziv' }))}`,
  });
  await Bun.sleep(700);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);

  const anInline = await cdp.eval(() => {
    const m = document.getElementById('anMode');
    const t = document.getElementById('anTopic');
    return {
      visible: Boolean(m && m.offsetParent !== null && t && t.offsetParent !== null),
      topicVal: t?.value,
      count: document.querySelectorAll('#previewStage [data-kind="anatomia"]').length,
    };
  });
  assert(anInline.visible && anInline.topicVal === 'sziv' && anInline.count === 2, `Anatómia inline opciók hibásak: ${JSON.stringify(anInline)}`);

  for (let qi = 0; qi < 3; qi++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelectorAll('#previewStage [data-kind="anatomia"]')[0];
      const el = t.querySelector('[data-vk-choice="${qi}"][data-ans="1"]');
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  for (let ti = 0; ti < 3; ti++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelectorAll('#previewStage [data-kind="anatomia"]')[1];
      const svg = t.querySelector('svg');
      const card = t.querySelector('[data-vk-target="${ti}"]');
      svg.scrollIntoView({ block: 'center' });
      const p = svg.createSVGPoint();
      p.x = Number(card.dataset.x);
      p.y = Number(card.dataset.y);
      const sp = p.matrixTransform(svg.getScreenCTM());
      return { x: sp.x, y: sp.y };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  const anDone = await cdp.eval(() => ({
    statuses: [...document.querySelectorAll('#previewStage [data-kind="anatomia"]')].map((t) => t.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    anDone.statuses.every((s) => s === 'ok') && anDone.prog?.includes('Minden kész (2/2)'),
    `Anatómia interaktív kitöltés hibás: ${JSON.stringify(anDone)}`
  );

  // 16) Táj és vízrajz, Európa, Európa táj és vízrajz, Budapest vaktérképek (választós + poligon-zónás holvan kattintás + inline opciók)
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['termeszet', 'europa', 'europa-termeszet', 'budapest'], l: 1, a: 0, tm: 'holvan', em: 'holvan', etm: 'holvan', bm: 'holvan' }))}`,
  });
  await Bun.sleep(700);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);

  const map3Inline = await cdp.eval(() => ({
    tn: Boolean(document.getElementById('tnMode') && document.getElementById('tnLayer')),
    eu: Boolean(document.getElementById('euMode')),
    et: Boolean(document.getElementById('etMode')),
    bp: Boolean(document.getElementById('bpMode')),
  }));
  assert(map3Inline.tn && map3Inline.eu && map3Inline.et && map3Inline.bp, `Új vaktérkép inline opciók hiányoznak: ${JSON.stringify(map3Inline)}`);

  for (const kind of ['termeszet', 'europa', 'europa-termeszet', 'budapest']) {
    for (let ti = 0; ti < 3; ti++) {
      const pt = await cdp.eval(`() => {
        const t = document.querySelector('#previewStage [data-kind="${kind}"]');
        const svg = t.querySelector('svg');
        const card = t.querySelector('[data-vk-target="${ti}"]');
        svg.scrollIntoView({ block: 'center' });
        const p = svg.createSVGPoint();
        p.x = Number(card.dataset.x);
        p.y = Number(card.dataset.y);
        const sp = p.matrixTransform(svg.getScreenCTM());
        return { x: sp.x, y: sp.y };
      }`);
      await cdp.mouseClick(pt.x, pt.y);
    }
  }
  const map3Done = await cdp.eval(() => ({
    statuses: ['termeszet', 'europa', 'europa-termeszet', 'budapest'].map((k) => document.querySelector(`#previewStage [data-kind="${k}"]`)?.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    map3Done.statuses.every((s) => s === 'ok') && map3Done.prog?.includes('Minden kész (4/4)'),
    `Új vaktérképek interaktív kitöltése hibás: ${JSON.stringify(map3Done)}`
  );

  // Választós módok is működnek mind a 4 típusnál
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['termeszet', 'europa', 'europa-termeszet', 'budapest'], l: 1, a: 0, tm: 'vizrajz', em: 'fovaros', etm: 'domborzat', bm: 'hidak' }))}`,
  });
  await Bun.sleep(600);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);
  for (const kind of ['termeszet', 'europa', 'europa-termeszet', 'budapest']) {
    for (let qi = 0; qi < 3; qi++) {
      const pt = await cdp.eval(`() => {
        const t = document.querySelector('#previewStage [data-kind="${kind}"]');
        const el = t.querySelector('[data-vk-choice="${qi}"][data-ans="1"]');
        el.scrollIntoView({ block: 'center' });
        const r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      }`);
      await cdp.mouseClick(pt.x, pt.y);
    }
  }
  const map3ChoiceDone = await cdp.eval(() => ({
    statuses: ['termeszet', 'europa', 'europa-termeszet', 'budapest'].map((k) => document.querySelector(`#previewStage [data-kind="${k}"]`)?.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    map3ChoiceDone.statuses.every((s) => s === 'ok') && map3ChoiceDone.prog?.includes('Minden kész (4/4)'),
    `Új vaktérképek választós módja hibás: ${JSON.stringify(map3ChoiceDone)}`
  );

  // 17) További kontinensek (Afrika, Ázsia, Észak-Amerika, Dél-Amerika, Óceánia) és az USA államai (holvan + választós)
  const regionKinds = ['afrika', 'azsia', 'eszak-amerika', 'del-amerika', 'oceania', 'usa'];
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: regionKinds, l: 1, a: 0, afm: 'holvan', asm: 'holvan', nam: 'holvan', sam: 'holvan', ocm: 'holvan', usm: 'holvan' }))}`,
  });
  await Bun.sleep(900);
  await cdp.eval(() => {
    const ink = document.getElementById('inkBtn');
    if (ink && ink.getAttribute('aria-pressed') !== 'true') ink.click();
  });
  await Bun.sleep(150);
  const regInline = await cdp.eval(() => ['afMode', 'asMode', 'naMode', 'saMode', 'ocMode', 'usMode'].every((id) => Boolean(document.getElementById(id))));
  assert(regInline, 'Kontinens / USA inline játékmód-választók hiányoznak');

  for (const kind of regionKinds) {
    for (let ti = 0; ti < 3; ti++) {
      const pt = await cdp.eval(`() => {
        const t = document.querySelector('#previewStage [data-kind="${kind}"]');
        const svg = t.querySelector('svg');
        const card = t.querySelector('[data-vk-target="${ti}"]');
        svg.scrollIntoView({ block: 'center' });
        const p = svg.createSVGPoint();
        p.x = Number(card.dataset.x);
        p.y = Number(card.dataset.y);
        const sp = p.matrixTransform(svg.getScreenCTM());
        return { x: sp.x, y: sp.y };
      }`);
      await cdp.mouseClick(pt.x, pt.y);
    }
  }
  const regDone = await cdp.eval(`() => ({
    statuses: ${JSON.stringify(regionKinds)}.map((k) => document.querySelector('#previewStage [data-kind="' + k + '"]')?.dataset.taskStatus),
    prog: document.getElementById('workProgText')?.textContent,
  })`);
  assert(
    regDone.statuses.every((s) => s === 'ok') && regDone.prog?.includes('Minden kész (6/6)'),
    `Kontinensek/USA holvan kitöltés hibás: ${JSON.stringify(regDone)}`
  );

  // 18) Teljes tanár → diák → tanár (?s=...&m=lap → megoldás → ?s=...&w=...) körút
  // Megnyitunk egy osztály-linket az alap feladatokkal + sudokut + europa-termeszetet is tartalmazva
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['szamkereso', 'labirintus', 'europa-termeszet', 'sudoku-4'], l: 1, a: 1, etm: 'domborzat' }))}`,
  });
  await Bun.sleep(700);
  const classLink = await cdp.eval(async () => {
    let out = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (txt) => { out = txt; } },
    });
    document.getElementById('copyStudentLink')?.click();
    await new Promise((r) => setTimeout(r, 80));
    return out;
  });
  assert(classLink.includes('m=lap') && classLink.includes('?s='), `Osztály-link hibás: ${classLink}`);

  await cdp.send('Page.navigate', { url: classLink });
  await Bun.sleep(700);

  // Diák nevének beírása
  await cdp.eval(() => {
    const inp = document.querySelector('#previewStage input[data-head="name"]');
    inp.value = 'Teszt Diák';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  });

  // a) Számkereső első célpontjának kijelölése egérrel
  const szSpan = await cdp.eval(() => {
    const t = document.querySelector('#previewStage .page:not(.page--answer) [data-kind="szamkereso"]');
    const word = t.querySelector('[data-target]')?.dataset.target;
    const grid = new Map();
    let maxR = 0, maxC = 0;
    for (const txt of t.querySelectorAll('text[data-cell]')) {
      const [r, c] = txt.dataset.cell.split(',').map(Number);
      maxR = Math.max(maxR, r); maxC = Math.max(maxC, c);
      grid.set(txt.dataset.cell, txt.textContent);
    }
    const dirs = [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]];
    for (let r = 0; r <= maxR; r++) {
      for (let c = 0; c <= maxC; c++) {
        for (const [dr, dc] of dirs) {
          let s = '';
          for (let i = 0; i < word.length; i++) s += grid.get(`${r + dr * i},${c + dc * i}`) || '';
          if (s === word) {
            const a = t.querySelector(`rect[data-cell="${r},${c}"]`);
            const b = t.querySelector(`rect[data-cell="${r + dr * (word.length - 1)},${c + dc * (word.length - 1)}"]`);
            a.scrollIntoView({ block: 'center' });
            const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
            return { ax: ra.left + ra.width / 2, ay: ra.top + ra.height / 2, bx: rb.left + rb.width / 2, by: rb.top + rb.height / 2 };
          }
        }
      }
    }
    return null;
  });
  assert(szSpan, 'Nem található cél-koordináta a számkeresőben');
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: szSpan.ax, y: szSpan.ay });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: szSpan.ax, y: szSpan.ay, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: szSpan.bx, y: szSpan.by });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: szSpan.bx, y: szSpan.by, button: 'left', clickCount: 1 });

  // b) Labirintus: indulás a (0,0) cellából
  const labPt = await cdp.eval(() => {
    const svg = document.querySelector('#previewStage .page:not(.page--answer) [data-kind="labirintus"] svg');
    svg.scrollIntoView({ block: 'start' });
    const cs = Number(svg.dataset.cs), ox = Number(svg.dataset.ox), oy = Number(svg.dataset.oy);
    const toScreen = (x, y) => {
      const p = svg.createSVGPoint();
      p.x = x; p.y = y;
      return p.matrixTransform(svg.getScreenCTM());
    };
    const sp1 = toScreen(ox + cs * 0.5, oy + cs * 0.5);
    const sp2 = toScreen(ox + cs * 0.85, oy + cs * 0.5);
    return { x1: sp1.x, y1: sp1.y, x2: sp2.x, y2: sp2.y };
  });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: labPt.x1, y: labPt.y1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: labPt.x1, y: labPt.y1, button: 'left', clickCount: 1 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: labPt.x2, y: labPt.y2 });
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: labPt.x2, y: labPt.y2, button: 'left', clickCount: 1 });

  // c) Európa táj és vízrajz kitöltése
  for (let qi = 0; qi < 3; qi++) {
    const pt = await cdp.eval(`() => {
      const t = document.querySelector('#previewStage .page:not(.page--answer) [data-kind="europa-termeszet"]');
      const el = t.querySelector('[data-vk-choice="${qi}"][data-ans="1"]');
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }`);
    await cdp.mouseClick(pt.x, pt.y);
  }

  // d) 4×4 sudoku első üres cellájába szám beírása
  const suPt = await centerOf('[data-kind="sudoku"] rect[data-cell]:not([data-given="1"])');
  await cdp.mouseClick(suPt.x, suPt.y);
  await cdp.keyChar('1');
  await cdp.keyCode('Enter', 'Enter', 13);

  // Megoldás-link generálása, majd localStorage törlése (mintha másik tanári gépen nyitnánk meg)
  const { workLink, studentCheck } = await cdp.eval(async () => {
    let out = '';
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async (txt) => { out = txt; } },
    });
    const st = {
      szFound: document.querySelectorAll('#previewStage .page:not(.page--answer) [data-kind="szamkereso"] [data-mark-found="1"]').length,
      labPts: document.querySelector('#previewStage .page:not(.page--answer) [data-kind="labirintus"] polyline[data-trace="1"]')?.getAttribute('points') || '',
      euStatus: document.querySelector('#previewStage .page:not(.page--answer) [data-kind="europa-termeszet"]')?.dataset.taskStatus || '',
      sudokuUser: document.querySelector('#previewStage .page:not(.page--answer) [data-kind="sudoku"] text[data-user="1"]')?.textContent || '',
      prog: document.getElementById('workProgText')?.textContent || '',
    };
    document.getElementById('copyWorkLinkBtn')?.click();
    await new Promise((r) => setTimeout(r, 80));
    localStorage.clear();
    return { workLink: out, studentCheck: st };
  });
  assert(workLink.includes('&w=c'), `Megoldás-link nem tömörített (&w=c) tokent használ: ${workLink}`);

  await cdp.send('Page.navigate', { url: workLink });
  await Bun.sleep(750);
  const teacherReview = await cdp.eval(() => {
    const q = (sel) => document.querySelector(`#previewStage .page:not(.page--answer) ${sel}`);
    const qa = (sel) => document.querySelectorAll(`#previewStage .page:not(.page--answer) ${sel}`);
    const pAns = document.querySelector('#previewStage .page--answer');
    return {
      hasAnswerPage: Boolean(pAns),
      headName: q('[data-head="name"]')?.value || '',
      szFound: qa('[data-kind="szamkereso"] [data-mark-found="1"]').length,
      szStrike: qa('[data-kind="szamkereso"] [data-mark-strike="1"]').length,
      labTrace: Boolean(q('[data-kind="labirintus"] polyline[data-trace="1"]')?.getAttribute('points')),
      euStatus: q('[data-kind="europa-termeszet"]')?.dataset.taskStatus || '',
      sudokuUser: q('[data-kind="sudoku"] text[data-user="1"]')?.textContent || '',
      reviewVisible: !document.getElementById('reviewBar')?.hidden,
      reviewWho: document.getElementById('reviewWho')?.textContent || '',
      reviewScore: document.getElementById('reviewScore')?.textContent || '',
      reviewChips: document.querySelectorAll('#reviewChips .reviewchip').length,
    };
  });
  assert(
    teacherReview.hasAnswerPage &&
    teacherReview.headName === 'Teszt Diák' &&
    teacherReview.szFound === 1 &&
    teacherReview.szStrike === 1 &&
    teacherReview.labTrace &&
    teacherReview.euStatus === 'ok' &&
    teacherReview.sudokuUser === '1' &&
    teacherReview.reviewVisible &&
    teacherReview.reviewWho.includes('Teszt Diák') &&
    teacherReview.reviewChips === 4,
    `Tanári Megoldás-link visszatöltése hiányos: ${JSON.stringify({ studentCheck, teacherReview })}`
  );

  // 19) Kicsinyítés 100% alá + osztályszintű több diák JSON összesítő + név nélküli beadás jelzés
  const zoomCheck = await cdp.eval(() => {
    const out = document.getElementById('zoomOut');
    const fit = document.getElementById('zoomFit');
    const beforeDisabled = out.disabled;
    out.click();
    out.click();
    const downLbl = document.getElementById('zoomLabel')?.textContent;
    const fitShown = !fit.hidden;
    fit.click();
    const resetLbl = document.getElementById('zoomLabel')?.textContent;
    return { beforeDisabled, downLbl, fitShown, resetLbl, stillEnabled: !out.disabled };
  });
  assert(
    !zoomCheck.beforeDisabled && zoomCheck.downLbl === '60%' && zoomCheck.fitShown && zoomCheck.resetLbl === '100%' && zoomCheck.stillEnabled,
    `100% alatti kicsinyítés hibás: ${JSON.stringify(zoomCheck)}`
  );

  // Több diák JSON betöltése az osztály-összesítőbe
  await cdp.eval(() => {
    const s = encodeURIComponent(JSON.stringify({ i: ['kodolt'], a: 1 }));
    const f1 = new File([JSON.stringify({ app: 'agytornasz', kind: 'work', v: 1, savedAt: '2026-12-29', state: JSON.stringify({ i: ['kodolt'], a: 1 }), head: { name: 'Anna', group: '3.a', date: '2026-12-29' }, inter: { 'kodolt-0-0': ['M'] } })], 'anna.json', { type: 'application/json' });
    const f2 = new File([JSON.stringify({ app: 'agytornasz', kind: 'work', v: 1, savedAt: '2026-12-29', state: JSON.stringify({ i: ['kodolt'], a: 1 }), head: { name: 'Béla', group: '3.a', date: '2026-12-29' }, inter: { 'kodolt-0-0': [] } })], 'bela.json', { type: 'application/json' });
    void s;
    const dt = new DataTransfer();
    dt.items.add(f1);
    dt.items.add(f2);
    const inp = document.getElementById('importSetsFile');
    inp.dataset.mode = 'batch';
    inp.files = dt.files;
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await Bun.sleep(600);
  const batchRes = await cdp.eval(() => ({
    shown: !document.getElementById('classReviewBar')?.hidden,
    stats: document.getElementById('classSummaryStats')?.textContent || '',
    rows: document.querySelectorAll('#classTableWrap tbody tr').length,
    csvBtn: Boolean(document.getElementById('classCsvBtn')),
  }));
  assert(
    batchRes.shown && batchRes.stats.includes('2 tanuló') && batchRes.rows === 2 && batchRes.csvBtn,
    `Osztály-összesítő hibás: ${JSON.stringify(batchRes)}`
  );
  await cdp.eval(() => {
    document.querySelector('[data-open-batch="1"]')?.click();
  });
  await Bun.sleep(250);
  const openedSecond = await cdp.eval(() => document.getElementById('reviewWho')?.textContent || '');
  assert(openedSecond.includes('Béla'), `Második diák megnyitása az összesítőből hibás: ${openedSecond}`);

  // Diák név nélküli beadás figyelmeztetése
  await cdp.send('Page.navigate', { url: classLink });
  await Bun.sleep(600);
  const nameGuard = await cdp.eval(async () => {
    const btn = document.getElementById('copyWorkLinkBtn');
    btn.click();
    await new Promise((r) => setTimeout(r, 40));
    return {
      btnText: btn.textContent,
      missingCls: document.querySelector('#previewStage input[data-head="name"]')?.classList.contains('is-missing'),
    };
  });
  assert(nameGuard.btnText === 'Írd be a neved!' && nameGuard.missingCls, `Üres diák-név figyelmeztetés hibás: ${JSON.stringify(nameGuard)}`);

  // 20) Papírhajtogatás (50. feladattípus): valódi egérkattintás a helyes lyukakra + státusz
  await cdp.send('Page.navigate', {
    url: `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${encodeURIComponent(JSON.stringify({ i: ['hajtogatas'], l: 1, a: 0 }))}&m=lap`,
  });
  await Bun.sleep(600);
  const foldCount = await cdp.eval(() => document.querySelectorAll('#previewStage [data-kind="hajtogatas"] [data-fold-cell][data-ans="1"]').length);
  assert(foldCount >= 4, `Papírhajtogatás kevés helyes lyukat adott: ${foldCount}`);
  for (let fi = 0; fi < foldCount; fi++) {
    const pt = await cdp.eval(`() => {
      const el = document.querySelectorAll('#previewStage [data-kind="hajtogatas"] [data-fold-cell][data-ans="1"]')[${fi}];
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      const hit = document.elementFromPoint(x, y);
      return { x, y, hitTag: hit?.tagName, hitCell: hit?.dataset?.foldCell || hit?.className?.baseVal || hit?.className || '' };
    }`);
    assert(pt.hitCell && pt.hitCell.includes(','), `Papírhajtogatás elementFromPoint elakadt: ${JSON.stringify(pt)}`);
    await cdp.mouseClick(pt.x, pt.y);
  }
  const foldDone = await cdp.eval(() => ({
    marks: document.querySelectorAll('#previewStage [data-kind="hajtogatas"] [data-fold-mark]').length,
    status: document.querySelector('#previewStage [data-kind="hajtogatas"]')?.dataset.taskStatus,
    prog: document.getElementById('workProgText')?.textContent,
  }));
  assert(
    foldDone.marks === foldCount && foldDone.status === 'ok' && foldDone.prog?.includes('Minden kész (1/1)'),
    `Papírhajtogatás kitöltés hibás: ${JSON.stringify(foldDone)}`
  );

  ws.close();
  console.log('UI füstteszt rendben (50 feladattípus, QR, helyi mentés, kitöltött nyomtatás, tanár-diák linkes körút, kicsinyítés, osztály CSV, papírhajtogatás).');
} finally {
  try { browser?.kill(); } catch {}
  try { preview.kill(); } catch {}
  await Bun.sleep(150);
  try { rmSync(userDir, { recursive: true, force: true }); } catch {}
}
