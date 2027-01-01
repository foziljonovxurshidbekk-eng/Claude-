import { BLOCKS, PROJECT, STATUS } from './data.js';
import { TIMES, WEATHER } from './env.js';
import { drawingSVG } from './drawing.js';
import { roomArea, ceil } from './plans.js';
import i_back from 'lucide-static/icons/arrow-left.svg?raw';
import i_prev from 'lucide-static/icons/chevron-left.svg?raw';
import i_next from 'lucide-static/icons/chevron-right.svg?raw';
import i_list from 'lucide-static/icons/layout-grid.svg?raw';
import i_full from 'lucide-static/icons/maximize.svg?raw';
import i_unfull from 'lucide-static/icons/minimize.svg?raw';
import i_walk from 'lucide-static/icons/person-walking.svg?raw';
import i_out from 'lucide-static/icons/log-out.svg?raw';
import i_x from 'lucide-static/icons/x.svg?raw';
import i_furniture from 'lucide-static/icons/armchair.svg?raw';
import i_names from 'lucide-static/icons/tag.svg?raw';
import i_dims from 'lucide-static/icons/ruler.svg?raw';
import i_rotate from 'lucide-static/icons/rotate-3d.svg?raw';
import i_drawing from 'lucide-static/icons/drafting-compass.svg?raw';
import i_info from 'lucide-static/icons/panel-right-open.svg?raw';
import i_morning from 'lucide-static/icons/sunrise.svg?raw';
import i_day from 'lucide-static/icons/sun.svg?raw';
import i_evening from 'lucide-static/icons/sunset.svg?raw';
import i_night from 'lucide-static/icons/moon.svg?raw';
import i_clear from 'lucide-static/icons/sun.svg?raw';
import i_cloudy from 'lucide-static/icons/cloud.svg?raw';
import i_rain from 'lucide-static/icons/cloud-rain.svg?raw';
import i_snow from 'lucide-static/icons/snowflake.svg?raw';


const I = Object.fromEntries(Object.entries({ back: i_back, prev: i_prev, next: i_next, list: i_list, full: i_full, unfull: i_unfull, walk: i_walk, out: i_out, x: i_x, furniture: i_furniture, names: i_names, dims: i_dims, rotate: i_rotate, drawing: i_drawing, info: i_info, morning: i_morning, day: i_day, evening: i_evening, night: i_night, clear: i_clear, cloudy: i_cloudy, rain: i_rain, snow: i_snow }).map(([k, v]) => [k, v.replace(/<!--[\s\S]*?-->/, '').replace('stroke-width="2"', 'stroke-width="1.5" aria-hidden="true"')]));
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Oʻzbek lotin imlosi: oʻ, gʻ va tutuq belgisi toʻgʻri harf bilan. */
export const uz = (t) => t.replace(/([ogOG])'/g, '$1ʻ').replace(/'/g, 'ʼ');
const money = (n) => n.toLocaleString('ru-RU').replace(/,/g, ' ');
const uName = (u) => (u.kind === 'shop' ? `Do'kon ${u.no}` : `${u.no}-xonadon`);
const btn = (act, label, on, extra = '') => `<button type="button" data-a="${act}" ${on === null ? '' : `aria-pressed="${!!on}"`} ${extra}>${label}</button>`;

