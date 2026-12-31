// ODAMLAR: Microsoft Rocketbox modellari (MIT). Skelet harakati oldindan hisoblangan, uni videokarta bajaradi.
import * as T from 'three';
import { roomLit } from './kit.js';
const files = import.meta.glob('./odam/*.json', { import: 'default' }), urls = import.meta.glob('./odam/*.webp', { eager: true, query: '?url', import: 'default' });
export const ADULTS = ['Male_Adult_02', 'Female_Adult_09', 'Male_Adult_08', 'Female_Adult_06', 'Male_Adult_14', 'Female_Adult_14', 'Male_Adult_07', 'Female_Adult_05'], KIDS = ['Male_Child_01', 'Female_Child_02', 'Female_Child_01'];
const NAMES = [...ADULTS, ...KIDS], BONES = 22, MAX = 24, FAR = 150;
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
const HEAD = `#include <common>
  attribute vec4 bi, bw; attribute vec3 an; uniform sampler2D pose;
  mat4 bone(float b, float y){ int x=int(b+.5)*3, r=int(y+.5); return transpose(mat4(texelFetch(pose,ivec2(x,r),0),texelFetch(pose,ivec2(x+1,r),0),texelFetch(pose,ivec2(x+2,r),0),vec4(0.,0.,0.,1.))); }
  mat4 posed(float y){ return bone(bi.x,y)*bw.x+bone(bi.y,y)*bw.y+bone(bi.z,y)*bw.z+bone(bi.w,y)*bw.w; }
  mat4 skin(){ float f=an.z*an.y, a=floor(f); return posed(an.x+mod(a,an.y))*(1.-fract(f))+posed(an.x+mod(a+1.,an.y))*fract(f); }`;
function skinned(mat, pose) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r); sh.uniforms.pose = { value: pose };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', HEAD).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = mat3(skin()) * objectNormal;').replace('#include <begin_vertex>', 'vec3 transformed = (skin() * vec4(position, 1.)).xyz;').replace('modelMatrix * vec4(transformed', 'modelMatrix * instanceMatrix * vec4(transformed');
  };
  const key = mat.customProgramCacheKey(); mat.customProgramCacheKey = () => `odam${mat.type}${key.length}`; return mat;
}

/** people: [{ who, clip: 'walk'|'idle', phase, x, y, z, a, k, on }] */
export async function buildCrowd(scene, people) {
  const loader = new T.TextureLoader(), o = new T.Object3D(), fr = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(), v = new T.Vector3();
  const models = await Promise.all(NAMES.map(async (name) => {
    const d = await files[`./odam/${name}.json`](), W = BONES * 3, rows = d.anim.walk.n + d.anim.idle.n, m = new Float32Array(W * 4 * rows); m.set(new Float32Array(bytes(d.anim.walk.m))); m.set(new Float32Array(bytes(d.anim.idle.m)), d.anim.walk.n * W * 4);
    const pose = new T.DataTexture(m, W, rows, T.RGBAFormat, T.FloatType); pose.needsUpdate = true;
    const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(bytes(d.p)), 3)).setAttribute('normal', new T.BufferAttribute(new Int8Array(bytes(d.n)), 3, true)).setAttribute('uv', new T.BufferAttribute(new Float32Array(bytes(d.uv)), 2)).setAttribute('bi', new T.BufferAttribute(new Uint8Array(bytes(d.b)), 4)).setAttribute('bw', new T.BufferAttribute(new Uint8Array(bytes(d.w)), 4, true));
    const an = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3), mx = new T.InstancedBufferAttribute(new Float32Array(MAX * 16), 16);
    const parts = Object.entries(d.parts).map(([k, idx]) => {
      const gg = new T.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) gg.setAttribute(n, a); gg.setAttribute('an', an); gg.setIndex(new T.BufferAttribute(new Uint16Array(bytes(idx)), 1));
      const t = loader.load(urls[`./odam/${name}-${k}.webp`]); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const cut = k === 'opacity' ? { alphaTest: 0.35, side: T.DoubleSide } : {};
      const mesh = new T.InstancedMesh(gg, skinned(roomLit(new T.MeshStandardMaterial({ map: t, roughness: k === 'head' ? 0.6 : 0.85, ...cut })), pose), MAX); mesh.instanceMatrix = mx; mesh.customDepthMaterial = skinned(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: k === 'opacity' ? t : null, ...cut }), pose);
      mesh.castShadow = mesh.receiveShadow = mesh.userData.mover = true; mesh.frustumCulled = false; mesh.onBeforeShadow = () => { mesh.count = mesh.userData.all ?? 0; }; mesh.onBeforeRender = () => { mesh.count = mesh.userData.seen ?? 0; }; scene.add(mesh); return mesh;
    });
    return { d, an, mx, parts, stride: { walk: d.anim.walk.dist, dur: d.anim.walk.dur, idle: d.anim.idle.dur } };
  }));
  return {
    /** qadam: s metr yurilganda oyoq shunga yarasha siljiydi, sirpanmaydi */
    stride: (who) => models[NAMES.indexOf(who)].stride,
    update(cam) {
      if (cam) { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
      const cnt = models.map(() => 0), seen = models.map(() => 0); for (const p of people) p.inView = !cam || fr.intersectsSphere(ball.set(v.set(p.x, p.y + 0.9, p.z), 1.3));
      for (const first of [true, false]) for (const p of people) { // avval kadrdagilar, keyin faqat soyasi kerak bo'lganlar
        if (p.inView !== first || !p.on || (cam && Math.hypot(cam.position.x - p.x, cam.position.y - p.y, cam.position.z - p.z) > FAR)) continue; if (cam && !fr.intersectsSphere(ball.set(v.set(p.x, p.y + 1, p.z), 6))) continue; // soyasi kadrga tushishi mumkin: 6 m zaxira
        const i = (p.i ??= NAMES.indexOf(p.who)), m = models[i], n = cnt[i]; if (n >= MAX) continue; cnt[i]++; if (first) seen[i]++;
        o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.a, 0); o.scale.setScalar(p.k ?? 1); o.updateMatrix(); m.mx.array.set(o.matrix.elements, n * 16);
        const w = p.clip === 'walk', A = m.d.anim, ph = w ? ((p.phase % 1) + 1) % 1 : Math.abs((p.phase % 2) - 1) * 0.97; m.an.setXYZ(n, w ? 0 : A.walk.n, w ? A.walk.n : A.idle.n, ph);
      }
      models.forEach((m, i) => { m.mx.needsUpdate = m.an.needsUpdate = true; for (const x of m.parts) { x.count = x.userData.all = cnt[i]; x.userData.seen = seen[i]; x.visible = cnt[i] > 0; } });
    },
  };
}
