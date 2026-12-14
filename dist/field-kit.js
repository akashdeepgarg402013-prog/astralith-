import * as T from './vendor/three.module.js';
import { batchGroup, mesh, rod, createEngineeringMaterials } from './model-kit.js';

// Soft-edged turbulent cloud puffs shared by the probe view and landing dust.
export function hazeMap() {
  const n = 128,
    pixels = new Uint8Array(n * n * 4);
  let seed = 1827;
  const field = Float32Array.from(
    { length: 4096 },
    () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296,
  );
  const at = (x, y) => field[(x & 63) + 64 * (y & 63)];
  function noise(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      v = y - j;
    const a = u * u * (3 - 2 * u),
      b = v * v * (3 - 2 * v);
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    );
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / n,
        v = y / n,
        r = Math.hypot(u - 0.5, v - 0.5) * 2,
        k = 4 * (x + y * n);
      let f = 0;
      for (let j = 0; j < 5; j++) {
        const freq = 5 * 2 ** j;
        f += noise(u * freq, v * freq) * Math.pow(0.55, j) * 0.48;
      }
      const a = T.MathUtils.clamp((1 - r) * 2.5 + (f - 0.64) * 1.35, 0, 1) * Math.max(0, 1 - r * r);
      const c = 255 * T.MathUtils.clamp(1.18 - v * 0.68 + (f - 0.5) * 0.72, 0.08, 1);
      pixels[k] = pixels[k + 1] = pixels[k + 2] = c;
      pixels[k + 3] = a * 255;
    }
  const map = new T.DataTexture(pixels, n, n);
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}
export function cloudField(parent, id, rand, color) {
  const tex = hazeMap(),
    puffs = [];
  for (let i = 0; i < 96; i++) {
    const mat = new T.SpriteMaterial({
      map: tex,
      depthWrite: false,
      transparent: true,
      color: new T.Color(color).multiplyScalar(1.3 + rand() * 1.8),
      opacity: 0.74,
    });
    const fog = new T.Sprite(mat);
    fog.position.set((rand() - 0.5) * 160, (rand() - 0.5) * 68, (rand() - 0.5) * 120);
    const size = 22 + rand() * 36;
    fog.scale.set(size * 1.8, size * 0.59, 1);
    parent.add(fog);
    puffs.push(fog);
  }
  return {
    update(dt, t, origin) {
      for (const [i, fog] of puffs.entries()) {
        const p = fog.position;
        p.x += dt * { jupiter: 5, uranus: 3, neptune: 9, saturn: 6 }[id] * (0.6 + (i % 8) * 0.1);
        if (p.x > origin.x + 80) p.x -= 160;
        if (p.x < origin.x - 80) p.x += 160;
        const h = ((p.y - origin.y + 170) % 68) - 34;
        p.y = h + origin.y;
        if (p.z > origin.z + 60) p.z -= 120;
        if (p.z < origin.z - 60) p.z += 120;
        fog.material.opacity =
          0.47 *
          T.MathUtils.smoothstep(p.distanceTo(origin), 3, 22) *
          (1 - T.MathUtils.smoothstep(Math.abs(h), 23, 34));
      }
    },
    quality(p) {
      puffs.forEach((o, i) => (o.visible = i < 32 + 64 * p.particles));
    },
  };
}

