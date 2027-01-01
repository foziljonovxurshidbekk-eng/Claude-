// Yakuniy tasvir: burchak soyalari (N8AO), silliq qirralar (MSAA), rang uslubi
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { RaysPass } from './rays.js';

export function buildPost(renderer, scene, camera, env) {
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })), ao = new N8AOPass(scene, camera, 4, 4);
  ao.beautyRenderTarget.samples = 4; Object.assign(ao.configuration, { halfRes: true, aoSamples: 16, denoiseSamples: 6, denoiseRadius: 10, gammaCorrection: false, distanceFalloff: 0.6, intensity: 4 }); ao.configuration.color.set('#0b0f16');
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.1, 0.55, 1.5); // yonib turgan narsa atrofidagi nur: tunda chiroq va derazalar, kunduzi quyosh yaltirashi
  const rays = new RaysPass(camera, () => ao.beautyRenderTarget.depthTexture, env);
  composer.addPass(ao); composer.addPass(rays); composer.addPass(bloom); composer.addPass(new OutputPass());
  let night = 0;
  return {
    on: true, ao, rays, setNight(n) { night = n; bloom.strength = 0.1 + 0.28 * n; bloom.threshold = 1.5 - 0.9 * n; },
    resize(w, h) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); bloom.setSize((w * renderer.getPixelRatio()) / 2, (h * renderer.getPixelRatio()) / 2); },
    /** plan: xonadon ko'rinishi, burchak soyasi kichikroq radiusda. */
    render(plan, room = false) { if (!this.on) return renderer.render(scene, camera); ao.configuration.aoRadius = plan ? 0.9 : 3.2; bloom.strength = room ? 0.06 : 0.1 + 0.28 * night; bloom.threshold = room ? 1.3 : 1.5 - 0.9 * night; rays.enabled = !this.noRays && (!plan || room) && rays.ready(room); composer.render(); },
  };
}
