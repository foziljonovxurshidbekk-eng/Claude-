// YORUG'LIK: har nuqtaga osmonning qancha qismi ko'rinishi (uylar va daraxtlar to'sgani) va tunda ko'cha chiroqlaridan qancha nur yetishi.
// Bir marta hisoblanib 3D to'rga yoziladi; shaderda quyoshdan boshqa hamma yorug'lik shunga ko'paytiriladi. Manbasiz yorug'lik yo'q.
import * as T from 'three';
import { HOUSE } from './plans.js';
import { BLOCKS } from './data.js';

const LO = [-184, 0, -50], HI = [226, 24, 62], N = [205, 12, 56];
const shared = (v) => { v.clone = () => v; return v; };
const tex = () => { const t = new T.Data3DTexture(new Uint16Array(N[0] * N[1] * N[2] * 4), ...N); t.format = T.RGBAFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.data = t.image.data; return shared(t); };
const sky = tex(), lamp = tex(), k = shared(new T.Vector4(0, 1, 0, 0)), room = shared(new T.Vector4(1, 1, 0, 0)), roomY = shared(new T.Vector2(1e4, 0));
const v3 = (a) => `vec3(${a.map((x) => x.toFixed(1)).join(',')})`;

for (const id of ['lambert', 'phong', 'toon', 'standard', 'physical']) Object.assign(T.ShaderLib[id].uniforms, { skyV: { value: sky }, lampV: { value: lamp }, lightK: { value: k }, roomR: { value: room }, roomY: { value: roomY } });
T.ShaderChunk.lights_pars_begin += `
uniform highp sampler3D skyV, lampV; uniform vec4 lightK, roomR; uniform vec2 roomY;`;
T.ShaderChunk.lights_fragment_maps += `
#if defined( RE_IndirectDiffuse )
{ vec3 wp = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz, wn = inverseTransformDirection(geometryNormal, viewMatrix);
  vec3 q = (wp + wn * 1.5 - ${v3(LO)}) / ${v3(HI.map((h, i) => h - LO[i]))}, e = smoothstep(vec3(0.), vec3(.04, .001, .08), q) * smoothstep(vec3(0.), vec3(.04, .12, .08), 1. - q); float inside = e.x * e.z * e.y;
  float vis = 1.; vec3 lampE = vec3(0.);
  if (wp.x > roomR.x && wp.z > roomR.y && wp.x < roomR.z && wp.z < roomR.w && wp.y > roomY.x) vis = roomY.y;
  else if (inside > 0.) { vec4 s = texture(skyV, q); vis = mix(1., clamp(s.x + 2.3 * dot(s.yzw, wn), .06, 1.), inside); vec4 l = texture(lampV, q); lampE = vec3(7., 5., 3.) * max(0., l.x + 1.6 * dot(l.yzw, wn)) * lightK.x * inside; }
  irradiance = irradiance * vis + lampE;
  #if defined( RE_IndirectSpecular )
  radiance *= mix(.3, 1., min(vis, 1.));
  #endif
}
#endif`;

/** Ochilgan xonadon yoki qavat ichi: osmon nuri yuqoridan tushadi. r: [xMin, zMin, xMax, zMax] */
export function setRoom(r, y = 0) { if (r) { room.set(...r); roomY.set(y - 0.3, 1.25); } else { room.set(1, 1, 0, 0); roomY.set(1e4, 1); } }
export function setLamps(night) { k.x = night; }

/** trees: [x, z, radius, balandlik], lamps: [x, y, z, kuch] — dunyo koordinatasida */
export function bakeLight(trees, lamps) {
  const [nx, ny, nz] = N, st = HI.map((h, i) => (h - LO[i]) / N[i]), H = new Float32Array(nx * nz), C = new Float32Array(nx * nz), inH = new Uint8Array(nx * nz), at = (x, z) => { const i = Math.floor((x - LO[0]) / st[0]), j = Math.floor((z - LO[2]) / st[2]); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = LO[0] + (i + 0.5) * st[0], z = LO[2] + (j + 0.5) * st[2], q = j * nx + i; if (BLOCKS.some((b) => Math.abs(x - b.x) < HOUSE.w / 2 && Math.abs(z) < HOUSE.d / 2)) { H[q] = 17; inH[q] = 1; } }
  for (const [x, z, r, h] of trees) for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (a * a + b * b <= r * r) { const q = at(x + a, z + b); if (q >= 0) C[q] = Math.max(C[q], h); }
  const dirs = []; for (let a = 0; a < 12; a++) for (const el of [0.2, 0.62, 1.12]) { const t = ((a + 0.5) / 12) * Math.PI * 2, w = Math.cos(el); dirs.push([Math.cos(t) * w, Math.sin(el), Math.sin(t) * w, w]); }
  const wsum = dirs.reduce((s, d) => s + d[3], 0), S = new Float32Array(nx * ny * nz * 4), L = new Float32Array(nx * ny * nz * 4), steps = [1.5, 3, 5, 7.5, 11, 16, 23, 32];
  for (let y = 0; y < ny; y++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = j * nx + i, o = (y * nz + j) * nx * 4 + i * 4; if (inH[q] && y * st[1] < 16) continue;
    const X = LO[0] + (i + 0.5) * st[0], Y = LO[1] + (y + 0.5) * st[1], Z = LO[2] + (j + 0.5) * st[2]; let c = 0, a = 0, b = 0, e = 0; const vs = [];
    for (const d of dirs) { let v = 1; for (const s of steps) { const h = Y + d[1] * s; if (h > 17) break; const p = at(X + d[0] * s, Z + d[2] * s); if (p < 0) break; if (H[p] > h) { v = 0; break; } if (C[p] > h && h > 1.8) v *= 0.62; } vs.push(v); c += v * d[3]; }
    c /= wsum; dirs.forEach((d, n) => { const w = ((vs[n] - c) * d[3]) / wsum; a += w * d[0]; b += w * d[1]; e += w * d[2]; }); S[o] = c; S[o + 1] = a; S[o + 2] = b; S[o + 3] = e;
    for (const [lx, ly, lz, w] of lamps) { const dx = lx - X, dz = lz - Z; if (dx * dx + dz * dz > 420) continue; const dy = ly - Y, r2 = dx * dx + dy * dy + dz * dz + 1.5, r = Math.sqrt(r2), down = dy > 0 ? 0.35 + (0.65 * dy) / r : 0.08, g = (w * down) / r2; L[o] += g * 0.45; L[o + 1] += (g * dx * 0.4) / r; L[o + 2] += (g * dy * 0.4) / r; L[o + 3] += (g * dz * 0.4) / r; }
  }
  // uy ichidagi kataklar yaqin tashqi katakdan to'ldiriladi (fasadda qora hoshiya bo'lmasin)
  for (let n = 0; n < 4; n++) { const next = inH.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (!inH[q]) continue; const nb = [q - 1, q + 1, q - nx, q + nx].filter((p) => !inH[p]); if (!nb.length) continue; next[q] = 0; for (let y = 0; y * st[1] < 16; y++) for (let c = 0; c < 4; c++) for (const A of [S, L]) A[(y * nz * nx + q) * 4 + c] = nb.reduce((s, p) => s + A[(y * nz * nx + p) * 4 + c], 0) / nb.length; } inH.set(next); }
  for (const [A, t] of [[S, sky], [L, lamp]]) { for (let i = 0; i < A.length; i++) t.image.data[i] = T.DataUtils.toHalfFloat(A[i]); t.needsUpdate = true; }
}
