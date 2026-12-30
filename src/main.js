import '@fontsource-variable/onest';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BLOCK } from './plans.js';
import { loadUnits, STATUS } from './data.js';
import { buildBlocks } from './building.js';
import { interior, coreInterior } from './interior.js';
import { buildSite } from './site.js';
import { buildLife } from './life.js';
import { buildEnv } from './env.js';
import { dispose } from './kit.js';
import { mountUI } from './ui.js';

const canvas = document.getElementById('scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.5, 1600);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, zoomSpeed: 0.8, rotateSpeed: 0.6 });

const units = await loadUnits();
const { blocks, pickers } = buildBlocks(scene, units);
const site = buildSite(scene), life = buildLife(scene, site), env = buildEnv(scene, renderer);

// --- holat
const state = { view: 'site', block: null, floor: null, unit: null, furniture: true, dims: false, rotate: true, filter: { rooms: null, free: false }, statuses: false };
const IDLE = 60; let idle = 0, open = [], labels = [];
const filterOn = () => state.filter.rooms !== null || state.filter.free;
const matches = (u) => (state.filter.rooms === null || (state.filter.rooms === 0 ? u.kind === 'shop' : u.rooms === state.filter.rooms)) && (!state.filter.free || u.status === 'free');

// --- holat ranglari va tanlov ramkasi
const boxGeo = new T.BoxGeometry(1, 1, 1);
const marks = new T.InstancedMesh(boxGeo, new T.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false }), units.length); marks.frustumCulled = false; scene.add(marks);
const hover = new T.Group(); hover.add(new T.Mesh(boxGeo, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.28, depthWrite: false })), new T.LineSegments(new T.EdgesGeometry(boxGeo), new T.LineBasicMaterial({ color: '#fff' }))); hover.visible = false; scene.add(hover);
const tmp = new T.Object3D();
const wrapUnit = (o, u) => { u.picker.getWorldPosition(o.position); u.picker.getWorldQuaternion(o.quaternion); const p = u.picker.geometry.parameters; o.scale.set(p.width + 0.06, p.height, p.depth + 0.06); };
function refreshMarks() {
  let n = 0; const c = new T.Color();
  if (state.view === 'site' || state.view === 'block') for (const u of units) if ((state.statuses || filterOn()) && matches(u)) { wrapUnit(tmp, u); tmp.updateMatrix(); marks.setMatrixAt(n, tmp.matrix); marks.setColorAt(n++, c.set(STATUS[u.status].color)); }
  marks.count = n; marks.instanceMatrix.needsUpdate = true; if (marks.instanceColor) marks.instanceColor.needsUpdate = true;
}

// --- kamera parvozi (dron): masofa, burchak va nishon silliq o'zgaradi
let fly = null; const sph = new T.Spherical(), v3 = new T.Vector3();
function flyTo(target, radius, phi, theta, dur = 2.4) {
  sph.setFromVector3(v3.copy(camera.position).sub(controls.target));
  let dt = theta === null ? 0.5 : theta - sph.theta; dt = Math.atan2(Math.sin(dt), Math.cos(dt));
  fly = { t: 0, dur, a: { c: controls.target.clone(), r: sph.radius, p: sph.phi, th: sph.theta }, b: { c: target.clone(), r: radius, p: phi, th: sph.theta + dt } };
  controls.enabled = false; controls.autoRotate = false;
}
const rad = T.MathUtils.degToRad;
// Panellar yopgan joyni hisobga olib, sahnani bo'sh maydon markaziga suradi
let pad = { l: 0, r: 0 }, padNow = { l: 0, r: 0 };
function measure() {
  const W = innerWidth, wide = W > 900, el = (id) => { const e = document.getElementById(id); return e.hidden ? 0 : e.offsetWidth + 16; };
  pad = wide ? { l: el('nav'), r: el('card') } : { l: 0, r: 0 };
}
function resize() { renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); measure(); }
const fit = (w, d) => { const usable = Math.max(320, innerWidth - pad.l - pad.r), usH = Math.max(300, innerHeight - 190), t = Math.tan(rad(camera.fov / 2)); const diag = Math.hypot(w, d); return Math.max((diag / 2 / t) * (innerHeight / usH) * 0.92, (diag / 2 / t) * (innerHeight / usable) * 1.0); };

function clearOpen() { open.forEach((o) => dispose(o.group)); open = []; labels.forEach((l) => l.el.remove()); labels = []; }
function addLabel(l, parent) { const el = document.createElement('div'); el.className = `lb lb-${l.type}`; if (l.sub) { el.append(l.text); const s = document.createElement('span'); s.textContent = l.sub; el.append(s); } else el.textContent = l.text; if (l.color) el.style.setProperty('--c', l.color); document.getElementById('labels').append(el); labels.push({ ...l, el, parent }); }

