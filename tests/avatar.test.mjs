import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import { createAvatarMotion } from '../dist/avatar-motion.js';
function rig() {
  const data = fs.readFileSync(new URL('../dist/assets/person.glb', import.meta.url));
  const doc = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  const nodes = doc.nodes.map((n) => {
    const o = new T.Bone();
    o.name = n.name || '';
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  doc.nodes.forEach((n, i) => (n.children || []).forEach((c) => nodes[i].add(nodes[c])));
  const root = new T.Group();
  for (const i of doc.scenes[doc.scene || 0].nodes) root.add(nodes[i]);
  root.updateMatrixWorld(true);
  return { root, nodes };
}
function direction(nodes, a, b) {
  return nodes
    .find((n) => n.name === b)
    .getWorldPosition(new T.Vector3())
    .sub(nodes.find((n) => n.name === a).getWorldPosition(new T.Vector3()))
    .normalize();
}
test('supplied GLB arms point down in idle, not out in a T pose', () => {
  const { root, nodes } = rig();
  const anim = createAvatarMotion(root);
  anim.update(1 / 60);
  for (const side of ['Left', 'Right']) {
    const v = direction(nodes, side + 'Arm', side + 'ForeArm');
    assert.ok(v.y < -0.9, JSON.stringify(v));
  }
});
test('walking coordinates opposing legs and arms on the supplied rig', () => {
  const { root, nodes } = rig();
  const anim = createAvatarMotion(root);
  for (let i = 0; i < 10; i++) anim.update(0.016, { moving: true });
  const l = direction(nodes, 'LeftUpLeg', 'LeftLeg'),
    r = direction(nodes, 'RightUpLeg', 'RightLeg');
  assert.ok(l.z * r.z < 0);
  const arm = direction(nodes, 'LeftArm', 'LeftForeArm');
  assert.ok(l.z * arm.z < 0);
});
test('jump pose bends knees while maintaining finite bone transforms', () => {
  const { root, nodes } = rig();
  createAvatarMotion(root).update(0.016, { jumping: true });
  for (const n of nodes) assert.ok(n.quaternion.toArray().every(Number.isFinite));
  assert.ok(direction(nodes, 'LeftUpLeg', 'LeftLeg').z > 0);
  assert.ok(direction(nodes, 'LeftLeg', 'LeftFoot').z < 0);
});

test('both hands visibly travel through a stride while feet stay separated', () => {
  const { root, nodes } = rig(),
    anim = createAvatarMotion(root);
  const ranges = { Left: [], Right: [] };
  for (let i = 0; i < 150; i++) {
    anim.update(1 / 60, { moving: true, speed: 2.6 });
    for (const side of ['Left', 'Right'])
      ranges[side].push(nodes.find((n) => n.name === side + 'Hand').getWorldPosition(new T.Vector3()).z);
    const left = nodes.find((n) => n.name === 'LeftFoot').getWorldPosition(new T.Vector3()),
      right = nodes.find((n) => n.name === 'RightFoot').getWorldPosition(new T.Vector3());
    assert.ok(left.x - right.x > 0.3, 'feet should not merge');
  }
  for (const side of ['Left', 'Right'])
    assert.ok(Math.max(...ranges[side]) - Math.min(...ranges[side]) > 0.45, side + ' hand must swing');
});
