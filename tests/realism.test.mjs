import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import { gravityAt, createFlightMotion, stoppingDistance } from '../dist/flight-motion.js';
import { layout } from '../dist/solar-system.js';
import { floorAt } from '../dist/landscape.js';
import { stepFoot, obstruction, groundCamera, chaseCamera } from '../dist/pilot.js';
import { buildPlanetScene } from '../dist/planet-scenes.js';
import { createPlumes } from '../dist/propulsion.js';
import { createOrbitalView } from '../dist/orbital-view.js';
import { bodies } from '../dist/simulation.js';
import { existsSync } from 'node:fs';

const inputs = { thrust: 0, strafe: 0, lift: 0, yaw: 0, pitch: 0, inertial: true };
test('coasting holds linear momentum in zero gravity while changing heading', () => {
  const f = createFlightMotion();
  f.reset();
  f.velocity.set(2, -3, 6);
  for (let i = 0; i < 120; i++) f.update(1 / 60, { ...inputs, yaw: 1.42 });
  assert.deepEqual(f.velocity.toArray(), [2, -3, 6]);
  assert.ok(f.direction.x < -0.9);
});
test('local gravity acts towards the planet and is weaker farther away', () => {
  const loc = layout.find((b) => b.id === 'earth'),
    p = new T.Vector3().copy(loc.position);
  const at = (r) => gravityAt(p.clone().add(new T.Vector3(0, r, 0))).y;
  assert.ok(at(12) < 0 && at(24) < 0);
  // Remove the other wells, including the Sun, before checking the local inverse square law.
  const local = (r) =>
    at(r) -
    layout
      .filter((b) => b !== loc)
      .reduce((sum, b) => {
        const distance = Math.hypot(p.x - b.position.x, r, p.z - b.position.z);
        const g = bodies.find((v) => v.id === b.id).g;
        return sum - (1.7 * g * (b.radius / distance) ** 2 * r) / distance;
      }, 0);
  assert.ok(Math.abs(local(12) / local(24) - 4) < 1e-9);
});
test('braking distance matches travel under braking at three frame rates', () => {
  for (const fps of [30, 60, 144]) {
    const f = createFlightMotion();
    f.velocity.set(0, 0, -70);
    let d = 0;
    for (let n = 0; n < fps; n++)
      d -= f.update(1 / fps, { ...inputs, boost: true, thrust: 1, brake: true }).z;
    assert.equal(f.velocity.length(), 0);
    assert.ok(Math.abs(stoppingDistance(70) - d) < 0.04);
  }
});
test('player feet rest on the raised deck and slide along workbench edges', () => {
  assert.ok(floorAt(16, 23) > floorAt(10, 36));
  const state = { mode: 'earth', body: 'earth', yaw: 0, installed: [0], upgrades: { boots: 0 } };
  const p = new T.Vector3(7, 2.12, 31.25),
    v = new T.Vector3(),
    air = { height: 0, speed: 0, held: false };
  for (let i = 0; i < 35; i++) stepFoot(state, 1 / 60, { w: true, d: true }, p, v, air, false);
  assert.ok(p.x > 7.4 && p.z > 31.15);
  assert.equal(obstruction(state, p.x, p.z, p.y), false);
  assert.equal(obstruction(state, 19, 24, 2.31), true);
});
test('a held jump lands once and takes longer on Mars', () => {
  function fullJump(body) {
    const p = new T.Vector3(5, 0, 5),
      v = new T.Vector3(),
      air = { height: 0, speed: 0, held: false },
      s = {
        body,
        mode: body === 'earth' ? 'earth' : 'surface',
        yaw: 0,
        installed: [],
        upgrades: { boots: 0 },
      };
    let duration = 0,
      takeoffs = 0;
    for (let i = 0; i < 300; i++) {
      const prev = air.height;
      stepFoot(s, 1 / 60, { ' ': true }, p, v, air, false);
      if (air.height > 0) {
        duration++;
        if (prev === 0) takeoffs++;
      }
    }
    assert.equal(takeoffs, 1);
    assert.equal(air.height, 0);
    return duration;
  }
  assert.ok(fullJump('mars') > fullJump('earth'));
});
test('ground camera retracts before the spacecraft and flight camera stays outside a planet', () => {
  const state = { mode: 'surface', yaw: Math.PI, pitch: 0 };
  const camera = new T.PerspectiveCamera(),
    player = new T.Group(),
    view = { first: false, distance: 8, boom: 8, range: 12, cut: true };
  player.position.set(0, 0, 4);
  groundCamera(state, player, camera, view, 0.05, null, new T.Vector3(), false);
  assert.ok(view.boom < 2.3);
  assert.ok(camera.position.z > 2);
  const f = createFlightMotion();
  f.reset();
  const earth = layout.find((p) => p.id === 'earth');
  const pos = new T.Vector3().copy(earth.position).add(new T.Vector3(0, 0, -12));
  chaseCamera(camera, pos, f, view, 1 / 60, layout);
  assert.ok(camera.position.distanceTo(earth.position) > earth.radius);
});
test('rocky worlds have no rover under the lander and giant probes have no ground', () => {
  for (const id of ['mars', 'mercury', 'nivalis', 'cinder', 'elysian']) {
    const parent = new T.Group(),
      env = buildPlanetScene(id, parent);
    assert.equal(env.probe.visible, false);
    assert.ok(parent.children.some((o) => o.isMesh));
  }
  const parent = new T.Group(),
    j = buildPlanetScene('jupiter', parent);
  j.update(0.02, 3, new T.Vector3(6, -18, 3));
  assert.ok(j.probe.visible);
  assert.ok(j.probe.position.y < -17);
  assert.ok(parent.children.some((o) => o.isSprite));
});
test('the engine glow follows the transformed craft and stops at zero throttle', () => {
  const jets = createPlumes(),
    ship = new T.Group();
  ship.position.set(1, 4, -8);
  ship.rotation.x = 0.9;
  jets.fire(ship, 0.7, 8, true);
  assert.ok(jets.group.visible);
  assert.deepEqual(jets.group.position, ship.position);
  assert.ok(jets.group.quaternion.equals(ship.quaternion));
  jets.fire(ship, 0, 9, false);
  assert.equal(jets.group.visible, false);
});
test('every mapped world uses local assets and its lighting remains Sun-facing', () => {
  const loader = {
    load(path) {
      assert.ok(existsSync(new URL(path, new URL('../dist/', import.meta.url))), path);
      return new T.Texture();
    },
  };
  const space = new T.Group(),
    visuals = createOrbitalView(space, loader);
  for (const p of layout) {
    const group = new T.Group();
    group.position.copy(p.position);
    const globe = visuals.globe(
      bodies.find((b) => b.id === p.id),
      p,
      group,
    );
    if (p.orbit)
      assert.ok(globe.material.uniforms.lightDir.value.dot(group.position.clone().normalize()) < -0.99999);
  }
});
