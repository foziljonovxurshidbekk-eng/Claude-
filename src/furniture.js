import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roomLit } from './kit.js';
const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.8, ...o });
const F = {
  fabric: S('#7f8c86'), linen: S('#efece4'), blanket: S('#5d7a86'), oak: S('#b98f63', { roughness: 0.6 }), dark: S('#2c2f31', { roughness: 0.4 }), white: S('#f6f6f4', { roughness: 0.3 }),
  stone: S('#4b4f50', { roughness: 0.3 }), steel: S('#a9b0b3', { metalness: 0.8, roughness: 0.3 }), leaf: S('#4e7a4a'), pot: S('#c9c0b2'), rug: S('#d8cfbf'), warm: S('#c97f53'), screen: S('#15191c', { roughness: 0.15 }),
};
const goods = ['#c25b4a', '#d9a441', '#4a86a8', '#6a9a5b', '#e8e2d4'].map((c) => S(c));
[...Object.values(F), ...goods].forEach(roomLit);
export const lampShade = S('#f3e6cf', { emissive: '#ffc983', emissiveIntensity: 0 });
const cache = new Map();
const rb = (w, h, d) => { const k = [w, h, d].map((n) => n.toFixed(3)).join(); if (!cache.has(k)) cache.set(k, new RoundedBoxGeometry(w, h, d, 2, Math.min(0.05, w / 4, h / 4, d / 4))); return cache.get(k); };
const cyl = (r1, r2, h) => { const k = `c${r1},${r2},${h}`; if (!cache.has(k)) cache.set(k, new T.CylinderGeometry(r1, r2, h, 20)); return cache.get(k); };

