// MEBEL: haqiqiy 3D modellar (src/mebel, mualliflari public/mebel-litsenziya.txt da). Joylashuvi src/plans.js da.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { roomLit, canvasTex, box, M } from './kit.js';
import { bytes } from './tex.js';
import { picture } from './ktx.js';
const files = import.meta.glob('./mebel/model/*.json', { import: 'default' });
const DATA = {}; let job = null, ready = false;
/** Mebel sahna ochilgach orqa fonda, birma-bir yuklanadi: ochilish uni kutmaydi, kamera harakati ham uzilmaydi. */
export const loadFurniture = () => (job ??= (async () => {
  const todo = Object.entries(files), one = async () => { for (let q; (q = todo.shift());) { DATA[q[0].slice(14, -5)] = await q[1](); await new Promise((r) => setTimeout(r)); } };
  await Promise.all([one(), one(), one(), one()]); ready = true;
})().catch((e) => { job = null; throw e; }));
export const furnitureReady = () => ready;

// --- materiallar: mato to'qimasi, yog'och, metall, chinni har biri o'zicha yaltiraydi
const weave = canvasTex(256, (g, s) => { g.fillStyle = '#808080'; g.fillRect(0, 0, s, s); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const u = (x + y) % 2; g.fillStyle = u ? `rgba(255,255,255,${0.25 + Math.random() * 0.2})` : `rgba(0,0,0,${0.2 + Math.random() * 0.2})`; g.fillRect(x * 8 + 1, y * 8 + 1, u ? 7 : 6, u ? 6 : 7); } }, 0.16);
weave.colorSpace = T.NoColorSpace;
const rugT = canvasTex(1024, (g, s) => {
  g.fillStyle = '#d9d0c1'; g.fillRect(0, 0, s, s); g.strokeStyle = '#8c8272'; g.lineWidth = 5; for (const m of [36, 56]) g.strokeRect(m, m, s - 2 * m, s - 2 * m);
  g.lineWidth = 4; for (let i = -8; i < 17; i++) for (const d of [1, -1]) { g.save(); g.beginPath(); g.rect(70, 70, s - 140, s - 140); g.clip(); g.beginPath(); g.moveTo(i * 128, d > 0 ? 0 : s); g.lineTo(i * 128 + s / 2, d > 0 ? s : 0); g.stroke(); g.restore(); }
  for (let i = 0; i < 60000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,250,240' : '70,60,48'},.1)`; g.fillRect(Math.random() * s, Math.random() * s, 2, 5); }
}, 1);
const std = (o) => roomLit(new T.MeshStandardMaterial(o));
const FAB = { bumpMap: weave, bumpScale: 1.4, roughness: 0.96 };
export const lampShade = new T.MeshStandardMaterial({ color: '#f3e6cf', roughness: 0.9, emissive: '#ffc983', emissiveIntensity: 0, side: T.DoubleSide });
const X = { white: std({ color: '#eceae6', roughness: 0.45 }), steel: std({ color: '#b9bec1', metalness: 0.9, roughness: 0.28 }), dark: std({ color: '#26282a', roughness: 0.45 }), oak: std({ color: '#a5825c', roughness: 0.6 }), stone: std({ color: '#55575a', roughness: 0.35 }), rug: std({ map: rugT, roughness: 1 }), rug2: std({ color: '#8d8a83', ...FAB }), wood: M.door, black: std({ color: '#0d0f10', roughness: 0.1 }), top: std({ color: '#d9d6cf', roughness: 0.3 }), splash: std({ color: '#cfcbc2', roughness: 0.35 }), glowstrip: lampShade };
export const ceilLamp = new T.MeshStandardMaterial({ color: '#f5f3ee', roughness: 0.6, emissive: '#ffdcb0', emissiveIntensity: 0 });
const glass = new T.MeshStandardMaterial({ color: '#dfeaea', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false });
const goods = ['#a8483a', '#c99a45', '#3f7391', '#5f8a53', '#dcd5c6'].map((c) => std({ color: c, roughness: 0.6 }));
// Rang uyg'unligi: iliq kulrang mato, eman, oq fasad
const TINT = {
  bed: { couch: '#c9c0b2', mattress: '#efece6', sheet: '#8b9a94', bianco: '#f4f2ee', leftPillow: '#f1eee8', rightPillow: '#f1eee8', bed: '#6f5a45' },
  bed2: { Pillow: '#f3f0ea', Bed: '#efece6', Blanquet: '#a99c8b', Mattress: '#f0ede7', Frame: '#dad4ca' },
  sofa: { Cushion: '#8d8a83', Base: '#77746e' }, corner: { dark_fabric: '#9a958b' }, arm2: { TEXTILE_generic: '#a7683f' }, towel: { brown: '#cfc8bc', 'fabric.brown.smooth': '#cfc8bc' }, washer: { 'red-plastic': '#888' }, desk: { white_wood: '#e9e6e0' },
};
const isFab = /pillow|couch|mattress|sheet|bianco|blanquet|cushion|^base$|fabric|textile|beige|cosins|jacket|brown|^bed$|bathmat|beige_/i, isMetal = /metal|alu|handle|steel|chrome|rail|grip|inox|feet|legs$|knife|spoon|fork|cromo|galvan/i, isCer = /porcelain|ceramic|bath-plastic|pica|crockery/i, isGlass = /glass|vidro|pane|mirror|reflect/i;
const mats = new Map();
function material(id, q) {
  const key = `${id}|${q.m}`; if (mats.has(key)) return mats.get(key);
  let m; const col = TINT[id]?.[q.m], o = { color: col ?? new T.Color().setRGB(...q.kd, T.SRGBColorSpace) };
  if (q.map && id !== 'corner') { const t = picture(`mebel/mebel-${q.map}`, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8 }, () => { if (m.userData.late) { m.map = t; m.color.set('#fff'); m.needsUpdate = true; } }); o.map = t; if (q.al) { o.alphaTest = 0.4; o.side = T.DoubleSide; } }
  if (/shade|lamp_tile/i.test(q.m)) m = lampShade;
  else if (/mirror|reflect/i.test(q.m)) m = std({ color: '#c8d0d2', metalness: 1, roughness: 0.04 });
  else if (/screen|cooker/i.test(q.m) || id === 'cooktop') m = std({ ...o, color: '#111', map: id === 'cooktop' ? o.map : null, roughness: 0.08 });
  else if (isGlass.test(q.m) && q.d < 1) m = std({ color: '#b9c9cc', transparent: true, opacity: 0.3, roughness: 0.05, depthWrite: false });
  else if (isCer.test(q.m)) m = std({ color: '#f4f3f0', roughness: 0.1 });
  else if (isFab.test(q.m)) m = std({ ...o, ...FAB, ...(q.map ? { bumpMap: null } : {}) });
  else if (isMetal.test(q.m)) m = std({ ...o, metalness: 0.85, roughness: 0.3 });
  else m = std({ ...o, roughness: q.map ? 0.58 : q.ns > 80 ? 0.3 : 0.5 });
  // tekstura yuklanguncha mebel o'z rangida turadi, qora ko'rinmaydi
  if (m.map) { m.userData.late = true; if (!m.map.image) { if (!q.al) m.map = null; m.color.set('#a08c74'); } else m.color.set('#fff'); }
  if (id === 'clothes' || id === 'ficus') m.side = T.DoubleSide;
  mats.set(key, m); return m;
}
const CURTAIN = std({ color: '#d6cfc2', roughness: 0.95, side: T.DoubleSide });
/** Parda: burmalari yumshoq to'lqin, polgacha tushadi. */
const drape = (l, h = 2.55) => { const g = new T.PlaneGeometry(l, h, 48, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) { a.setZ(i, Math.sin((a.getX(i) / l) * Math.PI * 9) * 0.035); a.setY(i, a.getY(i) + h / 2 + 0.02); } g.computeVertexNormals(); return g; };
const geos = new Map();
/** Modelning shakllari: [material, shakl]. Asosi y = 0 da, orqasi -z da. */
function model(id) {
  if (geos.has(id)) return geos.get(id);
  const r = DATA[id].parts.map((q) => {
    const p = new Uint16Array(bytes(q.p)), a = new Float32Array(p.length); for (let k = 0; k < p.length; k++) a[k] = q.lo[k % 3] + (p[k] / 65535) * q.s[k % 3];
    const n = new Int8Array(bytes(q.nr)), nf = Float32Array.from(n, (x) => x / 127), cnt = a.length / 3; let uv;
    if (q.uv) uv = new Float32Array(bytes(q.uv)); else { uv = new Float32Array(cnt * 2); for (let i = 0; i < cnt; i++) { const [x, y, z] = [0, 1, 2].map((k) => Math.abs(nf[i * 3 + k])); uv[i * 2] = x > y && x > z ? a[i * 3 + 2] : a[i * 3]; uv[i * 2 + 1] = y > x && y > z ? a[i * 3 + 2] : a[i * 3 + 1]; } }
    const idx = q.w === 4 ? new Uint32Array(bytes(q.i)) : new Uint16Array(bytes(q.i));
    return [material(id, q), new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)).setAttribute('normal', new T.BufferAttribute(nf, 3)).setAttribute('uv', new T.BufferAttribute(uv, 2)).setIndex(new T.BufferAttribute(Uint32Array.from(idx), 1))];
  });
  geos.set(id, r); return r;
}
const bx = (w, h, d) => box(w, h, d, 0, 0, 0);

