// YORUG'LIK: har nuqtaga osmonning qancha qismi ko'rinishi (uylar va daraxtlar to'sgani) va tunda ko'cha chiroqlaridan qancha nur yetishi.
// Bir marta hisoblanib 3D to'rga yoziladi; shaderda quyoshdan boshqa hamma yorug'lik shunga ko'paytiriladi. Manbasiz yorug'lik yo'q.
import * as T from 'three';
import { HOUSE } from './plans.js';
import { BLOCKS } from './data.js';

const LO = [-184, 0, -76], HI = [226, 24, 62], N = [205, 12, 69];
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
  float vis = mix(.12, .62, wn.y * .5 + .5); vec3 lampE = vec3(0.);
  if (wp.x > roomR.x && wp.z > roomR.y && wp.x < roomR.z && wp.z < roomR.w && wp.y > roomY.x) {
#ifdef OUTSIDE
    discard; // daraxt shoxi ochilgan xona ichiga kirmaydi
#endif
    vis = roomY.y; }
  else if (inside > 0.) { vec4 s = texture(skyV, q); vis = mix(vis, pow(clamp(s.x + 2.3 * dot(s.yzw, wn), .015, 1.), 1.35), inside); vec4 l = texture(lampV, q); float le = max(0., l.x + 1.6 * dot(l.yzw, wn)); lampE = vec3(7., 5., 3.) * le / (1. + .55 * le) * lightK.x * inside * mix(.22, 1., smoothstep(-47.5, -43.5, wp.z)); /* chiroq yo'lga qaragan, ortidagi binoga kam tushadi */ }
  // tunda ko'z qorong'iga o'rganadi: osmon va shahar shu'lasi asosiy uylar shaklini bildirib turadi, uzoqda so'nadi
  float nearH = smoothstep(46., 12., abs(wp.z)) * smoothstep(-190., -165., wp.x) * smoothstep(232., 208., wp.x);
  irradiance = irradiance * vis + lampE + vec3(.13, .155, .2) * min(vis, 1.) * nearH * lightK.x * lightK.x;
  #if defined( RE_IndirectSpecular )
  radiance *= mix(.1, 1., min(vis * 1.25, 1.));
  #endif
}
#endif`;

// QUYOSH SOYASI ikki xaritada: yaqini aniq, qolgan butun hudud ikkinchisida. Soya hisoblanmagan joy qolmaydi.
{ const c = T.ShaderChunk.lights_fragment_begin, call = c.match(/\t\tdirectionalLightShadow = directionalLightShadows\[ i \];\n.*?;\n/)[0];
  // Soya xaritasi tayyor turadi; ekrandagi bir nuqtaga xaritaning bir katagidan ko'pi to'g'ri kelsa (uzoqdan), yumshatish ko'rinmaydi: 5 o'qish o'rniga 1 ta
  T.ShaderChunk.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1 && defined( SHADOWMAP_TYPE_PCF )
float sunShade( sampler2DShadow m, vec2 size, float k, float bias, float radius, vec4 c, vec2 fw ) { if (max(fw.x, fw.y) * size.x < 1.) return getShadow(m, size, k, bias, radius, c); vec3 p = c.xyz / c.w; if (p.x < 0. || p.x > 1. || p.y < 0. || p.y > 1. || p.z + bias > 1.) return 1.; return texture(m, vec3(p.xy, p.z + bias)); }
#endif
`;
  const sh = (n) => `sunShade( directionalShadowMap[ ${n} ], directionalLightShadows[ ${n} ].shadowMapSize, 1., directionalLightShadows[ ${n} ].shadowBias, directionalLightShadows[ ${n} ].shadowRadius, vDirectionalShadowCoord[ ${n} ], fw${n} )`;
  T.ShaderChunk.lights_fragment_begin = c.replace(call, `\t\t#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
\t\tvec2 fw0 = fwidth(vDirectionalShadowCoord[ 0 ].xy), fw1 = fwidth(vDirectionalShadowCoord[ 1 ].xy);
\t\t#if NUM_DIR_LIGHT_SHADOWS > 2
\t\tvec2 fw2 = fwidth(vDirectionalShadowCoord[ 2 ].xy);
\t\t#endif
\t\tif (receiveShadow) { vec2 sq = abs(vDirectionalShadowCoord[ 0 ].xy / vDirectionalShadowCoord[ 0 ].w - .5); directLight.color *= max(sq.x, sq.y) < .49 ? ${sh(0)} : ${sh(1)};
\t\t#if NUM_DIR_LIGHT_SHADOWS > 2
\t\tfloat ly = cameraPosition.y - (vec4(vViewPosition, 0.) * viewMatrix).y; if (max(sq.x, sq.y) < .49 && (ly < 3.2 || ly > roomY.x)) directLight.color *= ${sh(2)}; // mashina va odam soyasi faqat yerda va ochiq xonada
\t\t#endif
\t\t}
\t\t#endif\n`).replace('\t\tRE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );\n\n\t}\n\t#pragma unroll_loop_end\n', (m, at, all) => (all.lastIndexOf('directionalLights[ i ]', at) > 0 ? m.replace('\t\tRE_Direct', '\t\t#if UNROLLED_LOOP_INDEX == 0\n\t\tRE_Direct').replace(');\n', ');\n\t\t#endif\n') : m)); }

// HAVO: loyihadan uzoqlashgan sari hamma narsa tumanga singib ketadi (2-xarita chegarasidan narisi chizilmaydi). Quyosh tomonda tuman iliq va yorug'.
export const HAZE = { x: [-160, 200], from: 165, to: 400 };
export const hazeDist = (x, z) => Math.hypot(Math.max(HAZE.x[0] - x, 0, x - HAZE.x[1]), z);
const hz = shared(new T.Vector4(0, 1, 0, 0)), hc = shared(new T.Vector3());
for (const id of ['basic', 'points', 'lambert', 'phong', 'standard', 'physical']) Object.assign(T.ShaderLib[id].uniforms, { hazeS: { value: hz }, hazeC: { value: hc } });
T.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif\n';
T.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogW = (vec4(mvPosition.xyz, 0.) * viewMatrix).xyz;\n#endif\n';
T.ShaderChunk.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor, hazeC; uniform vec4 hazeS; varying vec3 vFogW; uniform float fogDensity;\n#endif\n';
T.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ vec3 w = vFogW + cameraPosition; float d = length(vFogW), r = length(vec2(max(max(${HAZE.x[0]}. - w.x, w.x - ${HAZE.x[1]}.), 0.), w.z)), k = clamp((r - ${HAZE.from}.) / ${HAZE.to - HAZE.from}., 0., 1.);
  float f = 1. - exp(-fogDensity * fogDensity * d * d) * (1. - k * k * (3. - 2. * k)); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor + hazeC * pow(max(dot(vFogW / d, hazeS.xyz), 0.), 8.), f); }
