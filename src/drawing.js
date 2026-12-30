// 2D chizma: 3D bilan bir xil ma'lumotdan chiziladi
import { roomArea } from './plans.js';
import { roomDims, outerBox } from './interior.js';
const f = (n) => +n.toFixed(3);
export function drawingSVG(plan) {
  let s = ''; const B = plan.balcony, [X1, Z1, X2, Z2] = outerBox(plan);
  const rect = (c, [x, z, w, d]) => { s += `<rect class="${c}" x="${f(x)}" y="${f(z)}" width="${f(w)}" height="${f(d)}"/>`; };
  if (B) { rect('b', B.r); s += `<text class="s" x="${f(B.r[0] + B.r[2] / 2)}" y="${f(B.r[1] + B.r[3] / 2 + 0.07)}">${B.n} ${B.real.toFixed(1)} m²</text>`; }
  plan.walls.forEach((r) => rect('w', r)); plan.cols.forEach((r) => rect('w', r));
  for (const o of plan.opens) {
    const [x, z, w, d] = o.r, h = w > d, L = h ? w : d;
    if (o.t === 'door' || o.t === 'entry') for (const [e, l] of o.two ? [[0, L / 2], [1, L / 2]] : [[o.h ?? 0, L]]) {
      const k = e ? -1 : 1; // oshiq-moshiqdan teshik ichiga yo'nalish
      const px = h ? x + (e ? L : 0) : x + w / 2, pz = h ? z + d / 2 : z + (e ? L : 0), sweep = (h ? k * o.s : -k * o.s) > 0 ? 0 : 1;
      s += h ? `<path class="d" d="M${f(px)} ${f(pz)}v${f(o.s * l)}A${f(l)} ${f(l)} 0 0 ${sweep} ${f(px + k * l)} ${f(pz)}"/>` : `<path class="d" d="M${f(px)} ${f(pz)}h${f(o.s * l)}A${f(l)} ${f(l)} 0 0 ${sweep} ${f(px)} ${f(pz + k * l)}"/>`;
    } else if (o.t !== 'gap') { rect('g', o.r); rect('g', h ? [x, z + d / 2 - 0.02, w, 0.04] : [x + w / 2 - 0.02, z, 0.04, d]); }
  }
  const dim = (x1, y1, x2, y2, v) => { const h = y1 === y2, x = x1 + (x2 - x1) * (h ? 0.3 : 0.5), y = y1 + (y2 - y1) * (h ? 0.5 : 0.7); const tick = (a, b) => `<path class="m" d="M${f(a - 0.09)} ${f(b + 0.09)}l.18 -.18"/>`; s += `<path class="m" d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}"/>${tick(x1, y1)}${tick(x2, y2)}<text class="n" ${h ? `x="${f(x)}" y="${f(y - 0.06)}"` : `transform="translate(${f(x - 0.06)} ${f(y)}) rotate(-90)"`}>${v.toFixed(2)}</text>`; };
  for (const q of plan.list) {
    const m = roomDims(q); dim(m.x1, m.zl, m.x2, m.zl, m.w); dim(m.xl + 0.1, m.z1, m.xl + 0.1, m.z2, m.d);
    const wide = m.x2 - m.x1, cx = m.x1 + Math.min(wide / 2, (m.xl - m.x1) / 2 + 0.05), cy = m.c[1] + (m.z2 - m.z1 < 2 ? 0.2 : 0), fs = Math.min(0.25, (m.xl - m.x1 - 0.1) / (q.n.length * 0.56));
    s += `<text class="t" style="font-size:${f(fs)}px" x="${f(cx)}" y="${f(cy)}">${q.n}</text><text class="s" x="${f(cx)}" y="${f(cy + 0.28)}">${roomArea(q).toFixed(1)} m²</text>`;
  }
  dim(X1, Z1 - 0.75, X2, Z1 - 0.75, X2 - X1); dim(X1 - 0.7, Z1, X1 - 0.7, Z2, Z2 - Z1);
  const y0 = Math.min(Z1, B ? B.r[1] : Z1) - 1.1, y1 = Math.max(Z2, B ? B.r[1] + B.r[3] : Z2) + 0.15;
  return `<svg viewBox="${f(X1 - 1.1)} ${f(y0)} ${f(X2 - X1 + 1.3)} ${f(y1 - y0)}" role="img" aria-label="Planirovka chizmasi">${s}</svg>`;
}