// --- to'plamlar. m(model, x, y, z, burilish, [kattalik]) — tayyor model; p(material, shakl, x, y, z) — oddiy qism
let IN = false, HT = 2.38; // baland mebelning tepasi: ichkarida yurganda shift, tepadan ko'rinishda devor kesimi
const make = {
  bed(m, p, w = 1.75) { const k = w / 1.889; m('bed', 0, 0, 0, 0, [k, 0.95, 0.94]); },
  bed2(m, p, w = 1.8) { const k = w / 2.022; m('bed2', 0, 0, 0, 0, [k, k, 0.93]); },
  night(m) { m('nightstand', 0, 0, 0); m('lamp', 0, 0.454, 0, 0, 0.95); },
  wardrobe(m, p, l = 1.735) { m('wardrobe', 0, 0, 0, 0, [l / 1.735, 1.05, 1]); },
  wardrobe2(m, p, l = 2) { m('wardrobe2', 0, 0, 0, 0, [l / 2, 0.95, 0.95]); },
  dresser(m, p, l = 1.4) { m('dresser', 0, 0, 0, 0, [l / 1.605, 1, 0.85]); m('plant2', l / 2 - 0.24, 0.81, 0, 0, 0.45); },
  chest(m, p, l = 1.4) { m('dresser', 0, 0, 0, 0, [l / 1.605, 1, 0.85]); },
  sofa(m, p, l = 1.95) { m('sofa', 0, 0, 0, 0, [l / 2.01, 0.96, 0.9]); },
  corner(m, p, l = 2.3, side = 1, d = 1.6) { m('corner', 0, 0, 0, 0, [(side * l) / 2.3, 0.93, d / 1.6]); }, // G shaklidagi divan
  panel(m, p, l = 2.6) { p(X.wood, bx(l, 1.15, 0.15), 0, 0.575, 0); },
  arm(m) { m('arm', 0, 0, 0, 0, 0.95); }, arm2(m) { m('arm2', 0, 0, 0); },
  tv(m, p, l = 1.4) { m('tvstand', 0, 0, 0, 0, [l / 1.351, 0.85, 0.76]); m('tv', 0, 0.68, -0.12, 0, 1.15); },
  tvwall(m) { m('tv', 0, 0.95, 0, 0, 1.15); },
  rug(m, p, l = 2.2, n = 1.7) { p(X.rug, new T.PlaneGeometry(l, n).rotateX(-Math.PI / 2), 0, 0.022, 0); },
  coffee(m) { m('coffee', 0, 0.01, 0, 0, [0.72, 0.85, 0.68]); },
  bookcase(m) { m('bookcase', 0, 0, 0, 0, [0.95, 0.91, 0.9]); },
  table(m, p, l = 1.4, n = 4) { // n: stullar soni; stol orqasi (-z) devorga
    m('table', 0, 0, 0, 0, [l / 1.5, 1, 1.05]); const at = l / 4 + 0.02, front = [[-at, 0.5, 180], [at, 0.5, 180]], ends = [[l / 2 + 0.2, 0, -90], [-l / 2 - 0.2, 0, 90]];
    for (const [x, z, a] of n === 5 ? [[0, 0.46, 180], ...ends] : [...front, ...ends].slice(0, n)) m('chair', x, 0, z, a); m('apples', 0, 0.75, -0.08, 0, 0.8);
  },
  table2(m, p, l = 0.9) { m('table', 0, 0, 0, 0, [l / 1.5, 1, 0.95]); for (const s of [1, -1]) m('chair', s * (l / 2 + 0.17), 0, 0, -90 * s); m('apples', 0, 0.75, -0.05, 0, 0.7); },
  /** Oshxona devordan devorgacha: bo'laklar eni uzunlikka moslanadi, ustki shkaflar shiftgacha. K burchak, F muzlatgich, H pech ustuni, P tor shkaf, S moyka, C plita, W va B pastki shkaf. */
  kitchen(m, p, len, run) {
    const want = { F: 0.6, H: 0.6, P: 0.42, K: 0.62, S: 0.7, C: 0.6, W: 0.6, B: 0.55 }, fix = { F: 1, K: 1, C: 1 }, sum = (q) => [...run].reduce((s, k) => s + (q(k) ? want[k] : 0), 0), flex = (len - sum((k) => fix[k])) / sum((k) => !fix[k]), top = HT;
    let x = -len / 2; const spans = [], part = (mat, a, c, y0, y1, z0, z1) => p(mat, bx(c - a, y1 - y0, z1 - z0), (a + c) / 2, (y0 + y1) / 2, (z0 + z1) / 2), G = 0.004;
    const front = (mat, a, c, y0, y1, z) => part(mat, a + G, c - G, y0 + G, y1 - G, z, z + 0.018);
    for (const k of run) { const w = want[k] * (fix[k] ? 1 : flex), a = x, c = (x += w);
      if (k === 'F' || k === 'H' || k === 'P') { // baland ustun
        part(X.dark, a + 0.004, c - 0.004, 0, top - 0.02, -0.3, 0.28); part(X.white, a, c, top - 0.02, top, -0.3, 0.285); part(X.white, a, a + 0.016, 0.08, top, -0.3, 0.285); part(X.white, c - 0.016, c, 0.08, top, -0.3, 0.285);
        for (const [y0, y1] of k === 'F' ? [[0.08, 0.8], [0.8, 2.12], [2.12, top]] : k === 'H' ? [[0.08, 0.8], [1.78, 2.12], [2.12, top]] : [[0.08, 2.12], [2.12, top]]) front(X.white, a, c, y0, y1, 0.282);
        if (k === 'H') for (const [y0, y1] of [[0.8, 1.38], [1.38, 1.78]]) { front(X.black, a, c, y0, y1, 0.284); part(X.steel, a + 0.06, c - 0.06, y1 - 0.07, y1 - 0.055, 0.32, 0.335); }
        if (k === 'F') for (const y of [0.55, 0.86]) part(X.steel, c - 0.05, c - 0.035, y, y + 0.2 + (y > 0.6 ? 0.3 : 0), 0.3, 0.325);
        continue;
      }
      spans.push([a, c, k]); part(X.dark, a, c, 0, 0.86, -0.3, 0.24);
      if (k !== 'K') for (const [y0, y1] of k === 'C' || k === 'B' ? [[0.1, 0.45], [0.45, 0.82]] : [[0.1, 0.82]]) { const n = k === 'S' && c - a > 0.62 ? 2 : 1; for (let i = 0; i < n; i++) front(X.wood, a + ((c - a) * i) / n, a + ((c - a) * (i + 1)) / n, y0, y1, 0.262); part(X.dark, a, c, 0.1, 0.84, 0.24, 0.26); }
      if (!IN) { if (k === 'C') m('cooktop', (a + c) / 2, 0.905, -0.02); continue; } // tepadan qaralganda ustki shkaf stolni to'smaydi
      const u = Math.max(1, Math.round((c - a) / 0.62)); part(X.dark, a, c, 1.5, top, -0.3, 0.03); // ustki shkaf
      for (const [y0, y1] of [[1.48, 2.12], [2.12, top]]) for (let i = 0; i < u; i++) front(X.white, a + ((c - a) * i) / u, a + ((c - a) * (i + 1)) / u, y0, y1, 0.032);
      if (k === 'C') { const q = (a + c) / 2; m('cooktop', q, 0.905, -0.02); part(X.steel, a + 0.03, c - 0.03, 1.455, 1.48, -0.28, 0.06); }
    }
    if (!spans.length) return; const [a, c] = [spans[0][0], spans.at(-1)[1]], S = spans.find((q) => q[2] === 'S'), sx = S && (S[0] + S[1]) / 2;
    for (const [u, w] of [[a - 0.003, a + 0.012], [c - 0.012, c + 0.003]]) { part(X.white, u, w, 0, 0.862, -0.3, 0.28); if (IN) part(X.white, u, w, 1.48, top, -0.3, 0.05); }
    part(X.splash, a, c, 0.9, 1.5, -0.3, -0.288); if (IN) part(X.glowstrip, a + 0.02, c - 0.02, 1.47, 1.478, -0.02, 0);
    if (!S) part(X.top, a, c, 0.862, 0.9, -0.3, 0.3);
    else { // moyka o'rni stol ustida ochiq
      const r = 0.25; part(X.top, a, sx - r, 0.862, 0.9, -0.3, 0.3); part(X.top, sx + r, c, 0.862, 0.9, -0.3, 0.3); part(X.top, sx - r, sx + r, 0.862, 0.9, -0.3, -0.19); part(X.top, sx - r, sx + r, 0.862, 0.9, 0.2, 0.3);
      part(X.steel, sx - r, sx + r, 0.861, 0.866, -0.19, 0.2); for (const [q, w] of [[sx - r, sx - r + 0.012], [sx + r - 0.012, sx + r]]) part(X.steel, q, w, 0.865, 0.904, -0.19, 0.2); part(X.steel, sx - r, sx + r, 0.865, 0.904, -0.19, -0.178); part(X.steel, sx - r, sx + r, 0.865, 0.904, 0.188, 0.2);
      p(X.steel, new T.CylinderGeometry(0.014, 0.016, 0.26, 14), sx, 1.03, -0.235); p(X.steel, new T.TorusGeometry(0.08, 0.012, 10, 20, Math.PI).rotateY(Math.PI / 2), sx, 1.16, -0.155); p(X.steel, new T.CylinderGeometry(0.012, 0.012, 0.05, 12), sx, 1.135, -0.075);
    }
    const B = spans.find((q) => q[2] === 'B'); if (B) m('kettle', (B[0] + B[1]) / 2, 0.9, -0.08, 30);
  },
  /** O'rnatma garderob: eni devorga, bo'yi shiftga taqaladi. */
  closet(m, p, l) {
    const n = Math.max(2, Math.round(l / 0.5)), w = l / n; p(X.dark, bx(l - 0.03, HT - 0.02, 0.56), 0, HT / 2 - 0.01, -0.02); for (const e of [-1, 1]) p(X.white, bx(0.018, HT, 0.585), e * (l / 2 - 0.009), HT / 2, -0.007); p(X.white, bx(l, 0.02, 0.575), 0, HT - 0.01, -0.012); p(X.white, bx(l, 0.07, 0.575), 0, 0.035, -0.012);
    for (let i = 0; i < n; i++) { const x = -l / 2 + w * (i + 0.5), mat = i === 0 || i === n - 1 || n < 4 ? X.white : X.wood; for (const [a, b] of [[0.07, 2.3], [2.3, HT]]) if (b - a > 0.05) p(mat, bx(w - 0.008, b - a - 0.008, 0.02), x, (a + b) / 2, 0.275); p(X.dark, bx(0.012, 0.5, 0.02), x + (i % 2 ? -1 : 1) * (w / 2 - 0.045), 1.1, 0.293); }
  },
  /** Kirish eshigi yonidagi joy: o'rindiq, tagida oyoq kiyim, ustida ilgich, tepasi yopiq shkaf. */
  entry(m, p, l) {
    const b = bx; p(X.wood, b(l, HT, 0.02), 0, HT / 2, -0.18); p(X.white, b(l, HT - 2.05, 0.34), 0, (HT + 2.05) / 2, 0); for (let i = 1; i < 3; i++) p(X.dark, b(0.004, HT - 2.05, 0.004), -l / 2 + (l * i) / 3, (HT + 2.05) / 2, 0.171);
    p(X.wood, b(l, 0.04, 0.36), 0, 0.45, 0.01); p(X.white, b(l, 0.025, 0.34), 0, 0.04, 0); p(X.white, b(l, 0.02, 0.34), 0, 0.245, 0); for (const x of [-l / 2 + 0.0125, 0, l / 2 - 0.0125]) p(X.white, b(0.025, 0.43, 0.34), x, 0.215, 0);
    p(X.rug2, b(l - 0.04, 0.05, 0.34), 0, 0.495, 0.01); for (const x of [-l / 4, l / 4]) for (const y of [0.053, 0.256]) m('shoes', x, y, 0, 0, 0.8);
    for (let i = 0; i < 6; i++) p(X.dark, b(0.02, 0.05, 0.05), -l / 2 + (l * (i + 0.5)) / 6, 1.75, -0.145); m('clothes', -l / 5, 0.78, -0.02, 0, [0.9, 0.85, 0.6]);
  },
  /** Dush: past poddon, oyna to'siq, tropik dush. sides: oynali tomonlari. */
  shower(m, p, l = 1, n = 0.9, sides = 'F') {
    const h = 2.02, t = 0.008, zb = -n / 2; p(M.kafel, bx(l, HT, 0.014), 0, HT / 2, zb + 0.012); p(X.white, bx(l, 0.05, n), 0, 0.01, 0); p(X.steel, bx(0.3, 0.004, 0.06), 0, 0.037, zb + 0.12);
    const pane = (w, x, z, side) => { const q = (a, y, c) => (side ? bx(c, y, a) : bx(a, y, c)); p(glass, q(w, h - 0.06, t), x, 0.035 + h / 2, z); for (const y of [0.045, h + 0.01]) p(X.steel, q(w, 0.022, 0.022), x, y, z); };
    if (sides.includes('F')) { pane(l - 0.02, 0, n / 2 - 0.015); p(X.steel, bx(0.018, h - 0.05, 0.02), 0, 0.03 + h / 2, n / 2 - 0.015); p(X.steel, bx(0.018, 0.42, 0.03), 0.07, 1.05, n / 2 + 0.012); }
    for (const [k, e] of [['L', -1], ['R', 1]]) if (sides.includes(k)) { pane(n - 0.02, e * (l / 2 - 0.015), 0, true); p(X.steel, bx(0.022, h, 0.022), e * (l / 2 - 0.015), 0.03 + h / 2, n / 2 - 0.015); }
    p(X.steel, new T.CylinderGeometry(0.011, 0.011, 1.15, 12), 0, 1.62, zb + 0.05); p(X.steel, bx(0.02, 0.02, 0.32), 0, 2.19, zb + 0.2); p(X.steel, new T.CylinderGeometry(0.115, 0.115, 0.012, 28), 0, 2.17, zb + 0.36); p(X.steel, bx(0.26, 0.045, 0.06), 0, 1.05, zb + 0.05);
    p(X.steel, new T.CylinderGeometry(0.045, 0.03, 0.03, 20).rotateX(1.1), 0.1, 1.72, zb + 0.1); p(X.steel, bx(0.24, 0.015, 0.1), -l / 2 + 0.2, 1.25, zb + 0.06); for (const [x, c] of [[-0.05, X.white], [0.03, X.dark]]) p(c, new T.CylinderGeometry(0.025, 0.025, 0.16, 14), -l / 2 + 0.2 + x, 1.34, zb + 0.06);
  }, toilet(m) { m('toilet', 0, 0, 0, 0, [0.84, 1, 0.76]); },
  basin(m, p, l = 0.6) { m('vanity', 0, 0, 0, 0, [l / 0.904, 0.92, 0.66]); p(X.steel, bx(l * 0.9 + 0.03, 0.83, 0.02), 0, 1.6, -0.215); p(mirror, bx(l * 0.9, 0.8, 0.01), 0, 1.6, -0.2); },
  washer(m) { m('washer', 0, 0, 0); }, mat(m) { m('mat', 0, 0.015, 0); }, towel(m) { m('towel', 0, 0.55, 0, 0, 0.9); },
  hanger(m) { m('hanger', 0, 1.72, 0, 0, 1.6); m('clothes', 0, 0.75, 0.16, 0, [1, 0.85, 0.8]); m('shoes', 0.1, 0.02, 0.12); },
  desk(m) { m('desk', 0, 0, 0); m('laptop', -0.1, 0.746, 0.02); m('chair', -0.1, 0, 0.5, 180); },
  ficus(m) { m('plant2', 0, 0, 0, 40, [0.95, 1.45, 0.95]); }, plant(m, p, k = 1.1) { m('plant2', 0, 0, 0, 0, k); },
  // do'kon jihozlari
  toiletS(m) { make.toilet(m); }, sink(m) { m('basin', 0, 0.45, 0, 0, [0.8, 0.9, 0.75]); },
  counter(m, p, l = 2) { p(X.oak, bx(l, 1, 0.6), 0, 0.5, 0); p(X.stone, bx(l + 0.1, 0.05, 0.7), 0, 1.02, 0); m('laptop', 0.3, 1.045, 0, 180); },
  shelf(m, p, l = 2.4) { for (const y of [0.15, 0.6, 1.05, 1.5]) p(X.white, bx(l, 0.03, 0.7), 0, y, 0); p(X.steel, bx(l, 1.5, 0.03), 0, 0.75, 0); for (const z of [-0.2, 0.2]) for (const y of [0.165, 0.615, 1.065]) for (let i = 0; i < l / 0.2 - 1; i++) { const h = 0.2 + ((i * 7 + (z > 0 ? 3 : 0)) % 5) * 0.03, c = Math.floor((i + (z > 0 ? 4 : 0)) / 3); p(goods[(c * 3 + Math.round(y * 5)) % 5], bx(0.15, h, 0.22), -l / 2 + 0.2 + i * 0.2, y + h / 2, z); } },
  rack(m, p, l = 4) { for (const y of [0.2, 0.8, 1.4]) { p(X.steel, bx(l, 0.03, 0.45), 0, y, 0); for (let i = 0; i < l / 0.32 - 1; i++) { const h = 0.24 + ((i * 5) % 4) * 0.04; p(goods[(Math.floor(i / 2) + Math.round(y * 5)) % 5], bx(0.26, h, 0.32), -l / 2 + 0.3 + i * 0.32, y + 0.015 + h / 2, 0); } } },
};
const mirror = std({ color: '#d5dcde', metalness: 1, roughness: 0.03 });
const SOFT = new Set(['rug', 'mat', 'towel', 'tvwall']);

