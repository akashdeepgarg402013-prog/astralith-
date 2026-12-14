import * as T from './vendor/three.module.js';
import { elevation, valleyHeight, riverX } from './terrain.js';

export function mountainHeight(x, z) {
  const d = Math.hypot(x - 13, z - 28);
  if (d <= 15) return 2.1;
  const base = elevation(x, z),
    mass = T.MathUtils.smoothstep(base, 15, 80);
  // Break up the measured ridges without disturbing the landing area or stream.
  const ripple =
    Math.sin(x * 1.45 + z * 0.72) * 0.6 +
    Math.sin(x * 0.4 - z * 0.66) * 1.12 +
    Math.cos(x * 2.2 - z * 0.53) * 0.45;
  const ridge = Math.abs(Math.sin(x * 0.16 + z * 0.073 + Math.sin(z * 0.091))) * 4.5;
  const height = base + mass * (ripple - ridge + 3);
  return T.MathUtils.lerp(2.1, height, T.MathUtils.smoothstep(d, 15, 27));
}
export function floorAt(x, z) {
  const pad = x >= 9 && x <= 25 && z >= 18 && z <= 32;
  return pad ? (x >= 13 && z >= 19 && z <= 29 ? 2.29 : 2.235) : mountainHeight(x, z);
}
const loadedTiles = new WeakMap();
export function tile(loader, path, repeat = 1) {
  if (!loadedTiles.has(loader)) loadedTiles.set(loader, new Map());
  const cache = loadedTiles.get(loader),
    key = path + '|' + repeat;
  if (cache.has(key)) return cache.get(key);
  const map = loader.load('./assets/' + path);
  map.colorSpace = T.SRGBColorSpace;
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.repeat.setScalar(repeat);
  map.userData.shared = true;
  cache.set(key, map);
  return map;
}

