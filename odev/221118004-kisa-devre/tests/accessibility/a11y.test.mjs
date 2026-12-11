// Accessibility in a real browser: semantics, keyboard-only use, focus visibility, WCAG AA contrast,
// touch targets on a phone-sized viewport and reduced motion.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launchBrowser } from '../helpers/browser.mjs';
import { catalog, startApp } from '../helpers/http.mjs';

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

async function open(options) {
  const page = await browser.newPage(options);
  await page.goto(`${app.base}/`);
  await page.waitFor('!document.getElementById("gonder").disabled');
  return page;
}

test('anlamsal yapı: dil, tek h1, etiketli alan, adlandırılmış düğmeler ve iframe, canlı bölge', async () => {
  const page = await open();
  const r = await page.eval(`(() => ({
    lang: document.documentElement.lang,
    h1: document.querySelectorAll('h1').length,
    inputLabel: document.querySelector('label[for="soru"]')?.textContent.trim(),
    unnamedButtons: [...document.querySelectorAll('button')].filter(b => !b.textContent.trim() && !b.getAttribute('aria-label')).length,
    iframeTitle: document.getElementById('oynatici').getAttribute('title'),
    live: document.getElementById('sonuc').getAttribute('aria-live'),
    describedBy: document.getElementById('soru').getAttribute('aria-describedby'),
    newTabRel: document.getElementById('kaynak').getAttribute('rel'),
  }))()`);
  assert.equal(r.lang, 'tr');
  assert.equal(r.h1, 1);
  assert.ok(r.inputLabel.length > 0);
  assert.equal(r.unnamedButtons, 0);
  assert.ok(r.iframeTitle.length > 0);
  assert.equal(r.live, 'polite');
  assert.match(r.describedBy, /soru-hata/);
  assert.match(r.newTabRel, /noopener/);
  await page.close();
});

test('yalnız klavye: atlama bağlantısı, alana geçiş, Enter ile gönderme, görünür odak', async () => {
  const page = await open();
  await page.key('Tab');
  assert.equal(await page.eval('document.activeElement.className'), 'skip');
  assert.notEqual(await page.eval('getComputedStyle(document.activeElement).outlineStyle'), 'none');
  await page.key('Enter');
  await page.waitFor('document.activeElement.id === "soru"');
  await page.type('Kondansatörü ters bağlarsam ne olur?');
  await page.key('Enter');
  await page.waitFor('!document.getElementById("klip").hidden');
  assert.equal(await page.eval('document.getElementById("klip-baslik").textContent'), catalog.clips.find((c) => c.clip_id === 'E03').title);

  // Tab onto the submit button: the focus ring must be visible (not removed with outline: none).
  await page.eval('document.getElementById("soru").focus()');
  await page.key('Tab');
  assert.equal(await page.eval('document.activeElement.id'), 'gonder');
  const ring = await page.eval('(() => { const s = getComputedStyle(document.activeElement); return { style: s.outlineStyle, width: parseFloat(s.outlineWidth) }; })()');
  assert.notEqual(ring.style, 'none');
  assert.ok(ring.width >= 2);
  await page.close();
});

test('klavyeyle güvenlik klibine geçiş ve odak başlığa taşınır', async () => {
  const page = await open();
  await page.eval('document.getElementById("soru").focus()');
  await page.type('prize çatal sokarsam ne olur');
  await page.key('Enter');
  await page.waitFor('!document.getElementById("sonraki").hidden');
  await page.eval('document.getElementById("sonrakine-gec").focus()');
  await page.key('Enter');
  await page.waitFor('document.getElementById("sonraki").hidden');
  assert.equal(await page.eval('document.activeElement.id'), 'klip-baslik');
  await page.close();
});

// WCAG relative luminance contrast of each visible text element against its effective background.
const CONTRAST = `(() => {
  const parse = (c) => { const m = c.match(/rgba?\\(([^)]+)\\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0.99) return c; } return { r: 255, g: 255, b: 255, a: 1 }; };
  const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) });
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const isField = el.matches('input[placeholder], textarea[placeholder]');
    if (!own && !isField) continue;
    const s = getComputedStyle(el);
    const bg = bgOf(el);
    const fg = blend(parse(isField ? getComputedStyle(el, '::placeholder').color : s.color), bg);
    const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
    const ratio = (hi + 0.05) / (lo + 0.05);
    const large = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700);
    out.push({ el: el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.className ? '.' + el.className : ''), ratio: Math.round(ratio * 100) / 100, need: large ? 3 : 4.5 });
  }
  return out;
})()`;

