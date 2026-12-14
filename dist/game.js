import { outpostSun, outpostNormal, createPadLights } from './daylight.js';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { tile, mountainHeight, floorAt as groundHeight, createTerrain, createSky } from './landscape.js';
import { createOrbitalView } from './orbital-view.js';
import { createOutpost } from './outpost.js';
import { bodies, modules, exposure } from './simulation.js';
import {
  layout,
  nearestBody,
  traceFlight,
  solarVisibility,
  readOrbitalTime,
  setOrbitalTime,
  pointAt,
  byId,
} from './solar-system.js';
import { createFlightMotion, stoppingDistance, interceptTime, clearHeading } from './flight-motion.js';
import { stepFoot, groundCamera, chaseCamera } from './pilot.js';
import { approachStatus, impactDamage } from './approach.js';
import {
  expeditions,
  restoreExpeditions,
  activeStep,
  selectExpedition,
  recordExpeditionEvent,
  collectExpeditionReward,
  actionStatus,
  tickFieldTask,
} from './expeditions.js';
import {
  createRelay,
  createFieldEquipment,
  fieldSites,
  satellitePosition,
  satelliteVelocity,
} from './mission-scenes.js';
import { createSoundscape } from './soundscape.js';
import { createAvatarMotion } from './avatar-motion.js';
import { profiles, heightAt, environmentAt, suitStep, probeStep } from './environments.js';
import { buildPlanetScene } from './planet-scenes.js';
import { contracts, upgrades, upgradeCost, ready, claim, buy, restoreProgress, rank } from './progression.js';
import { transitPose } from './transit.js';
import { createSpacecraft } from './spacecraft.js';
import { createAstronautSuit } from './astronaut.js';
import { presets, readGraphics, applyGraphics, createStudioEnvironment } from './graphics.js';
import { createOutpostNature } from './outpost-nature.js';
import { createContactShadow } from './visual-effects.js';
import { passageFrame, cameraBoom, configureOrbitCamera, createHorizon } from './passage.js';
import { createEntrySheath, createPlumes } from './propulsion.js';
import { hazeMap } from './field-kit.js';

const view = {
  first: false,
  distance: 5.85,
  boom: 5.85,
  range: 11.4,
  cut: true,
  tracking: false,
  target: -1,
  inertial: false,
  clean: false,
};
const air = { height: 0, speed: 0, held: false };
function clearView() {
  $('destinationsPanel').hidden = true;
  view.first = false;
  view.tracking = false;
  view.inertial = false;
  view.cut = true;
  view.target = -1;
  camera.up.set(0, 1, 0);
  air.height = air.speed = jumpHeight = 0;
  air.held = false;
  walkVelocity.set(0, 0, 0);
}
const $ = (id) => document.getElementById(id),
  canvas = $('world');
const state = {
  started: false,
  mode: 'earth',
  body: 'earth',
  installed: [],
  hp: 100,
  o2: 100,
  thermal: 0,
  distance: 100,
  entries: [],
  samples: [],
  power: 100,
  radiation: 0,
  probeHull: 100,
  probePower: 100,
  depth: 0,
  night: false,
  storm: false,
  yaw: 0,
  pitch: 0.26,
};
Object.assign(state, restoreProgress());
state.expeditions = restoreExpeditions();
state.radioLog = [];
let transit = null,
  scanTask = null,
  fieldTask = null,
  fieldEquipment = null,
  probeSpeed = 0;
let graphicsKey;
try {
  graphicsKey = readGraphics(localStorage);
} catch {
  graphicsKey = 'balanced';
}
let graphics = presets[graphicsKey],
  astronautSuit;
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  $('loading').innerHTML =
    '<h2>WebGL 2 is unavailable.</h2><p>Enable browser hardware acceleration, then reload to play.</p>';
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(58, 1, 0.08, 3000),
  clock = new T.Clock();
const reflectionEnvironment = createStudioEnvironment(renderer);
scene.environment = reflectionEnvironment.texture;
scene.environmentIntensity = 0.65;
const hemi = new T.HemisphereLight('#c3ddff', '#9e9383', 1.3);
scene.add(hemi);
const sunLight = new T.DirectionalLight('#ffe0b2', 3.25);
sunLight.position.set(-60, 95, -65);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
Object.assign(sunLight.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 250 });
sunLight.shadow.bias = -0.00013;
sunLight.shadow.normalBias = 0.035;
sunLight.shadow.camera.updateProjectionMatrix();
scene.add(sunLight, sunLight.target);
const earth = new T.Group(),
  space = new T.Group(),
  surface = new T.Group(),
  galaxy = new T.Group();
scene.add(earth, space, surface, galaxy);
space.visible = surface.visible = galaxy.visible = false;
const mat = (c, extra = {}) => new T.MeshStandardMaterial({ color: c, roughness: 0.75, ...extra });
const white = mat('#d0d8ca', { metalness: 0.35 });
function mesh(geo, material, x, y, z, parent = earth) {
  const o = new T.Mesh(geo, material);
  o.position.set(x, y, z);
  o.castShadow = true;
  o.receiveShadow = true;
  parent.add(o);
  return o;
}
// The single-file edition provides data URLs. The served edition uses local files.
if (globalThis.starAssets) {
  T.DefaultLoadingManager.setURLModifier((url) => globalThis.starAssets[url] || url);
}
const loader = new T.TextureLoader();
// Preload the shared field materials so switching from orbit never shows untextured ground.
for (const path of ['trail', 'dirt', 'gravel', 'snow', 'hill']) {
  for (const repeat of [
    58,
    ...(path === 'gravel' ? [105] : []),
    ...(['trail', 'hill'].includes(path) ? [1.35] : []),
  ])
    tile(loader, 'ground/' + path + '.webp', repeat);
}
const stream = createTerrain(earth, loader);
const lightPad = createPadLights(earth);
const { tableParts, beacon } = createOutpost(earth, loader, document);
const nature = createOutpostNature(earth, mountainHeight);

let seed = 582;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
}

function label(text, x, y, z, parent, color = '#f0f5ff') {
  let c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  let ctx = c.getContext('2d');
  ctx.font = '600 48px sans-serif';
  ctx.shadowColor = '#01050d';
  ctx.shadowBlur = 7;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 77, 504);
  let s = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  s.position.set(x, y, z);
  s.scale.set(6, 1.5, 1);
  parent.add(s);
  return s;
}

const ship = createSpacecraft();
ship.root.position.set(19, 2.3, 24);
earth.add(ship.root);
const flightShip = createSpacecraft();
flightShip.root.scale.setScalar(0.24);
flightShip.root.rotation.x = -Math.PI / 2;
scene.add(flightShip.root);
flightShip.root.visible = false;
const character = new T.Group();
earth.add(character);
character.position.set(10, 2.12, 36);
character.rotation.y = Math.PI;
let avatar,
  avatarMotion,
  avatarBaseY = 0;
new GLTFLoader().load(
  './assets/person.glb',
  (g) => {
    avatar = g.scene;
    const bounds = new T.Box3().setFromObject(avatar),
      size = bounds.getSize(new T.Vector3());
    avatar.scale.setScalar(1.9 / size.y);
    avatarBaseY = -bounds.min.y * avatar.scale.x;
    avatar.position.y = avatarBaseY;
    avatar.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true;
    });
    character.add(avatar);
    astronautSuit = createAstronautSuit(avatar);
    astronautSuit.setVisible(state.mode === 'surface');
    avatarMotion = createAvatarMotion(avatar);
    avatarMotion.update(0);
  },
  undefined,
  (e) => {
    toast('Character asset could not load. A stand-in explorer is active.');
    mesh(new T.CapsuleGeometry(0.35, 1.1, 6, 12), white, 0, 1, 0, character);
  },
);
// Atmospheric sky and star field.
const sky = createSky(loader);
scene.add(sky);
const orbital = createOrbitalView(space, loader);
sky.material.uniforms.stars.value = orbital.stars;
const starGeo = new T.BufferGeometry(),
  stars = [];
for (let i = 0; i < 4500; i++) {
  let v = new T.Vector3(random() - 0.5, random() - 0.5, random() - 0.5)
    .normalize()
    .multiplyScalar(700 + random() * 300);
  stars.push(v.x, v.y, v.z);
}
starGeo.setAttribute('position', new T.Float32BufferAttribute(stars, 3));
const starField = new T.Points(
  starGeo,
  new T.PointsMaterial({
    color: '#e0edf7',
    transparent: true,
    opacity: 0.55,
    size: 0.78,
    depthWrite: false,
    sizeAttenuation: true,
  }),
);
space.add(starField);

function currentBody() {
  return bodies.find((b) => b.id === state.body) || bodies[3];
}
const solarMeshes = new Map(),
  flightPosition = new T.Vector3();
let systemView = false;
const flightMotion = createFlightMotion();
flightMotion.reset();
function createSolarSystem() {
  for (const loc of layout) {
    const body = bodies.find((b) => b.id === loc.id),
      group = new T.Group();
    group.position.set(loc.position.x, loc.position.y, loc.position.z);
    space.add(group);
    const globe = orbital.globe(body, loc, group);

    const tag = label(body.name.toUpperCase() + (body.fiction ? ' *' : ''), 0, loc.radius + 8, 0, group);
    tag.scale.set(26, 6.5, 1);
    if (loc.orbit) {
      const points = [];
      for (let n = 0; n <= 180; n++) {
        const a = (n / 180) * Math.PI * 2;
        points.push(pointAt(loc, a, new T.Vector3()));
      }
      orbital.paths.add(
        new T.Line(
          new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({
            color: body.fiction ? '#726a93' : '#4b696b',
            transparent: true,
            opacity: 0.25,
          }),
        ),
      );
    }
    solarMeshes.set(loc.id, { group, globe, tag, spin0: globe.rotation.y });
  }
}
createSolarSystem();
const relay = createRelay();
space.add(relay.root);
const flightMarker = mesh(
  new T.SphereGeometry(5, 12, 8),
  new T.MeshBasicMaterial({ color: '#c1ffe2' }),
  0,
  0,
  0,
  space,
);
flightMarker.visible = false;
flightMarker.material.depthTest = false;
flightMarker.renderOrder = 4;
function refreshSystem(time, reset = false) {
  setOrbitalTime(time, reset);
  for (const body of layout) {
    const { group, globe, spin0 } = solarMeshes.get(body.id);
    group.position.copy(body.position);
    globe.rotation.y = spin0 + readOrbitalTime() * globe.userData.spin;
    // The limb, ring shadow and globe use the same direction object.
    globe.material.uniforms.lightDir.value.copy(body.position).negate().normalize();
  }
}
function echoRange() {
  return activeStep(state.expeditions)?.step?.target === 'satellite'
    ? satellitePosition().distanceTo(flightPosition)
    : Infinity;
}
function referenceVelocity() {
  const local = byId.get(state.body),
    v = new T.Vector3();
  if (!local) return v;
  v.copy(local.velocity).multiplyScalar(1 - T.MathUtils.smoothstep(state.distance, 34, 72));
  const range = echoRange();
  if (range < 17) v.lerp(satelliteVelocity(), 1 - T.MathUtils.smoothstep(range, 7, 17));
  return v;
}
function approachSpeed() {
  return flightMotion.velocity.distanceTo(byId.get(state.body).velocity);
}
function syncNearest() {
  const near = nearestBody(flightPosition);
  const changed = state.body !== near.id;
  state.body = near.id;
  state.distance = near.altitude;
  state.sunDistance = flightPosition.length();
  if (changed) updateUI();
}
function fly(dt) {
  const frameVelocity = referenceVelocity();
  view.avoiding = null;
  if (view.tracking) {
    const target = navigationTarget();
    if (!target) view.tracking = false;
    else {
      const d = target.position.clone().sub(flightPosition);
      if (target.velocity && !view.inertial) {
        const relative = target.velocity.clone().sub(frameVelocity);
        const seconds = interceptTime(d, relative, key.shift ? 160 : 35);
        d.addScaledVector(relative, Math.min(18, seconds));
        view.avoiding = clearHeading(flightPosition, d, target.id);
      }
      state.yaw = Math.atan2(-d.x, -d.z);
      state.pitch = T.MathUtils.clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -1.565, 1.565);
    }
  }
  const delta = flightMotion.update(dt, {
    yaw: state.yaw,
    pitch: state.pitch,
    thrust: (key.w ? 1 : 0) - (key.s ? 1 : 0),
    strafe: (key.d ? 1 : 0) - (key.a ? 1 : 0),
    lift: (key.r ? 1 : 0) - (key.q ? 1 : 0),
    boost: !!key.shift,
    position: flightPosition,
    frame: frameVelocity,
    inertial: view.inertial,
    brake: !!key[' '],
  });
  const { position, hit } = traceFlight(flightPosition, delta, layout, true);
  if (hit) {
    const damage = impactDamage(flightMotion.velocity.distanceTo(hit.velocity));
    state.hp = Math.max(0, state.hp - damage);
    if (damage > 1) {
      toast('Hull impact. Brake before approaching a planet.');
      beep(90);
    }
    flightMotion.velocity.copy(hit.velocity);
  }
  flightPosition.copy(position);
  syncNearest();
  flightShip.root.position.copy(flightPosition);
  flightShip.root.scale.setScalar(0.5);
  flightShip.root.quaternion.copy(flightMotion.orientation);
  chaseCamera(camera, flightPosition, flightMotion, view, dt, layout);
}
// A navigable, stylized spiral galaxy backdrop for the galaxy chart.
let galPositions = [],
  galColors = [];
