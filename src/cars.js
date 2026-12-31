// AVTOMOBILLAR: maketdagi modellarning o'zi, asl teksturalari bilan. Yaqinda to'liq shakli (salon bilan), uzoqda yengil nusxalari.
import * as T from 'three';
import { canvasTex } from './kit.js';
import { bytes } from './tex.js';
const files = import.meta.glob('./avto/*.json', { import: 'default' }), urls = import.meta.glob('./avto/*.webp', { eager: true, query: '?url', import: 'default' });
const LOOK = {
  paint: { roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15 }, metal: { roughness: 0.22, metalness: 0.9 }, rim: { roughness: 0.35, metalness: 0.6 }, matte: { roughness: 0.72 }, lamp: { roughness: 0.25, metalness: 0.1 },
  far: { roughness: 0.4, metalness: 0.15 }, glass: { roughness: 0.03, transparent: true, opacity: 0.55, envMapIntensity: 1.8, depthWrite: false }, lens: { roughness: 0.04, transparent: true, opacity: 0.22, envMapIntensity: 1.6, depthWrite: false },
};
const LODS = ['near', 'mid', 'far'], LIMIT = [26, 80], SPLIT = [0, 1, 2, 1, 4]; // 3-model 1-ning kumushrang nusxasi
const uN = { value: 0 };

