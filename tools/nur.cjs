// Osmon va ko'cha chiroqlari nurini oldindan tayyorlaydi: sayt dev rejimda ochiq turganda (npx vite) node tools/nur.cjs [manzil]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), zlib = require('zlib');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } });
  await p.goto(`${process.argv[2] ?? 'http://localhost:5173/'}?nur`); await p.waitForFunction(() => window.__nur, null, { timeout: 60000 });
  const { key, d } = await p.evaluate(() => { const { key, data } = window.__nur, u = new Uint8Array(data[0].byteLength * 2); data.forEach((a, i) => u.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), i * a.byteLength)); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return { key, d: btoa(s) }; });
  await b.close(); const q = Buffer.from(d, 'base64'), n = q.length / 2, o = Buffer.alloc(4 + q.length); o.writeUInt32LE(key, 0); for (let i = 0; i < n; i++) { o[4 + i] = q[i * 2]; o[4 + n + i] = q[i * 2 + 1]; } // kichik va katta baytlar alohida: yaxshiroq siqiladi
  const f = path.join(__dirname, '../src/maket/nur.dat'); fs.writeFileSync(f, zlib.gzipSync(o, { level: 9 })); console.log('nur.dat', fs.statSync(f).size >> 10, 'KB, kalit', key);
})();
