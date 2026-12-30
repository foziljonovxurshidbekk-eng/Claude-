// Daraxt va butalarning shakli: ez-tree (MIT) generatori. Shox va barg to'plamlari alohida yoziladi, barg surati src/tex/barg_*.webp
// Ishlatish: node tools/daraxt.mjs <ez-tree/src/lib nusxasi: textures.js bo'sh> src/maket/daraxt.json
import { writeFileSync } from 'node:fs'; import { pathToFileURL } from 'node:url'; import { resolve } from 'node:path';
const { Tree } = await import(pathToFileURL(resolve(process.argv[2], 'tree.js')));
const LIST = { // nom: [andoza, balandlik (m), o'zgartirish]
  Daraxt0: ['Ash Medium', 7.6, (o) => { o.seed = 11; }], Daraxt1: ['Oak Medium', 7.2, (o) => { o.seed = 7; }], Daraxt2: ['Ash Medium', 7.8, (o) => { o.seed = 402; o.branch.children[0] = 8; }],
  Daraxt3: ['Ash Small', 6.6, (o) => { o.seed = 95; }], Terak: ['Aspen Medium', 16.5, (o) => { o.seed = 3; o.branch.children[0] = 34; o.branch.start[1] = 0.12; o.branch.angle[1] = 38; o.leaves.count = 9; o.leaves.size = 2.7; }], Buta: ['Bush 1', 1.15, (o) => { o.seed = 5; }],
};
const pack = (v) => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; v.forEach((x, i) => { lo[i % 3] = Math.min(lo[i % 3], x); hi[i % 3] = Math.max(hi[i % 3], x); }); const s = hi.map((h, i) => Math.max(h - lo[i], 1e-6)); return { lo: lo.map((x) => +x.toFixed(4)), s: s.map((x) => +x.toFixed(4)), p: Buffer.from(Uint16Array.from(v, (x, i) => Math.round(((x - lo[i % 3]) / s[i % 3]) * 65535)).buffer).toString('base64') }; };
const out = {};
for (const [k, [preset, h, edit]] of Object.entries(LIST)) {
  const t = new Tree(); t.loadPreset(preset); edit(t.options); t.generate();
  const L = t.leaves.verts, W = t.branches.verts; let top = -1e9; for (let i = 1; i < L.length; i += 3) top = Math.max(top, L[i]); const f = h / top;
  // shoxlar bosqichma-bosqich yozilgan: tana, yo'g'on shoxlar, ingichka shoxlar. Eng ingichkalarini barg yopadi, ular olinmaydi
  const o = t.options.branch, tri = (l) => o.sections[l] * o.segments[l] * 6, n0 = tri(0), n1 = n0 + o.children[0] * tri(1), n2 = n1 + (o.levels > 2 ? o.children[0] * o.children[1] * tri(2) : 0);
  const I = t.branches.indices.slice(0, n2), V = W.slice(0, (Math.max(...I) + 1) * 3);
  out[k] = { barg: pack(L.map((x) => x * f)), ...(k === 'Buta' ? {} : { tana: { ...pack(V.map((x) => x * f)), i: Buffer.from(Uint16Array.from(I).buffer).toString('base64'), w: 2 }, yaqin: n2, uzoq: k === 'Terak' ? n0 : n1 }) };
  console.log(k, 'barg', L.length / 12, 'tana', n2 / 3, n1 / 3);
}
writeFileSync(process.argv[3], JSON.stringify(out));
