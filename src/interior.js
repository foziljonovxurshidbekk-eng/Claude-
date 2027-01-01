import * as T from 'three';
import { Batch, M, addOpening, addBalcony } from './kit.js';
import { CORE, FLOOR, SECTIONS, HOUSE, mirrorFloor, roomArea } from './plans.js';
import { furnish, ceilLamp } from './furniture.js';

export const CUT = 2.4; // devorlar shu balandlikda qirqiladi
let H = CUT; // ko'z balandligida yurilganda devorlar shiftgacha
export const dimMat = new T.LineBasicMaterial({ color: '#1d2226', depthTest: false, transparent: true });

const wallBox = (b, [x, z, w, d]) => { b.box(M.wall, w, H, d, x + w / 2, H / 2, z + d / 2); if (H === CUT) b.box(M.cap, w, 0.03, d, x + w / 2, CUT + 0.015, z + d / 2); };
const biggest = (q) => q.parts.reduce((a, c) => (c[2] * c[3] > a[2] * a[3] ? c : a));

/** Xonaning (L shaklida bo'lsa ham) bo'yi va eni: qayerdan qayergacha o'lchanadi. */
export function roomDims(q) {
  const [x, z, w, d] = biggest(q), span = (at, i) => { let [a, c] = [q.parts.find((p) => p[0] === x && p[1] === z)[i], 0]; c = a + (i ? d : w); for (let n = 0; n < 4; n++) for (const p of q.parts) if (at > p[1 - i] && at < p[1 - i] + p[3 - i] && p[i] <= c + 0.03 && p[i] + p[2 + i] >= a - 0.03) { a = Math.min(a, p[i]); c = Math.max(c, p[i] + p[2 + i]); } return [a, c]; };
  const zl = z + Math.min(0.3, d / 4), xl = x + w * 0.66, [x1, x2] = span(zl, 0), [z1, z2] = span(xl, 1), off = (v, o) => (o && Math.abs(v - o) < 0.16 ? o : v);
  return { zl, xl, x1, x2, z1, z2, w: off(x2 - x1, q.dims?.[0]), d: off(z2 - z1, q.dims?.[1]), c: [x + w / 2, z + d / 2] };
}
/** Tashqi o'lcham: devor chetidan chetigacha. */
export const outerBox = (plan) => { const a = [...plan.walls, ...plan.cols]; return [Math.min(...a.map((r) => r[0])), Math.min(...a.map((r) => r[1])), Math.max(...a.map((r) => r[0] + r[2])), Math.max(...a.map((r) => r[1] + r[3]))]; };

/** Devor pardozi: hammomda kafel, qolgan xonalarda plintus. Eshik o'rinlari ochiq qoladi. */
function finish(b, plan) {
  const solid = [...plan.walls, ...plan.cols].map((r) => [r, H]);
  for (const q of plan.list) for (const [x, z, w, d] of q.parts) for (const [[a, c, e, f], top] of solid) {
    const bath = q.n === 'Hammom', h = bath ? top : 0.08, t = bath ? 0.012 : 0.016, mat = bath ? M.kafel : M.plinth;
    const x1 = Math.max(x, a), x2 = Math.min(x + w, a + e), z1 = Math.max(z, c), z2 = Math.min(z + d, c + f), near = (u, v) => Math.abs(u - v) < 0.07;
    if (x2 - x1 > 0.02) { if (near(c + f, z)) b.box(mat, x2 - x1, h, t, (x1 + x2) / 2, h / 2, c + f + 0.002 + t / 2); if (near(c, z + d)) b.box(mat, x2 - x1, h, t, (x1 + x2) / 2, h / 2, c - 0.002 - t / 2); }
    if (z2 - z1 > 0.02) { if (near(a + e, x)) b.box(mat, t, h, z2 - z1, a + e + 0.002 + t / 2, h / 2, (z1 + z2) / 2); if (near(a, x + w)) b.box(mat, t, h, z2 - z1, a - 0.002 - t / 2, h / 2, (z1 + z2) / 2); }
  }
  // quvur shaxtasining tuynugi hammom tomondan kafel lyuk bilan yopiladi
  for (const q of plan.list) if (q.n === 'Hammom') for (const [x, z, w, d] of q.parts) for (const [e, s] of [[z, -1], [z + d, 1]]) {
    const at = (u) => [...plan.walls, ...plan.cols, ...plan.opens.map((o) => o.r), ...plan.list.flatMap((c) => c.parts)].some(([a, c, W, D]) => u > a && u < a + W && e + s * 0.09 > c && e + s * 0.09 < c + D);
    for (let u = x + 0.01, from = null; u < x + w + 0.02; u += 0.02) { const open = u < x + w && !at(u); if (open && from === null) from = u - 0.01; if (!open && from !== null) { const L = u - 0.01 - from; if (L > 0.3 && L < 0.8) b.box(M.kafel, L + 0.02, H, 0.03, from + L / 2, H / 2, e + s * 0.012); from = null; } }
  }
}

