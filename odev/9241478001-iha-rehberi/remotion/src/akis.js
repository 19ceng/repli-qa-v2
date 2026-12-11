// Kanat çevresindeki hava akışı: Joukowski kanadı + kopma girdapları.
// Bütün kareler bir kez hesaplanır; aynı kare her zaman aynı görüntüyü verir.
import { random, interpolate, Easing } from 'remotion';

export const SURE = 750; // 25 sn, 30 kare/sn
const M = [-0.1, 0.06]; // Joukowski çemberinin merkezi
const R = Math.hypot(1 - M[0], M[1]);
const BETA = Math.asin(M[1] / R);
const ADIM = 0.11; // bir karede alınan yol (kanat boyu 4 birim)
const ISINMA = 130;

const yumusak = { easing: Easing.inOut(Easing.ease), extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
// Hücum açısı (derece)
export const aci = (f) => interpolate(f, [0, 90, 150, 240, 420, 520, 620, 700], [4, 4, 6, 6, 14, 19, 19, 6], yumusak);
// 0: akış kanada yapışık, 1: tamamen kopmuş
export const kopma = (f) => interpolate(aci(f), [14.5, 17.5], [0, 1], yumusak);

const NOKTA = [[0, 0.2], [4, 0.6], [8, 1], [11, 1.29], [13, 1.45], [14.5, 1.52], [15.5, 1.5], [17, 1.22], [18.5, 0.93], [20, 0.82]];
export const kaldirma = (a) => interpolate(a, NOKTA.map((n) => n[0]), NOKTA.map((n) => n[1]), { extrapolateRight: 'clamp' });

// Karmaşık sayı yardımcıları
const car = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const bol = (a, b) => { const d = b[0] * b[0] + b[1] * b[1] || 1e-9; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
const don = (p, t) => car(p, [Math.cos(t), Math.sin(t)]);
const kok = (a) => { const r = Math.hypot(...a); const x = Math.sqrt((r + a[0]) / 2); const y = Math.sqrt(Math.max(0, (r - a[0]) / 2)); return [x, a[1] < 0 ? -y : y]; };

const zetaBul = (z) => {
  const k = kok([z[0] * z[0] - z[1] * z[1] - 4, 2 * z[0] * z[1]]);
  const a = [(z[0] + k[0]) / 2, (z[1] + k[1]) / 2];
  const b = [(z[0] - k[0]) / 2, (z[1] - k[1]) / 2];
  return Math.hypot(a[0] - M[0], a[1] - M[1]) > Math.hypot(b[0] - M[0], b[1] - M[1]) ? a : b;
};
const zBul = (s) => { const t = bol([1, 0], s); return [s[0] + t[0], s[1] + t[1]]; };

// Kanadın dış çizgisi (dönmemiş, y yukarı)
export const KANAT = Array.from({ length: 121 }, (_, i) => {
  const t = (i / 120) * 2 * Math.PI;
  return zBul([M[0] + R * Math.cos(t), M[1] + R * Math.sin(t)]);
});

function hiz(p, f) {
  const al = (aci(f) * Math.PI) / 180;
  const s = zetaBul(don(p, al));
  const d = [s[0] - M[0], s[1] - M[1]];
  const G = 2 * R * Math.sin(al + BETA) * (1 - 0.6 * kopma(f));
  const t1 = bol(car([Math.cos(al), Math.sin(al)], [R * R, 0]), car(d, d));
  const t2 = bol([0, G], d);
  const w = [Math.cos(al) - t1[0] + t2[0], -Math.sin(al) - t1[1] + t2[1]];
  const s2 = bol([1, 0], car(s, s));
  const c = bol(w, [1 - s2[0], -s2[1]]);
  let v = don([c[0], -c[1]], -al);
  const b = Math.hypot(...v);
  if (b > 2.2) v = [(v[0] * 2.2) / b, (v[1] * 2.2) / b];
  return v;
}

// Kopma girdapları: üst yüzeyden doğar, geriye sürüklenir.
const GIRDAP = [];
for (let f = 440; f < 680; f += 13) if (kopma(f) > 0.15) GIRDAP.push({ f, i: GIRDAP.length });
function girdapHizi(p, f) {
  let vx = 0, vy = 0;
  for (const g of GIRDAP) {
    const yas = f - g.f;
    if (yas < 0 || yas > 95) continue;
    const al = (aci(g.f) * Math.PI) / 180;
    const ust = g.i % 2 === 0;
    const bas = don(ust ? [-0.7, 0.75] : [1.95, 0.15], -al);
    const x = bas[0] + yas * ADIM * 0.5, y = bas[1] + (ust ? 0.12 : 0.05) * Math.sin(yas / 12);
    const guc = (ust ? -2.6 : 2) * Math.min(1, yas / 12) * Math.min(1, (95 - yas) / 30);
    const dx = p[0] - x, dy = p[1] - y, r2 = dx * dx + dy * dy + 1e-6;
    const k = (guc / (2 * Math.PI * r2)) * (1 - Math.exp(-r2 / 0.16)) * Math.exp(-r2 / 2.2);
    vx += -dy * k; vy += dx * k;
  }
  return [vx, vy];
}

// Kanadın içine giren parçacığı yüzeye iter.
function disari(p, f) {
  const al = (aci(f) * Math.PI) / 180;
  const s = zetaBul(don(p, al));
  const d = [s[0] - M[0], s[1] - M[1]], u = Math.hypot(...d);
  if (u > R * 1.03) return p;
  const o = (R * 1.035) / (u || 1);
  return don(zBul([M[0] + d[0] * o, M[1] + d[1] * o]), -al);
}

export const RUZGAR = 620;
export const IZ = 170; // kopan havayı gösteren turuncu parçacıklar
const N = RUZGAR + IZ;
export const SOL = -5.4, SAG = 7.6, YARI = 3.7;

function hesapla() {
  const X = new Float32Array(SURE * N), Y = new Float32Array(SURE * N), NESIL = new Uint16Array(SURE * N);
  const p = [], nesil = new Uint16Array(N);
  for (let i = 0; i < N; i++) {
    p.push(i < RUZGAR ? [SOL + random(`x${i}`) * (SAG - SOL), (random(`y${i}`) * 2 - 1) * YARI] : [99, 99]);
  }
  for (let f = -ISINMA; f < SURE; f++) {
    for (let i = 0; i < N; i++) {
      const dogum = Math.floor((f + i) / 60);
      if (i < RUZGAR) {
        if (p[i][0] > SAG || Math.abs(p[i][1]) > YARI + 0.6) {
          nesil[i]++;
          p[i] = [SOL - random(`b${i}-${nesil[i]}`) * 0.3, (random(`c${i}-${nesil[i]}`) * 2 - 1) * YARI];
        }
      } else if ((f + i) % 60 === 0) {
        nesil[i]++;
        const k = kopma(Math.max(0, f));
        const al = (aci(Math.max(0, f)) * Math.PI) / 180;
        p[i] = k > 0.2 ? don([-1 + 2.6 * random(`iz${i}-${dogum}`), 0.55 + 0.55 * random(`iy${i}-${dogum}`)], -al) : [99, 99];
      }
      if (p[i][0] < 50) {
        const fz = Math.max(0, f);
        const g = f > 430 ? girdapHizi(p[i], fz) : [0, 0];
        let v = hiz(p[i], fz);
        if (i >= RUZGAR) v = [v[0] * 0.3, v[1] * 0.3];
        p[i] = disari([p[i][0] + (v[0] + g[0]) * ADIM, p[i][1] + (v[1] + g[1]) * ADIM], fz);
      }
      if (f >= 0) { X[f * N + i] = p[i][0]; Y[f * N + i] = p[i][1]; NESIL[f * N + i] = nesil[i]; }
    }
  }
  return { X, Y, NESIL, N };
}
let onbellek;
export const akis = () => (onbellek ??= hesapla());
