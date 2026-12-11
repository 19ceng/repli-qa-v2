// Görseldeki İHA'ya benzeyen basit 3B model. Burun +x, yukarı +y, sağ kanat +z.
import React, { useMemo } from 'react';
import * as THREE from 'three';

const Boya = (p) => <meshStandardMaterial color="#e9eef1" roughness={0.45} metalness={0.05} side={THREE.DoubleSide} {...p} />;
const Karbon = (p) => <meshStandardMaterial color="#22282d" roughness={0.5} metalness={0.2} {...p} />;

// Kesitleri birbirine bağlayıp yüzey yapar; atla(i, j) true ise o parça boş kalır.
function yuzey(kesitler, kapali, atla = () => false) {
  const n = kesitler[0].length, g = new THREE.BufferGeometry(), idx = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(kesitler.flat(2), 3));
  for (let i = 0; i < kesitler.length - 1; i++) {
    for (let j = 0; j < (kapali ? n : n - 1); j++) {
      if (atla(i, j)) continue;
      const a = i * n + j, b = i * n + ((j + 1) % n), c = a + n, d = b + n;
      idx.push(a, c, b, b, c, d);
    }
  }
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Gövdenin x noktasındaki yarıçapları
const PROFIL = [[-1.95, 0.1, 0.1], [-1.9, 0.22, 0.2], [-1.75, 0.34, 0.3], [-1.4, 0.46, 0.42], [-0.9, 0.55, 0.5], [0, 0.58, 0.54], [0.8, 0.57, 0.53], [1.4, 0.5, 0.47], [1.7, 0.45, 0.43]];
const yaricap = (x) => {
  let i = 0;
  while (i < PROFIL.length - 2 && PROFIL[i + 1][0] < x) i++;
  const [a, b] = [PROFIL[i], PROFIL[i + 1]], t = (x - a[0]) / (b[0] - a[0]);
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
};
const KAPAK = [-0.95, 0.85]; // üst kapağın kapladığı x aralığı
const ADET = 64;
const kapakAci = (j) => { const t = ((j + 0.5) / ADET) * 360; return t < 52 || t > 308; }; // 0 derece = tepe
const halka = (x, kat = 1) => {
  const [ry, rz] = yaricap(x);
  return Array.from({ length: ADET }, (_, j) => {
    const t = (j / ADET) * 2 * Math.PI, us = (v) => Math.sign(v) * Math.abs(v) ** 0.86;
    return [x, us(Math.cos(t)) * ry * kat, us(Math.sin(t)) * rz * kat];
  });
};

export const Govde = () => {
  const g = useMemo(() => {
    const xs = [...new Set([...Array.from({ length: 74 }, (_, i) => -1.95 + i * 0.05), ...KAPAK])].sort((a, b) => a - b);
    return yuzey(xs.map((x) => halka(x)), true, (i, j) => xs[i] >= KAPAK[0] - 1e-6 && xs[i + 1] <= KAPAK[1] + 1e-6 && kapakAci(j));
  }, []);
  return (
    <group>
      <mesh geometry={g} castShadow receiveShadow><Boya /></mesh>
      <mesh position={[1.695, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.43, 48]} /><meshStandardMaterial color="#39444c" /></mesh>
      <mesh position={[-0.05, -0.22, 0]}><boxGeometry args={[1.8, 0.04, 0.85]} /><meshStandardMaterial color="#4b565e" /></mesh>
      {[-1, 1].map((s) => [0, 1, 2, 3].map((k) => (
        <mesh key={`${s}${k}`} position={[1.0 + k * 0.1, 0.02, s * 0.512]} rotation={[0, s * 0.1, 0]}><boxGeometry args={[0.045, 0.26, 0.03]} /><meshStandardMaterial color="#39444c" /></mesh>
      )))}
    </group>
  );
};

export const Kapak = () => {
  const g = useMemo(() => {
    const xs = Array.from({ length: 37 }, (_, i) => KAPAK[0] + ((KAPAK[1] - KAPAK[0]) * i) / 36);
    const bas = 55, son = 74; // tepe çevresindeki noktalar
    return yuzey(xs.map((x) => { const h = halka(x, 1.012); return Array.from({ length: son - bas + 1 }, (_, k) => h[(bas + k) % ADET]); }), false);
  }, []);
  return (
    <group>
      <mesh geometry={g} castShadow><Boya color="#dfe6ea" /></mesh>
      {[-0.8, 0.7].map((x) => [-1, 1].map((s) => <mesh key={x + '' + s} position={[x, 0.5, s * 0.3]}><sphereGeometry args={[0.03, 12, 12]} /><Karbon /></mesh>))}
    </group>
  );
};

