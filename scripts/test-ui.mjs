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
    i: ['kodolt', 'jelkod', 'nonogram', 'forgatas', 'kakukk', 'arnyek', 'kulonbseg', 'buvos', 'nyomozas', 'terkep', 'szinminta', 'tukor-kep'],
    a: 0,
  }));
  const url = `http://127.0.0.1:${PREVIEW_PORT}/muhely/?s=${stateParam}`;
  await cdp.send('Page.navigate', { url });
  await Bun.sleep(900);

  // 1) QR-kód, elrendezés (2 fejléc, nincs gap az oldalsáv fölött) és Rajz mód bekapcsolása
  const layout = await cdp.eval(() => {
    const top = document.querySelector('.topbar--app')?.getBoundingClientRect();
    const panel = document.querySelector('.panel--app')?.getBoundingClientRect();
    const bar = document.querySelector('.sheetbar')?.getBoundingClientRect();
    return {
      panelGap: panel && top ? Math.round(panel.top - top.bottom) : -1,
      barGap: bar && top ? Math.round(bar.top - top.bottom) : -1,
      barH: bar ? Math.round(bar.height) : -1,
      hasThirdBar: Boolean(document.querySelector('.preview__bar')),
      hasQr: Boolean(document.querySelector('#previewStage .sheet-foot--qr .sheet-qr__svg')),
    };
  });
  assert(layout.panelGap === 0, `rés az oldalsáv fölött: ${layout.panelGap}px`);
  assert(layout.barGap === 0 && !layout.hasThirdBar && layout.barH <= 64, `fejléc-elrendezés hibás: ${JSON.stringify(layout)}`);
  assert(layout.hasQr, 'hiányzik a QR-kód a lap láblécéből');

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

  // 4) Jelkód gépelés
  const jPt = await centerOf('[data-kind="jelkod"] [data-jblank]');
  await cdp.mouseClick(jPt.x, jPt.y);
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

  ws.close();
  console.log('UI füstteszt rendben (12 feladattípus, QR, helyi mentés, kitöltött nyomtatás, tanulói mód).');
} finally {
  try { browser?.kill(); } catch {}
  try { preview.kill(); } catch {}
  await Bun.sleep(150);
  try { rmSync(userDir, { recursive: true, force: true }); } catch {}
}
