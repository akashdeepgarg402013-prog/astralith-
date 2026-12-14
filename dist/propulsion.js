import * as T from './vendor/three.module.js';
import { hazeMap } from './field-kit.js';

export function createPlumes() {
  const group = new T.Group(),
    time = { value: 0 },
    power = { value: 0 },
    vacuum = { value: 0 };
  // Each jet is anchored to the bell. The axial falloff fades to transparent
  // rather than stretching a solid cone past the nozzle.
  for (const side of [-1, 1]) {
    const slot = new T.Group();
    group.add(slot);
    slot.position.set(1.45 * side, 0.57, 0);
    for (let layer = 0; layer < 2; layer++) {
      const material = new T.ShaderMaterial({
        uniforms: { t: time, power, vacuum, inner: { value: layer } },
        side: T.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `varying vec2 st;uniform float t,inner,vacuum,power;
       void main(){st=uv;float d=1.-uv.y;vec3 p=position;
         float wobble=sin(uv.x*18.84956+d*7.+t*34.)*.06*d;
         float width=mix(1.-.81*d,.89+d*.94,vacuum)+wobble+.06*sin(28.*d-t*10.);
         p.xz*=width*mix(1.,.48,inner);
         p.y=-d*(.32+power*5.4)*(1.-inner*.33);
         gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
        fragmentShader: `varying vec2 st;uniform float t,inner,power,vacuum;
       void main(){
         float d=1.-st.y;
         float cell=pow(.5+.5*sin(38.*d-t*9.),3.);
         float flicker=.94+.06*sin(t*47.+st.y*60.);
         float a=pow(1.-d,1.58)*(.46+.34*cell+inner*.6)*flicker*smoothstep(.0,.2,power);
         vec3 hot=mix(vec3(.72,.87,1.),vec3(1.,.95,.84),inner);
         vec3 cold=mix(vec3(1.,.34,.092),vec3(.11,.39,.95),vacuum);
         gl_FragColor=vec4(mix(hot,cold,smoothstep(.02,.52,d)),a);
       }`,
      });
      const jet = new T.Mesh(new T.CylinderGeometry(0.45, 0.45, 1, 24, 22, true), material);
      jet.frustumCulled = false;
      slot.add(jet);
    }
    const flare = new T.Sprite(
      new T.SpriteMaterial({
        map: hazeMap(),
        color: '#a7d5ff',
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    flare.position.y = -0.25;
    flare.scale.setScalar(2.6);
    slot.add(flare);
  }
  const glow = new T.PointLight('#ffaf62', 0, 13, 2);
  glow.position.set(0, -0.8, 0);
  group.add(glow);
  return {
    group,
    fire(craft, thrust, timeSeconds, isSpace) {
      const k = Math.max(0, thrust);
      group.visible = k > 0.01;
      group.position.copy(craft.position);
      group.quaternion.copy(craft.quaternion);
      group.scale.copy(craft.scale);
      time.value = timeSeconds;
      power.value = k;
      vacuum.value = isSpace ? 1 : 0;
      glow.color.set(isSpace ? '#88c3ff' : '#ffad61');
      glow.intensity = k * (isSpace ? 24 : 55) * craft.scale.x ** 2;
      glow.distance = 13 * craft.scale.x;
      for (const slot of group.children)
        if (slot.isGroup) slot.children[2].material.opacity = Math.min(0.95, k * 1.36);
    },
  };
}

// A blunt shock front below the heat shield and a thinning, turbulent wake.
// This is a visual response to the scripted entry profile, not a CFD solve.
export function createEntrySheath() {
  const root = new T.Group(),
    heat = { value: 0 },
    clock = { value: 0 };
  root.visible = false;
  const points = [];
  for (let i = 0; i <= 48; i++) {
    const s = i / 48;
    const radius = 2.37 * Math.sqrt(1 - Math.exp(-s * 15)) + 0.75 * s + 0.45 * s * s;
    points.push(new T.Vector2(radius, -0.55 + s * 10.6));
  }
  const geometry = new T.LatheGeometry(points, 96);
  const skin = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { heat, t: clock },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      vertexShader: `
      varying vec2 st;
      varying vec3 v,n;
      uniform float t;
      void main(){
        st=uv;
        float d=uv.y;
        vec3 p=position;
        p.xz*=1.+d*(.043*sin(uv.x*37.699+t*1.8-d*15.)+.057*sin(uv.x*75.398-t*2.1+d*10.));
        n=normalMatrix*normal;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        v=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
      fragmentShader: `
      varying vec2 st;
      varying vec3 n,v;
      uniform float heat,t;
      void main(){
        float d=st.y;
        float edge=pow(clamp(1.-abs(dot(normalize(n),normalize(v))),0.,1.),2.5);
        float a=6.283185*st.x;
        float smoke=sin(a*19.+d*7.+sin(a*7.-t*2.4+d*16.)+sin(a*11.-t*1.5));
        float cell=.5+.5*sin(93.*d-18.*t+2.*smoke+sin(a*32.-t));
        float streak=pow(.5+.5*smoke,5.)*(.26+.74*cell);
        float wake=(.13+.88*edge+1.15*streak)*pow(1.-d,2.2);
        float bow=exp(-14.*d)*(.7+edge)*(.7+.3*cell);
        vec3 colour=mix(vec3(1.,.12,.024),vec3(1.,.58,.2),exp(-d*7.))+vec3(.75,.82,1.)*bow;
        gl_FragColor=vec4(colour,heat*(bow+wake*.65));
      }`,
    }),
  );
  skin.frustumCulled = false;
  root.add(skin);
  const light = new T.PointLight('#ff5c18', 0, 8);
  light.position.set(0, 0.12, 0);
  root.add(light);
  return {
    root,
    set(craft, intensity, time) {
      root.visible = intensity > 0.005;
      if (!root.visible) return;
      heat.value = intensity;
      clock.value = time;
      root.position.copy(craft.position);
      root.scale.copy(craft.scale);
      root.quaternion.copy(craft.quaternion);
      light.intensity = 50 * intensity * craft.scale.x ** 2;
      light.distance = 10 * craft.scale.x;
    },
  };
}