// --- qirqim: bino joyida turadi, kesuvchi tekislik tepadan tanlangan qavatgacha silliq tushadi
renderer.localClippingEnabled = true;
const FULL = 20, CUT_TIME = 1.7;
for (const b of blocks.values()) {
  b.cut = { y: FULL, from: FULL, to: FULL, t: 1, plane: new T.Plane(new T.Vector3(0, -1, 0), FULL), mats: new Map(), on: false };
  b.floors.forEach((f) => f.traverse((m) => { if (m.isMesh) m.userData.mat = m.material; }));
}
function setCut(blockId, floor) {
  for (const b of blocks.values()) {
    const c = b.cut, to = b.id === blockId && floor ? b.root.position.y + (floor - 1) * BLOCK.h + 0.03 : FULL;
    if (to !== c.to) Object.assign(c, { from: Math.min(c.y, 19), to, t: 0 });
  }
}
function clipOn(b, on) {
  const c = b.cut; if (c.on === on) return; c.on = on;
  b.floors.forEach((f) => f.traverse((m) => {
    if (!m.isMesh) return; const src = m.userData.mat;
    if (on && !c.mats.has(src)) { const k = src.clone(); Object.assign(k, { clippingPlanes: [c.plane], clipShadows: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); c.mats.set(src, k); }
    m.material = on ? c.mats.get(src) : src;
  }));
}
function updateCut(dt) {
  for (const b of blocks.values()) {
    const c = b.cut;
    if (c.t < 1) { c.t = Math.min(1, c.t + dt / CUT_TIME); const e = c.t * c.t * (3 - 2 * c.t); c.y = c.from + (Math.min(c.to, 19) - c.from) * e; if (c.t === 1) c.y = c.to; }
    c.plane.constant = c.y; clipOn(b, c.y < FULL);
    if (c.on) for (const [src, k] of c.mats) { k.color.copy(src.color); if (k.emissive) k.emissiveIntensity = src.emissiveIntensity; }
    b.floors.forEach((m) => { m.visible = b.root.position.y + m.position.y < c.y - 0.05; });
  }
  // ichki ko'rinish tekislik shu qavatga yetganda ochiladi (yuqoridan ham, pastdan ham)
  if (holder) { const y = blocks.get(state.block).cut.y - holder.position.y; holder.visible = y < 2.75 && y > 0.1; }
}
let holder = null;
let pending = null;
function go(view, { block = null, floor = null, unit = null } = {}) {
  const same = state.view === 'unit' && view === 'unit' && state.block === block && state.floor === floor;
  Object.assign(state, { view, block, floor, unit }); idle = 0; hover.visible = false;
  clearOpen(); holder = null; setCut(block, view === 'floor' || view === 'unit' ? floor : null);
  const b = blocks.get(block), y = floor ? (floor - 1) * BLOCK.h : 0;
  if (view === 'floor' || view === 'unit') {
    const show = units.filter((u) => u.block === block && u.floor === floor && (view === 'floor' || u === unit));
    holder = new T.Group(); holder.position.y = y + 0.02; b.inner.add(holder);
    for (const u of show) { const it = interior(u); holder.add(it.group); it.furniture.visible = state.furniture; it.lines.visible = false; it.unit = u; if (view === 'unit') it.labels.forEach((l) => addLabel(l, it.group)); else addLabel({ type: 'unit', text: u.kind === 'shop' ? `Do'kon ${u.no}` : `№ ${u.no} · ${u.rooms} xona`, sub: `${u.area.toFixed(1)} m²`, color: STATUS[u.status].color, pos: new T.Vector3(u.plan.w / 2, 2.4, u.plan.d / 2) }, it.group); open.push(it); }
    if (view === 'floor') holder.add(coreInterior());
    open.push({ group: holder, furniture: null, lines: null });
    holder.updateMatrixWorld(true);
  }
  ui.render(); measure(); refreshMarks();
  document.getElementById('labels').className = view === 'unit' ? (state.dims ? 'dims' : '') : '';
  applyToggles();
  const base = b ? (b.flip ? Math.PI : 0) : 0, d = same ? 1.6 : 2.6;
  if (view === 'site') { flyTo(new T.Vector3(0, 4, 0), Math.max(150, 128 * Math.min(1.7, 1.5 / Math.max(0.6, (innerWidth - pad.l) / innerHeight))), rad(62), null, 3); env.focus(new T.Vector3(), 95); }
  else if (view === 'block') { flyTo(new T.Vector3(b.x, 8, b.z), 62, rad(66), base + (b.shops ? 0.55 : Math.PI + 0.55)); env.focus(new T.Vector3(b.x, 0, b.z), 48); }
  else if (view === 'floor') { flyTo(new T.Vector3(b.x, y, b.z), fit(BLOCK.w, BLOCK.d), rad(34), base + 0.25, d); env.focus(new T.Vector3(b.x, y, b.z), 26); }
  else { const c = unit.picker.getWorldPosition(new T.Vector3()); c.y = y + 0.8; flyTo(c, fit(unit.plan.w + (unit.plan.w < 9 ? 2.5 : 0.6), unit.plan.d + 0.6), rad(25), base + 0.2, d); env.focus(c, 14); }
  limits();
}
function limits() { const u = state.view === 'unit' || state.view === 'floor'; pending = u ? { minD: 7, maxD: 70, maxP: rad(58) } : { minD: 30, maxD: 260, maxP: rad(84) }; controls.minDistance = 1; controls.maxDistance = 900; controls.maxPolarAngle = Math.PI; }
function applyToggles() {
  for (const o of open) { if (o.furniture) o.furniture.visible = state.furniture; if (o.lines) o.lines.visible = state.view === 'unit' && state.dims; }
  document.getElementById('labels').classList.toggle('dims', state.view === 'unit' && state.dims);
}

const app = {
  state, units, env, matches, go,
  home: () => go('site'), openBlock: (id) => go('block', { block: id }), openFloor: (block, floor) => go('floor', { block, floor }),
  openUnit: (u) => go('unit', { block: u.block, floor: u.floor, unit: u }),
  toggle(k) { state[k] = !state[k]; applyToggles(); if (k === 'statuses') refreshMarks(); ui.render(); },
  setFilter(p) { Object.assign(state.filter, p); if (state.view === 'floor' || state.view === 'unit') go(state.block ? 'block' : 'site', { block: state.block }); refreshMarks(); ui.render(); },
  setEnv(t, w) { env.set(t, w); ui.render(); },
};
const ui = mountUI(app);

// --- sichqoncha va sensor
const ray = new T.Raycaster(), ptr = new T.Vector2(); let down = null;
function hit(e) { ptr.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(pickers.filter((m) => { const u = m.userData.unit; return !((state.view === 'floor' || state.view === 'unit') && (u.block !== state.block || u.floor !== state.floor)); }))[0]; return h?.object.userData.unit ?? null; }
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; idle = 0; });
canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || e.buttons || fly || state.view === 'unit') return;
  const u = hit(e); canvas.style.cursor = u ? 'pointer' : 'grab'; hover.visible = !!u; if (u) { wrapUnit(hover, u); hover.position.y += 0.02; if (state.view === 'floor') { hover.scale.y = 2.5; hover.position.y -= 0.35; } }
});
canvas.addEventListener('pointerup', (e) => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || fly) { down = null; return; } down = null; const u = hit(e); if (u && state.view !== 'unit') app.openUnit(u); });
canvas.addEventListener('pointerleave', () => { hover.visible = false; });
for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { idle = 0; }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('drawing').open) ui.back(); });
addEventListener('resize', resize);