function mountainMaterial(loader) {
  const mat = new T.MeshStandardMaterial({ map: tile(loader, 'meadow.webp'), roughness: 0.95 });
  const extra = {
    cliff: tile(loader, 'bedrock.webp'),
    snow: tile(loader, 'ground/snow.webp'),
    soil: tile(loader, 'ground/gravel.webp'),
    shale: tile(loader, 'ground/trail.webp'),
  };
  mat.onBeforeCompile = (s) => {
    for (const [name, value] of Object.entries(extra)) s.uniforms[name] = { value };
    s.vertexShader =
      'varying vec3 wp,wn;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wp=position;wn=normal;');
    s.fragmentShader =
      `varying vec3 wp,wn;uniform sampler2D cliff,snow,soil,shale;
   float stroke(vec2 p,vec2 a,vec2 b){
     vec2 u=b-a;
     return length(p-a-u*clamp(dot(p-a,u)/dot(u,u),0.,1.));
   }
   ` +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
    vec3 w=pow(abs(normalize(wn)),vec3(4.));w/=max(.01,w.x+w.y+w.z);
    vec2 uv0=wp.xz;
    vec4 a=texture2D(cliff,wp.zy*.066)*w.x+texture2D(cliff,uv0*.069)*w.y+texture2D(cliff,wp.xy*.066)*w.z;
    vec4 b=texture2D(map,uv0*.151),c=texture2D(soil,uv0*.31);
    vec4 gravel=texture2D(shale,uv0*.043);
    float mottling=texture2D(map,uv0*.014).a;
    float incline=1.-max(.0,normalize(wn).y);
    float line=min(stroke(uv0,vec2(7.,30.),vec2(10.,36.)),stroke(uv0,vec2(10.,36.),vec2(18.,27.)));
    float dusty=1.-smoothstep(1.2,3.25,line+.78*(b.a-.5)+c.g);
    float scree=smoothstep(15.,34.,wp.y+12.*incline+9.*(mottling-.5));
    float stone=smoothstep(.12,.39,incline+.14*(a.a-.4));
    float height=wp.y+8.*sin(wp.x*.06+wp.z*.035)+19.*(a.a-.5)+12.*(mottling-.5);
    float frost=smoothstep(36.,61.,height-incline*23.)*(1.-smoothstep(.26,.76,incline+.25*(a.a-.5)));
    vec3 grass=b.rgb*vec3(.84,1.12,.73)*(.67+1.3*mottling);
    vec3 gravelColor=mix(c.rgb*.87,gravel.rgb*1.05,scree);
    vec3 bed=mix(grass,gravelColor,max(scree,dusty));
    vec3 rock=(a.rgb*.67+vec3(.015,.017,.022))*(.55+.92*gravel.r);
    bed=mix(bed,rock,max(stone,.75*scree));
    vec3 ice=texture2D(snow,wp.xz*.077).rgb*vec3(1.12,1.16,1.2);
    diffuseColor.rgb*=mix(bed,ice,frost);
    float relief=mix(mix(b.a,c.g,dusty),a.a,stone)*(1.-.65*frost);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
     vec3 r1=cross(dy,normal),r2=cross(normal,dx);
     float determinant=dot(dx,r1);
     vec3 grad=sign(determinant)*(dFdx(relief)*r1+dFdy(relief)*r2);
     normal=normalize(max(abs(determinant),1.e-8)*normal-mix(.029,.29,stone)*grad);
   `,
        );
  };
  mat.customProgramCacheKey = () => 'alpine-blend-2';
  return mat;
}

export function createTerrain(parent, loader) {
  // Nonuniform sampling keeps most triangles close to the valley floor.
  const nx = 244,
    nz = 324,
    g = new T.PlaneGeometry(1, 1, nx, nz),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) * 2,
      dz = -p.getY(i) * 2;
    const x = 9 + dx * (91 + (dx > 0 ? 115 : 133) * Math.abs(dx)),
      z = 22 + dz * (135 + (dz > 0 ? 153 : 282) * Math.abs(dz));
    p.setXYZ(i, x, mountainHeight(x, z), z);
  }
  g.computeVertexNormals();
  const ground = new T.Mesh(g, mountainMaterial(loader));
  ground.receiveShadow = true;
  parent.add(ground);
  const water = new T.PlaneGeometry(1, 1, 14, 470),
    v = water.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const z = 0 - v.getY(i) * 453,
      x = riverX(z) + v.getX(i) * 8.2;
    v.setXYZ(i, x, valleyHeight(z) - 0.64 + 0.022 * Math.sin(z * 7 + x * 5), z);
  }
  water.computeVertexNormals();
  const stream = new T.Mesh(
    water,
    new T.MeshStandardMaterial({ color: '#38626a', metalness: 0.42, roughness: 0.17, envMapIntensity: 1.1 }),
  );
  const flow = { value: 0 };
  stream.userData.flow = flow;
  stream.material.onBeforeCompile = (shader) => {
    shader.uniforms.current = flow;
    shader.vertexShader =
      'varying vec3 river;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nriver=position;');
    shader.fragmentShader =
      'varying vec3 river;uniform float current;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      vec2 uv=river.xz;
      uv.x+=.52*sin(uv.y*.31);
      float r=sin(uv.y*8.8-current*5.+sin(uv.x*7.))*cos(uv.x*4.3+current);
      float s=sin(uv.x*6.7+uv.y*5.-current*6.)*cos(uv.y*3.4-current*3.);
      normal=normalize(normal+mat3(viewMatrix)*vec3(r*.126,0.,s*.185));
      diffuseColor.rgb+=vec3(.26,.35,.35)*pow(max(.0,.5*r+.5*s),4.);
    `,
      );
  };
  stream.receiveShadow = true;
  parent.add(stream);
  return stream;
}
export function createSky(loader) {
  const panorama = tile(loader, 'ground/sky.webp');
  panorama.wrapT = T.ClampToEdgeWrapping;
  const sky = new T.Mesh(
    new T.SphereGeometry(1650, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new T.Color() },
        bottom: { value: new T.Color() },
        panorama: { value: panorama },
        stars: { value: null },
        daylight: { value: 1 },
        twilight: { value: 0 },
        earth: { value: 1 },
        gas: { value: 0 },
        time: { value: 0 },
        lightDir: { value: new T.Vector3() },
        sunStrength: { value: 1 },
      },
      vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 p;uniform sampler2D panorama,stars;uniform float daylight,twilight;uniform vec3 top,bottom,lightDir;uniform float time,earth,gas,sunStrength;
  float hash(vec2 q){vec3 s=fract(vec3(q.xyx)*.1031);s+=dot(s,s.yzx+33.33);return fract((s.x+s.y)*s.z);}
  float wind(vec2 x){
    vec2 i=floor(x),f=fract(x);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
  }
  float bank(vec2 p){
   mat2 m=mat2(1.69,1.16,-1.16,1.69);
   float n=.5*wind(p);p=m*p;n+=.25*wind(p);p=m*p;n+=.125*wind(p);p=m*p;n+=.067*wind(p);return n+.04*wind(m*p);
  }
  void main(){
    vec3 d=normalize(p);
    float h=clamp(d.y,0.,1.);
    float sun=max(0.,dot(d,lightDir));
    vec3 col=mix(bottom,top,pow(h,.54));
    if(earth>.5){
      vec2 uv=vec2(atan(d.z,d.x)*.15915494+.137+time*.00017,.518+asin(h)*.305);
      vec3 tex=texture2D(panorama,uv).rgb;
      col=mix(vec3(.77,.81,.83),tex*vec3(.82,.94,1.),smoothstep(.005,.36,h));
      col+=vec3(1.,.68,.35)*.29*pow(sun,10.);
      vec2 stellar=vec2(atan(d.z,d.x)*.15915494+.5+time*.00031,.5+asin(h)*.31831);
      vec3 night=vec3(.0017,.005,.016)+texture2D(stars,stellar).rgb*(.18+.64*h);
      night+=vec3(.009,.021,.036)*exp(-7.*h);
      col=mix(night,col*mix(vec3(.63,.52,.74),vec3(1.),daylight),daylight);
      col+=twilight*vec3(1.,.213,.043)*(.24+pow(sun,4.))*exp(-4.3*h);
      col+=twilight*vec3(.14,.12,.235)*h;
    
    }
    if(gas>.5){
     vec2 st=d.xz/(.27+abs(d.y))+.001*cameraPosition.xz;
     st.x-=time*.047;
     st.y+=cameraPosition.y*.009*gas;
     float w=bank(st*1.55);
     float v=bank(st*4.+w*3.2);
     float breeze=bank(st*6.5+vec2(v*2.,w*3.));
     vec3 clouds=mix(top*.43,bottom*1.5,smoothstep(.17,.81,.25*w+.44*v+.31*breeze));
     col=mix(clouds,col,.18+.44*(1.-smoothstep(.0,.3,abs(d.y))));
   }
   col+=vec3(1.,.78,.52)*sunStrength*(.45*pow(sun,32.)+.82*pow(sun,630.)+6.*smoothstep(.99991,.99998,sun));
    gl_FragColor=vec4(col,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`,
    }),
  );
  sky.renderOrder = -100;
  return sky;
}
