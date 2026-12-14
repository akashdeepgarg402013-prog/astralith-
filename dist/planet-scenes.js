import { buildInstrument, cloudField } from './field-kit.js';
import { tile } from './landscape.js';
import * as T from './vendor/three.module.js';
import { surfaceMaterial } from './surface-material.js';
import { profiles, heightAt } from './environments.js';
export function buildPlanetScene(
  id,
  group,
  {
    night = false,
    storm = false,
    loader,
    quality = { rocks: 180, particles: 0.65, terrainSegments: 140 },
  } = {},
) {
  const p =
    profiles[id] ||
    {
      elysian: { ground: '#487368', sky: '#aadacf', sites: [] },
      cinder: { ground: '#4d3b38', sky: '#bf6942', sites: [] },
      nivalis: { ground: '#b7cddc', airless: true, sky: '#000000', sites: [] },
    }[id];
  if (!p) return null;
  let cloudLayer;
  let seed = 123;
  const rand = () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const sites = [],
    rockBatches = [];
  let dust, ground;
  function mesh(g, m, x, y, z) {
    const o = new T.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = o.receiveShadow = true;
    group.add(o);
    return o;
  }
  function material(c) {
    return new T.MeshStandardMaterial({ color: c, roughness: 1 });
  }
  if (p.airless && !night) {
    mesh(new T.SphereGeometry(3.5, 24, 16), new T.MeshBasicMaterial({ color: '#fff0bb' }), -250, 125, -160);
  }
  if (p.airless && night) {
    const stars = [];
    for (let i = 0; i < 500; i++) {
      const a = rand() * Math.PI * 2,
        el = rand() * 1.4;
      stars.push(Math.cos(a) * Math.cos(el) * 500, Math.sin(el) * 500, Math.sin(a) * Math.cos(el) * 500);
    }
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
    group.add(new T.Points(sg, new T.PointsMaterial({ color: '#bccbd9', size: 0.7 })));
  }
  function groundGeometry(segments) {
    const g = new T.PlaneGeometry(350, 350, segments, segments);
    g.rotateX(-Math.PI / 2);
    const v = g.attributes.position,
      colors = [];
    for (let i = 0; i < v.count; i++) {
      const x = v.getX(i),
        z = v.getZ(i),
        h = heightAt(id, x, z);
      v.setY(i, h);
      const c = new T.Color('#ffffff').multiplyScalar(
        0.8 + 0.1 * Math.sin(x * 0.14 + z * 0.11) + 0.07 * Math.sin(h * 2),
      );
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }
  if (!p.gas) {
    const groundMat = surfaceMaterial(id);
    const palette = {
      mars: ['dirt', '#efb091'],
      mercury: ['trail', '#98989d'],
      venus: ['hill', '#af9482'],
      cinder: ['hill', '#604644'],
      nivalis: ['snow', '#ebf5ff'],
      elysian: ['trail', '#79d9bb'],
    };
    if (loader) {
      const [texture, tint] = palette[id],
        detail = tile(loader, 'ground/' + texture + '.webp', 58);
      groundMat.map.dispose();
      groundMat.map = detail;
      groundMat.color.set(tint);
      groundMat.bumpScale = 0.047;
      groundMat.roughnessMap = null;
      const fine = tile(loader, 'ground/gravel.webp', 105);
      groundMat.userData.detailMap = fine;
      groundMat.onBeforeCompile = (s) => {
        s.uniforms.regolith = { value: fine };
        s.fragmentShader =
          'uniform sampler2D regolith;\n' +
          s.fragmentShader.replace(
            '#include <map_fragment>',
            `
       vec3 dust=texture2D(map,vMapUv).rgb;
       vec3 detail=texture2D(regolith,vMapUv*2.25).rgb;
       vec3 broad=texture2D(map,vMapUv*.13).rgb;
       float grains=dot(detail,vec3(.21,.72,.07));
       diffuseColor.rgb*=mix(dust,broad,.24)*(.73+grains*1.62);
    `,
          );
      };
      groundMat.customProgramCacheKey = () => 'photomineral';
    }
    // Low-angle relief around the playable square hides its outer edge.
    const hills = new T.PlaneGeometry(1, 1, 260, 44),
      pos = hills.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const a = (pos.getX(i) + 0.5) * Math.PI * 2,
        n = pos.getY(i) + 0.5,
        rad = 151 + n * 215,
        x = Math.sin(a) * rad,
        z = Math.cos(a) * rad;
      const peaks =
        Math.abs(Math.sin(8 * a + n * 4 + Math.sin(11 * a))) +
        0.35 * Math.sin(22 * a + n * 3) +
        0.17 * Math.sin(61 * a);
      const rise = 7 + peaks * (id === 'mars' ? 17 : 24) + rand() * 4;
      pos.setXYZ(i, x, -12 + (rise + 12) * Math.pow(Math.sin(Math.PI * n), 0.62), z);
    }
    hills.computeVertexNormals();
    const mountains = new T.MeshStandardMaterial({
      color: palette[id][1],
      map: groundMat.map,
      side: T.DoubleSide,
      roughness: 1,
    });
    mesh(new T.BufferGeometry().copy(hills), mountains, 0, 0, 0).castShadow = false;
    ground = mesh(groundGeometry(quality.terrainSegments), groundMat, 0, 0, 0);
    const rockMaterial = surfaceMaterial(id, { rock: true }),
      dummy = new T.Object3D();
    if (loader) {
      rockMaterial.map.dispose();
      rockMaterial.map = tile(
        loader,
        'ground/' + (id === 'mars' || id === 'cinder' ? 'hill' : 'trail') + '.webp',
        1.35,
      );
      rockMaterial.color.set(
        id === 'mars' ? '#d4ab95' : id === 'nivalis' ? '#effaff' : id === 'cinder' ? '#685350' : '#b0afab',
      );
      rockMaterial.roughnessMap = null;
      rockMaterial.bumpScale = 0.045;
    }
    for (let type = 0; type < 3; type++) {
      const geo = new T.IcosahedronGeometry(1, 1),
        v = geo.attributes.position;
      for (let j = 0; j < v.count; j++) {
        const x = v.getX(j),
          y = v.getY(j),
          z = v.getZ(j),
          d = 1 + 0.18 * Math.sin(x * 7 + y * 9 + z * 6);
        v.setXYZ(j, x * d, y * d, z * d);
      }
      geo.computeVertexNormals();
      const batch = new T.InstancedMesh(geo, rockMaterial, 120);
      for (let i = 0; i < 120; i++) {
        const near = i % 3 === 0;
        let x, z;
        do {
          x = (rand() - 0.5) * (near ? 52 : 222);
          z = (rand() - 0.5) * (near ? 52 : 222);
        } while (Math.hypot(x, z) < (near ? 3 : 10));
        const size = near ? 0.08 + rand() * 0.34 : 0.3 + rand() * (type === 2 ? 2.2 : 1.1);
        dummy.position.set(x, heightAt(id, x, z), z);
        dummy.scale.set(size, size * (0.3 + rand() * 0.7), size * (0.7 + rand() * 0.6));
        dummy.rotation.set(rand(), rand() * 6, rand());
        dummy.updateMatrix();
        batch.setMatrixAt(i, dummy.matrix);
        batch.setColorAt(i, new T.Color('#ffffff').multiplyScalar(0.65 + rand() * 0.4));
      }
      batch.computeBoundingSphere();
      batch.count = Math.floor(quality.rocks / 3);
      batch.castShadow = batch.receiveShadow = true;
      group.add(batch);
      rockBatches.push(batch);
    }

    for (const [name, x, z, note] of p.sites) {
      const y = heightAt(id, x, z);
      sites.push({ name, x, z, note });
      for (let i = 0; i < 4; i++) {
        const outcrop = mesh(new T.DodecahedronGeometry(1, 0), rockMaterial, x, y + i * 0.45 + 0.2, z);
        outcrop.rotation.y = 0.42 * i;
        outcrop.scale.set(2.5 - i * 0.33, 0.8 - i * 0.09, 1.9 - i * 0.18);
      }
      const post = mesh(new T.CylinderGeometry(0.035, 0.035, 2, 8), material('#b1d0c7'), x + 3, y + 1, z);
      mesh(new T.SphereGeometry(0.14, 8, 8), new T.MeshBasicMaterial({ color: '#b9efd5' }), x + 3, y + 2, z);
    }
    if (id === 'mars') {
      const pts = [];
      for (let i = 0; i < 1000; i++) pts.push((rand() - 0.5) * 200, rand() * 25, (rand() - 0.5) * 200);
      const dg = new T.BufferGeometry();
      dg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
      dust = new T.Points(
        dg,
        new T.PointsMaterial({
          color: '#c29778',
          size: storm ? 0.13 : 0.055,
          transparent: true,
          opacity: storm ? 0.55 : 0.2,
          depthWrite: false,
        }),
      );
      dust.geometry.setDrawRange(0, Math.floor(1000 * quality.particles));
      group.add(dust);
    }
  } else {
    cloudLayer = cloudField(group, id, rand, p.sky);
    cloudLayer.quality(quality);
  }
  const probe = p.remote ? buildInstrument(!!p.gas) : new T.Group();
  probe.visible = !!p.remote;
  if (p.remote) group.add(probe);
  return {
    probe,
    sites,
    setQuality(next) {
      cloudLayer?.quality(next);
      rockBatches.forEach((b) => (b.count = Math.floor(next.rocks / 3)));
      if (ground && next.terrainSegments !== quality.terrainSegments) {
        ground.geometry.dispose();
        ground.geometry = groundGeometry(next.terrainSegments);
      }
      if (dust) dust.geometry.setDrawRange(0, Math.floor(1000 * next.particles));
      quality = next;
    },
    update(dt, time, origin) {
      if (dust) {
        const a = dust.geometry.attributes.position;
        for (let i = 0; i < a.count; i++) {
          a.setX(i, a.getX(i) + dt * (storm ? 14 : 3));
          if (a.getX(i) > 100) a.setX(i, -100);
        }
        a.needsUpdate = true;
      }
      if (p.remote) {
        cloudLayer?.update(dt, time, origin);
        probe.position.copy(origin);
        probe.position.y = p.gas ? origin.y + 0.15 * Math.sin(time * 1.3) : heightAt(id, origin.x, origin.z);
        if (p.gas) {
          probe.rotation.z = 0.084 * Math.sin(time * 1.18);
          probe.rotation.x = 0.08 * Math.cos(time * 0.68);
        }
      }
    },
    dispose() {},
  };
}
