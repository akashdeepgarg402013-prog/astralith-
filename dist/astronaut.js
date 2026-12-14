import * as T from './vendor/three.module.js';
import { mesh, rod, batchGroup } from './model-kit.js';
export function createAstronautSuit(model) {
  const bones = new Map(),
    original = [];
  model.traverse((o) => {
    if (o.isBone) bones.set(o.name, o);
    if (o.isMesh) original.push({ object: o, visible: o.visible });
  });
  const cloth = new T.MeshStandardMaterial({ color: '#d7d9d2', roughness: 0.92 }),
    dark = new T.MeshStandardMaterial({ color: '#292e32', roughness: 0.8 }),
    metal = new T.MeshStandardMaterial({ color: '#8e9b9d', metalness: 0.7, roughness: 0.4 }),
    red = new T.MeshStandardMaterial({ color: '#a54632', roughness: 0.8 }),
    gold = new T.MeshStandardMaterial({ color: '#b79653', metalness: 0.87, roughness: 0.16 }),
    display = new T.MeshBasicMaterial({ color: '#7fc0bb' }),
    pieces = [],
    scale = 1 / model.scale.x;
  const bytes = new Uint8Array(64 * 64 * 4);
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 64; x++) {
      const k = (y * 64 + x) * 4;
      bytes[k] = bytes[k + 1] = bytes[k + 2] = (x + y) % 2 ? 180 : 220;
      bytes[k + 3] = 255;
    }
  const weave = new T.DataTexture(bytes, 64, 64);
  weave.wrapS = weave.wrapT = T.RepeatWrapping;
  weave.repeat.set(4, 4);
  weave.needsUpdate = true;
  cloth.bumpMap = weave;
  cloth.bumpScale = 0.002;
  function addGroup(bone) {
    const g = new T.Group();
    bone.add(g);
    pieces.push(g);
    return g;
  }
  function ring(r, y, mat, parent) {
    const o = mesh(new T.TorusGeometry(r, 0.018 * scale, 5, 16), mat, parent, [0, y, 0]);
    o.rotation.x = Math.PI / 2;
  }
  for (const side of ['Left', 'Right']) {
    for (const [a, b, r] of [
      ['Arm', 'ForeArm', 0.115],
      ['ForeArm', 'Hand', 0.096],
      ['UpLeg', 'Leg', 0.145],
      ['Leg', 'Foot', 0.117],
    ]) {
      const parent = bones.get(side + a),
        child = bones.get(side + b);
      if (!parent || !child) continue;
      const group = addGroup(parent),
        length = child.position.length(),
        radius = r * scale;
      group.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), child.position.clone().normalize());
      mesh(
        new T.CapsuleGeometry(radius, length * 0.68 - 2 * radius * 0.2, 4, 12),
        cloth,
        group,
        [0, length * 0.47, 0],
        [1, 1, 0.94],
      );
      mesh(new T.SphereGeometry(radius * 0.93, 12, 8), dark, group, [0, 0, 0], [1, 0.85, 1]);
      ring(radius * 0.99, length * 0.12, dark, group);
      ring(radius * 0.98, length * 0.78, a === 'Arm' ? red : metal, group);
      for (let j = 0; j < 3; j++) ring(radius * 0.9, length * 0.86 + j * 0.022 * scale, dark, group);
      batchGroup(group);
    }
    const hand = bones.get(side + 'Hand');
    if (hand) {
      const g = addGroup(hand);
      mesh(
        new T.CapsuleGeometry(0.07 * scale, 0.07 * scale, 4, 12),
        cloth,
        g,
        [0, 0.08 * scale, 0],
        [1, 1, 0.72],
      );
      mesh(new T.CapsuleGeometry(0.025 * scale, 0.05 * scale, 3, 8), dark, g, [
        side === 'Left' ? -0.07 * scale : 0.07 * scale,
        0.055 * scale,
        0.015 * scale,
      ]);
      batchGroup(g);
    }
  }
  model.updateWorldMatrix(true, true);
  function aligned(name, offset) {
    const bone = bones.get(name);
    if (!bone) return null;
    const g = addGroup(bone),
      rootQ = model.getWorldQuaternion(new T.Quaternion());
    g.quaternion.copy(bone.getWorldQuaternion(new T.Quaternion()).invert().multiply(rootQ));
    const p = bone.getWorldPosition(new T.Vector3());
    model.worldToLocal(p);
    p.add(new T.Vector3(...offset).multiplyScalar(scale));
    g.position.copy(bone.worldToLocal(model.localToWorld(p)));
    g.scale.setScalar(scale);
    return g;
  }
  const torso = aligned('Spine1', [0, 0.035, 0]);
  if (torso) {
    mesh(new T.CapsuleGeometry(0.22, 0.22, 6, 20), cloth, torso, [0, 0, 0], [1.25, 1, 0.78]);
    mesh(new T.BoxGeometry(0.32, 0.24, 0.09), metal, torso, [0, 0.04, 0.2]);
    mesh(new T.BoxGeometry(0.17, 0.08, 0.015), display, torso, [-0.03, 0.07, 0.252]);
    for (let i = 0; i < 3; i++)
      mesh(new T.CylinderGeometry(0.018, 0.018, 0.02, 8), dark, torso, [
        -0.08 + i * 0.08,
        -0.02,
        0.26,
      ]).rotation.x = Math.PI / 2;
    mesh(new T.BoxGeometry(0.4, 0.5, 0.22), cloth, torso, [0, 0.02, -0.28]);
    mesh(new T.BoxGeometry(0.32, 0.14, 0.02), dark, torso, [0, 0.1, -0.402]);
    for (const side of [-1, 1]) {
      mesh(new T.CapsuleGeometry(0.075, 0.28, 4, 12), metal, torso, [side * 0.14, -0.02, -0.38]);
      rod([side * 0.21, 0.23, 0.12], [side * 0.21, -0.25, 0.12], 0.028, dark, torso);
    }
    const hose = new T.CatmullRomCurve3([
      new T.Vector3(0.18, -0.06, 0.23),
      new T.Vector3(0.32, -0.2, 0.12),
      new T.Vector3(0.29, -0.26, -0.24),
      new T.Vector3(0.18, -0.1, -0.35),
    ]);
    mesh(new T.TubeGeometry(hose, 18, 0.025, 6, false), dark, torso);
    batchGroup(torso);
  }
  const helmet = aligned('Head', [0, 0.07, 0]);
  if (helmet) {
    mesh(new T.SphereGeometry(0.265, 24, 16), cloth, helmet, [0, 0, 0], [1, 1.08, 1]);
    mesh(new T.SphereGeometry(0.236, 24, 16), gold, helmet, [0, 0.012, 0.105], [0.94, 0.78, 0.83]);
    mesh(new T.TorusGeometry(0.24, 0.027, 6, 32), dark, helmet, [0, 0.01, 0.17], [1, 0.79, 1]);
    const collar = mesh(new T.TorusGeometry(0.19, 0.04, 6, 24), metal, helmet, [0, -0.21, 0]);
    collar.rotation.x = Math.PI / 2;
    for (const side of [-1, 1]) {
      mesh(new T.SphereGeometry(0.065, 12, 8), metal, helmet, [side * 0.24, 0, 0], [0.5, 1, 1]);
      mesh(new T.BoxGeometry(0.06, 0.05, 0.06), display, helmet, [side * 0.17, 0.2, 0.16]);
    }
    batchGroup(helmet);
  }
  for (const side of ['Left', 'Right']) {
    const foot = aligned(side + 'Foot', [0, -0.025, 0.065]);
    if (foot) {
      mesh(new T.BoxGeometry(0.18, 0.15, 0.33), cloth, foot);
      mesh(new T.BoxGeometry(0.19, 0.045, 0.35), dark, foot, [0, -0.085, 0]);
      for (let i = 0; i < 4; i++)
        mesh(new T.BoxGeometry(0.195, 0.025, 0.035), metal, foot, [0, -0.1, -0.11 + i * 0.075]);
      batchGroup(foot);
    }
  }
  let enabled;
  return {
    pieces,
    setVisible(value) {
      if (enabled === value) return;
      enabled = value;
      pieces.forEach((p) => (p.visible = value));
      original.forEach(({ object, visible }) => (object.visible = value ? false : visible));
    },
  };
}
