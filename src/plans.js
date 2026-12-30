// PLANIROVKALAR — barcha o'lchamlar metrda. Haqiqiy chizmalar kelganda faqat shu fayl almashadi.
// x: chapdan o'ngga, z: yuqoridan pastga. Xona va devorlar devor O'QI bo'yicha beriladi,
// toza (ichki) o'lchamlar devor qalinligi ayirilib avtomatik hisoblanadi.
// Devor: w(x1,z1,x2,z2,tur,[teshiklar]); teshik: [tur, markaz koordinatasi, kenglik]
// Mebel: [tur, x, z, burilish°, uzunlik?] — 0° da orqasi yuqoriga (z-) qaragan.
const w = (x1, z1, x2, z2, k, o = []) => ({ x1, z1, x2, z2, k, o: o.map(([t, c, w]) => ({ t, c, w })) });
const r = (n, x, z, w, d, f = 'wood') => ({ n, x, z, w, d, f });

export const THICK = { ext: 0.3, party: 0.2, int: 0.12 };

const A = {
  id: 'A', kind: 'flat', rooms: 3, title: '3 xonali', w: 12, d: 7,
  list: [r('Yotoqxona', 0, 0, 3.6, 5.4), r('Bolalar xonasi', 3.6, 0, 3, 5.4), r('Oshxona-mehmonxona', 6.6, 0, 5.4, 5.4),
    r('Hammom', 0, 5.4, 2.4, 1.6, 'tile'), r('Dahliz', 2.4, 5.4, 9.6, 1.6, 'hall')],
  walls: [
    w(0, 0, 12, 0, 'ext', [['win', 1.8, 1.8], ['win', 5.1, 1.6], ['french', 9.3, 2.4]]),
    w(0, 0, 0, 7, 'ext', [['win', 3.9, 1.2]]),
    w(0, 7, 12, 7, 'party'), w(12, 0, 12, 7, 'party', [['entry', 6.2, 1]]),
    w(3.6, 0, 3.6, 5.4, 'int'), w(6.6, 0, 6.6, 5.4, 'int'),
    w(0, 5.4, 12, 5.4, 'int', [['door', 3, 0.9], ['door', 5.9, 0.9], ['door', 9, 1.4]]),
    w(2.4, 5.4, 2.4, 7, 'int', [['door', 6.2, 0.8]])],
  balcony: { x: 7.6, w: 3.4, side: 'n' },
  furniture: [['bed', 1.25, 2.1, 90], ['wardrobe', 3.2, 2.6, -90, 2.2], ['single', 4.75, 2.9, 90], ['desk', 6.2, 1.5, -90],
    ['tv', 6.87, 3.2, 90], ['rug', 7.9, 3.2, 90], ['sofa', 9, 3.2, -90], ['kitchen', 11.55, 3.5, -90, 3], ['table', 10.6, 1.3, 0],
    ['tub', 0.6, 6.2, 90], ['toilet', 1.45, 6.6, 180], ['sink', 1.5, 5.68, 0], ['cabinet', 7, 6.72, 180, 1.4], ['plant', 7, 0.55, 0]],
};

const B = {
  id: 'B', kind: 'flat', rooms: 2, title: '2 xonali', w: 10, d: 7,
  list: [r('Hammom', 0, 0, 2.8, 1.6, 'tile'), r('Dahliz', 2.8, 0, 7.2, 1.6, 'hall'), r('Yotoqxona', 0, 1.6, 4.4, 5.4),
    r('Oshxona-mehmonxona', 4.4, 1.6, 5.6, 5.4)],
  walls: [
    w(0, 0, 10, 0, 'party'), w(10, 0, 10, 7, 'party', [['entry', 0.75, 1]]),
    w(0, 0, 0, 7, 'ext', [['win', 5.6, 1.2]]),
    w(0, 7, 10, 7, 'ext', [['win', 2.2, 1.8], ['french', 6.4, 2.4], ['win', 9, 1.2]]),
    w(2.8, 0, 2.8, 1.6, 'int', [['door', 0.8, 0.8]]),
    w(0, 1.6, 10, 1.6, 'int', [['door', 3.65, 0.9], ['door', 5.5, 1.4]]), w(4.4, 1.6, 4.4, 7, 'int')],
  balcony: { x: 4.8, w: 3.2, side: 's' },
  furniture: [['bed', 1.25, 3.7, 90], ['wardrobe', 4, 4.8, -90, 2.4], ['tv', 4.67, 4.4, 90], ['rug', 5.7, 4.4, 90], ['sofa', 6.9, 4.4, -90],
    ['kitchen', 9.55, 3.4, -90, 3], ['table', 8.55, 5.9, 0], ['tub', 0.6, 0.8, 90], ['toilet', 1.4, 0.42, 0], ['sink', 2.15, 0.3, 0],
    ['cabinet', 7.6, 0.28, 0, 1.6], ['plant', 0.6, 6.4, 0]],
};

