import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function canvasTex(size, draw, metres) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}
const rand = (a, b) => a + Math.random() * (b - a);
const speck = (g, s, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${rand(0, a)})`; g.fillRect(rand(0, s), rand(0, s), 2, 2); } };

const wood = canvasTex(1024, (g, s) => {
  const rows = 8, h = s / rows;
  for (let i = 0; i < rows; i++) for (let j = -1; j < 3; j++) {
    const x = j * s / 2 + (i * 0.37 % 1) * s / 2, l = rand(56, 64);
    for (const dx of [0, s]) {
      g.fillStyle = `hsl(31 ${32}% ${l}%)`; g.fillRect(x - (dx ? s : 0), i * h, s / 2, h);
    }
  }
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,55,25,${rand(0.02, 0.09)})`; g.fillRect(rand(0, s), rand(0, s), rand(60, 260), 1.5); }
  g.fillStyle = 'rgba(60,38,20,.45)';
  for (let i = 0; i < rows; i++) { g.fillRect(0, i * h, s, 2); g.fillRect(((i * 0.37 % 1) * s / 2), i * h, 2, h); g.fillRect(((i * 0.37 % 1) * s / 2 + s / 2) % s, i * h, 2, h); }
}, 1.6);
const tile = canvasTex(512, (g, s) => {
  g.fillStyle = '#d9dcda'; g.fillRect(0, 0, s, s); speck(g, s, 5000, 0.05);
  g.fillStyle = '#b3b8b6'; for (const p of [0, s / 2]) { g.fillRect(p, 0, 3, s); g.fillRect(0, p, s, 3); }
}, 1.2);
const plaster = canvasTex(256, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); speck(g, s, 6000, 0.05); }, 2);
const paving = canvasTex(512, (g, s) => {
  g.fillStyle = '#8f9190'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `hsl(40 5% ${rand(66, 74)}%)`; g.fillRect(((j + (i % 2) / 2) % 4) * s / 4 + 1, i * s / 8 + 1, s / 4 - 2, s / 8 - 2); }
}, 2.4);
const grassT = canvasTex(1024, (g, s) => {
  g.fillStyle = '#6d8b4a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `hsla(${rand(78, 100)} ${rand(25, 42)}% ${rand(28, 50)}% / .5)`; g.fillRect(rand(0, s), rand(0, s), 2, rand(3, 8)); }
}, 9);

// Maket fasadi: oq travertin, terrakota taxta, to'q panel va tosh sokol
const striped = (bg, line, n, a, joint) => canvasTex(512, (g, s) => {
  g.fillStyle = bg; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${line},${rand(0.02, a)})`; g.fillRect(rand(-80, s), rand(0, s), rand(60, 420), rand(1, 4)); }
  if (joint) { g.fillStyle = `rgba(0,0,0,${joint})`; for (let i = 0; i < 4; i++) g.fillRect(0, (i * s) / 4, s, 2); }
}, 2.4);
const travertine = striped('#f1efeb', '120,112,100', 500, 0.13, 0.1), clay = striped('#fff', '60,20,5', 700, 0.16, 0.12), slate = striped('#fff', '0,0,0', 500, 0.25, 0.3);
// Do'kon vitrinasi: oyna ortida yoritilgan javonlar
const vitrine = canvasTex(512, (g, s) => {
  g.fillStyle = '#b59a72'; g.fillRect(0, 0, s, s); const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, 'rgba(255,240,210,.7)'); gr.addColorStop(1, 'rgba(60,45,35,.5)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
  for (let r = 0; r < 5; r++) { const y = s * (0.27 + r * 0.14); g.fillStyle = '#6b5a46'; g.fillRect(0, y, s, 5); for (let x = 4; x < s; x += rand(14, 24)) { const h = rand(24, 46); g.fillStyle = `hsl(${rand(0, 360)} ${rand(5, 32)}% ${rand(30, 66)}%)`; g.fillRect(x, y - h, rand(9, 18), h); } }
}, 3);
const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const M = {
  plaster: S('#f3f1ed', { map: travertine }), clay: S('#a3613f', { map: clay }), panel: S('#4a4643', { map: clay, roughness: 0.7 }), stone: S('#3d3a39', { map: slate }), deck: S('#a06445', { map: clay, roughness: 0.6 }), pvc: S('#f4f4f2', { roughness: 0.4 }), iron: S('#2a2b2d', { roughness: 0.5, metalness: 0.4 }), curtain: S('#b7b4ab', { roughness: 0.22, metalness: 0.1, emissive: '#ffc27a', emissiveIntensity: 0 }),
  band: S('#57534e'), roof: S('#777b7e'),
  glass: S('#4a5f6b', { roughness: 0.06, metalness: 0.55 }),
  glassLit: S('#4a5f6b', { roughness: 0.06, metalness: 0.55, emissive: '#ffc27a', emissiveIntensity: 0 }),
  shopGlass: S('#fff', { map: vitrine, roughness: 0.12, emissive: '#ffe2b8', emissiveMap: vitrine, emissiveIntensity: 0 }),
  frame: S('#3a3c3f', { roughness: 0.5 }),
  rail: S('#bcd0d4', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, depthWrite: false }),
  wall: S('#f1eee8'), cap: S('#3b4245'), clear: S('#a9c6cf', { transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }),
  wood: S('#fff', { map: wood, roughness: 0.55 }), tile: S('#dededa', { map: tile, roughness: 0.35 }), hall: S('#c9c2b6', { map: tile, roughness: 0.4 }),
  door: S('#a9835c', { roughness: 0.6 }), core: S('#b9bcbb', { map: tile }), steel: S('#9aa2a6', { metalness: 0.7, roughness: 0.35 }),
  paving: S('#fff', { map: paving }), grass: S('#fff', { map: grassT, roughness: 1 }), asphalt: S('#4d5053', { map: plaster, roughness: 0.95 }), line: S('#e8e8e4'),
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
      if (uLi > .01) { vec3 wn = inverseTransformDirection(normal, viewMatrix); float e = 0.;
        for (int i = 0; i < ${MAXL}; i++) { if (i >= uLn) break; vec4 r = uLr[i]; vec3 d = uLp[i] - vRoom;
          if (vRoom.x < r.x - .05 || vRoom.z < r.y - .05 || vRoom.x > r.z + .05 || vRoom.z > r.w + .05 || d.y < -.6 || d.y > 2.9) continue;
          float q = dot(d, d); e += (.16 + .95 * max(dot(wn, d) / sqrt(q + .01), 0.)) / (1. + .2 * q); }
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .8, .56) * e * uLi * 1.15; }`);
  };
  mat.customProgramCacheKey = () => 'room'; return mat;
}
for (const k of ['wall', 'wood', 'tile', 'hall', 'door', 'core', 'steel']) roomLit(M[k]);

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