export function buildInstrument(isGas) {
  const g = new T.Group(),
    { dark, glass, alloy, foil, ceramic, light, copper } = createEngineeringMaterials();
  const box = (w, h, d, x, y, z, m) => mesh(new T.BoxGeometry(w, h, d), m, g, [x, y, z]);
  const tube = (r, h, x, y, z, m) => mesh(new T.CylinderGeometry(r, r, h, 24), m, g, [x, y, z]);
  const ring = (r, y, m) => {
    const o = mesh(new T.TorusGeometry(r, 0.032, 6, 28), m, g, [0, y, 0]);
    o.rotation.x = Math.PI / 2;
  };
  if (isGas) {
    mesh(new T.SphereGeometry(0.64, 30, 18), foil, g, [0, 0.62, 0], [1, 0.97, 1]);
    for (const y of [0.41, 0.6, 0.79]) ring(y === 0.6 ? 0.65 : 0.61, y, dark);
    tube(0.31, 0.19, 0, 1.25, 0, alloy);
    tube(0.37, 0.14, 0, 0.04, 0, dark);
    for (const sign of [-1, 1]) {
      rod([sign * 0.48, 0.5, 0], [sign * 1.27, 0.43, 0], 0.03, alloy, g);
      tube(0.04, 0.34, sign * 1.27, 0.48, 0, dark);
      tube(0.045, 0.07, sign * 1.27, 0.67, 0, light);
      box(0.23, 0.3, 0.18, sign * 0.23, 0.62, 0.62, alloy);
      tube(0.075, 0.16, sign * 0.23, 0.62, 0.76, glass).rotation.x = Math.PI / 2;
    }
    // Sixteen individually curved fabric panels around an open apex vent.
    const cols = [
      new T.MeshStandardMaterial({ color: '#e15a23', roughness: 0.9, side: T.DoubleSide }),
      new T.MeshStandardMaterial({ color: '#efebe1', side: T.DoubleSide }),
    ];
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8;
      const flap = new T.SphereGeometry(2.14, 6, 12, a, Math.PI / 8, 0.14, 1.49);
      const attr = flap.attributes.position;
      for (let j = 0; j < attr.count; j++) {
        const u = (j % 7) / 6,
          k = 1 + 0.051 * Math.sin(u * Math.PI);
        attr.setXYZ(j, attr.getX(j) * k, attr.getY(j) * k * 0.77, attr.getZ(j) * k);
      }
      flap.computeVertexNormals();
      mesh(flap, cols[i % 2], g, [0, 4.68, 0]);
      rod(
        [-Math.cos(a) * 2.14, 4.55, Math.sin(a) * 2.14],
        [-0.21 * Math.cos(a), 1.3, 0.21 * Math.sin(a)],
        0.011,
        alloy,
        g,
      );
    }
  } else {
    box(1.4, 0.64, 1.3, 0, 0.82, 0, foil);
    box(1.5, 0.09, 1.38, 0, 1.17, 0, ceramic);
    for (let side of [-1, 1]) {
      for (const z of [-0.68, 0, 0.68]) {
        const x = side * 0.9;
        rod([0, 0.8, 0], [x, 0.32, z], 0.058, alloy, g);
        tube(0.31, 0.22, x, 0.32, z, dark).rotation.z = Math.PI / 2;
        tube(0.18, 0.245, x, 0.32, z, alloy).rotation.z = Math.PI / 2;
        for (let j = 0; j < 12; j++) {
          const a = (j * Math.PI) / 6;
          box(0.226, 0.046, 0.076, x, 0.32 + 0.303 * Math.cos(a), z + 0.303 * Math.sin(a), dark).rotation.x =
            a;
        }
      }
      box(0.24, 0.17, 0.06, side * 0.45, 0.91, 0.67, light);
    }
    tube(0.046, 0.84, 0, 1.62, -0.28, alloy);
    box(0.65, 0.22, 0.25, 0, 2.02, -0.28, ceramic);
    for (const s of [-1, 1]) tube(0.088, 0.14, s * 0.19, 2.02, -0.42, glass).rotation.x = Math.PI / 2;
    tube(0.055, 0.59, 0.45, 1.47, 0.28, copper);
    const dish = mesh(
      new T.SphereGeometry(0.37, 20, 9, 0, Math.PI * 2, 0, 1.23),
      ceramic,
      g,
      [0.45, 1.61, 0.28],
      [1, 0.45, 1],
    );
    dish.rotation.x = 0.48;
  }
  batchGroup(g);
  return g;
}
