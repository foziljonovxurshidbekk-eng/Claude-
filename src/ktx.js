// RASMLAR: videokarta formatida (KTX2) saqlanadi va xotirada ham siqilgan holda turadi, 3-4 barobar kam joy oladi. tools/ktx.sh webp asl nusxalardan yasaydi.
import * as T from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import NAMES from './ktx/nomlar.json';
const urls = import.meta.glob('./ktx/*.ktx2', { eager: true, query: '?url', import: 'default' }), files = new Map(); // fayl -> { data, list }: bir xil rasm bir marta yuklanadi
let ready = null; const start = new Promise((r) => { ready = r; }), man = T.DefaultLoadingManager;
/** Videokarta qaysi siqilgan formatni tushunishi aniqlangach yuklash boshlanadi. */
export function setupPictures(renderer) { const l = new KTX2Loader(new T.LoadingManager()).setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).detectSupport(renderer); ready(l); }
// Xonadon ichining rasmlari (pol, kafel, eshik) tashqi ko'rinishni kutdirmaydi: mebel bilan birga yoki xonadon ochilganda yuklanadi
let inner; const inside = new Promise((r) => { inner = r; }); export const loadInside = () => inner();
const fill = (t, q) => { t.source = q.source; t.mipmaps = q.mipmaps; t.format = q.format; t.type = q.type; t.minFilter = q.minFilter; t.magFilter = q.magFilter; t.needsUpdate = true; };
/** key: 'tex/nom', 'avto/nom', ... Tekstura darrov qaytadi, rasmi keyin to'ladi. Yo'q nom uchun null. */
export function picture(key, o = {}, done) {
  const name = NAMES[key]; if (!name) { console.warn('rasm', key); return null; }
  const t = new T.CompressedTexture([], 1, 1); t.source = new T.TextureSource(null); Object.assign(t, o);
  let f = files.get(name);
  if (!f) {
    f = { data: null, list: [] }; files.set(name, f); const late = key.startsWith('tex/i_'); if (!late) man.itemStart(name);
    (late ? inside.then(() => { man.itemStart(name); return start; }) : start).then((l) => l.loadAsync(urls[`./ktx/${name}.ktx2`])).then((q) => { f.data = q; for (const g of f.list) g(); f.list = null; }).catch((e) => { console.error('rasm ochilmadi', name, e); man.itemError(name); }).finally(() => man.itemEnd(name));
  }
  const use = () => { fill(t, f.data); done?.(t); }; if (f.data) fill(t, f.data), done && queueMicrotask(() => done(t)); else f.list.push(use);
  return t;
}
export const hasPicture = (key) => key in NAMES;
