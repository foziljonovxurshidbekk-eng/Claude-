// TABIAT: barg, po'stloq va yer — real suratlardan (ez-tree, MIT). Daraxt shaklini tools/daraxt.mjs tayyorlaydi
import * as T from 'three';
import { load, geo, bytes } from './tex.js';
import { sunDir } from './light.js';

export const snowU = { value: 0 };
export const NOISE = `float nh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float nn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(nh(i),nh(i+vec2(1,0)),f.x),mix(nh(i+vec2(0,1)),nh(i+vec2(1,1)),f.x),f.y); }
float nf(vec2 p){ return nn(p)*.5+nn(p*2.1+3.)*.27+nn(p*4.3+9.)*.15+nn(p*8.7+1.)*.08; }`;
/** Material shaderiga dunyo koordinatasi (vW) va shovqin qo'shadi. body: diffuseColor ustida ishlaydi. */
export function patch(m, body, uniforms = {}, extra = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, { snowU });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
      vec4 wq=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      wq=instanceMatrix*wq;
      #endif
      vW=(modelMatrix*wq).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float snowU; ${extra}\n${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => body + extra; return m;
}

// --- barglar
/** Barg yaltiramaydi: quyoshga qarab turganda oqarib ketmaydi. O'rniga nur bargdan o'tib, o'z yashilida biroz yorishadi; juda yorug' joyi rangini yo'qotmaydi. */
export const leafLight = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', `#include <lights_physical_pars_fragment>
    float leafThin = 1.; // 1: toj cheti, nur o'tadi; 0: qalin joyi
    void RE_Direct_Leaf(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 cn, const in PhysicalMaterial m, inout ReflectedLight r) {
      RE_Direct_Physical(l, p, n, v, cn, m, r);
      float nl = dot(n, l.direction), ph = pow(max(dot(-v, l.direction), 0.), 4.); // orqadan tushgan quyosh bargdan o'tib, uni sarg'ish yashil qilib yoritadi
      r.directDiffuse += l.color * m.diffuseColor * vec3(1.45, 1.4, .42) * (clamp(.45 - nl, 0., 1.) * (.13 + .2 * ph)) * leafThin * (1. - snowU);
    }
    #undef RE_Direct
    #define RE_Direct RE_Direct_Leaf`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
    { float dry=1.-snowU; reflectedLight.directSpecular*=.04; reflectedLight.indirectDiffuse*=mix(1.,1.7,dry); reflectedLight.indirectSpecular*=mix(.5,.12,dry);
      #ifdef USE_FOG
      reflectedLight.directDiffuse*=1.+vec3(.34,.3,.12)*dry*pow(max(dot(normalize(vFogW),hazeS.xyz),0.),3.);
      #endif
      float l=dot(reflectedLight.directDiffuse,vec3(.25,.65,.1)); reflectedLight.directDiffuse*=mix(1.,1./(1.+max(0.,l-.16)*2.2),dry); }`); };
const texs = {}; export const leafTex = (name) => (texs[name] ??= load(name, { colorSpace: T.SRGBColorSpace }));
export const leafMat = (name, color) => {
  const m = new T.MeshStandardMaterial({ defines: { STANDARD: '', OUTSIDE: '' }, map: leafTex(name), color, roughness: 0.95, side: T.DoubleSide, shadowSide: T.DoubleSide, alphaTest: 0.38, envMapIntensity: 0.85 });
  // uzoqda barglar yo'qolib ketmasin: kichik mip'da shaffoflik kuchaytiriladi. Har daraxt rangi biroz farq qiladi. Qor ustki yuzaga tushadi
  patch(m, `{ vec2 q=fwidth(vMapUv)*512.; diffuseColor.a*=1.+max(0.,log2(max(q.x,q.y)))*.32; float v=nn(vW.xz*.11+4.)+.35*nn(vW.xz*1.3); diffuseColor.rgb*=mix(vec3(.92,.96,.78),vec3(1.18,1.1,.88),v/1.35); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.89,.93),snowU*smoothstep(.25,.7,nn(vW.xz*3.+vW.y*2.))*.85); }`);
  // Normal doim tojdan tashqariga qaraydi: orqasi ko'ringan barg teskari ag'darilib qorayib qolmaydi
  const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.uniforms.sunD = { value: sunDir };
    // Har barg tutami o'zicha qiyshaygan, rangi va toj ichidagi chuqurligi har xil: quyosh oralab o'tadi, toj yassi dog' bo'lib qolmaydi
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 sunD; varying float vLeaf;\nfloat lh(float n){ return fract(sin(n*12.9898)*43758.5453); }')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat lk=float(gl_VertexID/4); vLeaf=lh(lk+3.1); objectNormal=normalize(objectNormal+(vec3(lh(lk),lh(lk+.37),lh(lk+.71))-.5)*1.1);')
      .replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nworldPosition.xyz+=sunD.xyz*(.1+2.3*vLeaf*vLeaf);\n#endif\n#include <shadowmap_vertex>');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLeaf;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=mix(vec3(.74,.8,.8),vec3(1.24,1.18,1.02),vLeaf);'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal*=faceDirection;'); leafLight(s); };
  return m;
};
export const LEAF = [['barg_ash', '#b3b8a6'], ['barg_oak', '#a3ad9a'], ['barg_terak', '#a9b3a0'], ['barg_ash', '#8f9c88']];
export const leafMats = LEAF.map((q) => leafMat(...q));
export const OF = { Daraxt0: 0, Daraxt1: 1, Daraxt2: 0, Daraxt3: 1, Terak: 2, Buta: 3 };
export const bt = load('postloq-c', { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }); bt.repeat.set(1.6, 0.7);
export const bark = new T.MeshStandardMaterial({ defines: { STANDARD: '', OUTSIDE: '' }, map: bt, roughness: 1 });

/** Barg to'plamlaridan har step-chisini oladi, hajm yo'qolmasligi uchun kattalashtiradi. Normal toj markazidan tashqariga: yumshoq soya. */
function cards(q, step, grow) {
  const { lo, s } = q, raw = new Uint16Array(bytes(q.p)), n = raw.length / 12, at = (i) => lo[i % 3] + (raw[i] / 65535) * s[i % 3], P = [], N = [], U = [], I = [], c = [lo[0] + s[0] / 2, lo[1] + s[1] * 0.42, lo[2] + s[2] / 2], v = new T.Vector3();
  for (let k = 0, z = 0; k * step < n; k++) {
    const j = Math.min(n - 1, Math.floor(k * step + ((k * 7) % 5) * 0.2 * step)), m = [0, 1, 2].map((a) => (at(j * 12 + a) + at(j * 12 + 3 + a) + at(j * 12 + 6 + a) + at(j * 12 + 9 + a)) / 4);
    for (let i = 0; i < 12; i++) P.push(m[i % 3] + (at(j * 12 + i) - m[i % 3]) * grow);
    for (let i = 0; i < 4; i++) { const p = P.slice(-12 + i * 3, i === 3 ? undefined : -9 + i * 3); v.set((p[0] - c[0]) / s[0], (p[1] - c[1]) / s[1] + 0.22, (p[2] - c[2]) / s[2]).normalize(); N.push(v.x, v.y, v.z); }
    U.push(0, 1, 0, 0, 1, 0, 1, 1); I.push(z, z + 1, z + 2, z, z + 2, z + 3); z += 4;
  }
  return new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(P, 3)).setAttribute('normal', new T.Float32BufferAttribute(N, 3)).setAttribute('uv', new T.Float32BufferAttribute(U, 2)).setIndex(I);
}
function wood(q, count) {
  const g = geo(q); g.setIndex(new T.BufferAttribute(g.index.array.slice(0, count), 1)); g.computeVertexNormals(); const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (Math.atan2(p.getZ(i), p.getX(i)) / Math.PI) * 0.5 + p.getX(i); uv[i * 2 + 1] = p.getY(i); } return g.setAttribute('uv', new T.BufferAttribute(uv, 2));
}
/** Uch-to'rt zichlikdagi nusxa: [[geo, material], ...] ro'yxatlari, yaqindan uzoqqa. */
export function plant(D, name, steps) {
  const d = D[name], leaf = leafMats[OF[name]], w = d.tana ? [[wood(d.tana, d.yaqin), bark], [wood(d.tana, d.uzoq), bark]] : null;
  const h = d.barg.lo[1] + d.barg.s[1] * 0.45, stick = [new T.CylinderGeometry(0.07, 0.15, h, 5, 1, true).translate(0, h / 2, 0), bark]; // uzoqda shox-shabba ko'rinmaydi: oddiy tana (10 ta uchburchak)
  return steps.map(([step, grow], i) => [...(w && !(i === steps.length - 1 && name === 'Terak') ? [i === steps.length - 1 ? stick : w[i ? 1 : 0]] : []), [cards(d.barg, step, grow), leaf]]);
}

// --- yer: o't va tuproq aralashmasi, takror ko'rinmasligi uchun ikki o'lchamda va yirik dog'lar bilan
const rep = (n) => load(n, { colorSpace: T.SRGBColorSpace, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping }), ot = { value: rep('ot-c') }, tuproq = { value: rep('tuproq-c') };
/** soil: tuproq ulushi (0..1), tint: umumiy rang. */
export const ground = (soil, tint, o = {}) => patch(new T.MeshStandardMaterial({ color: '#ffffff', roughness: 1, envMapIntensity: 0.6, ...o }), `{
  vec2 p=vW.xz, r=mat2(.83,.56,-.56,.83)*p; float far=smoothstep(40.,260.,length(vViewPosition));
  vec3 g=mix(texture2D(ot,p/3.1).rgb,texture2D(ot,r/11.7).rgb,.35+.4*far)*vec3(1.17,1.55,1.32), d=mix(texture2D(tuproq,p/4.3).rgb,texture2D(tuproq,r/17.).rgb,.4)*vec3(3.1,4.05,3.8);
  float a=nf(p*.021), b=nf(p*.13+20.), k=smoothstep(.0,.16,a*.62+b*.38-(1.-${soil.toFixed(3)})*.78);
  g=mix(g,g*vec3(1.16,1.05,.88),smoothstep(.42,.7,nf(p*.045+50.)));            // qurigan o't
  vec3 c=mix(g,d,k)*(.8+.42*nf(p*.0075+7.))*vec3(${tint.join(',')});
  diffuseColor.rgb*=mix(c,vec3(.84,.87,.91),snowU*.94); }`, { ot, tuproq }, 'uniform sampler2D ot,tuproq;');
