import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../dist/vendor/three.module.js';
import {
  expeditions,
  restoreExpeditions,
  activeStep,
  selectExpedition,
  recordExpeditionEvent,
  collectExpeditionReward,
  actionStatus,
  tickFieldTask,
} from '../dist/expeditions.js';
import { approachStatus, impactDamage } from '../dist/approach.js';
import { createFlightMotion } from '../dist/flight-motion.js';
import { createRelay, createFieldEquipment, fieldSites, satellitePosition } from '../dist/mission-scenes.js';
import { environmentAt, probeStep } from '../dist/environments.js';
import { createSoundscape } from '../dist/soundscape.js';
const finishStep = (book) => {
  const a = activeStep(book);
  return recordExpeditionEvent(book, { ...a.step, mission: a.mission.id, stage: a.record.stage, safe: true });
};
test('Echo One requires recovery, Earth arrival and debrief in order', () => {
  const book = restoreExpeditions();
  assert.equal(recordExpeditionEvent(book, { kind: 'arrival', body: 'earth', mode: 'earth' }), null);
  assert.equal(
    recordExpeditionEvent(book, { kind: 'action', body: 'earth', mode: 'space', mission: 'echo', stage: 2 }),
    null,
  );
  assert.ok(finishStep(book));
  assert.equal(book.records.echo.stage, 1);
  assert.equal(recordExpeditionEvent(book, { kind: 'arrival', body: 'mars', mode: 'surface' }), null);
  assert.ok(finishStep(book));
  assert.ok(finishStep(book).complete);
  const career = { credits: 20, xp: 0 };
  assert.equal(collectExpeditionReward(book, career), true);
  assert.equal(career.credits, 260);
  assert.equal(collectExpeditionReward(book, career), false);
  assert.equal(career.credits, 260);
});
test('Mars sequence requires the specific sediment sample and an actual return', () => {
  const book = restoreExpeditions();
  selectExpedition(book, 'outpost');
  finishStep(book);
  finishStep(book);
  assert.equal(
    recordExpeditionEvent(book, { kind: 'scan', body: 'mars', mode: 'surface', sample: 'mars:1' }),
    null,
  );
  finishStep(book);
  assert.equal(activeStep(book).step.kind, 'departure');
  assert.equal(
    recordExpeditionEvent(book, { kind: 'departure', body: 'mars', mode: 'space', safe: false }),
    null,
  );
  finishStep(book);
  assert.equal(activeStep(book).step.target, 'workbench');
});
test('Venus probe failure never counts as successful extraction', () => {
  const book = restoreExpeditions();
  selectExpedition(book, 'courier');
  finishStep(book);
  finishStep(book);
  finishStep(book);
  assert.equal(
    recordExpeditionEvent(book, { kind: 'departure', body: 'venus', mode: 'space', safe: false }),
    null,
  );
  assert.equal(book.records.courier.stage, 3);
  finishStep(book);
  assert.equal(book.records.courier.stage, 4);
});
test('mission saves keep stages, rewards and the tracked selection; old saves get defaults', () => {
  const book = restoreExpeditions();
  finishStep(book);
  selectExpedition(book, 'courier');
  finishStep(book);
  assert.deepEqual(restoreExpeditions(JSON.parse(JSON.stringify(book))), book);
  assert.equal(
    restoreExpeditions({ records: { echo: { stage: 999, rewarded: true } }, active: 'unknown' }).records.echo
      .stage,
    3,
  );
  assert.equal(restoreExpeditions({ active: null }).active, null);
  assert.equal(restoreExpeditions().active, 'echo');
});
test('rendezvous fieldwork rejects fast flight and cancels when leaving range', () => {
  const book = restoreExpeditions(),
    s = activeStep(book).step,
    context = { body: 'earth', mode: 'space', distance: 4, speed: 1, grounded: true };
  assert.equal(actionStatus(s, { ...context, speed: 10 }).ready, false);
  assert.equal(actionStatus(s, { ...context, distance: 7 }).ready, false);
  const task = { mission: 'echo', stage: 0, elapsed: 0 };
  for (let i = 0; i < 121; i++) tickFieldTask(task, book, context, 0.05);
  assert.ok(task.elapsed >= 6);
  assert.equal(tickFieldTask(task, book, { ...context, distance: 8 }, 0.05).cancelled, true);
  const task2 = { mission: 'echo', stage: 0, elapsed: 2 };
  selectExpedition(book, 'outpost');
  assert.equal(tickFieldTask(task2, book, context, 0.05).cancelled, true);
});
test('surface equipment cannot be calibrated while airborne or moving', () => {
  const s = expeditions[1].steps[1],
    c = { body: 'mars', mode: 'surface', distance: 2, speed: 0, grounded: true };
  assert.ok(actionStatus(s, c).ready);
  assert.equal(actionStatus(s, { ...c, grounded: false }).ready, false);
  assert.equal(actionStatus(s, { ...c, speed: 1 }).ready, false);
  assert.equal(actionStatus(s, { ...c, mode: 'space' }).ready, false);
});
test('landing gate requires both range and speed; Space brakes even with boost held', () => {
  assert.equal(approachStatus(10, 9).ready, false);
  assert.equal(approachStatus(15, 1).ready, false);
  assert.ok(approachStatus(14, 8).ready);
  assert.equal(approachStatus(2, 0, { star: true }).ready, false);
  const f = createFlightMotion(),
    input = { yaw: 0, pitch: 0, thrust: 1, strafe: 0, lift: 0, boost: true };
  f.reset();
  for (let i = 0; i < 240; i++) f.update(1 / 60, input);
  assert.ok(f.velocity.length() > 150);
  for (let i = 0; i < 60; i++) f.update(1 / 60, { ...input, brake: true });
  assert.ok(f.velocity.length() < 0.1);
  assert.equal(impactDamage(8), 0);
  assert.ok(impactDamage(160) > 30);
  assert.ok(impactDamage(1000) <= 45);
});
test('Venus unupgraded rover has time to reach, repair and sample with reserves', () => {
  const s = { probeHull: 100, probePower: 100 },
    e = environmentAt('venus');
  const leg1 = Math.hypot(fieldSites.lander[0], fieldSites.lander[1] - 7),
    leg2 = Math.hypot(
      fieldSites.pressure[0] - fieldSites.lander[0],
      fieldSites.pressure[1] - fieldSites.lander[1],
    );
  const missionSeconds = (leg1 + leg2) / 3 + 8 + 2.4 + 6; // Includes braking and interaction margin.
  for (let t = 0; t < missionSeconds; t += 0.05) probeStep(s, e, 0.05);
  assert.ok(s.probeHull > 20 && s.probeHull < 60);
  assert.ok(s.probePower > 80);
  for (let t = 0; t < 100; t += 0.05) probeStep(s, e, 0.05);
  assert.equal(s.probeHull, 0);
});
test('mission props are finite, placed consistently and remain inexpensive', () => {
  const relay = createRelay();
  assert.ok(relay.root.position.distanceTo(satellitePosition()) < 1e-6);
  relay.update(4, true);
  assert.equal(relay.root.visible, false);
  const parent = new T.Group(),
    station = createFieldEquipment('mars', parent),
    lander = createFieldEquipment('venus', parent);
  station.update(0.5);
  lander.update(1);
  parent.updateMatrixWorld(true);
  let triangles = 0,
    meshes = 0;
  for (const root of [parent, relay.root])
    root.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        triangles += (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
        assert.ok(o.matrixWorld.elements.every(Number.isFinite));
      }
    });
  assert.ok(meshes < 90);
  assert.ok(triangles < 10000);
});
test('audio gracefully handles unsupported AudioContext and disabled state', () => {
  const s = createSoundscape();
  assert.equal(s.setEnabled(true), false);
  s.update(0.1, { paused: false, mode: 'space', heat: 95, oxygen: 5, integrity: 20 });
  s.cue(100);
  assert.equal(s.setEnabled(false), false);
});
test('enabled audio silences continuous channels on pause and never adds wind in vacuum', () => {
  const original = globalThis.AudioContext,
    gains = [];
  const param = () => ({
    value: 0,
    setValueAtTime(v) {
      this.value = v;
    },
    exponentialRampToValueAtTime(v) {
      this.value = v;
    },
    setTargetAtTime(v) {
      this.value = v;
    },
  });
  const node = () => ({
    connect(next) {
      return next;
    },
    disconnect() {},
    start() {},
    stop() {},
    frequency: param(),
  });
  globalThis.AudioContext = class {
    constructor() {
      this.currentTime = 0;
      this.state = 'running';
      this.destination = {};
      this.sampleRate = 100;
    }
    resume() {
      this.state = 'running';
    }
    suspend() {
      this.state = 'suspended';
    }
    createGain() {
      const n = { ...node(), gain: param() };
      gains.push(n);
      return n;
    }
    createOscillator() {
      return node();
    }
    createBiquadFilter() {
      return node();
    }
    createBuffer(c, size) {
      return { getChannelData: () => new Float32Array(size) };
    }
    createBufferSource() {
      return node();
    }
  };
  try {
    const a = createSoundscape();
    assert.equal(a.setEnabled(true), true);
    const input = {
      paused: false,
      mode: 'space',
      throttle: 0.8,
      heat: 0,
      oxygen: 100,
      integrity: 100,
      atmosphere: false,
      wind: 100,
      grounded: false,
      walkSpeed: 0,
    };
    a.update(0.05, input);
    assert.ok(gains[1].gain.value > 0);
    assert.equal(gains[2].gain.value, 0);
    a.update(0.05, { ...input, paused: true });
    assert.equal(gains[1].gain.value, 0);
    assert.equal(gains[2].gain.value, 0);
    assert.equal(a.setEnabled(false), false);
  } finally {
    if (original) globalThis.AudioContext = original;
    else delete globalThis.AudioContext;
  }
});
