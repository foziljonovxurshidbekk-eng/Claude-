// SIFAT BOSHQARUVI: videokarta ulgurmasa, tasvir bosqichma-bosqich yengillashadi. Ekran qanchalik zich bo'lmasin, hisoblanadigan nuqtalar soni chegaralangan.
export const LEVELS = [
  { px: 2.4e6, ao: true, detail: 1 },
  { px: 1.7e6, ao: true, detail: 0.85 },
  { px: 1.5e6, ao: false, detail: 0.7 },
  { px: 1.1e6, ao: false, detail: 0.5 },
  { px: 0.8e6, ao: false, detail: 0.4 },
];
/** Tasvir zichligi: ekran zichligidan oshmaydi, umumiy nuqtalar px dan oshmaydi. */
export const ratioFor = (w, h, dpr, px) => Math.min(dpr, Math.sqrt(px / Math.max(1, w * h)));

const GAP = 10.5, SLOW = 21, WARM = 4000, WINDOW = 1500; // ms: 120 Hz ekranda 60 kadr yetadi; o'rtacha 21 ms dan sekin bo'lsa pasayadi
/** apply(daraja) sifat o'zgarganda chaqiriladi. frame(t) — shu kadr chizilsinmi. */
export function createQuality(apply, start = 0) {
  let level = Math.min(LEVELS.length - 1, Math.max(0, start | 0)), last = -1e9, sum = 0, n = 0, from = null, first = 0, base = level, done = false;
  const set = (l) => { level = l; sum = n = 0; from = null; apply(l); };
  return {
    get level() { return level; },
    frame(t) {
      const gap = t - last; if (gap < GAP) return false; last = t;
      if (from === null) from = t + (first ? 700 : WARM); // yuklanish va almashish paytidagi sakrashlar hisobga kirmaydi
      if (done || t < from || gap > 250) return true;
      sum += gap; n++;
      if (sum < WINDOW) return true;
      const mean = sum / n; sum = n = 0;
      if (mean <= SLOW) return true;
      if (!first) { first = mean; base = level; }
      if (level < LEVELS.length - 1) set(level + 1);
      else { done = true; if (mean > first * 0.93 && base < level) set(base); } // pasaytirish yordam bermadi (masalan, quvvat tejash rejimi 30 kadrga cheklagan): sifat qaytadi
      return true;
    },
  };
}