for (let i = 0; i < 9000; i++) {
  let r = Math.pow(random(), 0.65) * 150,
    a = r * 0.035 + ((i % 4) * Math.PI) / 2 + (random() - 0.5) * 0.6;
  galPositions.push(Math.cos(a) * r, (random() - 0.5) * (18 - r * 0.09), Math.sin(a) * r);
  let c = new T.Color().setHSL(0.57 + r * 0.0005, 0.25, 0.55 + random() * 0.4);
  galColors.push(c.r, c.g, c.b);
}
const gg = new T.BufferGeometry();
gg.setAttribute('position', new T.Float32BufferAttribute(galPositions, 3));
gg.setAttribute('color', new T.Float32BufferAttribute(galColors, 3));
galaxy.add(
  new T.Points(gg, new T.PointsMaterial({ size: 0.65, vertexColors: true, transparent: true, opacity: 0.9 })),
);
let planetScene = null,
  probePosition = new T.Vector3(),
  toastTimer,
  ambientTemp = 18,
  galaxyOpen = false,
  soundEnabled = false;
const soundscape = createSoundscape();
const headlight = new T.PointLight('#d9e9ff', 18, 20, 2);
scene.add(headlight);
const key = {};
function toast(t) {
  $('toast').textContent = t;
  $('toast').style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($('toast').style.opacity = 0), 4200);
}
function beep(f = 440) {
  soundscape.cue(f, 0.15, 0.06);
}
function save() {
  try {
    localStorage.setItem(
      'starfoundry-v1',
      JSON.stringify({
        orbitalTime: readOrbitalTime(),
        momentum: state.mode === 'space' ? flightMotion.velocity.toArray() : null,
        inertial: state.mode === 'space' && view.inertial,
        destination: state.mode === 'space' ? view.target : -1,
        tracking: state.mode === 'space' && view.tracking,
        installed: state.installed,
        entries: state.entries,
        career: restoreProgress(state),
        expeditions: restoreExpeditions(state.expeditions),
        radioLog: state.radioLog,
        body: state.body,
        mode: state.mode,
        samples: state.samples,
        flightPosition: state.mode === 'space' ? flightPosition.toArray() : null,
        yaw: state.yaw,
        pitch: state.pitch,
      }),
    );
    $('saveState').textContent = 'EXPEDITION SAVED';
  } catch {
    $('saveState').textContent = 'SAVE UNAVAILABLE';
  }
}
function showDialog(id) {
  clearKeys();
  drag = false;
  $(id).showModal();
}
function clearKeys() {
  for (let k in key) delete key[k];
}
function isPaused() {
  return !!document.querySelector('dialog[open]') || document.hidden;
}
function updateBuild() {
  ship.parts.forEach((p, i) => (p.visible = !state.started || state.installed.includes(i)));
  tableParts.forEach((p, i) => (p.visible = state.started && !state.installed.includes(i)));
  $('moduleStatus').textContent =
    state.installed.length === 6 ? '' : state.installed.length + ' / 6 MODULES INSTALLED';
  $('objectives').innerHTML = modules
    .map(
      (p, i) =>
        `<div class="objective ${state.installed.includes(i) ? 'done' : ''}"><span>${state.installed.includes(i) ? '✓' : '○'}</span>${p[0]}</div>`,
    )
    .join('');
  $('parts').innerHTML = modules
    .map(
      (p, i) =>
        `<button class="part ${state.installed.includes(i) ? 'installed' : ''}" data-part="${i}" ${state.installed.includes(i) ? 'disabled' : ''}><span class="symbol">${p[2]}</span><b>${p[0]}</b><small>${p[1]}</small><span class="tag">${state.installed.includes(i) ? '✓ INSTALLED' : 'INSTALL MODULE +'}</span></button>`,
    )
    .join('');
  $('buildCount').textContent = `${state.installed.length} / 6 MODULES INSTALLED`;
  $('parts')
    .querySelectorAll('[data-part]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          state.installed.push(+b.dataset.part);
          beep(300 + state.installed.length * 80);
          updateBuild();
          updateUI();
          save();
          if (state.installed.length === 6)
            toast('Odyssey is flight-ready. Walk to the launch pad and board.');
        }),
    );
}
function updateUI() {
  $('hpLabel').textContent = 'Vital signs';
  $('o2Row').hidden = state.mode === 'earth';
  $('o2').hidden = state.mode === 'earth';
  const b = currentBody(),
    complete = state.installed.length === 6,
    home = state.mode === 'earth',
    flight = state.mode === 'space',
    atmo = state.mode === 'atmosphere';
  $('location').textContent = home
    ? 'EARTH / HIMALAYAN OUTPOST'
    : `${b.name.toUpperCase()} / ${flight ? 'ORBITAL APPROACH' : atmo ? 'ATMOSPHERIC PROBE' : b.type === 'gas' ? 'REMOTE ATMOSPHERE' : 'SURFACE EXPEDITION'}`;
  $('phase').textContent = home
    ? complete
      ? 'FLIGHT-READY'
      : 'PRE-LAUNCH'
    : flight
      ? 'IN FLIGHT'
      : 'EXPLORING';
  $('moduleStatus').hidden = !home;
  $('missionTag').textContent = home
    ? 'FLIGHT ASSEMBLY'
    : b.fiction
      ? 'FICTIONAL EXOPLANET'
      : 'EXPEDITION IN PROGRESS';
  $('missionTitle').textContent = home
    ? complete
      ? 'Board Odyssey'
      : 'Build Odyssey'
    : b.type === 'star'
      ? 'Solar approach'
      : flight
        ? `${b.name}`
        : 'Surface survey';
  $('missionText').textContent = home
    ? complete
      ? 'Walk onto the launch pad and press E to board.'
      : 'Walk to the covered workbench and press E to install the six modules.'
    : flight
      ? 'M selects a destination. T tracks its motion. I switches flight assist.'
      : atmo
        ? 'No solid ground. Scan from your ship and escape before pressure destroys the hull.'
        : b.type === 'gas'
          ? 'Remote probes sample cloud layers while your crew remains in orbit.'
          : 'Explore on foot. Scan the environment and return to your ship before oxygen runs out.';
  $('objectives').hidden = !home;
  $('action').textContent = home
    ? complete
      ? 'Board spacecraft · E'
      : 'Open workbench · E'
    : flight
      ? b.type === 'star'
        ? 'No landing surface'
        : profiles[b.id]?.remote
          ? 'Deploy remote probe · E'
          : 'Land on surface · E'
      : 'Return to orbit · E';
  $('action').disabled =
    flight && !approachStatus(state.distance, approachSpeed(), { star: b.type === 'star' }).ready;
  $('mapButton').textContent = systemView ? 'Resume flight · M' : 'System overview · M';
  if (systemView || galaxyOpen)
    $('phase').textContent = (systemView ? 'SYSTEM OVERVIEW' : 'MILKY WAY VIEW') + ' · PAUSED';
  $('mapButton').hidden = !flight;
  $('scan').hidden = home || flight;
  $('thermal').hidden = $('thermalRow').hidden = state.mode === 'probe';
  $('tempKind').textContent = flight ? 'CABIN TEMPERATURE' : 'LOCAL CONDITIONS';
  $('gravity').textContent = flight ? 'FREE FLIGHT' : `${b.g.toFixed(2)} g`;
  $('airLabel').textContent = home
    ? 'Breathable atmosphere'
    : flight
      ? 'Pressurized cabin'
      : atmo
        ? 'Extreme pressure'
        : b.air
          ? 'Breathable atmosphere'
          : 'Suit oxygen required';
  $('protection').textContent = home ? 'SURFACE CONDITIONS' : flight || atmo ? 'CABIN SEALED' : 'SUIT ACTIVE';
  $('controls').innerHTML =
    home || state.mode === 'surface'
      ? '<kbd>W A S D</kbd> Move <kbd>DRAG</kbd> Look <kbd>E</kbd> Interact'
      : '<kbd>W S</kbd> Thrust <kbd>DRAG</kbd> Steer <kbd>SPACE</kbd> Brake <kbd>SHIFT</kbd> Boost';
  $('hpLabel').textContent = flight ? 'Hull integrity' : 'Vital signs';
  $('scanCount').textContent = state.samples.length || state.entries.length;
  updateScienceUI();
}
function start(resume = false) {
  refreshSystem(0, true);
  state.started = true;
  $('intro').hidden = true;
  $('mission').hidden = false;
  $('meters').hidden = false;
  $('reticle').hidden = false;
  if (resume) {
    try {
      const s = JSON.parse(localStorage.getItem('starfoundry-v1'));
      refreshSystem(s.orbitalTime, true);
      Object.assign(state, restoreProgress(s.career));
      state.expeditions = restoreExpeditions(s.expeditions);
      state.radioLog = Array.isArray(s.radioLog)
        ? s.radioLog
            .filter((x) => typeof x === 'string')
            .slice(-12)
            .map((x) => x.slice(0, 350))
        : [];
      state.installed = [...new Set(s.installed.filter((i) => Number.isInteger(i) && i >= 0 && i < 6))];
      state.entries = s.entries.filter((x) => bodies.some((b) => b.id === x));
      state.samples = Array.isArray(s.samples)
        ? s.samples.filter((x) => typeof x === 'string' && x.length < 100)
        : [];
      if (s.mode !== 'earth' && state.installed.length === 6 && bodies.some((b) => b.id === s.body)) {
        travel(s.body, false);
        if (
          Array.isArray(s.flightPosition) &&
          s.flightPosition.length === 3 &&
          s.flightPosition.every(Number.isFinite)
        ) {
          flightPosition.fromArray(s.flightPosition);
          state.yaw = Number.isFinite(s.yaw) ? s.yaw : 0;
          state.pitch = Number.isFinite(s.pitch) ? s.pitch : 0;
          flightMotion.reset(state.yaw, state.pitch);
          syncNearest();
          if (Array.isArray(s.momentum) && s.momentum.length === 3 && s.momentum.every(Number.isFinite)) {
            flightMotion.velocity.fromArray(s.momentum);
          } else flightMotion.velocity.copy(referenceVelocity());
          if (Number.isInteger(s.destination) && s.destination >= -1 && s.destination < layout.length)
            view.target = s.destination;
          view.tracking = s.tracking === true && !!navigationTarget();
          view.inertial = s.inertial === true;
          flightShip.root.position.copy(flightPosition);
          flightShip.root.quaternion.copy(flightMotion.orientation);
          chaseCamera(camera, flightPosition, flightMotion, view, 0, layout);
        }
      }
    } catch {
      toast('Save could not be read. Starting at the outpost.');
    }
  } else {
    state.installed = [];
    state.entries = [];
    state.samples = [];
    Object.assign(state, restoreProgress());
    state.expeditions = restoreExpeditions();
    state.radioLog = [];
    save();
  }
  if (state.mode === 'earth') walking(0);
  updateBuild();
  updateUI();
  updateCareer();
  updateExpeditionHUD();
  reportRadio(activeStep(state.expeditions)?.step?.radio || 'MISSION CONTROL / Expedition resumed.');
  beep();
}
$('begin').onclick = () => {
  if (
    $('continue').hidden ||
    confirm('Start a new expedition? This replaces the saved expedition in this browser.')
  )
    start();
};
$('continue').onclick = () => start(true);
try {
  $('continue').hidden = !localStorage.getItem('starfoundry-v1');
} catch {}
function interact() {
  if (transit || systemView || galaxyOpen) return;
  if (!state.started || isPaused() || state.hp <= 0) return;
  const b = currentBody();
  if (state.mode === 'probe') {
    travel(state.body);
    toast('Remote feed closed. Crew remains safe in orbit.');
    return;
  }
  if (state.mode === 'earth') {
    if (state.installed.length < 6) {
      if (character.position.distanceTo(new T.Vector3(7, 2.1, 30)) > 5.5) {
        toast('Move closer to the workbench: W moves forward, A moves left.');
        return;
      }
      showDialog('workbench');
    } else {
      if (character.position.distanceTo(ship.root.position) > 6) {
        toast('Walk to Odyssey on the circular launch pad to board.');
        return;
      }
      travel('earth');
    }
  } else if (state.mode === 'space') {
    if (b.type === 'star') {
      toast('The Sun has no landing surface. Retreat before overheating.');
      return;
    }
    const approach = approachStatus(state.distance, approachSpeed());
    if (!approach.ready) {
      toast(approach.reason);
      return;
    }
    land();
  } else if (state.mode === 'surface') {
    if (character.position.distanceTo(flightShip.root.position) > 7) {
      toast('Return to your ship to leave this world.');
      return;
    }
    travel(state.body);
  } else if (state.mode === 'atmosphere') {
    travel(state.body);
  }
}
$('action').onclick = interact;
function performTravel(id, saveIt = true) {
  clearView();
  const previousMode = state.mode;
  const safeReturn =
    state.hp > 0 && (previousMode !== 'probe' || (state.probeHull > 0 && state.probePower > 0));
  if (saveIt && ['surface', 'probe'].includes(previousMode))
    missionEvent({ kind: 'departure', body: id, mode: 'space', safe: safeReturn });
  if (previousMode === 'earth' && saveIt) state.launches++;
  if (
    ['surface', 'probe'].includes(previousMode) &&
    (previousMode !== 'probe' || (state.probeHull > 0 && state.probePower > 0)) &&
    !state.returns.includes(id)
  )
    state.returns.push(id);
  state.night = state.storm = false;
  state.o2 = state.power = 100;
  planetScene = null;
  clearSurface();
  const loc = layout.find((b) => b.id === id) || layout[3];
  state.body = loc.id;
  state.mode = 'space';
  const depart = transit?.depart || departureSolution(loc);
  state.yaw = depart.yaw;
  state.pitch = depart.pitch;
  flightMotion.reset(state.yaw, state.pitch);
  flightMotion.velocity.copy(loc.velocity);
  systemView = false;
  galaxyOpen = false;
  flightPosition.copy(loc.position).add(depart.offset);
  earth.visible = surface.visible = false;
  space.visible = true;
  sky.visible = false;
  character.visible = false;
  flightShip.root.visible = true;
  scene.fog = null;
  scene.background = new T.Color('#010205');
  hemi.intensity = 0.26;
  sunLight.intensity = 3.35;
  camera.far = 7000;
  camera.position.copy(flightPosition).addScaledVector(flightMotion.direction, -12);
  camera.position.y += 4;
  camera.lookAt(flightPosition);
  flightShip.root.position.copy(flightPosition);
  flightShip.root.scale.setScalar(0.5);
  flightShip.root.quaternion.copy(flightMotion.orientation);
  syncNearest();
  updateUI();
  if (saveIt) save();
  beep(180);
}
function surfaceHeight(x, z) {
  return heightAt(state.body, x, z);
}
function clearSurface() {
  fieldEquipment = null;
  const textures = new Set(),
    materials = new Set(),
    geometries = new Set();
  for (const child of [...surface.children]) {
    if (child === character) continue;
    surface.remove(child);
    child.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      if (o.geometry) geometries.add(o.geometry);
      for (const m of (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean)) {
        materials.add(m);
        if (m.userData.detailMap) textures.add(m.userData.detailMap);
        for (const value of Object.values(m)) if (value?.isTexture) textures.add(value);
      }
    });
  }
  textures.forEach((t) => {
    if (!t.userData.shared) t.dispose();
  });
  materials.forEach((m) => m.dispose());
  geometries.forEach((g) => g.dispose());
}
function performLand() {
  const arrivalBody = state.body;
  missionEvent({
    kind: 'arrival',
    body: arrivalBody,
    mode: arrivalBody === 'earth' ? 'earth' : profiles[arrivalBody]?.remote ? 'probe' : 'surface',
    safe: state.hp > 0,
  });
  if (!state.visited.includes(arrivalBody)) state.visited.push(arrivalBody);
  state.returns = state.returns.filter((id) => id !== arrivalBody);
  systemView = galaxyOpen = false;
  const b = currentBody(),
    p = profiles[b.id];
  if (b.id === 'earth') {
    goHome();
    return;
  }
  state.mode = p?.remote ? 'probe' : 'surface';
  state.probeHull = state.probePower = 100;
  state.depth = 0;
  state.night = state.storm = false;
  buildEnvironment();
  toast(
    p?.remote
      ? 'Remote science probe deployed. Crew stays in orbit. F scans; E closes the feed.'
      : 'Press F near a survey marker. Return to the lander to recharge.',
  );
  updateUI();
  save();
}
function buildEnvironment() {
  clearView();
  const b = currentBody(),
    p = profiles[b.id];
  clearSurface();
  earth.visible = space.visible = false;
  surface.visible = true;
  sky.visible = !p?.airless;
  scene.background = new T.Color(p?.airless ? '#000000' : '#171d24');
  const night = state.night;
  sky.material.uniforms.top.value.set(
    night ? '#05070c' : b.id === 'mars' ? (state.storm ? '#a78362' : '#95716a') : p?.sky || '#23443c',
  );
  sky.material.uniforms.bottom.value.set(night ? '#121722' : b.id === 'mars' ? '#ebbb90' : p?.sky || b.color);
  scene.fog = p?.airless
    ? null
    : new T.FogExp2(
        night ? '#10131b' : b.id === 'mars' ? '#dbab87' : p?.sky || b.color,
        b.id === 'venus' ? 0.016 : p?.gas ? 0.018 : state.storm ? 0.036 : 0.0053,
      );
  hemi.intensity = p?.airless ? (night ? 0.025 : 0.12) : night ? 0.15 : state.storm ? 1.05 : 1.28;
  sunLight.intensity = night ? 0.05 : state.storm ? 0.58 : p?.sun || 1.9;
  sunLight.position.set(-70, 35, -45);
  sunLight.target.position.set(0, 0, 0);
  sunLight.target.updateMatrixWorld();
  planetScene = buildPlanetScene(b.id, surface, { night, storm: state.storm, quality: graphics, loader });
  if (!planetScene) {
    const g = new T.PlaneGeometry(350, 350, 110, 110);
    g.rotateX(-Math.PI / 2);
    const v = g.attributes.position;
    for (let i = 0; i < v.count; i++) v.setY(i, heightAt(b.id, v.getX(i), v.getZ(i)));
    g.computeVertexNormals();
    mesh(g, mat(b.color), 0, 0, 0, surface);
  }
  fieldEquipment = createFieldEquipment(b.id, surface);
  surface.add(character);
  character.visible = state.mode === 'surface';
  character.position.set(-3.8, surfaceHeight(-3.8, 7), 7);
  astronautSuit?.setVisible(true);
  flightShip.root.visible = state.mode === 'surface';
  flightShip.root.scale.setScalar(1);
  flightShip.root.rotation.set(0, 0, 0);
  flightShip.root.position.set(0, 0, 0);
  probePosition.set(0, 0, 7);
  if (p?.remote) planetScene?.update(0, simTime, probePosition);
  state.yaw = 0;
  state.pitch = 0.055;
  character.rotation.y = Math.PI;
  camera.position.set(0, 6, 19);
  camera.lookAt(0, p?.gas ? 2.9 : 1, 7);
  updateUI();
}
function conditions() {
  const p = profiles[state.body];
  let shade = false;
  if (p?.airless && !state.night) {
    const x = character.position.x,
      z = character.position.z,
      h = surfaceHeight(x, z) + 1;
    for (let d = 3; d <= 36; d += 3) {
      if (surfaceHeight(x - d * 0.84, z - d * 0.54) > h + d * 0.42) {
        shade = true;
        break;
      }
    }
  }
  return environmentAt(state.body, { night: state.night, storm: state.storm, depth: state.depth, shade });
}
function moveProbe(dt) {
  const previousPosition = probePosition.clone(),
    p = profiles[state.body];
  if (p.gas) {
    state.depth = T.MathUtils.clamp(state.depth + ((key.q ? 1 : 0) - (key.r ? 1 : 0)) * dt * 3, 0, 100);
  }
  const dx = (key.d ? 1 : 0) - (key.a ? 1 : 0),
    dz = (key.s ? 1 : 0) - (key.w ? 1 : 0),
    speed = p.gas ? 8 : 3;
  probePosition.x = T.MathUtils.clamp(
    probePosition.x + (dx * Math.cos(state.yaw) + dz * Math.sin(state.yaw)) * dt * speed,
    -120,
    120,
  );
  probePosition.z = T.MathUtils.clamp(
    probePosition.z + (-dx * Math.sin(state.yaw) + dz * Math.cos(state.yaw)) * dt * speed,
    -120,
    120,
  );
  probePosition.y = p.gas ? -state.depth * 0.68 : surfaceHeight(probePosition.x, probePosition.z);
  probeSpeed = dt > 0 ? probePosition.distanceTo(previousPosition) / dt : 0;
  const target = probePosition
    .clone()
    .add(
      new T.Vector3(
        Math.sin(state.yaw) * (p.gas ? 11 : 6.5),
        (p.gas ? 4.35 : 2.45) + Math.sin(state.pitch) * 5.5,
        Math.cos(state.yaw) * (p.gas ? 11 : 6.5),
      ),
    );
  if (!p.gas) {
    const rover = planetScene?.probe;
    if (rover && probeSpeed > 0.01) {
      const yaw = Math.atan2(previousPosition.x - probePosition.x, previousPosition.z - probePosition.z);
      rover.rotation.y +=
        Math.atan2(Math.sin(yaw - rover.rotation.y), Math.cos(yaw - rover.rotation.y)) *
        (1 - Math.exp(-dt * 6));
    }
    target.y = Math.max(target.y, surfaceHeight(target.x, target.z) + 0.6);
  } else {
    const k = state.depth * 0.01;
    sky.material.uniforms.top.value.set(p.sky).multiplyScalar(0.78 - 0.59 * k);
    sky.material.uniforms.bottom.value.set(p.sky).multiplyScalar(1.48 - 0.92 * k);
    scene.fog.density = 0.012 + 0.011 * k;
    scene.fog.color.set(p.sky).multiplyScalar(1.06 - 0.7 * k);
    hemi.intensity = 1.5 - 0.78 * k;
  }
  camera.position.lerp(target, 1 - Math.exp(-dt * 6));
  camera.lookAt(probePosition.clone().add(new T.Vector3(0, p.gas ? 2.92 : 1.05, 0)));
}
function toggleScenario() {
  if (transit || scanTask || fieldTask) return;
  if (!['surface', 'probe'].includes(state.mode) || !['mercury', 'mars'].includes(state.body)) return;
  if (state.body === 'mercury') state.night = !state.night;
  else state.storm = !state.storm;
  const saved = character.position.clone(),
    rot = character.rotation.y,
    yaw = state.yaw,
    pitch = state.pitch,
    eye = camera.position.clone();
  buildEnvironment();
  character.position.copy(saved);
  air.height = jumpHeight = Math.max(0, saved.y - surfaceHeight(saved.x, saved.z) - 0.014);
  character.rotation.y = rot;
  state.yaw = yaw;
  state.pitch = pitch;
  camera.position.copy(eye);
  toast(
    state.body === 'mars'
      ? state.storm
        ? 'Dust storm · Visibility reduced'
        : 'Clear conditions'
      : state.night
        ? 'Night survey · Helmet light active'
        : 'Sunlit survey',
  );
}
$('scenario').onclick = toggleScenario;
function updateScienceUI() {
  const local = ['surface', 'probe'].includes(state.mode),
    p = profiles[state.body],
    e = local ? conditions() : null;
  $('scienceReadings').hidden = !local || !p;
  $('scenario').hidden = !local || !['mercury', 'mars'].includes(state.body);
  $('scenario').textContent =
    state.body === 'mercury'
      ? state.night
        ? 'Switch to sunlit survey'
        : 'Switch to night survey'
      : state.storm
        ? 'Switch to clear survey'
        : 'Switch to dust-storm survey';
  $('temperature').textContent =
    state.mode === 'earth' ? 18 : state.mode === 'space' ? 20 : Math.round(e?.temp ?? currentBody().temp);
  if (!e) return;
  const remote = state.mode === 'probe';
  $('pressure').textContent =
    e.pressure === 0 ? 'Near vacuum' : e.pressure.toFixed(e.pressure < 0.1 ? 3 : 1) + ' bar';
  $('wind').textContent = e.wind + ' m/s · scenario';
  $('radiation').textContent = e.radiation;
  $('powerText').textContent = Math.ceil(remote ? state.probePower : state.power) + '%';
  $('power').value = remote ? state.probePower : state.power;
  $('tempKind').textContent = e.airless
    ? 'GROUND TEMPERATURE'
    : p.gas
      ? 'MODELLED CLOUD LAYER'
      : 'LOCAL SCENARIO';
  $('hpLabel').textContent = remote ? 'Probe integrity' : 'Vital signs';
  $('hp').value = remote ? state.probeHull : state.hp;
  $('hpText').textContent = Math.ceil(remote ? state.probeHull : state.hp) + '%';
  $('o2Row').hidden = remote;
  $('o2').hidden = remote;
  if (remote)
    $('controls').innerHTML = p.gas
      ? '<kbd>Q / R</kbd> Descend / ascend <kbd>F</kbd> Sample <kbd>E</kbd> Close feed'
      : '<kbd>W A S D</kbd> Drive <kbd>DRAG</kbd> Look <kbd>F</kbd> Sample';
  $('mapButton').hidden = local;
  $('protection').textContent = remote
    ? 'CREW SAFE IN ORBIT'
    : state.nearShip
      ? 'SHIP UMBILICAL'
      : e.shade
        ? 'TERRAIN SHADOW'
        : 'EVA SUIT';
  $('airLabel').textContent = remote
    ? 'Remote instrument feed'
    : e.airless
      ? 'Airless · no wind'
      : 'CO₂ air · not breathable';
  $('missionTag').textContent = remote ? 'REMOTE SCIENCE MISSION' : 'SURFACE SCIENCE MISSION';
  $('missionTitle').textContent = p.title;
  $('missionText').textContent = remote
    ? p.gas
      ? 'Q descends; R ascends. Pressure rises with depth. Scan each layer before the probe fails.'
      : 'Drive the robotic lander with WASD. Heat and pressure limit instrument life. Crew stays in orbit.'
    : 'Reach survey markers and press F. Sprinting consumes more oxygen. Return within 6 m of the ship to recharge.';
  $('action').textContent = remote ? 'Close probe feed · E' : 'Return to orbit · E';
  $('scan').hidden = false;
  $('objectives').hidden = false;
  if (p.gas) {
    $('objectives').innerHTML =
      [
        ['Upper clouds', 0],
        ['Middle layer', 30],
        ['Deep sample', 65],
      ]
        .map(
          ([n, d], i) =>
            `<div class="objective">${state.samples.includes(state.body + ':' + i) ? '✓' : '○'} ${n} · ${d}–${i === 0 ? 29 : i === 1 ? 64 : 100} depth units</div>`,
        )
        .join('') + `<div class="fine">Depth: ${state.depth.toFixed(1)} · illustrative profile</div>`;
  } else {
    const origin = remote ? probePosition : character.position;
    $('objectives').innerHTML = p.sites
      .map(
        ([n, x, z], i) =>
          `<div class="objective">${state.samples.includes(state.body + ':' + i) ? '✓' : '○'} ${n} · ${Math.round(Math.hypot(origin.x - x, origin.z - z))} m</div>`,
      )
      .join('');
  }
}
function goHome() {
  clearView();
  planetScene = null;
  fieldEquipment = null;
  clearSurface();
  fieldTask = null;
  scanTask = null;
  $('scanProgress').hidden = true;
  $('fieldProgress').hidden = true;
  walkVelocity.set(0, 0, 0);
  state.power = 100;
  state.radiation = 0;
  state.night = state.storm = false;
  sunLight.intensity = 3.45;
  sunLight.position.set(-60, 95, -65);
  systemView = galaxyOpen = false;
  state.mode = 'earth';
  state.body = 'earth';
  state.hp = state.o2 = 100;
  state.thermal = 0;
  earth.visible = true;
  space.visible = surface.visible = false;
  sky.visible = true;
  sky.material.uniforms.top.value.set('#477b9c');
  sky.material.uniforms.bottom.value.set('#d4d4bc');
  earth.add(character);
  character.visible = true;
  astronautSuit?.setVisible(false);
  character.position.set(10, 2.15, 36);
  state.yaw = 0;
  state.pitch = 0.075;
  character.rotation.y = Math.PI;
  flightShip.root.visible = false;
  scene.fog = new T.FogExp2('#b4c7dc', 0.00245);
  hemi.intensity = 1.38;
  updateBuild();
  updateUI();
  if (state.started) save();
}
function scan() {
  if (!['surface', 'probe', 'atmosphere'].includes(state.mode)) return;
  const b = currentBody(),
    p = profiles[b.id];
  let index = -1;
  if (p?.gas) index = state.depth < 30 ? 0 : state.depth < 65 ? 1 : 2;
  else if (p) {
    const origin = state.mode === 'probe' ? probePosition : character.position;
    index = p.sites.findIndex(([, x, z]) => Math.hypot(origin.x - x, origin.z - z) < 9);
    if (index < 0) {
      toast('Move within 9 m of a survey marker to record a sample.');
      return;
    }
  }
  if (index >= 0) {
    const id = b.id + ':' + index;
    const missionAdvanced = missionEvent({
      kind: 'scan',
      body: b.id,
      mode: state.mode,
      sample: id,
      safe: state.hp > 0,
    });
    if (state.samples.includes(id)) {
      if (missionAdvanced) {
        save();
        toast('Previously surveyed sample verified for this expedition.');
        return;
      }
      if (b.id === 'mercury' && state.night && !state.nightSample) {
        state.nightSample = true;
        save();
        updateCareer();
        toast('Night survey recorded. Return to orbit to complete the contract.');
        return;
      }
      toast('This sample is already recorded. Explore another site or layer.');
      return;
    }
    state.samples.push(id);
    if (b.id === 'mercury' && state.night) state.nightSample = true;
  }
  if (!state.entries.includes(b.id)) state.entries.push(b.id);
  save();
  beep(900);
  updateUI();
  renderJournal();
  updateCareer();
  toast('Sample transmitted. Research logged in your field journal.');
}
$('scan').onclick = startScan;
function renderJournal() {
  $('entries').innerHTML = state.entries.length
    ? state.entries
        .map((id) => {
          const b = bodies.find((x) => x.id === id);
          return `<article class="entry"><span class="tag">${b.fiction ? 'FICTIONAL BIOLOGY' : 'PLANETARY FIELD NOTE'}</span><h3>${b.name}</h3><p>${b.life}</p>${
            profiles[b.id]
              ? '<p>' +
                state.samples
                  .filter((x) => x.startsWith(b.id + ':'))
                  .map((x) => {
                    const i = +x.split(':')[1];
                    return profiles[b.id].gas
                      ? ['Upper cloud sample', 'Middle atmospheric layer', 'Deep atmospheric sample'][i]
                      : profiles[b.id].sites[i]?.[3] || '';
                  })
                  .join('<br>') +
                '</p>'
              : ''
          }<small>${b.temp}°C representative environment · ${b.g} g · ${b.air ? 'Breathable' : 'Not breathable'}</small></article>`;
        })
        .join('')
    : '<p>No discoveries yet. Assemble your ship, visit a world, and press F to record a scan.</p>';
}
$('journalButton').onclick = () => {
  renderJournal();
  showDialog('journal');
};
function selectHeading(i) {
  view.target = i;
  view.tracking = !!navigationTarget();
  systemView = false;
  $('destinationsPanel').hidden = true;
  view.cut = true;
  clearKeys();
  updateUI();
  if (view.tracking) toast('Tracking ' + navigationTarget().label + '. Control thrust and braking manually.');
}
function showRoutes() {
  const menu = $('routeList');
  menu.innerHTML = layout
    .map((loc, i) => {
      const b = bodies.find((b) => b.id === loc.id);
      const range = Math.max(0, flightPosition.distanceTo(loc.position) - loc.radius);
      return `<button data-course="${i}" class="${view.target === i ? 'targeted' : ''}"><i style="background:${b.color}"></i>${b.name}${b.fiction ? ' *' : ''}<span>${Math.round(range)} u</span></button>`;
    })
    .join('');
  if (activeStep(state.expeditions)?.step)
    menu.innerHTML += '<button data-course="-1">Mission objective<span>↗</span></button>';
  menu
    .querySelectorAll('[data-course]')
    .forEach((el) => (el.onclick = () => selectHeading(Number(el.dataset.course))));
}
function openMap() {
  if (transit) return;
  if (state.mode !== 'space') {
    toast('Board your ship to see the system overview.');
    return;
  }
  systemView = !systemView;
  galaxyOpen = false;
  clearKeys();
  $('destinationsPanel').hidden = !systemView;
  if (systemView) {
    showRoutes();
    $('toast').style.opacity = 0;
    view.cut = true;
  }
  updateUI();
  updateExpeditionHUD();
}
$('exitMap').onclick = openMap;
$('mapButton').onclick = openMap;
for (const b of document.querySelectorAll('[data-close]')) b.onclick = () => $(b.dataset.close).close();
$('help').onclick = () => showDialog('helpDialog');
$('pause').onclick = () => showDialog('pauseDialog');
$('sound').onclick = () => {
  soundEnabled = soundscape.setEnabled(!soundEnabled);
  $('sound').textContent = soundEnabled ? 'Sound on' : 'Sound off';
  beep();
};
$('reset').onclick = () => {
  if (confirm('Erase this browser’s expedition and start again?')) {
    try {
      localStorage.removeItem('starfoundry-v1');
    } catch {}
    location.reload();
  }
};
$('respawn').onclick = () => {
  $('death').close();
  goHome();
  toast('Recovered at Earth. Ship modules and field records retained.');
};
window.addEventListener('keydown', (e) => {
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
  let k = e.key.toLowerCase();
  if (['w', 'a', 's', 'd', 'q', 'r', ' ', 'arrowup', 'arrowdown'].includes(k)) e.preventDefault();
  if (isPaused() || !$('loading').hidden) return;
  if (transit) {
    if (k === 'h' && !e.repeat) {
      view.clean = !view.clean;
      canvas.classList.toggle('clean', view.clean);
    }
    if (k === 'escape') {
      e.preventDefault();
      showDialog('pauseDialog');
    }
    return;
  }
  if (!state.started) return;
  key[k] = true;
  if (e.repeat) return;
  if (k === 'h') {
    view.clean = !view.clean;
    canvas.classList.toggle('clean', view.clean);
    return;
  }
  if (k === 'v' && !systemView && !galaxyOpen && state.mode !== 'probe') {
    view.first = !view.first;
    view.cut = true;
    camera.up.set(0, 1, 0);
    return;
  }
  if (state.mode === 'space' && !galaxyOpen) {
    if (k === 'i' && !systemView) {
      view.inertial = !view.inertial;
      toast(
        view.inertial
          ? 'Inertial flight · Coasting under gravity'
          : 'Flight assist · Automatic stabilisation',
      );
      return;
    }
    if (k === '[' || k === ']') {
      const n = layout.length + 1;
      view.target = ((view.target + 1 + (k === ']' ? 1 : -1) + n) % n) - 1;
      view.tracking = false;
      if (systemView) showRoutes();
      toast(view.target < 0 ? 'Mission guidance' : navigationTarget().label + ' selected · T to track');
      return;
    }
    if (k === 't' && !systemView) {
      const marker = navigationTarget();
      view.tracking = !!marker && !view.tracking;
      toast(
        !marker
          ? 'Select a destination with [ or ]'
          : view.tracking
            ? 'Tracking ' + marker.label + ' · Control speed manually'
            : 'Manual steering',
      );
      return;
    }
  }
  if (k === 'e' && !systemView && !galaxyOpen) interact();
  if (k === 'm') openMap();
  if (k === 'g' && state.mode === 'space') {
    galaxyOpen = !galaxyOpen;
    systemView = false;
    $('destinationsPanel').hidden = true;
    clearKeys();
    updateUI();
    updateExpeditionHUD();
  }
  if (k === 'f') startScan();
  if (k === 'b') startFieldAction();
  if (k === 'j') {
    renderOperations();
    showDialog('operations');
  }
  if (k === 'escape' && state.started) {
    e.preventDefault();
    showDialog('pauseDialog');
  }
});
window.addEventListener('keyup', (e) => delete key[e.key.toLowerCase()]);
window.addEventListener('blur', clearKeys);
document.addEventListener('visibilitychange', clearKeys);
let drag = false,
  lastX = 0,
  lastY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (!state.started || isPaused() || transit) return;
  drag = true;
  lastX = e.clientX;
  lastY = e.clientY;
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || transit || systemView || galaxyOpen || isPaused()) return;
  view.tracking = false;
  state.yaw -= (e.clientX - lastX) * 0.006;
  state.pitch = T.MathUtils.clamp(
    state.pitch + (e.clientY - lastY) * 0.004 * (state.mode === 'space' ? -1 : 1),
    state.mode === 'space' ? -1.53 : view.first ? -1.3 : -0.4,
    state.mode === 'space' ? 1.53 : view.first ? 1.35 : 1.15,
  );
  lastX = e.clientX;
  lastY = e.clientY;
});
canvas.addEventListener('pointerup', () => (drag = false));
canvas.addEventListener('pointercancel', () => (drag = false));
canvas.addEventListener(
  'wheel',
  (e) => {
    if (!state.started || isPaused() || transit || view.first || systemView || galaxyOpen) return;
    if (state.mode === 'space') view.range = T.MathUtils.clamp(view.range + e.deltaY * 0.011, 7, 22);
    else view.distance = T.MathUtils.clamp(view.distance + e.deltaY * 0.006, 3.1, 10);
  },
  { passive: true },
);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();
let jumpHeight = 0;
const walkVelocity = new T.Vector3();
function walking(dt) {
  const run = !!key.shift;
  const { moving, grade } = stepFoot(state, dt, key, character.position, walkVelocity, air, run);
  jumpHeight = air.height;
  if (moving || view.first) {
    const angle = view.first ? state.yaw + Math.PI : Math.atan2(walkVelocity.x, walkVelocity.z);
    const delta = Math.atan2(Math.sin(angle - character.rotation.y), Math.cos(angle - character.rotation.y));
    character.rotation.y += delta * (1 - Math.exp(-dt * 14));
  }
  if (avatar) {
    avatar.position.y = avatarBaseY;
    avatarMotion?.update(dt, {
      moving,
      speed: walkVelocity.length(),
      running: run && moving,
      jumping: jumpHeight > 0,
      time: simTime,
      suited: state.mode === 'surface',
      footSlope: grade,
    });
  }
  groundCamera(state, character, camera, view, dt, avatarMotion, walkVelocity, air.height > 0);
}

