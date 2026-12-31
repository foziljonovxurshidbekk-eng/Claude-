// ATROF: real binolar va ko'chalar (Overture Maps / OpenStreetMap), sodda shaklda. Ma'lumotni tools/atrof.py tayyorlaydi
import * as T from 'three';
import { M, canvasTex } from './kit.js';
import { geo, faceted } from './tex.js';
import { ground, patch } from './nature.js';
import { HAZE, hazeDist } from './light.js';

const WALLS = ['#e9e2d3', '#dcd2bf', '#efe9de', '#d8cdbb', '#e4d9c4', '#cfc6b8', '#e8dccb'], ROOFS = ['#8d8a84', '#9a9790', '#7d5a48', '#8c6552', '#6f7a80', '#a39c90', '#74685e', '#5f6f7c'];
let rs = 11; const R = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
/** 12 x 12 m bo'lak: 4 x 4 deraza. lit: tunda yonadigan derazalar. */
const facade = (lit) => { rs = 5; return canvasTex(512, (g, s) => { g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, s, s); const k = s / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const on = R() > 0.62; if (lit && !on) continue; const x = i * k + k * 0.27, y = j * k + k * 0.22, w = k * 0.46, h = k * 0.48; if (!lit) { g.fillStyle = '#f7f7f5'; g.fillRect(x - 4, y - 4, w + 8, h + 8); } g.fillStyle = lit ? ['#ffcf8a', '#ffe0b0', '#ffc070'][(i + j) % 3] : '#4b565e'; g.fillRect(x, y, w, h); if (!lit) { g.fillStyle = '#f7f7f5'; g.fillRect(x + w / 2 - 2, y, 4, h); } } }, 1); };
const wall = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: facade(false), emissive: '#ffffff', emissiveMap: facade(true), emissiveIntensity: 0 });
patch(wall, `{ float s=nf(vec2(vW.x+vW.z,vW.y*.35)*.9); diffuseColor.rgb*=mix(.62,1.,smoothstep(0.,1.1,vW.y+s*.5-.15))*(.8+.3*s)*(.9+.2*nf(vW.xz*.05)); }`); // devor etagi va yomg'ir izlari
const roof = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: T.DoubleSide }), over = { polygonOffset: true, polygonOffsetFactor: -1 };
const yard = ground(0.42, ['.96', '.98', '.92'], { ...over, polygonOffsetUnits: -8 }), road = M.asphalt.clone(), rail = new T.MeshStandardMaterial({ color: '#6f675f', roughness: 1, ...over, polygonOffsetUnits: -12 });
Object.assign(road, over, { polygonOffsetUnits: -16 });
export const townMats = [roof, road];

