// Web UI in a real headless browser against the real app server (YouTube requests are blocked).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser } from '../helpers/browser.mjs';
import { catalog, startApp } from '../helpers/http.mjs';

const byId = new Map(catalog.clips.map((c) => [c.clip_id, c]));
const browseIds = catalog.clips.filter((c) => c.clip_id !== catalog.fallback_clip_id).map((c) => c.clip_id);
let app;
let browser;
let page;

before(async () => {
  app = await startApp(undefined, { withUi: true });
  browser = await launchBrowser();
  page = await browser.newPage();
  await page.goto(`${app.base}/`);
  await page.waitFor('!document.getElementById("gonder").disabled');
});
after(async () => {
  await browser?.close();
  await app?.close();
});

async function askVia(query) {
  await page.eval(`(() => { const i = document.getElementById('soru'); i.value = ${JSON.stringify(query)}; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("klip").hidden || !document.getElementById("hata").hidden');
}
const text = (id) => page.eval(`document.getElementById(${JSON.stringify(id)}).textContent`);
const hidden = (id) => page.eval(`document.getElementById(${JSON.stringify(id)}).hidden`);
const iframeSrc = () => page.eval('document.getElementById("oynatici").getAttribute("src")');

test('başlangıç: örnek sorular, boş sonuç, konsolda hata yok', async () => {
  assert.equal(await page.eval('document.querySelectorAll("#ornekler button").length'), 4);
  assert.equal(await hidden('klip'), true);
  assert.equal(await hidden('hata'), true);
  assert.equal(await hidden('bos'), false);
  assert.deepEqual(page.problems, []);
});

test('anahtar kelime sorusu: doğru klip, aralıkla gömülü, kaynak bağlantısı, katman ve süre', async () => {
  await askVia('Kondansatörü ters bağlarsam ne olur?');
  const clip = byId.get('E03');
  assert.equal(await text('klip-baslik'), clip.title);
  const src = new URL(await iframeSrc());
  assert.equal(src.origin, 'https://www.youtube-nocookie.com');
  assert.equal(src.pathname, `/embed/${clip.video_id}`);
  assert.equal(src.searchParams.get('start'), String(clip.start_s));
  assert.equal(src.searchParams.get('end'), String(clip.end_s));
  assert.equal(await page.eval('document.getElementById("kaynak").href'), clip.source_url);
  assert.match(await text('kaynak'), new RegExp(clip.channel));
  assert.match(await text('kaynak'), new RegExp(clip.source_title.slice(0, 12).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  assert.equal(await text('katman'), 'anahtar kelime kuralı');
  assert.match(await text('sure'), /^\d+(,\d)? ms$/);
  assert.equal(await page.eval('document.getElementById("transkript")'), null);
  assert.equal(await hidden('uyari-bandi'), true);
  assert.equal(await hidden('sonraki'), true);
});

test('tehlikeli soru: önce uyarı, video bitince güvenlik klibi', async () => {
  await askVia('prize çatal sokarsam ne olur');
  assert.equal(await text('klip-baslik'), byId.get('U01').title);
  assert.equal(await hidden('uyari-bandi'), false);
  assert.equal(await hidden('sonraki'), false);
  assert.equal(await text('sonraki-baslik'), byId.get('G01').title);

  // A message from another origin must not advance the player.
  await page.eval(`window.dispatchEvent(new MessageEvent('message', { origin: 'https://kotu.example', data: '{"event":"onStateChange","info":0}' }))`);
  assert.equal(await text('klip-baslik'), byId.get('U01').title);

  await page.eval(`window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube-nocookie.com', data: '{"event":"onStateChange","info":0}' }))`);
  await page.waitFor(`document.getElementById("klip-baslik").textContent === ${JSON.stringify(byId.get('G01').title)}`);
  assert.equal(new URL(await iframeSrc()).pathname, `/embed/${byId.get('G01').video_id}`);
  assert.equal(await hidden('sonraki'), true);
  assert.equal(await hidden('uyari-bandi'), true);
});

test('güvenlik klibine düğmeyle de geçilir', async () => {
  await askVia('Elektrik çarparsa vücuda ne olur?');
  assert.equal(await text('klip-baslik'), byId.get('U02').title);
  await page.eval('document.getElementById("sonrakine-gec").click()');
  assert.equal(await text('klip-baslik'), byId.get('G01').title);
});

test('konu dışı soru: reddetme klibi oynar, yedek bandı çıkmaz', async () => {
  await askVia('pizza tarifi verir misin');
  assert.equal(await text('klip-baslik'), catalog.attack_clip.title);
  assert.equal(await hidden('yedek-bandi'), true);
  assert.equal(await text('katman'), 'koruma süzgeci');
});

