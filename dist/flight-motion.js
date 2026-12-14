import * as T from './vendor/three.module.js';
import { layout } from './solar-system.js';
import { bodies } from './simulation.js';

// Distances and seconds are compressed. Match the game's relative surface
// gravities, using mu = g * radius^2 for each moving gravity source.
const wells = layout.map((p) => ({ ...p, mu: 1.7 * bodies.find((b) => b.id === p.id).g * p.radius ** 2 }));
export function gravityAt(position, out = new T.Vector3()) {
  out.set(0, 0, 0);
  for (const p of wells) {
    const x = p.position.x - position.x,
      y = p.position.y - position.y,
      z = p.position.z - position.z;
    const r2 = Math.max(p.radius ** 2, x * x + y * y + z * z),
      a = p.mu / (r2 * Math.sqrt(r2));
    out.x += x * a;
    out.y += y * a;
    out.z += z * a;
  }
  return out;
}

export const brakePower = 170;
export function stoppingDistance(speed) {
  return (speed * speed) / (2 * brakePower);
}
export function createFlightMotion() {
  const velocity = new T.Vector3(),
    direction = new T.Vector3(0, 0, -1),
    orientation = new T.Quaternion();
  const axis = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), -Math.PI / 2);
  const attitude = new T.Euler(0, 0, 0, 'YXZ'),
    right = new T.Vector3(),
    target = new T.Vector3(),
    acceleration = new T.Vector3();
  let yaw = 0,
    pitch = 0,
    bank = 0;
  function orient() {
    orientation.setFromEuler(attitude.set(pitch, yaw, bank, 'YXZ')).multiply(axis);
    direction.set(0, 1, 0).applyQuaternion(orientation).normalize();
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
  }
  return {
    velocity,
    direction,
    orientation,
    acceleration,
    reset(y = 0, p = 0) {
      yaw = y;
      pitch = p;
      bank = 0;
      velocity.set(0, 0, 0);
      acceleration.set(0, 0, 0);
      orient();
    },
    update(dt, input) {
      const turn = Math.atan2(Math.sin(input.yaw - yaw), Math.cos(input.yaw - yaw));
      yaw += T.MathUtils.clamp(turn * (1 - Math.exp(-dt * 5.4)), -dt * 2.3, dt * 2.3);
      pitch += T.MathUtils.clamp((input.pitch - pitch) * (1 - Math.exp(-dt * 5.4)), -dt * 2.1, dt * 2.1);
      bank = T.MathUtils.damp(
        bank,
        T.MathUtils.clamp(turn * 0.55 - input.strafe * 0.16, -0.41, 0.41),
        5.2,
        dt,
      );
      orient();
      target
        .copy(direction)
        .multiplyScalar(input.thrust)
        .addScaledVector(right, input.strafe * 0.65);
      target.y += input.lift * 0.65;
      target.clampLength(0, 1);
      const previous = velocity.clone();
      const frame = input.frame;
      if (frame && (input.brake || !input.inertial)) velocity.sub(frame);
      if (input.brake) {
        velocity.setLength(Math.max(0, velocity.length() - brakePower * dt));
      } else if (input.inertial) {
        if (input.position) velocity.addScaledVector(gravityAt(input.position), dt);
        velocity.addScaledVector(target, dt * (input.boost ? 43 : 12));
      } else {
        // The flight computer uses counter-thrust to hold course and to stop.
        const power = target.lengthSq() ? (input.boost ? 82 : 40) : 52;
        target.multiplyScalar(input.boost ? 160 : 35);
        target.sub(velocity).clampLength(0, power * dt);
        velocity.add(target);
      }
      if (velocity.length() < 0.0001) velocity.set(0, 0, 0);
      if (frame && (input.brake || !input.inertial)) velocity.add(frame);
      if (dt > 0) acceleration.subVectors(velocity, previous).divideScalar(dt);
      return previous.add(velocity).multiplyScalar(0.5 * dt);
    },
  };
}

// First positive intersection of a speed-limited heading and a moving point.
// All terms are expressed relative to the computer's local velocity reference.
export function interceptTime(relativePosition, relativeVelocity, speed) {
  const a = relativeVelocity.lengthSq() - speed * speed;
  const b = 2 * relativePosition.dot(relativeVelocity),
    c = relativePosition.lengthSq();
  if (c <= 1e-10 || speed <= 0) return 0;
  if (Math.abs(a) < 1e-8) return b < 0 ? -c / b : 0;
  const det = b * b - 4 * a * c;
  if (det < 0) return 0;
  const t1 = (-b - Math.sqrt(det)) / (2 * a),
    t2 = (-b + Math.sqrt(det)) / (2 * a);
  return t1 > 0 ? t1 : t2 > 0 ? t2 : 0;
}

// Guide the nose around an intervening limb. This is a steering cue only,
// without a throttle override, so the pilot must still manage speed.
export function clearHeading(origin, aim, destination, worlds = layout) {
  const distance = aim.length();
  if (distance < 0.0001) return null;
  const heading = aim.clone().divideScalar(distance);
  let closest = Infinity,
    detour = null,
    obstacle;
  for (const b of worlds) {
    if (b.id === destination) continue;
    const c = new T.Vector3().copy(b.position).sub(origin);
    const along = c.dot(heading);
    if (along <= 0 || along >= distance || along >= closest) continue;
    const safeRadius = b.id === 'sun' ? 93 : b.radius + 10;
    if (c.lengthSq() - along * along >= safeRadius ** 2) continue;
    const radius = c.length();
    const axis = c.normalize();
    const side = heading.clone().addScaledVector(axis, -heading.dot(axis));
    if (side.lengthSq() < 1e-8)
      side.crossVectors(axis, Math.abs(axis.y) < 0.94 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0));
    const bend = radius <= safeRadius ? Math.PI / 2 + 0.28 : Math.asin(safeRadius / radius) + 0.065;
    detour = axis.multiplyScalar(Math.cos(bend)).addScaledVector(side.normalize(), Math.sin(bend));
    closest = along;
    obstacle = b.id;
  }
  if (detour) aim.copy(detour).multiplyScalar(distance);
  return obstacle || null;
}
