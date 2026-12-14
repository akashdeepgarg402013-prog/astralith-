import * as T from './vendor/three.module.js';

// The outpost is fictional. Its patch on the day/night globe is centred on
// the same Himalayan region as the relief under the launch pad.
export const earthSpin = 0.021,
  earthPhase = -1.3,
  earthTilt = -0.39;
const latitude = (27.9 * Math.PI) / 180,
  longitude = (86.8 * Math.PI) / 180;
const cosLat = Math.cos(latitude),
  sinLat = Math.sin(latitude);
const axis = new T.Vector3(0, 0, 1);
export function outpostNormal(t) {
  const a = earthPhase + t * earthSpin + longitude;
  return new T.Vector3(cosLat * Math.cos(a), sinLat, -cosLat * Math.sin(a)).applyAxisAngle(axis, earthTilt);
}
export function outpostSun(t, position) {
  const normal = outpostNormal(t);
  const pole = new T.Vector3(0, 1, 0).applyAxisAngle(axis, earthTilt);
  const west = normal.clone().cross(pole).normalize();
  const north = west.clone().cross(normal);
  const sun = new T.Vector3().copy(position).negate().normalize();
  const direction = new T.Vector3(sun.dot(west), sun.dot(normal), sun.dot(north));
  const height = direction.y,
    light = T.MathUtils.smoothstep(height, -0.17, 0.36);
  const twilight = Math.exp(-((height - 0.03) ** 2) / 0.032);
  return { direction, height, light, twilight, normal };
}

// The lights stay in the scene at zero intensity during the day. This avoids
// recompiling every shaded material when the floodlights come on.
export function createPadLights(earth) {
  const lamps = [];
  for (const [x, y, z, power, color, range] of [
    [14.4, 12.05, 19.35, 520, '#bedcff', 24],
    [23.7, 7.88, 19.35, 345, '#ffdcab', 22],
    [8, 5.24, 32.4, 36, '#ffcb8d', 10],
    [18.7, 2.89, 29.1, 49, '#fff0d5', 12],
  ]) {
    const lamp = new T.PointLight(color, 0, range, 2);
    lamp.position.set(x, y, z);
    earth.add(lamp);
    lamps.push({ lamp, power });
  }
  return (night) => {
    for (const { lamp, power } of lamps) lamp.intensity = night * power;
  };
}
