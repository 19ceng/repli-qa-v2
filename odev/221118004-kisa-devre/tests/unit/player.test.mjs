import { test } from 'node:test';
import assert from 'node:assert/strict';
import { browseList, browseView, clipRange, embedUrl, formatLatency, isEndedMessage, viewModel } from '../../public/player.mjs';
import { catalog } from '../helpers/http.mjs';

const clip = { video_id: 'abc_DEF-123', start_s: 69, end_s: 124 };

test('embedUrl: çerezsiz alan, klip penceresi, kökene bağlı API', () => {
  const u = new URL(embedUrl(clip, 'https://kisa-devre.example'));
  assert.equal(u.origin, 'https://www.youtube-nocookie.com');
  assert.equal(u.pathname, '/embed/abc_DEF-123');
  assert.equal(u.searchParams.get('start'), '69');
  assert.equal(u.searchParams.get('end'), '124');
  assert.equal(u.searchParams.get('enablejsapi'), '1');
  assert.equal(u.searchParams.get('origin'), 'https://kisa-devre.example');
  assert.equal(new URL(embedUrl({ ...clip, video_id: '../x?y' })).pathname, '/embed/..%2Fx%3Fy');
});

test('clipRange ve formatLatency: Türkçe biçim', () => {
  assert.equal(clipRange(clip), '1:09–2:04');
  assert.equal(clipRange({ start_s: 0, end_s: 27 }), '0:00–0:27');
  assert.equal(formatLatency(0.42), '0,4 ms');
  assert.equal(formatLatency(1234.6), '1235 ms');
});

test('viewModel: uyarı klibi ardından gelen güvenlik klibini taşır', () => {
  const vm = viewModel({ clip_id: 'U01', next_clip_id: 'G01', layer: 'keyword', latency_ms: 0.3, confidence: 0.95, reason: 'r', fallback: false }, catalog);
  assert.equal(vm.clip.clip_id, 'U01');
  assert.equal(vm.next.clip_id, 'G01');
  assert.equal(vm.isWarning, true);
  assert.equal(vm.layer, 'anahtar kelime kuralı');
  assert.equal(vm.confidence, '%95');
});

test('viewModel: katalogda olmayan kimlik oynatılmaz, yedek klip açılır', () => {
  const vm = viewModel({ clip_id: 'Z99', next_clip_id: 'Z98', layer: 'llm', latency_ms: 5, confidence: 0.6, reason: 'x', fallback: false }, catalog);
  assert.equal(vm.clip.clip_id, catalog.fallback_clip_id);
  assert.equal(vm.next, null);
  assert.equal(vm.isFallback, true);
});

test('isEndedMessage: yalnız bitti durumu', () => {
  assert.equal(isEndedMessage('{"event":"onStateChange","info":0}'), true);
  assert.equal(isEndedMessage({ event: 'infoDelivery', info: { playerState: 0 } }), true);
  assert.equal(isEndedMessage('{"event":"onStateChange","info":1}'), false);
  assert.equal(isEndedMessage('{"event":"infoDelivery","info":{"currentTime":3}}'), false);
  assert.equal(isEndedMessage('bozuk'), false);
  assert.equal(isEndedMessage(null), false);
});

test('browseList: yedek klip listede yok, süzgeçler türe göre ayırır', () => {
  const all = browseList(catalog, 'all');
  assert.ok(!all.some((c) => c.clip_id === catalog.fallback_clip_id));
  assert.equal(all.length, catalog.clips.length - 1);
  const normal = browseList(catalog, 'normal');
  const safety = browseList(catalog, 'safety');
  assert.ok(normal.every((c) => c.kind === 'normal'));
  assert.deepEqual(safety.map((c) => c.clip_id).sort(), ['G01', 'U01', 'U02']);
  assert.equal(normal.length + safety.length, all.length);
});

test('browseView: listeden seçilen uyarı klibi de güvenlik klibine bağlanır', () => {
  const vm = browseView('U02', catalog);
  assert.equal(vm.clip.clip_id, 'U02');
  assert.equal(vm.next.clip_id, 'G01');
  assert.equal(vm.isWarning, true);
  assert.equal(vm.layer, 'katalogdan seçim');
  assert.equal(browseView('E05', catalog).next, null);
  assert.equal(browseView('Z99', catalog).clip.clip_id, catalog.fallback_clip_id);
});
