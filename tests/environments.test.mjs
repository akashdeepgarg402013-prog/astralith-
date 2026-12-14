import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import { profiles, heightAt, environmentAt, suitStep, probeStep } from '../dist/environments.js';
import { buildPlanetScene } from '../dist/planet-scenes.js';
const suit = () => ({ hp: 100, o2: 100, thermal: 0, power: 100, radiation: 0 });
test('Mercury is airless, with distinct sunlit and night ground temperatures', () => {
  assert.equal(environmentAt('mercury').pressure, 0);
  assert.equal(environmentAt('mercury').wind, 0);
  assert.equal(environmentAt('mercury').temp, 430);
  assert.equal(environmentAt('mercury', { night: true }).temp, -180);
});
test('Venus and all giants use remote probes', () => {
  for (const id of ['venus', 'jupiter', 'saturn', 'uranus', 'neptune'])
    assert.equal(profiles[id].remote, true);
  assert.equal(profiles.venus.pressure, 92);
});
test('sprinting consumes more oxygen than walking', () => {
  const a = suit(),
    b = suit(),
    e = environmentAt('mars');
  suitStep(a, e, 10);
  suitStep(b, e, 10, { running: true });
  assert.ok(b.o2 < a.o2);
});
test('umbilical recharges oxygen, power and cools the suit', () => {
  const s = { ...suit(), o2: 20, power: 20, thermal: 80 };
  suitStep(s, environmentAt('mercury'), 10, { nearShip: true });
  assert.equal(s.o2, 100);
  assert.ok(s.power > 20);
  assert.equal(s.thermal, 0);
});
test('Mercury terrain shade reduces suit load without instant ground-temperature change', () => {
  const lit = suit(),
    shade = suit();
  suitStep(lit, environmentAt('mercury'), 30);
  suitStep(shade, environmentAt('mercury', { shade: true }), 30);
  assert.ok(lit.thermal > shade.thermal);
  assert.equal(environmentAt('mercury', { shade: true }).temp, 430);
});
test('descent increases modelled pressure and probe damage without damaging crew', () => {
  const shallow = { probeHull: 100, probePower: 100, hp: 100 },
    deep = { ...shallow };
  probeStep(shallow, environmentAt('jupiter'), 10);
  probeStep(deep, environmentAt('jupiter', { depth: 100 }), 10);
  assert.ok(deep.probeHull < shallow.probeHull);
  assert.equal(deep.hp, 100);
});
test('terrain changes between worlds and keeps the landing clearing flat', () => {
  for (const id of ['mercury', 'mars', 'venus']) assert.equal(heightAt(id, 0, 0), 0);
  assert.notEqual(heightAt('mercury', 44, -28), heightAt('mars', 44, -28));
});
test('all giant scenes have clouds and a probe, no terrain plane or station', () => {
  for (const id of ['jupiter', 'saturn', 'uranus', 'neptune']) {
    const group = new T.Group(),
      view = buildPlanetScene(id, group);
    assert.ok(view.probe.visible);
    assert.ok(group.children.length > 50);
    assert.equal(
      group.children.some((c) => c.geometry?.type === 'PlaneGeometry'),
      false,
    );
    view.update(0.016, 1, new T.Vector3());
  }
});
test('surface survey mesh elevations agree with walking collision heights', () => {
  const group = new T.Group();
  const view = buildPlanetScene('mars', group);
  const ground = group.children.find((c) => c.geometry?.type === 'PlaneGeometry');
  const p = ground.geometry.attributes.position;
  for (let i = 0; i < p.count; i += 127)
    assert.ok(Math.abs(p.getY(i) - heightAt('mars', p.getX(i), p.getZ(i))) < 0.00001);
  assert.equal(view.sites.length, 3);
});
