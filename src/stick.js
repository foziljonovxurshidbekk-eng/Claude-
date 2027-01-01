// Barmoq uchun yurish dastasi: faqat sensorli ekranda chiqadi
export function buildStick(walk) {
  const el = document.createElement('div'), knob = document.createElement('i'); el.id = 'stick'; el.append(knob); document.body.append(el); let id = null;
  const put = (e) => { const r = el.getBoundingClientRect(), R = r.width / 2, x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R, n = Math.max(1, Math.hypot(x, y)); walk.push(-y / n, x / n); knob.style.transform = `translate(${(x / n) * R * 0.6}px,${(y / n) * R * 0.6}px)`; };
  const end = (e) => { if (e.pointerId !== id) return; id = null; walk.push(0, 0); knob.style.transform = ''; };
  el.addEventListener('pointerdown', (e) => { id = e.pointerId; el.setPointerCapture(id); put(e); }); el.addEventListener('pointermove', (e) => { if (e.pointerId === id) put(e); }); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
}
