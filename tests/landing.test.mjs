import test from 'node:test';
import assert from 'node:assert/strict';
import { landingPose } from '../dist/transit.js';
test('descent slows before touchdown and ends aligned with engines off', () => {
  let previous = 43;
  for (let i = 0; i <= 100; i++) {
    const p = landingPose(i / 100);
    assert.ok(p.height <= previous && p.height >= 0);
    previous = p.height;
    assert.ok(Object.values(p).every(Number.isFinite));
  }
  assert.ok(
    landingPose(0.2).height - landingPose(0.3).height > landingPose(0.7).height - landingPose(0.8).height,
  );
  const end = landingPose(1);
  for (const key of ['height', 'offset', 'tilt', 'thrust', 'settle']) assert.ok(Math.abs(end[key]) < 1e-8);
  assert.equal(landingPose(0).dust, 0);
  assert.ok(landingPose(0.85).dust > 0.8);
});
