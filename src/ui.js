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
  let shown = 1; // shaxmatkada ko'rsatilgan blok

  const back = () => {
    if (s.view === 'unit') app.openFloor(s.block, s.floor);
    else if (s.view === 'floor') app.openBlock(s.block);
    else if (s.view === 'block') app.home();
  };

  function render() {
    if (s.block) shown = s.block;
    const crumb = [btn('home', 'Butun loyiha', s.view === 'site')];
    if (s.block) crumb.push(btn(`block:${s.block}`, `${s.block}-blok`, s.view === 'block'));
    if (s.floor) crumb.push(btn(`floor:${s.block}:${s.floor}`, `${s.floor}-qavat`, s.view === 'floor'));
    if (s.unit) crumb.push(btn('noop', uName(s.unit), true));
    $('top').innerHTML = `<div class="brand">${esc(PROJECT.name)}${PROJECT.demo ? '<small>Namuna: narx va holatlar shartli</small>' : ''}</div><nav aria-label="Joylashuv">${crumb.join('')}</nav>`;

    const f = s.filter, mine = units.filter((u) => u.block === shown), found = units.filter(app.matches);
    const rows = [];
    for (let fl = PROJECT.floors; fl >= 1; fl--) {
      const cells = mine.filter((u) => u.floor === fl).map((u) => `<button type="button" class="cell ${u.status}${app.matches(u) ? '' : ' off'}" data-a="unit:${u.id}" aria-pressed="${s.unit === u}" aria-label="${esc(uName(u))}, ${u.area} m², ${esc(STATUS[u.status].label)}"><b>${u.kind === 'shop' ? 'D' : u.rooms}</b><i>${Math.round(u.area)}</i></button>`).join('');
      rows.push(`<div class="row">${btn(`floor:${shown}:${fl}`, `${fl}`, s.floor === fl && s.block === shown, `class="fl" aria-label="${fl}-qavatni ochish"`)}${cells}</div>`);
    }
    $('nav').innerHTML = `
      <section><h2>Blok</h2><div class="blocks">${BLOCKS.map((b) => btn(`block:${b.id}`, b.id, shown === b.id && s.block)).join('')}</div></section>
      <section><h2>${shown}-blok <span>qavat · xona · m²</span></h2><div class="chess">${rows.join('')}</div>
        <div class="legend">${Object.entries(STATUS).map(([k, v]) => `<span class="${k}">${v.label}</span>`).join('')}</div></section>
      <section><h2>Qidirish <span>${found.length} ta mos</span></h2>
        <div class="seg">${[[1, '1 xona'], [2, '2 xona'], [3, '3 xona'], [0, "Do'kon"]].map(([k, l]) => btn(`rooms:${k}`, l, f.rooms === k)).join('')}</div>
        <div class="seg two">${btn('free', "Faqat bo'sh", f.free)}${btn('t:statuses', 'Holat ranglari', s.statuses)}</div></section>`;

    const u = s.unit; $('card').hidden = !u;
    if (u) {
      const list = units.filter((q) => q.block === u.block && q.floor === u.floor), i = list.indexOf(u);
      $('card').innerHTML = `
        <div class="st ${u.status}">${STATUS[u.status].label}</div>
        <h1>${esc(uName(u))}</h1><p class="sub">${u.block}-blok, ${u.floor}-qavat${u.rooms ? `, ${u.rooms} xonali` : ''}</p>
        <div class="big"><b>${u.area.toFixed(1)}</b> m²</div>
        <p class="price">${money(u.price)} so'm<small>${money(Math.round(u.price / u.area / 1000) * 1000)} so'm / m²${PROJECT.demo ? ' · shartli narx' : ''}</small></p>
        <div class="tools">${btn('t:furniture', 'Mebel', s.furniture)}${btn('t:dims', "O'lchamlar", s.dims)}${btn('t:rotate', 'Aylanish', s.rotate)}${btn('drawing', 'Chizma', false)}</div>
        <table><caption>Xonalar</caption>${netRooms(u.plan).map((q) => `<tr><td>${esc(q.n)}</td><td>${q.w.toFixed(2)} × ${q.d.toFixed(2)}</td><td>${q.area.toFixed(1)} m²</td></tr>`).join('')}</table>
        <div class="step">${btn(`unit:${list[(i + list.length - 1) % list.length].id}`, 'Oldingisi')}${btn(`unit:${list[(i + 1) % list.length].id}`, 'Keyingisi')}</div>`;
    }
    $('env').innerHTML = `<div class="seg" role="group" aria-label="Kun vaqti">${Object.entries(TIMES).map(([k, v]) => btn(`time:${k}`, v.label, env.time === k)).join('')}</div>
      <div class="seg" role="group" aria-label="Ob-havo">${Object.entries(WEATHER).map(([k, v]) => btn(`wx:${k}`, v.label, env.weather === k)).join('')}</div>`;
  }

  const dlg = $('drawing');
  function showDrawing() {
    const u = s.unit; dlg.innerHTML = `<header><div><h1>${esc(uName(u))}</h1><p>${u.block}-blok, ${u.floor}-qavat, ${u.area.toFixed(1)} m². O'lchamlar metrda, devordan devorgacha.</p></div><div>${window.self === window.top ? btn('print', 'Chop etish') : ''}${btn('close', 'Yopish')}</div></header>${drawingSVG(u.plan, u.floor)}`;
    dlg.showModal();
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]'); if (!el) return; const [a, x, y] = el.dataset.a.split(':');
    ({
      home: app.home, noop() {}, block: () => app.openBlock(+x), floor: () => app.openFloor(+x, +y), unit: () => app.openUnit(units.find((u) => u.id === x)),
      rooms: () => app.setFilter({ rooms: s.filter.rooms === +x ? null : +x }), free: () => app.setFilter({ free: !s.filter.free }), t: () => app.toggle(x),
      time: () => app.setEnv(x), wx: () => app.setEnv(null, x), drawing: showDrawing, close: () => dlg.close(), print: () => print(),
    })[a]();
    if (el.dataset.a && !el.isConnected) document.querySelector(`[data-a="${el.dataset.a}"]`)?.focus({ preventScroll: true });
  });
  return { render, back };
}
