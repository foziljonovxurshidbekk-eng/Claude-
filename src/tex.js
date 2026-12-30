// Maketdagi (Blender) materiallar: rang, g'adir-budurlik va relyef teksturalari tools/bake_materials.py bilan chiqarilgan
import * as T from 'three';
import FLAT from './tex/rang.json';
const urls = import.meta.glob('./tex/*.webp', { eager: true, query: '?url', import: 'default' }), loader = new T.TextureLoader();
export const load = (name, o = {}) => { const t = loader.load(urls[`./tex/${name}.webp`]); t.anisotropy = 8; return Object.assign(t, o); };
/** size: tekstura necha metrni qoplaydi. UV'lar metrda. */
export function baked(name, size, o = {}, mirror = true) {
  const t = (k, srgb) => { const x = load(`${name}-${k}`, { wrapS: mirror ? T.MirroredRepeatWrapping : T.RepeatWrapping, wrapT: mirror ? T.MirroredRepeatWrapping : T.RepeatWrapping }); x.repeat.setScalar(1 / size); x.offset.setScalar(0.5); if (srgb) x.colorSpace = T.SRGBColorSpace; return x; };
  return new T.MeshStandardMaterial({ map: t('c', true), roughnessMap: t('r'), roughness: 1, ...(urls[`./tex/${name}-n.webp`] ? { normalMap: t('n') } : {}), ...o });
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
