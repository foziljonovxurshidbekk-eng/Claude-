// KAMERA: dron kabi erkin uchadi; obyektiv 16–135 mm, diafragma f/1.2–f/16, fokus va yorqinlik avtomatik yoki qo'lda. Bo'yiga va eniga rasm hamda video oladi.
import * as T from 'three';
import { fovOf, sensorH } from './dof.js';
import { hazeDist } from './data.js';

export const STOPS = [1.2, 1.4, 1.8, 2, 2.8, 4, 5.6, 8, 11, 16], MM = [16, 135];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Kadr nisbati: rasm 3:2, video 16:9; bo'yiga tursa teskari. */
export const ratio = (video, tall) => { const r = video ? 16 / 9 : 3 / 2; return tall ? 1 / r : r; };
/** Ekranda kadr uchun ajratilgan joy: tugmalar kadrning ustida emas, atrofida turadi. */
export function frameIn(w, h, aspect) { const small = w < 900, g = small ? 6 : 10, b = w < 521 ? 172 : small ? 128 : 78, W = w - g * 2, H = h - g - b, fw = Math.round(Math.min(W, H * aspect)), fh = Math.round(fw / aspect); return { w: fw, h: fh, x: Math.round(g + (W - fw) / 2), y: Math.round(g + (H - fh) / 2) }; }
/** Uchish hududi: uylardan 380 m gacha (shahar tuman ichida tugaydigan joy), 300 m balandlik. */
export const REACH = 380, CEIL = 300;
/** Chekkaga yaqinlashganda tashqariga yo'nalgan tezlik sekin so'nadi: dron devorga urilmaydi, suzib to'xtaydi. p, v joyida o'qiladi/tuzatiladi. */
export function brake(p, v) {
  const d = hazeDist(p.x, p.z), room = clamp((REACH - d) / 90, 0, 1); if (room < 1) { const nx = p.x < -160 ? p.x + 160 : p.x > 200 ? p.x - 200 : 0, L = Math.hypot(nx, p.z) || 1, out = (v.x * nx + v.z * p.z) / L; if (out > 0) { v.x -= (out * (1 - room) * nx) / L; v.z -= (out * (1 - room) * p.z) / L; } }
  if (v.y > 0) v.y *= clamp((CEIL - p.y) / 40, 0, 1); else v.y *= clamp((p.y - 0.35) / 1.5, 0, 1); return v;
}
/** Dron uylar ichiga kirmaydi, yerga tegmaydi. p: {x,y,z} joyida tuzatiladi. */
export function keepOut(p, houses, hx = 26.2, hz = 9.6, top = 21.5) {
  const d = hazeDist(p.x, p.z); if (d > REACH) { const ax = clamp(p.x, -160, 200), k = REACH / d; p.x = ax + (p.x - ax) * k; p.z *= k; } p.y = clamp(p.y, 0.35, CEIL);
  for (const h of houses) { const dx = p.x - h.x, dz = p.z - h.z, a = hx - Math.abs(dx), b = hz - Math.abs(dz), c = top - p.y; if (a <= 0 || b <= 0 || c <= 0) continue; if (c < a && c < b) p.y = top; else if (b < a) p.z = h.z + Math.sign(dz || 1) * hz; else p.x = h.x + Math.sign(dx || 1) * hx; }
  return p;
}
/** Avtomatik diafragma: xonada va kechasi ochiqroq, kunduzi uzoq manzarada yopiqroq. */
export const autoStop = (mm, focus, night, room) => (night > 0.6 ? 1.4 : room ? 2.8 : focus < 4 ? 2.8 : focus < 15 ? (mm >= 70 ? 2.8 : 4) : 8);

