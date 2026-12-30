// PARKOVKA: joylar maketdagi chiziqlardan hisoblanadi. O'lchamlar metrda, maket (Blender) o'qlarida: y minus tomoni hovli va kanal.
// Har hovli = bolalar maydonchasi atrofidagi joylar: kanal bo'yidagi qiya qator + uylar orasidagi ustunlar.
export const SHIFT = 175, YARDS = 6, STEP = 61.5;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const SLANT = 2.75, TOP = -39.5, LOW = -44.7, mid = (x, w) => x + w / 2 + SLANT / 2;
const nose = Math.atan2(LOW - TOP, SLANT), side = Math.atan2(2.7, 5.4);

// Uylar oralig'i maketdagi 70 m dan 61.5 m ga qisqargan (tools/oraliq.py): har oraliqdan 8.5 m lik bo'lak va undagi ustun olingan
const CUT = 8.5, GAPS = range(YARDS - 1, (k) => [-44.6 - 70 * k, -36.1 - 70 * k]);
export const moved = (x) => x + GAPS.reduce((s, [, b]) => s + Math.min(CUT, Math.max(0, b - x)), 0);
// Kanal bo'yidagi qiya qator uzluksiz: [o'ng chekka, chap chekka]
const ROW = [17.41, moved(-393.99)], N = Math.floor((ROW[0] - ROW[1]) / 2.9), W = (ROW[0] - ROW[1]) / N;

export function stalls() {
  const out = [];
  range(N, (k) => { const x = ROW[1] + W * k; out.push({ yard: Math.min(YARDS - 1, Math.max(0, Math.round((-14 - x) / STEP))), kind: 'kanal', x: mid(x, W), y: (TOP + LOW) / 2, a: nose }); });
  for (let i = 0; i < YARDS; i++) {
    const add = (kind, x, y, a) => { x -= 70 * i; const r = kind === 'kocha' ? 1.45 : 2.8; if (!GAPS.some(([p, q]) => x + r > p && x - r < q)) out.push({ yard: i, kind, x: moved(x), y, a }); };
    range(7, (k) => { add('ustun', -27.9, -34.2 + 2.9 * k, -side); add('ustun', -42.1, -34.2 + 2.9 * k, side); });
    if (!i) range(6, (k) => add('ustun', 27.2, -35.6 + 2.9 * k, 0.327));
    range(18, (k) => add('kocha', -24.65 + 2.9 * k, 13.6, -Math.PI / 2)); // do'konlar oldi
  }
  return out;
}
/** Kanal qatorining chiziqlari: to'rt burchagi (x, y) */
export function extraLines() {
  const w = 0.07, q = range(N + 1, (k) => { const a = ROW[1] + W * k; return [[a - w, TOP], [a + SLANT - w, LOW], [a + SLANT + w, LOW], [a + w, TOP]]; });
  q.push([[ROW[1], TOP - w], [ROW[0], TOP - w], [ROW[0], TOP + w], [ROW[1], TOP + w]]); return q;
}
/** Turgan mashinalar ataylab kam: hovlida 2 ta, do'konlar oldida 1 ta. Joylar soni: stalls(). */
export function parkedCars() {
  const all = stalls();
  return Array.from({ length: YARDS }, (_, i) => { const own = all.filter((p) => p.yard === i), yard = own.filter((p) => p.kind !== 'kocha'), shop = own.filter((p) => p.kind === 'kocha'); return [yard[(3 + i * 5) % 13], yard.at(-2 - (i % 4)), shop[(4 + i * 7) % 18]]; })
    .flat().map((p, i) => ({ m: (i * 2 + Math.floor(i / 5)) % 5, x: p.x + SHIFT, y: 0.02, z: -p.y, a: p.a }));
}
