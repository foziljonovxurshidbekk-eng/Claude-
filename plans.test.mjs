// Planirovka ma'lumotlarini tekshiradi — yangi chizma kiritilganda xatoni darrov ko'rsatadi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLANS, SLOTS, mirror, netRooms, planArea, BLOCK } from './src/plans.js';

for (const [id, p] of Object.entries(PLANS)) {
  test(`${id}: xonalar planni to'liq qoplaydi`, () => {
    const sum = p.list.reduce((s, q) => s + q.w * q.d, 0);
    assert.ok(Math.abs(sum - p.w * p.d) < 1e-6, `${sum} != ${p.w * p.d}`);
  });
  test(`${id}: teshiklar devor ichida va ustma-ust emas`, () => {
    for (const v of p.walls) {
      const h = v.z1 === v.z2, a = h ? v.x1 : v.z1, b = h ? v.x2 : v.z2; let e = a;
      for (const o of [...v.o].sort((m, n) => m.c - n.c)) { assert.ok(o.c - o.w / 2 >= e - 1e-9 && o.c + o.w / 2 <= b + 1e-9, JSON.stringify([v, o])); e = o.c + o.w / 2; }
    }
  });
  test(`${id}: mebel plan ichida`, () => { for (const [t, x, z] of p.furniture) assert.ok(x > 0 && x < p.w && z > 0 && z < p.d, t); });
  test(`${id}: aks ettirish maydonni saqlaydi`, () => {
    const m = mirror(p); assert.ok(Math.abs(planArea(m) - planArea(p)) < 1e-6);
    assert.deepEqual(netRooms(m).map((q) => q.area.toFixed(4)), netRooms(p).map((q) => q.area.toFixed(4)));
  });
}
test("xonadonlar blokdan chiqmaydi va ustma-ust tushmaydi", () => {
  const R = SLOTS.map((s) => [s.x, s.z, s.x + s.flat.w, s.z + s.flat.d]);
  R.forEach((a, i) => { assert.ok(a[0] >= 0 && a[1] >= 0 && a[2] <= BLOCK.w && a[3] <= BLOCK.d + 1e-9); R.slice(i + 1).forEach((b) => assert.ok(a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1])); });
});
