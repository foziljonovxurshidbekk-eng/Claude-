import { baked } from './tex.js';
import * as T from 'three';
import { ground } from './nature.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function canvasTex(size, draw, metres) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}

const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const M = {
  deck: baked('balkon_yogoch', 4), pvc: S('#f4f4f2', { roughness: 0.4 }), iron: S('#2a2b2d', { roughness: 0.5, metalness: 0.4 }),
  band: S('#57534e'), roof: S('#777b7e'),
  frame: S('#3a3c3f', { roughness: 0.5 }),
  rail: S('#bcd0d4', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, depthWrite: false }),
  ceil: S('#f4f3ef', { roughness: 0.95 }),
  wall: baked('i_suvoq', 1.6, { normalScale: new T.Vector2(0.22, 0.22) }, false), cap: S('#3b4245'), clear: S('#a9c6cf', { transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }),
  // interyer: Poly Haven suratlaridan (tools/interyer_teksturalari.py)
  wood: baked('i_eman', 1.7, {}, false), parquet: baked('i_archa', 1.7, {}, false), tile: baked('i_plitka', 1.2, {}, false), hall: baked('i_dahliz', 1.2, {}, false), kafel: baked('i_kafel', 1.2, {}, false), plinth: S('#f3f0ea', { roughness: 0.4 }),
  door: baked('i_eshik', 1, {}, false), core: baked('i_dahliz', 1.2, { color: '#c9ccca' }, false), steel: S('#8b9296', { metalness: 0.35, roughness: 0.6 }),
  paving: baked('yolak', 6), grass: ground(0.2, ['.86', '.98', '.82']), asphalt: baked('asfalt', 16), line: baked('chiziq', 4),
};