export const Gimbal = () => (
  <group>
    <mesh position={[1.72, 0, 0]} rotation={[0, 0, -Math.PI / 2]} scale={[1, 1.15, 0.96]} castShadow><sphereGeometry args={[0.45, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2]} /><Boya /></mesh>
    <mesh position={[1.72, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.44, 0.44, 0.04, 48]} /><Boya color="#b9c4cb" /></mesh>
    <mesh position={[1.98, -0.34, 0]} castShadow><cylinderGeometry args={[0.2, 0.2, 0.16, 32]} /><Karbon /></mesh>
    <mesh position={[2.0, -0.58, 0]} castShadow><sphereGeometry args={[0.27, 40, 28]} /><Boya color="#c9d2d8" /></mesh>
    <group position={[2.0, -0.58, 0]} rotation={[0, -0.35, -0.35]}>
      <mesh position={[0.22, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.15, 0.17, 0.12, 32]} /><Karbon /></mesh>
      <mesh position={[0.285, 0, 0]} rotation={[0, 0, -Math.PI / 2]}><cylinderGeometry args={[0.11, 0.11, 0.02, 32]} /><meshStandardMaterial color="#274d7a" roughness={0.1} metalness={0.6} /></mesh>
    </group>
  </group>
);

export const Antenler = () => [-1, 1].map((s) => (
  <group key={s} position={[1.15, 0.45, s * 0.2]} rotation={[s * 0.18, 0, 0]}>
    <mesh position={[0, 0.06, 0]}><cylinderGeometry args={[0.06, 0.07, 0.14, 20]} /><Karbon color="#39444c" /></mesh>
    <mesh position={[0, 0.5, 0]} castShadow><cylinderGeometry args={[0.028, 0.035, 0.85, 16]} /><Karbon /></mesh>
  </group>
));

export const Kart = () => (
  <group position={[-0.3, 0.2, 0]}>
    <mesh castShadow><boxGeometry args={[0.62, 0.04, 0.46]} /><meshStandardMaterial color="#1f7a4d" roughness={0.6} /></mesh>
    <mesh position={[-0.04, 0.045, 0]}><boxGeometry args={[0.2, 0.05, 0.2]} /><Karbon /></mesh>
    <mesh position={[0.19, 0.04, 0.11]}><boxGeometry args={[0.1, 0.04, 0.1]} /><Karbon /></mesh>
    <mesh position={[0.19, 0.04, -0.1]}><boxGeometry args={[0.12, 0.03, 0.08]} /><meshStandardMaterial color="#c9b458" metalness={0.5} roughness={0.35} /></mesh>
    {[-0.16, -0.05, 0.06, 0.17].map((x) => <mesh key={x} position={[x, 0.05, 0.2]}><boxGeometry args={[0.08, 0.07, 0.05]} /><meshStandardMaterial color="#f2f2ee" /></mesh>)}
    <mesh position={[-0.25, 0.05, -0.1]}><boxGeometry args={[0.07, 0.07, 0.16]} /><meshStandardMaterial color="#aeb8be" metalness={0.7} roughness={0.3} /></mesh>
  </group>
);

export const Batarya = () => (
  <group position={[0.42, 0.0, 0]}>
    <mesh castShadow><boxGeometry args={[0.72, 0.28, 0.42]} /><Karbon /></mesh>
    <mesh position={[0.1, 0, 0]}><boxGeometry args={[0.3, 0.286, 0.426]} /><meshStandardMaterial color="#f0a51e" roughness={0.6} /></mesh>
    {[[-0.06, '#d4302b'], [0.06, '#15191c']].map(([z, r]) => (
      <mesh key={z} position={[-0.42, 0.05, z]} rotation={[0, 0, Math.PI / 2 + 0.3]}><cylinderGeometry args={[0.025, 0.025, 0.18, 12]} /><meshStandardMaterial color={r} /></mesh>
    ))}
    <mesh position={[-0.53, 0.02, 0]}><boxGeometry args={[0.1, 0.1, 0.18]} /><meshStandardMaterial color="#e3c01b" /></mesh>
  </group>
);

export const Esc = () => (
  <group position={[-0.75, 0.02, 0]}>
    <mesh castShadow><boxGeometry args={[0.36, 0.11, 0.24]} /><meshStandardMaterial color="#39444c" roughness={0.5} /></mesh>
    {[-0.12, -0.06, 0, 0.06, 0.12].map((x) => <mesh key={x} position={[x, 0.07, 0]}><boxGeometry args={[0.025, 0.05, 0.22]} /><meshStandardMaterial color="#9aa7af" metalness={0.6} roughness={0.3} /></mesh>)}
    {[[-0.07, '#d4302b'], [0, '#e3c01b'], [0.07, '#1f6fb2']].map(([z, r]) => (
      <mesh key={z} position={[-0.27, 0, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.022, 0.022, 0.2, 12]} /><meshStandardMaterial color={r} /></mesh>
    ))}
  </group>
);

