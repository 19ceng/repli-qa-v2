// Minimal Chrome DevTools Protocol client over Node's built-in WebSocket: a real headless browser,
// no npm dependency. Set CHROME_PATH to choose the binary. Without a browser the suite fails (never skips).
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import { join } from 'node:path';

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ];
  const pw = join(homedir(), '.cache', 'ms-playwright');
  if (existsSync(pw)) {
    for (const d of readdirSync(pw).filter((n) => n.startsWith('chromium-')).sort().reverse()) {
      candidates.push(join(pw, d, 'chrome-linux', 'chrome'), join(pw, d, 'chrome-linux64', 'chrome'));
    }
  }
  const found = candidates.find((p) => p && existsSync(p));
  if (!found) throw new Error('Tarayıcı bulunamadı: CHROME_PATH ile Chromium/Chrome yolunu ver.');
  return found;
}

export async function launchBrowser() {
  const profile = mkdtempSync(join(tmpdir(), 'kisa-devre-chrome-'));
  const proc = spawn(
    findChrome(),
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
      '--no-default-browser-check', '--disable-gpu', '--mute-audio', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  const wsUrl = await new Promise((resolve, reject) => {
    let err = '';
    const timer = setTimeout(() => reject(new Error(`tarayıcı başlamadı: ${err}`)), 15000);
    proc.stderr.on('data', (d) => {
      err += d;
      const m = err.match(/DevTools listening on (ws:\/\/\S+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    });
    proc.on('exit', (code) => reject(new Error(`tarayıcı çıktı (${code}): ${err}`)));
  });

  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let nextId = 1;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(`${msg.error.message}`));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });

  async function newPage({ width = 1280, height = 900, reducedMotion = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
    const call = (method, params) => send(method, params, sessionId);
    const problems = [];
    let onPaused = null;
    listeners.add((msg) => {
      if (msg.sessionId !== sessionId) return;
      if (msg.method === 'Runtime.exceptionThrown') problems.push(msg.params.exceptionDetails.exception?.description ?? 'exception');
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error' && !/youtube/.test(msg.params.entry.url ?? '') && !/ERR_BLOCKED_BY_CLIENT/.test(msg.params.entry.text)) {
        problems.push(`${msg.params.entry.text} ${msg.params.entry.url ?? ''}`.trim());
      }
      if (msg.method === 'Fetch.requestPaused') onPaused?.(msg.params);
    });
    await call('Runtime.enable');
    await call('Log.enable');
    await call('Network.enable');
    // Keep tests offline and deterministic: the YouTube player itself is never loaded.
    await call('Network.setBlockedURLs', { urls: ['*youtube*', '*ytimg*', '*googlevideo*'] });
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }] });

    const page = {
      problems,
      call,
      async goto(url) {
        await call('Page.enable');
        await call('Page.navigate', { url });
        await page.waitFor('document.readyState === "complete"');
      },
      async eval(expression) {
        const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(`sayfada hata: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
        return r.result.value;
      },
      async waitFor(expression, timeout = 5000) {
        const until = Date.now() + timeout;
        while (Date.now() < until) {
          if (await page.eval(`Boolean(${expression})`)) return;
          await new Promise((r) => setTimeout(r, 25));
        }
        throw new Error(`beklenen durum gelmedi: ${expression}`);
      },
      async type(text) {
        await call('Input.insertText', { text });
      },
      async key(key, code = key, keyCode = { Enter: 13, Tab: 9, Escape: 27 }[key] ?? 0, shift = false) {
        const base = { key, code, windowsVirtualKeyCode: keyCode, modifiers: shift ? 8 : 0 };
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
        if (key === 'Enter') await call('Input.dispatchKeyEvent', { type: 'char', ...base, text: '\r' });
        await call('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
      },
      /** Pause requests matching the pattern; handler(params) decides with page.call('Fetch.*'). */
      async intercept(urlPattern, handler) {
        onPaused = handler;
        await call('Fetch.enable', { patterns: [{ urlPattern }] });
      },
      async stopIntercept() {
        onPaused = null;
        await call('Fetch.disable');
      },
      close: () => send('Target.closeTarget', { targetId }),
    };
    return page;
  }

  async function close() {
    try {
      await send('Browser.close');
    } catch {}
    ws.close();
    await new Promise((resolve) => (proc.exitCode !== null ? resolve() : proc.once('exit', resolve)));
    rmSync(profile, { recursive: true, force: true });
  }

  return { newPage, close };
}
