// Waiting clip in the UI: muted looping Tesla coil segment while idle and while the router decides.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser } from './helpers/browser.mjs';
import { catalog, startApp } from './helpers/http.mjs';

const wait = catalog.wait_clip;
const YT_ORIGIN = 'https://www.youtube-nocookie.com';
let app;
let browser;

before(async () => {
  app = await startApp(undefined, { withUi: true });
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await app?.close();
});

async function freshPage() {
  const page = await browser.newPage();
  await page.goto(`${app.base}/`);
  await page.waitFor('!document.getElementById("gonder").disabled');
  return page;
}
const waitSrc = (page) => page.eval('document.getElementById("bekleme-oynatici")?.getAttribute("src") ?? null');
const waitRendered = (page) => page.eval(`(() => {
  const el = document.getElementById('bekleme-oynatici');
  if (!el) return false;
  for (let n = el; n; n = n.parentElement) if (n.hidden || getComputedStyle(n).display === 'none') return false;
  return el.getBoundingClientRect().height > 0;
})()`);

function assertWaitEmbed(src) {
  assert.ok(src, 'bekleme iframe src boş');
  const url = new URL(src);
  assert.equal(url.origin, YT_ORIGIN);
  assert.equal(url.pathname, `/embed/${wait.video_id}`);
  assert.equal(url.searchParams.get('start'), String(wait.start_s));
  assert.equal(url.searchParams.get('end'), String(wait.end_s));
  assert.equal(url.searchParams.get('autoplay'), '1');
  assert.equal(url.searchParams.get('mute'), '1');
  assert.equal(url.searchParams.get('enablejsapi'), '1');
}

test('açılışta (boşta) bekleme klibi sessiz, otomatik ve görünür gömülür', async () => {
  const page = await freshPage();
  assert.equal(await waitRendered(page), true);
  assertWaitEmbed(await waitSrc(page));
  await page.close();
});

test('yönlendirici karar verirken bekleme klibi görünür kalır ve src değişmez', async () => {
  const page = await freshPage();
  const idleSrc = await waitSrc(page);
  const paused = [];
  await page.intercept('*/api/route', (p) => paused.push(p.requestId));
  await page.eval(`(() => { document.getElementById('soru').value = 'Sigorta neden atar?'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("bekleme").hidden');
  while (!paused.length) await new Promise((r) => setTimeout(r, 10));

  assert.equal(await waitRendered(page), true);
  assert.equal(await waitSrc(page), idleSrc);
  assertWaitEmbed(await waitSrc(page));

  await page.call('Fetch.continueRequest', { requestId: paused[0] });
  await page.stopIntercept();
  await page.close();
});

test('cevap gelince bekleme klibi durur ve gizlenir', async () => {
  const page = await freshPage();
  assert.equal(await waitRendered(page), true, 'cevaptan önce bekleme klibi görünür olmalı');
  await page.eval(`(() => { document.getElementById('soru').value = 'Sigorta neden atar?'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("klip").hidden');

  assert.equal(await waitRendered(page), false);
  const src = await page.eval('document.getElementById("bekleme-oynatici")?.getAttribute("src") ?? ""');
  assert.ok(src === '' || src === 'about:blank', `bekleme src durmadı: ${src}`);
  await page.close();
});

test('bekleme klibi bitince aynı klip döngüyle yeniden başlar, cevap akışı tetiklenmez', async () => {
  const page = await freshPage();
  assert.equal(await page.eval('document.getElementById("bekleme-oynatici") !== null'), true, 'bekleme oynatıcısı sayfada olmalı');
  const idleSrc = await waitSrc(page);
  const counter = () => page.eval('Number(document.getElementById("bekleme-oynatici")?.getAttribute("data-dongu") ?? 0)');
  const ended = `window.dispatchEvent(new MessageEvent('message', { origin: '${YT_ORIGIN}', data: '{"event":"onStateChange","info":0}', source: document.getElementById('bekleme-oynatici').contentWindow }))`;
  const before = await counter();

  await page.eval(ended);
  await page.waitFor('Number(document.getElementById("bekleme-oynatici")?.getAttribute("data-dongu") ?? 0) === ' + (before + 1));
  assert.equal(await counter(), before + 1);
  assert.equal(await waitSrc(page), idleSrc);
  assertWaitEmbed(await waitSrc(page));
  assert.equal(await page.eval('document.getElementById("klip").hidden'), true);

  await page.eval(ended);
  await page.waitFor('Number(document.getElementById("bekleme-oynatici")?.getAttribute("data-dongu") ?? 0) === ' + (before + 2));
  assert.equal(await page.eval('document.getElementById("klip").hidden'), true);
  await page.close();
});
