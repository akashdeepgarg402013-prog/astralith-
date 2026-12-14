import * as T from './vendor/three.module.js';
export function atmosphereMaterial(color, strength = 0.3) {
  return new T.ShaderMaterial({
    uniforms: { tint: { value: new T.Color(color) }, strength: { value: strength } },
    transparent: true,
    depthWrite: false,
    side: T.BackSide,
    blending: T.AdditiveBlending,
    vertexShader:
      'varying vec3 normalView;varying vec3 viewDirection;void main(){vec4 p=modelViewMatrix*vec4(position,1.0);normalView=normalize(normalMatrix*normal);viewDirection=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader:
      'uniform vec3 tint;uniform float strength;varying vec3 normalView;varying vec3 viewDirection;void main(){float rim=pow(1.0-abs(dot(normalize(normalView),normalize(viewDirection))),3.0);gl_FragColor=vec4(tint,rim*strength);}',
  });
}
export function createContactShadow(radius = 3) {
  const n = 64,
    bytes = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(((x + 0.5) / n) * 2 - 1, ((y + 0.5) / n) * 2 - 1),
        k = (y * n + x) * 4;
      bytes[k + 3] = Math.max(0, 1 - d) ** 2 * 150;
    }
  const map = new T.DataTexture(bytes, n, n);
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  const o = new T.Mesh(
    new T.PlaneGeometry(radius * 2, radius * 2),
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  o.rotation.x = -Math.PI / 2;
  return o;
}
