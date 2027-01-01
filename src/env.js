// Kun vaqti va ob-havo: osmon, quyosh, tuman, yomg'ir, qor
import * as T from 'three';
import { M, setRoomNight } from './kit.js';
import { lampShade, ceilLamp } from './furniture.js';
import { lampMat } from './site.js';
import { snowU } from './nature.js';
import { setLamps, setHaze } from './light.js';
import { townMats } from './town.js';

export const TIMES = {
  morning: { label: 'Tong', az: 100, el: 17, sun: '#ffd2a0', i: 5, top: '#3f74b0', hor: '#dcbd98', amb: 0.5, night: 0, exp: 1.12 },
  day: { label: 'Kun', az: 146, el: 44, sun: '#fff5e6', i: 5.6, top: '#1f5a9e', hor: '#a9c4da', amb: 0.62, night: 0, exp: 1 },
  evening: { label: 'Oqshom', az: 240, el: 15, sun: '#ffcda3', i: 4.6, top: '#2f4478', hor: '#bd9478', amb: 0.4, night: 0.5, exp: 1.6 },
  night: { label: 'Tun', az: 210, el: 42, sun: '#9db8e8', i: 0.02, top: '#03060e', hor: '#0a101c', amb: 0.35, night: 1, exp: 1.6 },
};
export const WEATHER = {
  clear: { label: 'Ochiq', cloud: 0.32, dim: 1, fog: 0.0004, grey: 0, rain: 0, snow: 0 },
  cloudy: { label: 'Bulutli', cloud: 0.8, dim: 0.08, fog: 0.0014, grey: 0.6, rain: 0, snow: 0 },
  rain: { label: "Yomg'ir", cloud: 1, dim: 0.02, fog: 0.0024, grey: 0.85, rain: 1, snow: 0 },
  snow: { label: 'Qor', cloud: 0.85, dim: 0.08, fog: 0.0018, grey: 0.6, rain: 0, snow: 1 },
};
const C = (h) => new T.Color(h);
const mix = (a, b, k) => a + (b - a) * k;

