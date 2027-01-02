import { setRoom } from './light.js';
import '@fontsource-variable/geologica';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { HOUSE, floorY, ceil } from './plans.js';
import { loadUnits, STATUS } from './data.js';
import { buildBlocks, setShellNight } from './building.js';
import { interior, coreInterior, CORE_LAMPS, dimMat } from './interior.js';
import { buildSite } from './site.js';
import { vision, release } from './vision.js';
import { buildPost } from './post.js';
import { buildLife } from './life.js';
import { buildEnv } from './env.js';
import { buildWalk } from './walk.js';
import { setupPictures, sharpen } from './ktx.js';
import { makePace, isSoftware } from './pace.js';
import { loadFurniture, furnitureReady, joinFurniture } from './furniture.js';
import { dispose, setRoomLamps } from './kit.js';
import { mountUI, uz } from './ui.js';
import { buildStick } from './stick.js';
import { buildCamera, frameIn } from './camera.js';
import { openFilm, codecFor, LIMIT } from './film.js';

const canvas = document.getElementById('scene');
const renderer = new T.WebGLRenderer({ canvas, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' } /* qirralarni oxirgi tasvirning o'zi silliqlaydi: bu yerda ikkinchi marta kerak emas */); setupPictures(renderer);
// Avval yaxlit narsalar yaqindan uzoqqa, keyin barglar: bino yoki yer to'sgan joy ikki marta hisoblanmaydi
renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.material.alphaTest > 0) - (b.material.alphaTest > 0) || a.z - b.z || a.id - b.id);
// Rang uslubi maketdagi (Blender) bilan bir xil: AgX, o'rtacha yuqori kontrast
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  vec3 g = pow(max(AgXToneMapping(color), 0.), vec3(1. / 2.2)); g = mix(vec3(dot(g, vec3(.2126, .7152, .0722))), g, 1.24); g = mix(.45 * pow(max(g, 0.) / .46, vec3(1.5)), clamp((g - .46) * 1.34 + .45, 0., 1.), step(.46, g)); return pow(g, vec3(2.2)); }`);
renderer.toneMapping = T.CustomToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, 0.5, 3000);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.06, enablePan: false, zoomSpeed: 0.8, rotateSpeed: 0.6 });

let arrived = false; T.DefaultLoadingManager.onLoad = () => { arrived = true; }; // rasmlar sahna yig'ilguncha kelib bo'lishi ham mumkin
const units = await loadUnits();
const { blocks, pickers } = buildBlocks(scene, units);
const site = await buildSite(scene), life = await buildLife(scene, site), env = buildEnv(scene, renderer), post = buildPost(renderer, scene, camera, env);

const houses = [...blocks.values()].map((b) => ({ x: b.x, z: b.z })), walk = buildWalk(camera, houses), cam = buildCamera({ camera, renderer, post, houses, life, walk });
// --- holat
const state = { view: 'site', block: null, floor: null, unit: null, furniture: true, names: true, dims: false, rotate: true, filter: { rooms: null, free: false }, statuses: false };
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
const shift = () => !cam.on && camera.setViewOffset(innerWidth, innerHeight, dockNow / 2, STRIP / 2, viewW, innerHeight);
const RES = 2, ROOM_RES = 1.75; let viewW = innerWidth; // ma'lumot ustuni ostidagi joy chizilmaydi
/** Nuqtalar zichligi. Xonada tashqari deyarli chizilmaydi: bo'shagan kuch aniqlikka ketadi (har nuqtaga bittadan ko'p hisob, 6 mln nuqtagacha). */
const density = (w, h) => { const d = Math.min(devicePixelRatio, RES), q = power.scale[moving ? 'move' : 'still']; return (walk.kind === 'room' && !cam.recording && q === 1 ? Math.max(d, Math.min(ROOM_RES, Math.sqrt(6e6 / (w * h)))) : d) * q; };
/** Kompyuter kuchi: harakatda va to'xtaganda alohida. Ulgurmaydigan kompyuterda burchak soyasi va nurlar ham yengil hisoblanadi (ko'rinishi deyarli bir xil). */
const power = makePace((() => { try { return JSON.parse(localStorage.getItem('kuch')); } catch { return null; } })()); let moving = false, movedAt = 0, warm = false;
const wasQ = new T.Quaternion(), wasP = new T.Vector3(); const strength = () => { const k = power.lv.move; post.eco(k); site.detail = k > 2 ? 0.7 : 1; resize(); };
/** Kamera harakatlanyaptimi. O'z-o'zidan sekin aylanish harakat emas: u 30 kadrda, to'liq sifatda ketadi. */
function motion(t) { const q = camera.quaternion, p = camera.position, turn = 2 * Math.acos(Math.min(1, Math.abs(q.dot(wasQ)))), go = p.distanceTo(wasP) / (walk.on || cam.fly ? 8 : p.distanceTo(controls.target)); wasQ.copy(q); wasP.copy(p);
  if ((turn > 0.0007 || go > 0.0007) && (!controls.autoRotate || idle < 4)) movedAt = t; /* ekranda bir nuqtadan kam siljish ko'rinmaydi */ for (const b of blocks.values()) if (b.cut.t < 1) movedAt = t; const m = !!fly || t - movedAt < 350; if (m === moving) return; moving = m; if (!cam.rolling && power.scale.move !== power.scale.still || walk.kind === 'room' && power.lv.move) resize(); }
/** Video yozilayotganda 30 kadr ushlab turiladi. Kompyuter ulgurmasa navbat bilan: burchak soyasi yengilroq, 900p, nurlarsiz, 720p chiziladi (fayl doim 1080p). Topilgan daraja keyingi videoda ham qoladi. */
const LIGHT = [[1, false, false], [1, true, false], [0.834, true, false], [0.834, true, true], [0.667, true, true]]; let light = 0, pace = 1 / 30, held = 0, rays0 = false;
const lighten = () => { post.lite(LIGHT[light][1] || power.lv.move > 0); post.noRays = rays0 || LIGHT[light][2]; resize(); pace = 1 / 30; held = 0; }, unlight = () => { cam.rolling = false; post.lite(power.lv.move > 0); post.noRays = rays0; resize(); };
function frame() { const f = frameIn(innerWidth, innerHeight, cam.aspect); const roll = cam.rolling, [w, h] = roll ? cam.size.map((v) => Math.round((v * LIGHT[light][0]) / 2) * 2) : [f.w, f.h]; viewW = f.w; renderer.setPixelRatio(roll ? 1 : density(w, h)); renderer.setSize(w, h, false); Object.assign(canvas.style, { left: `${f.x}px`, top: `${f.y}px`, width: `${f.w}px`, height: `${f.h}px` }); post.resize(w, h); camera.clearViewOffset(); cam.optics(); ui.frame(f); }
function resize() { if (cam.on) return frame(); canvas.style.left = canvas.style.top = canvas.style.height = ''; viewW = Math.round(innerWidth - (dockNow === dockW() ? dockNow : 0)); renderer.setPixelRatio(density(viewW, innerHeight)); renderer.setSize(viewW, innerHeight, false); canvas.style.width = `${viewW}px`; post.resize(viewW, innerHeight); camera.aspect = innerWidth / innerHeight; shift(); }
// Xonadon atrofida yozuvlar uchun, pastda esa qator uchun joy qoldiriladi
const STRIP = 56; // sahna shu balandlikning yarmicha tepaga suriladi
const DOCK = 392; let dockNow = 0; // ma'lumot ustuni ochilsa sahna chapga suriladi
const dockW = () => (ui.dock() && innerWidth > 900 ? DOCK : 0);
const fit = (w, d) => { const t = Math.tan(rad(camera.fov / 2)), half = Math.hypot(w, d) / 2 / t, side = innerWidth > 900 ? 215 : 110; return Math.max(half * (innerHeight / (innerHeight - 190)) * 0.9, (half * innerHeight) / Math.max(200, innerWidth - dockW() - side * 2 + (dockW() ? 30 : 0))); };

function clearOpen() { open.forEach((o) => dispose(o.group)); open = []; labels.forEach((l) => { l.el.remove(); l.lead?.forEach((e) => e.remove()); }); labels = []; }
const svgEl = (n, c) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); e.setAttribute('class', c); document.getElementById('leads').append(e); return e; };
function addLabel(l, parent) {
  const el = document.createElement('div'); el.className = `lb lb-${l.type}`; el.textContent = uz(l.text);
  if (l.sub) { const s = document.createElement('span'); s.textContent = l.sub; el.append(s); }
  if (l.color) el.style.setProperty('--c', l.color);
  document.getElementById('labels').append(el);
  labels.push({ ...l, el, parent, lead: l.type === 'dim' ? null : [svgEl('path', 'under'), svgEl('path', 'over'), svgEl('circle', 'dot')] });
}

// --- qirqim: bino joyida turadi, kesuvchi tekislik tepadan tanlangan qavatgacha silliq tushadi
renderer.localClippingEnabled = true;
// Plita tomdan yuqoriga chiqmaydi: asosiy qismi tom ostida (ATTIC), erkerlar usti 5-qavat shiftida (CEIL) to'xtaydi, ustidan tomning o'zi quriladi
const FULL = 22.2, TOP = 21.6, CEIL = HOUSE.h1 + 4 * HOUSE.h - 0.02, ATTIC = 19.33, CUT_TIME = 1.7;
for (const b of blocks.values()) {
  b.cut = { y: FULL, from: FULL, to: FULL, t: 1, plane: new T.Plane(new T.Vector3(0, -1, 0), FULL), mats: new Map(), on: false };
  b.body.traverse((m) => { if (m.isMesh) m.userData.mat = m.material; });
}
function setCut(blockId, floor) {
  for (const b of blocks.values()) {
    const c = b.cut, to = b.id === blockId && floor ? floorY(floor) + (floor === 1 ? 0.012 : 0.03) : FULL;
    if (to !== c.to) Object.assign(c, { from: Math.min(c.y, TOP), to, t: 0 });
  }
}
function clipOn(b, on) {
  const c = b.cut; if (c.on === on) return; c.on = b.body.visible = on;
  b.body.traverse((m) => {
    if (!m.isMesh) return; const src = m.userData.mat;
    if (on && !c.mats.has(src)) { const k = src.clone(); Object.assign(k, { onBeforeCompile: src.onBeforeCompile, customProgramCacheKey: src.customProgramCacheKey, clippingPlanes: [c.plane], clipShadows: true, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); c.mats.set(src, k); }
    m.material = on ? c.mats.get(src) : src;
  });
}
function updateCut(dt) {
  for (const b of blocks.values()) {
    const c = b.cut;
    if (c.t < 1) { env.touch(); c.t = Math.min(1, c.t + dt / CUT_TIME); const e = c.t * c.t * (3 - 2 * c.t); c.y = c.from + (Math.min(c.to, TOP) - c.from) * e; if (c.t === 1) c.y = c.to; }
    c.plane.constant = c.y; clipOn(b, c.y < FULL);
    if (c.on) for (const [src, k] of c.mats) { k.color.copy(src.color); if (k.emissive) k.emissiveIntensity = src.emissiveIntensity; }
    b.cap.visible = c.on; b.cap.children.forEach((m, i) => { m.position.y = Math.min(c.y, i ? CEIL : ATTIC) - 0.09; });
  }
  // ichki ko'rinish tekislik shu qavatga yetganda ochiladi (yuqoridan ham, pastdan ham)
  if (holder) { const y = blocks.get(state.block).cut.y - holder.position.y; holder.visible = walk.kind === 'room' || y < 2.75 && y > -0.03; }
}
vision.setup(blocks);
let holder = null;
let pending = null;
function go(view, { block = null, floor = null, unit = null } = {}, room = false) {
  if (!room) leaveWalk();
  const same = state.view === 'unit' && view === 'unit' && state.block === block && state.floor === floor;
  Object.assign(state, { view, block, floor, unit }); idle = 0; hover.visible = false;
  clearOpen(); holder = null; life.inside(null); setRoom(null); setCut(block, view === 'floor' || view === 'unit' ? floor : null);
  const b = blocks.get(block), y = floor ? floorY(floor) : 0;
  if (view === 'floor' || view === 'unit') {
    if (!furnitureReady()) furnish().catch(() => {}); // kutmasdan bosilsa, mebel navbatsiz yuklanadi
    const show = units.filter((u) => u.block === block && u.floor === floor && (view === 'floor' || u === unit));
    holder = new T.Group(); holder.position.y = y + 0.02; b.inner.add(holder);
    for (const u of show) { const it = interior(u, view === 'floor', room ? ceil(floor) : 0); holder.add(it.group); it.furniture.visible = state.furniture; it.lines.visible = false; it.unit = u; if (view === 'unit') it.labels.forEach((l) => addLabel(l, it.group)); else addLabel({ type: 'unit', text: u.kind === 'shop' ? `Do'kon ${u.no}` : `${u.no}-xonadon`, sub: `${u.rooms ? `${u.rooms} xona, ` : ''}${u.area.toFixed(1)} m²`, color: STATUS[u.status].color, pos: new T.Vector3(u.plan.pick[0] + u.plan.pick[2] / 2, 0.05, u.plan.pick[1] + u.plan.pick[3] / 2) }, it.group); open.push(it); }
    let all = null; if (view === 'floor') { holder.add(joinFurniture([{ group: { position: new T.Vector3() }, furniture: coreInterior(floor) }, ...open.map((it) => { const s = it.group.children[0]; s.removeFromParent(); return { group: it.group, furniture: s }; })], false)); all = joinFurniture(open); for (const it of open) { it.furniture.removeFromParent(); it.furniture = null; } holder.add(all); }
    open.push({ group: holder, furniture: all, lines: null });
    holder.updateMatrixWorld(true);
    const world = (l, o) => { const a = o.localToWorld(new T.Vector3(l.r[0], 0, l.r[1])), c = o.localToWorld(new T.Vector3(l.r[2], 0, l.r[3])); return { p: o.localToWorld(new T.Vector3(l.x, 2.25, l.z)), r: [Math.min(a.x, c.x), Math.min(a.z, c.z), Math.max(a.x, c.x), Math.max(a.z, c.z)] }; };
    if (view === 'floor') setRoom([b.x - HOUSE.w / 2, -9, b.x + HOUSE.w / 2, 9], y); else { const g = open[0].group, p = unit.plan, c = [[-0.45, -0.1], [p.w + 0.45, p.d + 0.1]].map(([x, z]) => g.localToWorld(new T.Vector3(x, 0, z))); setRoom([Math.min(c[0].x, c[1].x), Math.min(c[0].z, c[1].z), Math.max(c[0].x, c[1].x), Math.max(c[0].z, c[1].z)], y, room ? 3.3 : 2); }
    setRoomLamps([...open.flatMap((it) => (it.lamps ?? []).map((l) => world(l, it.group))), ...(view === 'floor' ? CORE_LAMPS.map((l) => world(l, holder)) : [])]);
  }
  if (view === 'unit' && !room) life.inside(open[0], unit);
  ui.render(); refreshMarks();
  applyToggles();
  const base = b?.flip ? Math.PI : 0, d = same ? 1.6 : 2.6;
  if (view === 'site') { flyTo(new T.Vector3(66, 0, 10), 222 * Math.min(1.6, Math.max(1, 1.5 / camera.aspect)), rad(66), 0.95, 3); env.focus(new T.Vector3(21, 0, 10), 205); }
  else if (view === 'block') { flyTo(new T.Vector3(b.x, 9, b.z), 78, rad(70), 0.55); env.focus(new T.Vector3(b.x, 0, b.z + 8), 62); }
  else if (view === 'floor') { flyTo(new T.Vector3(b.x, y, b.z), fit(HOUSE.w - 6, HOUSE.top), rad(34), base + 0.25, d); env.focus(new T.Vector3(b.x, y, b.z), 34); }
  else { const c = unit.picker.getWorldPosition(new T.Vector3()); c.y = y + 0.8; flyTo(c, fit(unit.plan.w + (unit.plan.w < 9 ? 2.5 : 0.6), unit.plan.d + 0.6), rad(25), base + 0.2, d); env.focus(c, 24); }
  limits();
}
function limits() { const u = state.view === 'unit' || state.view === 'floor'; pending = u ? { minD: 5, maxD: 120, maxP: rad(58) } : { minD: 30, maxD: 420, maxP: rad(84) }; controls.minDistance = 1; controls.maxDistance = 900; controls.maxPolarAngle = Math.PI; }
T.DefaultLoadingManager.onLoad = () => { const had = site.forest.ready; site.forest.snap(renderer); env.touch(0, !had); rest(); }; // kech kelgan barg yoki mebel rasmi soyada ham aks etsin
if (arrived) setTimeout(() => T.DefaultLoadingManager.onLoad());
// YUKLASH NAVBATI: avval faqat tashqi ko'rinish; u to'liq chiqqach orqa fonda mebel, keyin mashinalarning aniq shakllari. Hammasi bir marta yuklanadi va xotirada qoladi.
let queue = null;
const calm = () => new Promise((r) => setTimeout(r, 400));
function rest() { queue ??= (async () => { await calm(); await sharpen(); env.touch(0.1, true); await life.fleet.more('mid'); await furnish(); await calm(); await life.fleet.more('near'); await calm(); await prepare(); })().catch((e) => { console.warn('orqa fonda yuklash', e); queue = null; setTimeout(rest, 5000); }); return queue; }
setTimeout(() => rest(), 15000); // biror rasm kelmay qolsa ham navbat to'xtamaydi
/** Mebel kelganda ochiq turgan xonadon yoki qavat joyida to'ldiriladi, kamera harakati buzilmaydi. */
async function furnish() {
  if (furnitureReady()) return; await loadFurniture(); if (state.view !== 'unit' && state.view !== 'floor') return;
  const f = fly, t = idle; if (walk.kind === 'room') { enterRoom(true); idle = t; return; }
  go(state.view, state); fly = f; idle = t; if (!f) { controls.enabled = true; controls.minDistance = pending.minD; controls.maxDistance = pending.maxD; controls.maxPolarAngle = pending.maxP; }
}
function applyToggles() {
  env.touch();
  for (const o of open) { if (o.furniture) o.furniture.visible = state.furniture; if (o.lines) o.lines.visible = state.view === 'unit' && state.dims; }
  document.getElementById('labels').className = state.view === 'unit' ? (state.dims ? 'dims' : '') : '';
}