// Teshik balandliklari: [pastki, yuqori] (qavat polidan). Maketdagi derazalar: 0.5…2.7 m
export const OPEN = { win: [0.5, 2.7], bdoor: [0.05, 2.7], stair: [0.9, 2.4], hwin: [1, 2.6], shop: [0.15, 3.05], shopdoor: [0.02, 3.05], door: [0, 2.1], entry: [0, 2.1], gap: [0, 2.4] };
const isGlass = (t) => !['door', 'entry', 'gap'].includes(t);

/** Teshik atrofi: tag devor, peshtoq, rom va shisha yoki ochiq eshik. r — [x, z, w, d]. */
export function addOpening(b, o, H, { wall, under = wall, cap, inside = false, lit = () => null }) {
  const [x, z, w, d] = o.r, horiz = w > d, L = horiz ? w : d, t = horiz ? d : w; let [y0, y1] = OPEN[o.t]; y1 = Math.min(y1, H);
  // a: teshik bo'ylab masofa, off: devor o'qidan chetlanish
  const put = (m, a, c, lo, hi, th, off = 0) => { if (c - a < 0.001 || hi - lo < 0.001) return; const u = (a + c) / 2, y = (lo + hi) / 2; if (horiz) b.box(m, c - a, hi - lo, th, x + u, y, z + d / 2 + off); else b.box(m, th, hi - lo, c - a, x + w / 2 + off, y, z + u); };
  if (y0 > 0.1) put(under, 0, L, 0, y0, t); if (H - y1 > 0.01) put(under, 0, L, y1, H, t); if (cap) { if (H > y1 + 0.01) put(cap, 0, L, H, H + 0.03, t); }
  if (!isGlass(o.t)) {
    if (o.t === 'gap') return;
    if (!inside) { put(M.iron, 0, L, y0, y1, 0.08); return; }
    if (H <= y1 + 0.01 && cap) return;
    for (const [hinge, len] of o.two ? [[0, L / 2], [1, L / 2]] : [[o.h ?? 0, L]]) { // ochiq tabaqa
      const leaf = len - 0.05, u = hinge ? L - 0.03 : 0.03, off = o.s * (leaf / 2 + t / 2);
      if (horiz) b.box(M.door, 0.045, y1 - 0.04, leaf, x + u, y1 / 2, z + d / 2 + off); else b.box(M.door, leaf, y1 - 0.04, 0.045, x + w / 2 + off, y1 / 2, z + u);
    }
    return;
  }
  const shop = o.t.startsWith('shop'), fr = shop ? M.iron : M.pvc, f = shop ? 0.06 : 0.075, th = 0.1;
  put(inside ? M.clear : shop ? M.shopGlass : lit() ?? M.glass, 0, L, y0, y1, 0.03);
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
  if (fin) for (let i = 0; i < 5; i++) b.box(M.deck, 0.075, 2.8, 0.14, fin < 0 ? x + 0.078 + i * 0.24 : x + w - 0.078 - i * 0.24, 1.4, ze + out * 0.09); // maketdagidek: 5 ta, qadami 24 sm
}
