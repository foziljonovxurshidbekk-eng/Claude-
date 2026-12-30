// Yakuniy tasvir: burchak soyalari (N8AO), silliq qirralar (MSAA), rang uslubi
import * as T from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';

export function buildPost(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType })), ao = new N8AOPass(scene, camera, 4, 4);
  ao.beautyRenderTarget.samples = 4; Object.assign(ao.configuration, { halfRes: true, aoSamples: 16, denoiseSamples: 6, denoiseRadius: 10, gammaCorrection: false, distanceFalloff: 0.6, intensity: 4 }); ao.configuration.color.set('#0b0f16');
  const bloom = new UnrealBloomPass(new T.Vector2(256, 256), 0.1, 0.55, 1.5); // yonib turgan narsa atrofidagi nur: tunda chiroq va derazalar, kunduzi quyosh yaltirashi
  composer.addPass(ao); composer.addPass(bloom); composer.addPass(new OutputPass());
  let lite = null; // sekin videokarta uchun: burchak soyalarisiz, qirralar baribir silliq
  const makeLite = () => { lite = new EffectComposer(renderer, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 })); lite.addPass(new RenderPass(scene, camera)); lite.addPass(bloom); lite.addPass(new OutputPass()); };
  const fit = (c, w, h) => { const r = renderer.getPixelRatio(); c.setPixelRatio(r); c.setSize(w, h); bloom.setSize((w * r) / 2, (h * r) / 2); };
  return {
    full: true, ao, setNight(n) { bloom.strength = 0.1 + 0.28 * n; bloom.threshold = 1.5 - 0.9 * n; },
    resize(w, h) { if (this.full) fit(composer, w, h); else { if (!lite) { makeLite(); composer.setPixelRatio(1); composer.setSize(4, 4); } fit(lite, w, h); } },
    /** plan: xonadon ko'rinishi, burchak soyasi kichikroq radiusda. */
    render(plan) { if (!this.full) return lite.render(); ao.configuration.aoRadius = plan ? 0.9 : 3.2; composer.render(); },
  };
}
