export const contracts = [
  {
    id: 'ignition',
    title: 'First ignition',
    brief: 'Assemble Odyssey and leave Earth.',
    reward: 100,
    xp: 100,
    body: 'earth',
    progress: (s) => [Math.min(1, s.launches || 0), 1],
  },
  {
    id: 'red',
    title: 'Echoes of water',
    brief: 'Scan 2 Mars sites and return to orbit.',
    reward: 180,
    xp: 180,
    body: 'mars',
    progress: (s) => [Math.min(2, count(s, 'mars')) + (s.returns?.includes('mars') ? 1 : 0), 3],
  },
  {
    id: 'night',
    title: 'The long night',
    brief: 'Record a Mercury sample in the night scenario, then return.',
    reward: 200,
    xp: 200,
    body: 'mercury',
    progress: (s) => [
      Number(!!s.nightSample) + Number(!!s.nightSample && !!s.returns?.includes('mercury')),
      2,
    ],
  },
  {
    id: 'pressure',
    title: 'Under pressure',
    brief: 'Transmit a Venus sample and close the probe feed safely.',
    reward: 180,
    xp: 180,
    body: 'venus',
    progress: (s) => [
      Math.min(1, count(s, 'venus')) + Number(count(s, 'venus') > 0 && !!s.returns?.includes('venus')),
      2,
    ],
  },
  {
    id: 'deep',
    title: 'Beyond the clouds',
    brief: 'Scan a deep giant-planet layer and return with the probe still working.',
    reward: 260,
    xp: 260,
    body: 'jupiter',
    progress: (s) => [
      Number(
        ['jupiter', 'saturn', 'uranus', 'neptune'].some(
          (b) => s.samples?.includes(b + ':2') && s.returns?.includes(b),
        ),
      ),
      1,
    ],
  },
  {
    id: 'tour',
    title: 'Eight worlds, one explorer',
    brief: 'Arrive at all eight planets. Remote probe visits count.',
    reward: 350,
    xp: 350,
    body: null,
    progress: (s) => [
      new Set(
        (s.visited || []).filter((x) =>
          ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].includes(x),
        ),
      ).size,
      8,
    ],
  },
  {
    id: 'archive',
    title: 'The living atlas',
    brief: 'Record 15 different survey samples across your expeditions.',
    reward: 450,
    xp: 450,
    body: null,
    progress: (s) => [Math.min(15, new Set(s.samples || []).size), 15],
  },
];
function count(s, id) {
  return new Set((s.samples || []).filter((x) => x.startsWith(id + ':'))).size;
}
export const upgrades = [
  { id: 'oxygen', title: 'Oxygen recycler', desc: '15% less oxygen consumption per level.' },
  { id: 'thermal', title: 'Thermal insulation', desc: '20% less thermal-stress gain per level.' },
  { id: 'probe', title: 'Probe reinforcement', desc: '20% less probe damage per level.' },
  { id: 'boots', title: 'Mobility assist', desc: '10% faster sprinting per level.' },
];
export const upgradeCost = (level) => [100, 180, 280][level] ?? Infinity;
export function ready(s, c) {
  const [a, b] = c.progress(s);
  return a >= b && !s.claimed.includes(c.id);
}
export function claim(s, id) {
  const c = contracts.find((c) => c.id === id);
  if (!c || !ready(s, c)) return false;
  s.claimed.push(id);
  s.credits += c.reward;
  s.xp += c.xp;
  return true;
}
export function buy(s, id) {
  if (!upgrades.some((u) => u.id === id)) return false;
  const level = s.upgrades[id] || 0,
    cost = upgradeCost(level);
  if (s.credits < cost || !Number.isFinite(cost)) return false;
  s.credits -= cost;
  s.upgrades[id] = level + 1;
  return true;
}
export function restoreProgress(raw = {}) {
  const ints = (n) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);
  return {
    credits: ints(raw.credits),
    xp: ints(raw.xp),
    launches: ints(raw.launches),
    claimed: [
      ...new Set(
        Array.isArray(raw.claimed) ? raw.claimed.filter((id) => contracts.some((c) => c.id === id)) : [],
      ),
    ],
    visited: [
      ...new Set([
        'earth',
        ...(Array.isArray(raw.visited) ? raw.visited.filter((x) => typeof x === 'string') : []),
      ]),
    ],
    returns: [...new Set(Array.isArray(raw.returns) ? raw.returns.filter((x) => typeof x === 'string') : [])],
    nightSample: !!raw.nightSample,
    activeContract: contracts.some((c) => c.id === raw.activeContract) ? raw.activeContract : 'ignition',
    upgrades: Object.fromEntries(upgrades.map((u) => [u.id, Math.min(3, ints(raw.upgrades?.[u.id]))])),
  };
}
export const rank = (xp) =>
  xp >= 1000 ? 'Pathfinder' : xp >= 500 ? 'Surveyor' : xp >= 180 ? 'Explorer' : 'Cadet';
