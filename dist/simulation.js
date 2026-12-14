export const bodies = [
  {
    id: 'sun',
    name: 'Sun',
    color: '#ffba57',
    temp: 5500,
    g: 27.9,
    type: 'star',
    air: false,
    desc: 'A star, not a landing site. Approach to test thermal limits.',
    life: 'No known life can survive solar plasma. The spacecraft must retreat before its thermal capacity is exceeded.',
  },
  {
    id: 'mercury',
    name: 'Mercury',
    color: '#a99e8c',
    temp: 167,
    g: 0.38,
    type: 'rock',
    air: false,
    desc: 'Airless rock. Extreme day–night temperatures.',
    life: 'No confirmed life. A shielded underground habitat near polar ice is a hypothetical human survival strategy.',
  },
  {
    id: 'venus',
    name: 'Venus',
    color: '#dcb77c',
    temp: 464,
    g: 0.9,
    type: 'rock',
    air: false,
    desc: 'Crushing atmosphere. Runaway greenhouse heat.',
    life: 'No confirmed life. A floating settlement high in the atmosphere is a speculative engineering concept; the surface is lethal.',
  },
  {
    id: 'earth',
    name: 'Earth',
    color: '#6da6b0',
    temp: 18,
    g: 1,
    type: 'rock',
    air: true,
    desc: 'Your home. A breathable mountain outpost.',
    life: 'Confirmed life: a diverse biosphere supported by liquid water, an atmosphere and usable energy.',
  },
  {
    id: 'mars',
    name: 'Mars',
    color: '#c17a56',
    temp: -63,
    g: 0.38,
    type: 'rock',
    air: false,
    desc: 'Cold desert. A thin carbon dioxide atmosphere.',
    life: 'No confirmed life. Ancient water and subsurface ice make past or sheltered microbial life a research question. Human habitats need pressure, heat and radiation shielding.',
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    color: '#d7b39a',
    temp: -110,
    g: 2.53,
    type: 'gas',
    air: false,
    desc: 'Gas giant. Radiation and crushing pressure.',
    life: 'No confirmed life. Hypothetical floating microbes are speculation. There is no solid surface to walk on; deeper layers become increasingly hostile.',
  },
  {
    id: 'saturn',
    name: 'Saturn',
    color: '#d9cb9d',
    temp: -140,
    g: 1.07,
    type: 'gas',
    air: false,
    desc: 'An enormous ring system. No solid landing ground.',
    life: 'No confirmed life in the planet. Some icy moons have subsurface oceans, making them more interesting targets for habitability research.',
  },
  {
    id: 'uranus',
    name: 'Uranus',
    color: '#8dcad0',
    temp: -195,
    g: 0.89,
    type: 'gas',
    air: false,
    desc: 'Ice giant. Bitter cold and deep atmospheric pressure.',
    life: 'No confirmed life. A pressurized orbital habitat is a hypothetical way to live nearby; the planet is not a walkable ice ball.',
  },
  {
    id: 'neptune',
    name: 'Neptune',
    color: '#4f78d3',
    temp: -200,
    g: 1.14,
    type: 'gas',
    air: false,
    desc: 'An ice giant with powerful atmospheric winds.',
    life: 'No confirmed life. Exploration requires remote probes or orbital habitats. Its deep atmosphere is hostile to human survival.',
  },
  {
    id: 'elysian',
    name: 'Elysian',
    color: '#8ac7aa',
    temp: 24,
    g: 0.75,
    type: 'rock',
    air: false,
    fiction: true,
    desc: 'Orion arm · Fictional ocean garden.',
    life: 'FICTIONAL: bioluminescent fronds collect light beneath a hazy sky. The atmosphere is not safe for humans. These organisms are imaginative worldbuilding.',
  },
  {
    id: 'cinder',
    name: 'Cinder',
    color: '#de7351',
    temp: 280,
    g: 1.3,
    type: 'rock',
    air: false,
    fiction: true,
    desc: 'Perseus arm · Fictional volcanic world.',
    life: 'FICTIONAL: mineral-shelled microbes shelter in cooled lava tubes and use chemical gradients. Surface heat is deadly to an unprotected explorer.',
  },
  {
    id: 'nivalis',
    name: 'Nivalis',
    color: '#afcfe0',
    temp: -120,
    g: 0.55,
    type: 'rock',
    air: false,
    fiction: true,
    desc: 'Outer arm · Fictional frozen ocean.',
    life: 'FICTIONAL: beneath the ice, vent-fed organisms inhabit a dark ocean. The surface is frozen and airless; a suit and a heated habitat are essential.',
  },
];
export const modules = [
  ['Chassis', 'Structural flight frame', '◇'],
  ['Reactor', 'Power for the journey', '◉'],
  ['Thrusters', 'Lift and orbital maneuvering', '♨'],
  ['Life support', 'Pressure, oxygen and warmth', '✧'],
  ['Heat shield', 'Buys time near extreme heat', '⬡'],
  ['Navigation', 'Solar charts and jump drive', '⌖'],
];
export function exposure(state, body, dt) {
  const cabin = state.mode === 'space' || state.mode === 'atmosphere';
  let source = 0;
  if (state.mode === 'space' && Number.isFinite(state.sunDistance))
    source = (state.transmission ?? 1) * Math.min(250, 200000 / Math.max(15, state.sunDistance) ** 2);
  else if (body.id === 'sun') source = Math.min(250, 200000 / Math.max(15, state.distance) ** 2);
  else if (state.mode === 'surface' || state.mode === 'atmosphere')
    source =
      Math.max(0, (body.temp - 45) / 8) +
      Math.max(0, (-60 - body.temp) / 15) +
      (state.mode === 'atmosphere' ? 14 : 0);
  state.thermal = Math.max(0, Math.min(100, state.thermal + (source - (cabin ? 4 : 2)) * dt));
  if (!cabin && !body.air && state.mode === 'surface') state.o2 = Math.max(0, state.o2 - dt * 1.4);
  else state.o2 = Math.min(100, state.o2 + dt * 8);
  let damage = state.thermal > 70 ? (state.thermal - 70) * 0.8 : 0;
  if (state.o2 <= 0) damage += 15;
  if (state.mode === 'atmosphere') damage += 4;
  if (state.mode === 'surface' && body.id === 'venus') damage += 3;
  state.hp = Math.max(0, state.hp - damage * dt);
  return { cabin, source, damage };
}
