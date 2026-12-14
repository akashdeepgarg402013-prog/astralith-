import test from 'node:test';
import assert from 'node:assert/strict';
import { contracts, claim, buy, restoreProgress, ready } from '../dist/progression.js';
import { transitPose } from '../dist/transit.js';
const fresh = () => ({ ...restoreProgress(), samples: [] });
test('contracts cannot award early or pay twice', () => {
  const s = fresh();
  assert.equal(claim(s, 'ignition'), false);
  s.launches = 1;
  assert.equal(claim(s, 'ignition'), true);
  assert.equal(s.credits, 100);
  assert.equal(claim(s, 'ignition'), false);
  assert.equal(s.credits, 100);
});
test('Mars contract requires samples and safe return', () => {
  const s = fresh();
  s.samples = ['mars:0', 'mars:1'];
  assert.equal(ready(s, contracts[1]), false);
  s.returns = ['mars'];
  assert.equal(ready(s, contracts[1]), true);
});
test('duplicate sample IDs do not complete a contract', () => {
  const s = fresh();
  s.samples = ['mars:0', 'mars:0'];
  s.returns = ['mars'];
  assert.equal(ready(s, contracts[1]), false);
});
test('upgrades debit credits, cap at level three and reject unknown IDs', () => {
  const s = fresh();
  assert.equal(buy(s, 'oxygen'), false);
  s.credits = 1000;
  assert.equal(buy(s, 'oxygen'), true);
  assert.equal(s.credits, 900);
  buy(s, 'oxygen');
  buy(s, 'oxygen');
  assert.equal(s.upgrades.oxygen, 3);
  assert.equal(buy(s, 'oxygen'), false);
  assert.equal(buy(s, 'arbitrary'), false);
});
test('old saves gain defaults and career state survives round trip', () => {
  assert.equal(restoreProgress().credits, 0);
  const s = fresh();
  s.launches = 1;
  claim(s, 'ignition');
  buy(s, 'oxygen');
  const r = restoreProgress(JSON.parse(JSON.stringify(s)));
  assert.equal(r.upgrades.oxygen, 1);
  assert.equal(r.credits, 0);
  assert.deepEqual(r.claimed, ['ignition']);
});
test('transit hides scene switch at midpoint and lands at ground level', () => {
  assert.equal(transitPose('land', 2.4).fade, 1);
  assert.equal(transitPose('land', 2.4).second, true);
  assert.equal(transitPose('land', 4.8).height, 0);
  assert.equal(transitPose('land', 4.8).done, true);
  assert.equal(transitPose('launch', 0).height, 0);
});