// XONA CHIROQLARI: har bir chiroq faqat o'z xonasi ichini yoritadi, devordan tashqariga o'tmaydi.
const MAXL = 80;
const LU = { uLp: { value: Array.from({ length: MAXL }, () => new T.Vector3()) }, uLr: { value: Array.from({ length: MAXL }, () => new T.Vector4()) }, uLn: { value: 0 }, uLi: { value: 0 } };
export const setRoomNight = (k) => { LU.uLi.value = k; };
/** lamps: [{ p: Vector3 (dunyo), r: [xMin, zMin, xMax, zMax] }] */
export function setRoomLamps(lamps) { LU.uLn.value = Math.min(MAXL, lamps.length); lamps.slice(0, MAXL).forEach((l, i) => { LU.uLp.value[i].copy(l.p); LU.uLr.value[i].set(...l.r); }); }
export function roomLit(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, LU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoom;').replace('#include <project_vertex>', '#include <project_vertex>\nvRoom = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vRoom; uniform vec3 uLp[${MAXL}]; uniform vec4 uLr[${MAXL}]; uniform int uLn; uniform float uLi;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uLi > .01) { vec3 wn = inverseTransformDirection(normal, viewMatrix); float e = 0.; vec4 R; bool hit = false;
        for (int i = 0; i < ${MAXL}; i++) { if (i >= uLn) break; vec4 r = uLr[i]; vec3 d = uLp[i] - vRoom;
          if (vRoom.x < r.x - .05 || vRoom.z < r.y - .05 || vRoom.x > r.z + .05 || vRoom.z > r.w + .05 || d.y < -.85 || d.y > 2.9 || (hit && any(greaterThan(abs(r - R), vec4(.01))))) continue;
          hit = true; R = r;
          float q = dot(d, d); e += wn.y < -.7 ? .34 / (1. + .09 * dot(d.xz, d.xz)) : (.2 + .95 * max(dot(wn, d) / sqrt(q + .01), 0.)) / (1. + .2 * q); } // shiftga nur to'g'ridan tushmaydi: poldan qaytgani bir tekis yoritadi
       
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .8, .56) * e * uLi * 1.15; }`);
  };
  mat.customProgramCacheKey = () => 'room'; return mat;
}
for (const k of ['wall', 'wood', 'parquet', 'tile', 'hall', 'kafel', 'plinth', 'door', 'core', 'steel', 'ceil']) roomLit(M[k]);

/** Quti: UV'lar metrda, shuning uchun teksturalar cho'zilmaydi. */
export function box(w, h, d, x, y, z) {
  const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < 24; i++) { const [a, b] = dims[i >> 2]; uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b); }
  return g.translate(x, y, z);
}

/** Bir materialdagi hamma shakllarni bitta meshga yig'adi (tez chizilishi uchun). */
export class Batch {
  constructor() { this.m = new Map(); }
  add(mat, geo) { if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(geo); return this; }
  box(mat, ...a) { return this.add(mat, box(...a)); }
  build(shadow = true) {
    const g = new T.Group();
    for (const [mat, list] of this.m) {
      const mesh = new T.Mesh(mergeGeometries(list.map((q) => (q.index ? q.toNonIndexed() : q))), mat);
      list.forEach((q) => q.dispose());
      mesh.castShadow = shadow && !mat.transparent; mesh.receiveShadow = true;
      g.add(mesh);
    }
    return g;
  }
}
export const dispose = (o) => { o.traverse((q) => { if (q.isMesh && !q.userData.shared) q.geometry.dispose(); }); o.removeFromParent(); };


// Teshik balandliklari: [pastki, yuqori] (qavat polidan). Xonadon derazalari panorama: poldan shiftgacha
export const OPEN = { win: [0.04, 2.96], bdoor: [0.04, 2.96], stair: [0.9, 2.4], hwin: [1, 2.6], shop: [0.15, 3.05], shopdoor: [0.02, 3.05], door: [0, 2.1], entry: [0, 2.1], gap: [0, 2.4] };
const isGlass = (t) => !['door', 'entry', 'gap'].includes(t);

/** Teshik atrofi: tag devor, peshtoq, rom va shisha yoki ochiq eshik. r — [x, z, w, d]. */
export function addOpening(b, o, H, { wall, under = wall, cap, inside = false, shut = false, leaf: withLeaf = true }) {
  const [x, z, w, d] = o.r, horiz = w > d, L = horiz ? w : d, t = horiz ? d : w; let [y0, y1] = OPEN[o.t]; y1 = Math.min(y1, H);
  // a: teshik bo'ylab masofa, off: devor o'qidan chetlanish
  const put = (m, a, c, lo, hi, th, off = 0) => { if (c - a < 0.001 || hi - lo < 0.001) return; const u = (a + c) / 2, y = (lo + hi) / 2; if (horiz) b.box(m, c - a, hi - lo, th, x + u, y, z + d / 2 + off); else b.box(m, th, hi - lo, c - a, x + w / 2 + off, y, z + u); };
  if (y0 > 0.02) put(under, 0, L, 0, y0, t); if (H - y1 > 0.01) put(under, 0, L, y1, H, t); if (cap) { if (H > y1 + 0.01) put(cap, 0, L, H, H + 0.03, t); }
  if (!isGlass(o.t)) {
    if (o.t === 'gap') return;
    if (!inside) { put(M.iron, 0, L, y0, y1, 0.08); return; }
    if (H <= y1 + 0.01 && cap) return;
    put(M.door, 0, 0.04, 0, y1, t + 0.05); put(M.door, L - 0.04, L, 0, y1, t + 0.05); put(M.door, 0.04, L - 0.04, y1 - 0.04, y1, t + 0.05); // eshik romi
    if (shut) { put(M.door, 0.04, L - 0.04, 0, y1 - 0.04, 0.05); return; }
    if (!withLeaf) return; // ichkarida yurganda eshik tabaqasi yo'q, faqat rom
    for (const [hinge, len] of o.two ? [[0, L / 2], [1, L / 2]] : [[o.h ?? 0, L]]) { // ochiq tabaqa
      const leaf = len - 0.05, u = hinge ? L - 0.03 : 0.03, off = o.s * (leaf / 2 + t / 2);
      if (horiz) b.box(M.door, 0.045, y1 - 0.04, leaf, x + u, y1 / 2, z + d / 2 + off); else b.box(M.door, leaf, y1 - 0.04, 0.045, x + w / 2 + off, y1 / 2, z + u);
    }
    return;
  }
  const shop = o.t.startsWith('shop'), fr = shop ? M.iron : M.pvc, f = shop ? 0.06 : 0.075, th = 0.1;
  put(M.clear, 0, L, y0, y1, 0.03);
  put(fr, 0, f, y0, y1, th); put(fr, L - f, L, y0, y1, th); put(fr, f, L - f, y0, y0 + f, th); put(fr, f, L - f, y1 - f, y1, th);
  if (o.t === 'win' || o.t === 'bdoor') { put(fr, f, L - f, 1.17, 1.24, th); if (L > 0.9) put(fr, L / 2 - 0.035, L / 2 + 0.035, 1.24, y1 - f, th); }
  else if (o.t === 'stair') { put(fr, f, L - f, 1.35, 1.42, th); put(fr, L * 0.4, L * 0.4 + 0.07, 1.42, y1 - f, th); }
  else if (shop) { const n = Math.max(1, Math.round(L / 1.1)); for (let i = 1; i < n; i++) put(fr, (L * i) / n - 0.03, (L * i) / n + 0.03, y0, y1, th); put(fr, f, L - f, 2.35, 2.41, th); }
  else put(fr, L / 2 - 0.035, L / 2 + 0.035, y0, y1, th);
}

/** Balkon yoki lojiya: yog'och rangli plita va qora panjara. out — tashqi tomoni (-1: hovli, 1: ko'cha). */
export function addBalcony(b, { r: [x, z, w, d], loggia }, fin = 0) {
  const out = z < 4 ? -1 : 1, ze = out < 0 ? z + 0.03 : z + d - 0.03;
  b.box(M.deck, w, 0.2, d, x + w / 2, -0.1, z + d / 2);
  const rail = (x1, z1, x2, z2) => { const h = z1 === z2, L = h ? x2 - x1 : z2 - z1, n = Math.round(L / 0.139); b.box(M.iron, h ? L : 0.05, 0.05, h ? 0.05 : L, (x1 + x2) / 2, 1.08, (z1 + z2) / 2); b.box(M.iron, h ? L : 0.03, 0.03, h ? 0.03 : L, (x1 + x2) / 2, 0.08, (z1 + z2) / 2); for (let i = 0; i <= n; i++) b.box(M.iron, 0.02, 1, 0.02, h ? x1 + (L * i) / n : x1, 0.56, h ? z1 : z1 + (L * i) / n); };
  rail(x + 0.03, ze, x + w - 0.03, ze);
  if (!loggia) for (const s of [x + 0.03, x + w - 0.03]) rail(s, z + 0.03, s, z + d - 0.03);
  for (let i = 0; i < Math.abs(fin); i++) b.box(M.deck, 0.075, 2.8, 0.14, fin < 0 ? x + 0.08 + i * 0.24 : x + w - 0.08 - i * 0.24, 1.4, ze + out * 0.09); // fin: soni, ishorasi — qaysi chetda (- chap, + o'ng)
}
