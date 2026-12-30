// Maketdagi avtomobillarni sayt uchun tayyorlaydi: node tools/cars.mjs <car0,1,2,4.glb papkasi> <chiqish papkasi> [raqami]
// Uch xil nusxa: yaqin (salon va hamma xaritalar bilan), o'rta va uzoq. Teksturalar asl o'lchamida (1024) qoladi.
// Kerak: @gltf-transform/core, @gltf-transform/extensions, meshoptimizer, sharp
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as MS } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
const [, , IN, OUT, ONLY] = process.argv, LODS = { near: [230000, 0.0012], mid: [42000, 0.006], far: [5000, 0.04] }; await MS.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const cls = (n) => (/lights_glass|tembus_red/.test(n) ? 'lens' : /^glass|_glass$/i.test(n) ? 'glass' : /_light|breaklight|foglight|indicator|revlight|pantulan|light_night|mat_lights/.test(n) && !/aluminium|chrome/.test(n) ? 'lamp' : /^primary|mat_body|Kuzov1|^Body$/.test(n) ? 'paint' : /chrome|aluminium|^hub_|mirror/.test(n) ? 'metal' : /wheels\.6|^wheels\.3/.test(n) ? 'rim' : 'matte');
const INSIDE = /salon|leather|gauges|inside|seat|carpet|button|lcd|belt|steer|dvorright|putih|plastic\.0/i;
const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
function simplify(g, target, err) {
  const n = g.p.length / 3, map = new Map(), rm = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(g.p[i * 3] * 5000)},${Math.round(g.p[i * 3 + 1] * 5000)},${Math.round(g.p[i * 3 + 2] * 5000)},${Math.round(g.n[i * 3] * 20)},${Math.round(g.n[i * 3 + 1] * 20)},${Math.round(g.n[i * 3 + 2] * 20)},${Math.round(g.u[i * 2] * 4096)},${Math.round(g.u[i * 2 + 1] * 4096)},${Math.round(g.c[i * 3] * 64)},${Math.round(g.c[i * 3 + 1] * 64)}`; let j = map.get(k); if (j === undefined) { j = keep.length; map.set(k, j); keep.push(i); } rm[i] = j; }
  const pick = (a, w) => { const r = new Float32Array(keep.length * w); keep.forEach((i, q) => { for (let k = 0; k < w; k++) r[q * w + k] = a[i * w + k]; }); return r; }, p = pick(g.p, 3), nn = pick(g.n, 3), u = pick(g.u, 2), c = pick(g.c, 3);
  let idx = Uint32Array.from(g.i, (i) => rm[i]); idx = idx.filter((_, k) => { const t = k - (k % 3); return idx[t] !== idx[t + 1] && idx[t + 1] !== idx[t + 2] && idx[t] !== idx[t + 2]; });
  if (idx.length > target * 3) { const st = 8, at = new Float32Array(keep.length * st); for (let i = 0; i < keep.length; i++) { at.set(nn.subarray(i * 3, i * 3 + 3), i * st); at.set(u.subarray(i * 2, i * 2 + 2), i * st + 3); at.set(c.subarray(i * 3, i * 3 + 3), i * st + 5); }
    let [r] = MS.simplifyWithAttributes(idx, p, 3, at, st, [0.4, 0.4, 0.4, 0.3, 0.3, 0.3, 0.3, 0.3], null, target * 3, err, ['Prune']); if (r.length > target * 6 && err > 0.03) [r] = MS.simplifySloppy(r, p, 3, null, target * 3, err * 2); idx = r; }
  const use = new Int32Array(keep.length).fill(-1), o = [], i2 = new Uint32Array(idx.length); idx.forEach((i, k) => { if (use[i] < 0) { use[i] = o.length; o.push(i); } i2[k] = use[i]; });
  const get = (a, w) => { const r = new Float32Array(o.length * w); o.forEach((i, q) => { for (let k = 0; k < w; k++) r[q * w + k] = a[i * w + k]; }); return r; };
  return { p: get(p, 3), n: get(nn, 3), u: get(u, 2), c: get(c, 3), i: i2 };
}
function pack(g) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; g.p.forEach((x, i) => { const k = i % 3; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }); const s = hi.map((h, k) => Math.max(1e-6, h - lo[k])), big = g.p.length / 3 > 65535;
  return { lo, s, w: big ? 4 : 2, p: b64(Uint16Array.from(g.p, (x, i) => Math.round(((x - lo[i % 3]) / s[i % 3]) * 65535))), nr: b64(Int8Array.from(g.n, (x) => Math.round(x * 127))), uv: b64(g.u), c: b64(Uint8Array.from(g.c, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255))), i: b64(big ? g.i : Uint16Array.from(g.i)) };
}
const add = (m, k, g) => { if (!m.has(k)) m.set(k, { p: [], n: [], u: [], c: [], i: [] }); const t = m.get(k), b = t.p.length / 3; for (const f of 'pnuc') for (const x of g[f]) t[f].push(x); for (const x of g.i) t.i.push(x + b); };
for (const f of fs.readdirSync(IN).filter((x) => /^car\d\.glb$/.test(x) && (!ONLY || x.includes(ONLY)))) {
  const id = f.match(/\d/)[0], d = await io.read(`${IN}/${f}`), sets = { near: new Map(), mid: new Map(), far: new Map() }, tex = new Map();
  const reg = async (t) => { const k = t.getName().replace(/\.\d+$/, ''); if (!tex.has(k)) { const { data, info } = await sharp(t.getImage()).removeAlpha().resize(256, 256, { fit: 'fill' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true }); tex.set(k, { data, ch: info.channels, big: t.getSize()[0] > 128, src: t.getImage(), used: false }); } return k; };
  for (const node of d.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix(), tr = (v, w) => [0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k] * w), det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]);
    for (const pr of mesh.listPrimitives()) {
      const mat = pr.getMaterial(), name = mat.getName(), P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), U = pr.getAttribute('TEXCOORD_0'), n = P.getCount(), g = { p: [], n: [], u: [], c: [], i: [...pr.getIndices().getArray()] };
      if (det < 0) for (let k = 0; k < g.i.length; k += 3) [g.i[k], g.i[k + 1]] = [g.i[k + 1], g.i[k]];
      const t = mat.getBaseColorTexture(), fac = mat.getBaseColorFactor().slice(0, 3), c = cls(name), bk = t && (await reg(t)), img = t && tex.get(bk);
      const at = (u, v) => { const x = Math.floor((((u % 1) + 1) % 1) * 255.9), y = Math.floor((((v % 1) + 1) % 1) * 255.9), o = (y * 256 + x) * img.ch; return [0, 1, 2].map((q) => lin(img.data[o + q] / 255) * fac[q]); };
      const flat = [], e = [];
      for (let i = 0; i < n; i++) { g.p.push(...tr(P.getElement(i, e), 1)); const m = tr(N.getElement(i, e), 0), l = Math.hypot(...m) || 1; g.n.push(...m.map((x) => x / l)); const uv = U ? U.getElement(i, e) : [0, 0]; g.u.push(uv[0], uv[1]); flat.push(...(img ? at(uv[0], uv[1]) : fac)); }
      // asl xaritalar: rang | normal | metall-g'adirlik
      const big = img?.big && c !== 'glass', keys = [big ? bk : '']; for (const q of [mat.getNormalTexture(), mat.getMetallicRoughnessTexture()]) keys.push(q && c !== 'glass' ? await reg(q) : ''); keys.forEach((k) => { if (k) tex.get(k).used = true; });
      const full = { ...g, c: big ? g.p.map((_, i) => fac[i % 3]) : flat, u: keys.some(Boolean) ? g.u : g.u.map(() => 0) }, key = [c, ...keys].join('|');
      add(sets.near, key, full); if (!INSIDE.test(name)) add(sets.mid, key, full);
      add(sets.far, c === 'glass' ? 'glass|||' : 'far|||', { ...g, c: flat, u: g.u.map(() => 0) });
    }
  }
  const cnt = {}; for (const [set, m] of Object.entries(sets)) {
    const [T, err] = LODS[set], tot = [...m.values()].reduce((s, g) => s + g.i.length / 3, 0), r = {}; cnt[set] = 0;
    for (const [k, g] of m) { const q = simplify(g, Math.max(40, Math.round((g.i.length / 3 / tot) * T)), err); if (q.i.length) { r[k] = pack(q); cnt[set] += q.i.length / 3; } }
    const j = JSON.stringify(r); fs.writeFileSync(`${OUT}/avto${id}-${set}.json`, j); cnt[set] = `${cnt[set]} uchburchak ${(j.length / 1024) | 0} KB ${Object.keys(r).length} qism`;
  }
  for (const [k, t] of tex) if (t.used) await sharp(t.src).removeAlpha().webp({ quality: 92, smartSubsample: true }).toFile(`${OUT}/avto${id}-${k}.webp`);
  console.log(id, cnt);
}
