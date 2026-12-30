// PARKOVKA: joylar maketdagi chiziqlardan hisoblanadi. O'lchamlar metrda, maket (Blender) o'qlarida: y minus tomoni hovli va kanal.
// Har hovli = bolalar maydonchasi atrofidagi joylar: kanal bo'yidagi qiya qator + uylar orasidagi ustunlar.
export const SHIFT = 175, YARDS = 6, STEP = 70;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const SLANT = 2.75, TOP = -39.5, LOW = -44.7, mid = (x, w) => x + w / 2 + SLANT / 2;
const nose = Math.atan2(LOW - TOP, SLANT), side = Math.atan2(2.7, 5.4);

/** Maketdagi ikki bo'shliq to'ldiriladi (1-hovlidan tashqari, unda 39 ta joy bor): [chap chiziq, joylar soni, joy eni] */
const FILL = [[17.41, 3, 8.6 / 3], [-26.59, 2, 3.15]];

export function stalls() {
  const out = [];
  for (let i = 0; i < YARDS; i++) {
    const s = -STEP * i, add = (kind, x, y, a) => out.push({ yard: i, kind, x: s + x, y, a });
    range(13, (k) => add('kanal', mid(-20.29 + 2.9 * k, 2.9), (TOP + LOW) / 2, nose));
    range(6, (k) => add('kanal', mid(-43.99 + 2.9 * k, 2.9), (TOP + LOW) / 2, nose));
    if (i) for (const [x, n, w] of FILL) range(n, (k) => add('kanal', mid(x + w * k, w), (TOP + LOW) / 2, nose));
    range(7, (k) => { add('ustun', -27.9, -34.2 + 2.9 * k, -side); add('ustun', -42.1, -34.2 + 2.9 * k, side); });
    if (!i) range(6, (k) => add('ustun', 27.2, -35.6 + 2.9 * k, 0.327));
    range(18, (k) => add('kocha', -24.65 + 2.9 * k, 13.6, -Math.PI / 2)); // do'konlar oldi
  }
  return out;
}
/** Qo'shilgan chiziqlar: to'rt burchagi (x, y) */
export function extraLines() {
  const q = [], w = 0.07;
  for (let i = 1; i < YARDS; i++) for (const [x, n, d] of FILL) {
    const s = x - STEP * i; for (let k = 1; k < n; k++) { const a = s + d * k; q.push([[a - w, TOP], [a + SLANT - w, LOW], [a + SLANT + w, LOW], [a + w, TOP]]); }
    q.push([[s, TOP - w], [s + n * d, TOP - w], [s + n * d, TOP + w], [s, TOP + w]]);
  }
  return q;
}
/** Turgan mashinalar ataylab kam: hovlida 2 ta, do'konlar oldida 1 ta. Joylar soni: stalls(). */
export function parkedCars() {
  const all = stalls();
  return Array.from({ length: YARDS }, (_, i) => { const own = all.filter((p) => p.yard === i), yard = own.filter((p) => p.kind !== 'kocha'), shop = own.filter((p) => p.kind === 'kocha'); return [yard[(3 + i * 5) % 13], yard.at(-2 - (i % 4)), shop[(4 + i * 7) % 18]]; })
    .flat().map((p, i) => ({ m: (i * 2 + Math.floor(i / 5)) % 5, x: p.x + SHIFT, y: 0.02, z: -p.y, a: p.a }));
}