test('boş soru: istek atılmaz, alanın altında hata', async () => {
  const before = await page.eval('performance.getEntriesByType("resource").filter(e => e.name.endsWith("/api/route")).length');
  await page.eval(`(() => { document.getElementById('soru').value = '   '; document.getElementById('gonder').click(); })()`);
  assert.equal(await hidden('soru-hata'), false);
  assert.equal(await text('soru-hata'), 'Önce bir soru yaz.');
  assert.equal(await page.eval('document.getElementById("soru").getAttribute("aria-invalid")'), 'true');
  const afterCount = await page.eval('performance.getEntriesByType("resource").filter(e => e.name.endsWith("/api/route")).length');
  assert.equal(afterCount, before);
});

test('bekleme döngüsü: istek sürerken görünür, düğme kilitli', async () => {
  const paused = [];
  await page.intercept('*/api/route', (p) => paused.push(p.requestId));
  await page.eval(`(() => { document.getElementById('soru').value = 'Sigorta neden atar?'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("bekleme").hidden');
  assert.equal(await page.eval('document.getElementById("sonuc").getAttribute("aria-busy")'), 'true');
  assert.equal(await page.eval('document.getElementById("gonder").disabled'), true);
  while (!paused.length) await new Promise((r) => setTimeout(r, 10));
  await page.call('Fetch.continueRequest', { requestId: paused[0] });
  await page.stopIntercept();
  await page.waitFor('!document.getElementById("klip").hidden');
  assert.equal(await text('klip-baslik'), byId.get('E09').title);
  assert.equal(await hidden('bekleme'), true);
  assert.equal(await page.eval('document.getElementById("gonder").disabled'), false);
});

test('ağ hatası: hata durumu ve "Tekrar dene" aynı soruyu yeniden sorar', async () => {
  await page.intercept('*/api/route', (p) => page.call('Fetch.failRequest', { requestId: p.requestId, errorReason: 'InternetDisconnected' }));
  await askVia('Uzatma kablosu neden ısınır?');
  assert.equal(await hidden('hata'), false);
  assert.match(await text('hata-metin'), /Bağlantı kurulamadı/);
  await page.stopIntercept();
  await page.eval('document.getElementById("tekrar").click()');
  await page.waitFor('!document.getElementById("klip").hidden');
  assert.equal(await text('klip-baslik'), byId.get('E23').title);
});

test('örnek soru düğmesi soruyu doldurur ve klibi açar', async () => {
  await page.eval('document.querySelectorAll("#ornekler button")[1].click()');
  await page.waitFor(`document.getElementById("klip-baslik").textContent === ${JSON.stringify(byId.get('E30').title)}`);
  assert.equal(await page.eval('document.getElementById("soru").value'), 'Mikrodalgaya çatal koyarsam ne olur?');
});

test('sayfada CSP ihlali, eksik dosya ya da betik hatası oluşmadı', () => {
  // The only expected failure is the request the network-error test cut on purpose.
  const unexpected = page.problems.filter((p) => !/ERR_INTERNET_DISCONNECTED .*\/api\/route$/.test(p));
  assert.deepEqual(unexpected, []);
});

async function pick(id) {
  await page.eval('document.getElementById("katalog-dugme").click()');
  await page.eval(`document.getElementById(${JSON.stringify(`secenek-${id}`)}).click()`);
}
const chosen = () => text('katalog-secili');

test('marka: WattHappens adı başlıkta ve logoda, favicon vurgu renginde şimşek', async () => {
  assert.equal(await page.eval('document.title'), 'WattHappens');
  assert.equal(await page.eval('document.querySelector(".logo span").textContent'), 'WattHappens');
  assert.equal(await page.eval('document.querySelector(".logo").getAttribute("aria-label")'), 'WattHappens ana sayfa');
  const icon = await (await fetch(`${app.base}/favicon.svg`)).text();
  assert.match(icon, /fill="#c4f042"/);
  assert.equal(await page.eval('document.querySelector(".logo-mark path").getAttribute("d")'), /d="([^"]+)"/.exec(icon.split('<path')[1])[1]);
});

test('katalog arayüzle uyumlu açılır liste: iki grup, yedek klip hariç tüm klipler', async () => {
  assert.equal(await hidden('katalog'), true);
  assert.equal(await page.eval('document.querySelectorAll("select").length'), 0);
  const scrollBefore = await page.eval('window.scrollY');
  await page.eval('document.getElementById("katalog-dugme").click()');
  assert.equal(await page.eval('window.scrollY'), scrollBefore, 'liste açılınca sayfa kaymamalı');
  assert.equal(await hidden('katalog'), false);
  assert.equal(await page.eval('document.getElementById("katalog-dugme").getAttribute("aria-expanded")'), 'true');
  assert.deepEqual(await page.eval('[...document.querySelectorAll("#katalog .dd-group")].map(g => g.textContent)'), ['Deneyler', 'Uyarı ve güvenlik']);
  const ids = await page.eval('[...document.querySelectorAll("#katalog [role=option]")].map(o => o.dataset.id)');
  assert.deepEqual([...ids].sort(), [...browseIds].sort());
  assert.deepEqual(ids.slice(-3).sort(), ['G01', 'U01', 'U02']);
  assert.equal(await text('katalog-sayi'), String(browseIds.length));
  // The list is a popover over the page, not a long block in the layout.
  assert.equal(await page.eval('getComputedStyle(document.getElementById("katalog")).position'), 'absolute');
  await page.eval('document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))');
  assert.equal(await hidden('katalog'), true);
});

test('katalogdan seçilen klip oynar, seçim düğmede görünür, katman "katalogdan seçim"', async () => {
  await pick('E14');
  assert.equal(await hidden('katalog'), true);
  assert.equal(await text('klip-baslik'), byId.get('E14').title);
  assert.equal(new URL(await iframeSrc()).pathname, `/embed/${byId.get('E14').video_id}`);
  assert.equal(await text('katman'), 'katalogdan seçim');
  assert.equal(await chosen(), byId.get('E14').title);
  assert.equal(await page.eval('document.getElementById("secenek-E14").getAttribute("aria-selected")'), 'true');
});

test('soruyla açılan klip listede de seçili; yedek klipte seçim temizlenir', async () => {
  await askVia('Sigorta neden atar?');
  assert.equal(await chosen(), byId.get('E09').title);
  await askVia('pizza tarifi');
  assert.equal(await chosen(), 'Deney seç');
  assert.equal(await page.eval('document.querySelectorAll("#katalog [aria-selected=true]").length'), 0);
});

test('katalogdan seçilen uyarı klibi de bitince güvenlik klibine geçer ve ekran okuyucuya duyurulur', async () => {
  await pick('U01');
  assert.equal(await hidden('sonraki'), false);
  await page.eval(`window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.youtube.com', data: '{"event":"infoDelivery","info":{"playerState":0}}' }))`);
  await page.waitFor(`document.getElementById("klip-baslik").textContent === ${JSON.stringify(byId.get('G01').title)}`);
  assert.match(await text('bildirim'), /Sıradaki klip/);
  assert.equal(await page.eval('document.getElementById("bildirim").getAttribute("role")'), 'status');
  assert.equal(await chosen(), byId.get('G01').title);
});

test('soru alanı soru uzunluğuyla büyüyüp küçülmez, uzun soru içinde yana kayar', async () => {
  const long = 'Evde eski bir uzatma kablosuna aynı anda ısıtıcı, su ısıtıcısı ve çamaşır makinesini taktım; kablo ısınmaya başladı, böyle devam edersem ne olur?';
  const size = '(() => { const f = document.getElementById("soru"); const r = f.getBoundingClientRect(); const s = f.closest(".search").getBoundingClientRect(); return { w: r.width, h: r.height, sw: s.width, sh: s.height, wrap: f.getAttribute("wrap") }; })()';
  await page.eval('document.getElementById("soru").focus()');
  await page.eval('document.getElementById("soru").value = ""');
  const empty = await page.eval(size);
  await page.type(long);
  const full = await page.eval(size);
  await page.eval('document.getElementById("soru").value = ""');
  await page.type('naber');
  const short = await page.eval(size);
  for (const [name, r] of [['uzun', full], ['kısa', short]]) {
    assert.equal(r.h, empty.h, `${name} soruda alan yüksekliği değişti: ${empty.h} → ${r.h}`);
    assert.equal(r.w, empty.w, `${name} soruda alan genişliği değişti: ${empty.w} → ${r.w}`);
    assert.equal(r.sh, empty.sh, `${name} soruda arama çubuğu yüksekliği değişti`);
    assert.equal(r.sw, empty.sw, `${name} soruda arama çubuğu genişliği değişti`);
  }
  assert.equal(full.wrap, 'off', 'uzun soru alt satıra kaymamalı, tek satırda yana kaymalı');
  assert.equal(await page.eval('document.getElementById("soru").value'), 'naber');
});

test('tema düğmesi koyu/açık arasında geçer ve tercih yenilemeden sonra korunur', async () => {
  const p = await browser.newPage();
  await p.goto(`${app.base}/`);
  await p.waitFor('!document.getElementById("gonder").disabled');
  const bg = () => p.eval('getComputedStyle(document.body).backgroundColor');
  const light = await bg();
  assert.equal(await p.eval('document.getElementById("tema").getAttribute("aria-pressed")'), 'false');
  await p.eval('document.getElementById("tema").click()');
  assert.equal(await p.eval('document.documentElement.dataset.theme'), 'dark');
  assert.equal(await p.eval('document.getElementById("tema").getAttribute("aria-pressed")'), 'true');
  assert.equal(await p.eval('document.getElementById("tema").getAttribute("aria-label")'), 'Açık temaya geç');
  const dark = await bg();
  assert.notEqual(dark, light);
  await p.goto(`${app.base}/`);
  assert.equal(await bg(), dark);
  await p.eval('document.getElementById("tema").click()');
  assert.equal(await bg(), light);
  await p.close();
});