const C = {
  id: 'C', kind: 'flat', rooms: 1, title: '1 xonali', w: 8, d: 5.6,
  list: [r('Hammom', 0, 0, 2.4, 2, 'tile'), r('Dahliz', 2.4, 0, 2.6, 2, 'hall'), r('Oshxona', 5, 0, 3, 2, 'tile'), r('Yashash xonasi', 0, 2, 8, 3.6)],
  walls: [
    w(0, 0, 8, 0, 'party', [['entry', 3.7, 1]]), w(0, 0, 0, 5.6, 'party'), w(8, 0, 8, 5.6, 'party'),
    w(0, 5.6, 8, 5.6, 'ext', [['win', 1.6, 1.8], ['french', 5.6, 2.4]]),
    w(2.4, 0, 2.4, 2, 'int', [['door', 1.3, 0.8]]), w(5, 0, 5, 2, 'int'),
    w(0, 2, 8, 2, 'int', [['door', 3.7, 1], ['gap', 6.5, 1.9]])],
  balcony: { x: 4, w: 3.2, side: 's' },
  furniture: [['bed', 1.2, 3.9, 90], ['tv', 2.95, 4.2, 90], ['rug', 4, 4.2, 90], ['sofa', 5.1, 4.2, -90], ['table', 7, 3.4, 90],
    ['kitchen', 6.5, 0.45, 0, 2.7], ['tub', 0.6, 1, 90], ['toilet', 1.4, 0.42, 0], ['sink', 2.02, 0.3, 0], ['cabinet', 4.75, 1, -90, 1.2]],
};

const SA = {
  id: 'DA', kind: 'shop', title: "Do'kon", w: 12, d: 7,
  list: [r('Savdo zali', 0, 0, 12, 5, 'tile'), r('Ombor', 0, 5, 8.6, 2, 'hall'), r('Xodimlar / WC', 8.6, 5, 3.4, 2, 'tile')],
  walls: [
    w(0, 0, 12, 0, 'ext', [['shop', 2.6, 3.6], ['shopdoor', 6, 2], ['shop', 9.4, 3.6]]), w(0, 0, 0, 7, 'ext', [['shop', 2.5, 3]]),
    w(0, 7, 12, 7, 'party'), w(12, 0, 12, 7, 'party'),
    w(0, 5, 12, 5, 'int', [['door', 7, 1], ['door', 10.2, 0.8]]), w(8.6, 5, 8.6, 7, 'int')],
  furniture: [['counter', 10.8, 2.4, -90, 2], ['shelf', 2.4, 2.5, 90, 2.6], ['shelf', 4.4, 2.5, 90, 2.6], ['shelf', 7.8, 2.5, 90, 2.6],
    ['rack', 2.6, 4.7, 180, 4], ['rack', 2.6, 6.65, 180, 4.4], ['toilet', 11.4, 6.55, 180], ['sink', 11.4, 5.3, 0]],
};
const SB = {
  id: 'DB', kind: 'shop', title: "Do'kon", w: 10, d: 7,
  list: [r('Ombor', 0, 0, 7, 2, 'hall'), r('Xodimlar / WC', 7, 0, 3, 2, 'tile'), r('Savdo zali', 0, 2, 10, 5, 'tile')],
  walls: [
    w(0, 0, 10, 0, 'party'), w(10, 0, 10, 7, 'party'), w(0, 0, 0, 7, 'ext', [['shop', 4.6, 3]]),
    w(0, 7, 10, 7, 'ext', [['shop', 2.1, 3], ['shopdoor', 5, 2], ['shop', 7.9, 3]]),
    w(0, 2, 10, 2, 'int', [['door', 5.6, 1], ['door', 7.9, 0.8]]), w(7, 0, 7, 2, 'int')],
  furniture: [['counter', 8.8, 4.4, -90, 2], ['shelf', 1.8, 4.5, 90, 2.4], ['shelf', 3.7, 4.5, 90, 2.4], ['shelf', 6.4, 4.5, 90, 2.4],
    ['rack', 2.6, 2.3, 0, 4], ['rack', 2.6, 0.35, 0, 4.4], ['toilet', 9.4, 0.42, 0], ['sink', 8.6, 0.3, 0]],
};
const SC = {
  id: 'DC', kind: 'shop', title: "Do'kon", w: 8, d: 5.6,
  list: [r('Ombor', 0, 0, 5.2, 1.8, 'hall'), r('WC', 5.2, 0, 2.8, 1.8, 'tile'), r('Savdo zali', 0, 1.8, 8, 3.8, 'tile')],
  walls: [
    w(0, 0, 8, 0, 'party'), w(0, 0, 0, 5.6, 'party'), w(8, 0, 8, 5.6, 'party'),
    w(0, 5.6, 8, 5.6, 'ext', [['shop', 1.7, 2.4], ['shopdoor', 4, 1.8], ['shop', 6.3, 2.4]]),
    w(0, 1.8, 8, 1.8, 'int', [['door', 4.2, 1], ['door', 6, 0.8]]), w(5.2, 0, 5.2, 1.8, 'int')],
  furniture: [['counter', 7, 3.6, -90, 1.8], ['shelf', 1.7, 3.7, 90, 1.8], ['shelf', 5.2, 3.7, 90, 1.6], ['rack', 1.9, 2.1, 0, 3], ['rack', 2, 0.35, 0, 3.4],
    ['toilet', 7.4, 0.42, 0], ['sink', 6.7, 0.3, 0]],
};

