// 2D chizma: 3D bilan bir xil planirovka ma'lumotidan chiziladi
import { THICK, netRooms } from './plans.js';
const f = (n) => +n.toFixed(3);
export function drawingSVG(plan, floor = 2) {
  let s = ''; const B = floor > 1 ? plan.balcony : null, D = 1.35;
  const top = B?.side === 'n' ? 3 : 1.9, bot = B?.side === 's' ? 1.9 : 0.6;
  for (const v of plan.walls) {
    const h = v.z1 === v.z2, t = THICK[v.k], e = v.k === 'int' ? 0 : t / 2, a0 = Math.min(h ? v.x1 : v.z1, h ? v.x2 : v.z2) - e, a1 = Math.max(h ? v.x1 : v.z1, h ? v.x2 : v.z2) + e, at = h ? v.z1 : v.x1;
    const rect = (c, a, b, th = t) => { s += h ? `<rect class="${c}" x="${f(a)}" y="${f(at - th / 2)}" width="${f(b - a)}" height="${th}"/>` : `<rect class="${c}" x="${f(at - th / 2)}" y="${f(a)}" width="${th}" height="${f(b - a)}"/>`; };
    let p = a0;
    for (const o of [...v.o].sort((m, n) => m.c - n.c)) {
      const a = o.c - o.w / 2, b = o.c + o.w / 2; rect('w', p, a); p = b;
      if (o.t === 'door' || o.t === 'entry') {
        const l = o.w, d = o.t === 'entry' ? (at > 5 ? -1 : 1) : h ? (at > 3 ? -1 : 1) : -1;
        s += h ? `<path class="d" d="M${f(a)} ${f(at)}V${f(at + d * l)}A${l} ${l} 0 0 ${d > 0 ? 0 : 1} ${f(b)} ${f(at)}"/>` : `<path class="d" d="M${f(at)} ${f(a)}H${f(at + d * l)}A${l} ${l} 0 0 ${d > 0 ? 1 : 0} ${f(at)} ${f(b)}"/>`;
      } else if (o.t !== 'gap') { rect('g', a, b); rect('g', a, b, 0.04); }
    }
    rect('w', p, a1);
  }
  if (B) s += `<rect class="b" x="${f(B.x)}" y="${B.side === 'n' ? -0.15 - D : plan.d + 0.15}" width="${B.w}" height="${D}"/><text class="s" x="${f(B.x + B.w / 2)}" y="${B.side === 'n' ? -0.75 : plan.d + 0.95}">Balkon</text>`;
  const dim = (x1, y1, x2, y2, v) => { const h = y1 === y2, x = (x1 + x2) / 2, y = (y1 + y2) / 2; const tick = (a, b) => `<path class="m" d="M${f(a - 0.09)} ${f(b + 0.09)}l.18 -.18"/>`; s += `<path class="m" d="M${f(x1)} ${f(y1)}L${f(x2)} ${f(y2)}"/>${tick(x1, y1)}${tick(x2, y2)}<text class="n" ${h ? `x="${f(x)}" y="${f(y - 0.09)}"` : `transform="translate(${f(x - 0.09)} ${f(y)}) rotate(-90)"`}>${v.toFixed(2)}</text>`; };
  for (const q of netRooms(plan)) {
    const small = q.d < 2.2, cx = q.x + q.w / 2, cy = q.z + q.d / 2 + (small ? 0.15 : 0);
    const fs = Math.min(0.26, (q.w - 0.9) / (q.n.length * 0.56));
    s += `<text class="t" style="font-size:${f(fs)}px" x="${f(cx + 0.2)}" y="${f(cy)}">${q.n}</text><text class="s" x="${f(cx + 0.2)}" y="${f(cy + 0.32)}">${q.area.toFixed(1)} m²</text>`;
    dim(q.x, q.z + 0.4, q.x + q.w, q.z + 0.4, q.w); dim(q.x + 0.4, q.z, q.x + 0.4, q.z + q.d, q.d);
  }
  const yo = -(top - 0.6); dim(-0.15, yo, plan.w + 0.15, yo, plan.w + 0.3); dim(-0.95, -0.15, -0.95, plan.d + 0.15, plan.d + 0.3);
  return `<svg viewBox="-1.6 ${-top} ${plan.w + 2.2} ${plan.d + top + bot}" role="img" aria-label="Planirovka chizmasi">${s}</svg>`;
}