export function mountUI(app) {
  const { state: s, units, env } = app;
  let last = null, seen = null, shown = 1, sec = 'A'; // shaxmatkada ko'rsatilgan blok

  const back = () => {
    if (app.walk.on) app.pov(false);
    else if (s.view === 'unit') app.openFloor(s.block, s.floor);
    else if (s.view === 'floor') app.openBlock(s.block);
    else if (s.view === 'block') app.home();
  };

  let dock = null, sky = false; // dock: 'info' | 'list' — o'ngdagi ustun; sky — kun vaqti va ob-havo
  const setDock = (v) => { const was = !!dock; dock = v; render(); if (was !== !!dock) app.refit(); };
  const closeSky = () => { if (!sky) return false; sky = false; render(); return true; };
  const closeAny = () => { if (closeSky()) return true; if (dock) { setDock(null); return true; } return false; };
  const round = (act, ic, label, on = null) => btn(act, `<i>${ic}</i><span>${label}</span>`, on, 'class="round"');
  const only = (act, ic, label, on = null) => btn(act, `<i>${ic}</i>`, on, `class="round" aria-label="${label}" title="${label}"`);
  const status = (u) => `<em class="${u.status}">${STATUS[u.status].label}</em>`;

  const floors = $('floors'); floors.innerHTML = Array.from({ length: PROJECT.floors }, (_, i) => `<button type="button" data-f="${PROJECT.floors - i}" aria-label="${PROJECT.floors - i}-qavat">${PROJECT.floors - i}</button>`).join('');
  floors.addEventListener('click', (e) => { const f = e.target.closest('button')?.dataset.f; if (f) app.openFloor(s.block, +f); });

  function render() {
    if (s.block !== seen) { seen = s.block; if (seen) shown = seen; }
    if (s.unit !== last) { last = s.unit; if (last) sec = last.sec; }
    const u = s.unit, f = s.filter; if (dock === 'info' && !u) dock = null;
    document.body.classList.toggle('dark', env.time === 'night'); document.body.classList.toggle('docked', !!dock);

    const w = app.walk, path = [btn('home', esc(PROJECT.name), null)];
    if (s.block) path.push(btn(`block:${s.block}`, `${s.block}-uy`, null));
    if (s.floor) path.push(btn(`floor:${s.block}:${s.floor}`, `${s.floor}-qavat`, null));
    $('top').innerHTML = uz(`${s.view === 'site' && !w.on ? '' : only('back', I.back, 'Orqaga')}<nav aria-label="Joylashuv">${path.join('')}</nav>
      <div>${only('dock:list', I.list, 'Xonadonlar', dock === 'list')}${only('sky', env.weather === 'clear' ? I[env.time] : I[env.weather], 'Kun vaqti va ob-havo', sky)}${document.fullscreenEnabled ? only('full', document.fullscreenElement ? I.unfull : I.full, "To'liq ekran") : ''}</div>`);

    floors.hidden = !s.block || w.on; floors.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.f === s.floor));

    let head, facts, tools;
    if (w.on) {
      const leave = round('pov', I.out, 'Chiqish');
      head = `<h1>${u ? esc(uName(u)) : s.block ? `${s.block}-uy` : esc(PROJECT.name)}</h1><p><span class="for-mouse">Sichqonchani qimirlatib qarang, bosib turib yuring. Esc: tugmalar</span><span class="for-touch">Surib qarang, dasta bilan yuring</span></p>`; facts = '';
      tools = (w.kind === 'street' ? [['road', "Ko'cha"], ['yard', 'Hovli'], ['canal', "Kanal bo'yi"]].map(([k, l]) => btn(`place:${k}`, l, w.place === k, 'class="pill"')) : w.stops.map((n, i) => btn(`stand:${i}`, esc(n), w.at === i, 'class="pill"'))).join('') + (u ? round('t:furniture', I.furniture, 'Mebel', s.furniture) : '') + leave;
    } else if (u) {
      head = `<h1>${esc(uName(u))}</h1><p>${u.rooms ? `<span>${u.rooms} xonali</span>` : ''}${status(u)}</p>`;
      facts = `<div><b>${u.area.toFixed(1)} m²</b><p>umumiy maydon</p></div><div><b>${money(u.price)} so'm</b><p>${PROJECT.demo ? 'shartli narx' : 'narxi'}</p></div>`;
      tools = round('t:furniture', I.furniture, 'Mebel', s.furniture) + round('t:names', I.names, 'Nomlar', s.names) + round('t:dims', I.dims, "O'lcham", s.dims) + round('t:rotate', I.rotate, 'Aylanish', s.rotate) + round('pov', I.walk, 'Yurish') + round('drawing', I.drawing, 'Chizma') + round('dock:info', I.info, 'Batafsil', dock === 'info');
    } else {
      const mine = units.filter((q) => (!s.block || q.block === s.block) && (!s.floor || q.floor === s.floor)), free = mine.filter((q) => q.status === 'free').length;
      head = `<h1>${s.floor ? `${s.floor}-qavat` : s.block ? `${s.block}-uy` : esc(PROJECT.name)}</h1><p>${s.floor ? (s.floor === 1 ? "Do'konni tanlang" : 'Xonadonni tanlang') : s.block ? 'Qavat yoki xonadonni tanlang' : 'Uy yoki xonadonni tanlang'}</p>`;
      facts = `<div><b>${free} ta bo'sh</b><p>jami ${mine.length} ta${PROJECT.demo ? ", namuna ma'lumot" : ''}</p></div>`;
      tools = BLOCKS.map((b) => btn(`block:${b.id}`, `<i>${b.id}</i><span>uy</span>`, s.block === b.id, 'class="round num"')).join('') + round('pov', I.walk, 'Yurish');
    }
    $('foot').innerHTML = uz(`<div class="head">${head}</div><div class="facts">${facts}</div><div class="tools">${tools}</div>`);

    const S = $('sky'); S.hidden = !sky;
    if (sky) S.innerHTML = uz(`<div role="group" aria-label="Kun vaqti">${Object.entries(TIMES).map(([k, v]) => round(`time:${k}`, I[k], v.label, env.time === k)).join('')}</div><div role="group" aria-label="Ob-havo">${Object.entries(WEATHER).map(([k, v]) => round(`wx:${k}`, I[k], v.label, env.weather === k)).join('')}</div><small>Atrof: © OpenStreetMap, Overture Maps, Microsoft (ODbL)</small>`);

    const D = $('dock'); D.hidden = !dock;
    if (dock === 'info') {
      const list = units.filter((q) => q.block === u.block && q.floor === u.floor), i = list.indexOf(u), at = (d) => list[(i + d + list.length) % list.length].id;
      D.innerHTML = uz(`<header><div><h2>${esc(uName(u))}</h2><p>${u.block}-uy, ${u.sec} blok, ${u.floor}-qavat${u.rooms ? `, ${u.rooms} xonali` : ''}</p></div>${only('dock:info', I.x, 'Yopish')}</header>
        <div class="area"><b>${u.area.toFixed(1)}</b> m²</div>
        <p class="price">${money(u.price)} so'm</p><p>1 m² ${money(Math.round(u.price / u.area / 1000) * 1000)} so'm${PROJECT.demo ? ', shartli narx' : ''}</p><p>${status(u)}</p>
        <table>${u.plan.list.map((q) => `<tr><td>${esc(q.n)}<small>${q.dims.map((v) => v.toFixed(2)).join(' × ')} m</small></td><td>${roomArea(q).toFixed(1)} m²</td></tr>`).join('')}${u.plan.balcony ? `<tr><td>${u.plan.balcony.n}<small>umumiy maydonga ${u.plan.balcony.area.toFixed(1)} m² kirgan</small></td><td>${u.plan.balcony.real.toFixed(1)} m²</td></tr>` : ''}<tr><td>Shift balandligi</td><td>${ceil(u.floor).toFixed(1)} m</td></tr></table>
        <div class="end">${only(`unit:${at(-1)}`, I.prev, 'Oldingi xonadon')}${btn('drawing', `${I.drawing}Chizmani ochish`, null, 'class="go"')}${only(`unit:${at(1)}`, I.next, 'Keyingi xonadon')}</div>`);
    } else if (dock === 'list') {
      const mine = units.filter((q) => q.block === shown && q.sec === sec), rows = [];
      for (let fl = PROJECT.floors; fl >= 1; fl--) rows.push(`<div class="row"><span>${fl}</span>${mine.filter((q) => q.floor === fl).map((q) => `<button type="button" class="cell ${q.status}${app.matches(q) ? '' : ' off'}" data-a="unit:${q.id}" aria-pressed="${u === q}" aria-label="${esc(uName(q))}, ${q.kind === 'shop' ? '' : `${q.rooms} xona, `}${q.area} m², ${esc(STATUS[q.status].label)}"><b>${q.kind === 'shop' ? 'D' : q.rooms}</b>${q.area.toFixed(1)}</button>`).join('')}</div>`);
      D.innerHTML = uz(`<header><div><h2>Xonadonlar</h2><p>${units.filter(app.matches).length} tasi mos keladi</p></div>${only('dock:list', I.x, 'Yopish')}</header>
        <div class="tabs" role="group" aria-label="Uy">${BLOCKS.map((b) => btn(`show:${b.id}`, b.id, shown === b.id, `aria-label="${b.id}-uy"`)).join('')}</div><div class="chips" role="group" aria-label="Blok">${['A', 'B'].map((k) => btn(`sec:${k}`, `${k} blok`, sec === k)).join('')}</div>
        <div class="chess">${rows.join('')}</div><p class="key"><em class="free">Bo'sh</em><em class="hold">Bron</em><em class="sold">Sotilgan</em></p>
        <div class="chips" role="group" aria-label="Filtr">${[[1, '1 xona'], [2, '2 xona'], [0, "Do'kon"]].map(([k, l]) => btn(`rooms:${k}`, l, f.rooms === k)).join('')}${btn('free', "Faqat bo'sh", f.free)}${btn('t:statuses', "Binoda ko'rsatish", s.statuses)}</div>`);
    }
  }

  // Tinch rejim: 4 soniya tegilmasa hamma tugma va yozuv yo'qoladi, faqat bino qoladi
  let lastTouch = performance.now(), quiet = false, wasQuiet = false;
  const wake = (e) => { if (e.type === 'pointerdown') wasQuiet = quiet; lastTouch = performance.now(); if (quiet) { quiet = false; document.body.classList.remove('quiet'); } };
  for (const ev of ['pointerdown', 'pointermove', 'wheel', 'keydown']) addEventListener(ev, wake, { passive: true, capture: true });
  setInterval(() => { if (!quiet && !dock && !sky && !$('drawing').open && !document.querySelector('#foot :focus-visible, #top :focus-visible, #floors :focus-visible') && performance.now() - lastTouch > 4000) { quiet = true; document.body.classList.add('quiet'); } }, 300);
  document.addEventListener('fullscreenchange', render);

  const dlg = $('drawing');
  function showDrawing() {
    const u = s.unit; dlg.innerHTML = uz(`<header><div><h1>${esc(uName(u))}</h1><p>${u.block}-uy, ${u.sec} blok, ${u.floor}-qavat, ${u.area.toFixed(1)} m². O'lchamlar metrda, devordan devorgacha.</p></div><div>${window.self === window.top ? btn('print', 'Chop etish') : ''}${btn('close', 'Yopish')}</div></header>${drawingSVG(u.plan, u.floor)}`);
    dlg.showModal();
  }
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]'); if (!el) return; const [a, x, y] = el.dataset.a.split(':');
    ({
      home: app.home, back, pov: () => app.pov(), place: () => app.place(x), stand: () => app.stand(+x), dock: () => setDock(dock === x ? null : x), sky: () => { sky = !sky; render(); }, show: () => { shown = +x; render(); }, sec: () => { sec = x; render(); },
      full: () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch(() => {}), block: () => app.openBlock(+x), floor: () => app.openFloor(+x, +y), unit: () => { app.openUnit(units.find((u) => u.id === x)); },
      rooms: () => app.setFilter({ rooms: s.filter.rooms === +x ? null : +x }), free: () => app.setFilter({ free: !s.filter.free }), t: () => app.toggle(x),
      time: () => app.setEnv(x), wx: () => app.setEnv(null, x), drawing: showDrawing, close: () => dlg.close(), print: () => print(),
    })[a]();
    if (el.dataset.a && !el.isConnected) document.querySelector(`[data-a="${el.dataset.a}"]`)?.focus({ preventScroll: true });
  });
  return { render, back, closeSky, closeAny, dock: () => dock, wasQuiet: () => wasQuiet };
}
