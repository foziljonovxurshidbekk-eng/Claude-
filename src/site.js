// HUDUD: Blender maketidan (tools/export_maket.py) — yo'l, kanal, maydonchalar, avtoturargoh, daraxtlar, mashinalar
import * as T from 'three';
import { watch } from './vision.js';
import { M, canvasTex } from './kit.js';
import { baked, flat, geo, faceted, load } from './tex.js';
import { buildTown } from './town.js';
import { buildForest } from './forest.js';
import { ground } from './nature.js';
import { buildRoad, roadTrees, roadLamps } from './road.js';
import { lightUp } from './light.js';
import { BLOCKS } from './data.js';
import { SHIFT, parkedCars, extraLines } from './parking.js';

const S = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: 0.85, ...o });
export const lampMat = S('#fff4dc', { emissive: '#ffd79a', emissiveIntensity: 0 });

const field = ground(0.16, ['.86', '.96', '.84']), water = S('#ffffff', { roughness: 0.2, envMapIntensity: 0.9 });
export const cityLit = field;
const wt = { value: 0 };
// Soy suvi: uch o'lchamdagi to'lqin teksturasi oqim bo'ylab siljiydi, qirg'oqda sayoz va ko'pikli, o'rtada chuqur
const suvN = { value: load('suv-n', { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }) };
water.onBeforeCompile = (sh) => {
  Object.assign(sh.uniforms, { wt, suvN }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform float wt; uniform sampler2D suvN; vec3 w1,w2,w3; float wBank;')
    .replace('#include <color_fragment>', `#include <color_fragment>
    { vec2 p=vW.xz, r=mat2(.8,.6,-.6,.8)*p; float bend=.9*sin(p.x*.11)+.5*sin(p.x*.31+2.);
      w1=texture2D(suvN,p/vec2(9.,4.2)-vec2(wt*.07,wt*.012)).xyz-.5; w2=texture2D(suvN,r/vec2(17.,11.)-vec2(wt*.04,-wt*.02)).xyz-.5; w3=texture2D(suvN,p/vec2(210.,46.)-vec2(wt*.007,0.)).xyz-.5;
      wBank=min(p.y-58.,88.-p.y)+bend*.35+w2.z*1.6; float deep=smoothstep(.2,8.,wBank), lum=1.+w3.z*.55+w2.z*.4+w1.z*.6;
      vec3 c=mix(vec3(.115,.150,.105),mix(vec3(.040,.082,.082),vec3(.024,.060,.068),smoothstep(-.25,.25,w3.z)),deep)*clamp(lum,.35,2.2);
      c+=vec3(.035,.05,.05)*smoothstep(.12,.34,w1.z*.75+w2.z*.35);                                                  // to'lqin qirrasi
      float foam=smoothstep(.9,.1,wBank)*smoothstep(-.02,.22,w1.z+w2.z*.5); c=mix(c,vec3(.42,.46,.44),foam*.6);     // qirg'oq ko'pigi
      diffuseColor.rgb*=c; }`)
    .replace('#include <roughnessmap_fragment>', `float roughnessFactor=mix(.2,.36,smoothstep(40.,330.,length(vViewPosition)));`)
    .replace('#include <normal_fragment_maps>', `{ vec2 s=(w1.xy*.42+mat2(.8,-.6,.6,.8)*w2.xy*.26)*mix(1.,.55,smoothstep(60.,330.,length(vViewPosition)))+w3.xy*.05; normal=normalize((viewMatrix*vec4(normalize(vec3(-s.x,1.,-s.y)),0.)).xyz); }`)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular*=.22/(.6+dot(reflectedLight.directSpecular,vec3(.333)));'); // quyosh aksi ko'zni qamashtirmaydi
};
const NAMES = {
  dala: field, maysa: M.grass, suv: water, kanal_beton: baked('kanal_beton', 12), yolak: M.paving, chok: flat('chok'), asfalt: M.asphalt, chiziq: M.line, bordyur: baked('bordyur', 4), panjara: flat('panjara', { metalness: 0.4 }), chiroq_ustun: flat('chiroq_ustun', { metalness: 0.4 }),
  ...Object.fromEntries(['jigar', 'sariq', 'qizil', 'yashil', 'pushti', 'kok', 'qum', 'firuza'].map((k) => [`rezina_${k}`, baked(`rezina_${k}`, 3)])),
  oyin_kok: flat('oyin_kok'), oyin_sariq: flat('oyin_sariq'), oyin_qizil: flat('oyin_qizil'), oriq_yogoch: baked('oriq_yogoch', 2), plafon_nur: lampMat,
};
const flatGeo = faceted;
export async function buildSite(scene) {
  const files = import.meta.glob('./maket/*.json', { import: 'default' }), load = (n) => files[`./maket/${n}.json`]();
  const names = ['site', 'daraxt', 'Chiroq', 'Oriq'];
  const D = Object.fromEntries(await Promise.all(names.map(async (n) => [n, await load(n)]))), root = new T.Group(); root.position.x = SHIFT; scene.add(root);
  for (const [k, v] of Object.entries(D.site.site)) {
    const mat = NAMES[k] ?? NAMES[k.replace(/\.\d+$/, '')]; if (!mat) { console.warn('material', k); continue; }
    const m = new T.Mesh(flatGeo(geo(v)), mat); m.receiveShadow = true; m.castShadow = /^(oyin|panjara|bordyur|oriq)/.test(k); root.add(m);
  }
  const base = new T.Mesh(new T.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), field); base.position.y = -3; base.renderOrder = -0.5; root.add(base);
  const hillMat = new T.MeshBasicMaterial({ color: '#a9bccb', fog: false }), hills = new T.Group(); for (const v of Object.values(D.site.hills)) hills.add(new T.Mesh(geo(v), hillMat)); hills.scale.set(0.24, 0.2, 0.24); scene.add(hills);

  // Takrorlanadigan narsalar: har qismi bitta buyruqda, ko'rinmagan donasi chizilmaydi
  const o = new T.Object3D();
  const place = (list, ps) => {
    for (const [g, mat] of ps) { const m = new T.InstancedMesh(g, mat, list.length); list.forEach(([x, y, z, a, k], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = m.receiveShadow = true; watch(m); root.add(m); }
  };
  const inst = D.site.inst; buildRoad(scene); for (const [x, z, n, k] of roadTrees()) inst[`Daraxt${n}`].push([x - SHIFT, 0.1, z, x * 2.1, k]); for (const [x, z, a] of roadLamps()) inst.Chiroq.push([x - SHIFT, 0.13, z, a, 1.25]);
  await lightUp([0, 1, 2, 3].flatMap((n) => inst[`Daraxt${n}`].map(([x, , z, , k]) => [x + SHIFT, z, 2.4 * k, 6.6 * k])), [...inst.Chiroq.map(([x, , z, a]) => [x + SHIFT + Math.cos(a) * 0.9, 4.2, z - Math.sin(a) * 0.9, z < -20 ? 100 : 80]), ...BLOCKS.flatMap((b) => [-20, -12, -4, 4, 12, 20].map((x) => [b.x + x, 2.4, -8.6, 5]))]);
  const parts = (d) => Object.entries(d).map(([k, v]) => [flatGeo(geo(v)), NAMES[k]]);
  const town = await buildTown(scene), forest = buildForest(scene, D.daraxt), here = (l) => l.map(([x, ...r]) => [x + SHIFT, ...r]);
  for (const n of [0, 1, 2, 3]) { forest.add(`Daraxt${n}`, here(inst[`Daraxt${n}`])); forest.add(`Daraxt${n}`, town.trees.filter((t) => t[0] === `Daraxt${n}`).map(([, x, z, k], i) => [x, 0, z, (i * 2.4) % 6.28, k]), true); }
  forest.add('Terak', here(town.terak)); forest.add('Buta', here(inst.Buta)); forest.build(); place(inst.Chiroq, parts(D.Chiroq)); place(inst.Oriq, parts(D.Oriq));
  // Parkovka: mashinalar faqat chiziqlar ichida, yetishmagan chiziqlar qo'shiladi
  const parked = parkedCars(), lines = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(extraLines().flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flatMap(([x, y]) => [x, 0.015, -y])), 3));
  const lineMesh = new T.Mesh(flatGeo(lines.setIndex([...Array(lines.attributes.position.count).keys()])), NAMES.chiziq); lineMesh.receiveShadow = true; root.add(lineMesh);

  // Chiroq ostidagi yorug'lik dog'i (tunda)
  const glow = canvasTex(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, '#fff'); r.addColorStop(0.4, '#777'); r.addColorStop(1, '#000'); g.fillStyle = r; g.fillRect(0, 0, s, s); }, 1);
  const pool = new T.MeshBasicMaterial({ map: glow, color: '#ffc27a', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false });
  const pools = new T.InstancedMesh(new T.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), pool, inst.Chiroq.length); inst.Chiroq.forEach(([x, , z, a], i) => { o.position.set(x + Math.cos(a) * 0.7, 0.24, z - Math.sin(a) * 0.7); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); pools.setMatrixAt(i, o.matrix); }); pools.frustumCulled = false; root.add(pools);

  // Chiroq nuri: fonar ostida ko'rinib turadigan nur. Chetida chiziq yo'q: o'rtasi zich, yonga va pastga asta so'nadi
  const beam = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.FrontSide, uniforms: { k: { value: 0 } },
    vertexShader: 'varying vec3 q,l,e; varying float y; void main(){ y=uv.y; q=vec3(position.x-.64,0.,position.z); vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.); e=-p.xyz; l=e*(mat3(modelViewMatrix)*mat3(instanceMatrix)); gl_Position=projectionMatrix*p; }',
    fragmentShader: 'varying vec3 q,l,e; varying float y; uniform float k; void main(){ vec3 n=normalize(vec3(0.,.64,0.)+normalize(q+vec3(1e-5,0.,0.))); float a=abs(dot(n,normalize(l))); a=smoothstep(.0,1.,a); a=pow(a,3.); gl_FragColor=vec4(vec3(1.,.74,.42)*k*a*(y*y*y*.85+.16*y*smoothstep(0.,.45,y))*smoothstep(7.,18.,length(e))*exp(-length(e)/170.),1.); }' });
  const cone = new T.CylinderGeometry(0.16, 3.1, 4.6, 40, 1, true).translate(0.64, 2.36, 0), beams = new T.InstancedMesh(cone, beam, inst.Chiroq.length); inst.Chiroq.forEach(([x, y, z, a, k], i) => { o.position.set(x, y, z); o.rotation.set(0, a, 0); o.scale.setScalar(k); o.updateMatrix(); beams.setMatrixAt(i, o.matrix); }); watch(beams); beams.visible = false; root.add(beams);

  return {
    parked, forest, detail: 1, // sekin videokartada kamayadi: qalin barglar faqat yaqinda chiziladi
    update(dt, cam, night, hor) {
      wt.value += dt; town.setNight(night); pool.opacity = 0.05 * night; pools.visible = beams.visible = night > 0.02; beam.uniforms.k.value = 0.55 * night; hillMat.color.copy(hor).multiplyScalar(0.93);
      forest.update(cam, this.detail);
    },
  };
}