function geometry(q, tint) {
  const p = new Uint16Array(bytes(q.p)), a = new Float32Array(p.length); for (let k = 0; k < p.length; k++) a[k] = q.lo[k % 3] + (p[k] / 65535) * q.s[k % 3];
  const c = new Uint8Array(bytes(q.c)); if (tint) for (let k = 0; k < c.length; k++) c[k] = tint[k % 3];
  return new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)).setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(q.nr)), 3, true)).setAttribute('uv', new T.BufferAttribute(new Float32Array(bytes(q.uv)), 2)).setAttribute('color', new T.BufferAttribute(c, 3, true)).setIndex(new T.BufferAttribute(q.w === 4 ? new Uint32Array(bytes(q.i)) : new Uint16Array(bytes(q.i)), 1));
}
/** Faralar: modelning o'z chirog'i yonadi (faqat harakatdagi mashinada). zone: oldi va orqa chiroqlar oralig'i, metrda. */
function lights(mat, cls, z) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uN = uN; sh.uniforms.uZ = { value: new T.Vector4(...z) };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float on; varying float vOn; varying vec3 vCar;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOn = on; vCar = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOn; varying vec3 vCar; uniform float uN; uniform vec4 uZ;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float side = step(.42, abs(vCar.z)), band = step(.45, vCar.y - uZ.z) * step(vCar.y - uZ.z, 1.05); vec3 b = diffuseColor.rgb; float lo = min(b.r, min(b.g, b.b)), hi = max(b.r, max(b.g, b.b));
        float front = step(uZ.x, vCar.x) * band * side * ${cls === 'lamp' ? '1.' : cls === 'far' ? '.8' : 'smoothstep(.3, .55, lo)'};
        float rear = step(vCar.x, uZ.y) * band * side * ${cls === 'lamp' ? '1.' : cls === 'far' ? '.5' : 'smoothstep(.12, .3, b.r - max(b.g, b.b)) * step(.22, b.r)'};
        totalEmissiveRadiance += vOn * uN * (front * vec3(1., .93, .8) * 3.2 + rear * vec3(1., .04, .02) * 1.1); }`);
  };
  mat.customProgramCacheKey = () => `avto-${cls}`; return mat;
}

export async function buildCars(scene, list) {
  const IDS = [0, 1, 2, 4], D = Object.fromEntries(IDS.map((i) => [i, {}])), get = (set) => Promise.all(IDS.map(async (i) => { D[i][set] = await files[`./avto/avto${i}-${set}.json`](); }));
  await Promise.all([get('mid'), get('far')]);
  const loader = new T.TextureLoader(), tex = {}, mats = {}, o = new T.Object3D();
  const map = (id, k, srgb, two) => (tex[id + k + srgb] ??= (() => { const t = loader.load(urls[`./avto/avto${id}-${k}.webp`]); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace; if (two) t.format = T.RGFormat; t.anisotropy = 8; return t; })());
  const size = (id) => { const q = Object.values(D[id].mid), lo = (k) => Math.min(...q.map((x) => x.lo[k])), hi = (k) => Math.max(...q.map((x) => x.lo[k] + x.s[k])); return { front: hi(0), back: lo(0), low: lo(1), w: (hi(2) - lo(2)) / 2 }; };
  const models = SPLIT.map((id, m) => ({ id, m, n: list.filter((c) => c.m === m).length, tint: m === 3 ? [118, 121, 126] : null, size: size(id), lod: {} }));
  const part = (M, set) => {
    M.lod[set] = Object.entries(D[M.id][set]).map(([key, q]) => {
      const [k, b, n, r] = key.split('|'), z = [M.size.front - (M.id === 2 || M.id === 4 ? 0.5 : 0.95), M.size.back + (M.id === 2 || M.id === 4 ? 0.35 : 0.7), M.size.low, 0];
      const mat = (mats[M.id + key] ??= (() => { const x = new T.MeshPhysicalMaterial({ vertexColors: true, ...LOOK[k], map: b ? map(M.id, b, true) : null, normalMap: n ? map(M.id, n, false, true) : null, ...(r ? { roughnessMap: map(M.id, r), metalnessMap: map(M.id, r), roughness: 1, metalness: 1 } : {}) }); return ['lamp', 'far'].includes(k) || (k === 'paint' && (M.id === 2 || M.id === 4)) ? lights(x, k, z) : x; })());
      const g = geometry(q, M.tint && k === 'paint' && !b ? M.tint : null), x = new T.InstancedMesh(g, mat, Math.max(1, M.n)); g.setAttribute('on', new T.InstancedBufferAttribute(new Float32Array(Math.max(1, M.n)), 1));
      x.castShadow = false; x.receiveShadow = true; x.frustumCulled = false; x.count = 0; if (mat.transparent) x.renderOrder = k === 'lens' ? 4 : 3; scene.add(x); return x;
    });
  };
  for (const M of models) { part(M, 'mid'); part(M, 'far'); }
  // soyani doim yengil shakl beradi
  const shade = models.map((M) => M.lod.far.map((f) => { const s = new T.InstancedMesh(f.geometry, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), Math.max(1, M.n)); s.castShadow = s.userData.mover = true; s.frustumCulled = false; s.onBeforeShadow = () => { s.count = s.userData.all ?? 0; }; s.onBeforeRender = () => { s.count = 0; }; // faqat soyada chiziladi
    scene.add(s); return s; }));
  // to'liq shakllar sahna ochilgach yuklanadi, kutib turish shart emas
  const full = get('near').then(() => { for (const M of models) part(M, 'near'); });

  // Fara yorug'ligi yo'lda va atrofida yumshoq nur
  const beamT = canvasTex(256, (g, s) => { g.fillStyle = '#000'; g.fillRect(0, 0, s, s); g.globalCompositeOperation = 'lighter'; for (const c of [0.38, 0.62]) for (let i = 0; i < 46; i++) { const u = i / 46, x = s * (0.03 + u * 0.9), r = s * (0.05 + u * 0.2), a = 0.1 * (1 - u) ** 1.7 * Math.min(1, u * 9), q = g.createRadialGradient(x, s * c, 0, x, s * c, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, s, s); } }, 1);
  const haloT = canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.18, '#666'); r.addColorStop(0.5, '#141414'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
  const add = (map, color, opacity) => new T.MeshBasicMaterial({ map, color, opacity, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: true });
  const run = list.filter((c) => c.dir), beamM = add(beamT, '#ffe2b4', 0), redM = add(haloT, '#ff2a14', 0), whiteM = add(haloT, '#ffedcf', 0);
  const mk = (g, m, n) => { const x = new T.InstancedMesh(g, m, Math.max(1, n)); x.frustumCulled = false; x.renderOrder = 5; scene.add(x); return x; };
  const beams = mk(new T.PlaneGeometry(13, 7).rotateX(-Math.PI / 2).translate(6.5, 0, 0), beamM, run.length), halos = mk(new T.PlaneGeometry(1, 1), whiteM, run.length * 2), reds = mk(new T.PlaneGeometry(1, 1), redM, run.length * 2);
  const dir = new T.Vector3(), fr = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(new T.Vector3(), 3.5);
  return {
    full, setNight(k) { uN.value = k; beamM.opacity = 0.75 * k; whiteM.opacity = 0.8 * k; redM.opacity = 0.45 * k; beams.visible = halos.visible = reds.visible = k > 0.05; },
    update(cam) {
      if (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
      const cnt = models.map(() => ({ near: 0, mid: 0, far: 0, all: 0 }));
      for (const c of list) {
        const M = models[c.m], k = cnt[c.m]; o.position.set(c.x, c.y - M.size.low, c.z); o.rotation.set(0, c.a, 0); o.scale.setScalar(1); o.updateMatrix(); const d = cam ? cam.position.distanceTo(o.position) : 1e3;
        let set = d < LIMIT[0] ? 'near' : d < LIMIT[1] ? 'mid' : 'far'; if (!M.lod[set]) set = 'mid';
        const s = k.all++; for (const x of shade[c.m]) x.setMatrixAt(s, o.matrix);
        ball.center.copy(o.position); if (cam && !fr.intersectsSphere(ball)) continue; // kamera ortidagi mashina chizilmaydi, soyasi qoladi
        const i = k[set]++; for (const x of M.lod[set]) { x.setMatrixAt(i, o.matrix); x.geometry.attributes.on.array[i] = c.dir ? 1 : 0; }
      }
      models.forEach((M, m) => { for (const set of LODS) for (const x of M.lod[set] ?? []) { x.count = cnt[m][set]; x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; x.geometry.attributes.on.needsUpdate = true; } for (const x of shade[m]) { x.count = x.userData.all = cnt[m].all; x.visible = x.count > 0; x.instanceMatrix.needsUpdate = true; } });
      if (uN.value > 0.05 && cam) run.forEach((c, i) => {
        const { front, back, w } = models[c.m].size, h = c.dir;
        o.rotation.set(0, c.a, 0); o.scale.setScalar(1); o.position.set(c.x + h * (front - 0.1), 0.07, c.z); o.updateMatrix(); beams.setMatrixAt(i, o.matrix);
        for (const [mesh, at, s, y] of [[halos, front - 0.05, 1.1, 0.66], [reds, back + 0.02, 0.6, 0.8]]) [-1, 1].forEach((e, j) => {
          o.position.set(c.x + h * at, y, c.z + e * (w - 0.38)); dir.copy(cam.position).sub(o.position).normalize(); const see = Math.max(0, dir.x * h * (mesh === halos ? 1 : -1)); // faqat qaragan tomondan ko'rinadi
          o.quaternion.copy(cam.quaternion); o.scale.setScalar(s * see + 1e-4); o.position.addScaledVector(dir, 0.12); o.updateMatrix(); mesh.setMatrixAt(i * 2 + j, o.matrix); });
      });
      for (const x of [beams, halos, reds]) x.instanceMatrix.needsUpdate = true;
    },
  };
}
