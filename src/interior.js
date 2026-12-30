import * as T from 'three';
import { Batch, M, addWall, addBalcony } from './kit.js';
import { CORE, SLOTS, netRooms } from './plans.js';
import { furnish } from './furniture.js';

export const CUT = 2.4; // devorlar shu balandlikda qirqiladi

export const dimMat = new T.LineBasicMaterial({ color: '#1d2226', depthTest: false, transparent: true });

export function interior(unit) {
  const { plan } = unit, slot = SLOTS[unit.slot], g = new T.Group(), b = new Batch();
  b.box(M.band, plan.w + 0.3, 0.2, plan.d + 0.3, plan.w / 2, -0.11, plan.d / 2);
  for (const q of plan.list) b.box(M[q.f], q.w, 0.02, q.d, q.x + q.w / 2, 0.005, q.z + q.d / 2);
  for (const v of plan.walls) addWall(b, v, 0, 0, CUT, { mat: M.wall, cap: M.cap, inside: true });
  if (unit.floor > 1) addBalcony(b, plan, 0, 0);
  g.add(b.build());
  const furniture = furnish(plan); g.add(furniture);
  g.position.set(slot.x, 0, slot.z);

  // Har xonaga chiroq; uzun xonaga bir nechta
  const lamps = [];
  for (const q of netRooms(plan)) {
    const nx = Math.max(1, Math.round(q.w / 3.6)), nz = Math.max(1, Math.round(q.d / 3.6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lamps.push({ x: q.x + (q.w * (i + 0.5)) / nx, z: q.z + (q.d * (j + 0.5)) / nz, r: [q.x, q.z, q.x + q.w, q.z + q.d] });
  }

  // O'lcham chiziqlari va yozuvlari
  const pts = [], labels = [], y = CUT + 0.1;
  const seg = (x1, z1, x2, z2) => {
    pts.push(x1, y, z1, x2, y, z2); const h = z1 === z2, t = 0.12;
    for (const [x, z] of [[x1, z1], [x2, z2]]) pts.push(x - (h ? 0 : t), y, z - (h ? t : 0), x + (h ? 0 : t), y, z + (h ? t : 0));
  };
  const dim = (v, x, z) => labels.push({ type: 'dim', text: v.toFixed(2), pos: new T.Vector3(x, y, z) });
  for (const q of netRooms(plan)) {
    labels.push({ type: 'room', text: q.n, sub: `${q.area.toFixed(1)} m²`, pos: new T.Vector3(q.x + q.w / 2, 0.9, q.z + q.d / 2) });
    const zl = q.z + 0.22, xl = q.x + 0.25;
    seg(q.x, zl, q.x + q.w, zl); dim(q.w, q.x + q.w * 0.62, zl);
    seg(xl, q.z, xl, q.z + q.d); dim(q.d, xl, q.z + q.d * 0.66);
  }
  const n = plan.balcony?.side === 'n';
  const zo = n ? plan.d + 0.95 : -0.95;
  seg(-0.15, zo, plan.w + 0.15, zo); dim(plan.w + 0.3, plan.w / 2, zo);
  seg(-0.95, -0.15, -0.95, plan.d + 0.15); dim(plan.d + 0.3, -0.95, plan.d / 2);
  const lines = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), dimMat);
  lines.renderOrder = 10; g.add(lines);
  return { group: g, furniture, lines, labels, lamps };
}

export const CORE_LAMPS = [{ x: 13, z: 2.5, r: [12, 0, 16, 7] }, { x: 14, z: 6, r: [12, 0, 16, 7] }, { x: 12, z: 7.7, r: [10, 7, 18, 8.4] }, { x: 16, z: 7.7, r: [10, 7, 18, 8.4] }];

export function coreInterior() {
  const b = new Batch();
  b.box(M.core, 4, 0.02, 7, 14, 0.005, 3.5).box(M.core, 8, 0.02, 1.4, 14, 0.006, 7.7);
  CORE.walls.forEach((v) => addWall(b, v, 0, 0, CUT, { mat: M.wall, cap: M.cap, inside: true }));
  b.box(M.steel, 1.5, 2.2, 1.7, 15.05, 1.1, 3.7);
  for (let i = 0; i < 9; i++) b.box(M.roof, 0.9, 0.17 * (i + 1), 0.3, 12.65, 0.085 * (i + 1), 3.9 - i * 0.3).box(M.roof, 0.9, 0.1, 0.3, 13.6, 1.55 + i * 0.09, 1.5 + i * 0.3);
  return b.build();
}
