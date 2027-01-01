import test from 'node:test';
import assert from 'node:assert';
import { streetFree, streetRoute, viewpoint } from './src/walk.js';
import { walkMap } from './src/path.js';
import { SECTIONS } from './src/plans.js';
const houses = Array.from({ length: 6 }, (_, i) => ({ x: 175 - i * 61.5, z: 0 })), free = streetFree(houses);
test("ko'chada uy ichiga kirilmaydi, hudud chetidan chiqilmaydi", () => { assert(!free(52, 0)); assert(!free(52, 80)); assert(!free(300, 20)); assert(free(32, -44.4)); assert(free(27, 21)); assert(free(30, 49.6)); });
test("uy yo'lni to'ssa aylanib o'tiladi", () => { const a = [52, -14], b = [52, 14], r = streetRoute(houses, a, b); assert(r.length >= 3); let p = a; for (const q of r) { for (let i = 1; i < 50; i++) assert(free(p[0] + ((q[0] - p[0]) * i) / 50, p[1] + ((q[1] - p[1]) * i) / 50)); p = q; } assert.deepEqual(p, b); });
test("har xonadonda turish joylari bo'sh joyda va bir-biriga yo'l bor", () => {
  for (const s of SECTIONS) for (const plan of [...s.flats, ...s.shops]) { const map = walkMap(plan, []); assert(map.stops.length); const v = map.stops.map((q) => viewpoint(plan, plan.list.find((l) => l.n === q.n), [], map, q.pts[0])[0]); for (const p of v) { assert(map.ok(...p)); assert(map.route(v[0], p)); } }
});
