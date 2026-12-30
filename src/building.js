// UY: tashqi ko'rinish to'liq Blender maketining o'zi (src/maket/bino.json): fasad, tom, do'konlar, brendlar. Shakliga tegilmaydi.
import * as T from 'three';
import { HOUSE, floorY, floorH } from './plans.js';
import { BLOCKS } from './data.js';
import { baked, flat, load, geo, faceted } from './tex.js';
import BINO from './maket/bino.json';

const W = HOUSE.w, uN = { value: 0 }, glow = []; // tunda yonadigan materiallar: [material, kunduzgi, tungi kuchi]
const S = (o) => new T.MeshStandardMaterial(o), lit = (m, day, night) => { glow.push([m, day, night]); if (m.emissive.getHex() === 0) m.emissive.copy(m.color).lerp(new T.Color('#ffdcae'), 0.25); return m; };
export function setShellNight(k) { uN.value = k; for (const [m, a, b] of glow) m.emissiveIntensity = a + (b - a) * k; }

/** Deraza: ortidagi parda va xona maketdan olingan, ustida osmon aksi. Tunda xonalarning bir qismi yonadi. */
function windowMat(side) {
  const map = load(`oyna-${side}`, { colorSpace: T.SRGBColorSpace }), m = new T.MeshPhysicalMaterial({ color: '#05070a', roughness: 0.03, ior: 2, envMapIntensity: 1.9, emissive: '#fff', emissiveMap: map });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uN = uN;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float win; varying float vWin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = fract(sin(win * 12.9898 + modelMatrix[3].x * .137) * 43758.5453);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin; uniform float uN;')
      .replace('#include <emissivemap_fragment>', `vec3 pic = texture2D(emissiveMap, vEmissiveMapUv).rgb; float on = step(vWin, .46);
        vec3 warm = mix(vec3(1.25, .82, .46), vec3(1.15, .98, .78), fract(vWin * 7.));
        totalEmissiveRadiance = pic * mix(vec3(.5), warm * on * (1.1 + vWin) + .01, uN);`);
  };
  m.customProgramCacheKey = () => 'oyna'; return m;
}
/** Do'kon mahsulotlari: maketdagidek har quti o'z rangida. */
function goodsMat() {
  const m = lit(S({ roughness: 0.45, vertexColors: true, emissive: '#443a30' }), 0.02, 1); return m;
}
const MAT = () => ({
  oq_fasad: baked('oq_fasad', 8), terrakota: baked('terrakota', 8), tosh: baked('tosh', 8), kulrang_panel: baked('kulrang_panel', 4), yon_panel: baked('yon_panel', 4), balkon_yogoch: baked('balkon_yogoch', 4), fin: baked('fin', 2), tom: baked('tom', 8), bordyur: baked('bordyur', 4),
  chok: flat('chok'), rom_oq_pvx: flat('rom_oq_pvx'), rom: flat('rom', { metalness: 0.3 }), panjara: flat('panjara', { metalness: 0.4 }), tutqich: flat('tutqich', { metalness: 0.9 }), harf_qora: flat('harf_qora'),
  dokon_devor: lit(flat('dokon_devor'), 0.03, 0.8), dokon_pol: lit(flat('dokon_pol'), 0.02, 0.5), javon: lit(flat('javon'), 0.03, 0.7), mahsulot: goodsMat(), dokon_chiroq: lit(S({ color: '#fff', emissive: '#fff2dc' }), 0.8, 3), harf_oq: lit(S({ color: '#fff', emissive: '#ffffff', roughness: 0.4 }), 0.35, 1.7),
  vitrina_shisha: S({ color: '#8fa3a8', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 2.2, depthWrite: false }),
});
const AO = [1578, 645, 1350, 26.3, 21.5]; // soya xaritasi: hovli tomoni tepada, ko'cha tomoni pastda
function withAO(g) {
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2), [, h, H, hw, top] = AO;
  for (let i = 0; i < p.count; i++) { const z = n.getZ(i); if (Math.abs(z) < 0.7) { uv[i * 2] = 0.5; uv[i * 2 + 1] = 0.01; continue; } uv[i * 2] = (Math.sign(z) * p.getX(i) + hw) / (2 * hw); uv[i * 2 + 1] = 1 - ((z > 0 ? 0 : h) + h * (1 - Math.max(0.002, Math.min(0.998, p.getY(i) / top)))) / H; }
  return g.setAttribute('uv1', new T.BufferAttribute(uv, 2));
}
/** Yuzasi bo'yicha ajratib oladi: ok(nx, ny, nz) */
function pickFaces(g, ok) {
  const out = {}, keep = [], n = g.attributes.normal; for (let i = 0; i < n.count; i += 3) if (ok(n.getX(i), n.getY(i), n.getZ(i))) keep.push(i, i + 1, i + 2);
  const r = new T.BufferGeometry(); for (const [k, a] of Object.entries(g.attributes)) { out[k] = new Float32Array(keep.length * a.itemSize); keep.forEach((v, q) => { for (let c = 0; c < a.itemSize; c++) out[k][q * a.itemSize + c] = a.array[v * a.itemSize + c]; }); r.setAttribute(k, new T.BufferAttribute(out[k], a.itemSize)); }
  return r;
}
function shell() {
  const g = new T.Group(), mats = MAT(), ao = load('ao', { channel: 1 });
  const add = (q, m, shadow = true) => { const x = new T.Mesh(q, m); x.castShadow = shadow; x.receiveShadow = true; g.add(x); return x; };
  for (const [k, v] of Object.entries(BINO)) {
    const q = faceted(geo(v));
    if (k === 'oyna') {
      const p = q.attributes.position, id = new Float32Array(p.count); for (let i = 0; i < p.count; i++) id[i] = Math.floor(i / 36) + 1; q.setAttribute('win', new T.BufferAttribute(id, 1));
      const side = (name, ok, u) => { const f = pickFaces(q, ok), a = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, u(a.getX(i), a.getZ(i)), a.getY(i) / 21.5); add(f, windowMat(name), false); };
      side('old', (x, y, z) => z > 0.7, (x) => (x + 26.3) / 52.6); side('orqa', (x, y, z) => z < -0.7, (x) => (26.3 - x) / 52.6); side('yon', (x) => Math.abs(x) > 0.7, (x, z) => 0.5 - z / 12.8);
      continue;
    }
    if (k === 'mahsulot') { const p = q.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color(); for (let i = 0; i < p.count; i++) { const b = Math.floor(i / 36), h = Math.abs(Math.sin(b * 78.233) * 43758.5) % 1, s = Math.abs(Math.sin(b * 12.99) * 9758.5) % 1; col.setHSL(h, 0.25 + s * 0.45, 0.16 + ((h * 7) % 1) * 0.3).toArray(c, i * 3); } q.setAttribute('color', new T.BufferAttribute(c, 3)); }
    let m = mats[k]; if (!m && k.startsWith('brend_')) { m = flat(k); m.emissive.copy(m.color); lit(m, 0, 0.35); }; if (!m) { console.warn('material', k); continue; }
    if (['oq_fasad', 'terrakota', 'tosh', 'kulrang_panel', 'balkon_yogoch', 'bordyur', 'chok'].includes(k)) { withAO(q); m.aoMap = ao; m.aoMapIntensity = 1; }
    const x = add(q, m, !/shisha|harf|mahsulot|chiroq/.test(k)); if (k === 'vitrina_shisha') x.renderOrder = 2;
  }
  return g;
}
// Qirqilganda ochiq qolgan joyni yopadigan plita: maketdagi reja shaklida
const CAP = [[-26.14, -6.4, 52.28, 12.8], ...[-18.94, 15.1].flatMap((x) => [[x, -7.1, 2.8, 14.2]])];

