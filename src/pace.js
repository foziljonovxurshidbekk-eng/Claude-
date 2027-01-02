// KUCH: sahna har kompyuterning kuchiga moslashadi. Kamera harakatlanayotganda ulgurmasa, faqat shu paytda kamroq nuqta chiziladi;
// kamera to'xtashi bilan tasvir to'liq aniqlikda qayta chiziladi. Kuchli kompyuterda hech narsa o'zgarmaydi.
export const MOVE = [1, 0.85, 0.72, 0.6, 0.5], STILL = [1, 1, 0.85, 0.72];
const SLOW = { move: 0.026, still: 0.06 }, FAST = { move: 0.0185, still: 0.037 }, ENOUGH = { move: 4, still: 6 };
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
export function makePace(saved) {
  const cap = { move: MOVE.length - 1, still: STILL.length - 1 }, n = (v, m) => Math.min(m, Math.max(0, v | 0)), lv = { move: n(saved?.move, cap.move), still: n(saved?.still, cap.still) };
  const good = { move: 0, still: 0 }, wait = { move: 20, still: 20 }, until = { move: 0, still: 0 }, rose = { move: -1e9, still: -1e9 }; let t = 0, kind = '', win = [], sum = 0;
  return {
    lv, fps: 0,
    get scale() { return { move: MOVE[lv.move], still: STILL[lv.still] }; },
    /** dt: kadrlar orasi (s). Daraja o'zgarsa true. Bitta-yarimta tiqilish (yuklash) hisobga olinmaydi: o'rtadagi qiymat olinadi. */
    feed(dt, moving) {
      const k = moving ? 'move' : 'still'; t += dt; if (k !== kind) { kind = k; win = []; sum = 0; return false; } if (dt > 4) return false; // oyna yopiq turgan
      win.push(dt); sum += dt; if (sum > 2 ? win.length < 3 : win.length < 8 || (sum < 0.6 && win.length < 24)) return false;
      const m = mid(win); this.fps = Math.round(1 / m); win = []; sum = 0;
      if (m > SLOW[k]) { good[k] = 0; if (lv[k] === cap[k]) return false; if (t - rose[k] < 10) { wait[k] = Math.min(600, wait[k] * 3); } until[k] = t + wait[k]; lv[k]++; return true; } // ko'tarilgach yana ulgurmadi: keyingi urinish ancha keyin
      good[k] = m < FAST[k] ? good[k] + 1 : 0;
      if (lv[k] && good[k] >= ENOUGH[k] && t > until[k]) { good[k] = 0; rose[k] = t; lv[k]--; return true; }
      return false;
    },
  };
}
/** Videokarta o'chiq, hammasini protsessor chizyaptimi. */
export const isSoftware = (name) => /swiftshader|llvmpipe|softpipe|basic render|software/i.test(name);
