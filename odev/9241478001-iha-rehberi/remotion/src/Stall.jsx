import React, { useLayoutEffect, useMemo, useRef } from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, Easing } from 'remotion';
import { loadFont } from '@remotion/google-fonts/Barlow';
import { loadFont as loadDar } from '@remotion/google-fonts/BarlowCondensed';
import { akis, aci, kopma, kaldirma, KANAT, RUZGAR, SURE } from './akis.js';

const { fontFamily } = loadFont('normal', { weights: ['500', '600'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: dar } = loadDar('normal', { weights: ['600'], subsets: ['latin', 'latin-ext'] });

const W = 1280, H = 720, OX = 520, OY = 350, OLCEK = 100;
const GECE = '#12283a', GOK = '#e3ebf0', TURUNCU = '#ff7a3d', SOLUK = '#8fa9b9';
const px = (x) => OX + x * OLCEK, py = (y) => OY - y * OLCEK;
const gor = (f, a, b, d = 12) => interpolate(f, [a, a + d, b - d, b], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

const YAZI = [
  [96, 238, 'Hücum açısı: kanadın, gelen havayla yaptığı açı'],
  [242, 428, 'Açı büyüdükçe kaldırma kuvveti artar'],
  [434, 526, '15 derece civarında hava kanattan kopar'],
  [530, 634, 'Kaldırma kuvveti aniden düşer. Buna stall denir'],
  [640, SURE + 20, 'Kurtulmak için burnu indir, açıyı küçült'],
];

const Hava = ({ f }) => {
  const ref = useRef(null);
  const { X, Y, NESIL, N } = useMemo(akis, []);
  useLayoutEffect(() => {
    const c = ref.current.getContext('2d');
    c.clearRect(0, 0, W, H);
    c.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const iz = i >= RUZGAR;
      const n = NESIL[f * N + i];
      if (X[f * N + i] > 50) continue;
      c.strokeStyle = iz ? `rgba(255,205,92,${0.85 * kopma(f)})` : 'rgba(190,214,228,0.62)';
      c.lineWidth = iz ? 3 : 2;
      c.beginPath();
      let bas = true;
      for (let k = Math.max(0, f - (iz ? 9 : 6)); k <= f; k++) {
        if (NESIL[k * N + i] !== n || X[k * N + i] > 50) continue;
        const x = px(X[k * N + i]), y = py(Y[k * N + i]);
        bas ? c.moveTo(x, y) : c.lineTo(x, y);
        bas = false;
      }
      c.stroke();
    }
  });
  return <canvas ref={ref} width={W} height={H} style={{ position: 'absolute' }} />;
};

const kanatYolu = KANAT.map(([x, y], i) => `${i ? 'L' : 'M'}${(x * OLCEK).toFixed(1)} ${(-y * OLCEK).toFixed(1)}`).join('') + 'Z';

const Grafik = ({ f }) => {
  const x = (a) => 40 + (a / 20) * 260, y = (c) => 190 - (c / 1.6) * 150;
  let enBuyuk = 0;
  for (let k = 0; k <= f; k++) enBuyuk = Math.max(enBuyuk, aci(k));
  const yol = [];
  for (let a = 0; a <= enBuyuk; a += 0.2) yol.push(`${yol.length ? 'L' : 'M'}${x(a).toFixed(1)} ${y(kaldirma(a)).toFixed(1)}`);
  const a = aci(f);
  return (
    <svg width={330} height={240} style={{ position: 'absolute', right: 36, top: 36, background: '#12283a', borderRadius: 10, opacity: gor(f, 225, SURE + 20), fontFamily }}>
      <path d="M40 24V190H310" fill="none" stroke={SOLUK} strokeWidth={2} />
      <path d={yol.join('')} fill="none" stroke={GOK} strokeWidth={4} strokeLinejoin="round" />
      <circle cx={x(a)} cy={y(kaldirma(a))} r={9} fill={TURUNCU} />
      <text x={52} y={34} fill={GOK} fontSize={22} fontWeight={500}>Kaldırma kuvveti</text>
      <text x={310} y={222} fill={GOK} fontSize={22} fontWeight={500} textAnchor="end">Hücum açısı</text>
    </svg>
  );
};

export const Stall = () => {
  const f = useCurrentFrame();
  const a = aci(f), rad = (a * Math.PI) / 180;
  const okBoy = kaldirma(a) * 125, okGor = gor(f, 235, SURE + 20);
  const aciGor = gor(f, 96, SURE + 20);
  const baslik = gor(f, -20, 92, 14);
  const r = 345, ux = OX - r * Math.cos(rad), uy = OY - r * Math.sin(rad);
  const titreme = kopma(f) * Math.sin(f * 1.1) * 2.5;
  return (
    <AbsoluteFill style={{ background: GECE, fontFamily, color: GOK }}>
      <Hava f={f} />
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <g opacity={aciGor}>
          <path d={`M${OX} ${OY}H${OX - r - 40}`} stroke={GOK} strokeWidth={3} strokeDasharray="10 9" />
          <path d={`M${OX} ${OY}L${OX - (r + 40) * Math.cos(rad)} ${OY - (r + 40) * Math.sin(rad)}`} stroke={GOK} strokeWidth={3} strokeDasharray="10 9" />
          <path d={`M${OX - r} ${OY}A${r} ${r} 0 0 1 ${ux} ${uy}`} stroke={TURUNCU} strokeWidth={6} fill="none" />
        </g>
        <g transform={`translate(${OX} ${OY + titreme}) rotate(${a})`}>
          <path d={kanatYolu} fill={GOK} stroke={GECE} strokeWidth={5} />
        </g>
        <g opacity={okGor} transform={`translate(${OX - 60} ${OY - 4 + titreme})`}>
          <path d={`M0 0V${-okBoy}`} stroke={TURUNCU} strokeWidth={11} />
          <path d={`M-22 ${-okBoy + 4}L0 ${-okBoy - 32}L22 ${-okBoy + 4}Z`} fill={TURUNCU} />
        </g>
      </svg>
      <div style={{ position: 'absolute', left: 44, top: OY + 22, opacity: aciGor, fontSize: 34, fontWeight: 600, color: TURUNCU, background: '#12283a', borderRadius: 8, padding: '2px 12px', fontVariantNumeric: 'tabular-nums' }}>{Math.round(a)}°</div>
      <Grafik f={f} />
      <div style={{ position: 'absolute', left: 44, top: 44, fontFamily: dar, fontWeight: 600, fontSize: 128, lineHeight: 1, background: GECE, padding: '4px 18px 14px', borderRadius: 10, opacity: baslik, transform: `translateY(${interpolate(f, [0, 18], [24, 0], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) })}px)` }}>Stall nedir?</div>
      {YAZI.map(([b, s, y]) => (
        <div key={b} style={{ position: 'absolute', left: 0, right: 0, bottom: 44, textAlign: 'center', opacity: gor(f, b, s) }}>
          <span style={{ background: GECE, borderRadius: 10, padding: '12px 26px', fontSize: 42, fontWeight: 600 }}>{y}</span>
        </div>
      ))}
    </AbsoluteFill>
  );
};
