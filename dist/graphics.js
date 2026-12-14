import * as T from './vendor/three.module.js';
export const presets = {
  low: {
    label: 'Low',
    pixelRatio: 1,
    renderScale: 0.8,
    shadow: 0,
    anisotropy: 1,
    rocks: 90,
    trees: 0.45,
    particles: 0.35,
    terrainSegments: 90,
  },
  balanced: {
    label: 'Balanced',
    pixelRatio: 1.25,
    renderScale: 1,
    shadow: 1024,
    anisotropy: 4,
    rocks: 180,
    trees: 0.7,
    particles: 0.65,
    terrainSegments: 140,
  },
  high: {
    label: 'High',
    pixelRatio: 1.75,
    renderScale: 1,
    shadow: 2048,
    anisotropy: 8,
    rocks: 320,
    trees: 1,
    particles: 1,
    terrainSegments: 180,
  },
};
export function readGraphics(storage) {
  try {
    const key = storage.getItem('starfoundry-graphics');
    return Object.hasOwn(presets, key) ? key : 'balanced';
  } catch {
    return 'balanced';
  }
}
export function applyGraphics(renderer, light, scene, key, deviceRatio = 1) {
  const p = presets[key] || presets.balanced;
  renderer.setPixelRatio(Math.min(deviceRatio, p.pixelRatio) * p.renderScale);
  const shadowsChanged = renderer.shadowMap.enabled !== p.shadow > 0;
  renderer.shadowMap.enabled = p.shadow > 0;
  if (light.shadow.mapSize.x !== p.shadow && p.shadow) {
    light.shadow.map?.dispose();
    light.shadow.map = null;
    light.shadow.mapSize.set(p.shadow, p.shadow);
  }
  renderer.shadowMap.needsUpdate = true;
  const anisotropy = Math.min(p.anisotropy, renderer.capabilities.getMaxAnisotropy());
  scene.traverse((o) => {
    for (const m of (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean)) {
      if (shadowsChanged) m.needsUpdate = true;
      for (const v of Object.values(m))
        if (v?.isTexture && v.anisotropy !== anisotropy) {
          v.anisotropy = anisotropy;
          if (v.image) v.needsUpdate = true;
        }
    }
  });
  return p;
}
export function createStudioEnvironment(renderer) {
  const w = 256,
    h = 128,
    data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const elevation = 1 - y / h,
        light = Math.exp(-((x / w - 0.68) ** 2 / 0.005 + (y / h - 0.27) ** 2 / 0.01)),
        k = (y * w + x) * 4;
      data[k] = Math.min(255, 24 + elevation * 100 + light * 140);
      data[k + 1] = Math.min(255, 31 + elevation * 112 + light * 125);
      data[k + 2] = Math.min(255, 40 + elevation * 128 + light * 90);
      data[k + 3] = 255;
    }
  const t = new T.DataTexture(data, w, h);
  t.colorSpace = T.SRGBColorSpace;
  t.mapping = T.EquirectangularReflectionMapping;
  t.needsUpdate = true;
  const generator = new T.PMREMGenerator(renderer),
    result = generator.fromEquirectangular(t);
  generator.dispose();
  t.dispose();
  return result;
}