export function buildBlocks(scene, units) {
  const blocks = new Map(), pickers = [], pickMat = new T.MeshBasicMaterial(), proto = shell(), capMat = baked('kanal_beton', 6, { color: '#b9b7b2' });
  for (const b of BLOCKS) {
    const body = proto.clone(); body.position.set(b.x, 0, b.z); scene.add(body);
    const cap = new T.Group(); for (const [x, z, w, d] of CAP) { const m = new T.Mesh(faceted(new T.BoxGeometry(w - 0.04, 0.16, d - 0.04)), capMat); m.position.set(x + w / 2, -0.09, z + d / 2); m.receiveShadow = true; cap.add(m); } cap.position.set(b.x, 0, b.z); cap.visible = false; scene.add(cap);
    // ichki qism chizma koordinatasida (180° burilgan)
    const root = new T.Group(); root.position.set(b.x, 0, b.z); root.rotation.y = Math.PI;
    const inner = new T.Group(); inner.position.set(-W / 2, 0, -HOUSE.cz); root.add(inner);
    for (const u of units.filter((q) => q.block === b.id)) {
      const [x, z, w, d] = u.plan.pick, h = floorH(u.floor), m = new T.Mesh(new T.BoxGeometry(w + 0.1, h - 0.1, d + 0.1), pickMat);
      m.position.set(u.plan.x + x + w / 2, floorY(u.floor) + h / 2, u.plan.z + z + d / 2);
      m.visible = false; m.userData.unit = u; inner.add(m); pickers.push(m); u.picker = m;
    }
    scene.add(root); root.updateMatrixWorld(true); blocks.set(b.id, { ...b, root, inner, body, cap });
  }
  return { blocks, pickers };
}
