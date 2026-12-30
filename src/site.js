// HUDUD: Blender maketidan (tools/export_maket.py) — yo'l, kanal, maydonchalar, avtoturargoh, daraxtlar, mashinalar
import * as T from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { M, canvasTex } from './kit.js';

const SHIFT = 175; // maketda 1-uy x = 0 da, saytda loyiha markazi 0 da
const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const lampMat = S('#fff4dc', { emissive: '#ffd79a', emissiveIntensity: 0 });
export const leafMats = [S('#56733a'), S('#5f7a3c'), S('#476a36'), S('#527034')]; leafMats.forEach((m) => { m.side = T.DoubleSide; });
const field = S('#dcc6a2', { map: M.grass.map }), poplar = S('#3f5c34'), water = S('#2b5658', { roughness: 0.12, metalness: 0.1, envMapIntensity: 0.8 }), trunk = S('#6a5644');
export const cityLit = field;
const wt = { value: 0 };
water.onBeforeCompile = (sh) => {
  sh.uniforms.wt = wt; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float wt;').replace('#include <normal_fragment_maps>', `vec2 p=vW.xz; vec3 wn=vec3(.05*sin(p.x*1.7+p.y*.6+wt*1.3)+.04*sin(p.x*.63-p.y*2.1+wt)+.03*sin(p.y*4.3+p.x*3.1-wt*2.),1.,.05*cos(p.y*1.4-p.x*.5+wt*1.1)+.04*sin(p.x*2.6+p.y*3.3-wt*1.7)); wn.xz*=smoothstep(230.,30.,length(vViewPosition)); normal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);`);
};
const NAMES = {
  dala: field, maysa: M.grass, suv: water, kanal_beton: S('#b3b1ab'), yolak: M.paving, chok: S('#8d8a86'), asfalt: M.asphalt, chiziq: M.line, bordyur: S('#bdbbb6'), panjara: S('#8f9698', { metalness: 0.5, roughness: 0.5 }), chiroq_ustun: M.iron,
  rezina_jigar: S('#8b5a3e'), rezina_sariq: S('#dcae3e'), rezina_qizil: S('#b5432f'), rezina_yashil: S('#3f8b52'), rezina_pushti: S('#b45a7c'), rezina_kok: S('#3b64a6'), rezina_qum: S('#d6bf8e'), rezina_firuza: S('#41a096'),
  oyin_kok: S('#2f74c0', { roughness: 0.4 }), oyin_sariq: S('#f0b02c', { roughness: 0.4 }), oyin_qizil: S('#cf3527', { roughness: 0.4 }), oriq_yogoch: S('#a06a40'), plafon_nur: lampMat, tana: trunk, barg0: leafMats[0], barg1: leafMats[1], barg2: leafMats[2], barg3: leafMats[3],
};
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
function geo({ lo, s, p, i, w }) {
  const q = new Uint16Array(bytes(p)), a = new Float32Array(q.length); for (let k = 0; k < q.length; k++) a[k] = lo[k % 3] + (q[k] / 65535) * s[k % 3];
  return new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)).setIndex(new T.BufferAttribute(w === 4 ? new Uint32Array(bytes(i)) : new Uint16Array(bytes(i)), 1));
}
const flat = (g) => { const n = g.toNonIndexed(), p = n.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); } n.setAttribute('uv', new T.BufferAttribute(uv, 2)); n.computeVertexNormals(); return n; };
/** Barglar: normal tojning markazidan tashqariga — yumshoq ko'rinadi. far: uzoqdan ko'rish uchun siyrak nusxa. */
function leaves(g, far) {
  let n = g.toNonIndexed(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()), p = n.attributes.position.array; let a = p;
  if (far) { const out = []; for (let t = 0; t < p.length / 9; t += 4) { const o = t * 9, m = [0, 1, 2].map((k) => (p[o + k] + p[o + 3 + k] + p[o + 6 + k]) / 3); for (let v = 0; v < 9; v++) out.push(m[v % 3] + (p[o + v] - m[v % 3]) * 1.9); } a = new Float32Array(out); }
  n = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)); const nr = new Float32Array(a.length), v = new T.Vector3();
  for (let i = 0; i < a.length; i += 3) { v.set(a[i] - c.x, (a[i + 1] - c.y) * 0.8 + 0.6, a[i + 2] - c.z).normalize().toArray(nr, i); }
  return n.setAttribute('normal', new T.BufferAttribute(nr, 3)).setAttribute('uv', new T.BufferAttribute(new Float32Array((a.length / 3) * 2), 2));
}

/** Terak toji: uzoqdan ko'rinadi, shuning uchun bitta sodda, notekis shakl. */
function poplarGeo() {
  const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + 0.16 * Math.sin(v.y * 17 + v.x * 6) + 0.12 * Math.sin(v.z * 11 - v.y * 23), k = 1.25 * (1 - 0.35 * v.y); p.setXYZ(i, v.x * n * k, 8.6 + v.y * 7, v.z * n * k); }
  g.computeVertexNormals(); return g;
}