// --- kadr
const m3 = new T.Vector3();
function drawLabels() {
  const w = innerWidth, h = innerHeight;
  for (const l of labels) {
    m3.copy(l.pos); l.parent.localToWorld(m3); m3.project(camera); const off = fly && fly.t / fly.dur < 0.75;
    l.el.style.opacity = off || m3.z > 1 ? 0 : 1; l.el.style.transform = `translate(-50%,-50%) translate(${((m3.x + 1) / 2) * w}px,${((1 - m3.y) / 2) * h}px)`;
  }
}
const timer = new T.Timer(); timer.connect(document);
function step(dt) {
  idle += dt;
  if (fly) {
    fly.t += dt; const k = Math.min(1, fly.t / fly.dur), e = k * k * k * (k * (k * 6 - 15) + 10), { a, b } = fly;
    controls.target.lerpVectors(a.c, b.c, e); sph.set(a.r + (b.r - a.r) * e, a.p + (b.p - a.p) * e, a.th + (b.th - a.th) * e); camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
    if (k === 1) { fly = null; controls.enabled = true; controls.minDistance = pending.minD; controls.maxDistance = pending.maxD; controls.maxPolarAngle = pending.maxP; }
  } else {
    const plan = state.view === 'unit' || state.view === 'floor';
    controls.autoRotate = state.rotate && (idle > 4) && !document.getElementById('drawing').open; controls.autoRotateSpeed = plan ? 0.9 : 0.55; controls.update(dt);
    if (idle > IDLE * 2 && state.view !== 'site') { document.getElementById('drawing').close(); app.home(); }
  }
  updateCut(dt);
  for (const p of ['l', 'r']) padNow[p] += (pad[p] - padNow[p]) * Math.min(1, dt * 4);
  camera.setViewOffset(innerWidth, innerHeight, -(padNow.l - padNow.r) / 2, 0, innerWidth, innerHeight);
  life.outdoor = env.outdoor; life.setNight(env.night); site.lights.forEach((l) => { l.intensity = 60 * env.night; });
  life.update(dt); env.update(dt, camera, state.view === 'site' || state.view === 'block');
  camera.updateMatrixWorld(); drawLabels(); renderer.render(scene, camera);
}
resize(); camera.position.set(-90, 120, 170); controls.target.set(0, 4, 0); go('site'); padNow = { ...pad };
let manual = false;
renderer.setAnimationLoop((t) => { timer.update(t); if (!manual) step(Math.min(0.05, timer.getDelta())); });
if (import.meta.env.DEV) window.__app = { app, renderer, camera, step(sec) { manual = true; const n = Math.ceil(sec / 0.05), r = renderer.render; renderer.render = () => {}; for (let i = 0; i < n - 1; i++) step(0.05); renderer.render = r; step(0.05); idle = 0; } };
