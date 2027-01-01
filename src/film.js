// VIDEO: ekran yozuvi emas. Uchish paytida faqat kamera harakati eslab qolinadi; keyin har kadr to'liq sifatda, harakat xiraligi bilan alohida chizilib, MP4 ga yig'iladi.
import * as T from 'three';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
export const FPS = 30, LIMIT = 120;

/** Qurilma yoza oladigan eng yaxshi format yoki null. */
export async function codecFor(width, height, fps = FPS) {
  if (!('VideoEncoder' in globalThis)) return null; const big = width * height > 2.2e6, bitrate = big ? 45e6 : 18e6;
  for (const [codec, kind] of [[big ? 'avc1.640033' : 'avc1.64002a', 'avc'], [big ? 'avc1.4d0033' : 'avc1.4d002a', 'avc'], ['hvc1.1.6.L153.B0', 'hevc'], ['vp09.00.51.08', 'vp9'], ['av01.0.12M.08', 'av1']]) {
    const c = { codec, width, height, framerate: fps, bitrate, latencyMode: 'quality', ...(kind === 'avc' ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, kind }; } catch { /* bu format yo'q */ }
  }
  return null;
}
export function openFilm({ c, kind }, fps = FPS) {
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: kind, width: c.width, height: c.height, frameRate: fps }, fastStart: 'in-memory' }); let bad = null;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { bad = e; } }); enc.configure(c);
  return {
    async add(canvas, i) { if (bad) throw bad; const f = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % (fps * 2) === 0 }); f.close(); while (enc.encodeQueueSize > 4 && !bad) await breath(); },
    async end() { await enc.flush(); if (bad) throw bad; muxer.finalize(); return new Blob([muxer.target.buffer], { type: 'video/mp4' }); },
    drop() { if (enc.state !== 'closed') enc.close(); },
  };
}
const ch = new MessageChannel(), waits = []; ch.port1.onmessage = () => waits.shift()?.(); ch.port1.unref?.();
/** Sahifa qotmasligi uchun navbatni bo'shatadi (oyna orqada tursa ham sekinlashmaydi). */
export const breath = () => new Promise((r) => { waits.push(r); ch.port2.postMessage(0); });

const Q = new T.Quaternion();
/** Yozilgan harakatdan t soniyadagi holat: qo'ldagi mayda titrash silliqlanadi. take: [{t,p,q,mm,f,focus,ev,life}] */
export function poseAt(take, t, out = { p: new T.Vector3(), q: new T.Quaternion() }) {
  const at = (s) => { let a = 0, b = take.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (take[m].t <= s) a = m; else b = m; } const A = take[a], B = take[b], k = B.t > A.t ? Math.max(0, Math.min(1, (s - A.t) / (B.t - A.t))) : 0; return { A, B, k }; };
  out.p.set(0, 0, 0); let w = 0; out.mm = out.focus = out.ev = 0;
  for (const [d, g] of [[-0.12, 1], [-0.06, 2], [0, 3], [0.06, 2], [0.12, 1]]) {
    const { A, B, k } = at(Math.max(0, Math.min(take.at(-1).t, t + d))); w += g; out.p.addScaledVector(A.p, g * (1 - k)).addScaledVector(B.p, g * k); Q.slerpQuaternions(A.q, B.q, k); if (w === g) out.q.copy(Q); else out.q.slerp(Q, g / w);
    for (const n of ['mm', 'focus', 'ev']) out[n] += g * (A[n] + (B[n] - A[n]) * k);
  }
  out.p.multiplyScalar(1 / w); for (const n of ['mm', 'focus', 'ev']) out[n] /= w; const { A, B, k } = at(t); out.f = A.f; out.a = A.life; out.b = B.life; out.k = k; return out;
}
/** Zatvor yarim kadr ochiq turadi (180°): shu vaqtda tasvir necha nuqta siljisa, shunga yarasha oraliq kadrlar qo'shiladi. */
export const shutters = (A, B, fov, h) => { const turn = A.q.angleTo(B.q) + A.p.distanceTo(B.p) / Math.max(2, A.focus); return Math.max(1, Math.min(6, Math.ceil(((turn / ((fov * Math.PI) / 180)) * h) / 5))); };