/** Ma'lumot ustuni ochilib-yopilganda xonadon qolgan joyga sig'adigan masofaga keladi. */
function refit() {
  if (fly || walk.on || (state.view !== 'unit' && state.view !== 'floor')) return;
  sph.setFromVector3(v3.copy(camera.position).sub(controls.target)); const p = state.unit?.plan;
  flyTo(controls.target.clone(), p ? fit(p.w + (p.w < 9 ? 2.5 : 0.6), p.d + 0.6) : fit(HOUSE.w - 6, HOUSE.top), sph.phi, sph.theta, 0.9);
}
// --- ko'z balandligida yurish. Kirish va chiqishda kamera uchmaydi: ekran qisqa xiralashib almashadi
let before = null, blink = 0;
const LENS = { orbit: [38, 0.5], street: [64, 0.25], room: [60, 0.08] };
function lens(k) { [camera.fov, camera.near] = LENS[k]; camera.updateProjectionMatrix(); }
function blinkTo(f) { const n = ++blink; canvas.classList.add('blink'); setTimeout(() => { if (n === blink) f(); requestAnimationFrame(() => requestAnimationFrame(() => { if (n === blink) canvas.classList.remove('blink'); })); }, 260); }
/** Kamera rejimi: uylar va ko'chada dron bo'lib uchadi; xonada yurib, tepadan planirovkada aylantirib olinadi. */
function enterCam() {
  const from = walk.on ? walk.kind : 'orbit', fly = from === 'street' || (from === 'orbit' && (state.view === 'site' || state.view === 'block')); if (from === 'orbit') flyEnd();
  cam.from = from; cam.place = walk.place; if (fly) { if (walk.on) { walk.stop(); document.body.classList.remove('walk'); } else before = { p: camera.position.clone(), t: controls.target.clone() }; controls.enabled = controls.autoRotate = false; camera.near = 0.15; near.set(1e9, 0, 0); }
  hover.visible = false; cam.mm = from === 'orbit' && !fly ? 35 : from === 'room' ? 24 : 28; cam.start(fly); document.body.classList.add('cam'); document.body.classList.toggle('flying', fly); document.body.classList.toggle('steady', from === 'orbit' && !fly); idle = 0; if (document.pointerLockElement) document.exitPointerLock(); ui.cam(); resize();
}
function flyEnd() { if (!fly) return; controls.target.copy(fly.b.c); sph.set(fly.b.r, fly.b.p, fly.b.th); camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target); fly = null; controls.enabled = true; controls.minDistance = pending.minD; controls.maxDistance = pending.maxD; controls.maxPolarAngle = pending.maxP; }
function leaveCam() {
  if (!cam.on) return; const flew = cam.fly; cam.stop(); if (cam.rolling) unlight(); document.body.classList.remove('cam', 'flying', 'steady'); renderer.toneMappingExposure = env.exposure; lens(walk.on ? walk.kind : 'orbit'); if (document.pointerLockElement && !walk.on) document.exitPointerLock();
  if (flew) { camera.position.copy(before.p); controls.target.copy(before.t); camera.lookAt(before.t); controls.enabled = true; } resize(); ui.cam();
}
function leaveWalk() { leaveCam(); blink++; canvas.classList.remove('blink'); if (!walk.on) return; const room = walk.kind === 'room'; walk.stop(); vision.indoor(null); if (room) resize(); if (document.pointerLockElement) document.exitPointerLock(); lens('orbit'); document.body.classList.remove('walk'); camera.position.copy(before.p); controls.target.copy(before.t); camera.lookAt(before.t); controls.enabled = true; }
function begin() { if (!walk.on) before = { p: camera.position.clone(), t: controls.target.clone() }; fly = null; controls.enabled = controls.autoRotate = false; hover.visible = false; document.body.classList.add('walk'); idle = 0; }
const near = new T.Vector3(1e9, 0, 0);
const camShadow = () => { const p = camera.position, r = p.y < 30 ? 70 : 205; if (Math.hypot(near.x - p.x, near.z - p.z) > r / 5 || near.y !== r) { near.set(p.x, r, p.z); env.focus(m3.set(r > 100 ? 21 : p.x, 0, r > 100 ? 10 : p.z), r); } };
/** Ko'cha joylari: asosiy yo'l, hovli, kanal bo'yi. Uy tanlangan bo'lsa shu uy oldida. */
const PLACES = { road: [-20, -44.4, -0.28, 0.13], yard: [-25, 21, 0.75, 0.2], canal: [-22, 49.6, 0.42, 0.1] };
function enterStreet(place = 'road') { begin(); const b = blocks.get(state.block ?? 3), [x, z, turn, up] = PLACES[place]; walk.street(b.x + x, z, z < 0 ? Math.PI + -turn : -turn, up); walk.place = place; near.set(1e9, 0, 0); lens('street'); grab(); ui.render(); }
function enterRoom(keep = false) { begin(); const u = state.unit, f = { ...state }; go('unit', f, true); const cut = blocks.get(u.block).cut; cut.t = 1; cut.y = cut.to; updateCut(0); env.focus(controls.target.set(u.picker.getWorldPosition(v3).x, holder.position.y + 1, v3.z), Math.max(9, Math.hypot(u.plan.w, u.plan.d) / 2 + 1.5), true); /* soya xaritasi faqat shu xonadonga: 2-3 barobar aniq */ env.touch(0.3); fly = null; controls.enabled = false; if (!walk.room(open[0], u, holder.position.y, keep)) return go('unit', f); vision.indoor({ holder, group: open[0].group, plan: u.plan, tall: ceil(u.floor) }); lens('room'); resize(); grab(); ui.render(); }
/** Sichqoncha bo'lsa: ko'rsatkich yashiriladi va qimirlashning o'zi atrofga qaratadi. Esc: tugmalar qaytadi. */
let mouse = matchMedia('(hover:hover) and (pointer:fine)').matches, hold = 0;
const locked = () => document.pointerLockElement === canvas;
function grab() { if (!mouse || locked()) return; try { canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* ruxsat bo'lmasa surib qaraladi */ } }
for (const ev of ['pointerdown', 'pointermove']) addEventListener(ev, (e) => { mouse = e.pointerType === 'mouse'; document.body.classList.toggle('touch', !mouse); }, { capture: true, passive: true });
document.addEventListener('pointerlockchange', () => { if (locked() && !walk.on ) document.exitPointerLock(); clearTimeout(hold); walk.push(0, 0); down = null; document.body.classList.toggle('locked', locked() && walk.on); });
const app = {
  walk, pov(on = !walk.on) { blinkTo(() => { if (!on) { const t = state.view; go(t, { ...state }); if (fly) fly.t = fly.dur * 0.999; } else if (state.view === 'unit') enterRoom(); else { if (state.view === 'floor') go('block', { block: state.block }); enterStreet(); } }); },
  cam, camera(on = !cam.on) { blinkTo(() => { if (on) return enterCam(); const { from, place } = cam; leaveCam(); if (from === 'street') enterStreet(place); else if (from === 'room') { lens('room'); grab(); } ui.render(); }); },
  reframe: () => resize(),
  async shoot() {
    if (!cam.on || app.busy) return; cam.error = '';
    if (cam.video) {
      if (cam.film) { let rate = 0; try { rate = await cam.cut(); } catch (e) { console.warn('video', e); cam.error = "Video saqlanmadi, qayta urinib ko'ring."; } unlight(); return ui.cam(rate ? { rate } : undefined); }
      if (!cam.recording) { app.busy = true; const how = await codecFor(...cam.size); app.busy = false; if (!cam.on) return; if (how) { cam.rolling = true; rays0 = post.noRays; if (!light && power.lv.move > 1) light = 1; lighten(); cam.film = openFilm(how); return ui.cam(); } }
      cam.onstop = () => { cam.rolling = false; resize(); ui.cam(); }; // zaxira yo'l
      try { if (!cam.recording) { cam.rolling = true; resize(); } cam.record(); } catch { cam.rolling = false; resize(); cam.error = "Bu brauzer video yoza olmaydi. Chrome yoki Safari'ning yangi versiyasida oching."; } return ui.cam();
    }
    app.busy = true; ui.flash(); await new Promise((r) => setTimeout(r, 60)); let size = null;
    try { size = await cam.photo((w, h, take) => { renderer.setPixelRatio(1); renderer.setSize(w, h, false); post.resize(w, h); post.fine(true); post.lens.fine = true; const d = site.detail; site.detail = Math.max(1.5, d); vision.on = vision.on; camera.updateMatrixWorld(); vision.update(camera); site.update(0, camera, env.night, env.horizon); post.render(state.view === 'unit' || state.view === 'floor', walk.kind === 'room'); site.detail = d; return take(); }); } catch (e) { console.warn('surat', e); cam.error = "Surat saqlanmadi, qayta urinib ko'ring."; }
    finally { post.lens.fine = false; vision.on = vision.on; app.busy = false; resize(); ui.cam(size); }
  },
  place(k) { blinkTo(() => enterStreet(k)); }, stand(i) { blinkTo(() => { walk.to(i); ui.render(); }); },
  refit,
  state, units, env, matches, go,
  home: () => go('site'), openBlock: (id) => go('block', { block: id }), openFloor: (block, floor) => go('floor', { block, floor }),
  openUnit: (u) => go('unit', { block: u.block, floor: u.floor, unit: u }),
  toggle(k) { state[k] = !state[k]; applyToggles(); if (k === 'statuses') refreshMarks(); ui.render(); },
  setFilter(p) { Object.assign(state.filter, p); if (state.view === 'floor' || state.view === 'unit') go(state.block ? 'block' : 'site', { block: state.block }); refreshMarks(); ui.render(); },
  setEnv(t, w) { env.set(t, w); dimMat.color.set(env.time === 'night' ? '#ffffff' : '#1d2226'); ui.render(); },
};
const ui = mountUI(app); buildStick({ push(f, r) { if (cam.fly) cam.push(f, r); else walk.push(f, r); } });

// --- sichqoncha va sensor
const ray = new T.Raycaster(), ptr = new T.Vector2(); let down = null;
function hit(e) { ptr.set((e.clientX / viewW) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera); const h = ray.intersectObjects(pickers.filter((m) => { const u = m.userData.unit; return !((state.view === 'floor' || state.view === 'unit') && (u.block !== state.block || u.floor !== state.floor)); }))[0]; return h?.object.userData.unit ?? null; }
// Kamera rejimi: sichqoncha bilan kvadrat chizilsa o'sha joy kuzatiladi, qisqa bosilsa fokus, o'ng tugma bilan surilsa atrofga qaraladi. Barmoq: surib qarash, "Kuzatuv" bosilgach kvadrat.
const spot = (x, y) => { const r = canvas.getBoundingClientRect(); return [(x - r.left) / r.width, (y - r.top) / r.height]; }; let drag = null;
const boxOf = (d) => { const a = spot(d.x0, d.y0), b = spot(d.x, d.y).map((v) => Math.max(0, Math.min(1, v))); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])]; };
canvas.addEventListener('contextmenu', (e) => { if (cam.on) e.preventDefault(); });
canvas.addEventListener('pointerdown', (e) => { if (!cam.on) return; idle = 0; ui.closeSky(); ui.closeSet(); const free = cam.fly || walk.on, m = e.pointerType === 'mouse'; if (free) e.stopImmediatePropagation(); if (drag) return; drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, far: 0, mode: !free ? 'orbit' : (m ? e.button === 0 : cam.arm) ? 'box' : 'look' }; if (free) try { canvas.setPointerCapture(e.pointerId); } catch { /* ko'rsatkich qo'yib yuborilgan */ } });
canvas.addEventListener('pointermove', (e) => { if (!cam.on) return; e.stopImmediatePropagation(); if (drag?.id !== e.pointerId) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, k = rad(camera.fov) / canvas.clientHeight * (cam.mm > 24 ? cam.mm / 24 : 1); drag.x = e.clientX; drag.y = e.clientY; drag.far += Math.hypot(dx, dy); if (drag.mode === 'look') cam.turn(-dx * k, -dy * k); else if (drag.mode === 'box' && drag.far > 8) ui.box(boxOf(drag)); });
canvas.addEventListener('pointerup', (e) => { if (!cam.on) return; e.stopImmediatePropagation(); if (drag?.id !== e.pointerId) return; const d = drag; drag = null; ui.box(null); if (d.far < 9) { if (e.button === 2) return; const [x, y] = spot(d.x, d.y); cam.focusAt(x, 1 - y).then(() => ui.focus(x, y)); return; } if (d.mode !== 'box') return; const [x, y, w, h] = boxOf(d); cam.arm = false; cam.track(x, 1 - y, w, h).then((ok) => { cam.error = ok ? '' : "Osmonni kuzatib bo'lmaydi: bino, mashina yoki odamni belgilang."; ui.cam(); }); });
canvas.addEventListener('pointercancel', () => { drag = null; if (cam.on) ui.box(null); });
canvas.addEventListener('wheel', (e) => { if (!cam.on || !(cam.fly || walk.on)) return; e.stopImmediatePropagation(); e.preventDefault(); cam.setMM(cam.mm * Math.exp(-Math.max(-80, Math.min(80, e.deltaY)) / 700)); ui.values(); }, { passive: false });
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !cam.on && !e.repeat && !e.ctrlKey && !e.metaKey && !document.getElementById('drawing').open) app.camera(true); if (!cam.on || e.ctrlKey || e.metaKey) return; if (cam.key(e.code, true)) { idle = 0; e.preventDefault(); if (e.code.startsWith('Arrow')) e.stopImmediatePropagation(); } if (e.repeat) return e.code === 'Space' && e.preventDefault(); if (e.code === 'Space') { e.preventDefault(); document.activeElement?.blur(); app.shoot(); } else if ((e.code === 'Minus' || e.code === 'Equal') && cam.fly) { cam.setSpeed(cam.speed * (e.code === 'Equal' ? 1.25 : 0.8)); ui.values(); } else if (e.code === 'KeyV') ui.act('tall'); else if (e.code === 'KeyG') ui.act('grid'); else if (e.code === 'KeyT') ui.act('track'); });
addEventListener('keyup', (e) => cam.key(e.code, false) && cam.on); addEventListener('blur', () => cam.release());
canvas.addEventListener('pointerdown', (e) => { if (walk.on && e.pointerType === 'mouse' && !locked()) grab(); if (walk.on && locked()) { if (e.button) return; down = { t: performance.now() }; hold = setTimeout(() => walk.push(1, 0), 220); return; } if (down && walk.on) return; if (walk.on) try { canvas.setPointerCapture(e.pointerId); } catch { /* ko'rsatkich endigina qulflandi */ } down = { id: e.pointerId, px: e.clientX, py: e.clientY, far: 0, x: e.clientX, y: e.clientY, woke: ui.wasQuiet() && e.pointerType !== 'mouse' }; ui.closeSky(); });
canvas.addEventListener('pointermove', (e) => {
  if (walk.on) { if (locked()) { idle = 0; if (Math.abs(e.movementX) < 300 && Math.abs(e.movementY) < 300) walk.turn(e.movementX * 0.0021, e.movementY * 0.0021); return; } if (down && down.id === e.pointerId) { const dx = e.clientX - down.px, dy = e.clientY - down.py; down.px = e.clientX; down.py = e.clientY; down.far += Math.hypot(dx, dy); walk.look(dx, dy); } return; }
  if (e.pointerType !== 'mouse' || e.buttons || fly || state.view === 'unit') return;
  const u = hit(e); canvas.style.cursor = u ? 'pointer' : 'grab'; hover.visible = !!u; if (u) { wrapUnit(hover, u); hover.position.y += 0.02; if (state.view === 'floor') { hover.scale.y = 2.5; hover.position.y -= 0.35; } }
});
canvas.addEventListener('pointerup', (e) => { if (walk.on) { if (locked()) { clearTimeout(hold); walk.push(0, 0); if (down && performance.now() - down.t < 220) { ptr.set(0, 0); camera.updateMatrixWorld(); ray.setFromCamera(ptr, camera); walk.go(ray); } down = null; return; } if (down?.id !== e.pointerId) return; if (down.far < 9 && !down.woke) { ptr.set((e.clientX / viewW) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); ray.setFromCamera(ptr, camera); walk.go(ray); } down = null; return; }
  if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8 || fly || down.woke) { down = null; return; } down = null; const u = hit(e); if (u && state.view !== 'unit') app.openUnit(u); });
