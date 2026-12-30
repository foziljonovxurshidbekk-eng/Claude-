import { BLOCKS, PROJECT, STATUS } from './data.js';
import { netRooms } from './plans.js';
import { TIMES, WEATHER } from './env.js';
import { drawingSVG } from './drawing.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = (n) => n.toLocaleString('ru-RU').replace(/,/g, ' ');
const uName = (u) => (u.kind === 'shop' ? `Do'kon ${u.no}` : `${u.no}-xonadon`);
const btn = (act, label, on, extra = '') => `<button type="button" data-a="${act}" aria-pressed="${!!on}" ${extra}>${label}</button>`;

export function mountUI(app) {
  const { state: s, units, env } = app;
  let seen = null, shown = 1; // shaxmatkada ko'rsatilgan blok

  const back = () => {
    if (s.view === 'unit') app.openFloor(s.block, s.floor);
    else if (s.view === 'floor') app.openBlock(s.block);
    else if (s.view === 'block') app.home();
  };

  let panel = null; // 'list' | 'env' | 'info' — bir vaqtda faqat bittasi, faqat so'ralganda ochiladi
  const closePanel = () => { if (!panel) return false; panel = null; render(); return true; };

  function render() {
    if (s.block !== seen) { seen = s.block; if (seen) shown = seen; }
    const u = s.unit, f = s.filter;
    if (panel === 'info' && !u) panel = null;

    // Yuqorida bitta qator: qayerdamiz va (xonadonda) eng muhim raqamlar
    const crumb = [btn('home', esc(PROJECT.name), false)];
    if (s.block) crumb.push(btn(`block:${s.block}`, `${s.block}-blok`, false));
    if (s.floor) crumb.push(btn(`floor:${s.block}:${s.floor}`, `${s.floor}-qavat`, false));
    $('top').innerHTML = `<nav aria-label="Joylashuv">${crumb.join('')}</nav>${u ? `<p><b>${esc(uName(u))}</b><b>${u.area.toFixed(1)} m²</b><span>${money(u.price)} so'm</span><span class="st ${u.status}">${STATUS[u.status].label}</span></p>` : ''}${PROJECT.demo ? '<small>Namuna, narxlar shartli</small>' : ''}`;

    // Pastdagi yagona boshqaruv qatori
    const open = (id, label) => btn(`panel:${id}`, label, panel === id, `aria-expanded="${panel === id}"`);
    let mid;
    if (u) mid = `<div>${btn('t:furniture', 'Mebel', s.furniture)}${btn('t:names', 'Nomlar', s.names)}${btn('t:dims', "O'lchamlar", s.dims)}${btn('t:rotate', 'Aylanish', s.rotate)}${btn('drawing', 'Chizma', false)}${open('info', 'Batafsil')}</div>`;
    else if (s.block) mid = `<div><span>Qavat</span>${Array.from({ length: PROJECT.floors }, (_, i) => btn(`floor:${s.block}:${i + 1}`, i + 1, s.floor === i + 1)).join('')}</div>`;
    else mid = `<div><span>Blok</span>${BLOCKS.map((b) => btn(`block:${b.id}`, b.id, false)).join('')}</div>`;
    $('dock').innerHTML = `<div>${s.view === 'site' ? '' : btn('back', 'Orqaga', false)}${open('list', 'Xonadonlar')}</div>${mid}<div>${open('env', `${TIMES[env.time].label}, ${WEATHER[env.weather].label.toLowerCase()}`)}${document.fullscreenEnabled ? btn('full', document.fullscreenElement ? 'Kichraytirish' : "To'liq ekran", false) : ''}</div>`;

    const box = $('panel'); box.hidden = !panel; box.className = panel ?? '';
    if (panel === 'list') {
      const mine = units.filter((q) => q.block === shown), rows = [];
      for (let fl = PROJECT.floors; fl >= 1; fl--) {
        const cells = mine.filter((q) => q.floor === fl).map((q) => `<button type="button" class="cell ${q.status}${app.matches(q) ? '' : ' off'}" data-a="unit:${q.id}" aria-pressed="${u === q}" aria-label="${esc(uName(q))}, ${q.area} m², ${esc(STATUS[q.status].label)}"><b>${q.kind === 'shop' ? 'D' : q.rooms}</b><i>${Math.round(q.area)}</i></button>`).join('');
        rows.push(`<div class="row">${btn(`floor:${shown}:${fl}`, fl, false, `class="fl" aria-label="${fl}-qavatni ochish"`)}${cells}</div>`);
      }
      box.innerHTML = `<div class="blocks">${BLOCKS.map((b) => btn(`show:${b.id}`, b.id, shown === b.id, `aria-label="${b.id}-blok"`)).join('')}</div>
        <div class="chess">${rows.join('')}</div>
        <div class="legend">${Object.entries(STATUS).map(([k, v]) => `<span class="${k}">${v.label}</span>`).join('')}<em>${units.filter(app.matches).length} ta mos</em></div>
        <div class="seg">${[[1, '1 xona'], [2, '2 xona'], [3, '3 xona'], [0, "Do'kon"]].map(([k, l]) => btn(`rooms:${k}`, l, f.rooms === k)).join('')}</div>
        <div class="seg">${btn('free', "Faqat bo'sh", f.free)}${btn('t:statuses', 'Holat ranglari', s.statuses)}</div>`;
    } else if (panel === 'env') {
      box.innerHTML = `<div class="seg" role="group" aria-label="Kun vaqti">${Object.entries(TIMES).map(([k, v]) => btn(`time:${k}`, v.label, env.time === k)).join('')}</div>
        <div class="seg" role="group" aria-label="Ob-havo">${Object.entries(WEATHER).map(([k, v]) => btn(`wx:${k}`, v.label, env.weather === k)).join('')}</div>`;
    } else if (panel === 'info') {
      const list = units.filter((q) => q.block === u.block && q.floor === u.floor), i = list.indexOf(u);
      box.innerHTML = `<table>${netRooms(u.plan).map((q) => `<tr><td>${esc(q.n)}</td><td>${q.w.toFixed(2)} × ${q.d.toFixed(2)}</td><td>${q.area.toFixed(1)} m²</td></tr>`).join('')}</table>
        <p>1 m² narxi: ${money(Math.round(u.price / u.area / 1000) * 1000)} so'm</p>
        <div class="seg">${btn(`unit:${list[(i + list.length - 1) % list.length].id}`, 'Oldingi xonadon')}${btn(`unit:${list[(i + 1) % list.length].id}`, 'Keyingi xonadon')}</div>`;
    }
  }

  // Tinch rejim: 4 soniya tegilmasa hamma tugma va yozuv yo'qoladi, faqat bino qoladi
  let last = performance.now(), quiet = false, wasQuiet = false;
  const wake = (e) => { if (e.type === 'pointerdown') wasQuiet = quiet; last = performance.now(); if (quiet) { quiet = false; document.body.classList.remove('quiet'); } };
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(ev, wake, { passive: true, capture: true });
  setInterval(() => { if (!quiet && !panel && !$('drawing').open && !document.querySelector('#dock :focus-visible') && performance.now() - last > 4000) { quiet = true; document.body.classList.add('quiet'); } }, 300);
  document.addEventListener('fullscreenchange', render);

  const dlg = $('drawing');
  function showDrawing() {
    const u = s.unit; dlg.innerHTML = `<header><div><h1>${esc(uName(u))}</h1><p>${u.block}-blok, ${u.floor}-qavat, ${u.area.toFixed(1)} m². O'lchamlar metrda, devordan devorgacha.</p></div><div>${window.self === window.top ? btn('print', 'Chop etish') : ''}${btn('close', 'Yopish')}</div></header>${drawingSVG(u.plan, u.floor)}`;
    dlg.showModal();
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]'); if (!el) return; const [a, x, y] = el.dataset.a.split(':');
    ({
      home: app.home, back, panel: () => { panel = panel === x ? null : x; render(); }, show: () => { shown = +x; render(); },
      full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {}), block: () => app.openBlock(+x), floor: () => app.openFloor(+x, +y), unit: () => { if (panel === 'list') panel = null; app.openUnit(units.find((u) => u.id === x)); },
      rooms: () => app.setFilter({ rooms: s.filter.rooms === +x ? null : +x }), free: () => app.setFilter({ free: !s.filter.free }), t: () => app.toggle(x),
      time: () => app.setEnv(x), wx: () => app.setEnv(null, x), drawing: showDrawing, close: () => dlg.close(), print: () => print(),
    })[a]();
    if (el.dataset.a && !el.isConnected) document.querySelector(`[data-a="${el.dataset.a}"]`)?.focus({ preventScroll: true });
  });
  return { render, back, closePanel, wasQuiet: () => wasQuiet };
}
