import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../dist/vendor/three.module.js';
import { createSpacecraft } from '../dist/spacecraft.js';
import { createAstronautSuit } from '../dist/astronaut.js';
import { createAvatarMotion } from '../dist/avatar-motion.js';
import { presets, readGraphics, applyGraphics } from '../dist/graphics.js';
import { buildPlanetScene } from '../dist/planet-scenes.js';
import { heightAt } from '../dist/environments.js';
function rig() {
  const bytes = fs.readFileSync(new URL('../dist/assets/person.glb', import.meta.url)),
    doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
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
  doc.scenes[doc.scene || 0].nodes.forEach((i) => root.add(nodes[i]));
  return root;
}
test('spacecraft keeps six buildable modules within geometry budget', () => {
  const ship = createSpacecraft();
  assert.equal(ship.parts.length, 6);
  let triangles = 0,
    draws = 0;
  ship.root.traverse((o) => {
    if (o.isMesh) {
      triangles += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
      draws++;
      for (const a of Object.values(o.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    }
  });
  assert.ok(triangles < 25000);
  assert.ok(draws < 40);
  const box = new T.Box3().setFromObject(ship.root);
  assert.ok(box.min.y >= 0 && box.max.y < 9);
  for (const part of ship.parts) assert.ok(part.children.some((o) => o.isMesh));
});
test('landing gear retracts and redeploys without moving the hull', () => {
  const ship = createSpacecraft(),
    start = ship.parts[3].matrix.clone();
  for (let i = 0; i < 120; i++) ship.updateGear(1 / 60, false);
  assert.ok(ship.extension < 0.001);
  assert.ok(ship.gear.every((g) => g.rotation.x > 1.8));
  for (let i = 0; i < 120; i++) ship.updateGear(1 / 60, true);
  assert.ok(ship.extension > 0.999);
  assert.deepEqual(ship.parts[3].matrix, start);
});
test('astronaut equipment follows the supplied rig without invalid geometry', () => {
  const root = rig(),
    outfit = new T.Mesh(new T.BoxGeometry(), new T.MeshBasicMaterial());
  root.add(outfit);
  const suit = createAstronautSuit(root),
    motion = createAvatarMotion(root);
  suit.setVisible(true);
  assert.equal(outfit.visible, false);
  assert.ok(suit.pieces.length >= 14);
  for (let i = 0; i < 90; i++) motion.update(1 / 60, { moving: true, speed: 2.6 });
  root.traverse((o) => {
    assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    if (o.isMesh) assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
  });
  const box = new T.Box3();
  for (const p of suit.pieces) box.union(new T.Box3().setFromObject(p));
  assert.ok(box.max.y < 2.4 && box.min.y > -0.3);
  suit.setVisible(false);
  assert.equal(outfit.visible, true);
  assert.ok(suit.pieces.every((p) => !p.visible));
});
test('quality handles blocked storage and constrains rendering cost', () => {
  assert.equal(readGraphics({ getItem: () => null }), 'balanced');
  assert.equal(readGraphics({ getItem: () => 'high' }), 'high');
  assert.equal(readGraphics({ getItem: () => 'unknown' }), 'balanced');
  assert.equal(
    readGraphics({
      getItem: () => {
        throw Error();
      },
    }),
    'balanced',
  );
  const renderer = {
      setPixelRatio(v) {
        this.ratio = v;
      },
      shadowMap: {},
      capabilities: { getMaxAnisotropy: () => 2 },
    },
    light = new T.DirectionalLight(),
    scene = new T.Scene();
  applyGraphics(renderer, light, scene, 'low', 2);
  assert.equal(renderer.ratio, 0.8);
  assert.equal(renderer.shadowMap.enabled, false);
  applyGraphics(renderer, light, scene, 'high', 2);
  assert.equal(renderer.ratio, 1.75);
  assert.equal(light.shadow.mapSize.x, 2048);
  assert.equal(renderer.shadowMap.enabled, true);
});
test('quality switching preserves survey sites, probe position and terrain heights', () => {
  const group = new T.Group(),
    view = buildPlanetScene('mars', group, { quality: presets.high }),
    sites = JSON.stringify(view.sites);
  view.probe.position.set(4, 3, 5);
  view.setQuality(presets.low);
  assert.equal(JSON.stringify(view.sites), sites);
  assert.deepEqual(view.probe.position.toArray(), [4, 3, 5]);
  let rocks = 0;
  group.traverse((o) => {
    if (o.isInstancedMesh) rocks += o.count;
  });
  assert.equal(rocks, 90);
  const ground = group.children.find((o) => o.geometry?.type === 'PlaneGeometry'),
    p = ground.geometry.attributes.position;
  assert.equal(p.count, 91 * 91);
  for (let i = 0; i < p.count; i += 100)
    assert.ok(Math.abs(p.getY(i) - heightAt('mars', p.getX(i), p.getZ(i))) < 0.00001);
  view.setQuality(presets.high);
  assert.equal(ground.geometry.attributes.position.count, 181 * 181);
});
