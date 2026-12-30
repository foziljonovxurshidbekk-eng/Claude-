// Jonli harakat: piyodalar, bolalar, mashinalar
import * as T from 'three';
import { LOOPS } from './site.js';

const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
const std = (color = '#fff', o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.75, ...o });
const o = new T.Object3D(), root = new T.Object3D(), m4 = new T.Matrix4();

/** To'g'ri to'rtburchak halqada s masofadagi nuqta va yo'nalish (burchaklari yumaloq). */
export function onLoop([hx, hz], r, s) {
  const a = 2 * (hx - r), b = 2 * (hz - r), q = (Math.PI / 2) * r, L = 2 * (a + b) + 4 * q;
  s = ((s % L) + L) % L;
  const arcs = [[-hx + r, -hz, 0, a], [hx, -hz + r, 1, b], [hx - r, hz, 2, a], [-hx, hz - r, 3, b]];
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], cs = [[hx - r, -hz + r], [hx - r, hz - r], [-hx + r, hz - r], [-hx + r, -hz + r]];
  for (let i = 0; i < 4; i++) {
    const [x, z, , len] = arcs[i], d = dirs[i];
    if (s < len) return { x: x + d[0] * s, z: z + d[1] * s, a: Math.atan2(d[0], d[1]) };
    s -= len;
    if (s < q) { const t = -Math.PI / 2 + (i * Math.PI) / 2 + s / r, c = cs[i]; return { x: c[0] + Math.cos(t) * r, z: c[1] + Math.sin(t) * r, a: Math.atan2(-Math.sin(t), Math.cos(t)) }; }
    s -= q;
  }
  return { x: 0, z: 0, a: 0 };
}