/** Planirovkani ko'zgudagidek aks ettiradi (chap va o'ng xonadonlar uchun). */
export function mirror(p) {
  const m = (x) => +(p.w - x).toFixed(4);
  return {
    ...p, mirrored: true,
    list: p.list.map((q) => ({ ...q, x: m(q.x + q.w) })),
    walls: p.walls.map((q) => {
      const horiz = q.z1 === q.z2;
      return horiz
        ? { ...q, x1: m(q.x2), x2: m(q.x1), o: q.o.map((o) => ({ ...o, c: m(o.c) })) }
        : { ...q, x1: m(q.x1), x2: m(q.x2) };
    }),
    balcony: p.balcony && { ...p.balcony, x: m(p.balcony.x + p.balcony.w) },
    furniture: p.furniture.map(([t, x, z, a, l]) => [t, m(x), z, -a, l]),
  };
}

const EPS = 0.01;
/** Xonaning toza (devordan devorgacha) o'lchamlari va maydoni. */
export function netRoom(plan, q) {
  const half = (vertical, at, from, to) => {
    const hit = plan.walls.find((v) => (vertical
      ? v.x1 === v.x2 && Math.abs(v.x1 - at) < EPS && Math.min(v.z1, v.z2) < to - EPS && Math.max(v.z1, v.z2) > from + EPS
      : v.z1 === v.z2 && Math.abs(v.z1 - at) < EPS && Math.min(v.x1, v.x2) < to - EPS && Math.max(v.x1, v.x2) > from + EPS));
    return hit ? THICK[hit.k] / 2 : 0;
  };
  const x = q.x + half(true, q.x, q.z, q.z + q.d), x2 = q.x + q.w - half(true, q.x + q.w, q.z, q.z + q.d);
  const z = q.z + half(false, q.z, q.x, q.x + q.w), z2 = q.z + q.d - half(false, q.z + q.d, q.x, q.x + q.w);
  return { n: q.n, f: q.f, x, z, w: x2 - x, d: z2 - z, area: (x2 - x) * (z2 - z) };
}
export const netRooms = (plan) => plan.list.map((q) => netRoom(plan, q));
export const planArea = (plan) => netRooms(plan).reduce((s, q) => s + Math.round(q.area * 10) / 10, 0);

export const PLANS = { A, B, C, SA, SB, SC };

// Bir qavatdagi joylashuv (blok 28 × 14 m, o'rtada zina va lift)
export const BLOCK = { w: 28, d: 14, h: 3.2 };
export const SLOTS = [
  { flat: A, shop: SA, x: 0, z: 0 },
  { flat: B, shop: SB, x: 0, z: 7 },
  { flat: C, shop: SC, x: 10, z: 8.4 },
  { flat: mirror(B), shop: mirror(SB), x: 18, z: 7 },
  { flat: mirror(A), shop: mirror(SA), x: 16, z: 0 },
];
export const CORE = {
  walls: [w(12, 0, 16, 0, 'ext', [['win', 14, 1.6]]), w(14.1, 0, 14.1, 5, 'int'), w(12, 5, 14.1, 5, 'int', [['door', 13.1, 1]]),
    w(14.1, 2.6, 16, 2.6, 'int'), w(14.1, 5, 16, 5, 'int', [['gap', 15.05, 1.1]])],
};
