// Hudud: yo'llar, ko'kalamzor, bolalar maydonchasi, daraxtlar, chiroqlar, atrofdagi shahar
import * as T from 'three';
import { Batch, M } from './kit.js';

const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
let seed = 11; const rnd = (a = 0, b = 1) => a + ((seed = (seed * 16807) % 2147483647) / 2147483647) * (b - a);
const at = (g, x, y, z) => g.translate(x, y, z);
const red = S('#d9583f'), yellow = S('#efb630'), blue = S('#3f87b5'), rubber = S('#c98a62'), rubber2 = S('#6fa3a0'), bench = S('#a5794c');
export const lampMat = S('#fff4dc', { emissive: '#ffd79a', emissiveIntensity: 0 });
export const leafMats = [S('#5f8a43'), S('#7a9b4c'), S('#4c7a41')];
const city = S('#c3c4c2'); const trunk = S('#6d5642');
export const cityLit = city;

export const LOOPS = { road: [66, 52], walk: [58.5, 44.5], yard: [53, 19] };

export function buildSite(scene) {
  const b = new Batch();
  b.box(M.grass, 900, 0.1, 900, 0, -0.06, 0);
  b.box(M.asphalt, 142, 0.06, 114, 0, 0, 0);                 // halqa yo'l
  b.box(M.paving, 121, 0.2, 93, 0, 0, 0);                    // hudud plitkasi
  for (const s of [-1, 1]) { b.box(M.asphalt, 900, 0.05, 9, 0, 0, s * 52); b.box(M.asphalt, 9, 0.05, 900, s * 66, 0, 0); }
  for (let i = -420; i < 420; i += 6) if (Math.abs(i) < 58 || Math.abs(i) > 74) for (const s of [-1, 1]) b.box(M.line, 2.6, 0.02, 0.14, i, 0.035, s * 52);
  for (let i = -420; i < 420; i += 6) if (Math.abs(i) < 44 || Math.abs(i) > 60) for (const s of [-1, 1]) b.box(M.line, 0.14, 0.02, 2.6, s * 66, 0.035, i);
  // Hovlidagi maysazorlar
  for (const s of [-1, 1]) b.box(M.grass, 32, 0.12, 30, s * 32.5, 0.1, 0);
  b.box(M.grass, 121, 0.12, 4, 0, 0.1, -41);
  // Bolalar maydonchasi
  b.add(rubber, at(new T.CylinderGeometry(12, 12, 0.08, 64), 0, 0.13, 0)).add(rubber2, at(new T.CylinderGeometry(5, 5, 0.1, 48), -4, 0.14, 2));
  // sirpanchiq
  for (const [x, z] of [[-7, -5], [-5, -5], [-7, -3], [-5, -3]]) b.box(blue, 0.12, 2.9, 0.12, x, 1.6, z);
  b.box(yellow, 2.1, 0.12, 2.1, -6, 1.5, -4); b.add(red, at(new T.ConeGeometry(1.9, 1.1, 4, 1).rotateY(Math.PI / 4), -6, 3.5, -4));
  b.add(red, at(new T.BoxGeometry(0.8, 0.08, 3.2).rotateX(0.48), -6, 0.85, -1.5));
  for (let i = 0; i < 5; i++) b.box(yellow, 0.8, 0.07, 0.25, -6, 0.3 + i * 0.27, -6.1 + i * 0.22);
  // arg'imchoq ustunlari
  for (const x of [3, 8]) for (const s of [-1, 1]) b.add(blue, at(new T.CylinderGeometry(0.06, 0.06, 2.7, 8).rotateX(s * 0.35), x, 1.4, -5 + s * 0.45));
  b.box(blue, 5.2, 0.1, 0.1, 5.5, 2.65, -5);
  b.add(yellow, at(new T.CylinderGeometry(1.4, 1.4, 0.12, 32), 5, 0.4, 4.5)); b.add(red, at(new T.TorusGeometry(1.2, 0.05, 8, 32).rotateX(Math.PI / 2), 5, 1, 4.5));
  for (const [x, z] of [[-14, 6], [-14, -6], [14, 6], [14, -6], [-30, 17], [-10, 17], [10, 17], [30, 17], [-30, -17], [30, -17]]) { const v = Math.abs(x) === 14; b.box(bench, v ? 0.5 : 2, 0.08, v ? 2 : 0.5, x, 0.6, z).box(M.frame, v ? 0.4 : 1.7, 0.42, v ? 1.7 : 0.4, x, 0.35, z); }
  // atrofdagi shahar
  for (let i = 0; i < 230; i++) {
    const a = rnd(0, 6.283), r = rnd(125, 400), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(Math.abs(x) - 66) < 20 || Math.abs(Math.abs(z) - 52) < 20) continue;
    const h = rnd(5, 17) + (r > 260 ? rnd(0, 16) : 0); b.box(city, rnd(12, 28), h, rnd(12, 26), x, h / 2, z);
  }
  // chiroq ustunlari
  const lamps = [];
  const lamp = (x, z) => { b.add(M.frame, at(new T.CylinderGeometry(0.05, 0.08, 4.4, 8), x, 2.3, z)); b.add(lampMat, at(new T.SphereGeometry(0.24, 12, 8), x, 4.6, z)); lamps.push([x, z]); };
  for (const x of [-46, -16, 16, 46]) for (const z of [-17, 17]) lamp(x, z);
  for (const x of [-54, -18.5, 18.5, 54]) lamp(x, 43);
  scene.add(b.build());

  const lights = [[-16, -14], [16, 14], [-37, 42], [37, 42], [0, 42], [46, -17]].map(([x, z]) => { const l = new T.PointLight('#ffd19a', 0, 34, 1.6); l.position.set(x, 5, z); scene.add(l); return l; });

  // Daraxtlar
  const spots = [];
  while (spots.length < 46) { const x = rnd(17.5, 48) * (rnd() < 0.5 ? -1 : 1), z = rnd(-14, 14); if (spots.every(([a, c]) => Math.hypot(a - x, c - z) > 3.4)) spots.push([x, z]); }
  for (let x = -56; x <= 56; x += 8) { spots.push([x, -41]); if (Math.abs(Math.abs(x) - 18) < 4) spots.push([x, 41]); }
  for (let i = 0; i < 150; i++) { const a = rnd(0, 6.28), r = rnd(95, 260), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(Math.abs(x) - 66) > 9 && Math.abs(Math.abs(z) - 52) > 9) spots.push([x, z]); }
  const tg = new T.InstancedMesh(new T.CylinderGeometry(0.09, 0.16, 2.2, 6), trunk, spots.length);
  const geo = new T.IcosahedronGeometry(1, 2); { const p = geo.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.13 * Math.sin(v.x * 9 + v.y * 5) * Math.cos(v.z * 8); p.setXYZ(i, v.x * n, v.y * n, v.z * n); } geo.computeVertexNormals(); }
  const crowns = leafMats.map((m) => new T.InstancedMesh(geo, m, spots.length * 3));
  const cnt = [0, 0, 0], o = new T.Object3D();
  spots.forEach(([x, z], i) => {
    const k = rnd(0.8, 1.3), c = i % 3;
    o.rotation.set(0, rnd(0, 6), 0); o.scale.setScalar(k); o.position.set(x, 1.15 * k, z); o.updateMatrix(); tg.setMatrixAt(i, o.matrix);
    for (let j = 0; j < 3; j++) { const s = k * rnd(1, 1.5); o.scale.set(s, s * 0.95, s); o.position.set(x + rnd(-0.7, 0.7), k * (2.7 + j * 0.75), z + rnd(-0.7, 0.7)); o.rotation.set(0, rnd(0, 6), 0); o.updateMatrix(); crowns[c].setMatrixAt(cnt[c]++, o.matrix); }
  });
  crowns.forEach((m, i) => { m.count = cnt[i]; }); [tg, ...crowns].forEach((m) => { m.castShadow = m.receiveShadow = true; scene.add(m); });
  return { lights, swing: { x: [4.3, 6.7], y: 2.6, z: -5 } };
}
