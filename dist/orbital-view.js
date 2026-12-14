import { earthSpin, earthPhase, earthTilt } from './daylight.js';
import * as T from './vendor/three.module.js';

// World-space normals keep the terminator facing the Sun as the map rotates.
const surfaceVS = `
varying vec2 tex;
varying vec3 n,eye;
void main(){
  tex=uv;
  vec4 world=modelMatrix*vec4(position,1.);
  n=mat3(modelMatrix)*normal;
  eye=cameraPosition-world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const output = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
`;

function globeMaterial(body, dir, atlas, clock, chart) {
  const id = body.id,
    isEarth = id === 'earth',
    star = id === 'sun';
  const sampled = ['mars', 'earth', 'jupiter', 'neptune', 'saturn', 'mercury', 'venus'].includes(id);
  const uniforms = {
    lightDir: { value: dir },
    t: clock,
    chart,
    base: { value: new T.Color(body.color) },
    worldRadius: { value: 0 },
    mapTex: { value: sampled ? atlas(id + '.jpg') : null },
  };
  if (isEarth) {
    uniforms.clouds = { value: atlas('clouds.png') };
    uniforms.dark = { value: atlas('night.jpg') };
  }
  return new T.ShaderMaterial({
    uniforms,
    defines: { ['WORLD_' + id.toUpperCase()]: 1, ...(sampled ? { ATLAS: 1 } : {}) },
    vertexShader: surfaceVS,
    fragmentShader:
      `
 varying vec2 tex;
 varying vec3 n,eye;
 uniform vec3 lightDir,base;
 uniform float t,chart,worldRadius;
 uniform sampler2D mapTex;
 #ifdef WORLD_EARTH
 uniform sampler2D clouds,dark;
 #endif
 float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
 float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y); }
 float fractal(vec2 p){return noise(p)*.48+noise(p*2.13)*.28+noise(p*4.4)*.14+noise(p*9.)*.07+noise(p*18.)*.03;}
 void main(){
   vec3 N=normalize(n),V=normalize(eye);
   float closeup=1.-smoothstep(.12,1.64,length(eye)/worldRadius);
   float mu=dot(N,lightDir),nv=max(dot(N,V),0.),rim=pow(1.-nv,3.);
   float insolation=smoothstep(-.05,.07,mu)*pow(max(.001,mu),.63);
   vec3 albedo=base;
   vec3 haze=base*.25;
   vec3 emission=vec3(0.);
   #ifdef ATLAS
    albedo=texture2D(mapTex,tex).rgb;
   #endif
   #ifdef WORLD_SUN
     vec2 st=tex*vec2(112.,56.);
     float f=fractal(st+vec2(t*.45,0.))+noise(st*6.)*.33;
     vec3 radiation=vec3(4.5,1.9,.52)*(.63+f*f*1.8)*(.26+.74*nv);
     gl_FragColor=vec4(radiation,1.);
   #else
    #ifdef WORLD_EARTH
      vec2 uv=tex+vec2(t*.00085,0.);
      float weather=texture2D(clouds,uv).a, shadow=texture2D(clouds,uv+vec2(.0018,.001)).a;
      if(closeup>.001){
        // Wind shear and small cloud cells fill the space between atlas samples.
        vec2 co=uv*vec2(236.,118.);
        float ridge=fractal(co*2.1);
        co+=vec2(3.8*ridge,1.7*ridge);
        float grain=fractal(co*9.6+ridge);
        float cover=weather+.18*ridge+.16*grain;
        float cloud=clamp(smoothstep(.245,.62,cover)*(.49+.31*ridge+.38*grain),0.,1.);
        shadow=mix(shadow,cloud*.69,closeup);
        weather=mix(weather,cloud,closeup*.79);
        float relief=fractal(tex*vec2(670.,335.)+grain*3.);
        albedo*=1.+closeup*(relief-.47)*.77;
      }
      float water=smoothstep(.005,.055,albedo.b-albedo.r)*(1.-smoothstep(.12,.38,albedo.g));
      albedo=mix(albedo*1.45,vec3(.009,.056,.128)+albedo*.4,water);
      albedo=mix(albedo*(1.-.6*shadow),vec3(1.28,1.32,1.36),min(1.,weather*1.45));
      float glitter=pow(max(dot(reflect(-lightDir,N),V),0.),68.);
      albedo+=vec3(1.,.89,.65)*glitter*water*1.8*(1.-weather);
      vec3 lights=texture2D(dark,tex).rgb;
      emission=(vec3(1.,.65,.26)*max(0.,lights.r-.017)*2.4+vec3(.0004,.0015,.004))*(1.-smoothstep(-.28,.05,mu))*(1.-.84*weather);
      haze=vec3(.095,.4,1.);
      emission+=vec3(.15,.42,.88)*pow(1.-nv,2.8)*smoothstep(-.19,.4,mu);
      emission+=vec3(.9,.25,.055)*exp(-abs(mu)*23.)*rim*.57;
    #elif defined(WORLD_MARS)
      albedo=albedo*vec3(1.35,.84,1.03)+vec3(.03,.009,.005);
      haze=vec3(.68,.28,.13);
      if(closeup>.001){
        vec2 a=tex*vec2(204.,102.);
        float f=fractal(a),rib=abs(fractal(a*4.+4.*f)-.45);
        float relief=fractal(a*51.+rib*2.);
        float tint=1.+.85*(f-.45)+.52*(relief-.4)-1.2*rib;
        albedo*=mix(1.,tint,closeup);
      }
    #elif defined(WORLD_JUPITER) || defined(WORLD_SATURN)
      float l=dot(albedo,vec3(.3,.58,.12));
      albedo=mix(albedo,vec3(l)*vec3(1.18,1.09,1.04),.56)*.86;
      haze=vec3(.77,.61,.44);
    #elif defined(WORLD_NEPTUNE)
      albedo=albedo*vec3(.96,1.03,1.52);
    #elif defined(WORLD_MERCURY)
      if(albedo.r<.003)albedo=texture2D(mapTex,vec2(fract(tex.x+.33),.28+.35*tex.y)).rgb;
      albedo*=vec3(1.18,1.11,1.);
      haze=vec3(0.);
      if(closeup>.001)albedo*=1.+(fractal(tex*vec2(960.,480.))-.4)*closeup;
    #elif defined(WORLD_VENUS)
      float w=fractal(tex*vec2(5.,26.)+fractal(tex*8.)*1.8);
      albedo=mix(albedo,vec3(1.,.82,.57)*(.48+.76*w),.96);
      haze=vec3(1.,.74,.38);
    #elif defined(WORLD_URANUS)
      albedo*=.78+.24*fractal(tex*vec2(3.,93.));
    #else
      float f=fractal(tex*vec2(18.,9.)+fractal(tex*11.)*2.);
      #ifdef WORLD_CINDER
       emission=vec3(1.6,.11,.012)*pow(1.-abs(f-.45),120.);
       albedo*=.14+f*f;
      #elif defined(WORLD_ELYSIAN)
       albedo=mix(vec3(.006,.07,.1),base*smoothstep(.3,.85,f),smoothstep(.47,.52,f));
      #else
       albedo*=.25+f*1.15;
      #endif
    #endif
    vec3 color=albedo*(.004+1.35*insolation+chart*.22)+emission+haze*rim*smoothstep(-.18,.32,mu)*.67;
    gl_FragColor=vec4(color,1.);
   #endif
   ` +
      output +
      `
 }`,
  });
}

