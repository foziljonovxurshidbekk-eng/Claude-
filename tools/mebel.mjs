// Mebel modellarini (OBJ) sayt formatiga o'tkazadi: node tools/mebel.mjs <pick.json> <chiqish>
import fs from 'node:fs'; import path from 'node:path'; import sharp from 'sharp'; import { MeshoptSimplifier as MS } from 'meshoptimizer';
const [, , PICK, OUT, LIST] = process.argv, P = JSON.parse(fs.readFileSync(PICK)), ROOT = path.dirname(PICK); await MS.ready;
const b64 = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), ci = (p) => { if (fs.existsSync(p)) return p; const d = path.dirname(p); if (!fs.existsSync(d)) return null; const f = fs.readdirSync(d).find((x) => x.toLowerCase() === path.basename(p).toLowerCase()); return f ? path.join(d, f) : null; };
const out = {}, tex = new Map(); let total = 0;
for (const [id, q] of Object.entries(P)) {
  const file = path.join(ROOT, q.obj), dir = path.dirname(file), v = [], vt = [], vn = [], groups = new Map(), mtl = {}; let cur = 'def';
  for (const line of fs.readFileSync(file, 'latin1').replace(/\\\r?\n/g, ' ').split(/\r?\n/)) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'v') v.push(t.slice(1, 4).map(Number)); else if (t[0] === 'vt') vt.push(t.slice(1, 3).map(Number)); else if (t[0] === 'vn') vn.push(t.slice(1, 4).map(Number));
    else if (t[0] === 'usemtl') cur = t.slice(1).join(' ');
    else if (t[0] === 'mtllib') { const m = ci(path.join(dir, line.trim().slice(7).trim())); if (m) { let c = null; for (const l of fs.readFileSync(m, 'latin1').split(/\r?\n/)) { const s = l.trim().split(/\s+/); if (s[0] === 'newmtl') c = mtl[s.slice(1).join(' ')] = {}; else if (c && s[0] === 'Kd') c.kd = s.slice(1, 4).map(Number); else if (c && s[0] === 'Ks') c.ks = s.slice(1, 4).map(Number); else if (c && s[0] === 'Ns') c.ns = +s[1]; else if (c && s[0] === 'd') c.d = +s[1]; else if (c && s[0] === 'illum') c.il = +s[1]; else if (c && s[0] === 'map_Kd') c.map = ci(path.join(dir, l.trim().slice(7).trim())); } } }
    else if (t[0] === 'f') { if (!groups.has(cur)) groups.set(cur, []); const f = t.slice(1).map((x) => { const [a, b, c] = x.split('/').map(Number); return [a < 0 ? v.length + a : a - 1, b ? (b < 0 ? vt.length + b : b - 1) : -1, c ? (c < 0 ? vn.length + c : c - 1) : -1]; }); for (let k = 1; k < f.length - 1; k++) groups.get(cur).push(f[0], f[k], f[k + 1]); }
  }
  if (q.rot) { const r = q.rot.split(/\s+/).map(Number), R = (a) => [r[0] * a[0] + r[1] * a[1] + r[2] * a[2], r[3] * a[0] + r[4] * a[1] + r[5] * a[2], r[6] * a[0] + r[7] * a[1] + r[8] * a[2]]; for (const a of [v, vn]) a.forEach((x, i) => { a[i] = R(x); }); }
  const used = new Set([...groups.values()].flat().map((f) => f[0])), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; used.forEach((i) => v[i].forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }));
  const S = [q.w, q.h, q.d].map((x, k) => x / 100 / Math.max(1e-6, hi[k] - lo[k])), parts = [];
  const sumAll = [...groups.values()].reduce((s, g) => s + g.length / 3, 0), cap = q.cap ?? 14000;
  for (const [name, f] of groups) {
    const m = mtl[name] ?? {}, map = new Map(), p = [], n = [], u = [], idx = [];
    for (let k = 0; k < f.length; k++) { const [a, b, c] = f[k], key = `${a},${b},${c},${c < 0 ? (k / 3) | 0 : ''}`; let j = map.get(key); if (j === undefined) { j = p.length / 3; map.set(key, j); v[a].forEach((x, i) => p.push((x - (i === 1 ? lo[1] : (lo[i] + hi[i]) / 2)) * S[i])); let nr = vn[c]; if (!nr) { const t = k - (k % 3), [A, B, C] = [0, 1, 2].map((i) => v[f[t + i][0]].map((x, w) => x * S[w])), e = B.map((x, i) => x - A[i]), g = C.map((x, i) => x - A[i]); nr = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]; } else nr = nr.map((x, i) => x / S[i]); const l = Math.hypot(...nr) || 1; n.push(...nr.map((x) => x / l)); const w = vt[b] ?? [0, 0]; u.push(w[0], 1 - w[1]); } idx.push(j); }
    let I = Uint32Array.from(idx), F = Float32Array; const want = Math.max(24, Math.round((I.length / 3 / sumAll) * cap)) * 3;
    if (sumAll > cap && I.length > want) { const at = new Float32Array((p.length / 3) * 5); for (let i = 0; i < p.length / 3; i++) { at.set(n.slice(i * 3, i * 3 + 3), i * 5); at.set(u.slice(i * 2, i * 2 + 2), i * 5 + 3); } [I] = MS.simplifyWithAttributes(I, F.from(p), 3, at, 5, [0.3, 0.3, 0.3, 0.2, 0.2], null, want, 0.12, ['Prune']); }
    const rm = new Map(), o = []; I = I.map((i) => { if (!rm.has(i)) { rm.set(i, o.length); o.push(i); } return rm.get(i); }); if (!I.length) continue; total += I.length / 3;
    const g = (a, w) => o.flatMap((i) => a.slice(i * w, i * w + w)), pp = g(p, 3), mm = (k, f, z) => { let r = z; for (let i = k; i < pp.length; i += 3) r = f(r, pp[i]); return r; }, l2 = [0, 1, 2].map((k) => mm(k, Math.min, 1e9)), s2 = [0, 1, 2].map((k) => Math.max(1e-5, mm(k, Math.max, -1e9) - l2[k]));
    let mp = null; if (m.map) { if (!tex.has(m.map)) { const nm = `${id}-${path.basename(m.map).replace(/\.\w+$/, '').replace(/\W/g, '')}`; tex.set(m.map, nm); const im = sharp(m.map), a = (await im.metadata()).hasAlpha; if (!LIST) await sharp(m.map).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 90 }).toFile(`${OUT}/mebel-${nm}.webp`); tex.set(m.map, [nm, a]); } mp = tex.get(m.map); }
    parts.push({ m: name, kd: (m.kd ?? [0.8, 0.8, 0.8]).map((x) => +x.toFixed(3)), ks: Math.max(...(m.ks ?? [0])), ns: m.ns ?? 0, d: m.d ?? 1, map: mp?.[0], al: mp?.[1], il: m.il, w: o.length > 65535 ? 4 : 2, lo: l2.map((x) => +x.toFixed(4)), s: s2.map((x) => +x.toFixed(5)), p: b64(Uint16Array.from(pp, (x, i) => Math.round(((x - l2[i % 3]) / s2[i % 3]) * 65535))), nr: b64(Int8Array.from(g(n, 3), (x) => Math.round(x * 127))), uv: mp ? b64(Float32Array.from(g(u, 2))) : '', i: b64(o.length > 65535 ? I : Uint16Array.from(I)), n: I.length / 3 });
  }
  out[id] = { size: [q.w / 100, q.h / 100, q.d / 100], parts }; console.log(id, parts.map((x) => `${x.m}[${x.map ? 'MAP' : x.kd.map((c) => Math.round(c * 9)).join('')}${x.d < 1 ? ` d${x.d}` : ''}]${x.n}`).join(' '));
}
fs.mkdirSync(`${OUT}/model`, { recursive: true }); for (const [id, q] of Object.entries(out)) fs.writeFileSync(`${OUT}/model/${id}.json`, JSON.stringify(q)); console.log('JAMI', total);
