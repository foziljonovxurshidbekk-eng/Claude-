import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THICK } from './plans.js';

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
const brick = canvasTex(512, (g, s) => {
  g.fillStyle = '#a99c8e'; g.fillRect(0, 0, s, s);
  const n = 14, h = s / n;
  for (let i = 0; i < n; i++) for (let j = -1; j < 5; j++) { g.fillStyle = `hsl(17 ${rand(28, 36)}% ${rand(38, 46)}%)`; g.fillRect((j + (i % 2) / 2) * s / 4 + 2, i * h + 2, s / 4 - 4, h - 4); }
}, 1.1);
const plaster = canvasTex(256, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); speck(g, s, 6000, 0.05); }, 2);
const paving = canvasTex(512, (g, s) => {
  g.fillStyle = '#8f9190'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { g.fillStyle = `hsl(40 5% ${rand(66, 74)}%)`; g.fillRect(((j + (i % 2) / 2) % 4) * s / 4 + 1, i * s / 8 + 1, s / 4 - 2, s / 8 - 2); }
}, 2.4);
const grassT = canvasTex(1024, (g, s) => {
  g.fillStyle = '#6d8b4a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26000; i++) { g.fillStyle = `hsla(${rand(78, 100)} ${rand(25, 42)}% ${rand(28, 50)}% / .5)`; g.fillRect(rand(0, s), rand(0, s), 2, rand(3, 8)); }
}, 9);

const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const M = {
  plaster: S('#e9e5dc', { map: plaster }), brick: S('#fff', { map: brick }), band: S('#57534e'), roof: S('#8d8f8e'),
  glass: S('#33454f', { roughness: 0.06, metalness: 0.55 }),
  glassLit: S('#33454f', { roughness: 0.06, metalness: 0.55, emissive: '#ffc27a', emissiveIntensity: 0 }),
  shopGlass: S('#3c4d55', { roughness: 0.05, metalness: 0.5, emissive: '#ffe2b8', emissiveIntensity: 0 }),
  frame: S('#3a3c3f', { roughness: 0.5 }),
  rail: S('#bcd0d4', { transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.3, depthWrite: false }),
  wall: S('#f1eee8'), cap: S('#3b4245'), clear: S('#a9c6cf', { transparent: true, opacity: 0.35, roughness: 0.05, depthWrite: false }),
  wood: S('#fff', { map: wood, roughness: 0.55 }), tile: S('#fff', { map: tile, roughness: 0.35 }), hall: S('#c9c2b6', { map: tile, roughness: 0.4 }),
  door: S('#a9835c', { roughness: 0.6 }), core: S('#b9bcbb', { map: tile }), steel: S('#9aa2a6', { metalness: 0.7, roughness: 0.35 }),
  paving: S('#fff', { map: paving }), grass: S('#fff', { map: grassT, roughness: 1 }), asphalt: S('#4d5053', { map: plaster, roughness: 0.95 }), line: S('#e8e8e4'),
};

// XONA CHIROQLARI: har bir chiroq faqat o'z xonasi ichini yoritadi, devordan tashqariga o'tmaydi.
const MAXL = 48;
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

const OPEN = {
  win: [0.85, 2.35], french: [0.02, 2.35], door: [0, 2.1], entry: [0, 2.1], gap: [0, 2.3], shop: [0.35, 2.75], shopdoor: [0.02, 2.75],
};

/** Devor: teshiklari (eshik, deraza) bilan. H — balandlik, inside — ichki (qirqilgan) ko'rinish. */
export function addWall(b, v, ox, oz, H, { mat, cap, inside = false, lit = () => false, grow = 0 }) {
  // grow: tutashgan har xil rangli devorlar miltillamasligi uchun ozgina qalinlashtirish
  const horiz = v.z1 === v.z2, t = THICK[v.k] + grow;
  const from = Math.min(horiz ? v.x1 : v.z1, horiz ? v.x2 : v.z2), to = Math.max(horiz ? v.x1 : v.z1, horiz ? v.x2 : v.z2);
  const at = horiz ? v.z1 : v.x1;
  const put = (m, a, c, y0, y1, th = t, off = 0) => {
    if (c - a < 0.001 || y1 - y0 < 0.001) return;
    const mid = (a + c) / 2, y = (y0 + y1) / 2;
    if (horiz) b.box(m, c - a, y1 - y0, th, ox + mid, y, oz + at + off); else b.box(m, th, y1 - y0, c - a, ox + at + off, y, oz + mid);
  };
  const solid = (a, c, y0, y1) => { put(mat, a, c, y0, y1); if (cap && y1 >= H - 0.001) put(cap, a, c, H, H + 0.03); };
  const e = v.k === 'int' ? 0 : t / 2;
  let p = from - e;
  for (const o of [...v.o].sort((m, n) => m.c - n.c)) {
    const a = o.c - o.w / 2, c = o.c + o.w / 2; let [y0, y1] = OPEN[o.t]; y1 = Math.min(y1, H);
    solid(p, a, 0, H); if (y0 > 0.1) put(mat, a, c, 0, y0); solid(a, c, y1, H); p = c;
    if (o.t === 'door' || o.t === 'entry') {
      if (inside) { // ochiq eshik tabaqasi
        const leaf = Math.min(o.w, 0.95) - 0.06, dir = o.t === 'entry' ? (at > 5 ? -1 : 1) : (horiz ? (at > 3 ? -1 : 1) : -1);
        if (horiz) b.box(M.door, 0.05, y1 - 0.04, leaf, ox + a + 0.03, y1 / 2, oz + at + dir * (leaf / 2 + t / 2));
        else b.box(M.door, leaf, y1 - 0.04, 0.05, ox + at + dir * (leaf / 2 + t / 2), y1 / 2, oz + a + 0.03);
      } else put(M.frame, a, c, y0, y1, 0.08);
    } else if (o.t !== 'gap') {
      const g = inside ? M.clear : o.t.startsWith('shop') ? M.shopGlass : lit() ? M.glassLit : M.glass;
      put(g, a, c, y0, y1, 0.05);
      const f = 0.06; put(M.frame, a, a + f, y0, y1, 0.12); put(M.frame, c - f, c, y0, y1, 0.12);
      put(M.frame, a, c, y0, y0 + f, 0.12); put(M.frame, a, c, y1 - f, y1, 0.12);
      const n = Math.max(2, Math.round(o.w / 1.1)); for (let i = 1; i < n; i++) { const k = a + (o.w * i) / n; put(M.frame, k - 0.03, k + 0.03, y0, y1, 0.1); }
    }
  }
  solid(p, to + e, 0, H);
}

export function addBalcony(b, plan, ox, oz, y = 0) {
  const q = plan.balcony; if (!q) return;
  const D = 1.35, s = q.side === 'n' ? -1 : 1, z0 = oz + (s < 0 ? 0 : plan.d) + s * 0.15, x = ox + q.x;
  b.box(M.band, q.w, 0.16, D, x + q.w / 2, y - 0.08, z0 + s * D / 2);
  const ze = z0 + s * (D - 0.04);
  b.box(M.rail, q.w, 1, 0.03, x + q.w / 2, y + 0.55, ze);
  for (const k of [0.03, q.w - 0.03]) b.box(M.rail, 0.03, 1, D, x + k, y + 0.55, z0 + s * D / 2);
  b.box(M.frame, q.w, 0.05, 0.06, x + q.w / 2, y + 1.08, ze);
}
