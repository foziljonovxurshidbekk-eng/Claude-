// QUYOSH NURLARI. Ikki qismdan: 1) havodagi nur ustunlari — soya xaritasidan: uy, daraxt yoki deraza orasidan o'tgan nur ko'rinadi;
// 2) quyosh atrofida tarqaladigan aniq nurlar — quyosh kadrda bo'lsa, barg va bino qirralari ularni kesadi.
import * as T from 'three';
import { ROOM } from './light.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }', DIV = 2;
export class RaysPass extends Pass {
  constructor(camera, depth, env) {
    super(); this.div = DIV; this.camera = camera; this.depth = depth; this.env = env; this.room = false; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.u = { depth: { value: null }, shadow: { value: null }, inv: { value: new T.Matrix4() }, sm: { value: null }, eye: { value: new T.Vector3() }, sun: { value: new T.Vector3() }, col: { value: new T.Color() }, k: { value: 0 }, room: { value: 0 }, sp: { value: new T.Vector3() }, asp: { value: 1 }, box: { value: ROOM } };
    this.march = new FullScreenQuad(new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
      varying vec2 vUv; uniform highp sampler2D depth; uniform highp sampler2DShadow shadow; uniform mat4 inv, sm; uniform vec3 eye, sun, col, sp; uniform float k, room, asp; uniform vec4 box;
      float h1(float x){ return fract(sin(x*91.7)*4375.5); } float n1(float x){ float i=floor(x), f=fract(x); return mix(h1(i),h1(i+1.),f*f*(3.-2.*f)); }
      void main(){
        float z=texture2D(depth,vUv).r; vec4 h=inv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 p=h.xyz/h.w, d=p-eye, e=vec3(0.); float L=length(d); d/=L; float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), m=dot(d,sun);
        if(k>0.){ float a=0., b=min(L,room>.5?14.:260.); const float TOP=60.; if(abs(d.y)>1e-4){ float t=(TOP-eye.y)/d.y; if(eye.y>TOP) a=d.y<0.?t:b; else if(d.y>0.) b=min(b,t); }
          float lit=0., all=1e-3; if(a<b) for(int i=0;i<32;i++){ float u0=float(i)/32., u1=float(i+1)/32.; u0*=u0; u1*=u1; float ds=(u1-u0)*(b-a), t=a+mix(u0,u1,j)*(b-a); vec3 q=eye+d*t, c=(sm*vec4(q,1.)).xyz;
            float v=c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.?texture(shadow,vec3(c.xy,c.z-.0006)):1., w=room>.5?ds*step(box.x,q.x)*step(box.y,q.z)*step(q.x,box.z)*step(q.z,box.w):exp(-max(q.y,0.)/16.)*exp(-t/120.)*ds; lit+=v*w; all+=w; }
          float f=lit/all;
          if(room>.5) e+=col*min(.3,lit*.08*(.35+.65*pow(max(m,0.),3.)+.25));                    // deraza nuri xonada: faqat quyosh tushgan ustun
          else { float cut=smoothstep(.12,.95,f), ph=.05+.95*pow(max(m,0.),6.); e+=col*(1.-exp(-k*all*ph))*f*cut*.16; } } // to'siq soyasi aniq ajraladi, umumiy tuman yo'q
        if(sp.z>0.){ vec2 q=(vUv-sp.xy)*vec2(asp,1.); float R=length(q); vec2 n=q/max(R,1e-4); float s=0., all=0., rm=min(R,.3); // quyoshdan shu tomonga ketgan nur yo'lida nima turibdi
          for(int i=0;i<20;i++){ float r=rm*(float(i)+j)/20., w=exp(-r*9.); vec2 g=sp.xy+n*r/vec2(asp,1.); float o=g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.?step(.99999,texture2D(depth,g).r):.6; s+=o*w; all+=w; }
          float an=atan(n.y,n.x)*3.18309886, beam=.10+pow(n1(an*1.3+40.)*.55+n1(an*3.7+90.)*.45,3.)*1.3; e+=col*sp.z*s/all*beam*exp(-R*3.)*smoothstep(.01,.08,R)*(z<.99999?.55:1.); }
        gl_FragColor=vec4(e,L); }` }));
    this.mix = new FullScreenQuad(new T.ShaderMaterial({ uniforms: { base: { value: null }, rays: { value: null }, px: { value: new T.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
      varying vec2 vUv; uniform sampler2D base, rays; uniform vec2 px;
      void main(){ vec4 c=texture2D(base,vUv); float L=texture2D(rays,vUv).a, w=0.; vec3 s=vec3(0.); // donadorlik yo'qoladi, bino qirrasi saqlanadi
        for(int x=0;x<4;x++) for(int y=0;y<4;y++){ vec4 r=texture2D(rays,vUv+(vec2(float(x),float(y))-1.5)*px); float q=exp(-abs(r.a-L)/(.3+L*.05)); s+=r.rgb*q; w+=q; }
        s=w>1e-4?s/w:texture2D(rays,vUv).rgb; gl_FragColor=vec4(c.rgb+s,c.a); }` }));
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / this.div), Math.ceil(h / this.div)); this.mix.material.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); }
  /** Nur ko'rinadigan sharoitmi; aks holda bosqich umuman ishlamaydi. */
  ready(room) { this.room = room; const r = this.env.rays; return r.k > 0.0001 && (!room || this.env.sunny); }
  render(renderer, write, read) {
    const u = this.u, r = this.env.rays, light = this.room ? this.env.sun : this.env.wide, map = light.shadow.map?.depthTexture, c = this.camera, auto = renderer.autoClear; renderer.autoClear = false;
    u.k.value = r.k; u.col.value.copy(r.c); u.sun.value.copy(r.d); u.room.value = this.room ? 1 : 0; u.asp.value = this.rt.width / this.rt.height;
    u.depth.value = this.depth(); u.shadow.value = map; u.sm.value = light.shadow.matrix; u.eye.value.setFromMatrixPosition(c.matrixWorld); u.inv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse);
    const s = P.copy(r.d).multiplyScalar(1000).add(u.eye.value).applyMatrix4(c.matrixWorldInverse), front = s.z < 0; s.applyMatrix4(c.projectionMatrix); const off = Math.max(Math.abs(s.x), Math.abs(s.y)); u.sp.value.set(s.x / 2 + 0.5, s.y / 2 + 0.5, front ? r.star * Math.max(0, Math.min(1, (1.35 - off) / 0.35)) : 0);
    renderer.setRenderTarget(this.rt); this.march.render(renderer);
    const m = this.mix.material.uniforms; m.base.value = read.texture; m.rays.value = this.rt.texture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer); renderer.autoClear = auto;
  }
}
const P = new T.Vector3();