const make = {
  bed(p, _, w = 1.65) {
    p(F.oak, rb(w + 0.1, 0.26, 2.08), 0, 0.17, 0); p(F.oak, rb(w + 0.16, 1, 0.09), 0, 0.5, -1.03); p(F.linen, rb(w, 0.24, 2), 0, 0.4, 0.01);
    p(F.blanket, rb(w + 0.05, 0.1, 1.25), 0, 0.51, 0.39);
    for (const x of w > 1.3 ? [-w / 4, w / 4] : [0]) p(F.white, rb(0.62, 0.15, 0.4), x, 0.58, -0.7);
    if (w > 1.3) for (const x of [-1.1, 1.1]) { p(F.oak, rb(0.42, 0.45, 0.4), x, 0.23, -0.8); p(lampShade, cyl(0.1, 0.14, 0.22), x, 0.6, -0.8); }
  },
  single(p) { make.bed(p, 0, 1.05); },
  wardrobe(p, l = 2) { p(F.linen, rb(l, 2.2, 0.6), 0, 1.1, 0); const n = Math.round(l / 0.55); for (let i = 1; i < n; i++) p(F.dark, rb(0.012, 2, 0.02), -l / 2 + (l * i) / n, 1.1, 0.3); },
  cabinet(p, l = 1.4) { p(F.oak, rb(l, 0.9, 0.34), 0, 0.45, 0); },
  desk(p) { p(F.oak, rb(1.3, 0.05, 0.6), 0, 0.74, 0); for (const x of [-0.6, 0.6]) p(F.dark, rb(0.05, 0.72, 0.5), x, 0.36, 0); p(F.screen, rb(0.6, 0.36, 0.03), 0, 1.0, -0.15); p(F.warm, rb(0.45, 0.08, 0.45), 0, 0.46, 0.55); p(F.warm, rb(0.45, 0.45, 0.06), 0, 0.72, 0.78); },
  sofa(p) { p(F.fabric, rb(2.2, 0.42, 0.95), 0, 0.23, 0); p(F.fabric, rb(2.2, 0.5, 0.22), 0, 0.6, -0.37); for (const x of [-1, 1]) p(F.fabric, rb(0.2, 0.28, 0.95), x, 0.54, 0); for (const x of [-0.45, 0.45]) p(F.linen, rb(0.87, 0.14, 0.7), x, 0.48, 0.1); p(F.warm, rb(0.4, 0.36, 0.14), -0.65, 0.7, -0.15); p(F.dark, cyl(0.015, 0.015, 1.4), -1.32, 0.7, -0.3); p(F.dark, cyl(0.14, 0.14, 0.03), -1.32, 0.02, -0.3); p(lampShade, cyl(0.14, 0.2, 0.28), -1.32, 1.5, -0.3); },
  tv(p) { p(F.oak, rb(1.8, 0.4, 0.38), 0, 0.22, 0); p(F.screen, rb(1.35, 0.76, 0.04), 0, 0.95, -0.08); },
  rug(p) { p(F.rug, rb(2.4, 0.025, 1.6), 0, 0.02, 0); p(F.oak, cyl(0.38, 0.38, 0.05), 0, 0.38, 0); p(F.dark, cyl(0.04, 0.2, 0.36), 0, 0.19, 0); },
  kitchen(p, l = 3) { p(F.white, rb(l, 0.86, 0.6), 0, 0.43, 0); p(F.stone, rb(l + 0.02, 0.05, 0.63), 0, 0.89, 0); p(F.steel, rb(0.55, 0.03, 0.42), -l / 4, 0.92, 0); p(F.screen, rb(0.58, 0.02, 0.5), l / 5, 0.925, 0); p(F.steel, rb(0.65, 1.95, 0.64), l / 2 - 0.32, 0.98, 0); for (let i = 1; i < l / 0.6; i++) p(F.dark, rb(0.012, 0.76, 0.02), -l / 2 + i * 0.6, 0.45, 0.3); },
  table(p) { p(F.oak, rb(1.25, 0.05, 0.8), 0, 0.75, 0); for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0.3]) p(F.dark, rb(0.05, 0.73, 0.05), x, 0.37, z); for (const x of [-0.3, 0.3]) for (const z of [-1, 1]) { p(F.warm, rb(0.42, 0.07, 0.42), x, 0.46, z * 0.58); p(F.warm, rb(0.42, 0.45, 0.05), x, 0.7, z * 0.78); p(F.dark, rb(0.3, 0.42, 0.3), x, 0.22, z * 0.58); } },
  tub(p, l = 1.35) { p(F.white, rb(l, 0.55, 0.75), 0, 0.28, 0); p(F.steel, rb(l - 0.23, 0.02, 0.52), 0, 0.555, 0); },
  toilet(p) { p(F.white, rb(0.38, 0.4, 0.5), 0, 0.2, 0.05); p(F.white, rb(0.4, 0.75, 0.16), 0, 0.38, -0.24); p(F.linen, rb(0.36, 0.04, 0.42), 0, 0.42, 0.09); },
  sink(p) { p(F.oak, rb(0.6, 0.5, 0.42), 0, 0.55, 0); p(F.white, rb(0.62, 0.1, 0.44), 0, 0.84, 0); p(F.steel, cyl(0.02, 0.02, 0.2), 0, 0.97, -0.1); },
  plant(p) { p(F.pot, cyl(0.2, 0.15, 0.36), 0, 0.18, 0); for (let i = 0; i < 7; i++) p(F.leaf, rb(0.1, 0.7, 0.24), Math.sin(i * 0.9) * 0.13, 0.7, Math.cos(i * 0.9) * 0.13, i * 0.9, 0.32); },
  counter(p, l = 2) { p(F.oak, rb(l, 1, 0.6), 0, 0.5, 0); p(F.stone, rb(l + 0.1, 0.05, 0.7), 0, 1.02, 0); p(F.screen, rb(0.35, 0.28, 0.04), 0.3, 1.2, 0); },
  shelf(p, l = 2.4) { for (const y of [0.15, 0.6, 1.05, 1.5]) p(F.white, rb(l, 0.04, 0.7), 0, y, 0); p(F.steel, rb(l, 1.5, 0.04), 0, 0.75, 0); for (const z of [-0.2, 0.2]) for (const y of [0.32, 0.77, 1.22]) for (let i = 0; i < l / 0.4 - 1; i++) p(goods[(i * 3 + Math.round(y * 5) + (z > 0 ? 1 : 0)) % 5], rb(0.3, 0.28, 0.24), -l / 2 + 0.3 + i * 0.4, y, z); },
  rack(p, l = 4) { for (const y of [0.2, 0.8, 1.4]) { p(F.steel, rb(l, 0.04, 0.45), 0, y, 0); for (let i = 0; i < l / 0.6 - 1; i++) p(goods[(i + Math.round(y * 5)) % 5], rb(0.42, 0.36, 0.34), -l / 2 + 0.4 + i * 0.6, y + 0.21, 0); } },
};

/** Xonadon mebeli: bir materialdagi hamma detallar bitta shaklga yig'iladi (tez chizilishi uchun). */
export function furnish(plan) {
  const g = new T.Group(), boxes = (g.userData.boxes = []), b3 = new T.Box3(), by = new Map(), o = new T.Object3D(), c = new T.Object3D(); o.add(c);
  for (const [t, x, z, a, l] of plan.furniture) {
    o.position.set(x, 0.02, z); o.rotation.y = T.MathUtils.degToRad(a);
    const area = new T.Box3(); make[t]((mat, geo, px, py, pz, ry = 0, rx = 0) => {
      c.position.set(px, py, pz); c.rotation.set(rx, ry, 0, 'YXZ'); o.updateMatrixWorld(true);
      const k = geo.index ? geo.toNonIndexed() : geo.clone(); k.clearGroups(); k.applyMatrix4(c.matrixWorld); k.computeBoundingBox(); area.union(b3.copy(k.boundingBox)); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(k);
    }, l);
    if (t !== 'rug') boxes.push([area.min.x, area.min.z, area.max.x - area.min.x, area.max.z - area.min.z]); else boxes.push([x - 0.38, z - 0.38, 0.76, 0.76]);
  }
  for (const [mat, list] of by) { const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = m.receiveShadow = true; g.add(m); list.forEach((k) => k.dispose()); }
  return g;
}