let simTime = 0,
  uiTime = 0,
  autosaveTime = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (!isPaused() && !systemView && !galaxyOpen) {
    simTime += dt;
    if (state.started && state.hp > 0) {
      refreshSystem(readOrbitalTime() + dt);
      // Guidance carries the ship with its departure body during insertion.
      if (transit && state.mode === 'space') {
        const body = byId.get(transit.oldBody);
        flightPosition.add(body.position).sub(body.previous);
        flightMotion.velocity.copy(body.velocity);
      }
    }
  }
  const t = simTime;
  if (!state.started) {
    const pan = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 0
      : Math.sin(t * 0.048) * 0.86;
    camera.position.set(22.6 + pan, 4.14, 39.9);
    camera.lookAt(13.68 + pan * 0.31, 6.73, 25);
    avatarMotion?.update(dt, { time: t });
  } else if (!isPaused() && state.hp > 0 && !systemView && !galaxyOpen && !transit) {
    const before = { o2: state.o2, thermal: state.thermal, probeHull: state.probeHull };
    if (state.mode === 'earth' || state.mode === 'surface') walking(dt);
    else if (state.mode === 'probe') moveProbe(dt);
    else fly(dt);
    const localEnvironment = conditions();
    state.nearShip = state.mode === 'surface' && character.position.distanceTo(flightShip.root.position) < 6;
    if (state.mode === 'probe') {
      probeStep(state, localEnvironment, dt);
      if (state.probeHull < before.probeHull)
        state.probeHull =
          before.probeHull - (before.probeHull - state.probeHull) * Math.pow(0.8, state.upgrades.probe);
      if (state.probeHull <= 0 || state.probePower <= 0) {
        travel(state.body);
        toast('Probe signal lost. Transmitted samples saved; crew is safe in orbit.');
      }
    } else if (state.mode === 'surface' && localEnvironment) {
      suitStep(state, localEnvironment, dt, {
        nearShip: state.nearShip,
        running: !!key.shift && !!(key.w || key.a || key.s || key.d),
      });
    } else {
      const eff = { ...state, transmission: state.mode === 'space' ? solarVisibility(flightPosition) : 1 };
      exposure(eff, currentBody(), dt);
      state.hp = eff.hp;
      state.o2 = eff.o2;
      state.thermal = eff.thermal;
    }
    if (state.o2 < before.o2)
      state.o2 = before.o2 - (before.o2 - state.o2) * Math.pow(0.85, state.upgrades.oxygen);
    if (state.thermal > before.thermal)
      state.thermal =
        before.thermal + (state.thermal - before.thermal) * Math.pow(0.8, state.upgrades.thermal);
    updateScan(dt);
    updateFieldAction(dt);
    planetScene?.update(dt, t, state.mode === 'probe' ? probePosition : character.position);
    if (state.hp <= 0) {
      $('deathReason').textContent =
        state.o2 <= 0
          ? 'Your suit ran out of oxygen. Return to your ship sooner.'
          : 'Your protection was overwhelmed by the environment. Recover at the outpost and try again.';
      beep(100);
      showDialog('death');
    }
    autosaveTime += dt;
    if (autosaveTime > 8) {
      autosaveTime = 0;
      save();
    }
  }
  earth.visible = state.mode === 'earth';
  space.visible = state.mode === 'space';
  surface.visible = ['surface', 'probe'].includes(state.mode);
  sky.visible =
    !space.visible &&
    !(state.mode === 'surface' && (profiles[state.body]?.airless || state.body === 'nivalis'));
  flightShip.root.visible = ['space', 'surface'].includes(state.mode);
  galaxy.visible = false;
  if (systemView && state.mode === 'space') {
    camera.up.set(0, 1, 0);
    view.cut = true;
    camera.position.set(0, 2580, 1680);
    camera.lookAt(0, 0, 0);
    flightMarker.position.copy(flightPosition);
    flightMarker.scale.setScalar(5 + Math.sin(t * 3) * 0.6);
    flightMarker.visible = true;
  } else flightMarker.visible = false;
  if (galaxyOpen && state.mode === 'space') {
    camera.up.set(0, 1, 0);
    view.cut = true;
    space.visible = false;
    flightShip.root.visible = false;
    galaxy.visible = true;
    camera.position.set(0, 180, 200);
    camera.lookAt(0, 0, 0);
    galaxy.rotation.y = t * 0.025;
  }

  starField.position.copy(camera.position);
  scene.environmentIntensity =
    state.mode === 'earth'
      ? 0.69
      : state.mode === 'space'
        ? 0.14
        : profiles[state.body]?.airless
          ? 0.04
          : 0.35;
  for (const { globe, tag, group } of solarMeshes.values()) {
    const distance = camera.position.distanceTo(group.position);
    const size = systemView ? distance * Math.min(0.243, 139 / innerHeight) : Math.min(240, distance * 0.141);
    tag.position.y = systemView
      ? globe.geometry.parameters.radius + 51
      : globe.geometry.parameters.radius + 8;
    if (systemView) {
      const side = group.position.x < 0 ? -1 : 1;
      tag.position.x = side * (group.position.length() < 360 ? 102 : 50);
      if (group.position.length() === 0) {
        tag.position.set(0, -107, 0);
      }
    } else tag.position.x = 0;
    tag.visible =
      !view.clean && !transit && (systemView || distance > globe.geometry.parameters.radius * 3.7 + 20);
    tag.scale.set(size, size / 4, 1);
    tag.material.opacity = systemView ? 1 : 0.75;
  }
  beacon.material.color.setHSL(0.028, 0.87, 0.56 + Math.sin(t * 2) * 0.15);
  camera.fov = systemView
    ? 65
    : !state.started
      ? 44
      : view.first && !transit && !galaxyOpen
        ? 70
        : state.mode === 'space'
          ? 52
          : 58;
  if (!transit && state.started) {
    if (state.mode === 'space') flightShip.root.visible = !view.first && !galaxyOpen && !systemView;
    else if (state.mode !== 'probe') character.visible = !view.first;
  }
  $('reticle').hidden =
    !state.started || transit !== null || systemView || galaxyOpen || (!view.first && state.mode !== 'space');
  camera.updateProjectionMatrix();

  uiTime += dt;
  if (uiTime > 0.12) {
    uiTime = 0;
    const b = currentBody(),
      flying = state.mode === 'space';
    if (flying) {
      updateUI();
      drawRadar();
    }
    ambientTemp = state.mode === 'earth' ? 18 : flying ? 20 : Math.round(conditions()?.temp ?? b.temp);
    $('temperature').textContent = ambientTemp;
    $('hp').value = state.hp;
    $('hpText').textContent = Math.ceil(state.hp) + '%';
    $('o2').value = state.o2;
    $('o2Text').textContent = Math.ceil(state.o2) + '%';
    $('thermal').value = state.thermal;
    $('thermalText').textContent = Math.ceil(state.thermal) + '%';
    $('risk').textContent =
      state.thermal > 65 || state.o2 < 20 ? 'DANGER' : state.thermal > 25 ? 'CAUTION' : 'STABLE';
    $('risk').style.color = state.thermal > 65 ? '#ffa47e' : '#b9efd5';
    if (state.mode === 'probe') {
      const critical = state.probeHull < 25 || state.probePower < 20;
      $('risk').textContent = critical ? 'DANGER' : 'ONLINE';
      $('risk').style.color = critical ? '#ffa47e' : '#b9efd5';
    }
    $('heat').style.opacity = state.thermal / 130;
    $('heat').classList.toggle('critical', state.thermal > 65);
    $('distance').textContent = flying
      ? `${Math.round(Math.max(0, state.distance))} UNITS ABOVE ${b.name.toUpperCase()}`
      : `YOU ARE HERE · ${b.name.toUpperCase()}`;
  }
  astronautSuit?.setVisible(state.mode === 'surface');
  const legHeight = transit
    ? transit.kind === 'launch'
      ? transit.time / transit.duration
      : 1 - transit.time / transit.duration
    : 0;
  const extend = transit ? legHeight < 0.32 : state.mode !== 'space';
  ship.updateGear(isPaused() ? 0 : dt, extend);
  flightShip.updateGear(isPaused() ? 0 : dt, extend);
  headlight.visible = state.mode === 'surface' && state.night && state.power > 0;
  headlight.position.copy(character.position).add(new T.Vector3(0, 1.6, 0));
  if (uiTime === 0) {
    updateScienceUI();
    updateCareer();
    updateExpeditionHUD();
  }
  exhaust.visible = false;
  landingDust.visible = false;
  animateTransit(isPaused() ? 0 : dt);
  if (
    !transit &&
    state.mode === 'space' &&
    !systemView &&
    !galaxyOpen &&
    state.started &&
    !isPaused() &&
    key.w &&
    !key[' ']
  ) {
    if (!view.first) plumes.fire(flightShip.root, key.shift ? 1.3 : 0.62, t, true);
  }
  updateMissionWorld(t);
  updateSoundscape(dt);
  flightShip.updateHeat(Math.max(state.thermal / 100, entryHeat));
  updatePresentation(dt, t);
  horizon.render(renderer, space, orbital, starField, transit?.horizon, state.body, camera, t, graphicsKey);
  renderer.render(scene, camera);
  updatePerformance();
}
function drawRadar() {
  const svg = $('compass').querySelector('svg'),
    scale = 0.067;
  svg.innerHTML =
    layout
      .filter((b) => !b.id.startsWith('elysian') && b.orbit <= 950)
      .map(
        (b) =>
          `<circle cx="80" cy="80" r="${b.orbit * scale}" fill="none" stroke="#90a99c" stroke-opacity=".15"/><circle cx="${80 + b.position.x * scale}" cy="${80 + b.position.z * scale}" r="${b.id === 'sun' ? 4 : 2}" fill="${b.id === 'sun' ? '#edbd78' : '#9ab4bf'}"/>`,
      )
      .join('') +
    `<circle cx="${80 + flightPosition.x * scale}" cy="${80 + flightPosition.z * scale}" r="3.5" fill="#b9ffd5"/>`;
}
function updateCareer() {
  if (!state.started) return;
  if (activeStep(state.expeditions)) {
    updateExpeditionTracker();
    return;
  }
  $('trackerLabel').textContent = 'ACTIVE CONTRACT';
  $('contractTracker').hidden = false;
  const c = contracts.find((c) => c.id === state.activeContract) || contracts[0],
    [a, b] = c.progress(state);
  $('contractName').textContent = c.title;
  $('contractBrief').textContent = c.brief;
  $('contractProgress').max = b;
  $('contractProgress').value = a;
  $('contractStatus').textContent = state.claimed.includes(c.id)
    ? 'COMPLETE · ' + rank(state.xp)
    : `${a} / ${b} · ${c.reward} credits`;
  $('claimReward').hidden = !ready(state, c);
  $('contractTracker').classList.toggle('reward-ready', ready(state, c));
  $('claimReward').onclick = () => claimContract(c.id);
}
function claimContract(id) {
  if (!claim(state, id)) return;
  const c = contracts.find((x) => x.id === id);
  beep(1200);
  toast(`Contract complete: ${c.title}. +${c.reward} credits.`);
  const next = contracts.find((x) => !state.claimed.includes(x.id));
  if (next) state.activeContract = next.id;
  save();
  renderOperations();
  updateCareer();
}
function renderOperations() {
  renderExpeditionBoard();
  $('careerRank').textContent = rank(state.xp) + ' · ' + state.xp + ' XP';
  $('creditBalance').textContent = state.credits + ' CREDITS';
  $('contracts').innerHTML = contracts
    .map((c) => {
      const [a, b] = c.progress(state),
        done = state.claimed.includes(c.id);
      return `<article class="contract-card ${done ? 'completed' : ''}"><h3>${c.title}</h3><p>${c.brief}</p><small>${a}/${b} · ${c.reward} credits · ${c.xp} XP</small><button data-contract="${c.id}" ${done ? 'disabled' : ''}>${done ? 'Completed' : ready(state, c) ? 'Claim reward' : state.activeContract === c.id ? 'Tracking' : 'Track contract'}</button></article>`;
    })
    .join('');
  $('contracts')
    .querySelectorAll('[data-contract]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          const c = contracts.find((c) => c.id === b.dataset.contract);
          if (ready(state, c)) claimContract(c.id);
          else {
            state.activeContract = c.id;
            state.expeditions.active = null;
            cancelFieldTask();
            save();
            renderOperations();
            updateCareer();
          }
        }),
    );
  $('upgrades').innerHTML = upgrades
    .map((u) => {
      const level = state.upgrades[u.id],
        cost = upgradeCost(level);
      return `<article class="contract-card"><h3>${u.title}</h3><p>${u.desc}</p><small>Level ${level} / 3</small><button data-upgrade="${u.id}" ${level === 3 || state.credits < cost ? 'disabled' : ''}>${level === 3 ? 'Fully upgraded' : cost + ' credits'}</button></article>`;
    })
    .join('');
  $('upgrades')
    .querySelectorAll('[data-upgrade]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          if (buy(state, b.dataset.upgrade)) {
            save();
            beep(750);
            renderOperations();
            toast('Upgrade installed. It takes effect immediately.');
          }
        }),
    );
}
$('operationsButton').onclick = () => {
  renderOperations();
  showDialog('operations');
};
function startScan() {
  if (
    !state.started ||
    isPaused() ||
    state.hp <= 0 ||
    transit ||
    scanTask ||
    fieldTask ||
    !['surface', 'probe'].includes(state.mode)
  )
    return;
  const p = profiles[state.body],
    origin = state.mode === 'probe' ? probePosition : character.position;
  if (p && !p.gas && !p.sites.some(([, x, z]) => Math.hypot(origin.x - x, origin.z - z) < 9)) {
    toast('Approach a survey marker before scanning.');
    return;
  }
  scanTask = { elapsed: 0, mode: state.mode, body: state.body, position: origin.clone(), depth: state.depth };
  $('scanProgress').hidden = false;
  beep(600);
}
function updateScan(dt) {
  if (!scanTask) return;
  const origin = state.mode === 'probe' ? probePosition : character.position;
  if (
    state.mode !== scanTask.mode ||
    state.body !== scanTask.body ||
    origin.distanceTo(scanTask.position) > 2 ||
    Math.abs(state.depth - scanTask.depth) > 3
  ) {
    scanTask = null;
    $('scanProgress').hidden = true;
    toast('Scan interrupted. Hold position while the instrument records.');
    return;
  }
  scanTask.elapsed += dt;
  $('scanBar').value = scanTask.elapsed;
  if (scanTask.elapsed >= 2.4) {
    scanTask = null;
    $('scanProgress').hidden = true;
    scan();
  }
}
const horizon = createHorizon(scene),
  sheath = createEntrySheath();
