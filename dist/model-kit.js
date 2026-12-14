import * as T from './vendor/three.module.js';
export function mesh(geometry, material, parent, position = [0, 0, 0], scale = [1, 1, 1]) {
  const o = new T.Mesh(geometry, material);
  o.position.fromArray(position);
  o.scale.fromArray(scale);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}
export function rod(a, b, r, material, parent) {
  const start = new T.Vector3(...a),
    end = new T.Vector3(...b),
    d = end.clone().sub(start);
  const o = mesh(
    new T.CylinderGeometry(r, r, d.length(), 10),
    material,
    parent,
    start.clone().add(end).multiplyScalar(0.5).toArray(),
  );
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
// Merge static subassemblies by material to limit draw calls.
export function batchGroup(group) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(),
    buckets = new Map(),
    original = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.isInstancedMesh || Array.isArray(o.material)) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
    original.push(o);
  });
  for (const o of original) {
    o.removeFromParent();
    o.geometry.dispose();
  }
  for (const [m, gs] of buckets) {
    const g = new T.BufferGeometry();
    for (const name of ['position', 'normal', 'uv']) {
      const size = name === 'uv' ? 2 : 3,
        values = new Float32Array(gs.reduce((n, g) => n + g.attributes.position.count * size, 0));
      let offset = 0;
      for (const part of gs) {
        if (part.getAttribute(name)) values.set(part.getAttribute(name).array, offset);
        offset += part.attributes.position.count * size;
      }
      g.setAttribute(name, new T.BufferAttribute(values, size));
    }
    g.computeBoundingSphere();
    mesh(g, m, group);
    gs.forEach((g) => g.dispose());
  }
  return group;
}
export function panelTexture() {
  const n = 256,
    color = new Uint8Array(n * n * 4),
    rough = new Uint8Array(n * n * 4);
  let seed = 17;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      seed = (1664525 * seed + 1013904223) >>> 0;
      const grain = seed / 4294967296,
        edge = x % 64 < 2 || y % 128 < 2,
        bolt = ((x % 64) - 8) ** 2 + ((y % 128) - 8) ** 2 < 5,
        k = (y * n + x) * 4;
      for (let c = 0; c < 3; c++) {
        color[k + c] = edge ? 95 : bolt ? 128 : 220 + grain * 24;
        rough[k + c] = edge ? 220 : 170 + grain * 45;
      }
      color[k + 3] = rough[k + 3] = 255;
    }
  const make = (data, srgb) => {
    const t = new T.DataTexture(data, n, n);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(2, 2);
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    if (srgb) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  return { map: make(color, true), roughnessMap: make(rough, false) };
}
export function createEngineeringMaterials() {
  const panels = panelTexture();
  return {
    ceramic: new T.MeshStandardMaterial({
      color: '#d9dedc',
      metalness: 0.24,
      roughness: 0.66,
      ...panels,
      bumpMap: panels.roughnessMap,
      bumpScale: 0.012,
    }),
    alloy: new T.MeshStandardMaterial({ color: '#9ba7ac', metalness: 0.82, roughness: 0.3 }),
    dark: new T.MeshStandardMaterial({ color: '#20292e', metalness: 0.58, roughness: 0.56 }),
    foil: new T.MeshStandardMaterial({ color: '#b38c49', metalness: 0.78, roughness: 0.46, ...panels }),
    copper: new T.MeshStandardMaterial({ color: '#a35e38', metalness: 0.78, roughness: 0.34 }),
    glass: new T.MeshStandardMaterial({
      color: '#18313d',
      metalness: 0.75,
      roughness: 0.12,
      emissive: '#103544',
      emissiveIntensity: 0.22,
    }),
    light: new T.MeshBasicMaterial({ color: '#a4e5e7', toneMapped: false }),
    heat: new T.MeshStandardMaterial({ color: '#272528', roughness: 0.96, metalness: 0.12, ...panels }),
    red: new T.MeshStandardMaterial({ color: '#a74b36', roughness: 0.65, metalness: 0.15 }),
  };
}
