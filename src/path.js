// Xonadon ichida yurish: 10 sm lik katakda yo'l qidiradi, devor, mebel va ochiq eshik tabaqasini aylanib o'tadi
const STEP = 0.1, BODY = 0.23;
export function walkMap(plan, solids) {
  const W = Math.ceil(plan.w / STEP), H = Math.ceil(plan.d / STEP), free = new Uint8Array(W * H), clear = new Float32Array(W * H);
  const floor = [...plan.list.flatMap((q) => q.parts), ...plan.opens.filter((o) => o.t === 'door' || o.t === 'gap').map((o) => o.r)], block = [...plan.walls, ...plan.cols, ...solids];
  const dist = ([x, z, w, d], a, b) => Math.hypot(Math.max(x - a, 0, a - x - w), Math.max(z - b, 0, b - z - d));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = (i + 0.5) * STEP, z = (j + 0.5) * STEP; if (!floor.some((r) => dist(r, x, z) < 0.01)) continue; const c = block.reduce((m, r) => Math.min(m, dist(r, x, z)), 9); clear[j * W + i] = c; if (c > BODY) free[j * W + i] = 1; }
  const cell = (x, z) => Math.floor(z / STEP) * W + Math.floor(x / STEP), pt = (k) => [((k % W) + 0.5) * STEP, (Math.floor(k / W) + 0.5) * STEP];
  const see = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let i = 0; i <= n; i++) if (!free[cell(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)]) return false; return true; };
  const flood = (s) => { const from = new Int32Array(W * H).fill(-1); from[s] = s; const q = [s]; for (let h = 0; h < q.length; h++) { const k = q[h], x = k % W; for (const n of [k - W, k + W, x ? k - 1 : -1, x < W - 1 ? k + 1 : -1]) if (n >= 0 && n < W * H && free[n] && from[n] < 0) { from[n] = k; q.push(n); } } return { from, q }; };
  // eng katta bog'langan bo'sh joy
  let area = [], seen = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) if (free[k] && !seen[k]) { const { q } = flood(k); q.forEach((c) => { seen[c] = 1; }); if (q.length > area.length) area = q; }
  // har xonada to'xtash joylari: eng keng nuqtalar
  const inArea = new Set(area), stops = plan.list.map((q) => { const c = area.filter((k) => { const [x, z] = pt(k); return q.parts.some((r) => dist(r, x, z) < 0.01); }).sort((a, b) => clear[b] - clear[a]); return { n: q.n, at: c.slice(0, Math.max(1, Math.floor(c.length * 0.25))) }; }).filter((s) => s.at.length && !/hammom|hojatxona|wc|sanuzel/i.test(s.n));
  return {
    stops: stops.map((s) => ({ n: s.n, pts: s.at.map(pt) })), ok: (x, z) => inArea.has(cell(x, z)),
    route(a, b) { const s = cell(...a), e = cell(...b), { from } = flood(s); if (from[e] < 0) return null; const p = [b]; for (let k = e; k !== s; k = from[k]) p.push(pt(k)); p.push(a); p.reverse(); const out = [a]; for (let i = 0; i < p.length - 1;) { let j = p.length - 1; while (j > i + 1 && !see(p[i], p[j])) j--; out.push(p[j]); i = j; } return out; },
  };
}