scene.add(sheath.root);
const plumes = createPlumes(),
  exhaust = plumes.group;
exhaust.visible = false;
scene.add(exhaust);
let entryHeat = 0;
const landingDustGeometry = new T.BufferGeometry();
landingDustGeometry.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(180 * 3), 3));
const landingDust = new T.Points(
  landingDustGeometry,
  new T.PointsMaterial({
    color: '#b9a58b',
    size: 0.6,
    map: hazeMap(),
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  }),
);
scene.add(landingDust);
landingDust.visible = false;
function updateLandingDust(base, strength, time, airless) {
  landingDust.visible = strength > 0.02;
  landingDust.position.copy(base);
  landingDust.material.opacity = strength * (airless ? 0.78 : 0.5);
  landingDust.material.size = airless ? 0.13 : 1.32;
  landingDust.material.color.set(state.body === 'mars' ? '#c08b66' : '#b4ada0');
  const a = landingDustGeometry.attributes.position;
  for (let i = 0; i < a.count; i++) {
    const angle = i * 2.39996,
      age = (time * 0.65 + i * 0.618) % 1,
      r = 1.4 + age * (airless ? 9 : 6);
    a.setXYZ(
      i,
      Math.cos(angle) * r,
      (airless ? 0.65 : 1.15) * Math.sin(age * Math.PI) * (0.55 + 0.45 * Math.cos(i * 5)) + 0.13,
      Math.sin(angle) * r,
    );
  }
  a.needsUpdate = true;
  landingDust.frustumCulled = false;
}
function beginTransit(kind, callback) {
  if (transit) return;
  const fromFirst = view.first;
  view.first = false;
  view.tracking = false;
  camera.up.set(0, 1, 0);
  if (fromFirst && state.mode === 'space') {
    view.cut = true;
    chaseCamera(camera, flightPosition, flightMotion, view, 0, layout);
    camera.fov = 52;
  }
  cancelFieldTask();
  scanTask = null;
  $('scanProgress').hidden = true;
  clearKeys();
  walkVelocity.set(0, 0, 0);
  transit = {
    kind,
    originCamera: camera.position.clone(),
    originRotation: camera.quaternion.clone(),
    remote: !!profiles[state.body]?.remote,
    time: 0,
    duration: state.mode === 'probe' ? 2.4 : kind === 'land' ? 8 : 7.2,
    callback,
    switched: false,
    oldMode: state.mode,
    oldBody: state.body,
    approachStart: flightPosition.clone().sub(byId.get(state.body).position),
    approachRotation: flightShip.root.quaternion.clone(),
  };
  if (!transit.remote) {
    const loc = byId.get(state.body);
    if (kind === 'launch') {
      transit.depart = departureSolution(loc);
      transit.endpoint = {
        ...transit.depart,
        attitude: new T.Quaternion(),
        cameraOffset: new T.Vector3(4, 6, 12),
        cameraRotation: new T.Quaternion(),
        fov: 52,
      };
    } else transit.endpoint = endpointFor(loc);
  }
  $('arrival').hidden = false;
  $('arrivalTitle').textContent =
    kind === 'land' ? 'Arrival · ' + currentBody().name : 'Departure · ' + currentBody().name;
  $('arrivalHint').textContent =
    state.mode === 'probe'
      ? 'UPLINK COMPLETE · CREW SAFE'
      : kind === 'land'
        ? 'AUTOMATIC DESCENT · LANDING SYSTEMS ACTIVE'
        : 'IGNITION SEQUENCE · FLIGHT SYSTEMS READY';
}
function land() {
  beginTransit('land', () => performLand());
}
function travel(id, saveIt = true) {
  if (!saveIt) {
    performTravel(id, false);
    return;
  }
  beginTransit('launch', () => performTravel(id, saveIt));
}
function departureSolution(loc) {
  const radial = new T.Vector3().copy(loc.position).negate().normalize();
  if (radial.lengthSq() < 0.5) radial.set(1, 0, 0);
  radial.applyAxisAngle(new T.Vector3(0, 1, 0), -0.79);
  radial.y += 0.16;
  radial.normalize();
  if (loc.id === 'earth') radial.copy(outpostNormal(readOrbitalTime() + (state.mode === 'earth' ? 3.6 : 0)));
  const yaw = Math.atan2(radial.x, radial.z) + 0.93;
  return { offset: radial.multiplyScalar(loc.radius + 17), yaw, pitch: -0.085 };
}
function endpointFor(body) {
  return {
    offset: flightPosition.clone().sub(body.position),
    attitude: flightShip.root.quaternion.clone(),
    cameraOffset: camera.position.clone().sub(flightPosition),
    cameraRotation: camera.quaternion.clone(),
    fov: camera.fov,
  };
}
function advanceCrew(tr, pose, dt) {
  const rising = tr.kind === 'launch';
  const u = rising ? pose.p : 1 - pose.p;
  const body = byId.get(tr.oldBody),
    home = body.id === 'earth';
  const airless = body.id === 'mercury' || body.id === 'nivalis';
  const base = home ? new T.Vector3(19, 2.3, 24) : new T.Vector3();
  if (pose.second && !tr.switched) {
    tr.switched = true;
    ship.root.position.set(19, 2.3, 24);
    ship.root.rotation.set(0, 0, 0);
    tr.callback();
    if (rising) {
      chaseCamera(camera, flightPosition, flightMotion, view, 0, layout);
      tr.endpoint = endpointFor(body);
      tr.endpoint.fov = 52;
    } else if (home) {
      character.position.set(15.1, 2.304, 28.6);
      state.yaw = -0.7;
    }
  }
  if (home && !rising && !tr.endpoint.site)
    tr.endpoint.site = outpostNormal(readOrbitalTime() + Math.max(0, tr.duration * 0.5 - tr.time));
  if (home && u <= 0.5) tr.endpoint.site = outpostNormal(readOrbitalTime());
  const frame = passageFrame(body, u, tr.endpoint);
  const local = state.mode !== 'space';
  const craft = local && home ? ship.root : flightShip.root;
  craft.visible = true;
  character.visible = false;
  if (local) {
    camera.near = 0.08;
    camera.far = 7000;
    camera.up.set(0, 1, 0);
    craft.scale.setScalar(1);
    craft.rotation.set(0, 0, frame.tilt);
    const settle = !rising && u < 0.065 ? -0.038 * Math.sin((Math.PI * u) / 0.065) : 0;
    craft.position.copy(base).add(new T.Vector3(frame.offset, frame.h + settle, 0));
    const follow = cameraBoom(u).add(craft.position);
    const weight = rising ? T.MathUtils.smootherstep(u, 0, 0.135) : 1;
    camera.position.lerpVectors(tr.originCamera, follow, weight);
    camera.lookAt(craft.position.clone().add(new T.Vector3(0, 3.45, 0)));
    camera.fov = T.MathUtils.lerp(58, 53, T.MathUtils.smootherstep(u, 0.1, 0.36));
    if (rising && weight < 1) camera.quaternion.slerp(tr.originRotation, 1 - weight);
    camera.updateProjectionMatrix();
    tr.horizon = frame;
  } else {
    tr.horizon = null;
    craft.position.copy(frame.ship);
    craft.quaternion.copy(frame.attitude);
    craft.scale.setScalar(frame.scale);
    configureOrbitCamera(camera, frame);
  }
  const ignition = T.MathUtils.smoothstep(u, 0.003, 0.068);
  const thrust = rising
    ? ignition * (0.83 + 0.17 * Math.sin(u * 3.14)) * (1 - T.MathUtils.smoothstep(u, 0.75, 0.99))
    : ignition *
      ((1 - T.MathUtils.smoothstep(u, 0.25, 0.56)) * (0.45 + 0.46 * Math.sin(u * 8)) +
        0.22 * T.MathUtils.smoothstep(u, 0.67, 0.85) * (1 - T.MathUtils.smoothstep(u, 0.86, 0.99)));
  tr.thrust = thrust;
  const entry = !rising && !airless ? frame.pressure * (body.id === 'mars' ? 0.71 : 1) : 0;
  entryHeat = entry;
  sheath.set(craft, entry, simTime);
  ship.updateHeat(entry);
  plumes.fire(craft, thrust, simTime, airless || u > 0.47);
  $('reentry').style.opacity = entry * 0.45;
  $('transitFade').style.opacity = 0;
  if (local) {
    const dust = Math.max(0, 1 - frame.h / 10) * (rising ? ignition : T.MathUtils.smoothstep(u, 0, 0.057));
    updateLandingDust(base, dust, tr.time, airless);
  }
  const clearance = frame.h.toFixed(frame.h < 15 ? 1 : 0) + ' m';
  const stage = rising
    ? u < 0.065
      ? 'Ignition'
      : u < 0.31
        ? 'Liftoff · ' + clearance
        : u < 0.65
          ? airless
            ? 'Powered ascent'
            : 'Upper atmosphere'
          : u < 0.9
            ? 'Pitch over'
            : 'Flight computer handover'
    : u > 0.82
      ? 'Approach'
      : u > 0.67
        ? 'Orienting heat shield'
        : u > 0.365
          ? airless
            ? 'Airless approach'
            : 'Atmospheric entry'
          : u > 0.155
            ? 'Powered descent · ' + clearance
            : u > 0.065
              ? 'Final braking · ' + clearance
              : 'Touchdown';
  $('arrivalHint').textContent = (
    airless && stage === 'Orienting heat shield' ? 'Retrograde turn' : stage
  ).toUpperCase();
  $('passageTrack').hidden = false;
  $('passageProgress').style.width = (pose.p * 100).toFixed(2) + '%';
  if (pose.done) endTransit(tr);
}