function limb(body, dir) {
  const color =
    { earth: '#57a2ff', sun: '#ff9e40', mars: '#d4845b', venus: '#ffcc80' }[body.id] || body.color;
  return new T.ShaderMaterial({
    uniforms: {
      tint: { value: new T.Color(color) },
      lightDir: { value: dir },
      sun: { value: body.id === 'sun' ? 1 : 0 },
    },
    side: T.BackSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: surfaceVS,
    fragmentShader: `varying vec3 n,eye; uniform vec3 tint,lightDir;uniform float sun;
  void main(){
    vec3 N=normalize(n);float nv=abs(dot(N,normalize(eye)));
    float lit=mix(smoothstep(-.28,.42,dot(N,lightDir)),1.,sun);
    float rim=pow(min(1.,nv/mix(.24,.82,sun)),mix(5.,9.,sun));
    gl_FragColor=vec4(tint,lit*rim*mix(.74,.94,sun));
    #include <colorspace_fragment>
  }`,
  });
}
function ringSystem(radius, dir) {
  const rings = new T.Mesh(
    new T.RingGeometry(1.21 * radius, 2.27 * radius, 192),
    new T.ShaderMaterial({
      uniforms: { lightDir: { value: dir }, radius: { value: radius } },
      side: T.DoubleSide,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec3 p;void main(){p=mat3(modelMatrix)*position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:
        `varying vec3 p;uniform vec3 lightDir;uniform float radius;
   void main(){vec3 pos=p/radius;float r=length(pos);
    float band=.78+.07*sin(520.*r)+.07*sin(235.*r)+.05*sin(1870.*r)+.08*cos(38.*r);
    float opacity=band*smoothstep(1.21,1.56,r)*(1.-smoothstep(2.22,2.27,r));
    opacity*=1.-.94*smoothstep(1.915,1.93,r)*(1.-smoothstep(1.98,1.995,r));
    opacity*=1.-.84*smoothstep(2.16,2.164,r)*(1.-smoothstep(2.17,2.174,r));
    float s=dot(pos,lightDir)<0.?smoothstep(.95,1.02,length(cross(pos,lightDir))):1.;
    gl_FragColor=vec4(mix(vec3(.34,.27,.22),vec3(.85,.76,.6),band)*(.04+s*.79),opacity);
    ` +
        output +
        `}`,
    }),
  );
  rings.rotation.set(1.13, 0, 0.16);
  return rings;
}

export function createOrbitalView(space, loader) {
  const time = { value: 0 },
    chart = { value: 0 },
    textures = new Map();
  function atlas(name) {
    if (!textures.has(name)) {
      const a = loader.load('./assets/maps/' + name);
      a.colorSpace = T.SRGBColorSpace;
      a.wrapS = T.RepeatWrapping;
      textures.set(name, a);
    }
    return textures.get(name);
  }
  const backdrop = new T.Mesh(
    new T.SphereGeometry(3650, 64, 40),
    new T.MeshBasicMaterial({
      color: '#c1c8db',
      map: atlas('stars.webp'),
      side: T.BackSide,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    }),
  );
  backdrop.rotation.set(0.22, 1.84, 0.33);
  backdrop.renderOrder = -100;
  space.add(backdrop);
  const paths = new T.Group();
  space.add(paths);
  function globe(body, loc, group) {
    const dir = group.position.clone().negate().normalize();
    const globe = new T.Mesh(
      new T.SphereGeometry(
        loc.radius,
        ['earth', 'mars', 'mercury'].includes(body.id) ? 192 : 96,
        ['earth', 'mars', 'mercury'].includes(body.id) ? 120 : 60,
      ),
      globeMaterial(body, dir, atlas, time, chart),
    );
    globe.userData.spin =
      {
        mercury: 0.001,
        venus: -0.0003,
        earth: earthSpin,
        mars: 0.0107,
        jupiter: 0.026,
        saturn: 0.024,
        uranus: -0.015,
        neptune: 0.016,
        sun: 0.0006,
      }[body.id] || 0.013;
    globe.rotation.order = 'ZXY';
    globe.rotation.z =
      { earth: earthTilt, mars: 0.42, uranus: 1.71, neptune: 0.48, saturn: 0.43 }[body.id] || 0.05;
    globe.rotation.y = body.id === 'earth' ? earthPhase : body.id === 'jupiter' ? 2.8 : 0;
    globe.material.uniforms.worldRadius.value = loc.radius;
    group.add(globe);
    if (!['mercury', 'nivalis'].includes(body.id)) {
      const shell = new T.Mesh(
        new T.SphereGeometry(
          loc.radius * (body.id === 'sun' ? 1.75 : body.id === 'mars' ? 1.012 : 1.029),
          96,
          54,
        ),
        limb(body, dir),
      );
      group.add(shell);
    }
    if (body.id === 'saturn') group.add(ringSystem(loc.radius, dir));
    return globe;
  }
  return {
    globe,
    paths,
    stars: backdrop.material.map,
    update(camera, t, overview) {
      time.value = t;
      chart.value = overview ? 1 : 0;
      paths.visible = overview;
      backdrop.position.copy(camera.position);
    },
  };
}
