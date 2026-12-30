// AVTOMOBILLAR: maketdagi modellarning o'zi. Yaqinda asl teksturasi bilan, uzoqda yengil nusxasi chiziladi.
import * as T from 'three';
const files = import.meta.glob('./avto/*.json', { import: 'default' }), urls = import.meta.glob('./avto/*.webp', { eager: true, query: '?url', import: 'default' });
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const P = (o) => new T.MeshPhysicalMaterial({ vertexColors: true, ...o });
const LOOK = { paint: { roughness: 0.38, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06 }, metal: { roughness: 0.25, metalness: 0.85 }, rim: { roughness: 0.45, metalness: 0.4 }, matte: { roughness: 0.75 }, far: { roughness: 0.4, metalness: 0.2 } };
const glass = new T.MeshStandardMaterial({ color: '#0d1114', roughness: 0.05, metalness: 0.6 });
const NEAR = 55, SPLIT = [0, 1, 2, 1, 4]; // 3-model 1-ning kumushrang nusxasi

function geo(q, tint) {
  const p = new Uint16Array(bytes(q.p)), a = new Float32Array(p.length); for (let k = 0; k < p.length; k++) a[k] = q.lo[k % 3] + (p[k] / 65535) * q.s[k % 3];
  const c = new Uint8Array(bytes(q.c)); if (tint) for (let k = 0; k < c.length; k++) c[k] = tint[k % 3];
  return new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)).setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(q.nr)), 3, true)).setAttribute('uv', new T.BufferAttribute(new Float32Array(bytes(q.uv)), 2)).setAttribute('color', new T.BufferAttribute(c, 3, true)).setIndex(new T.BufferAttribute(q.w === 4 ? new Uint32Array(bytes(q.i)) : new Uint16Array(bytes(q.i)), 1));
}

export async function buildCars(scene, list) {
  const data = await Promise.all([0, 1, 2, 4].map((n) => files[`./avto/avto${n}.json`]())), D = { 0: data[0], 1: data[1], 2: data[2], 4: data[3] }, loader = new T.TextureLoader(), tex = {}, mats = {}, o = new T.Object3D();
  const map = (id, k) => (tex[id + k] ??= (() => { const t = loader.load(urls[`./avto/avto${id}-${k}.webp`]); t.flipY = false; t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; })());
  const models = SPLIT.map((id, m) => {
    const n = list.filter((c) => c.m === m).length, tint = m === 3 ? [92, 95, 100] : null; let low = 0;
    const part = (set, far) => Object.entries(D[id][set]).map(([key, q]) => {
      const [k, t] = key.split('|'); low = Math.min(low, q.lo[1]); const mat = k === 'glass' ? glass : (mats[t ? id + key : k] ??= P({ ...LOOK[k], map: t ? map(id, t) : null }));
      const x = new T.InstancedMesh(geo(q, tint && k === 'paint' && !t ? tint : null), mat, Math.max(1, n)); x.castShadow = far; x.receiveShadow = true; x.frustumCulled = false; scene.add(x); return x;
    });
    const near = part('near', false), far = part('far', true); return { near, far, low };
  });
  // yaqin nusxa soyasini ham yengil shakl beradi: u faqat soya xaritasiga chiziladi
  const shade = models.map((m, k) => m.far.map((f) => { const s = new T.InstancedMesh(f.geometry, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), f.instanceMatrix.count); s.castShadow = true; s.frustumCulled = false; scene.add(s); f.castShadow = false; return s; }));
  return {
    /** old va orqa chiroqlar o'rni: [oldi, orqasi, yarim eni] */
    ends: SPLIT.map((id) => { const q = Object.values(D[id].near), lo = (k) => Math.min(...q.map((x) => x.lo[k])), hi = (k) => Math.max(...q.map((x) => x.lo[k] + x.s[k])); return [hi(0), lo(0), Math.min(0.95, (hi(2) - lo(2)) / 2)]; }),
    update(cam) {
      const a = SPLIT.map(() => 0), b = SPLIT.map(() => 0), s = SPLIT.map(() => 0);
      for (const c of list) {
        const m = models[c.m]; o.position.set(c.x, c.y - m.low, c.z); o.rotation.set(0, c.a, 0); o.updateMatrix(); const d = cam ? Math.hypot(cam.position.x - c.x, cam.position.y, cam.position.z - c.z) : 1e3;
        if (d < NEAR) { const i = a[c.m]++; for (const x of m.near) x.setMatrixAt(i, o.matrix); } else { const i = b[c.m]++; for (const x of m.far) x.setMatrixAt(i, o.matrix); }
        const i = s[c.m]++; for (const x of shade[c.m]) x.setMatrixAt(i, o.matrix);
      }
      models.forEach((m, k) => { for (const [set, n] of [[m.near, a[k]], [m.far, b[k]], [shade[k], s[k]]]) for (const x of set) { x.count = n; x.visible = n > 0; x.instanceMatrix.needsUpdate = true; } });
    },
  };
}
