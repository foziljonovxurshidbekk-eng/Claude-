// LOYIHA MA'LUMOTI. Maydonlar AutoCAD chizmasidan. NARX va HOLAT hozircha NAMUNA (o'ylab topilgan),
// xonadon va uy raqamlari ham shartli. Keyin loadUnits() hammasini server orqali UYSOT'dan oladi, qolgan kod o'zgarmaydi.
import { SECTIONS } from './plans.js';

export const PROJECT = { name: 'Quvasoy', demo: true, floors: 5 }; // 1-qavat noturar (do'konlar), ustida 4 ta turar joy qavati

// Uylar maketdagidek bir qatorda, oralig'i 61.5 m (qurilish maydonidagidek). Hovli tomoni +z, ko'cha tomoni -z.
export const BLOCKS = [0, 1, 2, 3, 4, 5].map((i) => ({ id: i + 1, x: 175 - i * 61.5, z: 0, flip: true }));

export const STATUS = {
  free: { label: "Bo'sh", color: '#1fa27a' },
  hold: { label: 'Bron', color: '#d9982b' },
  sold: { label: 'Sotilgan', color: '#8b929c' },
};

export async function loadUnits() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const units = [];
  for (const b of BLOCKS) for (let f = 1; f <= PROJECT.floors; f++) SECTIONS.forEach((sec, k) => (f === 1 ? sec.shops : sec.flats).forEach((plan, i) => {
    const v = rnd(), area = plan.total, perM = f === 1 ? 14_000_000 : 8_800_000 - f * 100_000;
    units.push({
      id: `${b.id}-${sec.id}-${f}-${i}`, block: b.id, sec: sec.id, floor: f, plan, kind: plan.kind, rooms: plan.rooms, area,
      no: f === 1 ? `D${k * 3 + i + 1}` : String(k * 20 + (f - 2) * 5 + i + 1),
      status: v < 0.55 ? 'free' : v < 0.68 ? 'hold' : 'sold', price: Math.round((area * perM) / 1e6) * 1e6,
    });
  }));
  return units;
}
/** Atrof tuman ichida yo'qoladigan chegara: uylar qatoridan masofa, metr. */
export const HAZE = { x: [-160, 200], from: 165, to: 400 };
export const hazeDist = (x, z) => Math.hypot(Math.max(HAZE.x[0] - x, 0, x - HAZE.x[1]), z);
