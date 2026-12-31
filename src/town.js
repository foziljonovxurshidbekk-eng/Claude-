// ATROF: real binolar va ko'chalar (Overture Maps / OpenStreetMap), sodda shaklda. Ma'lumotni tools/atrof.py tayyorlaydi
import * as T from 'three';
import { M, canvasTex } from './kit.js';
import { geo, faceted } from './tex.js';
import { ground, patch } from './nature.js';
import { HAZE, hazeDist } from './light.js';

const WALLS = ['#e9e2d3', '#dcd2bf', '#efe9de', '#d8cdbb', '#e4d9c4', '#cfc6b8', '#e8dccb', '#94705f', '#a3826c'], ROOFS = ['#8d8a84', '#9a9790', '#7d5a48', '#8c6552', '#6f7a80', '#a39c90', '#74685e', '#5f6f7c'];
let rs = 11; const R = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
/** 12 x 12 m bo'lak: 4 x 4 deraza. lit: tunda yonadigan derazalar, bump: relyef. Deraza o'yig'i, tokcha va suvoq dog'lari bor: kunduzi devor yalang'och ko'rinmaydi. */
const facade = (kind) => { rs = 5; const lit = kind === 'lit', bump = kind === 'bump', Q = Array.from({ length: 16 }, () => ({ on: R() > 0.62, a: R(), b: R(), c: R() })); return canvasTex(1024, (g, s) => {
  const k = s / 4, fill = (c, ...r) => { g.fillStyle = c; g.fillRect(...r); }; fill(lit ? '#000' : bump ? '#999' : '#f4f3f0', 0, 0, s, s); rs = 77;
  if (!lit) for (let i = 0; i < 2600; i++) { const r = 2 + R() * R() * 46, x = R() * s, y = R() * s; g.fillStyle = R() > 0.42 ? `rgba(70,58,44,${bump ? 0.05 : 0.035})` : `rgba(255,255,255,${bump ? 0.06 : 0.07})`; for (const [a, b] of [[0, 0], [x > s / 2 ? -s : s, 0], [0, y > s / 2 ? -s : s]]) { g.beginPath(); g.ellipse(x + a, y + b, r, r * (0.4 + R() * 0.8), R() * 3, 0, 7); g.fill(); } }
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const q = Q[i * 4 + j]; if (lit && !q.on) continue; const x = i * k + k * 0.27, y = j * k + k * 0.22, w = k * 0.46, h = k * 0.48;
    if (lit) { fill(['#ffcf8a', '#ffe0b0', '#ffc070'][(i + j) % 3], x, y, w, h); fill('#000', x + w / 2 - 4, y, 8, h); continue; }
    if (bump) { fill('#fff', x - 14, y + h + 6, w + 28, 12); fill('#444', x - 5, y - 6, w + 10, h + 10); fill('#777', x, y, w, h); continue; }
    for (const e of [0.06, 0.5, 0.9]) { const X = x + w * (e + q.a * 0.06), l = k * (0.12 + 0.2 * q.b), d = g.createLinearGradient(0, y + h + 16, 0, y + h + 16 + l); d.addColorStop(0, 'rgba(72,58,42,.34)'); d.addColorStop(1, 'rgba(72,58,42,0)'); g.fillStyle = d; g.fillRect(X, y + h + 16, 7 + q.c * 12, l); } // tokcha tagidan oqqan izlar
    fill('rgba(20,18,16,.3)', x - 8, y + h + 16, w + 20, 9); fill('#23262a', x - 7, y - 8, w + 14, h + 12); fill('#eceae4', x - 3, y + 2, w + 6, h + 2); // o'yiq soyasi va rom
    const d = g.createLinearGradient(x, y, x + w * 0.5, y + h); d.addColorStop(0, '#10171d'); d.addColorStop(0.55, '#26323a'); d.addColorStop(1, '#5d6d77'); g.fillStyle = d; g.fillRect(x + 5, y + 9, w - 10, h - 13);
    if (q.a > 0.55) { fill('rgba(214,204,186,.5)', x + 5, y + 9, (w - 10) * (0.18 + 0.2 * q.b), h - 13); fill('rgba(214,204,186,.42)', x + w - 5 - w * 0.2, y + 9, w * 0.2, h - 13); } // parda
    fill('#eceae4', x + w / 2 - 5, y + 4, 10, h - 4); if (q.c > 0.5) fill('#eceae4', x + w / 2, y + h * 0.3, w / 2, 7); fill('rgba(8,10,12,.55)', x - 3, y + 1, w + 6, 9); fill('#d9d5cb', x - 12, y + h + 5, w + 24, 11); // yuqori soya va tokcha
    if (q.b > 0.72) { const X = x + w + k * 0.06, Y = y + h * 0.62; fill('rgba(20,18,16,.35)', X + 5, Y + 8, k * 0.2, k * 0.17); fill('#e6e6e2', X, Y, k * 0.2, k * 0.15); g.fillStyle = '#5b6065'; g.beginPath(); g.arc(X + k * 0.075, Y + k * 0.075, k * 0.055, 0, 7); g.fill(); } // konditsioner
  } }, 1); };
