import * as T from './vendor/three.module.js';
import { riverX } from './terrain.js';

// Each tree has uneven whorls of tapered, drooping boughs.
function foliage(rand, grass = false) {
  const pts = [],
    colors = [],
    put = (p, k) => {
      pts.push(...p);
      colors.push(k, k, k);
    };
  for (let i = 0; i < (grass ? 9 : 46); i++) {
    const f = i / 46,
      angle = i * 2.39996 + rand() * 0.8,
      s = Math.sin(angle),
      c = Math.cos(angle);
    if (grass) {
      const x = rand() * 0.85 - 0.42,
        z = rand() * 0.85 - 0.42,
        h = 0.4 + rand() * 0.7;
      put([x - 0.06 * c, 0, z - 0.06 * s], 0.22);
      put([x + 0.06 * c, 0, z + 0.06 * s], 0.36);
      put([x - 0.27 * s, h, z + 0.27 * c], 1.45);
    } else {
      const y = 0.16 + 0.84 * f,
        L = (1 - f) * (0.123 + 0.083 * rand()) + 0.015;
      const tip = [c * L, y - 0.26 * L + s * 0.01, s * L],
        k = 0.55 + rand() * 0.5 + f * 0.33;
      const root = [0, y + 0.013, 0];
      for (const sign of [-1, 1]) {
        let last = root;
        for (let j = 1; j <= 2; j++) {
          const w = sign * (0.12 + rand() * 0.36),
            r = j * 0.38 + 0.05;
          const q = [L * (c * r - s * w), y - (0.2 + 0.54 * rand()) * L, L * (s * r + c * w)];
          put(root, k * 0.43);
          put(q, k * 0.94);
          put(tip, k * 1.16);
          if (j > 1) {
            put(root, k * 0.39);
            put(last, k);
            put(q, k * 0.9);
          }
          last = q;
        }
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}
export function createOutpostNature(parent, heightAt) {
  const group = new T.Group();
  parent.add(group);
  let seed = 582;
  const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    dummy = new T.Object3D();
  const forest = new T.MeshStandardMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: T.DoubleSide,
    roughness: 1,
  });
  const pasture = forest.clone(),
    clock = { value: 0 };
  pasture.onBeforeCompile = (s) => {
    s.uniforms.breeze = clock;
    s.vertexShader =
      'uniform float breeze;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  transformed.x+=position.y*position.y*(.08+.14*sin(instanceMatrix[3].x+instanceMatrix[3].z*.53+breeze*1.86));
 `,
      );
  };
  const make = (g, m, n, cast = true) => {
    const batch = new T.InstancedMesh(g, m, n);
    batch.castShadow = cast;
    batch.receiveShadow = true;
    batch.count = 0;
    group.add(batch);
    return batch;
  };
  const trunks = make(
    new T.CylinderGeometry(0.019, 0.195, 1, 6),
    new T.MeshStandardMaterial({ color: '#614937' }),
    560,
  );
  const branches = make(foliage(rand), forest, 560);
  const tufts = make(foliage(rand, true), pasture, 5800, false);
  const stones = make(
    new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({ color: '#79756b', roughness: 0.96 }),
    620,
  );
  const sp = stones.geometry.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i),
      y = sp.getY(i),
      z = sp.getZ(i),
      q = 1 + 0.23 * Math.sin(x * 6 + z * 8 - y * 5);
    sp.setXYZ(i, x * q, y * q, z * q);
  }
  stones.geometry.computeVertexNormals();
  function add(mesh, x, y, z, sx, sy, sz, color, tilt = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(sx, sy, sz);
    dummy.rotation.set(tilt, rand() * 6.28, tilt * 0.7);
    dummy.updateMatrix();
    if (color) mesh.setColorAt(mesh.count, color);
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
  }
  for (let i = 0; i < 2500 && branches.count < 560; i++) {
    const x = rand() * 146 - 78,
      z = rand() * 245 - 145,
      y = heightAt(x, z);
    if (
      Math.hypot(x - 13, z - 28) < 21 ||
      Math.abs(x - riverX(z)) < 3 ||
      y > 38 ||
      Math.abs(heightAt(x + 1, z) - y) > 1.05
    )
      continue;
    const h = 3.1 + rand() * 6.5;
    add(trunks, x, y + h * 0.44 - 0.2, z, h * 0.1, h * 1.05, h * 0.1);
    add(branches, x, y - 0.1, z, h, h, h, new T.Color('#406144').multiplyScalar(0.58 + 0.78 * rand()));
  }
  for (let i = 0; i < 14000 && tufts.count < 5800; i++) {
    const x = 13 + (rand() - 0.5) * 61,
      z = 28 + (rand() - 0.5) * 64;
    if (
      (x > 2.2 && x < 26 && z > 16 && z < 32.3) ||
      (x > 5 && x < 16 && z > 27 && z < 38) ||
      Math.abs(riverX(z) - x) < 3.4
    )
      continue;
    const size = 0.09 + 0.28 * rand(),
      y = heightAt(x, z);
    add(
      tufts,
      x,
      y - 0.035,
      z,
      size * 1.65,
      size,
      size * 1.65,
      new T.Color(rand() > 0.28 ? '#85904c' : '#c1a764').multiplyScalar(0.55 + rand() * 0.66),
    );
  }
  for (let i = 0; i < 880 && stones.count < 620; i++) {
    const x = 13 + (rand() - 0.5) * 115,
      z = 28 + (rand() - 0.5) * 155;
    if (x > 1 && x < 26 && z > 15 && z < 33) continue;
    const h = (Math.hypot(x - 13, z - 28) < 19 ? 0.16 : 1.55) * Math.pow(rand(), 2.1) + 0.04;
    add(
      stones,
      x,
      heightAt(x, z) - 0.04,
      z,
      h,
      h * (0.31 + 0.35 * rand()),
      h * 0.81,
      new T.Color(0xffffff).multiplyScalar(0.55 + rand() * 0.8),
      rand() - 0.5,
    );
  }
  const batches = group.children.map((b) => {
    b.computeBoundingSphere();
    return [b, b.count];
  });
  return {
    group,
    update(t) {
      clock.value = t;
    },
    setQuality(p) {
      for (const [mesh, n] of batches) mesh.count = Math.floor(n * (mesh === tufts ? p.particles : p.trees));
    },
  };
}
