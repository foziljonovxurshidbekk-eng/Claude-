// HUDUD: Blender maketidan (tools/export_maket.py) — yo'l, kanal, maydonchalar, avtoturargoh, daraxtlar, mashinalar
import * as T from 'three';
import { M, canvasTex } from './kit.js';
import { baked, flat, geo, faceted } from './tex.js';
import { buildTown } from './town.js';
import { SHIFT, parkedCars, extraLines } from './parking.js';

const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const lampMat = S('#fff4dc', { emissive: '#ffd79a', emissiveIntensity: 0 });
export const leafMats = [S('#56733a'), S('#5f7a3c'), S('#476a36'), S('#527034')]; leafMats.forEach((m) => { m.side = T.DoubleSide; m.shadowSide = T.DoubleSide; });
const field = baked('dala', 90), water = S('#2b5658', { roughness: 0.08, metalness: 0.1, envMapIntensity: 1 }), trunk = baked('tana', 2);
export const cityLit = field;
const wt = { value: 0 };
water.onBeforeCompile = (sh) => {
  sh.uniforms.wt = wt; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float wt;').replace('#include <normal_fragment_maps>', `vec2 p=vW.xz; vec3 wn=vec3(.05*sin(p.x*1.7+p.y*.6+wt*1.3)+.04*sin(p.x*.63-p.y*2.1+wt)+.03*sin(p.y*4.3+p.x*3.1-wt*2.),1.,.05*cos(p.y*1.4-p.x*.5+wt*1.1)+.04*sin(p.x*2.6+p.y*3.3-wt*1.7)); wn.xz*=smoothstep(230.,30.,length(vViewPosition)); normal=normalize((viewMatrix*vec4(normalize(wn),0.)).xyz);`);
};
const NAMES = {
  dala: field, maysa: M.grass, suv: water, kanal_beton: baked('kanal_beton', 12), yolak: M.paving, chok: flat('chok'), asfalt: M.asphalt, chiziq: M.line, bordyur: baked('bordyur', 4), panjara: flat('panjara', { metalness: 0.4 }), chiroq_ustun: flat('chiroq_ustun', { metalness: 0.4 }),
  ...Object.fromEntries(['jigar', 'sariq', 'qizil', 'yashil', 'pushti', 'kok', 'qum', 'firuza'].map((k) => [`rezina_${k}`, baked(`rezina_${k}`, 3)])),
  oyin_kok: flat('oyin_kok'), oyin_sariq: flat('oyin_sariq'), oyin_qizil: flat('oyin_qizil'), oriq_yogoch: baked('oriq_yogoch', 2), plafon_nur: lampMat, tana: trunk, barg0: leafMats[0], barg1: leafMats[1], barg2: leafMats[2], barg3: leafMats[3],
};
const flatGeo = faceted;
/** Barglar: normal tojning markazidan tashqariga — yumshoq ko'rinadi. far: uzoqdan ko'rish uchun siyrak nusxa. */
function leaves(g) {
  let n = g.toNonIndexed(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new T.Vector3()), a = n.attributes.position.array, face = (n.computeVertexNormals(), n.attributes.normal.array);
  n = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)); const nr = new Float32Array(a.length), v = new T.Vector3();
  for (let i = 0; i < a.length; i += 3) { v.set(a[i] - c.x, (a[i + 1] - c.y) * 0.8 + 0.6, a[i + 2] - c.z).normalize(); const s = Math.sign(v.x * face[i] + v.y * face[i + 1] + v.z * face[i + 2]) || 1; v.x += face[i] * s * 0.45; v.y += face[i + 1] * s * 0.45; v.z += face[i + 2] * s * 0.45; v.normalize().toArray(nr, i); }
  return n.setAttribute('normal', new T.BufferAttribute(nr, 3)).setAttribute('uv', new T.BufferAttribute(new Float32Array((a.length / 3) * 2), 2));
}

/** Uzoq uchun yengil nusxa: har step-barg qoladi va hajm yo'qolmasligi uchun kattalashadi. */
function thin(g, step, grow) {
  const p = g.attributes.position.array, n = g.attributes.normal.array, P = [], N = [];
  for (let t = 0; t * 9 < p.length; t += step) { const i = t * 9, c = [0, 1, 2].map((k) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3); for (let v = 0; v < 9; v++) { P.push(c[v % 3] + (p[i + v] - c[v % 3]) * grow); N.push(n[i + v]); } }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(P, 3)).setAttribute('normal', new T.Float32BufferAttribute(N, 3)).setAttribute('uv', new T.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
}

