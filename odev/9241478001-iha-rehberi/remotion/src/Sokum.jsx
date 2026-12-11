// iFixit tarzı söküm: İHA'nın parçaları tek tek ayrılır ve anlatılır.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from 'remotion';
import { ThreeCanvas } from '@remotion/three';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { loadFont } from '@remotion/google-fonts/Barlow';
import { loadFont as loadDar } from '@remotion/google-fonts/BarlowCondensed';
import { Govde, Kapak, Gimbal, Antenler, Kart, Batarya, Esc, Kanat, Servo, Motor, Kuyruk } from './model.jsx';

const { fontFamily } = loadFont('normal', { weights: ['500', '600'], subsets: ['latin', 'latin-ext'] });
const { fontFamily: dar } = loadDar('normal', { weights: ['600'], subsets: ['latin', 'latin-ext'] });

const W = 1280, H = 720, MAVI = '#1f6fb2', MUREKKEP = '#12283a';
const GIRIS = 105, ADIM = 126;

// of: sökülünce gittiği yer, uc: anlatım çizgisinin değdiği nokta, d: kamera uzaklığı, et: son sahnedeki etiketin kayması
const P = [
  { id: 'gimbal', ad: 'Kamera gimbali', metin: 'İHA’nın gözü. Motorlu yatağı görüntüyü sarsıntısız tutar.', of: [1.3, 0, 0], uc: [2.1, -0.3, 0], d: 7, et: [40, 70] },
  { id: 'anten', ad: 'Antenler', metin: 'Yerle konuşur: komutları alır, konum ve pil bilgisini gönderir.', of: [0.3, 1.1, 0], uc: [1.15, 0.95, 0.29], d: 8, et: [70, -50] },
  { id: 'kapak', ad: 'Üst kapak', metin: 'Elektroniği korur. Açınca bütün kartlara ulaşılır.', of: [0, 1.9, 0], uc: [0, 0.6, 0], d: 9, et: [30, -70] },
  { id: 'kart', ad: 'Uçuş kontrol kartı', metin: 'İHA’nın beyni. Sensörleri okur, motora ve servolara komut verir.', of: [-0.15, 1.15, 0], uc: [-0.3, 0.2, 0], d: 5.5, et: [-68, -203] },
  { id: 'batarya', ad: 'LiPo batarya', metin: 'Bütün sistemi besler. Uçuş süresini o belirler.', of: [0.25, 0.95, 0], uc: [0.5, 0, 0], d: 5.5, et: [150, 60] },
  { id: 'esc', ad: 'ESC (hız kontrolcüsü)', metin: 'Karttan gelen komuta göre motorun hızını ayarlar.', of: [-0.6, 0.85, 0], uc: [-0.75, 0.02, 0], d: 5, et: [-52, -157] },
  { id: 'motor', ad: 'Motor ve itici pervane', metin: 'Arkadan iter, İHA’yı ileri götürür.', of: [-0.75, 0.25, 0], uc: [-1.95, 0.36, 0], d: 6, et: [-60, 102] },
  { id: 'kanat', ad: 'Kanatlar', metin: 'Kaldırma kuvvetini üretir. Karbon borularla gövdeye takılır.', of: [0, 0, 1.3], uc: [0.1, 0.35, 2], d: 13, et: [60, 60] },
  { id: 'servo', ad: 'Kanatçık servosu', metin: 'Kanatçığı oynatır, İHA’yı sağa sola yatırır.', of: [0.1, 0.75, 1.3], uc: [-0.12, 0.35, 2.3], d: 5, et: [-60, 3] },
  { id: 'kuyruk', ad: 'V kuyruk', metin: 'İki yüzeyiyle hem yukarı aşağı hem sağa sola yönlendirir.', of: [-1.4, 0, 0], uc: [-3.7, -0.1, 0], d: 9, et: [-70, 42] },
  { id: 'govde', ad: 'Gövde', metin: 'Bütün parçaları bir arada tutan iskelet.', of: [0, 0, 0], uc: [0.2, 0, 0.5], d: 8.5, et: [54, 118] },
];
const SON = GIRIS + P.length * ADIM; // 1491
const TOPLA = SON + 165;
export const SOKUM_SURE = TOPLA + 114; // 59 sn

