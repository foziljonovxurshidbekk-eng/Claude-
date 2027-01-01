// KO'RISH: kamera ko'rmagan narsa chizilmaydi. Uch holat: kadrdan tashqarida, uy ortida to'silgan, ma'lumot ustuni ostida (oxirgisi main.js da).
// Hisob ehtiyotkor: narsa BUTUNLAY ko'rinmasagina tushirib qoldiriladi. Soyaga tegmaydi: kadrdan tashqaridagi daraxtning soyasi kadrga tushishi mumkin.
import * as T from 'three';

const FR = new Float64Array(24), pm = new T.Matrix4(), last = new Float64Array(24), eye = new T.Vector3(), fr = new T.Frustum(), box = new T.Box3();
// Uyning ichki yaxlit qismi: balkon va lojiyalardan ichkarida, tashqi devordan kichik
const SOLID = { x: 22.4, z: 4.6, top: 15.6 };
let blocks = null, occ = [], on = false, version = 0; const lists = [];

function wedge(x0, y0, z0, x1, y1, z1) { // to'siq ortidagi "ko'rinmas" hajm tekisliklari: ko'zdan qirralar orqali o'tadi
  const lo = [x0, y0, z0], hi = [x1, y1, z1], e = [eye.x, eye.y, eye.z], vis = [0, 0, 0].map((_, a) => (e[a] < lo[a] ? -1 : e[a] > hi[a] ? 1 : 0)), P = []; if (!vis.some(Boolean)) return null;
  vis.forEach((s, a) => { if (s) { const n = [0, 0, 0]; n[a] = -s; P.push(...n, s * (s > 0 ? hi[a] : lo[a])); } }); // ko'rinib turgan yuzlar orqasida
  const mid = lo.map((v, a) => (v + hi[a]) / 2);
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const sb of [-1, 1]) for (const sc of [-1, 1]) { // a o'qiga parallel qirra, b va c yuzlari orasida
    if ((vis[b] === sb) === (vis[c] === sc)) continue; const d = [0, 0, 0], q = [0, 0, 0]; d[a] = 1; q[b] = sb > 0 ? hi[b] : lo[b]; q[c] = sc > 0 ? hi[c] : lo[c]; q[a] = lo[a];
    const w = q.map((v, i) => v - e[i]), n = [d[1] * w[2] - d[2] * w[1], d[2] * w[0] - d[0] * w[2], d[0] * w[1] - d[1] * w[0]], l = Math.hypot(...n); if (l < 1e-9) return null;
    let k = -(n[0] * e[0] + n[1] * e[1] + n[2] * e[2]); const s = (n[0] * mid[0] + n[1] * mid[1] + n[2] * mid[2] + k < 0 ? -1 : 1) / l; P.push(n[0] * s, n[1] * s, n[2] * s, k * s); } }
  return Float64Array.from(P);
}
/** Shar ko'rinadimi. */
export function sees(x, y, z, r) {
  if (!on) return true;
  for (let i = 0; i < 24; i += 4) if (FR[i] * x + FR[i + 1] * y + FR[i + 2] * z + FR[i + 3] < -r) return false;
  out: for (const P of occ) { for (let i = 0; i < P.length; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < r) continue out; return false; }
  return true;
}
function seesBox(b) {
  const x = (b.min.x + b.max.x) / 2, y = (b.min.y + b.max.y) / 2, z = (b.min.z + b.max.z) / 2, u = b.max.x - x, v = b.max.y - y, w = b.max.z - z, r = (P, i) => Math.abs(P[i]) * u + Math.abs(P[i + 1]) * v + Math.abs(P[i + 2]) * w;
  for (let i = 0; i < 24; i += 4) if (FR[i] * x + FR[i + 1] * y + FR[i + 2] * z + FR[i + 3] < -r(FR, i)) return false;
  out: for (const P of occ) { for (let i = 0; i < P.length; i += 4) if (P[i] * x + P[i + 1] * y + P[i + 2] * z + P[i + 3] < r(P, i)) continue out; return false; }
  return true;
}
// three.js ning o'z tekshiruviga ulanadi: asosiy kamera uchun aniqroq, soya xaritalari uchun avvalgidek
const main = (f) => [0, 2].every((k) => { const a = f.planes[k], b = fr.planes[k]; return Math.abs(a.constant - b.constant) < 1e-3 && a.normal.distanceToSquared(b.normal) < 1e-8; });
const base = T.Frustum.prototype.intersectsObject;
T.Frustum.prototype.intersectsObject = function (o) {
  const u = o.userData; if (u.seen !== undefined) { if (main(this)) return u.seen > 0; if (u.mover) return true; } // kadrda bitta ham nusxasi yo'q to'plam videokartaga umuman yuborilmaydi
  if (!base.call(this, o)) return false; if (!on || !o.isMesh || !main(this)) return true;
  const e = o.matrixWorld.elements; let c = u.box; if (!c || c.x !== e[12] || c.y !== e[13] || c.z !== e[14] || c.a !== e[0]) {
    if (o.isInstancedMesh) { if (!o.boundingBox) { const n = o.count; if (u.all) o.count = u.all; o.computeBoundingBox(); o.count = n; } box.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); }
    c = u.box = { b: box.clone().applyMatrix4(o.matrixWorld), x: e[12], y: e[13], z: e[14], a: e[0] };
  }
  return seesBox(c.b);
};
/** Qo'zg'almas to'plam (chiroq, o'rindiq, panjara, uy qismlari): har bir donasi alohida tekshiriladi. skip(i): hozircha umuman chizilmaydigan nusxa. */
export function watch(mesh, skip = null) {
  const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const n = mesh.count, src = mesh.instanceMatrix.array.slice(), m = new T.Matrix4(), s = new T.Sphere(), at = [];
  const place = () => { mesh.updateWorldMatrix(true, false); for (let i = 0; i < n; i++) { m.fromArray(src, i * 16).premultiply(mesh.matrixWorld); if (skip) { at[i] = g.boundingBox.clone().applyMatrix4(m); continue; } s.copy(g.boundingSphere).applyMatrix4(m); at[i] = [s.center.x, s.center.y, s.center.z, s.radius]; } }; let ready = false;
  if (!g.boundingBox) g.computeBoundingBox(); mesh.computeBoundingBox(); mesh.computeBoundingSphere(); mesh.userData.all = mesh.userData.seen = n; let seen = n, cast = n, key = ''; mesh.onBeforeShadow = () => { mesh.count = cast; }; mesh.onBeforeRender = () => { mesh.count = seen; };
  lists.push(() => { if (!ready) { place(); ready = true; } const a = [], b = [], c = []; for (let i = 0; i < n; i++) (skip?.(i) ? c : (skip ? !on || seesBox(at[i]) : sees(...at[i])) ? a : b).push(i); seen = mesh.userData.seen = a.length; cast = n - c.length; const k = `${a}/${c}`; if (k === key) return; key = k; [...a, ...b, ...c].forEach((q, i) => mesh.instanceMatrix.array.set(src.subarray(q * 16, q * 16 + 16), i * 16)); mesh.instanceMatrix.needsUpdate = true; });
}
export const vision = {
  get version() { return version; }, get on() { return on; }, set on(v) { on = v; last[0] = NaN; }, eye,
  setup(b) { blocks = b; on = true; },
  /** Kamera yoki qirqim o'zgarsa qayta hisoblanadi. */
  update(cam) {
    cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let same = true; const put = (i, v) => { if (Math.abs(last[i] - v) > 1e-6 * (1 + Math.abs(v)) || Number.isNaN(last[i])) { last[i] = v; same = false; } };
    pm.elements.forEach((v, i) => put(i, v)); let i = 16; for (const b of blocks.values()) put(i++, b.cut?.y ?? 99); if (same) return; version++;
    fr.setFromProjectionMatrix(pm).planes.forEach((p, k) => FR.set([p.normal.x, p.normal.y, p.normal.z, p.constant], k * 4)); eye.setFromMatrixPosition(cam.matrixWorld);
    occ = []; for (const b of blocks.values()) { const top = Math.min(SOLID.top, (b.cut?.y ?? 99) - 0.4); if (top > 1) { const P = wedge(b.x - SOLID.x, 0.2, b.z - SOLID.z, b.x + SOLID.x, top, b.z + SOLID.z); if (P) occ.push(P); } }
    for (const f of lists) f();
  },
};
/** Uy qobig'i old, orqa va qolgan qismga bo'linadi: kameradan teskari fasad chizilmasligi uchun. */
export function splitSides(group, z = 4.7, top = 13.2) {
  for (const m of [...group.children]) {
    if (!m.isMesh || m.geometry.groups.length) continue; const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, n = p.count / 3; if (n < 400) continue; m.updateMatrix(); if (!m.matrix.equals(new T.Matrix4())) continue;
    const sets = [[], [], []]; for (let t = 0; t < n; t++) { const a = [0, 1, 2].map((k) => p.getZ(t * 3 + k)), y = Math.max(p.getY(t * 3), p.getY(t * 3 + 1), p.getY(t * 3 + 2)); sets[y > top ? 2 : Math.min(...a) > z ? 0 : Math.max(...a) < -z ? 1 : 2].push(t); }
    if (sets[0].length + sets[1].length < n * 0.3) continue;
    for (const s of sets) { if (!s.length) continue; const q = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { const w = a.itemSize * 3, out = new a.array.constructor(s.length * w); s.forEach((t, i) => out.set(a.array.subarray(t * w, t * w + w), i * w)); q.setAttribute(k, new T.BufferAttribute(out, a.itemSize, a.normalized)); }
      const x = m.clone(); x.geometry = q; group.add(x); }
    group.remove(m); m.geometry.dispose();
  }
}
