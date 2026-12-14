import * as T from './vendor/three.module.js';

const TAU = Math.PI * 2;
const { lerp, clamp, damp } = T.MathUtils;
export function strideLength(speed, running) {
  return running ? clamp(2.38 + 0.15 * speed, 2.38, 3.68) : clamp(1.25 + speed * 0.24, 1.35, 2);
}

// Foot positions are expressed in the supplied skeleton's local forward frame.
// Move a planted foot back at the speed of the ground. The returning foot
// follows a smooth arc. Solve the two leg links using their actual lengths.
export function createAvatarMotion(root) {
  const bones = new Map();
  root.traverse((o) => {
    if (o.isBone) bones.set(o.name, { bone: o, rest: o.quaternion.clone(), pos: o.position.clone() });
  });
  const v = new T.Vector3(),
    target = new T.Vector3(),
    parentQ = new T.Quaternion(),
    delta = new T.Quaternion(),
    rootQ = new T.Quaternion();
  function aim(name, childName, x, y, z) {
    const b = bones.get(name)?.bone,
      c = bones.get(childName)?.bone;
    if (!b || !c) return;
    b.parent.getWorldQuaternion(parentQ);
    target.set(x, y, z).applyQuaternion(rootQ).applyQuaternion(parentQ.invert()).normalize();
    v.copy(c.position).applyQuaternion(b.quaternion).normalize();
    delta.setFromUnitVectors(v, target);
    b.quaternion.premultiply(delta);
  }
  let blend = 0,
    cycle = 0.25,
    run = 0,
    air = 0,
    wasAir = false,
    land = 0;
  const hips = bones.get('Hips');
  const limbs = ['Left', 'Right'].map((id, i) => ({
    id,
    sign: i === 0 ? 1 : -1,
    thigh: bones.get(id + 'Leg')?.pos.length() || 0.46,
    shin: bones.get(id + 'Foot')?.pos.length() || 0.44,
  }));
  return {
    bones,
    get cycle() {
      return cycle;
    },
    update(
      dt,
      {
        moving = false,
        running = false,
        jumping = false,
        speed = moving ? (running ? 5.5 : 2.6) : 0,
        time = 0,
        suited = false,
        footSlope = 0,
      } = {},
    ) {
      blend = damp(blend, moving ? 1 : 0, 14, dt);
      run = damp(run, running ? 1 : 0, 8, dt);
      air = damp(air, jumping ? 1 : 0, 15, dt);
      if (wasAir && !jumping) land = 1;
      wasAir = jumping;
      land = Math.max(0, land - 5.4 * dt);
      const stride = lerp(strideLength(speed, false), strideLength(speed, true), run);
      const duty = 0.54 - run * 0.22;
      cycle = (cycle + (dt * speed * (1 - air)) / stride) % 1;
      const a = TAU * cycle,
        move = blend * (1 - air),
        breath = Math.sin(time * 2.4) * 0.0035;
      for (const { bone, rest } of bones.values()) bone.quaternion.copy(rest);
      const wave = Math.cos(a),
        lift = Math.sin(a) ** 2;
      const squat = move * (0.122 - 0.104 * lift + run * (0.048 - 0.092 * lift)) + 0.092 * land;
      if (hips) {
        hips.bone.position.copy(hips.pos);
        hips.bone.position.y += breath - 0.008 - squat;
        hips.bone.position.x += 0.019 * Math.sin(a) * move;
        hips.bone.rotateY(-wave * 0.074 * move);
      }
      const spine = bones.get('Spine')?.bone;
      if (spine) {
        spine.rotateX(0.027 + move * (0.045 + 0.18 * run) + 0.12 * land + 0.14 * air);
        spine.rotateY(wave * 0.13 * move);
      }
      const upper = bones.get('Spine2')?.bone;
      if (upper) {
        upper.rotateY(wave * 0.068 * move);
        upper.rotateZ(-0.04 * move * Math.sin(a));
      }
      const head = bones.get('Head')?.bone;
      if (head) {
        head.rotateY(Math.sin(time * 0.72) * 0.05 * (1 - blend) - 0.1 * wave * move);
        head.rotateX(-0.12 * run * move);
      }
      root.getWorldQuaternion(rootQ);
      for (const { id, sign, thigh, shin } of limbs) {
        const f = (cycle + (sign < 0 ? 0.5 : 0)) % 1;
        const back = clamp((f - duty) / (1 - duty), 0, 1);
        const swing = Math.sin(back * Math.PI);
        const reach = stride * duty * 0.5;
        const forward = f < duty ? reach - f * stride : -reach * Math.cos(back * Math.PI);
        let z = move * (forward - sign * 0.008 * wave);
        z -= swing * run * 0.19 * move;
        const rise = move * (swing * (0.116 + 0.14 * run) + clamp(z * footSlope, -0.065, 0.09));
        const down = 0.886 - squat - rise + breath;
        const width = suited ? 0.117 : 0.084;
        const len = clamp(Math.hypot(z, down, width), 0.2, thigh + shin - 0.0008);
        const alpha = Math.atan2(z, down);
        const upperAngle =
          alpha + Math.acos(clamp((thigh ** 2 + len ** 2 - shin ** 2) / (2 * thigh * len), -1, 1));
        const lowerAngle =
          alpha - Math.acos(clamp((shin ** 2 + len ** 2 - thigh ** 2) / (2 * shin * len), -1, 1));
        const leg = lerp(upperAngle, 0.42 + sign * 0.17, air),
          shinAngle = lerp(lowerAngle, -0.6 + sign * 0.15, air);
        aim(id + 'UpLeg', id + 'Leg', sign * width, -Math.cos(leg), Math.sin(leg));
        aim(id + 'Leg', id + 'Foot', sign * width, -Math.cos(shinAngle), Math.sin(shinAngle));
        const roll = move * swing * (0.47 * Math.cos(back * Math.PI) + run * 0.21);
        aim(id + 'Foot', id + 'ToeBase', sign * 0.06, -0.49 - roll - air * 0.26 + footSlope * 0.4, 1);
        const arm = lerp(-sign * wave * (0.49 + 0.3 * run) * blend - 0.15 - 0.15 * run, 0.43, air);
        const elbow = arm + 0.29 + run * move * 0.81 + 0.28 * air;
        aim(
          id + 'Arm',
          id + 'ForeArm',
          sign * ((suited ? 0.39 : 0.235) + air * 0.28),
          -Math.cos(arm),
          Math.sin(arm),
        );
        aim(id + 'ForeArm', id + 'Hand', sign * 0.09, -Math.cos(elbow), Math.sin(elbow));
      }
      root.updateWorldMatrix(true, true);
    },
  };
}