const kis = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const ease = { ...kis, easing: Easing.inOut(Easing.cubic) };
const bas = (i) => GIRIS + i * ADIM;
// 0: yerinde, 1: sökülmüş
const ayrik = (i, f) => interpolate(f, [bas(i) + 14, bas(i) + 52], [0, 1], ease) * interpolate(f, [TOPLA, TOPLA + 55], [1, 0], ease);
const kay = (i, f, yon = 1) => { const a = ayrik(i, f); return [P[i].of[0] * a, P[i].of[1] * a, P[i].of[2] * a * yon]; };
const no = (id) => P.findIndex((p) => p.id === id);

// Kamera durakları: [kare, hedef xyz, uzaklık, yatay açı, dikey açı, sağa kaydırma]
const DURAK = [[0, -0.6, 0, 0, 15.5, 62, 22, 0], [GIRIS - 14, -0.6, 0, 0, 15.5, 48, 22, 0]];
P.forEach((p, i) => {
  const h = p.uc.map((u, k) => u + p.of[k] * 0.75);
  const yat = p.id === 'motor' || p.id === 'kuyruk' ? 118 : p.id === 'esc' ? 75 : 50;
  DURAK.push([bas(i) + 18, ...h, p.d, yat, 24, 200], [bas(i) + ADIM - 14, ...h, p.d * 0.96, yat - 6, 24, 200]);
});
DURAK.push([SON + 24, -0.9, 0.5, 0, 16.5, 54, 30, 0], [TOPLA, -0.9, 0.5, 0, 16.5, 50, 30, 0], [TOPLA + 55, -0.6, 0, 0, 15.5, 48, 22, 0], [SOKUM_SURE, -0.6, 0, 0, 15.5, 36, 22, 0]);
const durak = (f, k) => interpolate(f, DURAK.map((d) => d[0]), DURAK.map((d) => d[k]), ease);

function ayarla(cam, f) {
  const t = [1, 2, 3].map((k) => durak(f, k)), d = durak(f, 4), az = (durak(f, 5) * Math.PI) / 180, el = (durak(f, 6) * Math.PI) / 180;
  cam.fov = 30; cam.aspect = W / H; cam.near = 0.1; cam.far = 100;
  cam.position.set(t[0] + d * Math.cos(el) * Math.cos(az), t[1] + d * Math.sin(el), t[2] + d * Math.cos(el) * Math.sin(az));
  cam.lookAt(...t);
  cam.setViewOffset(W, H, -durak(f, 7), 0, W, H);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}
const olcu = new THREE.PerspectiveCamera();
const ekran = (nokta) => { const v = new THREE.Vector3(...nokta).project(olcu); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };

const Kamera = ({ f }) => { ayarla(useThree((s) => s.camera), f); return null; };

const Mat = () => (
  <group position={[-0.5, -1.35, 0]}>
    <mesh receiveShadow position={[0, -0.05, 0]}><boxGeometry args={[13, 0.1, 11.4]} /><meshStandardMaterial color="#3d86bd" roughness={0.9} /></mesh>
    <gridHelper args={[11, 22, '#8fc0e2', '#6aa8d6']} position={[0, 0.006, 0]} />
  </group>
);

const Iha = ({ f }) => {
  const g = (id, y) => kay(no(id), f, y);
  const don = f < GIRIS + 300 || f > TOPLA + 55 ? f * 0.9 : 0.4;
  return (
    <group>
      <Govde />
      <group position={g('gimbal')}><Gimbal /></group>
      <group position={g('anten')}><Antenler /></group>
      <group position={g('kapak')}><Kapak /></group>
      <group position={g('kart')}><Kart /></group>
      <group position={g('batarya')}><Batarya /></group>
      <group position={g('esc')}><Esc /></group>
      <group position={g('motor')}><Motor aci={don} /></group>
      <group position={g('kanat')}><Kanat yon={1} /></group>
      <group position={g('kanat', -1)}><Kanat yon={-1} /></group>
      <group position={f < bas(no('servo')) ? g('kanat') : [g('servo')[0], g('servo')[1], Math.max(g('kanat')[2], 0)]} visible={f > bas(no('servo')) && f < TOPLA + 50}><Servo /></group>
      <group position={g('kuyruk')}><Kuyruk /></group>
    </group>
  );
};

