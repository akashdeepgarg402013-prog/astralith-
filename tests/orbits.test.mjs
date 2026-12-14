import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import { layout, byId, setOrbitalTime, pointAt, traceFlight, solarVisibility } from '../dist/solar-system.js';
import { createFlightMotion, interceptTime, clearHeading } from '../dist/flight-motion.js';
import { exposure, bodies } from '../dist/simulation.js';
import { satellitePosition, satelliteVelocity } from '../dist/mission-scenes.js';
import { outpostNormal, outpostSun } from '../dist/daylight.js';
import { passageFrame, approachBasis, cameraBoom, passageProfile } from '../dist/passage.js';
import { createEntrySheath } from '../dist/propulsion.js';

const vec = (x) => new T.Vector3().copy(x);
const almost = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, String(a) + ' vs ' + b);
const earth = byId.get('earth');
test.afterEach(() => setOrbitalTime(0));

test('phase zero preserves the original coordinates and orbital objects stay live', () => {
  const saved = earth.position;
  almost(saved.x, 260 * Math.cos(2.2));
  almost(saved.z, 260 * Math.sin(2.2));
  setOrbitalTime((260 * Math.PI) / 2, false);
  assert.equal(saved, earth.position);
  almost(earth.previous.x, 260 * Math.cos(2.2));
  almost(vec(saved).dot(earth.previous), 0);
  for (const b of layout) {
    almost(vec(b.position).length(), b.orbit);
    almost(vec(b.position).dot(b.velocity), 0);
    if (b.orbit) almost(vec(b.velocity).lengthSq() * b.orbit, 260);
  }
});
test('all inclined orbit tracks match the map and analytical velocities', () => {
  for (const t of [0, 251, 1900, 80000]) {
    setOrbitalTime(t);
    for (const b of layout) {
      const pos = pointAt(b, t * b.rate);
      almost(vec(pos).distanceTo(b.position), 0);
      const a = pointAt(b, (t - 0.005) * b.rate),
        c = pointAt(b, (t + 0.005) * b.rate);
      almost(vec(c).sub(a).multiplyScalar(100).distanceTo(b.velocity), 0);
    }
  }
});
test('Echo One follows Earth with the correct relative and absolute velocity', () => {
  for (const t of [32, 88, 179, 320]) {
    setOrbitalTime(t - 0.002);
    const p = satellitePosition();
    setOrbitalTime(t + 0.002);
    const dv = satellitePosition().sub(p).multiplyScalar(250);
    setOrbitalTime(t);
    almost(dv.distanceTo(satelliteVelocity()), 0);
    almost(satellitePosition().distanceTo(earth.position), Math.hypot(8, 9, 38));
  }
});
test('a moving planet cannot pass through a stationary craft', () => {
  const b = { previous: { x: 16, y: 0, z: 0 }, position: { x: -16, y: 0, z: 0 }, radius: 5 };
  const result = traceFlight(new T.Vector3(), new T.Vector3(), [b], true);
  assert.equal(result.hit, b);
  almost(vec(result.position).distanceTo(b.position), 7, 1e-4);
  assert.equal(traceFlight(new T.Vector3(), new T.Vector3(-32, 0, 0), [b], true).hit, null);
});
test('brakes cancel relative motion and release into moving-frame assist', () => {
  const f = createFlightMotion();
  f.reset();
  f.velocity.set(-25, 5, 12);
  const frame = new T.Vector3(1, 0.1, -0.55);
  const input = { frame, yaw: 0, pitch: 0, lift: 0, thrust: 0, strafe: 0 };
  for (let i = 0; i < 60; i++) f.update(1 / 60, { ...input, brake: true, inertial: true });
  almost(f.velocity.distanceTo(frame), 0);
  almost(
    f
      .update(1 / 60, input)
      .multiplyScalar(60)
      .distanceTo(frame),
    0,
  );
});
test('heading leads a transverse target and rejects an unreachable interception', () => {
  const d = new T.Vector3(0, 0, -40),
    v = new T.Vector3(3, 0, 0);
  const t = interceptTime(d, v, 5);
  almost(t, 10);
  almost(d.clone().addScaledVector(v, t).length(), t * 5);
  assert.equal(interceptTime(d, d, 5), 0);
});
test('course tracking steers around an intervening globe and can point straight at a destination', () => {
  const axis = new T.Vector3(1, 0, 0),
    origin = vec(earth.position).addScaledVector(axis, -30);
  const d = axis.clone().multiplyScalar(72);
  assert.equal(clearHeading(origin, d, 'earth', [earth]), null);
  assert.equal(clearHeading(origin, d, 'satellite', [earth]), 'earth');
  assert.equal(traceFlight(origin, d, [earth]).hit, null);
  almost(d.length(), 72);
});
test('Earth blocks direct solar heating in shadow and leaves the bright side exposed', () => {
  const outward = vec(earth.position).normalize(),
    p = vec(earth.position);
  almost(solarVisibility(p.clone().addScaledVector(outward, 14)), 0);
  almost(solarVisibility(p.clone().addScaledVector(outward, -14)), 1);
  const probe = { mode: 'space', thermal: 50, hp: 100, o2: 100, sunDistance: 65, transmission: 0 };
  exposure(probe, bodies[3], 1);
  assert.ok(probe.thermal < 50);
  probe.transmission = 1;
  exposure(probe, bodies[3], 1);
  assert.ok(probe.thermal > 50);
});
test('the outpost and mapped terminator agree at midday, dusk and night', () => {
  let min = 1,
    max = -1;
  for (let t = 0; t < 375; t += 2.5) {
    setOrbitalTime(t);
    const { height, direction } = outpostSun(t, earth.position);
    almost(height, outpostNormal(t).dot(vec(earth.position).normalize().negate()));
    almost(direction.length(), 1);
    min = Math.min(min, height);
    max = Math.max(max, height);
  }
  assert.ok(min < -0.5 && max > 0.5);
});
test('staging keeps the hull and camera aligned to the local vertical at both poles', () => {
  for (const y of [1, -1]) {
    const radial = new T.Vector3(0, y, 0);
    const basis = approachBasis(radial);
    almost(new T.Vector3(0, 1, 0).applyQuaternion(basis).distanceTo(radial), 0);
  }
});
test('continuous transfer keeps projected ship size and position across the scale change', () => {
  for (const id of ['earth', 'mars', 'mercury', 'cinder', 'elysian', 'nivalis']) {
    const body = byId.get(id);
    const endpoint = {
      offset: new T.Vector3(body.radius + 11, 0, 0),
      cameraOffset: new T.Vector3(11, 3, 2),
      cameraRotation: new T.Quaternion(),
      attitude: new T.Quaternion(),
      fov: 52,
    };
    const f = passageFrame(body, 0.5, endpoint);
    const boom = f.camera.clone().sub(f.ship).divideScalar(f.scale).applyQuaternion(f.basis.clone().invert());
    almost(boom.distanceTo(cameraBoom(0.5)), 0);
    almost(f.blend, 1);
    const localUp = new T.Vector3(0, 1, 0)
      .applyQuaternion(f.attitude)
      .applyQuaternion(f.basis.clone().invert());
    almost(localUp.x, -Math.sin(f.tilt));
    const exit = passageFrame(body, 1, endpoint);
    almost(exit.camera.distanceTo(exit.ship.clone().add(endpoint.cameraOffset)), 0);
    almost(exit.rotation.angleTo(endpoint.cameraRotation), 0);
    let prev = 0;
    for (let n = 0; n <= 200; n++) {
      const a = passageProfile(n / 200, body.radius, 11);
      assert.ok(a.altitude >= prev && a.scale > 0);
      prev = a.altitude;
    }
  }
});
test('entry wake follows the heat shield and switches off at touchdown', () => {
  const sheath = createEntrySheath(),
    ship = new T.Group();
  ship.scale.setScalar(0.002);
  ship.position.set(123, -11, 913);
  ship.rotation.z = 0.98;
  sheath.set(ship, 0.82, 20);
  assert.ok(sheath.root.visible);
  almost(sheath.root.scale.x, 0.002);
  almost(sheath.root.position.distanceTo(ship.position), 0);
  almost(sheath.root.quaternion.angleTo(ship.quaternion), 0);
  sheath.set(ship, 0, 30);
  assert.ok(!sheath.root.visible);
});
