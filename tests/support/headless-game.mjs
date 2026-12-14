// Exercises the actual game orchestration with a fake renderer and DOM.
// This validates lifecycle/wiring, not pixels, GPU speed or perceived animation.
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as THREE from '../../dist/vendor/three.module.js';
import { heightAt } from '../../dist/environments.js';
import { satellitePosition, fieldSites } from '../../dist/mission-scenes.js';
process.on('uncaughtException', (error) => {
  console.error(error.stack);
  process.exit(1);
});
const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8');
class Element {
  constructor() {
    this.style = {};
    this.dataset = {};
    this.hidden = false;
    this.open = false;
    this.value = 0;
    this.classList = { toggle() {}, add() {}, remove() {} };
    this.innerHTML = '';
    this.textContent = '';
    this.tagName = 'DIV';
  }
  addEventListener() {}
  setPointerCapture() {}
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
  }
  replaceChildren(...items) {
    this.children = items;
  }
  querySelector() {
    return (this.svg ??= new Element());
  }
  querySelectorAll(selector) {
    const attr = selector.match(/\[data-([^\]]+)\]/)?.[1];
    if (!attr) return [];
    return [...this.innerHTML.matchAll(new RegExp('data-' + attr + '="([^"]+)"', 'g'))].map((m) => {
      const e = new Element();
      e.dataset[attr] = m[1];
      return e;
    });
  }
  getContext() {
    return new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => ((o[k] = v), true) });
  }
}
const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map((m) => [m[1], new Element()]));
for (const [id, e] of elements) e.id = id;
for (const m of html.matchAll(/<[^>]*\bid="([^"]+)"([^>]*)>/g))
  if (m[2].includes('hidden')) elements.get(m[1]).hidden = true;
const document = {
  hidden: false,
  getElementById(id) {
    assert.ok(elements.has(id), 'Missing DOM element: ' + id);
    return elements.get(id);
  },
  createElement: () => new Element(),
  querySelector: (s) => (s === 'dialog[open]' ? [...elements.values()].find((e) => e.open) || null : null),
  querySelectorAll: () => [],
  addEventListener() {},
};
const storage = new Map(),
  localStorage = {
    getItem: (k) => storage.get(k) || null,
    setItem: (k, v) => storage.set(k, v),
    removeItem: (k) => storage.delete(k),
  };
