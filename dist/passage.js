import * as T from './vendor/three.module.js';
const { clamp, smoothstep, smootherstep, lerp } = T.MathUtils;
const Y = new T.Vector3(0, 1, 0);
const V = T.Vector3,
  Q = T.Quaternion;

// Both cameras see the hull from the same place at hand-off. This virtual
// radius sets how quickly a local horizon bends into the compressed globe.
const localRadius = 4200;
const junctionHeight = 168;
export function passageProfile(u, radius, endAltitude) {
  u = clamp(u, 0, 1);
  const burn = clamp((u - 0.065) / 0.435, 0, 1);
  const h = junctionHeight * (0.33 * burn ** 2 + 0.67 * burn ** 4);
  const k0 = radius / localRadius,
    x = clamp(2 * u - 1, 0, 1);
  // Match value and slope on each side of the metres-to-orbit transform.
  const slope = (junctionHeight * (2 * 0.33 + 4 * 0.67) * 0.5) / 0.435;
  const end = clamp(endAltitude, 2, 30);
  const delta = end - junctionHeight * k0;
  const m = Math.min(slope * k0, delta * 2.8);
  const v = x * x * (3 - 2 * x);
  const altitude = u <= 0.5 ? h * k0 : junctionHeight * k0 + m * x * (1 - x) * (1 - x) + delta * v;
  const scale = k0 * Math.pow(0.5 / k0, v);
  const blend = smootherstep(u, 0.265, 0.475);
  const turn = smootherstep(u, 0.66, 1);
  const tilt = -0.13 * smoothstep(u, 0.13, 0.49) * (1 - turn);
  const offset = 0.039 * h * (1 - smoothstep(u, 0.5, 0.82));
  const pressure = Math.exp(-((u - 0.555) ** 2) / 0.012);
  return { h, scale, altitude, tilt, offset, turn, blend, pressure };
}

// Use a right-handed tangent plane, including approaches over the poles.
export function approachBasis(radial) {
  const y = radial.clone().normalize();
  const x = new V().crossVectors(y, Math.abs(y.y) > 0.97 ? new V(0, 0, 1) : Y).normalize();
  const z = new V().crossVectors(x, y);
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
}
export function cameraBoom(u) {
  const a = smootherstep(u, 0.085, 0.59);
  return new V(lerp(9, -6, a), lerp(3.65, 11.85, a), lerp(14.5, 16, a));
}
export function passageFrame(body, u, endpoint) {
  const radial = endpoint.offset.clone().normalize();
  let basis = approachBasis(radial);
  if (endpoint.site) {
    // Aim at the outpost as Earth rotates below the incoming ship.
    const correction = new Q().setFromUnitVectors(radial, endpoint.site);
    const arc = new Q().slerp(correction, 1 - smootherstep(u, 0.5, 0.96));
    radial.applyQuaternion(arc);
    // Transport the local frame along the arc to preserve the horizon at the poles.
    basis.premultiply(arc);
  }
  const params = passageProfile(u, body.radius, endpoint.offset.length() - body.radius);
  const { scale, altitude, offset, turn, tilt } = params;
  const ship = new V()
    .copy(body.position)
    .addScaledVector(radial, body.radius + altitude)
    .add(new V(offset * scale, 0, 0).applyQuaternion(basis));
  const attitude = basis
    .clone()
    .multiply(new Q().setFromAxisAngle(new V(0, 0, 1), tilt))
    .slerp(endpoint.attitude, turn);
  const focus = new V(0, 3.45, 0).applyQuaternion(basis).multiplyScalar(scale);
  const boom = cameraBoom(u).applyQuaternion(basis);
  // Rotate the camera around the ship. Linear interpolation through the ship
  // clips its cabin when the departure view faces the opposite direction.
  const length = lerp(boom.length(), endpoint.cameraOffset.length() * 2, turn);
  const from = boom.normalize(),
    to = endpoint.cameraOffset.clone().normalize();
  const arc = new Q().setFromUnitVectors(from, to);
  const eye = from.applyQuaternion(new Q().slerp(arc, turn)).multiplyScalar(length);
  const camera = ship.clone().addScaledVector(eye, scale);
  const delta = camera.clone().sub(body.position);
  if (delta.length() < body.radius + 0.07)
    camera.copy(delta.setLength(body.radius + 0.07)).add(body.position);
  const up = Y.clone().applyQuaternion(basis);
  const look = new Q().setFromRotationMatrix(new T.Matrix4().lookAt(camera, focus.add(ship), up));
  // Preserve the exact endpoint including bank, viewing distance and mouse pitch.
  const forward = new V(0, 0, -1).applyQuaternion(endpoint.cameraRotation);
  const endTarget = endpoint.cameraOffset.clone().addScaledVector(forward, endpoint.cameraOffset.length());
  const endLook = new Q().setFromRotationMatrix(
    new T.Matrix4().lookAt(camera, ship.clone().addScaledVector(endTarget, 2 * scale * turn), Y),
  );
  look.slerp(endLook, turn).slerp(endpoint.cameraRotation, smootherstep(turn, 0.87, 1));
  return { ...params, ship, attitude, camera, rotation: look, field: lerp(53, endpoint.fov, turn), basis };
}
export function configureOrbitCamera(camera, frame) {
  camera.position.copy(frame.camera);
  camera.quaternion.copy(frame.rotation);
  camera.near = Math.max(0.00008, frame.scale * 0.14);
  camera.far = 7000;
  camera.fov = frame.field;
  camera.updateProjectionMatrix();
}

