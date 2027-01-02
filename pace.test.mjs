import test from 'node:test'; import assert from 'node:assert/strict'; import { makePace, MOVE, isSoftware } from './src/pace.js';
// kadr vaqti nuqtalar soniga bog'liq; ekran 60 Hz
const gpu = (p, full, sec, moving = true) => { let n = 0; for (let t = 0; t < sec;) { const s = p.scale[moving ? 'move' : 'still'], ms = full * (0.25 + 0.75 * s * s), dt = Math.max(moving ? 1 : 2, Math.ceil(ms / (1 / 60) - 1e-9)) / 60; n += p.feed(dt, moving) ? 1 : 0; t += dt; } return n; };
test('kuchli kompyuterda sifat tegilmaydi', () => { const p = makePace(); gpu(p, 0.012, 60); gpu(p, 0.012, 60, false); assert.deepEqual(p.lv, { move: 0, still: 0 }); });
test("sekin kompyuterda harakat yengillashadi, to'xtaganda to'liq qoladi", () => { const p = makePace(); gpu(p, 0.03, 20); gpu(p, 0.03, 20, false); assert.ok(p.lv.move > 0); assert.equal(p.lv.still, 0); });
test('daraja tebranib turmaydi', () => { const p = makePace(); gpu(p, 0.022, 10); assert.ok(gpu(p, 0.022, 600) <= 10); });
test('bitta tiqilish darajani tushirmaydi', () => { const p = makePace(); for (let i = 0; i < 600; i++) p.feed(i % 40 ? 1 / 60 : 0.3, true); assert.equal(p.lv.move, 0); });
test("yuk kamaysa sifat qaytadi; buzuq saqlangan qiymat xavfsiz", () => { const p = makePace({ move: 99, still: 'x' }); assert.equal(p.lv.move, MOVE.length - 1); assert.equal(p.lv.still, 0); gpu(p, 0.008, 60); assert.equal(p.lv.move, 0); });
test('videokarta o\'chiqligi nomidan bilinadi', () => { assert.ok(isSoftware('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device))')); assert.ok(isSoftware('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)')); assert.ok(!isSoftware('ANGLE (Intel, Intel(R) UHD Graphics 630 Direct3D11)')); });
test('soniyasiga 1 kadr chizadigan kompyuterda ham moslashadi', () => { const p = makePace(); gpu(p, 1, 60); gpu(p, 1, 60, false); assert.ok(p.lv.move === MOVE.length - 1 && p.lv.still === 3); });
