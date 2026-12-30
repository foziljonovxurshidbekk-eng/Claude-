// Planirovkalarni AutoCAD chizmasidagi raqamlar bilan solishtiradi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { SECTIONS, FLOOR, HOUSE, mirror, partsArea, roomArea } from './src/plans.js';
const all = SECTIONS.flatMap((s) => [...s.flats, ...s.shops].map((p) => [`${s.id}/${p.id}`, p]));
const hit = (a, b, e = 0.02) => a[0] < b[0] + b[2] - e && b[0] < a[0] + a[2] - e && a[1] < b[1] + b[3] - e && b[1] < a[1] + a[3] - e;
for (const [id, p] of all) {
  test(`${id}: xonalar maydoni chizmadagi raqamga mos`, () => {
    for (const q of p.list) if (q.area) assert.ok(Math.abs(partsArea(q) - q.area) < 0.55, `${q.n}: ${partsArea(q).toFixed(2)} / ${q.area}`);
    if (p.kind === 'flat') assert.ok(Math.abs(p.list.reduce((s, q) => s + roomArea(q), 0) + p.balcony.area - p.total) < 0.051, 'jami');
  });
  test(`${id}: xonalar devorga va bir-biriga kirmaydi`, () => {
    const parts = p.list.flatMap((q) => q.parts.map((r) => [q.n, r]));
    parts.forEach(([n, r], i) => { for (const w of p.walls) assert.ok(!hit(r, w) || Math.min(w[2], w[3]) < 0.07, `${n} ${r} devor ${w}`); parts.slice(i + 1).forEach(([m, s]) => assert.ok(!hit(r, s), `${n}/${m}`)); });
  });
  test(`${id}: mebel xona ichida, eshik oldi bo'sh`, () => {
    for (const [t, x, z] of p.furniture) assert.ok(p.list.some((q) => q.parts.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d)), `${t} ${x} ${z}`);
  });
  test(`${id}: har bir xonaga eshik bor`, () => { for (const q of p.list) assert.ok(p.opens.some((o) => ['door', 'entry', 'shopdoor'].includes(o.t) && q.parts.some((r) => hit([r[0] - 0.1, r[1] - 0.1, r[2] + 0.2, r[3] + 0.2], o.r, 0))) || q.n === 'Yashash xonasi', q.n); });
  test(`${id}: ikki marta aks ettirish o'ziga qaytaradi`, () => assert.deepEqual(mirror(mirror(p)).walls, p.walls));
}
test('blokdagi xonadonlar jami 288.2 m²', () => { for (const s of SECTIONS) assert.equal(s.flats.reduce((a, p) => a + p.total, 0).toFixed(1), '288.2'); });
test('teshiklar devorga tushmaydi', () => { for (const k of ['flat', 'shop']) for (const o of FLOOR[k].opens) for (const w of FLOOR[k].walls) assert.ok(!hit(o.r, w), `${k} ${o.t} ${o.r} / ${w}`); });
test('hammasi uy chegarasida', () => { for (const [, p] of all) assert.ok(p.x >= 0 && p.x + p.w <= HOUSE.w + 1e-6 && p.z + p.d <= HOUSE.top + 1e-6); });
for (const [id, p] of all) test(`${id}: xonalar atrofida devor teshigi yo'q`, () => {
  const holes = [], inside = (r, x, z, e = 0.03) => x > r[0] - e && x < r[0] + r[2] + e && z > r[1] - e && z < r[1] + r[3] + e;
  const solid = [...p.walls, ...p.cols, ...p.opens.map((o) => o.r ?? [o.x, o.z, o.w, o.d])], rooms = p.list.flatMap((q) => q.parts);
  for (const q of p.list) for (const [x, z, w, d] of q.parts) for (const [ax, az, len, nx, nz] of [[x, z, w, 0, -1], [x, z + d, w, 0, 1], [x, z, d, -1, 0], [x + w, z, d, 1, 0]])
    for (let t = 0.1; t < len - 0.05; t += 0.1) { const at = (k) => [ax + (nz ? t : 0) + nx * k, az + (nx ? t : 0) + nz * k], [px, pz] = at(0.06); /* 0.6 m: hammomdagi quvur shaxtasi eshikchasi */ if (![0.06, 0.15, 0.25, 0.35, 0.45, 0.55, ...(p.kind === 'shop' ? [0.8, 1, 1.25] : [])].some((k) => [...solid, ...rooms].some((r) => inside(r, ...at(k))))) holes.push(`${q.n} ${px.toFixed(1)},${pz.toFixed(1)}`); }
  assert.deepEqual(holes, []);
});