// Mashina: hamma detali rang bilan bitta shaklga yig'iladi, ichki salon olinmaydi (oyna ortida ko'rinmaydi)
const HIDE = /salon|leather|gauges|inside|seat|carpet|button|lcd|belt|mirror|bottom|suspensi|chassis|podveska_salon\.001/i, GLASS = /glass|kaca/i;
const FIX = { primary: '#e9eaea', Kuzov1: '#7d1f1c', Body: '#2b3036', mat_body: '#15171b', 'mat_body.001': '#9a9fa5', Podveska_Salon: '#26282a', Wheel: '#26282b' };
const carPaint = S('#fff', { vertexColors: true, side: T.DoubleSide, roughness: 0.32, metalness: 0.25 }), carGlass = S('#12181c', { roughness: 0.06, metalness: 0.6 });
function car(parts, body) {
  const acc = { paint: [[], [], []], glass: [[], [], []] }, c = new T.Color();
  for (const [k, v] of Object.entries(parts)) {
    if (HIDE.test(k)) continue; const g = toCreasedNormals(geo(v), 0.75), t = acc[GLASS.test(k) && !/light/.test(k) ? 'glass' : 'paint']; c.set(k.startsWith('mat_body') && body ? body : FIX[k] ?? 0); if (!FIX[k]) c.setRGB(...v.c.map((x) => Math.min(x, 0.8)));
    t[0].push(g.attributes.position.array); t[1].push(g.attributes.normal.array); const col = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < col.length; i += 3) c.toArray(col, i); t[2].push(col);
  }
  const join = (l) => { const a = new Float32Array(l.reduce((s, q) => s + q.length, 0)); let o = 0; for (const q of l) { a.set(q, o); o += q.length; } return a; };
  const make = ([p, n, q]) => new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(join(p), 3)).setAttribute('normal', new T.BufferAttribute(join(n), 3)).setAttribute('color', new T.BufferAttribute(join(q), 3));
  return [[make(acc.paint), carPaint], [make(acc.glass), carGlass]].filter(([g]) => g.attributes.position.count);
}

export async function buildSite(scene) {
  const files = import.meta.glob('./maket/*.json', { import: 'default' }), load = (n) => files[`./maket/${n}.json`]();
  const names = ['site', 'Daraxt0', 'Daraxt1', 'Daraxt2', 'Daraxt3', 'Terak', 'Buta', 'Chiroq', 'Oriq', 'Mashina1', 'Mashina2', 'Mashina3', 'Mashina4'];
  const D = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(n)]))), root = new T.Group(); root.position.x = SHIFT; scene.add(root);
  for (const [k, v] of Object.entries(D.site.site)) {
    const mat = NAMES[k] ?? NAMES[k.replace(/\.\d+$/, '')]; if (!mat) { console.warn('material', k); continue; }
    const m = new T.Mesh(flat(geo(v)), mat); m.receiveShadow = true; m.castShadow = /^(oyin|panjara|bordyur|oriq)/.test(k); root.add(m);
  }
  const base = new T.Mesh(new T.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), field); base.position.y = -3; { const u = base.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5200, u.getY(i) * 5200); } base.renderOrder = -0.5; root.add(base);
  const hillMat = new T.MeshBasicMaterial({ color: '#a9bccb', fog: false }), hills = new T.Group(); for (const v of Object.values(D.site.hills)) hills.add(new T.Mesh(geo(v), hillMat)); hills.scale.set(0.24, 0.2, 0.24); scene.add(hills);

  // Takrorlanadigan narsalar: 100 m lik bo'laklarga bo'linadi (ko'rinmagani chizilmaydi), uzoqda siyrak nusxasi chiqadi
  const o = new T.Object3D(), lod = [];
  const place = (list, parts, { shadow = true, far = null } = {}) => {
    const cells = new Map(); for (const q of list) { const k = `${Math.floor(q[0] / 100)},${Math.floor(q[2] / 140)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
    for (const c of cells.values()) {
      const mk = (ps) => ps.map(([g, mat]) => { const m = new T.InstancedMesh(g, mat, c.length); c.forEach(([x, y, z, a, k], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = shadow; m.receiveShadow = !!shadow; root.add(m); return m; });
      const near = mk(parts); if (far) { const f = mk(far), s = near[0].boundingSphere.center.clone(); lod.push({ near, far: f, c: s.setX(s.x + SHIFT) }); }
    }
  };
  const inst = D.site.inst, parts = (d, far) => Object.entries(d).map(([k, v]) => [k.startsWith('barg') ? leaves(geo(v), far) : flat(geo(v)), NAMES[k]]);
  for (const n of [0, 1, 2, 3]) place(inst[`Daraxt${n}`], parts(D[`Daraxt${n}`]), { far: parts(D[`Daraxt${n}`], true) });
  place(inst.Terak, [[flat(geo(D.Terak.tana)), trunk], [poplarGeo(), poplar]], { shadow: false }); place(inst.Buta, parts(D.Buta), { shadow: false }); place(inst.Chiroq, parts(D.Chiroq)); place(inst.Oriq, parts(D.Oriq));
  const cars = [3, 1, 2, 3, 4].map((n, i) => car(D[`Mashina${n}`], i ? null : '#eceded')); // 0: oq rangli sedan cars.forEach((c, n) => place(inst[`Mashina${n}`].filter((q) => q[0] || q[2]), c));

  // Chiroq ostidagi yorug'lik dog'i (tunda)
  const glow = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
  const pool = new T.MeshBasicMaterial({ map: glow, color: '#ffc27a', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const pools = new T.InstancedMesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), pool, inst.Chiroq.length); inst.Chiroq.forEach(([x, , z, a], i) => { o.position.set(x + Math.cos(a) * 0.7, 0.24, z - Math.sin(a) * 0.7); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); }); pools.frustumCulled = false; root.add(pools);

  return {
    cars,
    update(dt, cam, night, hor) {
      wt.value += dt; pool.opacity = 0.42 * night; pools.visible = night > 0.02; hillMat.color.copy(hor).multiplyScalar(0.8);
      for (const l of lod) { const n = cam.position.distanceTo(l.c) < 135; l.near.forEach((m) => { m.visible = n; }); l.far.forEach((m) => { m.visible = !n; }); }
    },
  };
}
