import test from 'node:test';
import assert from 'node:assert/strict';
import { exposure, bodies } from '../dist/simulation.js';
const base = () => ({ mode: 'space', distance: 100, hp: 100, o2: 100, thermal: 0 });
test('Sun damages and eventually kills at close range', () => {
  const s = { ...base(), distance: 22 };
  for (let i = 0; i < 300; i++) exposure(s, bodies[0], 0.1);
  assert.equal(s.hp, 0);
});
test('retreat allows shield to cool', () => {
  const s = { ...base(), distance: 500, thermal: 80 };
  for (let i = 0; i < 100; i++) exposure(s, bodies[0], 0.1);
  assert.ok(s.thermal < 80);
});
test('non breathable surfaces deplete oxygen; cabin replenishes it', () => {
  const s = { ...base(), mode: 'surface' };
  const mars = bodies.find((b) => b.id === 'mars');
  for (let i = 0; i < 100; i++) exposure(s, mars, 0.1);
  assert.ok(s.o2 < 90);
  s.mode = 'space';
  for (let i = 0; i < 100; i++) exposure(s, mars, 0.1);
  assert.equal(s.o2, 100);
});
test('gas giant atmosphere damages the hull', () => {
  const s = { ...base(), mode: 'atmosphere' };
  exposure(
    s,
    bodies.find((b) => b.id === 'jupiter'),
    1,
  );
  assert.ok(s.hp < 100);
});
test('Earth is safe and does not consume oxygen', () => {
  const s = { ...base(), mode: 'earth' };
  exposure(
    s,
    bodies.find((b) => b.id === 'earth'),
    10,
  );
  assert.equal(s.hp, 100);
  assert.equal(s.o2, 100);
  assert.equal(s.thermal, 0);
});
test('extreme cold increases suit thermal stress', () => {
  const s = { ...base(), mode: 'surface' };
  exposure(
    s,
    bodies.find((b) => b.id === 'nivalis'),
    10,
  );
  assert.ok(s.thermal > 0);
});
test('Venus pressure damages the suit', () => {
  const s = { ...base(), mode: 'surface' };
  exposure(
    s,
    bodies.find((b) => b.id === 'venus'),
    1,
  );
  assert.ok(s.hp < 100);
});
