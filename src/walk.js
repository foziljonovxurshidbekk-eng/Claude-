// KO'Z BALANDLIGIDA YURISH: ko'chada va xonadon ichida. Sichqoncha qimirlasa atrofga qaraladi, bosib tursa oldinga yuradi, qisqa bosilsa o'sha joyga boradi. Klaviatura: WASD yoki strelkalar, Shift tezroq. Sensorda: surib qaraladi, dasta bilan yuriladi.
import * as T from 'three';
import { walkMap } from './path.js';
import { parkedCars } from './parking.js';
export const EYE = { street: 1.66, room: 1.55 };
export const AREA = { x: [-172, 214], z: [-46, 50.4] }; // narigi trotuardan kanal bo'yigacha
const CARS = parkedCars(), CAR = 1.75; // turgan mashinalar ichidan o'tilmaydi
const HX = 25.9, HZ = 9.9, SPEED = { street: 4, room: 1.7 };
/** Ko'chadagi yurish joyi: uylar ichiga kirilmaydi, hudud chetidan chiqilmaydi. */
export const streetFree = (houses) => (x, z) => x >= AREA.x[0] && x <= AREA.x[1] && z >= AREA.z[0] && z <= AREA.z[1] && !houses.some((h) => Math.abs(x - h.x) < HX && Math.abs(z - h.z) < HZ) && !CARS.some((c) => Math.hypot(x - c.x, z - c.z) < CAR);
/** To'g'ri yo'lni uy to'ssa, uning burchaklaridan aylanib o'tadi. */
export function streetRoute(houses, a, b) {
  const free = streetFree(houses), see = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.5); for (let i = 1; i < n; i++) if (!free(p[0] + ((q[0] - p[0]) * i) / n, p[1] + ((q[1] - p[1]) * i) / n)) return false; return true; };
  if (see(a, b)) return [b];
  const pts = [a, b, ...[...houses.flatMap((h) => [-1, 1].flatMap((i) => [-1, 1].map((j) => [h.x + i * (HX + 0.8), h.z + j * (HZ + 0.8)]))), ...CARS.filter((c) => Math.min(Math.hypot(c.x - a[0], c.z - a[1]), Math.hypot(c.x - b[0], c.z - b[1])) < 30).flatMap((c) => [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => [c.x + i * CAR, c.z + j * CAR]))].filter((p) => free(...p))], cost = pts.map(() => Infinity), prev = [], left = new Set(pts.keys()); cost[0] = 0;
  while (left.size) { let k = -1; for (const i of left) if (k < 0 || cost[i] < cost[k]) k = i; if (k === 1 || cost[k] === Infinity) break; left.delete(k); for (const i of left) { const d = cost[k] + Math.hypot(pts[i][0] - pts[k][0], pts[i][1] - pts[k][1]); if (d < cost[i] && see(pts[k], pts[i])) { cost[i] = d; prev[i] = k; } } }
  if (cost[1] === Infinity) return null; const out = []; for (let k = 1; k; k = prev[k]) out.unshift(pts[k]); return out;
}
/** Xonaga qaraladigan eng yaxshi joy: derazadan uzoqroq burchak, orada devor yoki ochiq eshik tabaqasi yo'q. [turish joyi, qarash nuqtasi] */
export function viewpoint(plan, q, leaves, map, fallback) {
  const [x, z, w, d] = q.parts.reduce((a, c) => (c[2] * c[3] > a[2] * a[3] ? c : a)), solid = [...plan.walls, ...plan.cols, ...leaves], hit = (a, b) => solid.some(([X, Z, W, D]) => a > X && a < X + W && b > Z && b < Z + D);
  const sees = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06); for (let i = 1; i < n; i++) if (hit(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
  const wins = plan.opens.filter((o) => /win|shop|bdoor/.test(o.t)).map((o) => [o.r[0] + o.r[2] / 2, o.r[1] + o.r[3] / 2]).filter(([a, b]) => a > x - 0.7 && a < x + w + 0.7 && b > z - 0.7 && b < z + d + 0.7);
  const c = [x + w / 2, z + d / 2], win = wins.length ? [0, 1].map((k) => wins.reduce((s, p) => s + p[k], 0) / wins.length) : null, sofa = plan.furniture.find(([t, a, b]) => t === 'corner' && a > x && a < x + w && b > z && b < z + d)?.slice(1, 3), aim = sofa && win ? [0, 1].map((k) => sofa[k] * 0.72 + win[k] * 0.28) : win ? [0, 1].map((k) => c[k] * 0.45 + win[k] * 0.55) : c, // mehmonxonada birinchi bo'lib divan burchagi ko'rinadi
    e = 0.25, corners = [[x + e, z + e], [x + w - e, z + e], [x + e, z + d - e], [x + w - e, z + d - e]];
  let best = [fallback, c], top = -1;
  for (let a = x + 0.3; a < x + w - 0.25; a += 0.2) for (let b = z + 0.3; b < z + d - 0.25; b += 0.2) { if (!map.ok(a, b)) continue; const p = [a, b], D = Math.hypot(aim[0] - a, aim[1] - b); if (D < 0.5) continue; const s = corners.filter((k) => sees(p, k)).length * 1.2 + (sees(p, aim) ? 2.5 : 0) + Math.min(D, 5) + (sofa ? Math.min(3.2, Math.hypot(sofa[0] - a, sofa[1] - b)) * 1.6 : 0) + (win ? Math.min(3, Math.hypot(win[0] - a, win[1] - b) * 0.5) : 0) - leaves.filter(([X, Z, W, L]) => Math.hypot(X + W / 2 - a, Z + L / 2 - b) < 0.9).length * 2; if (s > top) { top = s; best = [p, aim]; } }
  return best;
}
export function buildWalk(camera, houses) {
  const keys = new Set(), dir = new T.Vector3(), v = new T.Vector3(), eu = new T.Euler(0, 0, 0, 'YXZ'); let free = streetFree(houses), route = null, home = null, sway = 0, push = [0, 0], vf = 0, vr = 0, glide = 0, ly = 0, lp = 0;
  const w = {
    on: false, kind: null, x: 0, z: 0, y: 0, yaw: 0, pitch: 0, path: [], moving: false,
    street(x, z, yaw, pitch = 0.1) { Object.assign(w, { on: true, kind: 'street', x, z, y: EYE.street, yaw, pitch, path: [] }); free = streetFree(houses); route = (p) => streetRoute(houses, [w.x, w.z], p); home = null; },
    /** it: ochilgan xonadon (interior natijasi); keep: turgan joyi saqlanadi (mebel kech kelganda) */
    room(it, unit, floorY, keep) {
      const g = it.group, map = walkMap(unit.plan, [...it.furniture.userData.boxes, ...g.userData.leaves]), loc = (x, z) => { v.set(x, 0, z); g.worldToLocal(v); return [v.x, v.z]; }, wor = ([x, z]) => { v.set(x, 0, z); g.localToWorld(v); return [v.x, v.z]; };
      if (!map.stops.length) return false;
      home = { map, loc, wor, stops: map.stops.map((s) => ({ n: s.n, view: viewpoint(unit.plan, unit.plan.list.find((q) => q.n === s.n), g.userData.leaves, map, s.pts[0]) })) }; free = (x, z) => map.ok(...loc(x, z));
      route = (p) => { const a = loc(w.x, w.z); let b = loc(...p); for (let i = 0; i < 60 && !map.ok(...b); i++) b = [b[0] + (a[0] - b[0]) * 0.06, b[1] + (a[1] - b[1]) * 0.06]; return map.ok(...a) && map.ok(...b) ? map.route(a, b)?.slice(1).map(wor) : null; };
      Object.assign(w, { on: true, kind: 'room', y: floorY + EYE.room, path: [] });
      if (!keep || !free(w.x, w.z)) w.to(Math.max(0, home.stops.findIndex((s) => /mehmon|yashash|zal|savdo/i.test(s.n)))); return true;
    },
    get stops() { return home?.stops.map((s) => s.n) ?? []; },
    to(i) { const s = home?.stops[i]; if (!s) return; const [p, t] = s.view, c = home.wor(p), f = home.wor(t); w.x = c[0]; w.z = c[1]; w.yaw = Math.atan2(c[0] - f[0], c[1] - f[1]); w.pitch = -0.1; w.path = []; ly = lp = glide = 0; w.at = i; },
    stop() { w.on = false; w.kind = null; w.path = []; w.release(); home = null; },
    /** Barmoq bilan: manzara barmoqqa ergashadi. */
    look(dx, dy) { const k = (camera.fov * Math.PI) / 180 / innerHeight; w.turn(-dx * k * 1.5, -dy * k * 1.5); },
    /** Sichqoncha qimirlashi: o'ngga surilsa o'ngga qaraladi. Kichik silliqlik bilan. */
    turn(x, y) { ly -= x; lp -= y; },
    /** Dasta yoki bosib turish: oldinga va yonga, -1…1 */
    push(f, r) { push = [f, r]; if (f || r) w.path = []; },
    /** Ekrandagi nuqta ostidagi yerga boradi; osmonga yoki devorga bosilsa o'sha tomonga bir necha qadam tashlaydi. */
    go(ray) {
      const o = ray.ray.origin, d = ray.ray.direction, max = w.kind === 'street' ? 45 : 9, flat = Math.hypot(d.x, d.z) || 1, h = w.y - (w.kind === 'street' ? EYE.street - 0.1 : EYE.room);
      let s = d.y < -0.01 ? ((h - o.y) / d.y) * flat : Infinity; if (s > max) s = w.kind === 'street' ? 14 : 2;
      for (; s > 0.4; s -= 0.4) { const p = [o.x + (d.x / flat) * s, o.z + (d.z / flat) * s]; if (w.kind === 'street' && !free(...p)) continue; const r = route(p); if (r) { w.path = r; return p; } } return null;
    },
    step(s) { w.path = []; glide = Math.max(-3, Math.min(3, glide + s)); },
    key(code, down) { const k = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run' }[code]; if (!k) return false; if (down) { keys.add(k); if (k !== 'run') w.path = []; } else keys.delete(k); return true; },
    release() { keys.clear(); push = [0, 0]; vf = vr = glide = ly = lp = 0; },
    update(dt) {
      const sp = SPEED[w.kind] * dt * (keys.has('run') ? 1.8 : 1), t = keys.has('tl') - keys.has('tr'), x = w.x, z = w.z, soft = 1 - Math.exp(-dt * 9), e = 1 - Math.exp(-dt * 28);
      ly += t * dt * 1.9; w.yaw += ly * e; w.pitch = Math.max(-1.3, Math.min(1.3, w.pitch + lp * e)); ly *= 1 - e; lp *= 1 - e;
      let f = keys.has('f') - keys.has('b') + push[0], r = keys.has('r') - keys.has('l') + push[1]; const n = Math.max(1, Math.hypot(f, r)); vf += (f / n - vf) * soft; vr += (r / n - vr) * soft; // sekin tezlashadi va sekin to'xtaydi
      if (Math.abs(glide) > 0.005) { const g = glide * soft; glide -= g; move(g, 0); }
      if (Math.hypot(vf, vr) > 0.03 && !w.path.length) { const d = Math.ceil(Math.hypot(vf, vr) * sp / 0.05); for (let i = 0; i < d; i++) move((vf * sp) / d, (vr * sp) / d); }
      else { let left = sp * (w.path.length && w.kind === 'street' ? 1.5 : 1); while (left > 0 && w.path.length) { const [a, b] = w.path[0], d = Math.hypot(a - w.x, b - w.z); if (d <= left) { w.x = a; w.z = b; left -= d; w.path.shift(); } else { w.x += ((a - w.x) / d) * left; w.z += ((b - w.z) / d) * left; left = 0; } } }
      const went = Math.hypot(w.x - x, w.z - z); w.moving = went > 1e-4; sway += went;
      camera.position.set(w.x, w.y + (w.steady ? 0 : 1) * Math.sin(sway * 4.2) * (w.kind === 'street' ? 0.018 : 0.01), w.z); camera.quaternion.setFromEuler(eu.set(w.pitch, w.yaw, 0));
    },
  };
  const move = (f, r) => { dir.set(-Math.sin(w.yaw) * f + Math.cos(w.yaw) * r, 0, -Math.cos(w.yaw) * f - Math.sin(w.yaw) * r); if (free(w.x + dir.x, w.z + dir.z)) { w.x += dir.x; w.z += dir.z; } else if (free(w.x + dir.x, w.z)) w.x += dir.x; else if (free(w.x, w.z + dir.z)) w.z += dir.z; };
  return w;
}
