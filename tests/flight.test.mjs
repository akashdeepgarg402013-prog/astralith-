import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import { createFlightMotion } from '../dist/flight-motion.js';
const input = { yaw: 0, pitch: 0, thrust: 1, strafe: 0, lift: 0, boost: false };
test('ship accelerates gradually and assist brakes after releasing thrust', () => {
  const f = createFlightMotion();
  f.reset();
  f.update(1 / 60, input);
  assert.ok(f.velocity.length() > 0 && f.velocity.length() < 2);
  for (let i = 0; i < 180; i++) f.update(1 / 60, input);
  assert.ok(f.velocity.length() > 34);
  for (let i = 0; i < 120; i++) f.update(1 / 60, { ...input, thrust: 0 });
  assert.ok(f.velocity.length() < 0.02);
});
test('turning is gradual and the nose follows the actual travel heading', () => {
  const f = createFlightMotion();
  f.reset();
  f.update(1 / 60, { ...input, yaw: 1, pitch: 0.5 });
  assert.ok(f.direction.x < 0 && f.direction.x > -0.15);
  assert.ok(f.direction.y > 0);
  const nose = new T.Vector3(0, 1, 0).applyQuaternion(f.orientation);
  assert.ok(nose.distanceTo(f.direction) < 1e-6);
  assert.ok(Math.abs(new T.Vector3(1, 0, 0).applyQuaternion(f.orientation).y) > 0);
});
test('reset clears momentum between launch and resumed expeditions', () => {
  const f = createFlightMotion();
  f.update(1, input);
  f.reset(1, 0.4);
  assert.equal(f.velocity.length(), 0);
  f.update(0, { ...input, yaw: 1, pitch: 0.4 });
  assert.ok(new T.Vector3(0, 1, 0).applyQuaternion(f.orientation).distanceTo(f.direction) < 1e-6);
});
