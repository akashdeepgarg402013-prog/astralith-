import * as T from './vendor/three.module.js';
import { floorAt } from './landscape.js';
import { heightAt } from './environments.js';
import { bodies } from './simulation.js';

const { damp, clamp } = T.MathUtils;
const barriers = [
  // Horizontal centre, half-extents and top above the valley floor.
  [7, 30, 2.1, 0.92, 2.6],
  [3.52, 29.64, 0.62, 0.56, 2.38],
  [11.25, 23.2, 1.4, 3.45, 1.3],
  [11.36, 19.55, 1.57, 0.5, 3.8],
  [14.4, 18.65, 0.61, 0.61, 10.7],
  [23.7, 18.7, 0.61, 0.61, 6.4],
  ...[4.5, 9.5].flatMap((x) => [28.6, 31.5].map((z) => [x, z, 0.09, 0.09, 3.3])),
];
export function obstruction(state, x, z, y, pad = 0.25) {
  if (state.mode === 'earth') {
    if (
      barriers.some(
        ([px, pz, w, d, top]) => Math.abs(px - x) < w + pad && Math.abs(pz - z) < d + pad && y < 2.1 + top,
      )
    )
      return true;
    if (Math.abs(x - 7) < 2.8 + pad && Math.abs(z - 30) < 1.93 + pad && y > 5.15 && y < 5.8) return true;
    return state.installed.length > 0 && Math.hypot(x - 19, z - 24) < 1.91 + pad && y < 10.4;
  }
  return Math.hypot(x, z) < 1.92 + pad && y < 8;
}
export function groundCamera(state, player, camera, controls, dt, anim, velocity, jumping) {
  const onEarth = state.mode === 'earth',
    pos = player.position;
  const yaw = state.yaw,
    pitch = state.pitch,
    sy = Math.sin(yaw),
    cy = Math.cos(yaw);
  const floor = onEarth ? floorAt : (x, z) => heightAt(state.body, x, z);
  const torso = pos.clone();
  torso.y += 1.65;
  const dir = new T.Vector3(sy * Math.cos(pitch), Math.sin(pitch), cy * Math.cos(pitch));
  if (controls.first) {
    const bob = jumping ? 0 : Math.min(1, velocity.length() * 0.43);
    const phase = (anim?.cycle || 0) * Math.PI * 2;
    torso.y += Math.cos(phase * 2) * bob * 0.018;
    camera.position.copy(torso).addScaledVector(new T.Vector3(cy, 0, -sy), Math.sin(phase) * 0.017 * bob);
    camera.lookAt(camera.position.clone().sub(dir));
    return;
  }
  // Retract the camera when terrain, a support or the lander crosses the sight line.
  const length = controls.distance,
    aim = torso.clone();
  aim.y += 0.22;
  const shoulder = new T.Vector3(cy, 0, -sy).multiplyScalar(0.48);
  const desired = aim.clone().addScaledVector(dir, length).add(shoulder);
  const ray = desired.clone().sub(torso).normalize(),
    tip = new T.Vector3();
  let room = desired.distanceTo(torso);
  for (let r = 0.2; r < room; r += 0.19) {
    tip.copy(torso).addScaledVector(ray, r);
    if (tip.y < floor(tip.x, tip.z) + 0.22 || obstruction(state, tip.x, tip.z, tip.y, 0.13)) {
      room = Math.max(0.56, r - 0.25);
      break;
    }
  }
  controls.boom = Math.min(room, damp(controls.boom, room, 6, dt));
  camera.position.copy(torso).addScaledVector(ray, controls.boom);
  camera.lookAt(aim.addScaledVector(shoulder, (0.82 * controls.boom) / length));
}
export function chaseCamera(camera, position, motion, controls, dt, layout) {
  const dir = motion.direction;
  const up = new T.Vector3(0, 0, 1).applyQuaternion(motion.orientation);
  const right = new T.Vector3(1, 0, 0).applyQuaternion(motion.orientation);
  if (controls.first) {
    camera.position.copy(position).addScaledVector(dir, 3.12);
    camera.up.copy(up);
    camera.lookAt(camera.position.clone().add(dir));
    return;
  }
  const goal = position
    .clone()
    .addScaledVector(dir, -controls.range)
    .addScaledVector(up, controls.range * 0.465)
    .addScaledVector(right, controls.range * 0.22);
  camera.up.set(0, 1, 0);
  if (controls.cut || camera.position.distanceTo(goal) > controls.range * 2) camera.position.copy(goal);
  else camera.position.lerp(goal, 1 - Math.exp(-dt * 10));
  controls.cut = false;
  for (const loc of layout) {
    const delta = camera.position.clone().sub(loc.position);
    if (delta.length() < loc.radius + 1.15)
      camera.position.copy(delta.setLength(loc.radius + 1.15)).add(loc.position);
  }
  camera.lookAt(position.clone().addScaledVector(dir, 5.2).addScaledVector(up, 1.1));
}

export function stepFoot(state, dt, keys, position, velocity, air, run) {
  const onGround = air.height <= 0,
    body = bodies.find((b) => b.id === state.body);
  const floor = state.mode === 'earth' ? floorAt : (x, z) => heightAt(state.body, x, z);
  if (onGround && keys[' '] && !air.held) air.speed = state.mode === 'earth' ? 3.7 : 2.42;
  air.held = !!keys[' '];
  const jump = air.speed > 0 || air.height > 0;
  const dx = (keys.d ? 1 : 0) - (keys.a ? 1 : 0),
    dz = (keys.s ? 1 : 0) - (keys.w ? 1 : 0);
  const c = Math.cos(state.yaw),
    s = Math.sin(state.yaw);
  const dir = new T.Vector3(dx * c + dz * s, 0, -dx * s + dz * c).normalize();
  const speed = (run ? 5.15 * (1 + 0.1 * state.upgrades.boots) : 1.88) * (state.mode === 'earth' ? 1 : 0.81);
  const old = floor(position.x, position.z);
  const grade = (floor(position.x + dir.x * 0.58, position.z + dir.z * 0.58) - old) / 0.58;
  const target = dir.multiplyScalar(speed * clamp(1 - Math.max(0, grade) * 0.51, 0.2, 1));
  velocity.lerp(target, 1 - Math.exp(-dt * (onGround ? (run ? 7.2 : 11) : 1.08)));
  for (const axis of ['x', 'z']) {
    const next = clamp(position[axis] + velocity[axis] * dt, -140, 140);
    const x = axis === 'x' ? next : position.x,
      z = axis === 'z' ? next : position.z;
    if (!obstruction(state, x, z, old + air.height) && floor(x, z) - old < Math.max(0.28, air.height))
      position[axis] = next;
    else velocity[axis] = 0;
  }
  const ground = floor(position.x, position.z);
  if (jump) {
    const gravity = body.g * 9.81;
    air.height = Math.max(0, air.height + old - ground + air.speed * dt - 0.5 * gravity * dt * dt);
    air.speed = air.height > 0 ? air.speed - gravity * dt : 0;
  }
  position.y = ground + air.height + 0.014;
  return { grade, moving: velocity.length() > 0.1 };
}
