// Compressed circular orbits, all inclined about their original launch radii.
// Phase zero preserves the coordinates of stationary-system (v8/v9) saves.
export const layout = [
  ['sun', 0, 34, 0, 0],
  ['mercury', 110, 5, 0.4, 7],
  ['venus', 180, 9, 1.3, 3.4],
  ['earth', 260, 10, 2.2, 0],
  ['mars', 350, 7, 3.1, 1.85],
  ['jupiter', 490, 27, 4, 1.3],
  ['saturn', 650, 23, 4.8, 2.5],
  ['uranus', 800, 17, 5.7, 0.8],
  ['neptune', 950, 16, 6.5, 1.8],
  ['elysian', 1250, 12, 2.6, 4],
  ['cinder', 1450, 11, 3.5, 9],
  ['nivalis', 1650, 13, 4.4, 13],
].map(([id, orbit, radius, angle, tilt]) => {
  const incl = (tilt * Math.PI) / 180;
  return {
    id,
    orbit,
    radius,
    // The shorter paths have faster angular motion. Earth moves one unit/s.
    rate: orbit ? Math.sqrt(260 / orbit ** 3) : 0,
    radial: { x: Math.cos(angle), y: 0, z: Math.sin(angle) },
    tangent: { x: Math.sin(angle) * Math.cos(incl), y: Math.sin(incl), z: -Math.cos(angle) * Math.cos(incl) },
    position: {},
    previous: {},
    velocity: {},
  };
});
export const byId = new Map(layout.map((body) => [body.id, body]));
export function pointAt(body, phase, out = {}, velocity) {
  const a = body.orbit * Math.cos(phase),
    b = body.orbit * Math.sin(phase);
  for (const k of ['x', 'y', 'z']) {
    out[k] = body.radial[k] * a + body.tangent[k] * b;
    if (velocity) velocity[k] = body.rate * (body.tangent[k] * a - body.radial[k] * b);
  }
  return out;
}
export let orbitalTime = 0;
export const readOrbitalTime = () => orbitalTime;
// These objects are shared by the renderer, gravity integration, collision
// solver and mission equipment. Keep their references stable on each tick.
export function setOrbitalTime(seconds, reset = true) {
  orbitalTime = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  for (const b of layout) {
    if (!reset) Object.assign(b.previous, b.position);
    pointAt(b, b.rate * orbitalTime, b.position, b.velocity);
    if (reset) Object.assign(b.previous, b.position);
  }
}
setOrbitalTime(0);
export function nearestBody(position) {
  let best = null;
  for (const body of layout) {
    const distance =
      Math.hypot(position.x - body.position.x, position.y - body.position.y, position.z - body.position.z) -
      body.radius;
    if (!best || distance < best.altitude) best = { ...body, altitude: distance };
  }
  return best;
}
export function canLand(position) {
  const b = nearestBody(position);
  return b.id !== 'sun' && b.altitude <= 14;
}
// Sweep in each planet's moving frame. On impact, follow its remaining
// displacement for this step, even if the world swept into a stationary ship.
export function traceFlight(start, delta, worlds = layout, moving = false) {
  let fraction = 1,
    hit = null,
    relative;
  for (const b of worlds) {
    const origin = moving ? b.previous : b.position;
    const x = start.x - origin.x,
      y = start.y - origin.y,
      z = start.z - origin.z;
    const dx = delta.x - (b.position.x - origin.x),
      dy = delta.y - (b.position.y - origin.y),
      dz = delta.z - (b.position.z - origin.z);
    const r = b.radius + 2,
      a = dx * dx + dy * dy + dz * dz;
    if (a < 1e-22) continue;
    const c = x * x + y * y + z * z - r * r,
      dot = x * dx + y * dy + z * dz;
    if (dot >= 0) continue;
    const discriminant = dot * dot - a * c;
    if (discriminant < 0) continue;
    const t = c <= 0.00001 ? 0 : (-dot - Math.sqrt(discriminant)) / a;
    if (t >= 0 && t <= fraction) {
      fraction = Math.max(0, t - 1e-7);
      hit = b;
      relative = { x: x + dx * fraction, y: y + dy * fraction, z: z + dz * fraction };
    }
  }
  const position = hit
    ? {
        x: hit.position.x + relative.x,
        y: hit.position.y + relative.y,
        z: hit.position.z + relative.z,
      }
    : { x: start.x + delta.x, y: start.y + delta.y, z: start.z + delta.z };
  return { position, hit, fraction };
}
export function safeFlightStep(start, delta) {
  return traceFlight(start, delta).position;
}

// Fraction of direct sunlight reaching the spacecraft. The penumbra widens
// with distance behind an occluder, approximating the Sun's angular extent.
export function solarVisibility(point, worlds = layout) {
  const d = Math.hypot(point.x, point.y, point.z);
  if (d < 1) return 1;
  let visible = 1;
  for (const b of worlds) {
    if (!b.orbit) continue;
    const x = point.x - b.position.x,
      y = point.y - b.position.y,
      z = point.z - b.position.z;
    const along = (x * point.x + y * point.y + z * point.z) / d;
    if (along <= 0 || along >= d) continue;
    const offset = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
    const width = Math.max(0.03, (along * layout[0].radius) / d);
    const t = Math.min(1, Math.max(0, 0.5 + (0.5 * (offset - b.radius)) / width));
    const maximum = Math.min(1, (b.radius / width) ** 2);
    visible = Math.min(visible, 1 - maximum * (1 - t * t * (3 - 2 * t)));
  }
  return visible;
}
