// UY: tashqi ko'rinish to'liq Blender maketining o'zi (src/maket/bino.json): fasad, tom, do'konlar, brendlar. tools/moslash.py uni chizma o'lchamiga va 5 qavatga keltiradi.
import * as T from 'three';
import { splitSides, watch } from './vision.js';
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
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float win; varying float vWin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = fract(sin(win * 12.9898 + hx * .137) * 43758.5453);').replace('vWin = ', '#ifdef USE_INSTANCING\nfloat hx = instanceMatrix[3].x;\n#else\nfloat hx = modelMatrix[3].x;\n#endif\nvWin = ');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWin; uniform float uN;')
      .replace('#include <emissivemap_fragment>', `vec3 pic = texture2D(emissiveMap, vEmissiveMapUv).rgb; float on = step(vWin, .74);
        vec3 warm = mix(vec3(1.25, .78, .4), vec3(1.2, .88, .58), fract(vWin * 7.));
        totalEmissiveRadiance = pic * mix(vec3(.2), warm * on * (1.75 + .8 * fract(vWin * 13.)) + .01, uN);`);
  };
  m.customProgramCacheKey = () => 'oyna'; return m;
}
/** Do'kon mahsulotlari: maketdagidek har quti o'z rangida. */
function goodsMat() {
  const m = lit(S({ roughness: 0.45, vertexColors: true, emissive: '#443a30' }), 0.02, 0.55); return m;
}
const MAT = () => ({
  oq_fasad: baked('oq_fasad', 8), terrakota: baked('terrakota', 8), tosh: baked('tosh', 8), kulrang_panel: baked('kulrang_panel', 4), yon_panel: baked('yon_panel', 4), balkon_yogoch: baked('balkon_yogoch', 4), fin: baked('fin', 2), tom: baked('tom', 8), bordyur: baked('bordyur', 4),
  chok: flat('chok'), rom_oq_pvx: flat('rom_oq_pvx'), rom: flat('rom', { metalness: 0.3 }), panjara: flat('panjara', { metalness: 0.4 }), tutqich: flat('tutqich', { metalness: 0.9 }), harf_qora: flat('harf_qora'),
  dokon_devor: lit(flat('dokon_devor'), 0.03, 0.42), dokon_pol: lit(flat('dokon_pol'), 0.02, 0.28), javon: lit(flat('javon'), 0.03, 0.38), mahsulot: goodsMat(), dokon_chiroq: lit(S({ color: '#fff', emissive: '#fff2dc' }), 0.5, 1.1), harf_oq: lit(S({ color: '#fff', emissive: '#ffffff', roughness: 0.4 }), 0.04, 0.8),
  vitrina_shisha: S({ color: '#8fa3a8', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.16, envMapIntensity: 2.2, depthWrite: false }),
});
const AO = [1578, 645, 1350, 25.06, 19.7]; // soya xaritasi: hovli tomoni tepada, ko'cha tomoni pastda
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
      const p = q.attributes.position, id = new Float32Array(p.count), pic = new Float32Array(p.count); for (let i = 0; i < p.count; i++) id[i] = Math.floor(i / 36) + 1; q.setAttribute('win', new T.BufferAttribute(id, 1));
      // parda surati oyna bilan birga ko'chadi va cho'ziladi: [y0, y1, x0, x1] suratdagi o'rni
      const px = new Float32Array(p.count), span = (w, get, a, b, out) => { let lo = 1e9, hi = -1e9; for (let i = w * 36; i < w * 36 + 36; i++) { lo = Math.min(lo, get(i)); hi = Math.max(hi, get(i)); } for (let i = w * 36; i < w * 36 + 36; i++) out[i] = a + ((get(i) - lo) / (hi - lo)) * (b - a); };
      v.v.forEach(([a, b, c, d], w) => { span(w, (i) => p.getY(i), a, b, pic); span(w, (i) => p.getX(i), c, d, px); }); q.setAttribute('pic', new T.BufferAttribute(pic, 1)); q.setAttribute('px', new T.BufferAttribute(px, 1));
      const side = (name, ok, u) => { const f = pickFaces(q, ok), a = f.attributes.position, uv = f.attributes.uv; for (let i = 0; i < a.count; i++) uv.setXY(i, u(f.attributes.px.getX(i), a.getZ(i)), f.attributes.pic.getX(i) / 19.7); add(f, windowMat(name), false); };
      side('old', (x, y, z) => z > 0.7, (x) => (x + 25.06) / 50.12); side('orqa', (x, y, z) => z < -0.7, (x) => (25.06 - x) / 50.12); side('yon', (x) => Math.abs(x) > 0.7, (x, z) => 0.5 - z / 14);
      continue;
    }
    if (k === 'mahsulot') { const p = q.attributes.position, c = new Float32Array(p.count * 3), col = new T.Color(); for (let i = 0; i < p.count; i++) { const b = Math.floor(i / 36), h = Math.abs(Math.sin(b * 78.233) * 43758.5) % 1, s = Math.abs(Math.sin(b * 12.99) * 9758.5) % 1; col.setHSL(h, 0.25 + s * 0.45, 0.16 + ((h * 7) % 1) * 0.3).toArray(c, i * 3); } q.setAttribute('color', new T.BufferAttribute(c, 3)); }
    if (k === 'dokon_devor') { // uy yonidan ko'rinadigan tashqi yuzasi ichki bo'yoqda qolmaydi
      const p = q.attributes.position, end = (yes) => { const keep = []; for (let i = 0; i < p.count; i += 3) if ([0, 1, 2].every((j) => Math.abs(p.getX(i + j)) > 24.88) === yes) keep.push(i, i + 1, i + 2); const r = new T.BufferGeometry(); for (const [n, a] of Object.entries(q.attributes)) r.setAttribute(n, new T.Float32BufferAttribute(keep.flatMap((v) => [...a.array.slice(v * a.itemSize, (v + 1) * a.itemSize)]), a.itemSize)); return r; };
      add(end(true).translate(0, 0, 4.548).scale(1.0036, 1.143, 1.05).translate(0, 0, -4.548), baked('tosh', 8)); // tashqariga ochiq yuzasi: fasad toshi add(end(false), mats[k]); continue;
    }
    let m = mats[k]; if (!m && k.startsWith('brend_')) { m = flat(k); m.emissive.copy(m.color); lit(m, 0, 0.35); }; if (!m) { console.warn('material', k); continue; }
    if (['oq_fasad', 'terrakota', 'tosh', 'kulrang_panel', 'balkon_yogoch', 'bordyur', 'chok'].includes(k)) { withAO(q); m.aoMap = ao; m.aoMapIntensity = 1; }
    const x = add(q, m, !/shisha|harf|mahsulot|chiroq/.test(k)); if (k === 'vitrina_shisha') x.renderOrder = 2;
  }
  return g;
}
// Qirqilganda ochiq qolgan joyni yopadigan plita: chizmadagi qavat shaklida (erkerlari bilan)
const HALF = [[6, 0, 3.8, 1.2], [15, 0, 3.8, 1.2], [2.95, 15.2, 6.85, 1.2], [15, 15.2, 6.85, 1.2]];
const CAP = [[0, 1.2, W, 14], ...HALF, ...HALF.map(([x, z, w, d]) => [W - x - w, z, w, d])];