export function buildEnv(scene, renderer) {
  const sun = new T.DirectionalLight('#fff', 3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; scene.add(sun, sun.target);
  const wide = sun.clone(); wide.shadow.autoUpdate = false; wide.intensity = 0; wide.shadow.normalBias = 0.12; Object.assign(wide.shadow.camera, { left: -440, right: 440, top: 440, bottom: -440, near: 1, far: 1500 }); wide.target.position.set(20, 0, 0); scene.add(wide, wide.target); // butun hudud soyasi: faqat quyosh siljiganda hisoblanadi
  // Yaqin soya ikki xaritada. sun: bino, daraxt, mebel — saqlanadi, faqat biror narsa o'zgarganda qayta chiziladi. live: mashina va odamlar — doim yangilanadi.
  const live = sun.clone(); sun.shadow.autoUpdate = live.shadow.autoUpdate = false; live.intensity = 0; live.shadow.mapSize.set(2048, 2048); scene.add(live, live.target);
  // Soya xaritasi: 16 bitli chuqurlik (1-2 sm aniqlik) va eng kichik rang qatlami. three.js o'zi ochganda 2,7 baravar ko'p xotira ketadi.
  for (const { shadow } of [sun, wide, live]) { const { x, y } = shadow.mapSize, d = new T.DepthTexture(x, y, T.UnsignedShortType); d.format = T.DepthFormat; d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; shadow.map = new T.WebGLRenderTarget(x, y, { format: T.RedFormat, generateMipmaps: false }); shadow.map.depthTexture = d; renderer.initRenderTarget(shadow.map); shadow.camera.updateProjectionMatrix(); }
  const hidden = [], movers = () => scene.children.filter((o) => o.userData.mover);
  const only = (light, moving) => { const base = light.shadow.updateMatrices; light.shadow.updateMatrices = function (...a) { const m = movers(); for (const o of m) o.castShadow = moving; if (moving) for (const o of scene.children) if (o.visible && !o.userData.mover) { o.visible = false; hidden.push(o); } return base.apply(this, a); }; };
  only(sun, false); only(wide, false); only(live, true); // tartib muhim: live oxirida
  scene.onAfterRender = () => { while (hidden.length) hidden.pop().visible = true; };
  let busy = 0, stale = true, n = 0; const aim = (l, d) => { l.target.position.copy(focus.c); l.position.copy(uni.dir.value).multiplyScalar(d).add(focus.c); };
  scene.fog = new T.FogExp2('#cfe2ee', 0.0015);
  const uni = { top: { value: C('#3b7dc2') }, hor: { value: C('#cfe2ee') }, sunC: { value: C('#fff') }, dir: { value: new T.Vector3(0, 1, 0) }, cloud: { value: 0.3 }, night: { value: 0 }, t: { value: 0 } };
  const dome = new T.Mesh(new T.SphereGeometry(2300, 48, 24), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 top,hor,sunC,dir; uniform float cloud,night,t;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.; a*=.5; } return s; }
      void main(){ vec3 d=normalize(v); float y=max(d.y,0.); vec3 c=mix(hor,top,pow(y,.55));
        float s=max(dot(d,dir),0.); float q=acos(min(s,1.)); c+=sunC*(smoothstep(.0235,.0195,q)*(night>.9?1.2:8.)+(exp(-q*20.)*.75+exp(-q*6.)*.12)*(1.-cloud*.8)); // gardish va yumshoq shu'la
        vec2 p=d.xz/(d.y+.12)*1.4+t*.006; float f=smoothstep(1.02-cloud*.72,1.12-cloud*.45,fbm(p)*1.35)*smoothstep(.0,.14,d.y);
        vec3 cc=mix(hor*1.08,mix(vec3(1.),hor,.45)*mix(1.,.03,night),.55); c=mix(c,cc*(1.-.25*cloud*fbm(p+3.)),f*.88);
        if(night>.5&&d.y>.05){ vec2 g=floor(d.xz/(d.y+.4)*230.); c+=step(.9975,h(g))*(night-.5)*1.4*(1.-f); }
        gl_FragColor=vec4(c,1.); 
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })); dome.renderOrder = 2; /* osmon oxirida: faqat ochiq qolgan joyi hisoblanadi */ dome.frustumCulled = false; scene.add(dome);

  // muhit aksi (shisha va yoritish uchun)
  const pm = new T.PMREMGenerator(renderer), envScene = new T.Scene(), dome2 = new T.Mesh(dome.geometry, dome.material); envScene.add(dome2);
  const ground = new T.Mesh(new T.CircleGeometry(700, 32).rotateX(-Math.PI / 2).translate(0, -20, 0), new T.MeshBasicMaterial({ color: '#777' })); envScene.add(ground);
  let rt = null;

  // yog'in
  const N = 9000, A = 110, Hh = 60, base = new Float32Array(N * 3); for (let i = 0; i < N; i++) { base[i * 3] = (Math.random() - 0.5) * A; base[i * 3 + 1] = Math.random() * Hh; base[i * 3 + 2] = (Math.random() - 0.5) * A; }
  const rg = new T.BufferGeometry(), rp = new Float32Array(N * 6), rk = new Float32Array(N * 2); for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) { rp.set(base.subarray(i * 3, i * 3 + 3), i * 6 + j * 3); rk[i * 2 + j] = j; }
  rg.setAttribute('position', new T.BufferAttribute(rp, 3)); rg.setAttribute('k', new T.BufferAttribute(rk, 1));
  const pu = { t: { value: 0 }, c: { value: new T.Vector3() }, op: { value: 0 } };
  const wrap = `vec3 p=position; p.y-=t*SPD; p.x+=WX; p.z+=WZ; p.xz=mod(p.xz-c.xz+${A / 2}.,${A}.)-${A / 2}.+c.xz; float b=c.y-${Hh / 2}.; p.y=mod(p.y-b,${Hh}.)+b;`;
  const rain = new T.LineSegments(rg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...pu, op: { value: 0 } },
    vertexShader: `uniform float t; uniform vec3 c; attribute float k; varying float a; void main(){ ${wrap.replace('SPD', '26.').replace('WX', '0.').replace('WZ', '0.')} p.y+=k*.75; p.x+=k*.06; a=1.-k; if(p.y<0.) a=0.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: 'uniform float op; varying float a; void main(){ gl_FragColor=vec4(.8,.87,.93,.42*op*(.3+a*.7)); }' }));
  const sg = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(base, 3));
  const snow = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...pu, op: { value: 0 } },
    vertexShader: `uniform float t; uniform vec3 c; void main(){ ${wrap.replace('SPD', '2.2').replace('WX', 'sin(t*.7+position.z)*.8').replace('WZ', 'cos(t*.5+position.x)*.8')} vec4 m=viewMatrix*vec4(p,1.); gl_PointSize=clamp(130./-m.z,1.5,9.); gl_Position=projectionMatrix*m; }`,
    fragmentShader: 'uniform float op; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(1.,1.,1.,op*.9*smoothstep(.5,.2,d)); }' }));
  for (const m of [rain, snow]) { m.frustumCulled = false; scene.add(m); }

  const snowy = [M.grass, M.paving, M.roof, M.asphalt, ...townMats].map((m, i) => ({ m, c: m.color.clone(), map: m.map, k: [0, 0.8, 1, 0.35, 0.95, 0.35][i] }));
  const white = C('#f4f7fa');

  const calc = (time, wx) => {
    const a = TIMES[time], w = WEATHER[wx], g = C(time === 'night' ? '#1a2130' : time === 'evening' ? '#8d8a90' : '#aab4bb');
    return { az: a.az, el: a.el, i: a.i * w.dim, amb: a.amb * (1 + (a.night > 0.9 ? 0.4 : 3.6) * w.grey), night: Math.max(a.night, w.rain * 0.3), dark: a.night, exp: a.exp, cloud: w.cloud, fog: w.fog, rain: w.rain, snow: w.snow, sun: C(a.sun), top: C(a.top).lerp(g, w.grey), hor: C(a.hor).lerp(g.clone().multiplyScalar(1.12), w.grey) };
  };
  let time = 'day', wx = 'clear', cur = calc(time, wx), from = cur, k = 1, night = 0, clock = 0, frame = 0;
  const focus = { c: new T.Vector3(), r: 95 }, goal = { c: new T.Vector3(), r: 95, tight: false };

  function apply() {
    const az = T.MathUtils.degToRad(cur.az), el = T.MathUtils.degToRad(cur.el); uni.dir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    sun.color.copy(cur.sun); sun.intensity = cur.i; scene.environmentIntensity = cur.amb; // to'ldiruvchi chiroq yo'q: faqat quyosh va osmon
    uni.top.value.copy(cur.top); uni.hor.value.copy(cur.hor); uni.sunC.value.copy(cur.sun).multiplyScalar(Math.min(1, cur.i / 3)); setHaze(uni.dir.value, C('#000').copy(cur.sun).multiplyScalar(cur.dark > 0.9 ? 0 : 0.012 * cur.i)); uni.cloud.value = cur.cloud; uni.night.value = cur.dark;
    scene.fog.color.copy(cur.hor); scene.fog.density = cur.fog; renderer.toneMappingExposure = cur.exp; night = cur.night;
    setRoomNight(Math.max(0.06, night)); lampShade.emissiveIntensity = 1.1 * night; ceilLamp.emissiveIntensity = 0.85 * night; lampMat.emissiveIntensity = 6 * night; setLamps(night);
    for (const q of snowy) q.m.color.copy(q.c).lerp(white, q.k * cur.snow).multiplyScalar(q.m === M.paving || q.m === M.asphalt ? 1 - 0.3 * cur.rain : 1);
    snowU.value = cur.snow; townMats[0].vertexColors !== cur.snow <= 0.5 && ((townMats[0].vertexColors = cur.snow <= 0.5), (townMats[0].needsUpdate = true));
    M.asphalt.roughness = 0.95 - 0.6 * cur.rain; M.paving.roughness = 0.85 - 0.5 * cur.rain;
    ground.material.color.copy(cur.sun).multiplyScalar(0.14 * (cur.i * Math.sin(el)) / Math.PI).add(C('#000').copy(cur.hor).multiplyScalar(0.1));
  }
  function bake() { dome2.material = dome.material; const old = rt; const tm = renderer.toneMapping, sc = uni.sunC.value.clone(); const top = uni.top.value.clone(); uni.sunC.value.setScalar(0); const hor = uni.hor.value.clone(), grey = (c, k) => c.lerp(C('#000').setScalar(c.r * 0.3 + c.g * 0.5 + c.b * 0.2), k); grey(uni.top.value, cur.dark > 0.9 ? 0.2 : 0.82); grey(uni.hor.value, cur.dark > 0.9 ? 0 : 0.6); // oq balans: kamera soyadagi oqni ko'k emas, neytral ko'rsatadi
    /* quyosh nuri faqat soya tashlaydigan manbadan keladi */ renderer.toneMapping = T.NoToneMapping; rt = pm.fromScene(envScene, 0, 1, 3000); renderer.toneMapping = tm; uni.sunC.value.copy(sc); uni.top.value.copy(top); uni.hor.value.copy(hor); scene.environment = rt.texture;  old?.dispose(); }
  apply(); bake();

  return {
    wide, sun, every: false, seen: true, /* xonadan tashqari ko'rinadimi */ get sunny() { return cur.i > 1 && cur.night < 0.9; },
    get rays() { const on = (1 - cur.rain) * (cur.dark > 0.9 ? 0 : 1) * Math.min(1, cur.i / 2); return { k: 0.02 * on, star: 0.34 * on, c: cur.sun, d: uni.dir.value }; },
    get time() { return time; }, get weather() { return wx; }, get night() { return night; }, get horizon() { return cur.hor; }, get exposure() { return cur.exp; }, get outdoor() { return cur.rain < 0.5 && cur.dark < 0.9 ? 1 : 0; },
    set(t, w) { time = t ?? time; wx = w ?? wx; from = cur; k = 0; },
    /** Soyani diqqat markaziga qaratadi: xonadonda aniqroq soya. */
    focus(c, r, tight = false) { goal.c.copy(c); goal.r = r; goal.tight = tight; },
    /** Soya tashlaydigan narsa o'zgardi: sec soniya davomida qayta hisoblanadi, keyin yana saqlanadi. */
    touch(sec = 0, all = false) { stale = true; busy = Math.max(busy, clock + sec); if (all) wide.shadow.needsUpdate = true; },
    update(dt, cam, precip) {
      clock += dt; uni.t.value = clock; dome.position.copy(cam.position); dome.visible = this.seen;
      if (k < 1) {
        k = Math.min(1, k + dt / 1.8); const e = k * k * (3 - 2 * k), to = calc(time, wx), n = {};
        for (const p in to) n[p] = to[p].isColor ? from[p].clone().lerp(to[p], e) : mix(from[p], to[p], e); cur = n; apply();
        if (k === 1 || ++frame % 12 === 0) { bake(); wide.shadow.needsUpdate = true; }
      }
      if (focus.tight !== goal.tight || focus.r !== goal.r || !focus.c.equals(goal.c)) { focus.r = goal.r; focus.tight = goal.tight; focus.c.copy(goal.c); stale = true; for (const l of [sun, live]) { const s = l.shadow.camera; s.left = s.bottom = -focus.r; s.right = s.top = focus.r; /* xona ichida: chuqurlik oralig'i tor, shunda devor burchaklaridan quyosh sizib o'tmaydi */ l.shadow.bias = focus.tight ? -0.0001 : -0.0004; l.shadow.normalBias = focus.tight ? 0.015 : 0.04; s.near = focus.tight ? 230 : 1; s.far = focus.tight ? 380 : 700; s.updateProjectionMatrix(); } }
      aim(sun, 330); aim(live, 330); wide.position.copy(uni.dir.value).multiplyScalar(750).add(wide.target.position); if (clock < 0.5) wide.shadow.needsUpdate = true;
      const move = k < 1 || clock < busy; n++; if (move) stale = true;
      if (stale && (!move || n % 3 === 0)) { sun.shadow.needsUpdate = true; stale = move; }
      if (this.seen && (n % 2 === 0 || stale || this.every)) live.shadow.needsUpdate = true;
      for (const [m, v] of [[rain, cur.rain], [snow, cur.snow]]) { const u = m.material.uniforms, q = precip ? v : 0; u.op.value += (q - u.op.value) * Math.min(1, dt * 3); u.t.value = clock; u.c.value.copy(cam.position); m.visible = u.op.value > 0.02; }
    },
  };
}
