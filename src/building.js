// UY: devor, deraza va balkonlar AutoCAD chizmasidagi joyida, ko'rinishi (rang, material, minora) maketdan.
import * as T from 'three';
import { HOUSE, FLOOR, mirrorFloor, floorY, floorH } from './plans.js';
import { BLOCKS, PROJECT } from './data.js';
import { Batch, M, addOpening, addBalcony } from './kit.js';

let s = 3; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, lit = () => { const v = rnd(); return v < 0.42 ? M.glassLit : v < 0.68 ? M.curtain : M.glass; };
const W = HOUSE.w, flip = ([x, z, w, d], k) => (k ? [W - x - w, z, w, d] : [x, z, w, d]);
const put = (b, m, [x, z, w, d], y0, y1) => b.box(m, w, y1 - y0, d, x + w / 2, (y0 + y1) / 2, z + d / 2);
// Faqat tashqi devorlar (A blok koordinatasida); ikki blok orasidagi yon devor ko'rinmaydi
const outer = ([x, z, w, d]) => (x < 0.01 && w <= 0.41) || (z <= 1.2 && d <= 0.41) || (z < 1.2) || z >= 14.79 || (z === 1.2);
const BAYS = [[6, 0, 3.8, 1.3], [15, 0, 3.8, 1.3], [2.95, 15.1, 6.85, 1.3], [15, 15.1, 6.85, 1.3]], LOG = [9.8, 15.1, 5.2, 1.3];
const stairZone = ([x, z, w]) => x >= 9.75 && x + w <= 15.05 && z < 3, logZone = ([x, z, w]) => x >= 9.75 && x + w <= 15.05 && z > 14 && z < 16;
const SIDE = [[2.9, 11.6], [2.9, 9.9, 12.9], [4.1, 11.6], [2.9, 9.9, 12.9], [4.1, 9.9]]; // yon devordagi bezak panellar

function floorMesh(f) {
  const b = new Batch(), H = floorH(f), shop = f === 1, src = FLOOR[shop ? 'shop' : 'flat'];
  for (const k of [0, 1]) {
    const q = k ? mirrorFloor(src) : src;
    src.walls.forEach((w, i) => { if (outer(w)) put(b, shop ? M.stone : stairZone(w) || logZone(w) ? M.clay : M.plaster, q.walls[i], 0, H); });
    src.opens.forEach((o, i) => {
      const bay = !shop && o.t === 'win' && (o.r[1] < 0.1 || o.r[1] > 16);
      if (outer(o.r)) addOpening(b, q.opens[i], H, { wall: shop ? M.stone : stairZone(o.r) || logZone(o.r) ? M.clay : M.plaster, under: shop ? M.stone : bay || o.t === 'stair' ? M.panel : logZone(o.r) ? M.clay : M.plaster, lit });
    });
    // taroqlar qavat oralatib (2 va 4), doim chiqiq devor tomonda
    src.balconies.forEach((bl, i) => addBalcony(b, q.balconies[i], bl.loggia || f % 2 ? 0 : (bl.r[0] < 9 ? 1 : -1) * (k ? -1 : 1)));
    // plitalar
    for (const r of [[0.05, 1.25, 24.75, 13.9], ...(shop ? [] : [...BAYS.map(([x, z, w, d]) => [x + 0.05, z ? z : 0.05, w - 0.1, d - 0.05])])]) put(b, M.roof, flip(r, k), H - 0.2, H);
    if (!shop) { if (f === 2) for (const r of BAYS) put(b, M.panel, flip(r, k), -0.12, 0.02); put(b, M.clay, flip([9.8, 16.2, 5.2, 0.2], k), H - 0.45, H); }
    if (!shop) for (const z of SIDE[f - 2]) put(b, M.panel, k ? [W - 0.02, z, 0.05, 0.85] : [-0.03, z, 0.05, 0.85], 0.35, 2.7);
    if (shop) {
      // hovli tomondagi kirish tamburi, soyabon va zinapoya
      const G = ([x, z, w, d], y0, y1, m = M.clear) => put(b, m, flip([x, z, w, d], k), y0, y1);
      G([9.85, -0.82, 0.06, 2.02], 0.1, 2.8); G([14.95, -0.82, 0.06, 2.02], 0.1, 2.8); G([11.25, -0.85, 3.7, 0.06], 0.1, 2.8); G([10.05, -0.85, 1.2, 0.06], 0.1, 2.3, M.glassLit);
      for (const x of [9.8, 11.2, 12.4, 13.6, 14.92]) G([x, -0.88, 0.1, 0.1], 0, 2.85, M.iron); G([9.8, -0.88, 5.2, 0.1], 2.75, 2.9, M.iron);
      G([9.4, -1.7, 6, 2.95], 2.95, 3.2, M.deck); G([9.8, -2.4, 4.6, 3.6], -0.15, 0, M.paving); G([9.8, 1.0, 5.2, 0.2], 3.2, H, M.clay);
      // do'kon oldi supasi, peshlavha
      G([0.6, 15.2, 24.2, 1.35], -0.15, -0.01, M.paving); G([0.4, 15.18, 24.3, 0.22], 3.12, 3.72, M.iron); G([0.6, 15.38, 24, 0.03], 3.16, 3.2, M.shopGlass);
    }
  }
  put(b, M.iron, [24.75, 1.35, 0.3, 13.7], 0, H); // deformatsiya choki
  const g = b.build(); g.position.y = floorY(f); return g;
}