export async function buildTown(scene) {
  const [D, F] = (await Promise.all([import('./maket/atrof.json'), import('./maket/toldirish.json')])).map((m) => m.default), root = new T.Group(), cells = new Map(), col = new T.Color(); scene.add(root);
  for (const [k, m] of [['hovli', yard], ['temir', rail], ['yol', road]]) if (D[k]) { const q = new T.Mesh(faceted(geo(D[k])), m); q.receiveShadow = true; root.add(q); }
  const lot = F.hovli.flatMap((q) => [0, 1, 2, 0, 2, 3].flatMap((i) => [q[i * 2] / 10, 0.118, q[i * 2 + 1] / 10])), lg = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(lot, 3)).setIndex(lot.slice(0, lot.length / 3).map((_, i) => i)); { const q = new T.Mesh(faceted(lg), yard); q.receiveShadow = true; root.add(q); } // bo'sh joylardagi shartli hovlilar
  const END = HAZE.to + 15, far = []; // tuman ortidagi narsa umuman chizilmaydi; tunda uzoq derazalardan faqat nur nuqtasi qoladi
  for (const [h10, flag, ...q] of [...D.bino, ...F.bino]) {
    if (hazeDist(q[0] / 10, q[1] / 10) > END) { if (h10 > 26 && far.length < 5400) far.push(q[0] / 10, 1.6 + (h10 > 60 ? R() * h10 / 14 : 0), q[1] / 10); continue; }
    const hip = flag % 2, own = flag >> 1; // own: suratda ko'ringan tom rangi
    const n = q.length / 2, P = Array.from({ length: n }, (_, i) => [q[i * 2] / 10, q[i * 2 + 1] / 10]), h = h10 / 10, key = `${Math.floor(P[0][0] / 170)},${Math.floor(P[0][1] / 170)}`;
    if (!cells.has(key)) cells.set(key, { w: [], wu: [], wc: [], r: [], rc: [] }); const c = cells.get(key), blind = h < 2.6, u0 = Math.floor(R() * 4) * 0.25, v0 = Math.floor(R() * 4) * 0.25;
    const wc = col.set(WALLS[Math.floor(R() * WALLS.length)]).toArray(), rc = col.set(own ? ['#b5413c', '#c9838a', '#d8d3c8'][own - 1] : ROOFS[Math.floor(R() * ROOFS.length)]).toArray();
    P.forEach(([x, z], i) => { // devor: derazalar soni devor uzunligiga yaxlitlanadi
      const [X, Z] = P[(i + 1) % n], L = Math.hypot(X - x, Z - z), a = blind ? 0 : Math.round(L / 3) / 4, b = blind ? 0 : Math.max(1, Math.floor(h / 3)) / 4, s = a ? 1 : 0;
      c.w.push(x, 0, z, x, h, z, X, 0, Z, X, 0, Z, x, h, z, X, h, Z); c.wu.push(...[0, 0, 0, b, a, 0, a, 0, 0, b, a, b].map((v, k) => (s ? v : 0) + (k % 2 ? v0 : u0))); for (let k = 0; k < 6; k++) c.wc.push(...wc);
    });
    const tri = (...p) => { for (const v of p) { c.r.push(...v); c.rc.push(...rc); } };
    if (hip) { // to'rt nishab: uzun o'q bo'ylab qirra
      const l = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), o = l(P[0], P[1]) >= l(P[1], P[2]) ? 0 : 1, A = [0, 1, 2, 3].map((i) => P[(i + o) % 4]), mx = (A[0][0] + A[2][0]) / 2, mz = (A[0][1] + A[2][1]) / 2, W = l(A[1], A[2]), Ln = l(A[0], A[1]);
      const E = A.map(([x, z]) => { const d = Math.hypot(x - mx, z - mz), k = 1 + 0.55 / d; return [mx + (x - mx) * k, h - 0.05, mz + (z - mz) * k]; }), y = h + W * 0.26, f = Math.max(0.02, 1 - W / Ln) / 2, dx = (A[1][0] - A[0][0]) * f, dz = (A[1][1] - A[0][1]) * f, r0 = [mx - dx, y, mz - dz], r1 = [mx + dx, y, mz + dz];
      tri(E[0], E[1], r1); tri(E[0], r1, r0); tri(E[2], E[3], r0); tri(E[2], r0, r1); tri(E[1], E[2], r1); tri(E[3], E[0], r0);
    } else for (const t of T.ShapeUtils.triangulateShape(P.map(([x, z]) => new T.Vector2(x, z)), [])) tri(...t.map((i) => [P[i][0], h, P[i][1]]));
  }
  const mesh = (p, c, m, uv) => { const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(p, 3)).setAttribute('color', new T.Float32BufferAttribute(c, 3)).setAttribute('uv', new T.Float32BufferAttribute(uv ?? new Float32Array((p.length / 3) * 2), 2)); g.computeVertexNormals(); const q = new T.Mesh(g, m); g.computeBoundingSphere(); q.receiveShadow = true; q.castShadow = true; root.add(q); };
  patch(roof, `{ float u=dot(vW.xz,normalize(vec2(.8,.6))), w=fwidth(u); diffuseColor.rgb*=1.-.22*(1.-smoothstep(.05,.3,w))*smoothstep(.25,.0,abs(fract(u*2.2)-.5)); float s=nf(vW.xz*.35); diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.62)*(.66+.55*s); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.29,.22),smoothstep(.56,.8,nf(vW.xz*.8+30.))*.4*(1.-snowU)); }`);
  const base = roof.onBeforeCompile; roof.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif (dot((viewMatrix*vec4(0.,1.,0.,0.)).xyz,normal)<0.) normal=-normal;'); };
  for (const c of cells.values()) { mesh(c.w, c.wc, wall, c.wu); mesh(c.r, c.rc, roof); }
  // Ko'priklar: soy ustida yon devori bor
  const bp = []; for (const p of D.kuprik) p.slice(1).forEach(([X, Z], i) => { const [x, z] = p[i]; if (Math.abs(Z - z) < 1) return; bp.push(x, -0.9, z, x, 0.95, z, X, -0.9, Z, X, -0.9, Z, x, 0.95, z, X, 0.95, Z); });
  if (bp.length) { const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(bp, 3)); g.computeVertexNormals(); root.add(new T.Mesh(g, new T.MeshStandardMaterial({ color: '#b9b5ac', side: T.DoubleSide }))); }
  const dot = canvasTex(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.18, '#c98'); r.addColorStop(0.5, '#321'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
  const stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(far, 3)), new T.PointsMaterial({ map: dot, color: '#ffc88a', size: 9, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); stars.visible = false; root.add(stars);
  const kind = (i) => `Daraxt${i % 4}`, trees = [...D.daraxt.map(([x, z, k], i) => [kind(i), x, z, k * 0.92]), ...F.daraxt.map(([x, z, k, s]) => [kind(s), x, z, k])].filter(([, x, z]) => hazeDist(x, z) < HAZE.to - 12);
  return { trees, terak: D.terak.filter((t) => hazeDist(t[0] + 175, t[2]) < HAZE.to - 20), setNight(n) { wall.emissiveIntensity = 0.42 * n; stars.visible = n > 0.6; stars.material.opacity = (n - 0.6) * 1.1; } };
}