// During the narrow overlap between the two length scales, draw the actual
// orbital scene behind the local craft using the matching camera above. The
// planet and clouds replace distant terrain, never the foreground vehicle.
export function createHorizon(scene) {
  const orbitCamera = new T.PerspectiveCamera(53, 1, 0.0001, 7000);
  const uniforms = {
    viewMap: { value: null },
    fraction: { value: 0 },
    haze: { value: 0 },
    drift: { value: 0 },
    tint: { value: new T.Color() },
    aspect: { value: 1 },
  };
  const sheet = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      uniforms,
      vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        vec4 depth=projectionMatrix*vec4(0.,0.,-30.,1.);
        gl_Position=vec4(position.xy,depth.z/depth.w,1.);
      }`,
      fragmentShader: `
      uniform sampler2D viewMap;
      uniform float fraction,haze,drift,aspect;
      uniform vec3 tint;
      varying vec2 st;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*.1031);
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
      }
      void main(){
        vec2 x=(st-.5)*vec2(aspect,1.);
        vec2 uv=x*(8.-4.*fraction)+vec2(drift*.17,drift*.72);
        float f=noise(uv)*.51+noise(uv*2.13)*.28+noise(uv*5.9)*.14+noise(uv*14.2)*.07;
        float w=4.*fraction*(1.-fraction);
        float alpha=clamp(fraction+w*((f-.48)*.66+(st.y-.5)*.57),0.,1.);
        vec3 col=texture2D(viewMap,st).rgb;
        float vapor=haze*w*smoothstep(.19,.81,f+.11);
        col=mix(col,tint*(.51+.61*f),vapor);
        gl_FragColor=vec4(col,alpha+(1.-alpha)*vapor);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  scene.add(sheet);
  sheet.visible = false;
  sheet.frustumCulled = false;
  sheet.renderOrder = -120;
  let buffer;
  const size = new T.Vector2();
  return {
    render(renderer, space, orbital, starField, frame, id, camera, time, quality) {
      sheet.visible = false;
      if (!frame || !frame.blend || !renderer.setRenderTarget) return;
      renderer.getDrawingBufferSize(size);
      const ratio = Math.min(1, (quality === 'low' ? 900 : quality === 'balanced' ? 1600 : 2304) / size.x);
      if (!buffer)
        buffer = new T.WebGLRenderTarget(1, 1, {
          type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
          depthBuffer: true,
          stencilBuffer: false,
        });
      buffer.setSize(Math.max(1, Math.floor(size.x * ratio)), Math.max(1, Math.floor(size.y * ratio)));
      uniforms.viewMap.value = buffer.texture;
      uniforms.fraction.value = frame.blend;
      uniforms.haze.value =
        id === 'earth' ? 0.93 : id === 'mars' ? 0.54 : ['mercury', 'nivalis'].includes(id) ? 0 : 0.73;
      uniforms.tint.value.set(
        id === 'earth' ? '#d4e4fb' : id === 'mars' ? '#dda989' : id === 'cinder' ? '#df8461' : '#9ecdd1',
      );
      uniforms.aspect.value = orbitCamera.aspect = camera.aspect;
      uniforms.drift.value = time;
      configureOrbitCamera(orbitCamera, frame);
      const old = renderer.getRenderTarget(),
        wasVisible = space.visible;
      space.visible = true;
      orbital.update(orbitCamera, time, false);
      starField.position.copy(orbitCamera.position);
      try {
        renderer.setRenderTarget(buffer);
        renderer.render(space, orbitCamera);
      } finally {
        renderer.setRenderTarget(old);
        space.visible = wasVisible;
      }
      sheet.visible = true;
    },
    release() {
      sheet.visible = false;
      if (buffer) {
        buffer.dispose();
        buffer = null;
        uniforms.viewMap.value = null;
      }
    },
  };
}
