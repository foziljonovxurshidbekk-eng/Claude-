// VIDEO: kamera ko'rib turgan kadrlar shu zahoti, chizilgan paytida MP4 ga yoziladi. Keyin qayta chizish yo'q.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
export const FPS = 30, LIMIT = 120;

/** Qurilma yoza oladigan eng yaxshi format yoki null. */
export async function codecFor(width, height, fps = FPS) {
  if (!('VideoEncoder' in globalThis)) return null; const big = width * height > 2.2e6, bitrate = big ? 40e6 : 18e6;
  for (const [codec, kind] of [[big ? 'avc1.640033' : 'avc1.64002a', 'avc'], [big ? 'avc1.4d0033' : 'avc1.4d002a', 'avc'], ['hvc1.1.6.L153.B0', 'hevc'], ['vp09.00.51.08', 'vp9'], ['av01.0.12M.08', 'av1']]) {
    const c = { codec, width, height, framerate: fps, bitrate, latencyMode: 'realtime', ...(kind === 'avc' ? { avc: { format: 'avc' } } : {}) };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, kind }; } catch { /* bu format yo'q */ }
  }
  return null;
}
/** t soniyada chizilgan kadr videoda nechanchi o'rinni oladi; -1: hali erta. Ekran 60 kadr bersa har ikkinchisi olinadi, sekinlashsa vaqt buzilmaydi. */
export const slot = (t, last, fps = FPS) => { const i = Math.round(t * fps); return last < 0 ? 0 : t * fps < last + 0.75 ? -1 : Math.max(last + 1, i); };
export function openFilm({ c, kind }, fps = FPS) {
  const muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: kind, width: c.width, height: c.height, frameRate: fps }, fastStart: 'in-memory' }); let bad = null, t0 = 0, last = -1, key = -1e9;
  const enc = new VideoEncoder({ output: (chunk, meta) => muxer.addVideoChunk(chunk, meta), error: (e) => { bad = e; } }); enc.configure(c);
  return {
    get seconds() { return last < 0 ? 0 : (performance.now() - t0) / 1000; }, get bad() { return bad; },
    /** Kadr chizilgan zahoti chaqiriladi. Siquvchi ulgurmasa kadr tashlab ketiladi, sayt kutib qolmaydi. */
    grab(canvas) { const now = performance.now(); if (last < 0) t0 = now; const i = slot((now - t0) / 1000, last, fps); if (i < 0 || bad || enc.encodeQueueSize > 8) return; last = i; const f = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }), k = i - key >= fps * 2; if (k) key = i; enc.encode(f, { keyFrame: k }); f.close(); },
    async end() { if (last < 0) throw new Error('kadr yo\'q'); if (!bad) await enc.flush(); if (bad) throw bad; enc.close(); muxer.finalize(); return new Blob([muxer.target.buffer], { type: 'video/mp4' }); },
  };
}
