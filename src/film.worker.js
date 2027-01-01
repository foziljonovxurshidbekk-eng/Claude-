// Siqish va faylga yig'ish alohida oqimda: sahna chizilishini to'xtatmaydi.
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
let muxer, enc, key = -1e9, out = 0, bad = '';
const fail = (e) => { if (!bad) { bad = String(e?.message ?? e); postMessage({ bad }); } };
onmessage = async ({ data: d }) => {
  try {
    if (d.open) {
      const { c, kind, fps } = d.open; muxer = new Muxer({ target: new ArrayBufferTarget(), video: { codec: kind, width: c.width, height: c.height, frameRate: fps }, fastStart: 'in-memory' });
      enc = new VideoEncoder({ output: (chunk, meta) => { muxer.addVideoChunk(chunk, meta); postMessage({ out: ++out }); }, error: fail }); enc.configure(c);
    } else if (d.frame) { if (!bad) { const k = d.i - key >= 60; if (k) key = d.i; enc.encode(d.frame, { keyFrame: k }); } d.frame.close(); }
    else if (d.end) { await enc.flush(); if (bad) return; enc.close(); muxer.finalize(); const { buffer } = muxer.target; postMessage({ file: buffer }, [buffer]); }
  } catch (e) { d.frame?.close(); fail(e); }
};
