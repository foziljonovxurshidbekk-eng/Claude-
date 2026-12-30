import test from 'node:test'; import assert from 'node:assert/strict';
import { createQuality, LEVELS, ratioFor } from './src/quality.js';
const run = (q, gap, ms, t0 = 0) => { let t = t0, drawn = 0; for (; t < t0 + ms; t += typeof gap === 'function' ? gap() : gap) drawn += q.frame(t); return [t, drawn]; };
test('zich ekranda nuqtalar soni chegaradan oshmaydi, oddiy ekranda aniqlik pasaymaydi', () => {
  const r = ratioFor(1512, 982, 2, LEVELS[0].px); assert.ok(1512 * 982 * r * r <= LEVELS[0].px + 1); assert.equal(ratioFor(1920, 1080, 1, LEVELS[0].px), 1);
});
test('120 Hz ekranda 60 kadr chiziladi, 60 va 75 Hz da hammasi', () => {
  for (const [hz, want] of [[120, 60], [60, 60], [75, 75]]) { const [, d] = run(createQuality(() => {}), 1000 / hz, 10000); assert.ok(Math.abs(d / 10 - want) <= 1, `${hz}: ${d / 10}`); }
});
test('ravon ishlasa sifat tegilmaydi, sekinlashsa pasayadi va yetarli bo\'lganda to\'xtaydi', () => {
  const a = createQuality(() => {}); run(a, 16.7, 60000); assert.equal(a.level, 0);
  const b = createQuality(() => {}); run(b, () => [40, 30, 16.7, 16.7, 16.7][b.level], 60000); assert.equal(b.level, 2);
});
test('pasaytirish yordam bermasa sifat qaytadi', () => { const q = createQuality(() => {}); run(q, 33.3, 60000); assert.equal(q.level, 0); });