function roofMesh() {
  const b = new Batch();
  for (const k of [0, 1]) {
    const P = (m, r, y0, y1) => put(b, m, flip(r, k), y0, y1);
    P(M.roof, [0.1, 1.3, 24.8, 13.8], 1.3, 1.5);
    for (const r of [[0, 1.2, 0.25, 14], [0, 1.2, 6, 0.25], [18.8, 1.2, 6.1, 0.25], [0, 14.95, 2.95, 0.25], [21.85, 14.95, 3.05, 0.25]]) { P(M.plaster, r, 0, 2.3); P(M.iron, [r[0] - 0.03, r[1] - 0.03, r[2] + 0.06, r[3] + 0.06], 2.3, 2.37); }
    for (const [x, z, w, d] of BAYS) { P(M.plaster, [x, z, w, d], 0, 2.42); P(M.iron, [x - 0.03, z - 0.03, w + 0.06, d + 0.06], 2.42, 2.5); }
    P(M.clay, [9.8, 14.95, 5.2, 0.25], 0, 2.3); P(M.clay, [9.8, 16.2, 5.2, 0.2], 0, 0.5); P(M.deck, [9.8, 15.1, 5.2, 1.3], 0, 0.2);
    P(M.clay, [9.8, 1.18, 5.2, 7.4], 0, 4.2); P(M.iron, [9.7, 1.08, 5.4, 7.6], 4.2, 4.3); // zina minorasi
    for (const r of [[3.05, 0, 2.95, 1.2], [18.8, 0, 2.95, 1.2], [0, 15.2, 2.95, 1.2], [21.85, 15.2, 2.95, 1.2]]) P(M.deck, r, 0.05, 0.28);
    for (const [x, z] of [[3, 5], [4.5, 11], [20, 5], [18.5, 11.5]]) { P(M.steel, [x, z, 0.7, 0.7], 1.5, 2.3); }
  }
  put(b, M.iron, [24.75, 1.35, 0.3, 13.7], 0, 2.2);
  return b.build();
}

export function buildBlocks(scene, units) {
  const blocks = new Map(), pickers = [], pickMat = new T.MeshBasicMaterial();
  const proto = [...Array.from({ length: PROJECT.floors }, (_, i) => floorMesh(i + 1)), roofMesh()]; proto.at(-1).position.y = floorY(PROJECT.floors + 1);
  for (const b of BLOCKS) {
    const root = new T.Group(); root.position.set(b.x, 0, b.z); root.rotation.y = Math.PI;
    const inner = new T.Group(); inner.position.set(-W / 2, 0, -HOUSE.cz); root.add(inner);
    const floors = proto.map((p) => { const c = p.clone(); inner.add(c); return c; }); // shakllar bitta, faqat joyi boshqa
    for (const u of units.filter((q) => q.block === b.id)) {
      const [x, z, w, d] = u.plan.pick, h = floorH(u.floor);
      const m = new T.Mesh(new T.BoxGeometry(w + 0.1, h - 0.1, d + 0.1), pickMat);
      m.position.set(u.plan.x + x + w / 2, floorY(u.floor) + h / 2, u.plan.z + z + d / 2);
      m.visible = false; m.userData.unit = u; inner.add(m); pickers.push(m); u.picker = m;
    }
    const base = new T.Mesh(new T.BoxGeometry(W - 0.2, 0.1, 13.8), M.roof); base.position.set(W / 2, 0.06, HOUSE.cz); base.receiveShadow = true; inner.add(base); // 1-qavat poydevori
    scene.add(root); root.updateMatrixWorld(true); blocks.set(b.id, { ...b, root, inner, floors });
  }
  return { blocks, pickers };
}
