// Maketdagi (Blender) materiallar: rang, g'adir-budurlik va relyef teksturalari tools/bake_materials.py bilan chiqarilgan
import * as T from 'three';
import FLAT from './tex/rang.json';
const urls = import.meta.glob('./tex/*.webp', { eager: true, query: '?url', import: 'default' }), loader = new T.TextureLoader();
const first = {}; // bir rasm videoxotirada bir marta turadi, necha joyda ishlatilsa ham
export const load = (name, o = {}) => {
  const f = first[name]; let t;
  if (!f) { const list = []; t = loader.load(urls[`./tex/${name}.webp`], () => { first[name].ok = true; for (const q of list) q.needsUpdate = true; }); first[name] = { t, list }; }
  else { t = new T.Texture(); t.source = f.t.source; if (f.ok) t.needsUpdate = true; else f.list.push(t); }
  t.anisotropy = 8; return Object.assign(t, o);
};
// G'adir-budurlik xaritasi kulrang: 4 kanal o'rniga 1 tasi. Relyefda uchinchi kanal qolgan ikkitasidan hisoblanadi: 2 tasi. Ko'rinish o'zgarmaydi, xotira tejaladi.
T.ShaderChunk.roughnessmap_fragment = T.ShaderChunk.roughnessmap_fragment.replace('texelRoughness.g', '\n#ifdef ROUGH_R\ntexelRoughness.r\n#else\ntexelRoughness.g\n#endif\n');
T.ShaderChunk.normal_fragment_maps = T.ShaderChunk.normal_fragment_maps.replaceAll('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'vec3 mapN = vec3( texture2D( normalMap, vNormalMapUv ).xy * 2.0 - 1.0, 0. ); mapN.z = sqrt( max( 0.0025, 1. - dot( mapN.xy, mapN.xy ) ) );');
/** size: tekstura necha metrni qoplaydi. UV'lar metrda. */
export function baked(name, size, o = {}, mirror = true) {
  const t = (k, srgb) => { const x = load(`${name}-${k}`, { wrapS: mirror ? T.MirroredRepeatWrapping : T.RepeatWrapping, wrapT: mirror ? T.MirroredRepeatWrapping : T.RepeatWrapping }); x.repeat.setScalar(1 / size); x.offset.setScalar(0.5); if (srgb) x.colorSpace = T.SRGBColorSpace; else x.format = k === 'r' ? T.RedFormat : T.RGFormat; return x; };
  const m = new T.MeshStandardMaterial({ map: t('c', true), roughnessMap: t('r'), roughness: 1, ...(urls[`./tex/${name}-n.webp`] ? { normalMap: t('n') } : {}), ...o }); m.defines.ROUGH_R = ''; return m;
}
export const flat = (name, o = {}) => { const [r, g, b, k] = FLAT[name]; const m = new T.MeshStandardMaterial({ roughness: k, ...o }); m.color.setRGB(r, g, b); return m; };
const bytes = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
export { bytes };
export function geo({ lo, s, p, i, w }) {
  const q = new Uint16Array(bytes(p)), a = new Float32Array(q.length); for (let k = 0; k < q.length; k++) a[k] = lo[k % 3] + (q[k] / 65535) * s[k % 3];
  return new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(a, 3)).setIndex(new T.BufferAttribute(w === 4 ? new Uint32Array(bytes(i)) : new Uint16Array(bytes(i)), 1));
}
/** Qirrali shakl: normal har uchburchakniki, UV metrda va yuzaning o'z tekisligida (teksturalar cho'zilmaydi). */
export function faceted(g) {
  const n = g.toNonIndexed(), p = n.attributes.position, uv = new Float32Array(p.count * 2); n.computeVertexNormals(); const N = n.attributes.normal;
  for (let i = 0; i < p.count; i++) { const a = Math.abs(N.getX(i)), b = Math.abs(N.getY(i)), c = Math.abs(N.getZ(i)), top = b > a && b > c; uv[i * 2] = !top && a > c ? p.getZ(i) : p.getX(i); uv[i * 2 + 1] = top ? -p.getZ(i) : p.getY(i) - 10; }
  return n.setAttribute('uv', new T.BufferAttribute(uv, 2));
}
