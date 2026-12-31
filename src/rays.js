// QUYOSH NURLARI: havo ko'rinadigan bo'ladi. Har nuqtagacha bo'lgan yo'lda soya xaritasidan o'qiladi: quyosh tushgan havo yorishadi, uy va daraxt soyasidagi havo qorong'i qoladi.
import * as T from 'three';
import { LAMPS } from './light.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }', DIV = 3;
export class RaysPass extends Pass {
  constructor(camera, depth, light) {
    super(); this.camera = camera; this.depth = depth; this.light = light; this.rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false });
    this.u = { depth: { value: null }, shadow: { value: null }, inv: { value: new T.Matrix4() }, sm: { value: null }, eye: { value: new T.Vector3() }, sun: { value: new T.Vector3() }, col: { value: new T.Color() }, k: { value: 0 } };
    Object.assign(this.u, { lampV: { value: LAMPS.tex }, lampK: { value: 0 } });
    this.march = new FullScreenQuad(new T.ShaderMaterial({ uniforms: this.u, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
      varying vec2 vUv; uniform highp sampler2D depth; uniform highp sampler2DShadow shadow; uniform highp sampler3D lampV; uniform mat4 inv, sm; uniform vec3 eye, sun, col; uniform float k, lampK;
      const vec3 LO=vec3(${LAMPS.lo.map((x) => x.toFixed(1))}), HI=vec3(${LAMPS.hi.map((x) => x.toFixed(1))});
      void main(){
        float z=texture2D(depth,vUv).r; vec4 h=inv*vec4(vUv*2.-1.,z*2.-1.,1.); vec3 p=h.xyz/h.w, d=p-eye, e=vec3(0.); float L=length(d); d/=L; float far=min(L,460.), j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(k>0.){ float a=0.,b=far; const float TOP=110.; if(abs(d.y)>1e-4){ float t=(TOP-eye.y)/d.y; if(eye.y>TOP) a=d.y<0.?t:far; else if(d.y>0.) b=min(b,t); } // havo qatlami: yerdan 110 m gacha
          float s=0., all=1e-3; if(a<b) for(int i=0;i<26;i++){ float u0=float(i)/26., u1=float(i+1)/26.; u0*=u0; u1*=u1; float ds=(u1-u0)*(b-a), t=a+mix(u0,u1,j)*(b-a); vec3 q=eye+d*t; // yaqinda qadam mayda: ustunlar aniq
            vec3 c=(sm*vec4(q,1.)).xyz; float v=c.x>0.&&c.x<1.&&c.y>0.&&c.y<1.?texture(shadow,vec3(c.xy,c.z-.0006)):1.; float w=exp(-max(q.y,0.)/22.)*exp(-t/260.)*ds; s+=v*w; all+=w; }
          float m=dot(d,sun), g=.62, ph=.012+.13*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5), f=s/all; float cap=mix(mix(.018,.11,smoothstep(.55,.97,m)),.3,smoothstep(330.,1100.,L)); e+=col*cap*(1.-exp(-k*1.5*ph*all*f*f*f/cap)); } // bino oldida nur kuchsiz: orqasidagi narsa doim ko'rinadi. To'liq kuchi osmonda.
          // f daraja: soyadagi havo quyoshdagidan aniqroq ajraladi
        if(lampK>0.){ vec3 ta=(LO-eye)/d, tb=(HI-eye)/d, mn=min(ta,tb), mx=max(ta,tb); float a=max(max(mn.x,mn.y),max(mn.z,0.)), b=min(min(mx.x,mx.y),min(mx.z,far)); // chiroq nuri havoda: to'g'ridan-to'g'ri yorug'lik to'ridan
          float s=0.; if(a<b) for(int i=0;i<24;i++){ float u0=float(i)/24., u1=float(i+1)/24.; u0*=u0; u1*=u1; vec3 q=eye+d*(a+mix(u0,u1,j)*(b-a)); s+=max(0.,texture(lampV,(q-LO)/(HI-LO)).x)*(u1-u0)*(b-a); }
          e+=vec3(1.,.66,.34)*.5*(1.-exp(-s*lampK)); }
        gl_FragColor=vec4(e,L); }` }));
    this.mix = new FullScreenQuad(new T.ShaderMaterial({ uniforms: { base: { value: null }, rays: { value: null }, px: { value: new T.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: `
      varying vec2 vUv; uniform sampler2D base, rays; uniform vec2 px;
      void main(){ vec4 c=texture2D(base,vUv); float L=texture2D(rays,vUv).a, w=0.; vec3 s=vec3(0.); // donadorlik yo'qoladi, bino qirrasi saqlanadi
        for(int x=0;x<4;x++) for(int y=0;y<4;y++){ vec4 r=texture2D(rays,vUv+(vec2(float(x),float(y))-1.5)*px); float q=exp(-abs(r.a-L)/(2.+L*.06)); s+=r.rgb*q; w+=q; }
        s=w>1e-4?s/w:texture2D(rays,vUv).rgb; gl_FragColor=vec4(c.rgb*(1.-.2*min(1.,max(s.r,max(s.g,s.b))))+s,c.a); }` }));
  }
  setSize(w, h) { this.rt.setSize(Math.ceil(w / DIV), Math.ceil(h / DIV)); this.mix.material.uniforms.px.value.set(1 / this.rt.width, 1 / this.rt.height); }
  render(renderer, write, read) {
    const u = this.u, map = this.light.shadow.map?.depthTexture, c = this.camera, auto = renderer.autoClear, on = map && (u.k.value > 0.0001 || u.lampK.value > 0.0001); renderer.autoClear = false;
    if (on) { u.depth.value = this.depth(); u.shadow.value = map; u.sm.value = this.light.shadow.matrix; u.eye.value.setFromMatrixPosition(c.matrixWorld); u.inv.value.multiplyMatrices(c.matrixWorld, c.projectionMatrixInverse); renderer.setRenderTarget(this.rt); this.march.render(renderer); }
    else { renderer.setRenderTarget(this.rt); renderer.setClearColor(0, 1); renderer.clear(); }
    const m = this.mix.material.uniforms; m.base.value = read.texture; m.rays.value = this.rt.texture; renderer.setRenderTarget(this.renderToScreen ? null : write); this.mix.render(renderer); renderer.autoClear = auto;
  }
}