function endTransit(tr) {
  horizon.release();
  sheath.root.visible = false;
  entryHeat = 0;
  ship.updateHeat(0);
  ship.root.position.set(19, 2.3, 24);
  ship.root.rotation.set(0, 0, 0);
  if (state.mode === 'surface') {
    flightShip.root.position.set(0, 0, 0);
    flightShip.root.rotation.set(0, 0, 0);
  }
  if (state.mode === 'space') {
    flightShip.root.position.copy(flightPosition);
    flightShip.root.scale.setScalar(0.5);
    flightShip.root.quaternion.copy(flightMotion.orientation);
    view.cut = true;
    chaseCamera(camera, flightPosition, flightMotion, view, 0, layout);
  }
  camera.near = 0.08;
  camera.fov = state.mode === 'space' ? 52 : 58;
  camera.up.set(0, 1, 0);
  camera.updateProjectionMatrix();
  landingDust.visible = false;
  character.visible = ['earth', 'surface'].includes(state.mode);
  transit = null;
  exhaust.visible = false;
  $('reentry').style.opacity = 0;
  $('transitFade').style.opacity = 0;
  $('arrival').hidden = true;
  $('passageTrack').hidden = true;
  clearKeys();
  updateCareer();
  if (character.visible) walking(0);
  save();
  toast(
    tr.kind === 'land'
      ? state.mode === 'probe'
        ? 'Remote link ready. Press F to sample.'
        : state.mode === 'earth'
          ? 'Welcome back. Visit the workbench to debrief.'
          : 'Touchdown confirmed. Press F near a survey marker.'
      : 'Flight controls active. Press T to face the marker.',
  );
}