class FakeRenderer {
  constructor() {
    this.shadowMap = { enabled: false };
    this.capabilities = { getMaxAnisotropy: () => 4 };
    this.info = { render: { calls: 0 } };
  }
  setPixelRatio() {}
  setSize() {}
  render(s, c) {
    s.updateMatrixWorld(true);
    c.updateMatrixWorld(true);
  }
}
class FakeClock {
  constructor() {
    this.elapsedTime = 0;
  }
  getDelta() {
    this.elapsedTime += 0.05;
    return 0.05;
  }
}
const exports3 = {
  ...THREE,
  WebGLRenderer: FakeRenderer,
  Clock: FakeClock,
  PMREMGenerator: class {
    fromEquirectangular() {
      return { texture: new THREE.Texture() };
    }
    dispose() {}
  },
  TextureLoader: class {
    load() {
      return new THREE.Texture();
    }
  },
};
const context = createContext({
  document,
  localStorage,
  window: { addEventListener() {} },
  location: { reload() {} },
  confirm: () => false,
  devicePixelRatio: 1,
  innerWidth: 1366,
  innerHeight: 768,
  requestAnimationFrame() {},
  setTimeout() {
    return 0;
  },
  clearTimeout() {},
  console,
  performance,
});
const source = readFileSync(new URL('../../dist/game.js', import.meta.url), 'utf8');
const exposed = [
  'state',
  'start',
  'performTravel',
  'performLand',
  'flightPosition',
  'character',
  'probePosition',
  'flightMotion',
  'walkVelocity',
  'startFieldAction',
  'updateFieldAction',
  'scan',
  'selectExpedition',
  'save',
  'goHome',
  'frame',
  'setGraphics',
  'interact',
  'beginTransit',
  'animateTransit',
  'refreshSystem',
  'readOrbitalTime',
  'view',
  'key',
  'fly',
  'syncNearest',
  'flightShip',
  'transit',
  'openMap',
  'referenceVelocity',
  'echoRange',
  'updateExpeditionHUD',
  'land',
  'camera',
  'solarMeshes',
  'navigationTarget',
];
const game = new SourceTextModule(source + '\nexport {' + exposed.join(',') + '};', {
  context,
  identifier: new URL('../../dist/game.js', import.meta.url).href,
});
await game.link(async (spec) => {
  let exports =
    spec === 'three'
      ? exports3
      : spec.includes('GLTFLoader')
        ? {
            GLTFLoader: class {
              load() {}
            },
          }
        : await import(new URL(spec, new URL('../../dist/game.js', import.meta.url)));
  if (spec === './graphics.js')
    exports = { ...exports, createStudioEnvironment: () => ({ texture: new THREE.Texture() }) };
  return new SyntheticModule(
    Object.keys(exports),
    function () {
      for (const [k, v] of Object.entries(exports)) this.setExport(k, v);
    },
    { context },
  );
});
await game.evaluate();
const g = game.namespace;
g.frame();
assert.equal(elements.get('guidanceHint').hidden, true, 'intro must not show in-game objectives');
g.start();
g.state.installed = [0, 1, 2, 3, 4, 5];
g.performTravel('earth', false);
g.flightPosition.copy(satellitePosition());
g.flightMotion.reset();
const work = (seconds = 9) => {
  g.startFieldAction();
  for (let t = 0; t < seconds; t += 0.05) g.updateFieldAction(0.05);
};
work();
assert.equal(g.state.expeditions.records.echo.stage, 1);
g.performLand();
assert.equal(g.state.mode, 'earth');
assert.equal(g.state.expeditions.records.echo.stage, 2);
g.character.position.set(7, 2.1, 30);
work();
assert.equal(g.state.expeditions.records.echo.rewarded, true);
assert.equal(g.state.credits, 240);
// Actual cinematic callbacks must be pausable and finish on the local surface.
g.selectExpedition(g.state.expeditions, 'outpost');
g.performTravel('mars', false);
g.beginTransit('land', () => g.performLand());
elements.get('pauseDialog').showModal();
for (let i = 0; i < 165; i++) g.animateTransit(0.05);
assert.equal(g.state.mode, 'space');
elements.get('pauseDialog').close();
for (let i = 0; i < 165; i++) g.animateTransit(0.05);
assert.equal(g.state.mode, 'surface');
assert.equal(g.state.expeditions.records.outpost.stage, 1);
let [x, z] = fieldSites.station;
g.character.position.set(x, heightAt('mars', x, z), z);
g.walkVelocity.set(0, 0, 0);
work();
assert.equal(g.state.expeditions.records.outpost.stage, 2);
[x, z] = fieldSites.sediments;
g.character.position.set(x, heightAt('mars', x, z), z);
g.scan();
assert.equal(g.state.expeditions.records.outpost.stage, 3);
assert.ok(g.state.samples.includes('mars:0'));
g.setGraphics('low');
g.frame();
assert.equal(g.state.expeditions.records.outpost.stage, 3);
g.performTravel('mars');
assert.equal(g.state.expeditions.records.outpost.stage, 4);
g.performTravel('earth', false);
g.performLand();
g.character.position.set(7, 2.1, 30);
work();
assert.equal(g.state.credits, 600);
// Remote failure is not a safe departure; transmitted readings survive.
g.selectExpedition(g.state.expeditions, 'courier');
g.performTravel('venus', false);
g.performLand();
[x, z] = fieldSites.lander;
g.probePosition.set(x, heightAt('venus', x, z), z);
work();
[x, z] = fieldSites.pressure;
g.probePosition.set(x, heightAt('venus', x, z), z);
g.scan();
assert.equal(g.state.expeditions.records.courier.stage, 3);
g.state.probeHull = 0;
g.performTravel('venus');
assert.equal(g.state.expeditions.records.courier.stage, 3);
g.performLand();
g.performTravel('venus');
assert.equal(g.state.expeditions.records.courier.stage, 4);
g.performTravel('earth', false);
g.performLand();
g.character.position.set(7, 2.1, 30);
work();
assert.equal(g.state.credits, 1020);
g.save();
const saved = JSON.parse(storage.get('starfoundry-v1'));
assert.equal(saved.expeditions.records.courier.rewarded, true);
g.start(true);
assert.equal(g.state.credits, 1020);
assert.equal(g.state.expeditions.records.echo.rewarded, true);
g.frame();
console.log(
  'Main game: all three expeditions, scene transitions, rover loss, quality switch and save/resume passed.',
);