// Kanat kesiti (NACA benzeri)
const KESIT = (() => {
  const y = (u) => 5 * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4);
  const us = Array.from({ length: 15 }, (_, i) => (1 - Math.cos((i / 14) * Math.PI)) / 2);
  return [...us.map((u) => [u, y(u) + 0.12 * u * (1 - u) * 4 * 0.25]), ...us.slice(1, -1).reverse().map((u) => [u, -y(u) * 0.75])];
})();
// dilim: [açıklık, hücum kenarı x, veter, kalınlık]
const kanatGeo = (dilimler, yon = 1) => yuzey(dilimler.map(([z, x, c, t]) => KESIT.map(([u, h]) => [x - u * c, h * c * t, z * yon])), true);
const KANAT = [[0.5, 0.5, 1.05, 0.13], [1.6, 0.46, 0.96, 0.13], [3, 0.36, 0.8, 0.12], [3.8, 0.26, 0.66, 0.11], [4.0, 0.18, 0.5, 0.08], [4.06, 0.05, 0.26, 0.03]];
const KUYRUK = [[0, 0.3, 0.72, 0.1], [0.9, 0.12, 0.56, 0.09], [1.35, -0.02, 0.42, 0.08], [1.42, -0.1, 0.26, 0.03]];

export const Kanat = ({ yon }) => {
  const g = useMemo(() => kanatGeo(KANAT, yon), [yon]);
  const kok = useMemo(() => new THREE.ShapeGeometry(new THREE.Shape(KESIT.map(([u, h]) => new THREE.Vector2(0.5 - u * 1.05, h * 1.05 * 0.13)))), []);
  return (
    <group position={[0, 0.3, 0]}>
      <mesh geometry={g} castShadow receiveShadow><Boya /></mesh>
      <mesh geometry={kok} position={[0, 0, yon * 0.5]}><meshStandardMaterial color="#aab6be" side={THREE.DoubleSide} /></mesh>
      {[0.22, -0.2].map((x) => <mesh key={x} position={[x, 0, yon * 0.55]} rotation={[Math.PI / 2, 0, 0]} castShadow><cylinderGeometry args={[0.045, 0.045, 1.0, 20]} /><Karbon /></mesh>)}
      <mesh position={[-0.31, 0.045, yon * 2.75]} rotation={[0, yon * 0.02, 0]}><boxGeometry args={[0.018, 0.02, 1.7]} /><meshStandardMaterial color="#7d8b95" /></mesh>
    </group>
  );
};

export const Servo = () => (
  <group position={[-0.12, 0.3, 2.3]}>
    <mesh castShadow><boxGeometry args={[0.26, 0.2, 0.13]} /><Karbon /></mesh>
    <mesh position={[0, 0.03, 0]}><boxGeometry args={[0.36, 0.03, 0.13]} /><Karbon /></mesh>
    <mesh position={[0.06, 0.13, 0]}><cylinderGeometry args={[0.05, 0.05, 0.07, 20]} /><meshStandardMaterial color="#c9b458" metalness={0.6} roughness={0.3} /></mesh>
    <mesh position={[-0.02, 0.17, 0]}><boxGeometry args={[0.26, 0.025, 0.05]} /><meshStandardMaterial color="#f5f5f2" /></mesh>
  </group>
);

export const Motor = ({ aci }) => (
  <group position={[-1.85, 0.36, 0]}>
    <mesh position={[0.22, -0.06, 0]} rotation={[0, 0, Math.PI / 2 - 0.1]} castShadow><cylinderGeometry args={[0.14, 0.2, 0.4, 28]} /><Boya color="#dfe6ea" /></mesh>
    <mesh rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.16, 0.16, 0.22, 32]} /><Karbon color="#39444c" /></mesh>
    <mesh position={[-0.12, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.163, 0.163, 0.03, 32]} /><meshStandardMaterial color="#c9b458" metalness={0.6} roughness={0.3} /></mesh>
    <group position={[-0.24, 0, 0]} rotation={[aci, 0, 0]}>
      <mesh rotation={[0, 0, Math.PI / 2]}><sphereGeometry args={[0.09, 20, 20]} /><Karbon /></mesh>
      {[0, Math.PI].map((t) => (
        <group key={t} rotation={[t, 0, 0]}><mesh position={[0, 0.33, 0]} rotation={[0, 0.5, 0]} scale={[0.35, 1, 1]} castShadow><capsuleGeometry args={[0.06, 0.5, 6, 16]} /><Karbon /></mesh></group>
      ))}
    </group>
  </group>
);

export const Kuyruk = () => {
  const g = useMemo(() => kanatGeo(KUYRUK), []);
  return (
    <group position={[0, -0.12, 0]}>
      <mesh position={[-2.9, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[0.085, 0.1, 2.8, 24]} /><Karbon /></mesh>
      <mesh position={[-4.2, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.13, 0.5, 8, 24]} /><Boya /></mesh>
      {[-1, 1].map((s) => <group key={s} position={[-4.1, 0.06, 0]} rotation={[-Math.PI / 2 + s * 0.75, 0, 0]}><mesh geometry={g} castShadow><Boya /></mesh></group>)}
    </group>
  );
};