export function buildLife(scene, site) {
  const inst = (geo, n, mat = std()) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const put = (mesh, i, x, y, z, rx = 0, sx = 1, sy = 1, sz = 1) => { o.position.set(x, y, z); o.rotation.set(rx, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix(); mesh.setMatrixAt(i, m4.multiplyMatrices(root.matrix, o.matrix)); };

  // --- odamlar
  const people = [];
  for (let i = 0; i < 34; i++) { const loop = i < 18 ? 'yard' : 'walk'; people.push({ loop, s: R(0, 260), dir: pick([-1, 1]), v: R(0.9, 1.5), off: R(-1.3, 1.3), k: R(0.94, 1.05), pause: 0, ph: R(0, 6) }); }
  for (let i = 0; i < 12; i++) people.push({ kid: true, x: R(-9, 9), z: R(-1, 9), tx: 0, tz: 0, a: 0, v: R(1.6, 3), k: R(0.6, 0.72), pause: R(0, 2), ph: R(0, 6) });
  for (const x of site.swing.x) people.push({ kid: true, swing: x, k: 0.62, ph: R(0, 6) });
  const N = people.length;
  const torso = inst(new T.CapsuleGeometry(0.17, 0.4, 4, 10), N), head = inst(new T.SphereGeometry(0.115, 14, 10), N), hair = inst(new T.SphereGeometry(0.124, 14, 8, 0, 6.3, 0, 1.5), N);
  const limb = new T.CapsuleGeometry(0.065, 0.62, 3, 8).translate(0, -0.37, 0), arm = new T.CapsuleGeometry(0.045, 0.46, 3, 8).translate(0, -0.25, 0);
  const legs = inst(limb, N * 2), arms = inst(arm, N * 2);
  const seats = inst(new T.BoxGeometry(0.5, 0.05, 0.25), 2, std('#d9583f')), ropes = inst(new T.CylinderGeometry(0.012, 0.012, 1, 4), 4, std('#444'));
  const col = new T.Color();
  people.forEach((p, i) => {
    const top = p.kid ? pick(['#e05a47', '#f0b52f', '#3f8fc4', '#66a85c', '#d774a0']) : pick(['#3d4a5c', '#8a5a44', '#d8d2c4', '#5d7a6b', '#7a3f45', '#b9a27f']);
    torso.setColorAt(i, col.set(top)); arms.setColorAt(i * 2, col); arms.setColorAt(i * 2 + 1, col);
    head.setColorAt(i, col.set(pick(['#d9ab88', '#c99572', '#e2b896']))); hair.setColorAt(i, col.set(pick(['#2a211c', '#3c2c22', '#17151a'])));
    col.set(pick(['#2d3440', '#4b4a47', '#5a6880'])); legs.setColorAt(i * 2, col); legs.setColorAt(i * 2 + 1, col);
  });

  // --- mashinalar
  const cars = []; const W = 14;
  for (let i = 0; i < W; i++) { const dir = i % 2 ? 1 : -1; cars.push({ dir, s: (i >> 1) * 66 + R(0, 20), v: 7.5 + (i % 2) * 1.5 }); }
  const body = inst(new T.BoxGeometry(1.8, 0.62, 4.3), W, std('#fff', { roughness: 0.25, metalness: 0.4 })), cabin = inst(new T.BoxGeometry(1.55, 0.55, 2.2), W, std('#20282d', { roughness: 0.1, metalness: 0.5 })), roof = inst(new T.BoxGeometry(1.5, 0.06, 1.7), W, std('#fff', { roughness: 0.25, metalness: 0.4 }));
  const wheel = inst(new T.CylinderGeometry(0.34, 0.34, 0.24, 16).rotateZ(Math.PI / 2), W * 4, std('#1b1c1e'));
  const headM = std('#fff', { emissive: '#fff3d6', emissiveIntensity: 0 }), tailM = std('#a22', { emissive: '#ff2a1a', emissiveIntensity: 0 });
  const heads = inst(new T.BoxGeometry(0.36, 0.14, 0.06), W * 2, headM), tails = inst(new T.BoxGeometry(0.36, 0.14, 0.06), W * 2, tailM);
  cars.forEach((c, i) => { col.set(pick(['#f2f2f0', '#f2f2f0', '#2b2f33', '#8d959b', '#7a2a2a', '#2f4f73'])); body.setColorAt(i, col); roof.setColorAt(i, col); });

  const all = [torso, head, hair, legs, arms, seats, ropes, body, cabin, roof, wheel, heads, tails];
  let t = 0;
  return {
    outdoor: 1, setNight(k) { headM.emissiveIntensity = 4 * k; tailM.emissiveIntensity = 2.5 * k; },
    update(dt) {
      t += dt;
      people.forEach((p, i) => {
        const hidden = p.kid && this.outdoor < 0.5; let walk = 0, lean = 0, y = 0.12, legBase = 0;
        if (p.swing !== undefined) {
          const an = Math.sin(t * 2 + p.ph) * 0.6, L = 1.9, x = p.swing, sy = site.swing.y - Math.cos(an) * L, sz = site.swing.z + Math.sin(an) * L, si = site.swing.x.indexOf(x);
          root.position.set(x, sy - 0.8 * p.k, sz); root.rotation.set(0, 0, 0); lean = -an * 0.5; legBase = -1.4;
          const mem = root.position.clone(); root.position.set(0, 0, 0); root.scale.setScalar(1); root.updateMatrix(); put(seats, si, x, sy, sz, -an);
          for (const k of [0, 1]) put(ropes, si * 2 + k, x + (k ? 0.24 : -0.24), (sy + site.swing.y) / 2, (sz + site.swing.z) / 2, -an, 1, L, 1);
          root.position.copy(mem);
        } else if (p.kid) {
          if (p.pause > 0) p.pause -= dt;
          else { const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d < 0.3) { do { p.tx = R(-10, 10); p.tz = R(-0.5, 10); } while (Math.hypot(p.tx, p.tz) > 10.5 || Math.hypot(p.tx - 5, p.tz - 4.5) < 2); if (Math.random() < 0.35) p.pause = R(0.5, 3); } else { const want = Math.atan2(dx, dz); p.a += Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)) * Math.min(1, dt * 7); p.x += (dx / d) * p.v * dt; p.z += (dz / d) * p.v * dt; walk = 1.1; } }
          root.position.set(p.x, y + 0.06, p.z); root.rotation.set(0, p.a, 0);
        } else {
          if (p.pause > 0) p.pause -= dt; else { p.s += p.dir * p.v * dt; walk = 0.6; if (Math.random() < dt * 0.02) p.pause = R(2, 7); }
          const h = LOOPS[p.loop], q = onLoop([h[0] + p.off, h[1] + p.off], 3, p.s); root.position.set(q.x, y, q.z); root.rotation.set(0, q.a + (p.dir < 0 ? Math.PI : 0), 0);
        }
        root.scale.setScalar(hidden ? 0 : p.k); root.updateMatrix();
        const sw = Math.sin(t * p.v * 5.2 + p.ph) * walk || 0;
        put(torso, i, 0, 1.14, 0, lean, 1, 1, 0.75); put(head, i, 0, 1.6, 0); put(hair, i, 0, 1.62, -0.01, -0.25);
        put(legs, i * 2, 0.09, 0.82, 0, sw + legBase); put(legs, i * 2 + 1, -0.09, 0.82, 0, -sw + legBase); put(arms, i * 2, 0.22, 1.36, 0, -sw * 0.8 + legBase * 1.5); put(arms, i * 2 + 1, -0.22, 1.36, 0, sw * 0.8 + legBase * 1.5);
      });
      root.scale.setScalar(1);
      cars.forEach((c, i) => {
        c.s += c.dir * c.v * dt; const f = c.dir * 2.1, q = onLoop([LOOPS.road[0] + f, LOOPS.road[1] + f], 7 + f, c.s);
        root.position.set(q.x, 0.03, q.z); root.rotation.set(0, q.a + (c.dir < 0 ? Math.PI : 0), 0); root.updateMatrix();
        put(body, i, 0, 0.62, 0); put(cabin, i, 0, 1.15, -0.2); put(roof, i, 0, 1.45, -0.2);
        let k = 0; for (const x of [-0.82, 0.82]) for (const z of [-1.35, 1.35]) put(wheel, i * 4 + k++, x, 0.34, z);
        [-0.62, 0.62].forEach((x, j) => { put(heads, i * 2 + j, x, 0.7, 2.15); put(tails, i * 2 + j, x, 0.72, -2.15); });
      });
      for (const m of all) m.instanceMatrix.needsUpdate = true;
    },
  };
}
