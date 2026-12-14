import * as T from './vendor/three.module.js';
import { mesh, rod, batchGroup, createEngineeringMaterials } from './model-kit.js';
export function createSpacecraft() {
  const root = new T.Group();
  root.name = 'Odyssey expedition lander';
  const parts = Array.from({ length: 6 }, (_, i) => {
    const p = new T.Group();
    p.name = ['Chassis', 'Reactor', 'Thrusters', 'Cabin', 'Heat shield', 'Navigation'][i];
    root.add(p);
    return p;
  });
  const m = createEngineeringMaterials();
  const lathe = (profile, mat, p, pos = [0, 0, 0]) =>
      mesh(
        new T.LatheGeometry(
          profile.map((v) => new T.Vector2(...v)),
          40,
        ),
        mat,
        p,
        pos,
      ),
    box = (size, mat, p, pos) => mesh(new T.BoxGeometry(...size), mat, p, pos);
  const ring = (r, t, mat, p, y, x = 0, z = 0) => {
    const o = mesh(new T.TorusGeometry(r, t, 6, 40), mat, p, [x, y, z]);
    o.rotation.x = Math.PI / 2;
    return o;
  };
  lathe(
    [
      [1.05, 1.25],
      [1.25, 1.6],
      [1.28, 3.6],
      [1.08, 4.8],
      [0.94, 5.1],
    ],
    m.ceramic,
    parts[0],
  );
  for (const y of [1.6, 2.7, 3.65, 4.8]) ring(y > 4 ? 1.08 : 1.28, 0.035, m.alloy, parts[0], y);
  box([0.68, 1.8, 0.16], m.dark, parts[0], [0, 3.05, -1.28]);
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    rod(
      [Math.sin(a) * 1.28, 1.65, Math.cos(a) * 1.28],
      [Math.sin(a) * 1.13, 4.5, Math.cos(a) * 1.13],
      0.025,
      m.alloy,
      parts[0],
    );
  }
  box([0.65, 1.12, 0.16], m.dark, parts[0], [0, 3.6, 1.25]);
  box([0.52, 0.96, 0.18], m.ceramic, parts[0], [0, 3.6, 1.3]);
  for (const x of [-0.32, 0.32]) rod([x, 1, 1.4], [x, 3.1, 1.4], 0.035, m.alloy, parts[0]);
  for (let i = 0; i < 7; i++)
    rod([-0.32, 1.2 + i * 0.29, 1.4], [0.32, 1.2 + i * 0.29, 1.4], 0.03, m.alloy, parts[0]);
  for (const side of [-1, 1]) {
    mesh(new T.CapsuleGeometry(0.42, 1.65, 6, 18), m.foil, parts[1], [side * 1.45, 3.55, -0.35]);
    for (const y of [2.85, 4.25]) ring(0.43, 0.045, m.dark, parts[1], y, side * 1.45, -0.35);
    rod([side * 1.45, 2.5, -0.35], [side * 1.45, 1.5, 0], 0.065, m.copper, parts[1]);
    box([0.36, 0.3, 0.45], m.alloy, parts[1], [side * 1.35, 2.35, -0.25]);
  }
  ring(1.15, 0.14, m.foil, parts[1], 2.05);
  for (const side of [-1, 1]) {
    const x = side * 1.45;
    lathe(
      [
        [0.65, 0.55],
        [0.58, 0.65],
        [0.38, 1.12],
        [0.23, 1.55],
        [0.28, 1.75],
        [0.39, 1.88],
      ],
      m.dark,
      parts[2],
      [x, 0, 0],
    );
    lathe(
      [
        [0.6, 0.56],
        [0.53, 0.68],
        [0.34, 1.14],
        [0.2, 1.5],
      ],
      new T.MeshStandardMaterial({ color: '#644331', metalness: 0.65, roughness: 0.6, side: T.BackSide }),
      parts[2],
      [x, 0, 0],
    );
    for (let i = 0; i < 5; i++) ring(0.31 + i * 0.05, 0.018, m.copper, parts[2], 1.4 - i * 0.13, x, 0);
    mesh(new T.CylinderGeometry(0.36, 0.36, 0.5, 18), m.alloy, parts[2], [x, 2, 0]);
    rod([side * 0.7, 2.8, 0], [x, 2.1, 0], 0.11, m.dark, parts[2]);
    rod([x, 2.3, 0.3], [x, 1.4, 0.3], 0.035, m.copper, parts[2]);
  }
  lathe(
    [
      [0.94, 4.9],
      [1.17, 5.3],
      [1.1, 6.15],
      [0.72, 6.8],
    ],
    m.ceramic,
    parts[3],
  );
  // Keep the window shell outside the pressure hull to prevent overlapping surfaces.
  mesh(
    new T.CylinderGeometry(1.17, 1.21, 0.52, 40, 1, true, Math.PI * 0.62, Math.PI * 1.5),
    m.glass,
    parts[3],
    [0, 5.68, 0],
  );
  for (const y of [5.4, 5.96]) ring(y < 5.5 ? 1.21 : 1.17, 0.04, m.alloy, parts[3], y);
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 0.62 + (i * Math.PI * 1.5) / 6;
    rod(
      [Math.sin(a) * 1.215, 5.42, Math.cos(a) * 1.215],
      [Math.sin(a) * 1.175, 5.94, Math.cos(a) * 1.175],
      0.032,
      m.ceramic,
      parts[3],
    );
  }
  for (const side of [-1, 1]) box([0.12, 0.12, 0.12], m.light, parts[3], [side * 0.7, 5.1, 0.9]);
  lathe(
    [
      [0.72, 6.8],
      [0.68, 7.05],
      [0.48, 7.4],
      [0.15, 7.62],
      [0, 7.65],
    ],
    m.ceramic,
    parts[4],
  );
  lathe(
    [
      [1.3, 1.3],
      [1.36, 1.43],
      [1.34, 1.64],
    ],
    m.heat,
    parts[4],
  );
  ring(0.72, 0.055, m.dark, parts[4], 6.8);
  for (const side of [-1, 1]) {
    box([0.07, 1.9, 1.45], m.dark, parts[5], [side * 1.48, 3.65, 0.7]);
    for (let i = 0; i < 9; i++)
      box([0.09, 0.025, 1.4], m.alloy, parts[5], [side * 1.53, 2.8 + i * 0.21, 0.7]);
  }
  rod([0, 7.55, 0], [0, 8.35, 0], 0.028, m.alloy, parts[5]);
  const dish = lathe(
    [
      [0, 0],
      [0.2, 0.04],
      [0.4, 0.17],
      [0.48, 0.27],
    ],
    m.ceramic,
    parts[5],
    [0.52, 6.9, -0.25],
  );
  dish.rotation.z = -0.75;
  mesh(new T.SphereGeometry(0.07, 12, 8), m.red, parts[5], [0, 8.38, 0]);
  // Close the re-entry shield. The original lathe left a line of sight through the cabin.
  mesh(new T.CylinderGeometry(1.31, 1.18, 0.19, 40), m.heat, parts[4], [0, 1.29, 0]);
  mesh(new T.CylinderGeometry(0.56, 0.55, 0.09, 28), m.dark, parts[4], [0, 1.16, 0]);
  ring(0.58, 0.037, m.copper, parts[4], 1.18);
  for (let a = 0; a < 8; a++) {
    const th = (Math.PI * a) / 4;
    const fin = box([0.048, 0.06, 0.54], m.alloy, parts[4], [
      0.887 * Math.sin(th),
      1.195,
      0.887 * Math.cos(th),
    ]);
    fin.rotation.y = th;
  }
  for (const side of [-1, 1]) {
    const x = side * 1.45;
    mesh(new T.CylinderGeometry(0.25, 0.25, 0.08, 20), m.heat, parts[2], [x, 1.48, 0]);
    ring(0.635, 0.03, m.alloy, parts[2], 0.56, x);
    for (let i = 0; i < 3; i++)
      box([0.12, 0.09, 0.22], m.light, parts[5], [side * 1.51, 3.15 + i * 0.15, 1.44]);
    for (let i = 0; i < 4; i++)
      box([0.32, 0.045, 0.16], m.alloy, parts[0], [side * 0.71, 3.36 + i * 0.14, 1.071]).rotation.y =
        side * 0.57;
    box([0.1, 0.16, 0.04], m.copper, parts[0], [side * 0.14, 3.62, 1.404]);
  }
  ring(1.15, 0.044, m.copper, parts[3], 5.29);
  ring(1.09, 0.04, m.dark, parts[3], 6.15);
  parts.forEach(batchGroup);
  const gear = [];
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2,
      hinge = new T.Group();
    hinge.position.set(Math.sin(a) * 1.05, 1.65, Math.cos(a) * 1.05);
    hinge.rotation.y = a;
    parts[0].add(hinge);
    rod([0, 0, 0], [0, -1.55, 1.35], 0.075, m.dark, hinge);
    rod([0, -0.15, 0.12], [0, -1, 1], 0.045, m.alloy, hinge);
    for (const x of [-0.32, 0.32]) rod([x, 0, -0.1], [0, -1.3, 1.2], 0.045, m.alloy, hinge);
    mesh(new T.CylinderGeometry(0.35, 0.42, 0.12, 12), m.dark, hinge, [0, -1.59, 1.35]);
    batchGroup(hinge);
    gear.push(hinge);
  }
  let extension = 1;
  return {
    root,
    parts,
    gear,
    updateHeat(value) {
      m.heat.emissive.set('#ff3e08');
      m.heat.emissiveIntensity = Math.max(0, value - 0.25) * 2;
      m.ceramic.emissive.set('#e3410d');
      m.ceramic.emissiveIntensity = Math.max(0, value - 0.6) * 0.5;
    },
    updateGear(dt, deployed) {
      extension = T.MathUtils.damp(extension, deployed ? 1 : 0, 4, dt);
      gear.forEach((g) => (g.rotation.x = (1 - extension) * 1.9));
    },
    get extension() {
      return extension;
    },
  };
}
