import * as T from 'three';
import { BLOCK, SLOTS, CORE } from './plans.js';
import { BLOCKS, PROJECT } from './data.js';
import { Batch, M, addWall, addBalcony } from './kit.js';

let s = 3; const lit = () => (s = (s * 16807) % 2147483647) / 2147483647 < 0.45;

function floorMesh(b, f) {
  const k = new Batch(), H = BLOCK.h, shop = b.shops && f === 1;
  SLOTS.forEach((slot, i) => {
    const plan = shop ? slot.shop : slot.flat;
    const mat = shop ? M.band : i === 2 || f === 1 ? M.brick : M.plaster;
    plan.walls.filter((v) => v.k === 'ext').forEach((v) => addWall(k, v, slot.x, slot.z, H - 0.05, { mat, lit, grow: mat === M.brick ? 0.04 : 0 }));
    if (f > 1) addBalcony(k, plan, slot.x, slot.z);
  });
  // Kirish (1-qavat) yoki zina derazasi
  const front = CORE.walls[0];
  addWall(k, f === 1 ? { ...front, o: [{ t: 'shopdoor', c: 14, w: 2.2 }] } : front, 0, 0, H - 0.05, { mat: M.brick, lit, grow: 0.05 });
  if (f === 1) k.box(M.band, 4.4, 0.18, 2.2, 14, 2.95, -1.2).box(M.steel, 0.12, 2.9, 0.12, 12, 1.45, -2.1).box(M.steel, 0.12, 2.9, 0.12, 16, 1.45, -2.1);
  k.box(M.band, BLOCK.w + 0.42, 0.2, BLOCK.d + 0.42, 14, H - 0.1, 7);
  k.box(M.roof, BLOCK.w, 0.02, BLOCK.d, 14, H, 7); // qirqilganda ko'rinadigan plita
  const g = k.build(); g.position.y = (f - 1) * H; return g;
}

function roofMesh() {
  const k = new Batch(), { w, d } = BLOCK;
  k.box(M.roof, w, 0.1, d, w / 2, 0.05, d / 2);
  k.box(M.plaster, w + 0.4, 0.9, 0.25, w / 2, 0.45, 0).box(M.plaster, w + 0.4, 0.9, 0.25, w / 2, 0.45, d).box(M.plaster, 0.25, 0.9, d, 0, 0.45, d / 2).box(M.plaster, 0.25, 0.9, d, w, 0.45, d / 2);
  k.box(M.brick, 4, 2.6, 5, 14, 1.3, 2.7).box(M.band, 4.4, 0.18, 5.4, 14, 2.65, 2.7);
  for (const x of [4, 7, 21, 24]) k.box(M.steel, 1.4, 0.9, 1, x, 0.55, 9.5);
  return k.build();
}

export function buildBlocks(scene, units) {
  const blocks = new Map(), pickers = [];
  const pickMat = new T.MeshBasicMaterial();
  for (const b of BLOCKS) {
    const root = new T.Group(); root.position.set(b.x, 0.15, b.z); if (b.flip) root.rotation.y = Math.PI;
    const inner = new T.Group(); inner.position.set(-BLOCK.w / 2, 0, -BLOCK.d / 2); root.add(inner);
    const floors = [];
    for (let f = 1; f <= PROJECT.floors; f++) { const m = floorMesh(b, f); inner.add(m); floors.push(m); }
    const roof = roofMesh(); roof.position.y = PROJECT.floors * BLOCK.h; inner.add(roof); floors.push(roof);
    floors.forEach((m) => { m.userData.y = m.position.y; });
    for (const u of units.filter((q) => q.block === b.id)) {
      const slot = SLOTS[u.slot], p = u.plan;
      const m = new T.Mesh(new T.BoxGeometry(p.w + 0.36, BLOCK.h - 0.1, p.d + 0.36), pickMat);
      m.position.set(slot.x + p.w / 2, (u.floor - 0.5) * BLOCK.h, slot.z + p.d / 2);
      m.visible = false; m.userData.unit = u; inner.add(m); pickers.push(m); u.picker = m;
    }
    scene.add(root); root.updateMatrixWorld(true);
    blocks.set(b.id, { ...b, root, inner, floors });
  }
  return { blocks, pickers };
}