function animateTransit(dt) {
  if (!transit) return;
  const tr = transit;
  entryHeat = 0;
  if (!isPaused()) tr.time += dt;
  const pose = transitPose(tr.kind, tr.time, tr.duration);
  if (!tr.remote) {
    advanceCrew(tr, pose, dt);
    return;
  }
  $('transitFade').style.opacity = pose.fade;
  if (pose.second && !tr.switched) {
    tr.switched = true;
    ship.root.position.y = 2.3;
    tr.callback();
    character.visible = false;
  }
  character.visible = false;
  let craft = null;
  $('reentry').style.opacity = 0;
  if (tr.kind === 'land' && !pose.second && tr.oldMode === 'space') {
    const loc = layout.find((b) => b.id === tr.oldBody),
      center = new T.Vector3(loc.position.x, loc.position.y, loc.position.z),
      radial = tr.approachStart.clone().normalize(),
      q = pose.p * 2,
      ease = q * q * (3 - 2 * q);
    craft = flightShip.root;
    craft.position.lerpVectors(
      tr.approachStart.clone().add(center),
      center.clone().addScaledVector(radial, loc.radius + 9),
      ease,
    );
    craft.quaternion
      .copy(tr.approachRotation)
      .slerp(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), radial), ease);
    const side = new T.Vector3().crossVectors(radial, new T.Vector3(0, 1, 0));
    if (side.lengthSq() < 0.001) side.set(1, 0, 0);
    side.normalize();
    camera.position.lerp(
      craft.position.clone().addScaledVector(radial, 10).addScaledVector(side, 9),
      1 - Math.exp(-dt * 3),
    );
    camera.lookAt(craft.position);
    $('arrivalHint').textContent = 'ROBOTIC DEPLOYMENT · CREW REMAINS IN ORBIT';
    pose.thrust = 0;
  }
  if (tr.kind === 'land' && pose.second && state.mode === 'probe') {
    moveProbe(dt);
    planetScene?.update(dt, simTime, probePosition);
    $('arrivalHint').textContent = 'REMOTE INSTRUMENTS ONLINE · CREW IN ORBIT';
  }
  if (tr.kind === 'launch' && pose.second && state.mode === 'space') {
    craft = flightShip.root;
    const u = T.MathUtils.smoothstep(pose.p, 0.5, 1);
    const dir = flightMotion.direction,
      up = new T.Vector3(0, 0, 1).applyQuaternion(flightMotion.orientation),
      side = new T.Vector3(1, 0, 0).applyQuaternion(flightMotion.orientation);
    const distance = view.range;
    craft.position
      .copy(flightPosition)
      .addScaledVector(up, -(1 - u) * 1.85)
      .addScaledVector(dir, -(1 - u) * 3.8);
    camera.position
      .copy(craft.position)
      .addScaledVector(dir, -distance * (0.38 + 0.62 * u))
      .addScaledVector(up, distance * (0.28 + 0.185 * u))
      .addScaledVector(side, distance * (1.12 - 0.9 * u));
    camera.lookAt(
      craft.position
        .clone()
        .addScaledVector(dir, 2 + u * 3.2)
        .addScaledVector(up, u * 1.1),
    );
    $('arrivalHint').textContent =
      tr.oldMode === 'probe'
        ? 'UPLINK CLOSED · RETURNING TO FLIGHT'
        : 'FLIGHT ASSIST ACTIVE · HANDOVER TO PILOT';
    pose.thrust = tr.oldMode === 'probe' ? 0 : 0.65 * (1 - u);
  }
  if (craft)
    plumes.fire(craft, pose.thrust, simTime, state.mode === 'space' || !!profiles[state.body]?.airless);

  if (pose.done) endTransit(tr);
}
const craftShadow = createContactShadow(3.8),
  personShadow = createContactShadow(0.65);