export async function buildSite(scene) {
  const files = import.meta.glob('./maket/*.json', { import: 'default' }), load = (n) => files[`./maket/${n}.json`]();
  const names = ['site', 'Daraxt0', 'Daraxt1', 'Daraxt2', 'Daraxt3', 'Terak', 'Buta', 'Chiroq', 'Oriq'];
  const D = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(n)]))), root = new T.Group(); root.position.x = SHIFT; scene.add(root);
  for (const [k, v] of Object.entries(D.site.site)) {
    const mat = NAMES[k] ?? NAMES[k.replace(/\.\d+$/, '')]; if (!mat) { console.warn('material', k); continue; }
    const m = new T.Mesh(flatGeo(geo(v)), mat); m.receiveShadow = true; m.castShadow = /^(oyin|panjara|bordyur|oriq)/.test(k); root.add(m);
  }
  const base = new T.Mesh(new T.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), field); base.position.y = -3; { const u = base.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 5200, u.getY(i) * 5200); } base.renderOrder = -0.5; root.add(base);
  const hillMat = new T.MeshBasicMaterial({ color: '#a9bccb', fog: false }), hills = new T.Group(); for (const v of Object.values(D.site.hills)) hills.add(new T.Mesh(geo(v), hillMat)); hills.scale.set(0.24, 0.2, 0.24); scene.add(hills);

  // Takrorlanadigan narsalar: 100 m lik bo'laklarga bo'linadi (ko'rinmagani chizilmaydi), uzoqda siyrak nusxasi chiqadi
  const o = new T.Object3D(), lod = [], shade = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide });
  const place = (list, lods, { shadow = true, at = [] } = {}) => {
    const cells = new Map(), size = lods.length > 1 ? 45 : 140; for (const q of list) { const k = `${Math.floor(q[0] / size)},${Math.floor(q[2] / size)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(q); }
    for (const c of cells.values()) {
      const sets = lods.map((ps, d) => ps.map(([g, mat]) => { const m = new T.InstancedMesh(g, mat, c.length); c.forEach(([x, y, z, a, k], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.computeBoundingSphere(); m.castShadow = shadow && lods.length < 2; m.receiveShadow = !!shadow; root.add(m); return m; }));
      if (lods.length > 1 && shadow) for (const x of sets[2]) { const m = new T.InstancedMesh(x.geometry, shade, c.length); m.instanceMatrix = x.instanceMatrix; m.computeBoundingSphere(); m.castShadow = true; m.onBeforeShadow = () => { m.count = c.length; }; m.onBeforeRender = () => { m.count = 0; }; root.add(m); } // soyani doim yengil nusxa beradi
      if (lods.length > 1) { const s = sets[0][0].boundingSphere.center.clone(); lod.push({ sets, at, c: s.setX(s.x + SHIFT) }); }
    }
  };
  // barglar uch zichlikda: yaqinda maketdagidek qalin
  const inst = D.site.inst, parts = (d) => Object.entries(d).map(([k, v]) => [flatGeo(geo(v)), NAMES[k]]);
  const light = (lods, step, grow) => [...lods, lods.at(-1).filter(([, m]) => m !== trunk).map(([g, m]) => [thin(g, step, grow), m])];
  const tree = (d) => { const wood = d.tana ? [[flatGeo(geo(d.tana)), trunk]] : []; return [0, 1, 2].map((q) => [...wood, ...Object.entries(d).filter(([k]) => k.endsWith(`|${q}`)).map(([k, v]) => [leaves(geo(v)), NAMES[k.split('|')[0]]])]); };
  const far = light(tree(D.Daraxt1), 8, 2.5).at(-1), town = await buildTown(scene, far); // atrofdagi real mahalla
  for (const n of [0, 1, 2, 3]) place(inst[`Daraxt${n}`], light(tree(D[`Daraxt${n}`]), 3, 1.7), { at: [24, 75, 190] });
  place(town.terak, light(tree(D.Terak), 5, 2.1), { shadow: false, at: [35, 80, 130] }); place(inst.Buta, tree(D.Buta), { at: [24, 80] }); place(inst.Chiroq, [parts(D.Chiroq)]); place(inst.Oriq, [parts(D.Oriq)]);
  // Parkovka: mashinalar faqat chiziqlar ichida, yetishmagan chiziqlar qo'shiladi
  const parked = parkedCars(), lines = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(extraLines().flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(([x, y]) => [x, 0.015, -y])), 3));
  const lineMesh = new T.Mesh(flatGeo(lines.setIndex([...Array(lines.attributes.position.count).keys()])), NAMES.chiziq); lineMesh.receiveShadow = true; root.add(lineMesh);

  // Chiroq ostidagi yorug'lik dog'i (tunda)
  const glow = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
  const pool = new T.MeshBasicMaterial({ map: glow, color: '#ffc27a', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const pools = new T.InstancedMesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), pool, inst.Chiroq.length); inst.Chiroq.forEach(([x, , z, a], i) => { o.position.set(x + Math.cos(a) * 0.7, 0.24, z - Math.sin(a) * 0.7); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); }); pools.frustumCulled = false; root.add(pools);

  return {
    parked, detail: 1, // sekin videokartada kamayadi: qalin barglar faqat yaqinda chiziladi
    update(dt, cam, night, hor) {
      wt.value += dt; town.setNight(night); pool.opacity = 0.42 * night; pools.visible = night > 0.02; hillMat.color.copy(hor).multiplyScalar(0.8);
      for (const l of lod) { const d = cam.position.distanceTo(l.c) / this.detail, k = l.at.filter((q) => d >= q).length; l.sets.forEach((q, i) => q.forEach((m) => { m.visible = i === k; })); }
    },
  };
}