canvas.addEventListener('pointercancel', () => { down = null; });
canvas.addEventListener('wheel', (e) => { if (walk.on) walk.step(Math.max(-1, Math.min(1, -e.deltaY / 100)) * (walk.kind === 'street' ? 1.2 : 0.3)); }, { passive: true });
addEventListener('keydown', (e) => { if (walk.on && /^Digit[1-9]$/.test(e.code)) { const i = +e.code[5] - 1; if (walk.kind === 'room') i < walk.stops.length && app.stand(i); else if (Object.keys(PLACES)[i]) app.place(Object.keys(PLACES)[i]); } if (walk.on && !document.getElementById('drawing').open && walk.key(e.code, true) && e.code.startsWith('Arrow')) e.preventDefault(); }); addEventListener('keyup', (e) => walk.key(e.code, false)); addEventListener('blur', () => walk.release());
canvas.addEventListener('pointerleave', () => { hover.visible = false; });
for (const ev of ['pointerdown', 'wheel', 'keydown', 'touchstart']) addEventListener(ev, () => { idle = 0; }, { passive: true });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('drawing').open && !ui.closeAny()) ui.back(); });
addEventListener('resize', resize);

// --- kadr
const m3 = new T.Vector3();
const project = (v, o) => { m3.copy(v); o.localToWorld(m3); m3.project(camera); return { x: ((m3.x + 1) / 2) * viewW, y: ((1 - m3.y) / 2) * innerHeight }; };
/** Nomlar xonaning ustida emas, planirovkadan tashqarida turadi va chiziq bilan xonaga ulanadi. */
function drawLabels(dt) {
  const off = (fly && fly.dur > 1 && fly.t / fly.dur < 0.8) || (holder && !holder.visible), leads = [];
  for (const l of labels) {
    l.p = project(l.pos, l.parent);
    if (l.lead) { leads.push(l); continue; }
    l.el.style.opacity = off ? 0 : 1; l.el.style.transform = `translate(-50%,-50%) translate(${l.p.x}px,${l.p.y}px)`;
  }
  if (!leads.length) return;
  let x0 = 1e9, x1 = -1e9;
  for (const it of open) if (it.unit) for (const x of [-0.2, it.unit.plan.w + 0.2]) for (const z of [-0.2, it.unit.plan.d + 0.2]) for (const y of [0, 2.4]) { const q = project(new T.Vector3(x, y, z), it.group); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); }
  const mid = (x0 + x1) / 2, hide = off || (state.view === 'unit' && (!state.names || state.dims));
  for (const l of leads) { l.w ??= l.el.offsetWidth; l.h ??= l.el.offsetHeight; if (l.side === undefined || Math.abs(l.p.x - mid) > 26) l.side = l.p.x < mid ? -1 : 1; }
  for (const side of [-1, 1]) {
    const col = leads.filter((l) => l.side === side).sort((a, b) => a.p.y - b.p.y); let y = 100;
    for (const l of col) { l.ty = Math.max(y, l.p.y); y = l.ty + l.h + 12; }
    let max = innerHeight - 175; for (const l of [...col].reverse()) { l.ty = Math.min(l.ty, max); max = l.ty - l.h - 12; }
    for (const l of col) {
      const tx = side < 0 ? Math.max(28 + l.w, x0 - 34) : Math.min(innerWidth - dockNow - (ui.dock() ? 24 : 132) - l.w, x1 + 34), k = l.x === undefined || off ? 1 : Math.min(1, dt * 5);
      l.x = l.x === undefined ? tx : l.x + (tx - l.x) * k; l.y = l.y === undefined ? l.ty : l.y + (l.ty - l.y) * k;
      l.el.style.opacity = hide ? 0 : 1; l.el.style.transform = `translate(${l.x - (side < 0 ? l.w : 0)}px,${l.y - l.h / 2}px)`;
      const d = `M${l.x} ${l.y}h${side < 0 ? 16 : -16}L${l.p.x} ${l.p.y}`; l.lead[0].setAttribute('d', d); l.lead[1].setAttribute('d', d);
      l.lead[2].setAttribute('cx', l.p.x); l.lead[2].setAttribute('cy', l.p.y); l.lead[2].setAttribute('r', 4.5);
      l.lead.forEach((e) => { e.style.opacity = hide ? 0 : 1; });
    }
  }
}
const timer = new T.Timer(); timer.connect(document);
let age = 0;
function step(dt, real = dt) { // real: uchish sekin kompyuterda ham belgilangan vaqtda tugaydi
  idle += dt;
  if (cam.recording) { idle = 0; if (cam.seconds > LIMIT || cam.film?.bad) app.shoot(); }
  if (cam.fly) { if (cam.moving) idle = 0; if (idle > IDLE * 2) app.home(); else camShadow(); }
  else if (walk.on) {
    walk.update(dt); if (walk.moving) idle = 0; if (idle > IDLE * 2) { document.getElementById('drawing').close(); app.home(); }
    else if (walk.kind === 'street' && Math.hypot(near.x - walk.x, near.z - walk.z) > 14) { near.set(walk.x, 0, walk.z); env.focus(near, 70); }
  } else if (fly) {
    fly.t += real; const k = Math.min(1, fly.t / fly.dur), e = k * k * k * (k * (k * 6 - 15) + 10), { a, b } = fly;
    controls.target.lerpVectors(a.c, b.c, e); sph.set(a.r + (b.r - a.r) * e, a.p + (b.p - a.p) * e, a.th + (b.th - a.th) * e); camera.position.setFromSpherical(sph).add(controls.target); camera.lookAt(controls.target);
    if (k === 1) { fly = null; controls.enabled = true; controls.minDistance = pending.minD; controls.maxDistance = pending.maxD; controls.maxPolarAngle = pending.maxP; }
  } else {
    const plan = state.view === 'unit' || state.view === 'floor';
    controls.autoRotate = state.rotate && (idle > 4) && !document.getElementById('drawing').open; controls.autoRotateSpeed = plan ? 0.9 : 0.55; controls.update(dt);
    if (idle > IDLE * 2 && state.view !== 'site') { document.getElementById('drawing').close(); app.home(); }
  }
  updateCut(real);
  const dk = dockW(); if (dk !== dockNow) { if (viewW < innerWidth) resize(); dockNow += (dk - dockNow) * Math.min(1, dt * 5); if (Math.abs(dk - dockNow) <= 0.3) { dockNow = dk; resize(); } else shift(); }
  if (cam.on) { cam.update(dt, { night: env.night, room: walk.kind === 'room', exposure: env.exposure }); ui.values(); } vision.update(camera); env.seen = vision.outside; life.outdoor = env.outdoor; life.camera = camera; life.shown = !!holder?.visible; life.setNight(env.night); setShellNight(env.night); post.setNight(env.night); site.update(dt, camera, env.night, env.horizon);
  life.update(dt); env.update(dt, camera, walk.kind === 'street' || cam.fly || (!walk.on && (state.view === 'site' || state.view === 'block')));
  if (walk.kind === 'room' && (age += dt) > 5) { age = 0; release(scene, performance.now() / 1000); }
  camera.updateMatrixWorld(); if (!walk.on && !cam.on) drawLabels(dt); post.fine(walk.kind === 'room');
  post.render(state.view === 'unit' || state.view === 'floor', walk.kind === 'room'); if (cam.on) { cam.film?.grab(canvas); cam.meter(env.night); }
}
resize(); camera.position.set(330, 150, 260); controls.target.set(70, 0, 12); go('site');
let manual = false;
let drawn = 0, told = 0; // 120 Hz ekranda ham 60 kadr. Kamera turganda 30 kadr: mashina va odamlar yuradi, videokarta esa ikki baravar kam ishlaydi va qizimaydi
renderer.setAnimationLoop((t) => { if (t - drawn < (cam.film ? 27 : moving || dockNow !== dockW() ? 10.5 : 24)) return; drawn = t; motion(t); timer.update(t); if (manual) return; const dt = timer.getDelta(); step(Math.min(0.05, dt), Math.min(0.3, dt));
  if (cam.film) { pace += (dt - pace) * 0.1; if (++held > 24 && pace > 0.039 && light < LIGHT.length - 1) { light++; lighten(); } }
  else if (!cam.recording && !app.busy && warm && !document.hidden && power.feed(dt, moving)) { strength(); try { localStorage.setItem('kuch', JSON.stringify(power.lv)); } catch { /* xotira yopiq */ } }
  if (t - told > 500) { told = t; tell(); } }); 