scene.add(craftShadow, personShadow);
let fpsFrames = 0,
  fpsTime = performance.now(),
  lastGraphicsMode = '';
function setGraphics(value) {
  graphicsKey = Object.hasOwn(presets, value) ? value : 'balanced';
  graphics = applyGraphics(renderer, sunLight, scene, graphicsKey, devicePixelRatio);
  nature.setQuality(graphics);
  planetScene?.setQuality(graphics);
  starGeo.setDrawRange(0, Math.floor(4500 * graphics.particles));
  landingDustGeometry.setDrawRange(0, Math.floor(180 * graphics.particles));
  renderer.setSize(innerWidth, innerHeight);
  try {
    localStorage.setItem('starfoundry-graphics', graphicsKey);
  } catch {}
  $('graphicsPreset').value = graphicsKey;
  $('graphicsDescription').textContent =
    graphicsKey === 'low'
      ? 'Reduced resolution and scenery. Real-time shadows disabled.'
      : graphicsKey === 'high'
        ? 'Sharper shadows, more terrain detail and higher resolution. Higher GPU load.'
        : 'Moderate shadows and scenery, with resolution capped for laptop GPUs.';
  $('graphicsStatus').textContent = graphics.label;
}
function updatePerformance() {
  fpsFrames++;
  const now = performance.now();
  if (now - fpsTime > 1000) {
    $('performanceValue').textContent =
      Math.round((fpsFrames * 1000) / (now - fpsTime)) +
      ' FPS · ' +
      renderer.info.render.calls +
      ' draw calls';
    fpsFrames = 0;
    fpsTime = now;
  }
}
function updatePresentation(dt, time) {
  const local = ['earth', 'surface', 'probe'].includes(state.mode),
    focus =
      state.mode === 'probe'
        ? probePosition
        : transit && local
          ? (state.mode === 'earth' ? ship.root : flightShip.root).position
          : character.position;

  const skyParams = sky.material.uniforms;
  const daylight = state.mode === 'earth';
  const daylightLocal = outpostSun(readOrbitalTime(), byId.get('earth').position);
  const { light, twilight, height } = daylightLocal;
  lightPad(daylight ? 1 - light : 0);
  stream.userData.flow.value = time;
  if (daylight) {
    skyParams.daylight.value = light;
    skyParams.twilight.value = twilight;
    sunLight.intensity = 3.45 * T.MathUtils.smoothstep(height, -0.025, 0.49);
    hemi.intensity = 0.34 + 1.04 * light;
    scene.environmentIntensity = 0.092 + 0.598 * light;
    scene.fog?.color
      .set('#162644')
      .lerp(new T.Color('#b4c7dc'), light)
      .lerp(new T.Color('#ed995d'), twilight * 0.46);
    if (state.started)
      $('phase').textContent =
        height < -0.1
          ? 'NIGHT SHIFT'
          : twilight > 0.5
            ? 'TWILIGHT'
            : state.installed.length === 6
              ? 'FLIGHT-READY'
              : 'PRE-LAUNCH';
  }
  sky.position.copy(camera.position);
  skyParams.earth.value = daylight ? 1 : 0;
  skyParams.gas.value = state.mode === 'probe' && profiles[state.body]?.gas ? 1 : 0;
  skyParams.sunStrength.value = daylight
    ? T.MathUtils.smoothstep(height, -0.05, 0.15)
    : profiles[state.body]?.gas || state.body === 'venus' || state.storm
      ? 0
      : 0.48;
  skyParams.time.value = time;
  if (transit?.horizon?.blend > 0) {
    const blend = transit.horizon.blend;
    hemi.intensity = T.MathUtils.lerp((transit.localHemi ??= hemi.intensity), 0.26, blend);
    sunLight.intensity = T.MathUtils.lerp(
      (transit.localSun ??= sunLight.intensity),
      3.35 * solarVisibility(transit.horizon.ship),
      blend,
    );
    scene.environmentIntensity = T.MathUtils.lerp(scene.environmentIntensity, 0.14, blend);
  }
  nature.update(time);
  orbital.update(camera, time, systemView);
  sunLight.castShadow = local && !!graphics.shadow;
  hemi.color.set(daylight ? '#c3ddff' : state.body === 'mars' && local ? '#ffd6b4' : '#bdcfe5');
  hemi.groundColor.set(daylight ? '#a29c8e' : state.body === 'mars' && local ? '#c07655' : '#746e6d');
  sunLight.color.set(daylight ? '#ffe2bc' : local ? '#ffe5bf' : '#ffefda');
  if (local) {
    sunLight.target.position.copy(focus);
    if (daylight) {
      hemi.color.set('#456699').lerp(new T.Color('#c3ddff'), light);
      hemi.groundColor.set('#232842').lerp(new T.Color('#a29c8e'), light);
      sunLight.color.set('#ffe2bc').lerp(new T.Color('#ff8d4a'), twilight);
    }
    sunLight.position
      .copy(focus)
      .add(daylight ? daylightLocal.direction.clone().multiplyScalar(120) : new T.Vector3(-70, 35, -45));
    if (transit?.horizon?.blend > 0) {
      const shadeDir = new T.Vector3()
        .copy(byId.get(state.body).position)
        .negate()
        .normalize()
        .applyQuaternion(transit.horizon.basis.clone().invert());
      sunLight.position.lerp(shadeDir.multiplyScalar(108).add(focus), transit.horizon.blend);
    }
    skyParams.lightDir.value.copy(sunLight.position).sub(focus).normalize();
  } else {
    sunLight.target.position.copy(flightPosition);
    sunLight.position.set(0, 0, 0);
    const sunlight = solarVisibility(flightShip.root.position);
    sunLight.intensity = 3.35 * sunlight;
    scene.environmentIntensity = 0.064 + 0.076 * sunlight;
    hemi.intensity = 0.115 + 0.145 * sunlight;
    $('protection').textContent = sunlight < 0.1 ? 'IN SHADOW' : 'CABIN SEALED';
  }
  sunLight.target.updateMatrixWorld();
  craftShadow.visible =
    state.mode === 'surface' || (state.mode === 'earth' && (!state.started || state.installed.length > 0));
  if (craftShadow.visible) {
    const c = state.mode === 'earth' ? ship.root : flightShip.root,
      base = state.mode === 'earth' ? 2.35 : 0.05;
    craftShadow.position.set(state.mode === 'earth' ? 19 : 0, base, state.mode === 'earth' ? 24 : 0);
    craftShadow.material.opacity = T.MathUtils.clamp(1 - (c.position.y - base) / 45, 0.08, 1);
  }
  personShadow.visible = character.visible && ['earth', 'surface'].includes(state.mode);
  personShadow.position.copy(character.position);
  personShadow.position.y =
    (state.mode === 'earth'
      ? groundHeight(character.position.x, character.position.z)
      : surfaceHeight(character.position.x, character.position.z)) + 0.035;
  if (lastGraphicsMode !== state.mode) {
    lastGraphicsMode = state.mode;
    applyGraphics(renderer, sunLight, scene, graphicsKey, devicePixelRatio);
  }
}
$('graphicsButton').onclick = () => showDialog('graphicsDialog');
$('graphicsPreset').onchange = (e) => setGraphics(e.target.value);
setGraphics(graphicsKey);
// Expedition interaction, navigation and radio. Saved progress is separate from
// the repeatable physical scene, so graphics changes never reset an objective.
let radioTimer;
function reportRadio(message) {
  if (!message) return;
  state.radioLog.push(message);
  state.radioLog = state.radioLog.slice(-12);
  $('radioMessage').textContent = message;
  $('radioMessage').hidden = false;
  clearTimeout(radioTimer);
  radioTimer = setTimeout(() => ($('radioMessage').hidden = true), 10000);
}
function missionEvent(event) {
  const result = recordExpeditionEvent(state.expeditions, event);
  if (!result) return false;
  cancelFieldTask();
  if (result.complete) {
    collectExpeditionReward(state.expeditions, state);
    reportRadio(
      `MISSION COMPLETE / ${result.mission.title}. ${result.mission.conclusion} +${result.mission.reward} credits.`,
    );
    beep(1200);
  } else {
    reportRadio(result.step.radio);
    beep(850);
  }
  updateCareer();
  save();
  return true;
}
function cancelFieldTask() {
  fieldTask = null;
  $('fieldProgress').hidden = true;
}
function navigationTarget() {
  if (state.mode === 'space' && view.target >= 0) {
    const loc = layout[view.target];
    return {
      id: loc.id,
      position: new T.Vector3().copy(loc.position),
      velocity: new T.Vector3().copy(loc.velocity),
      label: bodies.find((b) => b.id === loc.id).name,
      units: 'units',
    };
  }
  const a = activeStep(state.expeditions);
  if (!a?.step) {
    if (state.mode === 'earth')
      return state.installed.length < 6
        ? { position: new T.Vector3(7, 4, 30), label: 'Workbench', units: 'm' }
        : { position: ship.root.position.clone().add(new T.Vector3(0, 3, 0)), label: 'Odyssey', units: 'm' };
    return null;
  }
  const s = a.step;
  if (state.mode === 'space') {
    if (s.target === 'satellite')
      return {
        position: satellitePosition(),
        velocity: satelliteVelocity(),
        label: 'Echo One',
        units: 'units',
      };
    const loc = layout.find((b) => b.id === s.body);
    if (!loc) return null;
    return {
      id: loc.id,
      position: new T.Vector3().copy(loc.position),
      velocity: new T.Vector3().copy(loc.velocity),
      label: bodies.find((b) => b.id === s.body).name,
      units: 'units',
    };
  }
  if (state.mode === 'earth') {
    if (s.target === 'workbench' && s.mode === 'earth')
      return { position: new T.Vector3(7, 3.5, 30), label: 'Workbench · debrief', units: 'm' };
    return state.installed.length < 6
      ? { position: new T.Vector3(7, 3.5, 30), label: 'Workbench', units: 'm' }
      : { position: ship.root.position.clone().add(new T.Vector3(0, 3, 0)), label: 'Odyssey', units: 'm' };
  }
  if (state.body === s.body && fieldSites[s.target]) {
    const [x, z] = fieldSites[s.target];
    return { position: new T.Vector3(x, surfaceHeight(x, z) + 1, z), label: s.title, units: 'm' };
  }
  if (state.mode === 'surface')
    return {
      position: flightShip.root.position.clone().add(new T.Vector3(0, 2, 0)),
      label: 'Odyssey · return to orbit',
      units: 'm',
    };
  return null;
}
function expeditionContext() {
  const a = activeStep(state.expeditions),
    target =
      state.mode === 'space' && a?.step?.target === 'satellite'
        ? { position: satellitePosition() }
        : navigationTarget(),
    origin =
      state.mode === 'space' ? flightPosition : state.mode === 'probe' ? probePosition : character.position;
  return {
    body: state.body,
    mode: state.mode,
    distance: target ? origin.distanceTo(target.position) : Infinity,
    speed:
      state.mode === 'space'
        ? a?.step?.target === 'satellite'
          ? flightMotion.velocity.distanceTo(satelliteVelocity())
          : approachSpeed()
        : state.mode === 'probe'
          ? probeSpeed
          : walkVelocity.length(),
    grounded: state.mode === 'surface' || state.mode === 'earth' ? jumpHeight === 0 : true,
  };
}
function startFieldAction() {
  if (
    !state.started ||
    state.hp <= 0 ||
    isPaused() ||
    transit ||
    systemView ||
    galaxyOpen ||
    fieldTask ||
    scanTask
  )
    return;
  const a = activeStep(state.expeditions),
    status = actionStatus(a?.step, expeditionContext());
  if (!status.ready) {
    toast(status.reason);
    return;
  }
  fieldTask = { mission: a.mission.id, stage: a.record.stage, elapsed: 0 };
  $('fieldProgress').hidden = false;
  $('fieldTaskName').textContent = a.step.verb.toUpperCase();
  $('fieldBar').value = 0;
  beep(520);
}
function updateFieldAction(dt) {
  if (!fieldTask) return;
  const a = activeStep(state.expeditions),
    result = tickFieldTask(fieldTask, state.expeditions, expeditionContext(), dt);
  if (result.cancelled || state.hp <= 0) {
    cancelFieldTask();
    toast('Fieldwork interrupted. ' + (result.reason || 'Expedition lost.'));
    return;
  }
  $('fieldBar').value = result.progress;
  if (result.complete) {
    const event = {
      kind: 'action',
      body: state.body,
      mode: state.mode,
      mission: fieldTask.mission,
      stage: fieldTask.stage,
      safe: true,
    };
    cancelFieldTask();
    missionEvent(event);
    save();
  }
}
function updateExpeditionTracker() {
  const a = activeStep(state.expeditions);
  $('contractTracker').hidden = false;
  $('trackerLabel').textContent = a.step ? 'TRACKED EXPEDITION' : 'EXPEDITION COMPLETE';
  $('contractName').textContent = a.mission.title;
  $('contractBrief').textContent = a.step?.title || a.mission.conclusion;
  $('contractProgress').max = a.mission.steps.length;
  $('contractProgress').value = a.record.stage;
  $('contractStatus').textContent = a.step
    ? `Stage ${a.record.stage + 1} / ${a.mission.steps.length} · ${a.mission.reward} credits`
    : `+${a.mission.reward} credits · ${rank(state.xp)}`;
  $('claimReward').hidden = true;
  $('contractTracker').classList.toggle('reward-ready', !a.step);
}
function updateExpeditionHUD() {
  if (!state.started) {
    $('fieldAction').hidden = $('guidanceHint').hidden = $('flightReadings').hidden = true;
    return;
  }
  const a = activeStep(state.expeditions);
  $('fieldAction').hidden =
    !a?.step || a.step.kind !== 'action' || a.step.mode !== state.mode || a.step.body !== state.body;
  if (a?.step) {
    $('guidanceHint').hidden = !!transit || systemView || galaxyOpen || isPaused();
    $('guidanceHint').textContent = a.step.hint;
    if (state.mode === 'earth' && a.step.target !== 'workbench') $('guidanceHint').hidden = true;
    if (['surface', 'probe'].includes(state.mode) && a.step.body !== state.body)
      $('guidanceHint').hidden = true;
    if (a.step.kind === 'action') {
      $('fieldAction').textContent = a.step.verb + ' · B';
      $('fieldAction').disabled =
        !!fieldTask || !!scanTask || !actionStatus(a.step, expeditionContext()).ready;
    }
  } else $('guidanceHint').hidden = true;
  const flying = state.started && state.mode === 'space' && !transit && !systemView && !galaxyOpen;
  if (flying && view.target >= 0) {
    $('guidanceHint').hidden = isPaused();
    $('guidanceHint').textContent =
      (view.tracking ? 'Tracking ' : 'Destination · ') +
      navigationTarget().label +
      '   /   T · ' +
      (view.tracking ? 'Release' : 'Track');
  }
  if (flying && view.tracking && view.avoiding) {
    $('guidanceHint').hidden = isPaused();
    $('guidanceHint').textContent =
      'Routing around ' + bodies.find((b) => b.id === view.avoiding).name + ' · Avoid boost';
  }
  $('flightReadings').hidden = !flying;
  if (flying) {
    const speed = flightMotion.velocity.distanceTo(referenceVelocity()),
      ap = approachStatus(state.distance, approachSpeed(), { star: state.body === 'sun' });
    $('driveMode').textContent = view.inertial ? 'INERTIAL' : 'ASSIST';
    $('flightSpeed').textContent = speed.toFixed(1);
    $('velocityRef').textContent =
      echoRange() < 8
        ? 'vs Echo One'
        : state.distance <= 34
          ? 'vs ' + currentBody().name
          : state.distance >= 72
            ? 'vs Sun'
            : 'local frame';
    $('flightAltitude').textContent = Math.max(0, state.distance).toFixed(1);
    $('approachLabel').textContent = ap.label;
    $('approachLabel').classList.toggle('approach-ready', ap.ready);
    $('brakeLabel').textContent = key[' ']
      ? 'BRAKING'
      : speed > 1
        ? 'STOP IN ' + stoppingDistance(speed).toFixed(1) + ' u'
        : 'SPACE · BRAKE';
  }
}
function renderExpeditionBoard() {
  $('expeditions').innerHTML = expeditions
    .map((m) => {
      const r = state.expeditions.records[m.id];
      return `<article class="expedition-card ${r.rewarded ? 'completed' : ''}"><div class="eyebrow">${m.region}</div><h3>${m.title}</h3><p>${m.brief}</p><ol>${m.steps.map((s, i) => `<li class="${i < r.stage ? 'done' : i === r.stage ? 'current' : ''}">${i < r.stage ? '✓ ' : ''}${s.title}</li>`).join('')}</ol><div class="expedition-reward">${m.reward} credits · ${m.xp} XP</div><button data-expedition="${m.id}" ${r.rewarded ? 'disabled' : ''}>${r.rewarded ? 'Expedition complete' : state.expeditions.active === m.id ? 'Currently tracked' : 'Track expedition'}</button></article>`;
    })
    .join('');
  $('expeditions')
    .querySelectorAll('[data-expedition]')
    .forEach(
      (b) =>
        (b.onclick = () => {
          selectExpedition(state.expeditions, b.dataset.expedition);
          cancelFieldTask();
          const a = activeStep(state.expeditions);
          if (!missionEvent({ kind: 'arrival', body: state.body, mode: state.mode, safe: state.hp > 0 }))
            reportRadio(a.step?.radio);
          save();
          renderExpeditionBoard();
          updateCareer();
          updateExpeditionHUD();
        }),
    );
  $('radioTranscript').replaceChildren(
    ...state.radioLog
      .slice()
      .reverse()
      .map((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        return p;
      }),
  );
}
function updateMissionWorld(time) {
  relay.update(time, state.expeditions.records.echo.stage > 0);
  if (fieldEquipment) {
    const id = state.body === 'mars' ? 'outpost' : 'courier',
      stage = state.expeditions.records[id].stage;
    fieldEquipment.update(
      stage > 1
        ? 1
        : fieldTask?.mission === id
          ? fieldTask.elapsed / expeditions.find((m) => m.id === id).steps[1].duration
          : 0,
    );
  }
  const target = navigationTarget(),
    visible =
      state.started && !!target && !isPaused() && !transit && !systemView && !galaxyOpen && state.hp > 0;
  $('waypoint').hidden = !visible;
  if (!visible) return;
  camera.updateMatrixWorld();
  const point = target.position.clone().project(camera),
    front = target.position.clone().sub(camera.position).dot(camera.getWorldDirection(new T.Vector3())) > 0;
  let x = ((front ? point.x : -point.x) * innerWidth) / 2 + innerWidth / 2,
    y = (-(front ? point.y : -point.y) * innerHeight) / 2 + innerHeight / 2;
  if (!front && Math.abs(point.x) < 0.05) x = innerWidth - 75;
  const inset = Math.min(innerWidth * 0.32, Math.min(295, Math.max(220, innerWidth * 0.21)) + 95);
  x = T.MathUtils.clamp(x, inset, innerWidth - inset);
  y = T.MathUtils.clamp(y, 142, Math.max(150, innerHeight - 174));
  $('waypoint').style.left = x + 'px';
  $('waypoint').style.top = y + 'px';
  $('waypoint').classList.toggle('offscreen', !front || Math.abs(point.x) > 1 || Math.abs(point.y) > 1);
  const origin =
    state.mode === 'space' ? flightPosition : state.mode === 'probe' ? probePosition : character.position;
  $('waypointLabel').textContent = (!front ? 'TURN · ' : view.tracking ? 'LOCK · ' : '') + target.label;
  $('waypointDistance').textContent = Math.round(origin.distanceTo(target.position)) + ' ' + target.units;
}
function updateSoundscape(dt) {
  const paused = !state.started || isPaused() || systemView || galaxyOpen || state.hp <= 0,
    remote = state.mode === 'probe',
    e = ['surface', 'probe'].includes(state.mode) ? conditions() : null;
  soundscape.update(dt, {
    paused,
    mode: state.mode,
    transit: !!transit,
    throttle: transit
      ? Math.min(1, (transit.thrust ?? 0.08) + entryHeat * 0.41)
      : key[' ']
        ? 0.2
        : key.w
          ? key.shift
            ? 1
            : 0.55
          : 0.015,
    heat: state.thermal,
    oxygen: remote ? 100 : state.o2,
    integrity: remote ? state.probeHull : state.hp,
    atmosphere: state.mode === 'earth' || (!!e && !e.airless),
    wind: state.mode === 'earth' ? 10 : e?.wind || 0,
    grounded: ['earth', 'surface'].includes(state.mode) && jumpHeight === 0 && !transit,
    walkSpeed: walkVelocity.length(),
    stride: avatarMotion?.cycle || 0,
    airborne: jumpHeight > 0 && !transit,
    hard: state.mode === 'earth' && groundHeight(character.position.x, character.position.z) > 2.22,
  });
}
$('fieldAction').onclick = startFieldAction;

goHome();
updateCareer();
function firstFrame() {
  frame();
  $('loading').hidden = true;
}
if (document.fonts) {
  T.DefaultLoadingManager.onLoad = () => {
    T.DefaultLoadingManager.onLoad = undefined;
    firstFrame();
  };
} else firstFrame();
window.addEventListener('error', (e) => {
  console.error(e.error);
  toast('A rendering error occurred. Reload if the scene stops responding.');
});