const LAMP = new T.CylinderGeometry(0.2, 0.19, 0.06, 40), RING = new T.CylinderGeometry(0.212, 0.212, 0.024, 40);
for (const m of [M.wall, M.ceil]) m.shadowSide = T.DoubleSide; // devor ikkala yuzi bilan soya tashlaydi: burchakdan quyosh sizib o'tmaydi
export function interior(unit, light = false, tall = 0) {
  H = tall || CUT;
  const { plan } = unit, g = new T.Group(), b = new Batch();
  for (const q of plan.list) for (const [x, z, w, d] of q.parts) { b.box(q.n === 'Mehmonxona' ? M.parquet : M[q.f], w, 0.02, d, x + w / 2, 0.005, z + d / 2); b.box(M.band, w + 0.3, 0.2, d + 0.3, x + w / 2, -0.11, z + d / 2); }
  plan.walls.forEach((r) => wallBox(b, r)); plan.cols.forEach(([x, z, w, d]) => wallBox(b, [x - 0.002, z - 0.002, w + 0.004, d + 0.004]));
  for (const o of plan.opens) { addOpening(b, o, H, { wall: M.wall, cap: tall ? null : M.cap, inside: true, shut: !!tall && o.t === 'entry', leaf: !tall }); b.box(o.t === 'entry' ? M.hall : M.wood, o.r[2], 0.02, o.r[3], o.r[0] + o.r[2] / 2, 0.004, o.r[1] + o.r[3] / 2); }
  finish(b, plan); H = CUT;
  if (tall) { const [x1, z1, x2, z2] = outerBox(plan); for (const q of plan.list) for (const [x, z, w, d] of q.parts) { const a = Math.max(x1, x - 0.3), c = Math.max(z1, z - 0.3), e = Math.min(x2, x + w + 0.3), f = Math.min(z2, z + d + 0.3); b.box(M.ceil, e - a, 0.4, f - c, (a + e) / 2, tall + 0.2, (c + f) / 2); } }
  if (plan.balcony) addBalcony(b, plan.balcony, (plan.balcony.loggia ? 6 : 4) * (unit.floor % 2 ? -1 : 1) * (plan.z + plan.balcony.r[1] < 4 ? 1 : -1)); // taroqlar: 4 ta (1 xonalida 6), juft qavatda tashqaridan qaraganda chapda, toqda o'ngda
  // yurish xaritasi uchun: ochiq eshik tabaqalari
  g.userData.leaves = plan.opens.filter((o) => !tall && o.s && o.t !== 'gap').flatMap((o) => { const [x, z, w, d] = o.r, h = w > d, L = h ? w : d, t = h ? d : w; return (o.two ? [[0, L / 2], [1, L / 2]] : [[o.h ?? 0, L]]).map(([e, l]) => { const u = e ? L - 0.05 : 0, a = o.s > 0 ? t : -l; return h ? [x + u, z + a, 0.05, l] : [x + a, z + u, l, 0.05]; }); });
  g.add(b.build());
  const furniture = furnish(plan, light, tall); g.add(furniture); g.position.set(plan.x, 0, plan.z);

  // Har xonaga chiroq; uzun xonaga bir nechta
  const lamps = [], lit = []; // lit: xonaning hamma chirog'i uning hamma qismini yoritadi, chegarada qorong'i yoki yorug' chiziq qolmaydi
  for (const q of plan.list) { const from = lamps.length; for (const [x, z, w, d] of q.parts) { if (w * d < 1.2 && q.parts.length > 1) continue; const nx = Math.max(1, Math.round(w / 4.4)), nz = Math.max(1, Math.round(d / 4.4)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) lamps.push({ x: x + (w * (i + 0.5)) / nx, z: z + (d * (j + 0.5)) / nz }); }
    for (const [x, z, w, d] of q.parts) for (const l of lamps.slice(from)) lit.push({ ...l, r: [x, z, x + w, z + d] }); }

  if (tall) for (const q of lamps) { const s = new T.Mesh(LAMP, ceilLamp), r = new T.Mesh(RING, M.steel); s.position.set(q.x, tall - 0.04, q.z); r.position.set(q.x, tall - 0.012, q.z); g.add(s, r); } // shiftdagi yassi chiroq

  // O'lcham chiziqlari va yozuvlari
  const pts = [], labels = [], y = CUT + 0.1;
  const seg = (x1, z1, x2, z2) => { pts.push(x1, y, z1, x2, y, z2); const h = z1 === z2, t = 0.12; for (const [x, z] of [[x1, z1], [x2, z2]]) pts.push(x - (h ? 0 : t), y, z - (h ? t : 0), x + (h ? 0 : t), y, z + (h ? t : 0)); };
  const dim = (v, x, z) => labels.push({ type: 'dim', text: v.toFixed(2), pos: new T.Vector3(x, y, z) });
  for (const q of plan.list) {
    const m = roomDims(q); labels.push({ type: 'room', text: q.n, sub: `${roomArea(q).toFixed(1)} m²`, pos: new T.Vector3(m.c[0], 0.9, m.c[1]) });
    seg(m.x1, m.zl, m.x2, m.zl); dim(m.w, m.x1 + (m.x2 - m.x1) * 0.3, m.zl); seg(m.xl, m.z1, m.xl, m.z2); dim(m.d, m.xl, m.z1 + (m.z2 - m.z1) * 0.68);
  }
  if (plan.balcony) { const [x, z, w, d] = plan.balcony.r; labels.push({ type: 'room', text: plan.balcony.n, sub: `${plan.balcony.real.toFixed(1)} m²`, pos: new T.Vector3(x + w / 2, 0.5, z + d / 2) }); }
  const [x1, z1, x2, z2] = outerBox(plan), n = plan.balcony ? plan.balcony.r[1] < 4 : false, zo = n ? z2 + 0.8 : z1 - 0.8;
  seg(x1, zo, x2, zo); dim(x2 - x1, (x1 + x2) / 2, zo); seg(x1 - 0.8, z1, x1 - 0.8, z2); dim(z2 - z1, x1 - 0.8, (z1 + z2) / 2);
  const lines = new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(pts, 3)), dimMat); lines.renderOrder = 10; g.add(lines);
  return { group: g, furniture, lines, labels, lamps: lit };
}

