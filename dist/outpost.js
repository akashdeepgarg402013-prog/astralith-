import * as T from './vendor/three.module.js';
import { mesh, rod, batchGroup, createEngineeringMaterials } from './model-kit.js';
import { tile } from './landscape.js';

export function createOutpost(parent, loader, doc) {
  const base = new T.Group();
  parent.add(base);
  const m = createEngineeringMaterials(),
    steel = m.alloy,
    black = m.dark,
    white = m.ceramic;
  const paint = (color, metalness = 0.15) => new T.MeshStandardMaterial({ color, metalness, roughness: 0.7 });
  const yellow = paint('#eaa33b'),
    oxide = paint('#c14c20'),
    stripe = paint('#ebe6d4'),
    blue = paint('#394c55');
  const fixture = new T.MeshBasicMaterial({ color: '#fff6ce' }),
    red = new T.MeshBasicMaterial({ color: '#ff542a', toneMapped: false });
  const box = (x, y, z, w, h, d, mat, g = base) => mesh(new T.BoxGeometry(w, h, d), mat, g, [x, y, z]);
  const cyl = (x, y, z, r, h, mat, g = base) => mesh(new T.CylinderGeometry(r, r, h, 24), mat, g, [x, y, z]);
  const bar = (a, b, r = 0.03, mat = steel, g = base) => rod(a, b, r, mat, g);
  function sign(text, width, x, y, z, bg = '#172631', ink = '#fff8ea', floor = false) {
    const c = doc.createElement('canvas');
    c.width = 1024;
    c.height = 160;
    const ctx = c.getContext('2d');
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.font = 'bold 100px sans-serif';
    ctx.fillText(text, 512, 116, 960);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    const board = mesh(
      new T.PlaneGeometry(width, (width * 160) / 1024),
      new T.MeshStandardMaterial({ map, alphaTest: 0.46, roughness: 0.86 }),
      base,
      [x, y, z],
    );
    if (floor) board.rotation.x = -Math.PI / 2;
  }
  const concrete = tile(loader, 'ground/concrete.webp', 3);
  const slab = new T.MeshStandardMaterial({
    map: concrete,
    bumpMap: concrete,
    bumpScale: 0.022,
    roughness: 0.91,
    color: '#d6d9d6',
  });
  const deck = slab.clone();
  deck.color.set('#737b81');
  box(17, 2.1, 25, 16, 0.26, 14, slab);
  box(19, 2.253, 24, 12, 0.064, 10, deck);
  for (let i = 0; i < 8; i++) box(10 + i * 2, 2.232, 25, 0.018, 0.008, 13.96, blue);
  for (let i = 0; i < 7; i++) box(17, 2.232, 19 + i * 2, 15.96, 0.008, 0.019, blue);
  for (let i = 0; i < 5; i++) box(14 + i * 2.5, 2.286, 24, 0.022, 0.006, 9.98, black);
  for (let i = 0; i < 4; i++) box(19, 2.286, 20.25 + i * 2.5, 11.98, 0.006, 0.022, black);
  for (const r of [4.25, 4.52]) {
    const line = mesh(
      new T.RingGeometry(r, r + (r > 4.5 ? 0.047 : 0.145), 128),
      r > 4.5 ? yellow : stripe,
      base,
      [19, 2.296, 24],
    );
    line.rotation.x = -Math.PI / 2;
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12,
      s = Math.sin(a),
      c = Math.cos(a);
    box(
      19 + s * 4.07,
      2.298,
      24 + c * 4.07,
      i % 6 ? 0.06 : 0.29,
      0.009,
      i % 6 ? 0.2 : 1.34,
      i % 6 ? stripe : yellow,
    ).rotation.y = a;
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 23; i++) {
      const x = 19 + side * 5.73,
        z = 19.32 + i * 0.42;
      box(x, 2.295, z, 0.44, 0.01, 0.2, i % 2 ? black : yellow).rotation.y = -side * 0.44;
    }
    for (let i = 0; i < 5; i++) {
      const x = 19 + side * 5.43,
        z = 19.5 + 2.25 * i;
      box(x, 2.35, z, 0.18, 0.13, 0.34, black);
      box(x, 2.425, z, 0.14, 0.036, 0.27, fixture);
    }
  }
  for (let i = 0; i < 5; i++) box(19, 2.237, 29.36 + i * 0.57, 0.1, 0.01, 0.38, yellow);
  sign('01    /    ODYSSEY', 4.6, 19, 2.249, 30.7, null, '#f2ecde', true);
  // Launch service mast with lattice bracing, pipework, access ladder and floodlights.
  for (const [x, z, h] of [
    [14.4, 18.65, 9.8],
    [23.7, 18.7, 5.5],
  ]) {
    box(x, 2.43, z, 1.27, 0.42, 1.25, black);
    for (let a of [-0.4, 0.4])
      for (let b of [-0.4, 0.4]) box(x + a, 2.42 + h / 2, z + b, 0.083, h, 0.083, steel);
    for (let i = 0; i < Math.floor(h); i++) {
      const y = 2.43 + i;
      box(x, y, z, 0.89, 0.08, 0.89, i % 2 ? oxide : white);
      for (let s of [-1, 1]) {
        bar([x - 0.39, y, z + s * 0.4], [x + 0.39, y + 1, z + s * 0.4], 0.042, i % 2 ? stripe : oxide);
        bar([x + s * 0.4, y, z - 0.4], [x + s * 0.4, y + 1, z + 0.4], 0.042, steel);
      }
    }
    for (let s of [-1, 1]) cyl(x + 0.15 * s, 2.42 + h / 2, z, 0.086, h, s < 0 ? yellow : blue);
    for (let s of [-1, 1]) bar([x + 0.48, 2.45, z + s * 0.2], [x + 0.48, 2.42 + h, z + s * 0.2], 0.022);
    for (let i = 0; i < h * 3.4; i++)
      bar([x + 0.48, 2.45 + i * 0.29, z - 0.2], [x + 0.48, 2.45 + i * 0.29, z + 0.2], 0.017);
    box(x, h + 2.44, z, 1.38, 0.16, 1.35, black);
    for (let s of [-1, 1]) {
      box(x + s * 0.45, h + 2.65, z + 0.44, 0.56, 0.36, 0.27, blue).rotation.x = 0.27;
      box(x + s * 0.45, h + 2.61, z + 0.58, 0.49, 0.29, 0.036, fixture).rotation.x = 0.27;
    }
    bar([x, h + 2.4, z], [x, h + 3.6, z], 0.03);
    cyl(x, h + 3.63, z, 0.07, 0.16, red);
  }
  for (let j = 0; j < 3; j++) {
    const x = 10.35 + j * 1.03;
    mesh(new T.CapsuleGeometry(0.48, 2.32, 6, 18), white, base, [x, 3.96, 19.55]);
    for (const y of [2.76, 3.15, 4.84, 5.08]) cyl(x, y, 19.55, 0.49, 0.09, y > 4 ? oxide : steel);
    cyl(x, 5.67, 19.55, 0.086, 0.24, steel);
    bar([x, 5.8, 19.55], [x, 5.8, 18.81], 0.062);
    bar([x, 5.8, 18.81], [x, 2.42, 18.81], 0.06);
  }
  for (const z of [20.75, 23.2, 25.65]) {
    box(11.25, 2.78, z, 2.74, 1.08, 1.72, blue);
    box(11.25, 3.36, z, 2.83, 0.1, 1.8, white);
    for (let i = 0; i < 15; i++) box(10.1 + 0.16 * i, 2.85, z + 0.88, 0.075, 0.62, 0.063, steel);
  }
  // Covered fabrication bay. Every tabletop component disappears on installation.
  box(7, 3.18, 30, 4.1, 0.14, 1.7, steel);
  box(7, 3.08, 30, 4.13, 0.105, 1.72, yellow);
  for (const x of [5.25, 8.75]) for (const z of [29.35, 30.65]) box(x, 2.6, z, 0.14, 1.07, 0.15, blue);
  box(7, 3.94, 29.18, 4.1, 1.44, 0.1, blue);
  box(7, 4.44, 29.26, 3.83, 0.06, 0.07, fixture);
  for (const x of [4.5, 9.5])
    for (const z of [28.6, 31.5]) {
      box(x, 3.74, z, 0.14, 3.36, 0.14, blue);
      box(x, 2.4, z, 0.23, 0.56, 0.23, oxide);
      bar([x, 4.56, z], [x + (x < 7 ? 1 : -1), 5.36, z], 0.05, steel);
    }
  box(7, 5.46, 30, 5.6, 0.16, 3.86, white);
  box(7, 5.34, 31.87, 5.62, 0.34, 0.12, oxide);
  for (let i = 0; i < 20; i++) box(4.32 + i * 0.28, 5.58, 30, 0.043, 0.063, 3.79, steel);
  for (let i = 0; i < 3; i++) box(5.4 + i * 1.6, 5.32, 30, 1.2, 0.06, 0.11, fixture);
  sign('02   /   WORKBENCH', 2.56, 7, 5.31, 31.944);
  for (let i = 0; i < 3; i++) {
    const x = 3.53,
      z = 29.64,
      y = 2.49 + i * 0.78;
    box(x, y, z, 1.19, 0.73, 1.07, i === 2 ? oxide : blue);
    for (let dx of [-0.43, 0.43]) box(x + dx, y, z, 0.074, 0.76, 1.1, steel);
    box(x, y + 0.16, z + 0.54, 0.41, 0.15, 0.036, black);
    box(x, y + 0.16, z + 0.566, 0.29, 0.047, 0.02, steel);
  }
  const tableParts = [];
  for (let i = 0; i < 6; i++) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(5.62 + (i % 3) * 1.39, 3.25, 29.61 + Math.floor(i / 3) * 0.78);
    box(0, 0.03, 0, 0.73, 0.06, 0.53, black, g);
    if (i === 2) {
      for (let x of [-0.17, 0.17]) mesh(new T.CylinderGeometry(0.12, 0.17, 0.33, 12), steel, g, [x, 0.22, 0]);
    } else if (i === 1 || i === 4) {
      cyl(0, 0.24, 0, 0.244, 0.33, i === 1 ? m.foil : m.copper, g);
      cyl(0, 0.41, 0, 0.27, 0.041, black, g);
    } else {
      box(0, 0.2, 0, 0.53, 0.27, 0.36, i === 3 ? white : blue, g);
      box(0, 0.23, 0.19, 0.36, 0.105, 0.036, i === 5 ? m.light : steel, g);
    }
    batchGroup(g);
    tableParts.push(g);
  }
  const beacon = mesh(new T.SphereGeometry(0.072, 10, 7), red, parent, [9.5, 5.77, 28.6]);
  const light = new T.PointLight('#ffe4bf', 14, 5);
  light.position.set(7, 4.95, 30.4);
  parent.add(light);
  batchGroup(base);
  return { tableParts, beacon };
}