export function buildBlocks(scene, units) {
  const blocks = new Map(), pickers = [], pickMat = new T.MeshBasicMaterial(), proto = shell(); splitSides(proto); const capMat = baked('kanal_beton', 6, { color: '#d6d8da' });
  for (const b of BLOCKS) {
    const body = proto.clone(); body.position.set(b.x, 0, b.z); body.visible = false; scene.add(body); // faqat shu uy qirqilganda ko'rinadi
    const cap = new T.Group(); for (const [x, z, w, d] of CAP) { const m = new T.Mesh(faceted(new T.BoxGeometry(w, 0.16, d)), capMat); m.position.set(x + w / 2, -0.09, z + d / 2); m.receiveShadow = true; cap.add(m); } cap.visible = false;
    // ichki qism chizma koordinatasida (180° burilgan)
    const root = new T.Group(); root.position.set(b.x, 0, b.z); root.rotation.y = Math.PI;
    const inner = new T.Group(); inner.position.set(-W / 2, 0, -HOUSE.cz); root.add(inner); inner.add(cap);
    for (const u of units.filter((q) => q.block === b.id)) {
      const [x, z, w, d] = u.plan.pick, h = floorH(u.floor), m = new T.Mesh(new T.BoxGeometry(w + 0.1, h - 0.1, d + 0.1), pickMat);
      m.position.set(u.plan.x + x + w / 2, floorY(u.floor) + h / 2, u.plan.z + z + d / 2);
      m.visible = false; m.userData.unit = u; inner.add(m); pickers.push(m); u.picker = m;
    }
    scene.add(root); root.updateMatrixWorld(true); blocks.set(b.id, { ...b, root, inner, body, cap });
  }
  // Olti uy bir xil: har qismi olti marta emas, bitta buyruqda chiziladi. Qirqilayotgan uy vaqtincha o'z nusxasiga (body) almashadi.
  for (const m of proto.children) { const q = new T.InstancedMesh(m.geometry, m.material, BLOCKS.length); m.updateMatrix(); BLOCKS.forEach((b, i) => q.setMatrixAt(i, new T.Matrix4().makeTranslation(b.x, 0, b.z).multiply(m.matrix))); q.castShadow = m.castShadow; q.receiveShadow = true; q.renderOrder = m.renderOrder; scene.add(q); watch(q, (i) => blocks.get(BLOCKS[i].id).body.visible); }
  return { blocks, pickers };
}
