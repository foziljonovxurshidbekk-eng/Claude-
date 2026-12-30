// Jonli harakat: tashqarida piyodalar, bolalar va mashinalar, xonadon ichida odamlar
import * as T from 'three';
import { BLOCKS } from './data.js';
import { buildCrowd, ADULTS, KIDS } from './crowd.js';
import { buildCars } from './cars.js';
import { walkMap } from './path.js';

const R = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.floor(Math.random() * a.length)];
// Piyoda yo'laklari: [z, qancha chetga chiqishi, x dan, x gacha]
const WALKS = [[11.3, 0.25, -205, 205], [-9.9, 0.6, -205, 205], [51.7, 0.8, -230, 215]];
// Yo'l bo'laklari: [z, yo'nalish, tezlik]; o'ng tomondan yuriladi
const LANES = [[-21.9, 1, 9.5], [-27.2, -1, 8.5], [48.9, 1, 5], [47, -1, 4.5]], EDGE = 300;
const turn = (p, want, k) => { p.a += Math.atan2(Math.sin(want - p.a), Math.cos(want - p.a)) * Math.min(1, k); };

export async function buildLife(scene, site) {
  const people = [], base = (p) => ({ clip: 'walk', phase: R(0, 2), a: 0, k: R(0.97, 1.03), pause: 0, on: true, ...p });
  for (let i = 0; i < 42; i++) { const [z, d, a, b] = WALKS[i % 3], dir = i % 2 ? 1 : -1; people.push(base({ who: ADULTS[i % ADULTS.length], x: R(a, b), y: 0.1, z: z + R(-d, d), from: a, to: b, dir, a: (dir * Math.PI) / 2, v: R(1.15, 1.4) })); }
  for (const b of BLOCKS) for (let i = 0; i < 4; i++) { const c = [b.x - 8, 23]; people.push(base({ kid: true, who: KIDS[(i + b.id) % 3], c, x: c[0] + R(-6, 6), y: 0.18, z: c[1] + R(-4, 5), tx: c[0], tz: c[1], v: R(2, 2.6), k: R(0.86, 0.98), pause: R(0, 4) })); }
  const indoor = [0, 1, 2].map((i) => base({ indoor: true, who: ADULTS[i], on: false, k: 1 })); people.push(...indoor);

  const moving = []; LANES.forEach(([z, dir, v], l) => { const n = l < 2 ? 6 : 1; for (let i = 0; i < n; i++) moving.push({ z, dir, v: v * R(0.97, 1.03), x: -EDGE + ((i + R(0.1, 0.8)) * 2 * EDGE) / n, m: (i * 2 + l) % 5, y: 0.02, a: dir > 0 ? 0 : Math.PI }); });
  const [crowd, fleet] = await Promise.all([buildCrowd(scene, people), buildCars(scene, [...site.parked, ...moving])]);

  const std = (color, e) => new T.MeshStandardMaterial({ color, emissive: e, emissiveIntensity: 0 }), o = new T.Object3D();
  const headM = std('#fff', '#fff3d6'), tailM = std('#a22', '#ff2a1a'), lamp = (m) => { const x = new T.InstancedMesh(new T.BoxGeometry(0.16, 0.08, 0.24), m, moving.length * 2); x.frustumCulled = x.visible = false; scene.add(x); return x; }, heads = lamp(headM), tails = lamp(tailM);
  const tread = (p, s) => { const q = crowd.stride(p.who); p.clip = 'walk'; p.phase += s / ((q.walk || 1.4) * p.k); }, rest = (p, dt) => { if (p.clip !== 'idle') { p.clip = 'idle'; p.phase = R(0, 2); } p.phase += dt / crowd.stride(p.who).idle; };

  let map = null, group = null; const v = new T.Vector3();
  return {
    moving, outdoor: 1, camera: null, shown: false,
    setNight(k) { headM.emissiveIntensity = 5 * k; tailM.emissiveIntensity = 2.5 * k; heads.visible = tails.visible = k > 0.1; },
    /** Tanlangan xonadon yoki do'kon ichiga odamlarni kiritadi. */
    inside(it, unit) {
      indoor.forEach((p) => { p.on = false; }); map = null; if (!it) return;
      group = it.group; map = walkMap(unit.plan, [...it.furniture.userData.boxes, ...group.userData.leaves]); if (!map.stops.length) { map = null; return; }
      const n = unit.kind === 'shop' ? 3 : unit.rooms > 1 ? 2 : 1, first = ADULTS.indexOf(pick(ADULTS));
      indoor.slice(0, n).forEach((p, i) => { p.who = ADULTS[(first + i * 3) % ADULTS.length]; p.i = undefined; p.at = pick(map.stops[i % map.stops.length].pts); p.way = null; p.pause = i ? R(1, 3) : 0; p.face = R(-3, 3); p.a = p.face; p.in = true; });
      indoor.forEach((p, i) => { p.in = i < n; });
    },
    get debug() { return { map, indoor, people }; },
    update(dt) {
      for (const p of people) {
        if (p.indoor) {
          p.on = p.in && !!map && this.shown; if (!p.in || !map) continue; let s = 0;
          if (p.pause > 0) { p.pause -= dt; rest(p, dt); }
          else if (!p.way) { const stop = pick(map.stops), to = pick(stop.pts), busy = indoor.some((q) => q !== p && q.in && q.goal && Math.hypot(q.goal[0] - to[0], q.goal[1] - to[1]) < 0.8); if (!busy) { const w = map.route(p.at, to); if (w) { p.way = w.slice(1); p.goal = to; } } }
          else {
            const t = p.way[0], dx = t[0] - p.at[0], dz = t[1] - p.at[1], d = Math.hypot(dx, dz), near = indoor.some((q) => q !== p && q.in && Math.hypot(q.at[0] - p.at[0], q.at[1] - p.at[1]) < 0.7 && Math.hypot(q.at[0] - t[0], q.at[1] - t[1]) < d && q.way);
            if (near && indoor.indexOf(p)) { rest(p, dt); } else { s = Math.min(d, 0.95 * dt); if (d > 0.001) { p.at = [p.at[0] + (dx / d) * s, p.at[1] + (dz / d) * s]; p.face = Math.atan2(dx, dz); } if (d - s < 0.02) { p.way.shift(); if (!p.way.length) { p.way = null; p.pause = R(3, 8); } } tread(p, s); }
          }
          turn(p, p.face, dt * 6); v.set(p.at[0], 0.015, p.at[1]); group.localToWorld(v); p.x = v.x; p.y = v.y; p.z = v.z;
          continue;
        }
        if (p.kid) p.on = this.outdoor > 0.5;
        if (p.pause > 0) { p.pause -= dt; rest(p, dt); continue; }
        const s = p.v * dt;
        if (p.kid) { const dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz); if (d < 0.3) { p.tx = p.c[0] + R(-7, 7); p.tz = p.c[1] + R(-4, 5); if (Math.random() < 0.5) p.pause = R(2, 6); } else { turn(p, Math.atan2(dx, dz), dt * 7); p.x += (dx / d) * s; p.z += (dz / d) * s; tread(p, s); } }
        else { p.x += p.dir * s; if (p.x < p.from || p.x > p.to) p.dir = p.x < p.from ? 1 : -1; turn(p, (p.dir * Math.PI) / 2, dt * 5); tread(p, s); if (Math.random() < dt * 0.015) p.pause = R(3, 8); }
      }
      // guruh burilgan (uy 180° ga qaragan), shuning uchun ichkaridagi yo'nalish ham buriladi
      const back = indoor.map((p) => p.a); indoor.forEach((p) => { p.a += Math.PI; }); crowd.update(this.camera); indoor.forEach((p, i) => { p.a = back[i]; });
      moving.forEach((c, i) => { c.x += c.dir * c.v * dt; if (Math.abs(c.x) > EDGE) c.x = -c.dir * EDGE; const [hf, hb, hw] = fleet.ends[c.m]; for (const [m, f, y] of [[heads, hf - 0.24, 0.66], [tails, hb + 0.17, 0.8]]) [-1, 1].forEach((e, j) => { const z = e * (hw - 0.32); o.position.set(c.x + c.dir * f, y, c.z + z); o.updateMatrix(); m.setMatrixAt(i * 2 + j, o.matrix); }); });
      heads.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = true; fleet.update(this.camera);
    },
  };
}
