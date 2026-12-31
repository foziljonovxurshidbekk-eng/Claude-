// ASOSIY YO'L: 15 m, to'rt qator. O'rni va eni sun'iy yo'ldosh suratidan o'lchangan. Ikki chekkasida panjara, narigi panjara ortida trotuar.
import * as T from 'three';
import { watch } from './vision.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { M } from './kit.js';
import { faceted } from './tex.js';
import { ground } from './nature.js';

export const ROAD = { z: -34.4, w: 15, far: [-46, -42.7], x: [-1282, 670], lanes: [-28.8, -32.5, -36.3, -40] };
const N = ROAD.z + ROAD.w / 2, F = ROAD.z - ROAD.w / 2; // yaqin va narigi chekka
const GATES = [[139.7, 148.7], [16.7, 25.7], [-106.3, -97.3]]; // hovlilarga kirish: uylar orasida
export const FENCE = { near: N + 0.45, far: F - 0.45, x: [-420, 460] };
/** Uylar bilan yo'l orasidagi daraxtlar qatori: [x, z, nav, kattaligi] */
export const roadTrees = () => { const out = []; let i = 0; for (let x = -640; x < 560; x += 6.6, i++) { const j = Math.sin(i * 12.9) * 1.1; if (!GATES.some(([a, b]) => x + j > a - 2.6 && x + j < b + 2.6)) out.push([x + j, -23.9 + Math.sin(i * 7.7) * 0.5, i % 4, 0.78 + 0.16 * Math.sin(i * 5.1)]); } return out; };
export const roadLamps = () => { const out = []; for (let x = -170; x < 230; x += 32) out.push([x, N + 0.9, Math.PI / 2], [x + 16, F - 0.95, -Math.PI / 2]); return out.filter(([x, z]) => z < -30 || !GATES.some(([a, b]) => x > a - 1 && x < b + 1)); };

const slab = (x0, x1, z0, z1, y, h = 0) => { const g = h ? new T.BoxGeometry(x1 - x0, h, z1 - z0) : new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2); return g.translate((x0 + x1) / 2, h ? y - h / 2 : y, (z0 + z1) / 2); };
export function buildRoad(scene) {
  const root = new T.Group(); scene.add(root);
  const add = (list, m, cast = false) => { const q = new T.Mesh(faceted(mergeGeometries(list)), m); q.receiveShadow = true; q.castShadow = cast; root.add(q); return q; };
  const over = (m, u) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: u }), [x0, x1] = ROAD.x;
  const split = (a, b, f) => { let p = a; const out = []; for (const [g, h] of [...GATES].reverse()) { out.push(f(p, g)); p = h; } out.push(f(p, b)); return out; };
  add([slab(x0, x1, F, N, 0.03), ...GATES.map(([a, b]) => slab(a, b, N, -21.8, 0.035))], over(Object.assign(M.asphalt.clone(), { color: new T.Color('#b9babd') }), -20));
  add(split(x0, x1, (a, b) => slab(a, b, N, -21.8, 0.13)), over(ground(0.42, ['.9', '.94', '.86']), -18));
  add([slab(x0, -162, -21.8, -18.9, 0.1), slab(225, x1, -21.8, -18.9, 0.1)], over(ground(0.42, ['.95', '.97', '.9']), -16)); // loyihadan tashqarida yo'l yoqasi o't
  add([slab(x0, x1, ROAD.far[0], F, 0.06)], over(ground(0.8, ['1', '1', '1']), -14));
  add([slab(-430, 470, F - 3.6, F - 0.75, 0.16, 0.2)], M.paving);
  // bordyur
  add([...split(x0, x1, (a, b) => slab(a, b, N, N + 0.18, 0.17, 0.3)), slab(x0, x1, F - 0.18, F, 0.17, 0.3), ...split(-162, 225, (a, b) => slab(a, b, -21.95, -21.8, 0.17, 0.3))], new T.MeshStandardMaterial({ color: '#a7a49c', roughness: 0.95 }));
  // chiziqlar: o'rtada ikkita yaxlit, qatorlar orasida uzuq-uzuq, chekkada yaxlit
  const L = []; for (const d of [-0.16, 0.16]) L.push(slab(x0, x1, ROAD.z + d - 0.06, ROAD.z + d + 0.06, 0.05)); for (const z of [N - 0.35, F + 0.35]) L.push(slab(x0, x1, z - 0.06, z + 0.06, 0.05));
  for (const z of [ROAD.z + 3.7, ROAD.z - 3.7]) for (let x = -620; x < 620; x += 8) L.push(slab(x, x + 3, z - 0.06, z + 0.06, 0.05));
  add(L, over(M.line.clone(), -40));
  // panjara: 2,5 m lik bo'laklar
  const B = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z), one = mergeGeometries([B(0.07, 1.05, 0.07, -1.25, 0.6, 0), B(2.5, 0.05, 0.04, 0, 1.06, 0), B(2.5, 0.04, 0.04, 0, 0.32, 0), ...Array.from({ length: 11 }, (_, i) => B(0.022, 0.74, 0.022, -1.04 + i * 0.208, 0.69, 0))]);
  const metal = new T.MeshStandardMaterial({ color: '#dfe2e0', roughness: 0.45, metalness: 0.25 }), o = new T.Object3D(), cells = new Map();
  for (const z of [FENCE.near, FENCE.far]) for (let x = FENCE.x[0]; x < FENCE.x[1]; x += 2.5) { if (z === FENCE.near && GATES.some(([a, b]) => x + 1.3 > a && x - 1.3 < b)) continue; const k = `${Math.floor(x / 80)},${z}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, z]); }
  for (const c of cells.values()) { const m = new T.InstancedMesh(one, metal, c.length); c.forEach(([x, z], i) => { o.position.set(x, 0.08, z); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = m.receiveShadow = true; watch(m); root.add(m); }
}
