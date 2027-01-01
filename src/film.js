// VIDEO: kamera ko'rib turgan kadrlar shu zahoti, chizilgan paytida MP4 ga yoziladi. Siqish alohida oqimda (film.worker.js).
export const FPS = 30, LIMIT = 120;

/** Qurilma yoza oladigan eng yaxshi format yoki null. Avval videokartaning o'z siquvchisi so'raladi. */
export async function codecFor(width, height, fps = FPS) {
  if (!('VideoEncoder' in globalThis)) return null;
  for (const [codec, kind, hardwareAcceleration] of [['avc1.64002a', 'avc', 'prefer-hardware'], ['avc1.4d002a', 'avc', 'prefer-hardware'], ['avc1.64002a', 'avc'], ['avc1.4d002a', 'avc'], ['avc1.42002a', 'avc'], ['hvc1.1.6.L153.B0', 'hevc'], ['vp09.00.51.08', 'vp9'], ['av01.0.12M.08', 'av1']]) {
    const c = { codec, width, height, framerate: fps, bitrate: 20e6, latencyMode: 'quality', ...(hardwareAcceleration ? { hardwareAcceleration } : {}), ...(kind === 'avc' ? { avc: { format: 'avc' } } : {}) }; // 'realtime' kadr tashlab ketishi mumkin
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, kind }; } catch { /* bu format yo'q */ }
  }
  return null;
}
/** t soniyada chizilgan kadr videoda nechanchi o'rinni oladi; -1: hali erta. Ekran 60 kadr bersa har ikkinchisi olinadi, sekinlashsa vaqt buzilmaydi. */
export const slot = (t, last, fps = FPS) => { const i = Math.round(t * fps); return last < 0 ? 0 : t * fps < last + 0.75 ? -1 : Math.max(last + 1, i); };
export function openFilm({ c, kind }, fps = FPS) {
  const w = new Worker(new URL('./film.worker.js', import.meta.url), { type: 'module' }); let bad = null, t0 = 0, last = -1, sent = 0, out = 0, done = null, flat = null;
  const fail = (m) => { bad ??= new Error(m); done?.[1](bad); };
  w.onmessage = ({ data: d }) => { if (d.out) out = d.out; else if (d.bad) fail(d.bad); else if (d.file) done?.[0](new Blob([d.file], { type: 'video/mp4' })); }; w.onerror = (e) => fail(e.message || 'oqim'); w.postMessage({ open: { c, kind, fps } });
  return {
    get seconds() { return last < 0 ? 0 : (performance.now() - t0) / 1000; }, get bad() { return bad; }, /** Yozilgan haqiqiy kadrlar soni, soniyasiga. */ get rate() { return last < 1 ? 0 : (sent - 1) / (last / fps); },
    /** Kadr chizilgan zahoti chaqiriladi. Siquvchi ulgurmasa kadr tashlab ketiladi, sayt kutib qolmaydi. */
    grab(canvas) {
      const now = performance.now(); if (last < 0) t0 = now; const i = slot((now - t0) / 1000, last, fps); if (i < 0 || bad || sent - out > 20) return; last = i; sent++;
      if (canvas.width !== c.width || canvas.height !== c.height) { flat ??= Object.assign(document.createElement('canvas'), { width: c.width, height: c.height }).getContext('2d', { alpha: false }); flat.imageSmoothingQuality = 'high'; flat.drawImage(canvas, 0, 0, c.width, c.height); canvas = flat.canvas; }
      const f = new VideoFrame(canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }); w.postMessage({ frame: f, i }, [f]);
    },
    async end() { try { if (last < 0) throw new Error("kadr yo'q"); if (bad) throw bad; return await new Promise((...r) => { done = r; w.postMessage({ end: 1 }); }); } finally { w.terminate(); } },
  };
}