/** Kuzatuv: kamera p dan t nuqtaga qarashi uchun burilish va egilish; (ox, oy) nishonning kadr o'rtasidan siljishi, radian. */
export const aimAt = (p, t, ox = 0, oy = 0) => { const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z; return [Math.atan2(-dx, -dz) + ox, Math.max(-1.5, Math.min(1.3, Math.atan2(dy, Math.hypot(dx, dz)) + oy))]; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function buildCamera({ camera, renderer, post, houses, life, walk }) {
  const keys = new Set(), eu = new T.Euler(0, 0, 0, 'YXZ'), vel = new T.Vector3(), want = new T.Vector3(), v = new T.Vector3(); let gy = 0, gp = 0, push = [0, 0], lift = 0, ly = 0, lp = 0, hx = 0, hy = 0, tick = 0, busy = false, rec = null, want1 = 10, tone = 0;
  const small = document.createElement('canvas'); small.width = 24; small.height = 16; const pen = small.getContext('2d', { willReadFrequently: true });
  const c = {
    on: false, fly: false, video: false, tall: false, grid: false, rolling: false, arm: false, target: null, box: null, mm: 24, f: 8, focus: 10, ev: 0, auto: { f: true, focus: true, ev: true }, yaw: 0, pitch: 0, moving: false, last: null, error: '', film: null, speed: 1,
    get recording() { return !!(rec || c.film); }, get seconds() { return rec ? (performance.now() - rec.t) / 1000 : c.film?.seconds ?? 0; }, get aspect() { return ratio(c.video, c.tall); }, get size() { return c.tall ? [1080, 1920] : [1920, 1080]; },
    /** fly: erkin uchish; aks holda avvalgi harakat (yurish yoki aylanish) qoladi, faqat optika ishlaydi. */
    start(fly) { c.on = walk.steady = true; c.fly = fly; c.error = ''; c.target = c.box = null; c.arm = false; eu.setFromQuaternion(camera.quaternion); gy = c.yaw = eu.y; gp = c.pitch = eu.x; vel.set(0, 0, 0); ly = lp = hx = hy = 0; tone = 0; c.optics(); },
    stop() { if (rec) rec.r.stop(); if (c.film) c.cut().catch(() => {}); c.on = c.fly = walk.steady = false; c.target = c.box = null; c.release(); post.lens.active = false; },
    optics() { camera.fov = fovOf(c.mm, c.aspect); camera.aspect = c.aspect; camera.updateProjectionMatrix(); Object.assign(post.lens, { active: true, mm: c.mm, N: c.f, focus: c.focus, sensor: sensorH(c.aspect) }); },
    /** Dron tezligi: 0.1 (juda sekin, kino uchun) – 3 barobar. */
    setSpeed(x) { c.speed = Math.round(clamp(x, 0.1, 3) * 100) / 100; try { localStorage.setItem('dron-tezlik', c.speed); } catch { /* xotira yopiq */ } },
    setMM(x) { c.mm = clamp(x, ...MM); }, setF(x) { c.f = x; c.auto.f = false; }, setEV(x) { c.ev = clamp(x, -3, 3); c.auto.ev = false; }, setFocus(x) { want1 = c.focus = clamp(x, 0.3, 500); c.auto.focus = false; },
    allAuto() { Object.assign(c.auto, { f: true, focus: true, ev: true }); }, get isAuto() { return c.auto.f && c.auto.focus && c.auto.ev; },
    /** Kadrdagi nuqtaga fokus: x, y 0..1 (y pastdan). */
    async focusAt(x, y) { const d = await post.lens.range(renderer, x, y); c.auto.focus = false; want1 = clamp(d, 0.3, 500); },
    /** Kadrda chizilgan kvadratdagi narsani kuzatishni boshlaydi. Mashina yoki odam bo'lsa u bilan birga yuradi. */
    async track(x, y, w, h) {
      const M = camera.matrixWorld.clone(), ty = Math.tan((camera.fov * Math.PI) / 360), tx = ty * camera.aspect, d = await post.lens.range(renderer, x, y, clamp(h * 0.22, 0.006, 0.12)); if (d > 900) { c.target = null; return false; }
      const p = new T.Vector3((2 * x - 1) * tx * d, (2 * y - 1) * ty * d, -d).applyMatrix4(M), m = life.near(p); c.target = { p, live: m, w: Math.max(0.02, w) * tx * 2 * d, h: Math.max(0.02, h) * ty * 2 * d, ox: 0, oy: 0, k: 0 }; c.auto.focus = true; return true;
    },
    untrack() { c.target = c.box = null; }, where() { const t = c.target; if (t.live) t.p.set(t.live.o.x, t.live.o.y + t.live.h, t.live.o.z); return t.p; },
    /** Sichqoncha yoki barmoq bilan burish. Kuzatuvda nishonning kadrdagi joyi suriladi. */
    turn(x, y) { const k = c.mm > 24 ? 24 / c.mm : 1; ly -= x * k; lp -= y * k; }, push(f, r) { push = [f, r]; }, lift(x) { lift = x; }, release() { keys.clear(); push = [0, 0]; lift = 0; },
    /** WASD: uchish yoki yurish; E va Q: baland-past; strelkalar kamera boshini buradi. */
    key(code, down) { const k = { KeyW: 'f', KeyS: 'b', KeyA: 'l', KeyD: 'r', KeyE: 'u', KeyQ: 'd', ArrowUp: 'lu', ArrowDown: 'ld', ArrowLeft: 'll', ArrowRight: 'lr', ShiftLeft: 'run', ShiftRight: 'run' }[code]; if (!k || (!c.fly && k.length !== 2)) return false; if (down) keys.add(k); else keys.delete(k); return true; },
    update(dt, { night, room, exposure }) {
      const head = c.fly ? c : walk.on ? walk : null, e = 1 - Math.exp(-dt * 11);
      if (head) {
        const g = 1 - Math.exp(-dt * 7), sp = 0.9 * Math.min(1, 28 / c.mm); hx += ((keys.has('ll') - keys.has('lr')) * sp - hx) * g; hy += ((keys.has('lu') - keys.has('ld')) * sp * 0.7 - hy) * g; const mx = ly * e + hx * dt, my = lp * e + hy * dt; ly *= 1 - e; lp *= 1 - e;
        if (c.target) { const t = c.target, lim = (camera.fov * Math.PI) / 430; t.ox = clamp(t.ox + mx, -lim * camera.aspect, lim * camera.aspect); t.oy = clamp(t.oy + my, -lim, lim); const [a, b] = aimAt(camera.position, c.where(), t.ox, t.oy); t.k = Math.min(1, t.k + dt * 0.8); const s = 1 - Math.exp(-dt * (1.5 + 6.5 * t.k)); head.yaw += wrap(a - head.yaw) * s; head.pitch += (b - head.pitch) * s; }
        else { head.yaw += mx; head.pitch = clamp(head.pitch + my, -1.55, 1.3); }
      }
      // stabilizator: kamera buyruqni silliq quvib boradi, ufq doim tekis. Video yozilayotganda yumshoqroq
      if (head) { const s = 1 - Math.exp(-dt * (c.recording ? 4.5 : 12)); gy += wrap(head.yaw - gy) * s; gp += (head.pitch - gp) * s; camera.quaternion.setFromEuler(eu.set(gp, gy, 0)); }
      if (c.fly) {
        const run = keys.has('run') ? 3 : 1, top = clamp(camera.position.y * 0.45, 5, 45) * run * c.speed, f = keys.has('f') - keys.has('b') + push[0], r = keys.has('r') - keys.has('l') + push[1], u = keys.has('u') - keys.has('d') + lift, s = Math.sin(c.yaw), o = Math.cos(c.yaw); want.set(-s * f + o * r, u * 0.7, -o * f - s * r).clampLength(0, 1).multiplyScalar(top);
        vel.lerp(want, 1 - Math.exp(-dt * (c.recording ? 1.7 : 2.6))); // sekin tezlashadi va suzib to'xtaydi
        brake(camera.position, vel); camera.position.addScaledVector(vel, dt); v.copy(camera.position); keepOut(camera.position, houses); for (const a of ['x', 'y', 'z']) if (Math.abs(v[a] - camera.position[a]) > 1e-6) vel[a] = 0; // devorga yopishmaydi, yonidan sirg'aladi
      }
      c.moving = vel.lengthSq() > 0.01 || Math.abs(hx) + Math.abs(hy) > 0.01;
      if (c.auto.f) c.f = autoStop(c.mm, c.focus, night, room);
      if (c.target) { camera.updateMatrixWorld(); const t = c.target; v.copy(c.where()).applyMatrix4(camera.matrixWorldInverse); const d = -v.z, ty = Math.tan((fovOf(c.mm, c.aspect) * Math.PI) / 360), tx = ty * c.aspect; if (d > 0.2) { if (c.auto.focus) want1 = clamp(d, 0.3, 500); c.box = [v.x / d / tx / 2 + 0.5, 0.5 - v.y / d / ty / 2, clamp(t.w / (2 * tx * d), 0.03, 0.9), clamp(t.h / (2 * ty * d), 0.04, 0.9)]; } else c.box = null; }
      c.focus *= (want1 / c.focus) ** (1 - Math.exp(-dt * 6)); // fokus silliq suriladi
      if (++tick % 8 === 0 && c.auto.focus && !c.target && !busy) { busy = true; post.lens.range(renderer).then((d) => { if (c.auto.focus && !c.target) want1 = clamp(d, 0.3, 500); }, () => {}).finally(() => { busy = false; }); }
      if (c.auto.ev) { const to = clamp(tone, -1, 1); c.ev += (to - c.ev) * (1 - Math.exp(-dt * 2)); }
      renderer.toneMappingExposure = exposure * 2 ** c.ev; c.optics();
    },
    /** Kadr chizilgach: yorug'lik o'lchanadi (avto yorqinlik uchun). */
    meter(night) { if (!c.auto.ev || tick % (c.recording ? 90 : 30)) return; pen.drawImage(renderer.domElement, 0, 0, 24, 16); const d = pen.getImageData(0, 0, 24, 16).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; s /= d.length / 4; const aim = 0.42 - 0.24 * night; tone = clamp(c.ev + clamp(Math.log2(aim / Math.max(s, 0.02)) * 0.6, -0.6, 0.6), -1, 1); if (Math.abs(tone - c.ev) < 0.08) tone = c.ev; },
    /** draw(w, h, take): sahnani shu o'lchamda chizadi. */
    async photo(draw) {
      const a = c.aspect, long = Math.min(navigator.deviceMemory < 4 || matchMedia('(pointer:coarse)').matches ? 2880 : 3840, renderer.capabilities.maxTextureSize), w = a >= 1 ? long : Math.round(long * a), h = Math.round(w / a);
      const blob = await draw(w, h, () => new Promise((r) => { renderer.domElement.toBlob(r, 'image/jpeg', 0.95); })); if (!blob) throw new Error('rasm'); c.keep(blob, 'jpg'); return { w, h };
    },
    /** Jonli yozuvni tugatadi va faylni saqlaydi. */
    async cut() { const f = c.film; c.film = null; const rate = Math.round(f.rate); c.keep(await f.end(), 'mp4'); return rate; },
    /** Eski brauzer uchun zaxira: kadrlarni alohida yig'a olmasa, tasvir to'g'ridan-to'g'ri yoziladi. */
    record() {
      if (rec) { rec.r.stop(); return; }
      const el = renderer.domElement, type = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t)); if (!el.captureStream || !type) throw new Error('video');
      const stream = el.captureStream(30), r = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 20e6 }), parts = []; r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); rec = null; c.keep(new Blob(parts, { type: type.split(';')[0] }), type.includes('mp4') ? 'mp4' : 'webm'); c.onstop?.(); }; r.start(1000); rec = { r, t: performance.now() };
    },
    keep(blob, ext) { if (c.last) URL.revokeObjectURL(c.last.url); const d = new Date(), z = (n) => String(n).padStart(2, '0'); c.last = { blob, url: URL.createObjectURL(blob), ext, name: `loyiha-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}${z(d.getSeconds())}.${ext}` }; if (!document.body.classList.contains('touch')) c.save(); },
    /** Kompyuterda fayl yuklanadi; telefonda ulashish oynasi ochiladi (rasmni galereyaga saqlash uchun). */
    async save() { const l = c.last; if (!l) return; const file = new File([l.blob], l.name, { type: l.blob.type }); if (document.body.classList.contains('touch') && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } } const a = document.createElement('a'); a.href = l.url; a.download = l.name; a.click(); },
  };
  try { const s = +localStorage.getItem('dron-tezlik'); if (s) c.speed = clamp(s, 0.1, 3); } catch { /* xotira yopiq */ }
  return c;
}
