import { BLOCKS, PROJECT, STATUS } from './data.js';
import { TIMES, WEATHER } from './env.js';
import { drawingSVG } from './drawing.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Oʻzbek lotin imlosi: oʻ, gʻ va tutuq belgisi toʻgʻri harf bilan. */
export const uz = (t) => t.replace(/([ogOG])'/g, '$1ʻ').replace(/'/g, 'ʼ');
const money = (n) => n.toLocaleString('ru-RU').replace(/,/g, ' ');
const uName = (u) => (u.kind === 'shop' ? `Do'kon ${u.no}` : `${u.no}-xonadon`);
const btn = (act, label, on, extra = '') => `<button type="button" data-a="${act}" ${on === null ? '' : `aria-pressed="${!!on}"`} ${extra}>${label}</button>`;

export function mountUI(app) {
  const { state: s, units, env } = app;
  let seen = null, shown = 1; // shaxmatkada ko'rsatilgan blok

  const back = () => {
    if (s.view === 'unit') app.openFloor(s.block, s.floor);
    else if (s.view === 'floor') app.openBlock(s.block);
    else if (s.view === 'block') app.home();
  };

  let panel = null; // 'list' | 'env' — faqat so'ralganda, bir vaqtda bittasi
  const closePanel = () => { if (!panel) return false; panel = null; render(); return true; };
  const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const I = { back: 'M15 5l-7 7 7 7', prev: 'M14 7l-5 5 5 5', next: 'M10 7l5 5-5 5', full: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', unfull: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5' };

  // Kichik bosh reja: bloklar haqiqiy joylashuvida, ustiga bosib tanlanadi
  const sitePlan = (act, sel) => `<svg class="plan" viewBox="-54 -40 108 80" role="group" aria-label="Bloklar rejasi">${BLOCKS.map((b) => `<g data-a="${act}:${b.id}" role="button" tabindex="0" aria-pressed="${sel === b.id}" aria-label="${b.id}-blok"><rect class="hit" x="${b.x - 18}" y="${b.z < 0 ? -40 : 0}" width="36" height="40"/><rect x="${b.x - 14}" y="${b.z * 0.62 - 9}" width="28" height="18"/><text x="${b.x}" y="${b.z * 0.62 + 5}">${b.id}</text></g>`).join('')}</svg>`;

  const lift = $('lift'); lift.innerHTML = `<i></i>${Array.from({ length: PROJECT.floors }, (_, i) => `<button type="button" data-f="${PROJECT.floors - i}" aria-label="${PROJECT.floors - i}-qavat">${PROJECT.floors - i}</button>`).join('')}`;
  lift.addEventListener('click', (e) => { const f = e.target.dataset.f; if (f) app.openFloor(s.block, +f); });

  function render() {
    if (s.block !== seen) { seen = s.block; if (seen) shown = seen; }
    const u = s.unit, f = s.filter;
    document.body.classList.toggle('dark', env.time === 'night');

    // Lift: kabina tanlangan qavatga yuradi
    lift.hidden = !s.block; lift.style.setProperty('--at', PROJECT.floors - (s.floor ?? 0)); lift.classList.toggle('on', !!s.floor);
    lift.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.f === s.floor));

    let main;
    if (u) {
      const list = units.filter((q) => q.block === u.block && q.floor === u.floor), i = list.indexOf(u), at = (d) => list[(i + d + list.length) % list.length].id;
      main = `<div class="who">${btn(`unit:${at(-1)}`, icon(I.prev), null, 'aria-label="Oldingi xonadon"')}<div><h1>${esc(uName(u))}</h1><p>${u.block}-blok, ${u.floor}-qavat${u.rooms ? `, ${u.rooms} xonali` : ''}</p></div>${btn(`unit:${at(1)}`, icon(I.next), null, 'aria-label="Keyingi xonadon"')}</div>
        <div class="num"><b>${u.area.toFixed(1)} m²</b><p class="${u.status}">${STATUS[u.status].label}</p></div>
        <div class="num"><b>${money(u.price)} so'm</b><p>${PROJECT.demo ? 'Shartli narx' : ''}<span class="per">${PROJECT.demo ? ', ' : ''}1 m² ${money(Math.round(u.price / u.area / 1000) * 1000)}</span></p></div>`;
    } else {
      const mine = units.filter((q) => (!s.block || q.block === s.block) && (!s.floor || q.floor === s.floor)), free = mine.filter((q) => q.status === 'free').length;
      main = `<div class="who"><div><h1>${s.block ? `${s.block}-blok${s.floor ? `, ${s.floor}-qavat` : ''}` : esc(PROJECT.name)}</h1><p>${s.floor ? 'Xonadonni ustiga bosib oching' : s.block ? 'Qavatni chapdan tanlang' : 'Rejadan blokni tanlang'}</p></div></div>
        <div class="num"><b>${free} ta bo'sh</b><p>jami ${mine.length} ta${PROJECT.demo ? ", namuna ma'lumot" : ''}</p></div>`;
    }
    const tools = [];
    if (u) tools.push(btn('t:furniture', 'Mebel', s.furniture), btn('t:names', 'Nomlar', s.names), btn('t:dims', "O'lchamlar", s.dims), btn('t:rotate', 'Aylanish', s.rotate), btn('drawing', 'Chizma', null));
    tools.push(btn('panel:list', 'Xonadonlar', panel === 'list'), btn('panel:env', 'Muhit', panel === 'env'));
    if (document.fullscreenEnabled) tools.push(btn('full', icon(document.fullscreenElement ? I.unfull : I.full), null, `aria-label="To'liq ekran"`));
    $('strip').innerHTML = uz(`${s.view === 'site' ? '' : btn('back', icon(I.back), null, 'class="back" aria-label="Orqaga"')}${sitePlan('block', s.block)}${main}<div class="tools">${tools.join('')}</div>`);

    const box = $('panel'); box.hidden = !panel; box.className = panel ?? '';
    if (panel === 'list') {
      const mine = units.filter((q) => q.block === shown), rows = [];
      for (let fl = PROJECT.floors; fl >= 1; fl--) {
        const cells = mine.filter((q) => q.floor === fl).map((q) => `<button type="button" class="cell ${q.status}${app.matches(q) ? '' : ' off'}" data-a="unit:${q.id}" aria-pressed="${u === q}" aria-label="${esc(uName(q))}, ${q.area} m², ${esc(STATUS[q.status].label)}"><b>${q.kind === 'shop' ? "Do'kon" : `${q.rooms} xona`}</b>${q.area.toFixed(1)}</button>`).join('');
        rows.push(`<div class="row"><span>${fl}</span>${cells}</div>`);
      }
      box.innerHTML = uz(`<header>${sitePlan('show', shown)}<div><h2>${shown}-blok</h2><p>${Object.entries(STATUS).map(([k, v]) => `<span class="${k}">${v.label}</span>`).join('')}</p></div></header>
        <div class="chess">${rows.join('')}</div>
        <div class="pick">${[[1, '1 xona'], [2, '2 xona'], [3, '3 xona'], [0, "Do'kon"]].map(([k, l]) => btn(`rooms:${k}`, l, f.rooms === k)).join('')}</div>
        <div class="pick">${btn('free', "Faqat bo'sh", f.free)}${btn('t:statuses', 'Binoda rang bilan', s.statuses)}</div>
        <p class="found">${units.filter(app.matches).length} ta xonadon va do'kon mos keladi</p>`);
    } else if (panel === 'env') {
      box.innerHTML = uz(`<div class="skies" role="group" aria-label="Kun vaqti">${Object.entries(TIMES).map(([k, v]) => btn(`time:${k}`, `<i style="background:linear-gradient(${v.top},${v.hor})"></i>${v.label}`, env.time === k)).join('')}</div>
        <div class="pick" role="group" aria-label="Ob-havo">${Object.entries(WEATHER).map(([k, v]) => btn(`wx:${k}`, v.label, env.weather === k)).join('')}</div>`);
    }
  }

  // Tinch rejim: 4 soniya tegilmasa hamma tugma va yozuv yo'qoladi, faqat bino qoladi
  let last = performance.now(), quiet = false, wasQuiet = false;
  const wake = (e) => { if (e.type === 'pointerdown') wasQuiet = quiet; last = performance.now(); if (quiet) { quiet = false; document.body.classList.remove('quiet'); } };
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(ev, wake, { passive: true, capture: true });
  setInterval(() => { if (!quiet && !panel && !$('drawing').open && !document.querySelector('#strip :focus-visible, #lift :focus-visible') && performance.now() - last > 4000) { quiet = true; document.body.classList.add('quiet'); } }, 300);
  document.addEventListener('fullscreenchange', render);

  const dlg = $('drawing');
  function showDrawing() {
    const u = s.unit; dlg.innerHTML = uz(`<header><div><h1>${esc(uName(u))}</h1><p>${u.block}-blok, ${u.floor}-qavat, ${u.area.toFixed(1)} m². O'lchamlar metrda, devordan devorgacha.</p></div><div>${window.self === window.top ? btn('print', 'Chop etish') : ''}${btn('close', 'Yopish')}</div></header>${drawingSVG(u.plan, u.floor)}`);
    dlg.showModal();
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('g[data-a]')) { e.preventDefault(); e.target.dispatchEvent(new MouseEvent('click', { bubbles: true })); } });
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
