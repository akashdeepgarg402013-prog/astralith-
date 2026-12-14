import * as T from './vendor/three.module.js';
// Tileable mineral detail generated locally, without external texture downloads.
export function surfaceMaterial(id, { rock = false } = {}) {
  const n = 256,
    data = new Uint8Array(n * n * 4),
    relief = new Uint8Array(n * n * 4);
  const palette = id === 'mars' ? [190, 146, 110] : id === 'venus' ? [172, 151, 112] : [176, 174, 168];
  const hash = (x, y) => {
    let v = Math.imul(x + 131, 374761393) ^ Math.imul(y + 71, 668265263);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967295;
  };
  const noise = (x, y, period) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j,
      a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return T.MathUtils.lerp(
      T.MathUtils.lerp(hash(i % period, j % period), hash((i + 1) % period, j % period), a),
      T.MathUtils.lerp(hash(i % period, (j + 1) % period), hash((i + 1) % period, (j + 1) % period), a),
      b,
    );
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const coarse = noise(x / 32, y / 32, 8),
        grain = noise(x / 4, y / 4, 64),
        fine = hash(x, y),
        ridge = Math.sin((y / n) * Math.PI * 32 + Math.sin((x / n) * Math.PI * 4) * 2);
      const h = 0.48 * coarse + 0.32 * grain + 0.12 * fine + 0.08 * (ridge * 0.5 + 0.5),
        shade = 0.55 + h * 0.65,
        k = (y * n + x) * 4;
      for (let c = 0; c < 3; c++) {
        data[k + c] = palette[c] * shade;
        relief[k + c] = h * 255;
      }
      data[k + 3] = relief[k + 3] = 255;
    }
  const texture = (bytes) => {
    const t = new T.DataTexture(bytes, n, n, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.setScalar(rock ? 2 : 42);
    t.magFilter = T.LinearFilter;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  };
  const map = texture(data),
    bump = texture(relief);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: bump,
    bumpScale: rock ? 0.16 : 0.2,
    roughnessMap: bump,
    roughness: 1,
    vertexColors: !rock,
  });
}
