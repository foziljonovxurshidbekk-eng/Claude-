// Jonli harakat: piyodalar, maydonchadagi bolalar, yo'ldagi mashinalar
import * as T from 'three';
import { BLOCKS } from './data.js';

const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const std = (color = '#fff', o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const o = new T.Object3D(), root = new T.Object3D(), m4 = new T.Matrix4();
// Piyoda yo'laklari: [z, qancha chetga chiqishi, x dan, x gacha]
const WALKS = [[11.3, 0.25, -205, 205], [-9.9, 0.6, -205, 205], [51.7, 0.8, -230, 215]];
// Yo'l bo'laklari: [z, yo'nalish, tezlik]; o'ng tomondan yuriladi
const LANES = [[-21.9, 1, 9.5], [-27.2, -1, 8.5], [48.9, 1, 5], [47, -1, 4.5]];
const EDGE = 300;

export function buildLife(scene, site) {
  const inst = (geo, n, mat = std()) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const put = (mesh, i, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, m4.multiplyMatrices(root.matrix, o.matrix)); };

  const people = [];
  for (let i = 0; i < 66; i++) { const [z, d, a, b] = WALKS[i % 3]; people.push({ x: R(a, b), z: z + R(-d, d), a, b, dir: pick([-1, 1]), v: R(0.9, 1.5), k: R(0.94, 1.05), pause: 0, ph: R(0, 6) }); }
  for (const b of BLOCKS) for (let i = 0; i < 7; i++) { const c = [b.x - 8, 23]; people.push({ kid: true, c, x: c[0] + R(-7, 7), z: c[1] + R(-4, 5), tx: c[0], tz: c[1], a: 0, v: R(1.6, 3), k: R(0.6, 0.72), pause: R(0, 2), ph: R(0, 6) }); }
  const N = people.length;
  const torso = inst(new T.CapsuleGeometry(0.17, 0.4, 4, 10), N), head = inst(new T.SphereGeometry(0.115, 14, 10), N), hair = inst(new T.SphereGeometry(0.124, 14, 8, 0, 6.3, 0, 1.5), N);
  const legs = inst(new T.CapsuleGeometry(0.065, 0.62, 3, 8).translate(0, -0.37, 0), N * 2), arms = inst(new T.CapsuleGeometry(0.045, 0.46, 3, 8).translate(0, -0.25, 0), N * 2);
  const col = new T.Color();
  people.forEach((p, i) => {
    const top = p.kid ? pick(['#e05a47', '#f0b52f', '#3f8fc4', '#66a85c', '#d774a0']) : pick(['#3d4a5c', '#8a5a44', '#d8d2c4', '#5d7a6b', '#7a3f45', '#b9a27f']);
    torso.setColorAt(i, col.set(top)); arms.setColorAt(i * 2, col); arms.setColorAt(i * 2 + 1, col);
    head.setColorAt(i, col.set(pick(['#d9ab88', '#c99572', '#e2b896']))); hair.setColorAt(i, col.set(pick(['#2a211c', '#3c2c22', '#17151a'])));
    col.set(pick(['#2d3440', '#4b4a47', '#5a6880'])); legs.setColorAt(i * 2, col); legs.setColorAt(i * 2 + 1, col);
  });

  // Yo'ldagi mashinalar: maketdagi modellarning o'zi
  const cars = []; LANES.forEach(([z, dir, v], l) => { const n = l < 2 ? 7 : 2; for (let i = 0; i < n; i++) cars.push({ z, dir, v: v * R(0.97, 1.03), x: -EDGE + ((i + R(0.1, 0.8)) * 2 * EDGE) / n, m: (i * 2 + l) % 5, y: 0.02 }); });
  const models = site.cars.map((parts, k) => { const n = cars.filter((c) => c.m === k).length; return parts.map(([g, m]) => inst(g, n, m)); });
  const headM = std('#fff', { emissive: '#fff3d6', emissiveIntensity: 0 }), tailM = std('#a22', { emissive: '#ff2a1a', emissiveIntensity: 0 });
  const heads = inst(new T.BoxGeometry(0.05, 0.1, 0.28), cars.length * 2, headM), tails = inst(new T.BoxGeometry(0.05, 0.1, 0.28), cars.length * 2, tailM); heads.visible = tails.visible = false;

  const all = [torso, head, hair, legs, arms, heads, tails, ...models.flat()];
  let t = 0;
  return {
    outdoor: 1, setNight(k) { headM.emissiveIntensity = 5 * k; tailM.emissiveIntensity = 2.5 * k; heads.visible = tails.visible = k > 0.1; },
    update(dt) {
      t += dt;
      people.forEach((p, i) => {
        const hidden = p.kid && this.outdoor < 0.5; let walk = 0;
        if (p.pause > 0) p.pause -= dt;
        else if (p.kid) {
          const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
          if (d < 0.3) { p.tx = p.c[0] + R(-7, 7); p.tz = p.c[1] + R(-4, 5); if (Math.random() < 0.35) p.pause = R(0.5, 3); }
          else { const want = Math.atan2(dx, dz); p.a += Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)) * Math.min(1, dt * 7); p.x += (dx / d) * p.v * dt; p.z += (dz / d) * p.v * dt; walk = 1.1; }
        } else { p.x += p.dir * p.v * dt; if (p.x < p.a || p.x > p.b) p.dir = p.x < p.a ? 1 : -1; walk = 0.6; if (Math.random() < dt * 0.02) p.pause = R(2, 7); }
        root.position.set(p.x, p.kid ? 0.2 : 0.12, p.z); root.rotation.set(0, p.kid ? p.a : (p.dir * Math.PI) / 2, 0); root.scale.setScalar(hidden ? 0 : p.k); root.updateMatrix();
        const sw = Math.sin(t * p.v * 5.2 + p.ph) * walk;
        put(torso, i, 0, 1.14, 0, 0, 1, 1, 0.75); put(head, i, 0, 1.6, 0); put(hair, i, 0, 1.62, -0.01, -0.25);
        put(legs, i * 2, 0.09, 0.82, 0, sw); put(legs, i * 2 + 1, -0.09, 0.82, 0, -sw); put(arms, i * 2, 0.22, 1.36, 0, -sw * 0.8); put(arms, i * 2 + 1, -0.22, 1.36, 0, sw * 0.8);
      });
      root.scale.setScalar(1); const cnt = [0, 0, 0, 0, 0];
      cars.forEach((c, i) => {
        c.x += c.dir * c.v * dt; if (Math.abs(c.x) > EDGE) c.x = -c.dir * EDGE;
        root.position.set(c.x, c.y, c.z); root.rotation.set(0, c.dir > 0 ? 0 : Math.PI, 0); root.updateMatrix(); const k = cnt[c.m]++; for (const m of models[c.m]) m.setMatrixAt(k, root.matrix);
        [-0.68, 0.68].forEach((z, j) => { put(heads, i * 2 + j, 2.12, 0.66, z); put(tails, i * 2 + j, -2.16, 0.8, z); });
      });
      for (const m of all) m.instanceMatrix.needsUpdate = true;
    },
  };
}