#endif
`;
export const ROOM = room, sunDir = hz, LAMPS = { tex: lamp, lo: LO, hi: HI };
export function setHaze(dir, c) { hz.set(dir.x, dir.y, dir.z, 0); hc.set(c.r, c.g, c.b); }

/** Ochilgan xonadon yoki qavat ichi: osmon nuri yuqoridan tushadi. r: [xMin, zMin, xMax, zMax] */
export function setRoom(r, y = 0, k = 2) { if (r) { room.set(...r); roomY.set(y - 0.3, k); } else { room.set(1, 1, 0, 0); roomY.set(1e4, 1); } }
export function setLamps(night) { k.x = night; }

// TAYYOR NUR: hisob natijasi src/maket/nur.dat da turadi (node tools/nur.cjs). Daraxt yoki chiroq o'zgarib fayl eskirsa, kalit to'g'ri kelmaydi va nur joyida hisoblanadi.
const ready = import.meta.glob('./maket/nur.dat', { eager: true, query: '?url', import: 'default' })['./maket/nur.dat'];
const keyOf = (...a) => { let h = 2166136261; for (const c of JSON.stringify([LO, HI, N, a], (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const put = (d) => { const n = d.length / 2; sky.image.data.set(d.subarray(0, n)); lamp.image.data.set(d.subarray(n)); sky.needsUpdate = lamp.needsUpdate = true; };
export async function lightUp(trees, lamps) {
  const key = keyOf(trees, lamps, BLOCKS.map((b) => b.x), HOUSE);
  try {
    if (ready && !(import.meta.env.DEV && location.search === '?nur')) { const r = await fetch(ready), b = await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = N[0] * N[1] * N[2] * 8; if (b.byteLength === 4 + n * 2 && new DataView(b).getUint32(0, true) === key) { const u = new Uint8Array(b, 4), d = new Uint16Array(n); for (let i = 0; i < n; i++) d[i] = u[i] | (u[n + i] << 8); put(d); return 'tayyor'; } }
  } catch (e) { console.warn('tayyor nur ochilmadi, joyida hisoblanadi', e); }
  bakeLight(trees, lamps); if (import.meta.env.DEV) window.__nur = { key, data: [sky.image.data, lamp.image.data] }; return 'hisoblandi';
}

/** trees: [x, z, radius, balandlik], lamps: [x, y, z, kuch] — dunyo koordinatasida */
function bakeLight(trees, lamps) {
  const [nx, ny, nz] = N, st = HI.map((h, i) => (h - LO[i]) / N[i]), H = new Float32Array(nx * nz), C = new Float32Array(nx * nz), inH = new Uint8Array(nx * nz), at = (x, z) => { const i = Math.floor((x - LO[0]) / st[0]), j = Math.floor((z - LO[2]) / st[2]); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = LO[0] + (i + 0.5) * st[0], z = LO[2] + (j + 0.5) * st[2], q = j * nx + i; if (BLOCKS.some((b) => Math.abs(x - b.x) < HOUSE.w / 2 && Math.abs(z) < HOUSE.d / 2)) { H[q] = 17; inH[q] = 1; } }
  for (const [x, z, r, h] of trees) for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) if (a * a + b * b <= r * r) { const q = at(x + a, z + b); if (q >= 0) C[q] = Math.max(C[q], h); }
  const at3 = (q, y) => ((Math.floor(q / nx) * ny + y) * nx + (q % nx)) * 4; // 3D tekstura tartibi: x, y, z
  const dirs = []; for (let a = 0; a < 12; a++) for (const el of [0.2, 0.62, 1.12]) { const t = ((a + 0.5) / 12) * Math.PI * 2, w = Math.cos(el); dirs.push([Math.cos(t) * w, Math.sin(el), Math.sin(t) * w, w]); }
  const wsum = dirs.reduce((s, d) => s + d[3], 0), S = new Float32Array(nx * ny * nz * 4), L = new Float32Array(nx * ny * nz * 4), steps = [1.5, 3, 5, 7.5, 11, 16, 23, 32];
  for (let y = 0; y < ny; y++) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = j * nx + i, o = at3(q, y); if (inH[q] && y * st[1] < 16) continue;
    const X = LO[0] + (i + 0.5) * st[0], Y = LO[1] + (y + 0.5) * st[1], Z = LO[2] + (j + 0.5) * st[2]; let c = 0, a = 0, b = 0, e = 0; const vs = [];
    for (const d of dirs) { let v = 1; for (const s of steps) { const h = Y + d[1] * s; if (h > 17) break; const p = at(X + d[0] * s, Z + d[2] * s); if (p < 0) break; if (H[p] > h) { v = 0; break; } if (C[p] > h && h > 1.8) v *= 0.62; } vs.push(v); c += v * d[3]; }
    c /= wsum; dirs.forEach((d, n) => { const w = ((vs[n] - c) * d[3]) / wsum; a += w * d[0]; b += w * d[1]; e += w * d[2]; }); S[o] = c; S[o + 1] = a; S[o + 2] = b; S[o + 3] = e;
    for (const [lx, ly, lz, w] of lamps) { const dx = lx - X, dz = lz - Z; if (dx * dx + dz * dz > 900) continue; let shut = false; for (const f of [0.2, 0.35, 0.5, 0.65, 0.8, 0.92]) { const p = at(X + dx * f, Z + dz * f); if (p >= 0 && H[p]) { shut = true; break; } } if (shut) continue; /* nur uydan o'tmaydi */ const dy = ly - Y, r2 = dx * dx + dy * dy + dz * dz + 24, r = Math.sqrt(r2), down = dy > 0 ? 0.35 + (0.65 * dy) / r : 0.03, g = (w * down) / r2; L[o] += g * 0.45; L[o + 1] += (g * dx * 0.4) / r; L[o + 2] += (g * dy * 0.4) / r; L[o + 3] += (g * dz * 0.4) / r; }
  }
  // uy ichidagi kataklar yaqin tashqi katakdan to'ldiriladi (fasadda qora hoshiya bo'lmasin)
  for (let n = 0; n < 4; n++) { const next = inH.slice(); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const q = j * nx + i; if (!inH[q]) continue; const nb = [q - 1, q + 1, q - nx, q + nx].filter((p) => !inH[p]); if (!nb.length) continue; next[q] = 0; for (let y = 0; y * st[1] < 16; y++) for (let c = 0; c < 4; c++) for (const A of [S, L]) A[at3(q, y) + c] = nb.reduce((s, p) => s + A[at3(p, y) + c], 0) / nb.length; } inH.set(next); }
  for (const [A, t] of [[S, sky], [L, lamp]]) { for (let i = 0; i < A.length; i++) t.image.data[i] = T.DataUtils.toHalfFloat(A[i]); t.needsUpdate = true; }
}
