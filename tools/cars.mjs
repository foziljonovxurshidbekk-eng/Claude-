// Maketdagi avtomobillarni sayt uchun tayyorlaydi: node tools/cars.mjs <car0..4.glb papkasi> <chiqish papkasi>
// Yaqin nusxa asl teksturalari bilan (~45 ming uchburchak), uzoq nusxa bitta yengil shakl. Kerak: @gltf-transform/core, extensions, meshoptimizer, sharp
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as MS } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'node:fs';
const [, , IN, OUT] = process.argv, NEAR = 45000, FAR = 5000; await MS.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const cls = (n) => (/^glass|_glass(\.001)?$|^Glass$/i.test(n) && !/light/.test(n) ? 'glass' : /primary$|mat_body|Kuzov1$|^Body$/.test(n) ? 'paint' : /chrome|aluminium|hub_/.test(n) ? 'metal' : /wheels|^Wheel$/.test(n) ? 'rim' : 'matte');
/** Nuqtalarni birlashtirib, keraksizini tashlab, soddalashtiradi. */
function simplify(g, target, err) {
  const st = 8, n = g.p.length / 3, map = new Map(), rm = new Uint32Array(n), keep = [];
  for (let i = 0; i < n; i++) { const k = [...g.p.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 5000)), ...g.n.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 12)), ...g.u.slice(i * 2, i * 2 + 2).map((x) => Math.round(x * 2048)), ...g.c.slice(i * 3, i * 3 + 3).map((x) => Math.round(x * 64))].join(); let j = map.get(k); if (j === undefined) { j = keep.length; map.set(k, j); keep.push(i); } rm[i] = j; }
  const pick = (a, w) => Float32Array.from(keep.flatMap((i) => a.slice(i * w, i * w + w))), p = pick(g.p, 3), nn = pick(g.n, 3), u = pick(g.u, 2), c = pick(g.c, 3);
  let idx = Uint32Array.from(g.i, (i) => rm[i]); idx = idx.filter((_, k) => { const t = k - (k % 3); return idx[t] !== idx[t + 1] && idx[t + 1] !== idx[t + 2] && idx[t] !== idx[t + 2]; });
  if (idx.length > target * 3) { const at = new Float32Array(keep.length * st); for (let i = 0; i < keep.length; i++) { at.set(nn.subarray(i * 3, i * 3 + 3), i * st); at.set(u.subarray(i * 2, i * 2 + 2), i * st + 3); at.set(c.subarray(i * 3, i * 3 + 3), i * st + 5); }
    let [r] = MS.simplifyWithAttributes(idx, p, 3, at, st, [0.3, 0.3, 0.3, 0.2, 0.2, 0.3, 0.3, 0.3], null, target * 3, err, ['Prune']); if (r.length > target * 4) [r] = MS.simplifySloppy(r, p, 3, null, target * 3, err * 3); idx = r; }
  const use = new Map(), o = []; const i2 = Array.from(idx, (i) => { if (!use.has(i)) { use.set(i, o.length); o.push(i); } return use.get(i); }), get = (a, w) => o.flatMap((i) => [...a.subarray(i * w, i * w + w)]);
  return { p: get(p, 3), n: get(nn, 3), u: get(u, 2), c: get(c, 3), i: i2 };
}
function pack(g) {
  const lo = [0, 1, 2].map((k) => g.p.reduce((m, x, i) => (i % 3 === k ? Math.min(m, x) : m), 1e9)), hi = [0, 1, 2].map((k) => g.p.reduce((m, x, i) => (i % 3 === k ? Math.max(m, x) : m), -1e9)), s = hi.map((h, k) => Math.max(1e-6, h - lo[k])), big = g.p.length / 3 > 65535;
  return { lo, s, w: big ? 4 : 2, p: b64(Uint16Array.from(g.p, (x, i) => Math.round(((x - lo[i % 3]) / s[i % 3]) * 65535))), nr: b64(Int8Array.from(g.n, (x) => Math.round(x * 127))), uv: b64(Float32Array.from(g.u)), c: b64(Uint8Array.from(g.c, (x) => Math.round(Math.min(1, Math.max(0, x)) * 255))), i: b64(big ? Uint32Array.from(g.i) : Uint16Array.from(g.i)) };
}
const add = (m, k, g) => { if (!m.has(k)) m.set(k, { p: [], n: [], u: [], c: [], i: [] }); const t = m.get(k), b = t.p.length / 3; for (const f of 'pnuc') for (const x of g[f]) t[f].push(x); for (const x of g.i) t.i.push(x + b); };
const lin = (x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
for (const f of fs.readdirSync(IN).filter((x) => /^car\d\.glb$/.test(x))) {
  const id = f.match(/\d/)[0], d = await io.read(`${IN}/${f}`), near = new Map(), far = new Map(), tex = new Map();
  for (const node of d.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix(), tr = (v, w) => [0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k] * w), det = M[0] * (M[5] * M[10] - M[6] * M[9]) - M[4] * (M[1] * M[10] - M[2] * M[9]) + M[8] * (M[1] * M[6] - M[2] * M[5]);
    for (const pr of mesh.listPrimitives()) {
      const mat = pr.getMaterial(), name = mat.getName(), P = pr.getAttribute('POSITION'), N = pr.getAttribute('NORMAL'), U = pr.getAttribute('TEXCOORD_0'), n = P.getCount(), g = { p: [], n: [], u: [], c: [], i: [...pr.getIndices().getArray()] };
      if (det < 0) for (let k = 0; k < g.i.length; k += 3) [g.i[k], g.i[k + 1]] = [g.i[k + 1], g.i[k]];
      const t = mat.getBaseColorTexture(), fac = mat.getBaseColorFactor().slice(0, 3); let img = null;
      if (t) { const k = t.getName().replace(/\.\d+$/, ''); if (!tex.has(k)) { const { data, info } = await sharp(t.getImage()).removeAlpha().resize(256, 256, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true }); tex.set(k, { data, ch: info.channels, big: t.getSize()[0] >= 200, src: t.getImage(), used: false }); } img = { k, ...tex.get(k) }; }
      const at = (u, v) => { const x = Math.floor((((u % 1) + 1) % 1) * 255), y = Math.floor((((v % 1) + 1) % 1) * 255), o = (y * 256 + x) * img.ch; return [0, 1, 2].map((q) => lin(img.data[o + q] / 255) * fac[q]); };
      const flat = [], e = [];
      for (let i = 0; i < n; i++) { g.p.push(...tr(P.getElement(i, e), 1)); const m = tr(N.getElement(i, e), 0), l = Math.hypot(...m) || 1; g.n.push(...m.map((x) => x / l)); const uv = U ? U.getElement(i, e) : [0, 0]; g.u.push(uv[0], uv[1]); flat.push(...(img ? at(uv[0], uv[1]) : fac)); }
      const c = cls(name), textured = img?.big && c !== 'glass';
      if (c !== 'glass') add(far, 'far', { ...g, c: flat, u: g.u.map(() => 0) }); else add(far, 'glass', { ...g, c: g.p.map(() => 0), u: g.u.map(() => 0) });
      if (textured) { tex.get(img.k).used = true; add(near, `${c}|${img.k}`, { ...g, c: g.p.map((_, i) => fac[i % 3]) }); } else add(near, `${c}|`, { ...g, c: flat, u: g.u.map(() => 0) });
    }
  }
  const run = (m, T, err) => { const tot = [...m.values()].reduce((s, g) => s + g.i.length / 3, 0); return Object.fromEntries([...m].map(([k, g]) => { const r = simplify(g, Math.max(30, Math.round((g.i.length / 3 / tot) * T)), err); return [k, r]; }).filter(([, r]) => r.i.length)); };
  const N = run(near, NEAR, 0.004), F = run(far, FAR, 0.03), cnt = (o) => Object.values(o).reduce((s, g) => s + g.i.length / 3, 0);
  for (const [k, t] of tex) if (t.used) await sharp(t.src).removeAlpha().resize(512, 512, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 82 }).toFile(`${OUT}/avto${id}-${k}.webp`);
  const j = JSON.stringify({ near: Object.fromEntries(Object.entries(N).map(([k, g]) => [k, pack(g)])), far: Object.fromEntries(Object.entries(F).map(([k, g]) => [k, pack(g)])) }); fs.writeFileSync(`${OUT}/avto${id}.json`, j); console.log(id, Object.keys(N).length, 'qism', cnt(N), '/', cnt(F), (j.length / 1024) | 0, 'KB');
}