// --- Windows'da har yangi material birinchi ko'ringanda soniyalab tayyorlanadi va sayt qotadi. Shuning uchun hammasi oldindan, orqa fonda tayyorlanadi.
async function prepare() {
  const t0 = performance.now(), dot = new T.Scene(), tiny = new T.WebGLRenderTarget(1, 1), dotMesh = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ clippingPlanes: [new T.Plane(new T.Vector3(0, -1, 0), 99)] })); dotMesh.frustumCulled = false; dot.add(dotMesh);
  const make = async (o, cut) => { if (renderer.getContext().isContextLost()) return; dotMesh.material.clippingPlanes = cut ? [[...blocks.values()][0].cut.plane] : []; renderer.setRenderTarget(tiny); renderer.render(dot, camera); /* qirqimli material boshqa dasturda ishlaydi */ renderer.setRenderTarget(post.ao.beautyRenderTarget); const p = renderer.compileAsync(o, camera, scene); renderer.setRenderTarget(null); await p; await new Promise((r) => setTimeout(r, 60)); };
  await make(scene, false);
  for (const b of blocks.values()) { const was = b.cut.on, vis = b.body.visible; if (!was) clipOn(b, true); const p = make(b.body, true); if (!was) { clipOn(b, false); b.body.visible = vis; } await p; }
  for (const [u, whole, tall] of [[units.find((q) => q.kind !== 'shop' && q.floor === 3), true, 0], [units.find((q) => q.kind !== 'shop' && q.floor === 3), false, 3], [units.find((q) => q.kind === 'shop'), false, 0]]) { const g = new T.Group(), it = interior(u, whole, tall); g.add(it.group); if (whole) g.add(joinFurniture([{ group: { position: new T.Vector3() }, furniture: coreInterior(3) }], false)); await make(g, false); await make(g, true); }
  dotMesh.geometry.dispose(); dotMesh.material.dispose(); tiny.dispose(); return performance.now() - t0;
}
const gpuName = (() => { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return String(g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER)); })();
/** F8: kompyuter holati (kadr soni, videokarta nomi, moslashuv darajasi). */
const gauge = document.getElementById('gauge'); addEventListener('keydown', (e) => { if (e.code === 'F8') { e.preventDefault(); gauge.hidden = !gauge.hidden; tell(); } });
function tell() { if (gauge.hidden) return; gauge.textContent = `${power.fps || '–'} kadr/s, ${moving ? 'harakatda' : 'turganda'}\n${canvas.width} × ${canvas.height} nuqta\nMoslashuv: harakatda ${power.lv.move}, turganda ${power.lv.still}\n${gpuName}`; }
if (isSoftware(gpuName)) { const s = document.getElementById('soft'); s.hidden = false; s.querySelector('button').onclick = () => { s.hidden = true; }; }
strength(); setTimeout(() => { warm = true; }, 4000);
if (import.meta.env.DEV) window.__app = { vision, power, prepare, get moving() { return moving; }, release, light(n) { light = n; cam.rolling = true; lighten(); }, get life() { return life; }, site, scene, post, env, app, renderer, camera, step(sec) { manual = true; const n = Math.ceil(sec / 0.05), r = renderer.render; renderer.render = (q, c) => { if (q !== scene) r.call(renderer, q, c); }; /* osmon yorug'ligi baribir hisoblanadi */ for (let i = 0; i < n - 1; i++) step(0.05); renderer.render = r; step(0.05); idle = 0; } };