const wall = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: facade('kun'), bumpMap: Object.assign(facade('bump'), { colorSpace: T.NoColorSpace }), bumpScale: 3, emissive: '#ffffff', emissiveMap: facade('lit'), emissiveIntensity: 0 });
patch(wall, `{ vec2 m=vMapUv*12.; float s=nf(vec2(vW.x+vW.z,vW.y*.35)*.9), b=nf(vec2(vW.x-vW.z,vW.y)*3.1);
  if(vColor.r<.5){ vec2 q=m/vec2(.26,.085); q.x+=.5*mod(floor(q.y),2.); vec2 e=abs(fract(q)-.5), w=fwidth(q); float line=max(smoothstep(.5-.05-w.x,.5,e.x),smoothstep(.5-.13-w.y,.5,e.y)); float glass=step(.4,dot(texture2D(map,vMapUv).rgb,vec3(.33))); diffuseColor.rgb*=mix(1.,mix(.86+.34*nn(floor(q)*1.7),1.5,line),glass*(1.-smoothstep(.35,1.1,max(w.x,w.y)))); } // g'isht
  diffuseColor.rgb*=mix(.42,1.,smoothstep(0.,1.3,vW.y+s*.7-.25))*(.66+.52*s)*(.86+.26*b)*(.86+.3*nf(vW.xz*.05)); }`); // devor etagi, yomg'ir izlari, suvoq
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
  patch(roof, `{ vec3 wn=(vec4(normalize(vNormal),0.)*viewMatrix).xyz; float slope=length(wn.xz), s=nf(vW.xz*.35), g=nf(vW.xz*2.3);
    diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.6,.1))),diffuseColor.rgb,.8)*(.4+.95*s)*(.84+.3*g);
    if(slope>.05){ vec2 ax=vec2(-wn.z,wn.x)/slope, dn=wn.xz/slope; float u=dot(vW.xz,ax), v=dot(vW.xz,dn), w=fwidth(u); // tunuka: to'lqin, choklar, har varaq o'z rangida
      diffuseColor.rgb*=1.-.34*(1.-smoothstep(.04,.2,w))*(.5+.5*cos(u*31.4)); vec2 c=vec2(u/1.1,v/2.4); diffuseColor.rgb*=.8+.36*nn(floor(c)*3.7+9.); vec2 e=abs(fract(c)-.5), cw=fwidth(c); diffuseColor.rgb*=1.-.42*max(smoothstep(.47-cw.x,.5,e.x),smoothstep(.485-cw.y,.5,e.y))*(1.-smoothstep(.25,.7,max(cw.x,cw.y))); }
    else { float r=abs(fract(vW.x*.5)-.5); diffuseColor.rgb*=(1.-.3*smoothstep(.46-fwidth(vW.x),.5,r))*mix(1.,.6,smoothstep(.55,.75,nf(vW.xz*.12+7.))); } // tekis tom: ruberoid choki va dog'lar
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.17,.11),smoothstep(.54,.78,nf(vW.xz*.8+30.))*.55*(1.-snowU)); }`);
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
