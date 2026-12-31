// O'RMON: har daraxtning to'rt nusxasi bor. Yaqinda to'liq, uzoqlashgan sari soddaroq, eng uzoqda daraxt surati tushirilgan bitta qog'oz (2 ta uchburchak).
// Har kadrda faqat kameraga tushgan daraxtlar chiziladi; nusxalar bir-biriga nuqtama-nuqta, sezdirmay almashadi.
import * as T from 'three';
import { plant, leafMat, LEAF, OF, leafTex, bark, bt, snowU, NOISE } from './nature.js';
import { sunDir } from './light.js';

const KIND = ['Daraxt0', 'Daraxt1', 'Daraxt2', 'Daraxt3', 'Terak', 'Buta'];
const STEPS = { tree: [[1, 1.05], [3, 1.6], [9, 2.5]], Terak: [[1, 1.1], [4, 1.9], [13, 3.1]], Buta: [[4, 1.5], [10, 2.1], [26, 3.1]] };
const AT = { tree: [18, 48, 92], Terak: [28, 60, 105], Buta: [14, 32, 58] }, BAND = 0.045, CELL = 256, VIEWS = [0, 20, 40, 62, 86];
const eye = { value: new T.Vector3() }, DITHER = 'float dz=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));';

/** Masofaga qarab ochilib-yopiladi: [a, b] oralig'idan tashqarida ko'rinmaydi, chegarada qo'shni nusxa bilan aynan to'ldirishadi. */
function ranged(m, a, b) {
  const r = { value: new T.Vector2(a, b) }, base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s) => {
    base(s); Object.assign(s.uniforms, { eye, rng: r });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 eye; varying float vD;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=distance(eye,instanceMatrix[3].xyz);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 rng; varying float vD;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n{ ${DITHER} float w=${BAND}; if(rng.x>0.&&dz>=(vD/rng.x-1.+w)/(2.*w)) discard; if(dz<(vD/rng.y-1.+w)/(2.*w)) discard; }`);
  };
  m.customProgramCacheKey = () => key + 'ranged'; m.userData.range = r.value; return m;
}

export function buildForest(scene, D) {
  const kinds = KIND.map((name, s) => {
    const set = name.startsWith('Daraxt') ? 'tree' : name, at = AT[set], q = D[name].barg, h = q.lo[1] + q.s[1], w = Math.max(...[0, 2].flatMap((a) => [Math.abs(q.lo[a]), Math.abs(q.lo[a] + q.s[a])])), lv = plant(D, name, STEPS[set]);
    const E = Math.max(...VIEWS.map((v) => { const e = T.MathUtils.degToRad(v); return (h / 2) * Math.cos(e) + w * Math.sin(e); }), w) * 1.04;
    return { s, name, at, h, w, E, lv, list: [], far: [], lod: null };
  });
  const root = new T.Group(); scene.add(root); let ready = false, total = 0;

  // --- eng uzoqdagi "qog'oz": har tur beshta balandlikdan suratga olingan
  const target = () => { const t = new T.WebGLRenderTarget(CELL * VIEWS.length, CELL * KIND.length, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, depthBuffer: true }); t.texture.anisotropy = 4; return t; };
  const rgb = target(), nrm = target(), shot = (map, color, cut) => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { map: { value: map }, color: { value: new T.Color(color) }, mode: { value: 0 }, mid: { value: new T.Vector3() } },
    vertexShader: 'varying vec2 u; varying vec3 n,p; uniform vec3 mid; void main(){ u=uv; n=normalMatrix*normal; p=(position-mid.x*vec3(0.,1.,0.))/vec3(mid.y,mid.z,mid.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 u; varying vec3 n,p; uniform sampler2D map; uniform vec3 color; uniform float mode; void main(){ vec4 c=texture2D(map,u); ${cut ? 'if(c.a<.38) discard;' : ''} vec3 k=c.rgb*color*mix(.6,1.08,smoothstep(.25,1.,length(p))); gl_FragColor=vec4(mode<.5?sqrt(k):normalize(n)*.5+.5,1.); }` });
  function snap(renderer) {
    if (ready || !LEAF.every(([n]) => leafTex(n).image?.width) || !bt.image?.width) return ready;
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 100), sc = new T.Scene(), old = renderer.getRenderTarget(), c0 = renderer.getClearColor(new T.Color()), a0 = renderer.getClearAlpha(), auto = renderer.autoClear, sh = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.autoClear = false;
    const jobs = kinds.map((k) => { const g = new T.Group(); for (const [geo, m] of k.lv[0]) { const leaf = m.alphaTest > 0, x = new T.Mesh(geo, shot(m.map, leaf ? m.color : '#ffffff', leaf)); x.material.uniforms.mid.value.set(k.h * 0.55, k.w, k.h * 0.45); g.add(x); } return g; });
    [rgb, nrm].forEach((rt, mode) => {
      rt.scissorTest = false; rt.viewport.set(0, 0, rt.width, rt.height); renderer.setRenderTarget(rt); renderer.setClearColor(mode ? '#8080ff' : '#5a6b35', 0); renderer.clear();
      kinds.forEach((k, row) => VIEWS.forEach((v, col) => {
        const e = T.MathUtils.degToRad(v); sc.clear(); sc.add(jobs[row]); jobs[row].children.forEach((m) => { m.material.uniforms.mode.value = mode; });
        cam.left = cam.bottom = -k.E; cam.right = cam.top = k.E; cam.updateProjectionMatrix(); cam.position.set(0, k.h / 2 + Math.sin(e) * 40, Math.cos(e) * 40); cam.lookAt(0, k.h / 2, 0); rt.viewport.set(col * CELL, row * CELL, CELL, CELL); renderer.setRenderTarget(rt); renderer.render(sc, cam);
      }));
      rt.viewport.set(0, 0, rt.width, rt.height);
    });
    renderer.setRenderTarget(old); renderer.setClearColor(c0, a0); renderer.autoClear = auto; renderer.shadowMap.enabled = sh; return (ready = true);
  }
  let paper = null, pA, pB;
  function makePaper() {
    const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(2, 2); g.setIndex(q.index); for (const n of ['position', 'normal', 'uv']) g.setAttribute(n, q.attributes[n]);
    pA = new T.InstancedBufferAttribute(new Float32Array(total * 4), 4).setUsage(T.DynamicDrawUsage); pB = new T.InstancedBufferAttribute(new Float32Array(total * 3), 3).setUsage(T.DynamicDrawUsage); g.setAttribute('pA', pA); g.setAttribute('pB', pB);
    const m = new T.MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.85 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { eye, rgbT: { value: rgb.texture }, nrmT: { value: nrm.texture }, sunD: { value: sunDir }, snowU });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pA; attribute vec3 pB; uniform vec3 eye; uniform vec4 sunD; varying vec2 vC; varying vec3 bR,bU,bD,vW; varying float vD,vR;')
        .replace('#include <begin_vertex>', `vec3 dv=normalize(eye-pA.xyz), rt=normalize(vec3(dv.z,0.,-dv.x)+vec3(1e-5,0.,0.)), upv=cross(dv,rt); float flip=pB.y>.5?-1.:1.;
          float el=degrees(asin(clamp(dv.y,0.,1.)))+(fract(pB.y*7.)-.5)*16., f=el<10.?0.:el<30.?1.:el<51.?2.:el<74.?3.:4.;
          vec3 transformed=pA.xyz+(rt*position.x+upv*position.y)*pA.w; vC=(vec2(f,pB.x)+.5+vec2(position.x*flip,position.y)*.495)/vec2(${VIEWS.length}.,${KIND.length}.); bR=rt*flip; bU=upv; bD=dv; vW=pA.xyz; vR=pB.z; vD=distance(eye,pA.xyz)/pB.z;`)
        .replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition.xyz+=sunD.xyz*pA.w*1.15;\n#endif\n#include <shadowmap_vertex>'); // o'z soyasida qolmaydi, lekin uy soyasini ko'radi
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D rgbT,nrmT; uniform float snowU; varying vec2 vC; varying vec3 bR,bU,bD,vW; varying float vD;\n${NOISE}`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nvec4 pc=texture2D(rgbT,vC); { vec2 q=fwidth(vC)*vec2(${CELL * VIEWS.length}.,${CELL * KIND.length}.); if(pc.a*(1.+max(0.,log2(max(q.x,q.y)))*.3)<.42) discard; ${DITHER} if(dz>=(vD-1.+${BAND})/${2 * BAND}) discard; }`)
        .replace('#include <color_fragment>', 'pc.rgb/=max(pc.a,.4); { float v=nn(vW.xz*.11+4.)+.35*nn(vW.xz*1.3); diffuseColor.rgb=pc.rgb*pc.rgb*mix(vec3(.92,.96,.78),vec3(1.18,1.1,.88),v/1.35); }')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n{ vec4 nt=texture2D(nrmT,vC); vec3 q=nt.xyz/max(nt.a,.05)*2.-1.; vec3 wq=normalize(bR*q.x+bU*q.y+bD*q.z); normal=normalize((viewMatrix*vec4(wq,0.)).xyz); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.93),snowU*smoothstep(-.1,.6,wq.y)*.85); }');
    };
    paper = new T.Mesh(g, m); paper.frustumCulled = false; paper.receiveShadow = true; paper.name = "qog'oz"; root.add(paper);
  }

  const o = new T.Object3D(), fr = new T.Frustum(), pm = new T.Matrix4(), ball = new T.Sphere(), last = new Float32Array(17);
  return {
    /** list: [x, y, z, burilish, o'lcham] dunyo koordinatasida. far: mahalla daraxti, soyasi yengilroq. */
    add(kind, list, far = false) { const k = kinds[KIND.indexOf(kind)]; for (const [x, y, z, a, s] of list) { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(s); o.updateMatrix(); const t = { m: o.matrix.toArray(), x, y: y + (k.h / 2) * s, z, r: Math.hypot(k.h / 2, k.w) * s, s, id: Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1, far }; k.list.push(t); } },
    build() {
      for (const k of kinds) {
        total += k.list.length; if (!k.list.length) continue; const near = Math.min(k.list.length, 700);
        k.lod = k.lv.map((ps, i) => ps.map(([g, m]) => { const x = new T.InstancedMesh(g, ranged(m.alphaTest > 0 ? leafMat(...LEAF[OF[k.name]]) : bark.clone(), i ? k.at[i - 1] : 0, k.at[i]), near); x.instanceMatrix.setUsage(T.DynamicDrawUsage); x.count = 0; x.frustumCulled = false; x.receiveShadow = true; x.castShadow = false; root.add(x); return x; }));
        // Soya: saqlanadigan xaritaga faqat yorug'lik o'zgarganda tushadi, shuning uchun kamera ortidagi daraxt ham soya beradi
        const cells = new Map(); for (const t of k.list) { const c = `${t.far}${Math.floor(t.x / 130)},${Math.floor(t.z / 130)}`; if (!cells.has(c)) cells.set(c, []); cells.get(c).push(t); }
        const light = plant(D, k.name, [k.name === 'Buta' ? [70, 5] : k.name === 'Terak' ? [90, 7] : [170, 9]])[0].filter(([, m]) => m.alphaTest > 0), full = k.lv[2], shade = new Map();
        for (const c of cells.values()) for (const [g, m] of c[0].far ? light : full) { if (!shade.has(m)) shade.set(m, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide, map: m.map, alphaTest: m.alphaTest })); const x = new T.InstancedMesh(g, shade.get(m), c.length); c.forEach((t, i) => { x.instanceMatrix.array.set(t.m, i * 16); }); x.computeBoundingSphere(); x.castShadow = true; x.onBeforeShadow = () => { x.count = c.length; }; x.onBeforeRender = () => { x.count = 0; }; root.add(x); }
      }
      makePaper();
    },
    snap, get ready() { return ready; }, stats: { yaqin: 0, "qog'oz": 0, jami: 0 },
    /** detail < 1: sekin videokartada sodda nusxalar yaqinroqda boshlanadi. */
    update(cam, detail = 1) {
      cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); let same = last[16] === detail + (ready ? 10 : 0); for (let i = 0; i < 16; i++) if (Math.abs(last[i] - pm.elements[i]) > 1e-5 * (1 + Math.abs(pm.elements[i]))) { same = false; break; } if (same) return;
      last.set(pm.elements); last[16] = detail + (ready ? 10 : 0); fr.setFromProjectionMatrix(pm); eye.value.setFromMatrixPosition(cam.matrixWorld); const e = eye.value; let p = 0, solid = 0;
      for (const k of kinds) {
        if (!k.lod) continue; const n = [0, 0, 0], at = k.at.map((v) => v * detail), max = k.lod[0][0].instanceMatrix.count;
        k.lod.forEach((ps, i) => ps.forEach((x) => x.material.userData.range.set(i ? at[i - 1] : 0, at[i])));
        for (const t of k.list) {
          ball.center.set(t.x, t.y, t.z); ball.radius = t.r; if (!fr.intersectsSphere(ball)) continue;
          const d = Math.hypot(e.x - t.m[12], e.y - t.m[13], e.z - t.m[14]); let i = d < at[0] ? 0 : d < at[1] ? 1 : d < at[2] ? 2 : 3;
          const put = (j) => { if (j === 3) { if (ready) { const E = k.E * t.s; pA.array.set([t.x, t.y, t.z, E], p * 4); pB.array.set([k.s, t.id, at[2]], p++ * 3); } } else if (n[j] < max) { for (const x of k.lod[j]) x.instanceMatrix.array.set(t.m, n[j] * 16); n[j]++; } };
          put(i); if (i < 3 && d > at[i] * (1 - BAND)) put(i + 1); if (i > 0 && d < at[i - 1] * (1 + BAND)) put(i - 1);
        }
        k.lod.forEach((ps, i) => ps.forEach((x) => { x.count = n[i]; x.visible = n[i] > 0; x.instanceMatrix.clearUpdateRanges(); x.instanceMatrix.addUpdateRange(0, n[i] * 16); x.instanceMatrix.needsUpdate = true; })); solid += n[0] + n[1] + n[2];
      }
      paper.geometry.instanceCount = p; paper.visible = p > 0; for (const [a, s] of [[pA, 4], [pB, 3]]) { a.clearUpdateRanges(); a.addUpdateRange(0, p * s); a.needsUpdate = true; }
      Object.assign(this.stats, { yaqin: solid, "qog'oz": p, jami: total });
    },
  };
}