test('metin kontrastı WCAG AA: başlangıç, sonuç, uyarı ve hata durumları', async () => {
  const page = await open();
  const failures = [];
  const check = async (label) => {
    for (const r of await page.eval(CONTRAST)) if (r.ratio < r.need) failures.push(`${label} ${r.el}: ${r.ratio} < ${r.need}`);
  };
  await check('başlangıç');
  await page.eval(`(() => { document.getElementById('soru').value = 'prize çatal sokarsam ne olur'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("klip").hidden');
  await page.eval('document.querySelector(".why").open = true');
  await check('uyarı');
  await page.eval(`(() => { document.getElementById('soru').value = ''; document.getElementById('gonder').click(); })()`);
  await check('alan hatası');
  await page.intercept('*/api/route', (p) => page.call('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }));
  await page.eval(`(() => { document.getElementById('soru').value = 'Sigorta neden atar?'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("hata").hidden');
  await check('ağ hatası');
  await page.stopIntercept();
  assert.deepEqual(failures, []);
  await page.close();
});

test('telefonda (375 px) dokunma hedefleri en az 44×44 px, yatay kaydırma yok', async () => {
  const page = await open({ width: 375, height: 740 });
  await page.eval(`(() => { document.getElementById('soru').value = 'prize çatal sokarsam ne olur'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("klip").hidden');
  const small = await page.eval(`[...document.querySelectorAll('button, input, summary, a[href]')]
    .filter((el) => el.offsetParent && !el.classList.contains('skip'))
    .map((el) => { const r = el.getBoundingClientRect(); return { el: el.id || el.tagName + ':' + el.textContent.trim().slice(0, 20), w: Math.round(r.width), h: Math.round(r.height), inline: el.tagName === 'A' }; })
    .filter((r) => !r.inline && (r.w < 44 || r.h < 44))`);
  assert.deepEqual(small, []);
  assert.equal(await page.eval('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await page.close();
});

test('320 px genişlikte içerik taşmaz', async () => {
  const page = await open({ width: 320, height: 640 });
  assert.equal(await page.eval('document.documentElement.scrollWidth <= window.innerWidth'), true);
  await page.close();
});

test('azaltılmış hareket tercihinde bekleme döngüsü yer değiştirmez', async () => {
  const page = await open({ reducedMotion: true });
  await page.eval('document.getElementById("bekleme").hidden = false');
  assert.equal(await page.eval('getComputedStyle(document.querySelector(".spark")).animationName'), 'blink');
  await page.close();
  const normal = await open();
  await normal.eval('document.getElementById("bekleme").hidden = false');
  assert.equal(await normal.eval('getComputedStyle(document.querySelector(".spark")).animationName'), 'run');
  await normal.close();
});

test('koyu temada da metin kontrastı WCAG AA', async () => {
  const page = await open();
  await page.eval('document.getElementById("tema").click()');
  const failures = [];
  const check = async (label) => {
    for (const r of await page.eval(CONTRAST)) if (r.ratio < r.need) failures.push(`${label} ${r.el}: ${r.ratio} < ${r.need}`);
  };
  await check('başlangıç');
  await page.eval(`(() => { document.getElementById('soru').value = 'prize çatal sokarsam ne olur'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("klip").hidden');
  await page.eval('document.querySelector(".why").open = true');
  await check('uyarı');
  await page.eval(`(() => { document.getElementById('soru').value = 'pizza tarifi'; document.getElementById('gonder').click(); })()`);
  await page.waitFor('!document.getElementById("yedek-bandi").hidden');
  await check('yedek');
  await page.eval(`(() => { document.getElementById('soru').value = ''; document.getElementById('gonder').click(); })()`);
  await check('alan hatası');
  await page.eval('localStorage.removeItem("kd-theme")');
  assert.deepEqual(failures, []);
  await page.close();
});

test('katalog listesi yalnız klavyeyle açılır, gezilir, seçilir ve kapanır', async () => {
  const page = await open();
  await page.eval('document.getElementById("katalog-dugme").focus()');
  await page.key('ArrowDown', 'ArrowDown', 40);
  await page.waitFor('!document.getElementById("katalog").hidden');
  assert.equal(await page.eval('document.activeElement.id'), 'katalog');
  const first = await page.eval('document.getElementById("katalog").getAttribute("aria-activedescendant")');
  assert.equal(first, 'secenek-' + catalog.clips[0].clip_id);
  await page.key('ArrowDown', 'ArrowDown', 40);
  await page.key('ArrowDown', 'ArrowDown', 40);
  const third = await page.eval('document.getElementById("katalog").getAttribute("aria-activedescendant")');
  assert.equal(third, 'secenek-' + catalog.clips[2].clip_id);
  await page.key('Enter');
  await page.waitFor('document.getElementById("katalog").hidden');
  assert.equal(await page.eval('document.activeElement.id'), 'katalog-dugme');
  assert.equal(await page.eval('document.getElementById("klip-baslik").textContent'), catalog.clips[2].title);

  await page.key('ArrowDown', 'ArrowDown', 40);
  await page.waitFor('!document.getElementById("katalog").hidden');
  assert.equal(await page.eval('document.getElementById("katalog").getAttribute("aria-activedescendant")'), 'secenek-' + catalog.clips[2].clip_id);
  await page.key('End', 'End', 35);
  assert.equal(await page.eval('document.getElementById("katalog").getAttribute("aria-activedescendant")'), 'secenek-G01');
  await page.key('Escape');
  await page.waitFor('document.getElementById("katalog").hidden');
  assert.equal(await page.eval('document.activeElement.id'), 'katalog-dugme');
  assert.equal(await page.eval('document.getElementById("klip-baslik").textContent'), catalog.clips[2].title);
  await page.close();
});

test('açık katalog listesinde seçenekler 44 px yüksekliğinde ve kontrast yeterli', async () => {
  const page = await open({ width: 375, height: 740 });
  await page.eval('document.getElementById("katalog-dugme").click()');
  // Measure after the opening animation; mid-animation scale is not the resting size.
  await page.eval('Promise.all(document.getAnimations().map((a) => a.finished)).then(() => true)');
  const small = await page.eval('[...document.querySelectorAll("#katalog [role=option]")].filter(o => o.getBoundingClientRect().height < 44).length');
  assert.equal(small, 0);
  const failures = (await page.eval(CONTRAST)).filter((r) => r.ratio < r.need);
  assert.deepEqual(failures, []);
  await page.close();
});