const flip = ([x, z, w, d], k) => (k ? [HOUSE.w - x - w, z, w, d] : [x, z, w, d]);
export const CORE_LAMPS = [0, 1].flatMap((k) => CORE.floor.map((r) => { const [x, z, w, d] = flip(r, k); return { x: x + w / 2, z: z + d * 0.75, r: [x, z, x + w, z + d] }; }));

/** Umumiy joy: zina, lift va hech bir xonadonga tegmagan devorlar. */
export function coreInterior(floor) {
  const b = new Batch(), shop = floor === 1, src = FLOOR[shop ? 'shop' : 'flat'];
  for (const k of [0, 1]) {
    const q = k ? mirrorFloor(src) : src, own = (shop ? SECTIONS[k].shops : SECTIONS[k].flats).flatMap((p) => p.walls.map((r) => [r[0] + p.x, r[1] + p.z, r[2], r[3]].map((v) => v.toFixed(2)).join()));
    q.walls.filter((r) => !own.includes(r.map((v) => v.toFixed(2)).join()) && !(r[2] === 0.4 && r[3] === 0.4)).filter((r) => r[0] + r[2] > (k ? 34.5 : 9.7) && r[0] < (k ? 40.1 : 15.3)).forEach((r) => wallBox(b, r));
    src.opens.forEach((o, i) => { if (o.t === 'stair' || (shop && o.r[0] >= 10 && o.r[0] < 15 && o.r[1] < 8 && o.r[0] > 9.9)) addOpening(b, q.opens[i], CUT, { wall: M.wall, cap: M.cap, inside: true }); });
    for (const r of CORE.floor.slice(0, shop ? 1 : 3)) { const [x, z, w, d] = flip(r, k); b.box(M.core, w, 0.02, d, x + w / 2, 0.003, z + d / 2); }
    const [lx, lz, lw, ld] = flip(CORE.lift, k); if (!shop) for (const r of [[lx, lz, 0.25, ld], [lx + lw - 0.25, lz, 0.25, ld], [lx, lz, lw, 0.25]]) wallBox(b, r); b.box(M.steel, lw - 0.6, 2.2, ld - 0.7, lx + lw / 2, 1.1, lz + ld / 2);
    for (const [x, z, w, d, i] of shop ? CORE.shopSteps : CORE.steps) { const r = flip([x, z, w, d], k), h = 0.08 + i * 0.09; b.box(M.roof, r[2], h, r[3], r[0] + r[2] / 2, h / 2, r[1] + r[3] / 2); }
  }
  return b.build();
}