// A saved system resumes at the same epoch and with the same inertial velocity.
g.refreshSystem(233.25, true);
g.performTravel('jupiter', false);
g.flightMotion.velocity.set(6.25, -2.71, 3.085);
g.view.target = 4;
g.view.tracking = g.view.inertial = true;
const before = g.flightPosition.clone();
g.save();
const checkpoint = storage.get('starfoundry-v1');
g.goHome();
storage.set('starfoundry-v1', checkpoint);
g.start(true);
assert.equal(g.readOrbitalTime(), 233.25);
assert.equal(g.state.mode, 'space');
assert.deepEqual(g.flightMotion.velocity.toArray(), [6.25, -2.71, 3.085]);
assert.ok(g.flightPosition.distanceTo(before) < 1e-8);
assert.equal(g.view.target, 4);
assert.ok(g.view.tracking && g.view.inertial);
g.openMap();
g.frame();
assert.equal(g.readOrbitalTime(), 233.25, 'Map pauses time');
g.openMap();
g.frame();
assert.ok(g.readOrbitalTime() > 233.25);
const legacy = JSON.parse(checkpoint);
for (const name of ['orbitalTime', 'momentum', 'destination', 'inertial', 'tracking']) delete legacy[name];
g.goHome();
storage.set('starfoundry-v1', JSON.stringify(legacy));
g.start(true);
assert.equal(g.readOrbitalTime(), 0);
assert.ok(!g.view.inertial && !g.view.tracking);
assert.ok(g.flightPosition.distanceTo(before) < 1e-8);
assert.equal(g.state.credits, 1020);
g.goHome();
// Fly to the moving relay at several orbital phases. These include obstruction
// by Earth, a clear line of sight and a launch from the night side.
for (const epoch of [0, 40, 95, 123, 177, 218, 253, 323, 390, 614]) {
  g.goHome();
  g.start();
  g.state.installed = [0, 1, 2, 3, 4, 5];
  g.refreshSystem(epoch, true);
  g.performTravel('earth', false);
  g.view.tracking = true;
  let reached = false,
    minAltitude = 1000;
  for (let i = 0; i < 360; i++) {
    g.refreshSystem(g.readOrbitalTime() + 0.033333);
    const dist = g.echoRange();
    const speed = g.flightMotion.velocity.distanceTo(g.referenceVelocity());
    g.key[' '] = dist <= 4 + speed ** 2 / 340;
    g.key.w = i >= 60 && !g.key[' '];
    g.fly(0.033333);
    minAltitude = Math.min(minAltitude, g.state.distance);
    if (dist < 5.9 && speed < 0.5) {
      reached = true;
      break;
    }
  }
  assert.ok(reached, 'Rendezvous failed at ' + epoch + ' s, remaining ' + g.echoRange());
  assert.ok(minAltitude > 2.1, 'Collision during relay rendezvous at ' + epoch);
  g.key.w = false;
  g.key[' '] = false;
  g.startFieldAction();
  for (let i = 0; i < 130; i++) {
    g.refreshSystem(g.readOrbitalTime() + 0.05);
    g.fly(0.05);
    g.updateFieldAction(0.05);
  }
  assert.equal(g.state.expeditions.records.echo.stage, 1, 'Recorder recovery at ' + epoch);
}
console.log('Moving rendezvous and checkpoint recovery passed.');
for (const id of [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'elysian',
  'cinder',
  'nivalis',
]) {
  g.goHome();
  g.performTravel(id, false);
  g.flightPosition.lerp(g.solarMeshes.get(id).group.position, 0.22);
  g.fly(0.001);
  g.syncNearest();
  g.interact();
  assert.equal(g.transit.kind, 'land');
  const remote = g.transit.remote;
  let steps = 0;
  while (g.transit && steps++ < 170) {
    g.frame();
    assert.ok(g.camera.position.toArray().every(Number.isFinite));
    if (!remote) assert.equal(+elements.get('transitFade').style.opacity, 0);
  }
  assert.equal(g.transit, null);
  assert.equal(g.state.mode, id === 'earth' ? 'earth' : remote ? 'probe' : 'surface');
  if (!remote)
    g.character.position.copy(id === 'earth' ? new THREE.Vector3(15.2, 2.3, 25) : new THREE.Vector3(4, 0, 1));
  g.interact();
  assert.equal(g.transit.kind, 'launch');
  steps = 0;
  while (g.transit && steps++ < 170) {
    g.frame();
    assert.ok(g.camera.quaternion.toArray().every(Number.isFinite));
    if (!remote) assert.equal(+elements.get('transitFade').style.opacity, 0);
  }
  assert.equal(g.transit, null);
  assert.equal(g.state.mode, 'space');
  assert.equal(g.state.body, id);
  assert.equal(g.camera.near, 0.08);
  console.log('Round trip complete:', id);
}
