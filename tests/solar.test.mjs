import test from 'node:test';
import assert from 'node:assert/strict';
import { layout, nearestBody, canLand, safeFlightStep } from '../dist/solar-system.js';
import { exposure, bodies } from '../dist/simulation.js';
test('Sun and all eight planets coexist at distinct non-overlapping positions', () => {
  assert.equal(layout.filter((b) => b.orbit <= 950).length, 9);
  for (const a of layout)
    for (const b of layout)
      if (a !== b)
        assert.ok(
          Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) > a.radius + b.radius + 28,
        );
});
test('every planet supports nearby landing, Sun does not', () => {
  for (const b of layout) {
    const p = { ...b.position, y: b.radius + 5 };
    assert.equal(nearestBody(p).id, b.id);
    assert.equal(canLand(p), b.id !== 'sun');
    assert.equal(canLand({ ...b.position, y: b.radius + 20 }), false);
  }
});
test('boost cannot tunnel through a planet', () => {
  const b = layout.find((b) => b.id === 'earth'),
    start = { ...b.position, z: b.position.z + 100 };
  const end = safeFlightStep(start, { x: 0, y: 0, z: -200 });
  assert.ok(end.z > b.position.z + b.radius);
  assert.ok(end.z < start.z);
});
test('flight away from a collision surface is allowed', () => {
  const b = layout[0],
    p = { x: 0, y: 0, z: b.radius + 2 };
  assert.ok(safeFlightStep(p, { x: 0, y: 0, z: 10 }).z > p.z);
  assert.equal(safeFlightStep(p, { x: 0, y: 0, z: -10 }).z, p.z);
});
test('solar heating uses actual Sun distance independent of nearest planet', () => {
  const s = { mode: 'space', sunDistance: 40, distance: 1000, hp: 100, o2: 100, thermal: 0 };
  exposure(
    s,
    bodies.find((b) => b.id === 'mercury'),
    1,
  );
  assert.ok(s.thermal > 100 - 1);
});