/** Qavat ko'rinishi uchun yengil nusxa: mayda uchlar bitta to'rga yig'iladi, uzoqdan farqi bilinmaydi. */
const LITE = new WeakMap();
function lite(g) {
  if (LITE.has(g)) return LITE.get(g); let r = g; const p = g.attributes.position, n = g.index ? g.index.count : p.count;
  if (n > 900) {
    g.computeBoundingBox(); const s = g.boundingBox.getSize(new T.Vector3()), q = Math.max(s.x, s.y, s.z) / 44, first = new Map(), to = new Uint32Array(p.count), ix = [];
    for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) / q)},${Math.round(p.getY(i) / q)},${Math.round(p.getZ(i) / q)}`; if (!first.has(k)) first.set(k, i); to[i] = first.get(k); }
    const at = (i) => to[g.index ? g.index.getX(i) : i], seen = new Set(); for (let i = 0; i < n; i += 3) { const a = at(i), b = at(i + 1), c = at(i + 2); if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (!seen.has(k)) { seen.add(k); ix.push(a, b, c); } }
    r = g.clone(); r.setIndex(ix);
  }
  LITE.set(g, r); return r;
}
// Rasmsiz jihozlar (bo'yoq, metall, mato): rangi va yaltirashi shaklning o'ziga yoziladi, shunda o'nlab material bitta buyruqda chiziladi
const mixes = new Map();
function mixed(src) {
  const key = `${src.bumpMap ? 1 : 0}${src.side}`; if (mixes.has(key)) return mixes.get(key);
  const m = std({ vertexColors: true, roughness: 1, metalness: 1, side: src.side, ...(src.bumpMap ? { bumpMap: src.bumpMap, bumpScale: src.bumpScale } : {}) }), base = m.onBeforeCompile, pk = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => { base(s, r); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 rm; varying vec2 vRm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRm = rm;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRm;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vRm.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vRm.y;'); };
  m.customProgramCacheKey = () => `${pk}rm`; mixes.set(key, m); return m;
}
const plain = (m) => m.isMeshStandardMaterial && !m.map && !m.userData.late && !m.transparent && !m.alphaTest && !m.vertexColors && !m.emissive.getHex() && !m.normalMap && !m.roughnessMap;
/** Bir nechta xonadon mebelini materiallar bo'yicha bitta guruhga yig'adi. items: [{ group, furniture }] */
export function joinFurniture(items, paint = true) {
  const by = new Map(), out = new T.Group();
  for (const { group, furniture } of items) for (const m of furniture.children) { if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(m.geometry.translate(group.position.x, 0, group.position.z)); }
  for (const [mat, list] of [...by]) if (paint && plain(mat)) { // bo'yalgan jihozlar umumiy materialga o'tadi
    const to = mixed(mat); if (!by.has(to)) by.set(to, []);
    for (const g of list) { const n = g.attributes.position.count, c = new Float32Array(n * 3), r = new Float32Array(n * 2); for (let i = 0; i < n; i++) { mat.color.toArray(c, i * 3); r[i * 2] = mat.roughness; r[i * 2 + 1] = mat.metalness; } g.setAttribute('color', new T.BufferAttribute(c, 3)).setAttribute('rm', new T.BufferAttribute(r, 2)); by.get(to).push(g); }
    by.delete(mat);
  }
  for (const [mat, list] of by) { const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.transparent; m.receiveShadow = true; out.add(m); list.forEach((k) => k.dispose()); }
  return out;
}

/** Xonadon mebeli: bir materialdagi hamma detallar bitta shaklga yig'iladi (tez chizilishi uchun). */
export function furnish(plan, light = false, tall = 0) {
  const g = new T.Group(), boxes = (g.userData.boxes = []), b3 = new T.Box3(), by = new Map(), o = new T.Object3D(), c = new T.Object3D(); o.add(c);
  const roomAt = (x, z) => plan.list.findIndex((q) => q.parts.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d));
  IN = !!tall; HT = tall ? tall - 0.02 : 2.38;
  const one = (t, x, z, a, l, n, d, y0 = 0.015) => {
    if (!ready) return; // hali yuklanmoqda: kelishi bilan main.js xonadonni qayta yig'adi
    const area = new T.Box3(), put = (mat, geo) => { const k = (light ? lite(geo) : geo).clone(); k.applyMatrix4(c.matrixWorld); if (!k.index) k.setIndex([...Array(k.attributes.position.count).keys()]); if (c.matrixWorld.determinant() < 0) { const i = k.index.array; for (let j = 0; j < i.length; j += 3) [i[j], i[j + 1]] = [i[j + 1], i[j]]; } k.computeBoundingBox(); area.union(b3.copy(k.boundingBox)); k.userData = { room: roomAt(x, z) }; if (!by.has(mat)) by.set(mat, []); by.get(mat).push(k); };
    const at = (px, py, pz, ry, s) => { o.position.set(x, y0, z); o.rotation.y = T.MathUtils.degToRad(a); c.position.set(px, py, pz); c.rotation.set(0, T.MathUtils.degToRad(ry), 0); Array.isArray(s) ? c.scale.set(...s) : c.scale.setScalar(s); o.updateMatrixWorld(true); };
    const m = (id, px, py, pz, ry = 0, s = 1) => { at(px, py, pz, ry, s); for (const [mat, geo] of model(id)) put(mat, geo); };
    const p = (mat, geo, px, py, pz) => { at(px, py, pz, 0, 1); put(mat, geo); };
    if (t === 'curtain') { p(CURTAIN, drape(l, tall ? tall - 0.03 : undefined), 0, 0, 0); return; }
    make[t](m, p, l, n, d); if (!SOFT.has(t)) boxes.push([area.min.x, area.min.z, area.max.x - area.min.x, area.max.z - area.min.z]);
  };
  for (const q of plan.furniture) one(...q);
  // pardalar: har deraza yonida, xona tomonda
  const inRoom = (x, z) => plan.list.find((q) => q.f === 'wood' && q.parts.some(([a, b, w, d]) => x > a && x < a + w && z > b && z < b + d));
  for (const q of plan.opens) if (q.t === 'win') { const [x, z, w, d] = q.r, h = w > d, L = h ? w : d; for (const s of [1, -1]) { const px = h ? x + w / 2 : s > 0 ? x + w + 0.09 : x - 0.09, pz = h ? (s > 0 ? z + d + 0.09 : z - 0.09) : z + d / 2; if (inRoom(px, pz)) for (const e of [-1, 1]) { const off = e * (L / 2 - 0.04); if (inRoom(h ? px + off : px, h ? pz : pz + off)) one('curtain', h ? px + off : px, h ? pz : pz + off, h ? 0 : 90, 0.34); } } }
  for (const [mat, all] of by) { // ko'z balandligida har xona alohida: ko'rinmagan xonaning mebeli chizilmaydi
    const sets = new Map(); for (const k of all) { const r = tall ? k.userData.room : -1; if (!sets.has(r)) sets.set(r, []); sets.get(r).push(k); }
    for (const [r, list] of sets) { const m = new T.Mesh(mergeGeometries(list), mat); m.castShadow = !mat.transparent; m.receiveShadow = true; if (r >= 0) m.userData.room = r; g.add(m); list.forEach((k) => k.dispose()); }
  }
  return g;
}