const Kart2 = ({ f, i }) => {
  const p = P[i], s = f - bas(i);
  const gor = interpolate(s, [14, 26, ADIM - 12, ADIM - 2], [0, 1, 1, 0], kis);
  const [x, y] = ekran(p.uc.map((u, k) => u + (p.id === 'servo' && k === 2 ? 1.3 : p.of[k] * ayrik(i, f))));
  const ciz = interpolate(s, [38, 56], [0, 1], ease);
  const bx = 470, by = 470;
  return (
    <AbsoluteFill style={{ opacity: gor }}>
      <svg width={W} height={H} style={{ position: 'absolute' }}>
        <path d={`M${bx} ${by}L${bx + (x - bx) * ciz} ${by + (y - by) * ciz}`} stroke={MUREKKEP} strokeWidth={3} fill="none" />
        {ciz > 0.98 && <circle cx={x} cy={y} r={9} fill="#fff" stroke={MUREKKEP} strokeWidth={4} />}
      </svg>
      <div style={{ position: 'absolute', left: 44, top: 392, width: 426, background: '#fff', borderRadius: 10, padding: '20px 24px 24px', boxShadow: '0 6px 24px rgba(18,40,58,.18)', transform: `translateY(${interpolate(s, [14, 30], [18, 0], { ...kis, easing: Easing.out(Easing.cubic) })}px)` }}>
        <div style={{ color: MAVI, fontSize: 24, fontWeight: 600 }}>Parça {i + 1} / {P.length}</div>
        <div style={{ fontFamily: dar, fontSize: 48, fontWeight: 600, lineHeight: 1.05, margin: '4px 0 8px' }}>{p.ad}</div>
        <div style={{ fontSize: 29, fontWeight: 500, lineHeight: 1.28 }}>{p.metin}</div>
      </div>
    </AbsoluteFill>
  );
};

const Etiketler = ({ f }) => {
  const g = (i) => interpolate(f, [SON + 26 + i * 4, SON + 36 + i * 4, TOPLA - 10, TOPLA], [0, 1, 1, 0], kis);
  return P.map((p, i) => {
    const [x, y] = ekran(p.uc.map((u, k) => u + (p.id === 'servo' && k === 2 ? 1.3 : p.of[k])));
    const ex = x + p.et[0], ey = y + p.et[1], sol = p.et[0] < 0; // sol: etiketin sağ kenarı bu noktada
    return (
      <div key={p.id} style={{ opacity: g(i) }}>
        <svg width={W} height={H} style={{ position: 'absolute', left: 0, top: 0 }}><path d={`M${x} ${y}L${ex + (sol ? -6 : 6)} ${ey}`} stroke={MUREKKEP} strokeWidth={2.5} /><circle cx={x} cy={y} r={5} fill={MUREKKEP} /></svg>
        <div style={{ position: 'absolute', left: ex, top: ey - 19, transform: sol ? 'translateX(-100%)' : 'none', background: '#fff', borderRadius: 6, padding: '3px 11px', fontSize: 24, fontWeight: 600, whiteSpace: 'nowrap' }}><span style={{ color: MAVI }}>{i + 1}</span> {p.ad}</div>
      </div>
    );
  });
};

export const Sokum = () => {
  const f = useCurrentFrame();
  ayarla(olcu, f);
  const i = Math.floor((f - GIRIS) / ADIM);
  const yazi = (a, b) => interpolate(f, [a, a + 12, b - 12, b], [0, 1, 1, 0], kis);
  const baslik = { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontFamily: dar, fontWeight: 600, lineHeight: 1 };
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(#f7fafb, #d9e4eb)', fontFamily, color: MUREKKEP }}>
      <ThreeCanvas width={W} height={H} shadows camera={{ fov: 30 }}>
        <Kamera f={f} />
        <ambientLight intensity={1.1} />
        <hemisphereLight args={['#ffffff', '#9fb8c8', 0.9]} />
        <directionalLight position={[5, 11, 6]} intensity={2} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8} shadow-bias={-0.0005} />
        <Mat />
        <Iha f={f} />
      </ThreeCanvas>
      <div style={{ ...baslik, top: 44, fontSize: 92, opacity: yazi(-20, GIRIS - 2) }}>Bir İHA’nın içinde ne var?</div>
      {i >= 0 && i < P.length && <Kart2 f={f} i={i} />}
      {f >= SON && f < TOPLA && <Etiketler f={f} />}
      <div style={{ ...baslik, top: 44, fontSize: 72, opacity: yazi(TOPLA + 50, SOKUM_SURE + 20) }}>11 parça, tek İHA</div>
    </AbsoluteFill>
  );
};
