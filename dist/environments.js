// Representative conditions, not live readings. See SCIENCE.md for sources and modelling limits.
export const profiles = {
  mercury: {
    title: 'Airless crater field',
    pressure: 0,
    temp: 430,
    night: -180,
    wind: 0,
    radiation: 'High · unshielded',
    sky: '#000000',
    ground: '#8c867f',
    sun: 4.5,
    airless: true,
    sites: [
      ['Impact ejecta', -22, -26, 'Impact debris exposes fractured crust.'],
      ['Crater rim', 36, -42, 'Raised rims surround excavated impact basins.'],
      ['Scarp outcrop', -40, 20, 'Cliff-like scarps record contraction of the crust.'],
    ],
  },
  mars: {
    title: 'Ancient delta survey',
    pressure: 0.006,
    temp: -55,
    night: -100,
    wind: 15,
    radiation: 'Elevated · thin air',
    sky: '#a87960',
    ground: '#a55f3e',
    sun: 1.9,
    sites: [
      ['Layered sediments', -22, -26, 'Layered sedimentary rocks can preserve evidence of ancient water.'],
      ['Dune field', 36, -42, 'Wind sorts grains into ripples and dunes.'],
      ['Basalt outcrop', -40, 20, 'Volcanic rock records the planet’s igneous history.'],
    ],
  },
  venus: {
    title: 'Remote lander · volcanic plains',
    pressure: 92,
    temp: 464,
    wind: 1,
    radiation: 'Cloud-shielded',
    sky: '#9b772f',
    ground: '#66513a',
    sun: 0.35,
    remote: true,
    sites: [
      ['Fractured basalt', -22, -26, 'Basaltic plains are consistent with extensive volcanism.'],
      ['Lava ridge', 36, -42, 'Deformed ridges break up the volcanic plains.'],
      ['Pressure sample', -40, 20, 'Surface pressure is roughly 90 times Earth’s sea-level pressure.'],
    ],
  },
  jupiter: {
    title: 'Remote probe · cloud bands',
    pressure: 1,
    temp: -110,
    wind: 120,
    radiation: 'Extreme magnetosphere',
    sky: '#b39a86',
    ground: '#b39a86',
    sun: 0.6,
    remote: true,
    gas: true,
    sites: [],
  },
  saturn: {
    title: 'Remote probe · ammonia haze',
    pressure: 1,
    temp: -140,
    wind: 350,
    radiation: 'Magnetospheric exposure',
    sky: '#c2b17c',
    ground: '#c2b17c',
    sun: 0.4,
    remote: true,
    gas: true,
    sites: [],
  },
  uranus: {
    title: 'Remote probe · methane haze',
    pressure: 1,
    temp: -195,
    wind: 150,
    radiation: 'Magnetospheric exposure',
    sky: '#92b9bc',
    ground: '#92b9bc',
    sun: 0.18,
    remote: true,
    gas: true,
    sites: [],
  },
  neptune: {
    title: 'Remote probe · turbulent clouds',
    pressure: 1,
    temp: -200,
    wind: 450,
    radiation: 'Magnetospheric exposure',
    sky: '#739fae',
    ground: '#739fae',
    sun: 0.14,
    remote: true,
    gas: true,
    sites: [],
  },
};
const craters = [
  [-40, -44, 21],
  [44, -28, 19],
  [8, -83, 31],
  [-65, 38, 25],
  [65, 67, 24],
];
export function heightAt(id, x, z) {
  let h = 0;
  const r = Math.hypot(x, z),
    blend = Math.min(1, Math.max(0, (r - 10) / 15));
  if (id === 'mercury') {
    h = Math.sin(x * 0.025) * 1.2 + Math.sin(z * 0.04) * 0.8;
    for (const [cx, cz, radius] of craters) {
      const d = Math.hypot(x - cx, z - cz) / radius;
      h += -radius * 0.24 * Math.exp(-d * d * 2.5) + radius * 0.12 * Math.exp(-(((d - 1) / 0.17) ** 2));
    }
    h += Math.sin(x * 0.5 + z * 0.13) * 0.13;
  } else if (id === 'mars') {
    h =
      Math.sin(x * 0.09 + Math.sin(z * 0.035) * 2) * (0.5 + Math.max(0, z) * 0.015) + Math.sin(z * 0.03) * 2;
    h += 7 * Math.exp(-(((x + 40) / 20) ** 2)) * (0.4 + 0.6 * Math.sin(z * 0.018) ** 2);
  } else if (id === 'venus') {
    h = (Math.sin(x * 0.045) + Math.cos(z * 0.04)) * 3 + Math.abs(Math.sin(x * 0.12 + z * 0.035)) * 0.7;
  } else h = Math.sin(x * 0.15) * Math.cos(z * 0.12) * 1.5;
  return blend === 0 ? 0 : h * blend;
}
export function environmentAt(id, { night = false, storm = false, depth = 0, shade = false } = {}) {
  const p = profiles[id];
  if (!p) return null;
  depth = Math.max(0, Math.min(100, depth));
  return {
    ...p,
    temp: p.gas ? p.temp + depth * 4 : night && p.night !== undefined ? p.night : p.temp,
    pressure: p.gas ? Math.exp(depth / 24) : p.pressure,
    wind: p.wind * (storm ? 2 : 1),
    depth,
    shade,
    night,
    storm,
  };
}
export function suitStep(s, e, dt, { nearShip = false, running = false } = {}) {
  s.power ??= 100;
  s.radiation ??= 0;
  if (nearShip) {
    s.o2 = Math.min(100, s.o2 + dt * 8);
    s.power = Math.min(100, s.power + dt * 6);
    s.thermal = Math.max(0, s.thermal - dt * 12);
    return;
  }
  s.o2 = Math.max(0, s.o2 - dt * (running ? 0.9 : 0.55));
  const load = e.airless ? (e.night ? 1.4 : e.shade ? 0.6 : 2.8) : Math.max(0.25, Math.abs(e.temp - 20) / 90);
  s.power = Math.max(0, s.power - dt * (0.12 + load * 0.1));
  const cooling = s.power > 0 ? 1.5 : 0;
  s.thermal = Math.max(0, Math.min(100, s.thermal + (load - cooling) * dt));
  s.radiation = Math.min(100, s.radiation + dt * (e.shade ? 0.015 : 0.04));
  let damage = s.thermal > 75 ? (s.thermal - 75) * 0.3 : 0;
  if (s.o2 <= 0) damage += 12;
  if (s.power <= 0) damage += 1;
  s.hp = Math.max(0, s.hp - damage * dt);
}
export function probeStep(s, e, dt) {
  s.probeHull ??= 100;
  s.probePower ??= 100;
  s.probePower = Math.max(0, s.probePower - dt * 0.24);
  const lander = e.remote && !e.gas;
  const pressureStress = Math.max(0, e.pressure - 5) * (lander ? 0.012 : 0.035);
  const heatStress = Math.max(0, e.temp - 100) * (lander ? 0.0015 : 0.002);
  s.probeHull = Math.max(0, s.probeHull - dt * (0.08 + pressureStress + heatStress));
}
