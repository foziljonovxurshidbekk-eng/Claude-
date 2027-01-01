// OPTIKA: fokus masofasi, obyektiv va diafragmadan haqiqiy linza formulasi bilan xiralik doirasi hisoblanadi (to'liq kadr, 36 × 24 mm sensor).
import * as T from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

/** Sensorning ishlatiladigan balandligi, mm. aspect: kadr eni / bo'yi. Uzun tomoni doim 36 mm. */
export const sensorH = (aspect) => (aspect >= 1 ? 36 / aspect : 36);
/** Kadrning vertikal ko'rish burchagi, gradus. */
export const fovOf = (mm, aspect) => (Math.atan(sensorH(aspect) / 2 / mm) * 360) / Math.PI;
/** Xiralik doirasi diametri, mm. mm: obyektiv, N: diafragma, s: fokus masofasi (m), d: narsa masofasi (m). */
export const blurMM = (mm, N, s, d) => { const S = Math.max(s * 1000, mm * 1.2), D = d * 1000; return ((mm * mm) / (N * (S - mm))) * Math.abs(D - S) / D; };

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const COC = `uniform highp sampler2D depth; uniform vec2 nf; uniform float focus, k, most;
  float dist(vec2 u){ float z=texture2D(depth,u).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
  float coc(float d){ return clamp(k*(d-focus)/max(d,.01),-most,most); } // kadr balandligi ulushida, old tomoni manfiy`;
export class LensPass extends Pass {
  constructor(camera, depth) {
    super(); this.enabled = this.active = false; this.camera = camera; this.depth = depth; this.mm = 35; this.N = 2.8; this.focus = 10; this.sensor = 24; this.fine = false;
    const rt = () => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false }); this.a = rt(); this.b = rt(); this.one = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
    const u = (this.u = { depth: { value: null }, nf: { value: new T.Vector2() }, focus: { value: 10 }, k: { value: 0 }, most: { value: 0.045 }, base: { value: null }, small: { value: null }, px: { value: new T.Vector2() }, asp: { value: 1 }, n: { value: 72 }, at: { value: new T.Vector2(0.5, 0.5) }, wide: { value: 0.018 } });
    const q = (f, o = {}) => new FullScreenQuad(new T.ShaderMaterial({ uniforms: u, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: f, ...o }));
    this.half = q(`varying vec2 vUv; uniform sampler2D base; uniform vec2 px; ${COC}
      void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=min(texture2D(base,vUv+(vec2(float(i&1),float(i>>1))-.5)*px*.5).rgb,vec3(14.)); gl_FragColor=vec4(c*.25,coc(dist(vUv))); }`);
    // doira bo'ylab yig'iladi: o'tkir narsa orqa fonga, orqa fon esa o'tkir narsa ustiga oqib chiqmaydi
    this.gather = q(`varying vec2 vUv; uniform sampler2D small; uniform vec2 px; uniform float asp, n, most;
      void main(){ vec4 c=texture2D(small,vUv); float me=abs(c.a), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831853, tot=1., front=0.; vec3 s=c.rgb;
        for(float i=0.;i<n;i++){ float r=sqrt((i+.5)/n)*most, a=i*2.39996323+j; vec2 o=vec2(cos(a),sin(a))*r; vec4 q=textureLod(small,vUv+o*vec2(1./asp,1.),0.);
          float z=abs(q.a); if(q.a>c.a) z=min(z,me*1.6); float w=smoothstep(r-px.y*1.5,r+px.y*1.5,z)/max(z*z*600.,.02); s+=q.rgb*w; tot+=w; if(q.a<0.) front+=step(r,-q.a)*smoothstep(px.y*.5,px.y*1.5,-q.a); }
        gl_FragColor=vec4(s/tot,clamp(front/n*3.,0.,1.)); }`);
    this.mix = q(`varying vec2 vUv; uniform sampler2D base, small; uniform vec2 px; ${COC}
      void main(){ vec4 c=texture2D(base,vUv), b=vec4(0.); for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) b+=texture2D(small,vUv+vec2(float(x),float(y))*px*.75)*(x==0?2.:1.)*(y==0?2.:1.); b/=16.;
        float own=smoothstep(px.y*.35,px.y*1.5,abs(coc(dist(vUv)))); gl_FragColor=vec4(mix(c.rgb,b.rgb,max(own,b.a)),c.a); }`);
    this.meter = q(`uniform vec2 at; uniform float wide; uniform highp sampler2D depth; uniform vec2 nf; uniform float asp; float dist(vec2 u){ float z=texture2D(depth,u).r; return nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); }
      void main(){ float d=1e4, c=dist(at); for(int i=0;i<8;i++){ float a=float(i)*.785398; d=min(d,dist(at+vec2(cos(a)/asp,sin(a))*wide)); } d=c>d*1.6&&c<900.?c:d; // markaz aniq bo'lsa shu, osmon bo'lsa yonidagi narsa
        float v=clamp(log2(clamp(d,.1,1000.)/.1)/13.3,0.,1.)*255.; gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.); }`);
    this.out = new Uint8Array(4);
  }
  setSize(w, h) { this.h = h; const W = Math.ceil(w / 2), H = Math.ceil(h / 2); this.a.setSize(W, H); this.b.setSize(W, H); this.u.px.value.set(1 / W, 1 / H); this.u.asp.value = w / h; }
  lens() { const c = this.camera, S = Math.max(this.focus * 1000, this.mm * 1.2); this.u.nf.value.set(c.near, c.far); this.u.depth.value = this.depth(); this.u.focus.value = this.focus; this.u.k.value = (this.mm * this.mm) / (this.N * (S - this.mm)) / this.sensor / 2; this.u.n.value = this.fine ? 160 : 72; this.u.most.value = Math.min(0.045, Math.max(this.u.k.value, this.near())); }
  /** Ko'zga ko'rinadigan xiralik bormi; bo'lmasa bosqich ishlamaydi va kadr to'liq o'tkir qoladi. */
  ready() { if (!this.active) return false; this.lens(); return this.u.most.value * this.h > 0.6; }
  near() { return blurMM(this.mm, this.N, this.focus, Math.max(0.3, this.focus * 0.25)) / this.sensor / 2; }
  /** Kadrdagi nuqtagacha masofa, metr (x, y: 0..1, y pastdan). Uzoq joy yoki osmon: 1000. */
  // fresh: o'lcham o'zgargach kamida bir kadr chizilgan. Undan oldin chuqurlik rasmi o'qilsa, u eski o'lchamda qotib qoladi va keyingi hamma kadr buziladi
  async range(renderer, x = 0.5, y = 0.5, wide = 0.018) { while (!this.fresh) await new Promise((r) => setTimeout(r, 16)); this.lens(); this.u.wide.value = wide; this.u.at.value.set(x, y); const old = renderer.getRenderTarget(); renderer.setRenderTarget(this.one); this.meter.render(renderer); renderer.setRenderTarget(old); const o = await renderer.readRenderTargetPixelsAsync(this.one, 0, 0, 1, 1, this.out); return 0.1 * 2 ** (((o[0] + o[1] / 255) / 255) * 13.3); }
  render(renderer, write, read) {
    this.lens(); const u = this.u, auto = renderer.autoClear; renderer.autoClear = false; u.base.value = read.texture; renderer.setRenderTarget(this.a); this.half.render(renderer);
    u.small.value = this.a.texture; renderer.setRenderTarget(this.b); this.gather.render(renderer); u.small.value = this.b.texture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer); renderer.autoClear = auto;
  }
}
