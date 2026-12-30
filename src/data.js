// LOYIHA MA'LUMOTI. Hozircha NAMUNA: narx va holatlar o'ylab topilgan.
// Keyin loadUnits() ma'lumotni server orqali UYSOT'dan oladi, qolgan kod o'zgarmaydi.
import { SLOTS, planArea } from './plans.js';

export const PROJECT = { name: 'Loyiha nomi', demo: true, floors: 5 };

// x, z: blok markazi (m). flip: 180° burilgan. shops: 1-qavat do'konlar.
export const BLOCKS = [
  { id: 1, x: -37, z: -30, flip: true, shops: false },
  { id: 2, x: 0, z: -30, flip: true, shops: false },
  { id: 3, x: 37, z: -30, flip: true, shops: false },
  { id: 4, x: -37, z: 30, flip: false, shops: true },
  { id: 5, x: 0, z: 30, flip: false, shops: true },
  { id: 6, x: 37, z: 30, flip: false, shops: true },
];

export const STATUS = {
  free: { label: "Bo'sh", color: '#14845e' },
  hold: { label: 'Bron', color: '#3f74c4' },
  sold: { label: 'Sotilgan', color: '#8b929c' },
};

export async function loadUnits() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const units = [];
  for (const b of BLOCKS) {
    let flat = 0, shop = 0;
    for (let f = 1; f <= PROJECT.floors; f++) {
      SLOTS.forEach((s, slot) => {
        const isShop = b.shops && f === 1;
        const plan = isShop ? s.shop : s.flat;
        const v = rnd();
        const area = +planArea(plan).toFixed(1);
        const perM = isShop ? 14_000_000 : 8_200_000 + f * 100_000;
        units.push({
          id: `${b.id}-${f}-${slot}`, block: b.id, floor: f, slot, plan, kind: plan.kind, rooms: plan.rooms ?? 0, area,
          no: isShop ? `D${++shop}` : String(++flat),
          status: v < 0.55 ? 'free' : v < 0.68 ? 'hold' : 'sold',
          price: Math.round((area * perM) / 1e6) * 1e6,
        });
      });
    }
  }
  return units;
}
