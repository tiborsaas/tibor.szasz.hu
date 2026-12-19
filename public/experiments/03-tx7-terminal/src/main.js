import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { SCREEN, paneHomography } from './warp.js';
import {
  createDomeGeometry, createBezelGeometry, createCycloramaGeometry,
  squircleCurve, squircleShape,
} from './geometry.js';
import { createScreenMaterial } from './screen.js';
import { createShell } from './shell.js';
import { createDrone } from './audio.js';

// ---------------------------------------------------------------------------
// Feature detection
// ---------------------------------------------------------------------------
const canvas = document.getElementById('stage');
const HTML_IN_CANVAS = 'content' in HTMLCanvasElement.prototype;

const paneTerm = document.getElementById('pane-term');
const paneCtrl = document.getElementById('pane-ctrl');

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => !reducedMotion.matches;

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------
const shell = createShell({
  log: document.getElementById('log'),
  input: document.getElementById('cmd'),
  form: document.getElementById('prompt-form'),
  motion,
});

// The three on-screen controls start from a clean screen.
for (const btn of paneCtrl.querySelectorAll('[data-cmd]')) {
  btn.addEventListener('click', () => shell.run(btn.dataset.cmd, { clear: true }));
}

// ---------------------------------------------------------------------------
// Physical knobs.
// Top (red lamp): a stepped distortion knob. Level 0 = off at 6 o'clock;
//   each detent turns one clock hour clockwise (7, 8, 9 ... 3), so level 9
//   sits at 3 o'clock. The lamp brightens with the level.
// Bottom (green lamp): drone toggle. Off at 6 o'clock, on at 12.
// ---------------------------------------------------------------------------
const drone = createDrone('assets/drone.mp3');

const DISTORT_STEPS = 9;
const HOUR = Math.PI / 6; // one detent = one clock hour

const knobs = {
  distort: { el: document.getElementById('knob-distort'), level: 0, angle: Math.PI, lit: 0, group: null, quad: null, lamp: null, glow: null },
  drone: { el: document.getElementById('knob-drone'), on: false, angle: Math.PI, lit: 0, group: null, quad: null, lamp: null, glow: null },
};

// rotation.z = 0 is 12 o'clock; clockwise (as seen from the front) is
// negative. 6 o'clock = PI; level 9 = PI - 9 hours = -PI/2 = 3 o'clock.
const distortAngle = (level) => Math.PI - level * HOUR;

function setDistortLevel(level) {
  const knob = knobs.distort;
  level = Math.max(0, Math.min(DISTORT_STEPS, Math.round(level)));
  if (String(level) !== knob.el.value) knob.el.value = String(level);
  knob.el.setAttribute('aria-valuetext', level === 0 ? 'Off' : `Level ${level} of ${DISTORT_STEPS}`);
  if (level === knob.level) return;
  knob.level = level;
  flashShape(level);
}

// Keyboard (arrows, Home/End, Page keys) changes the native range value.
knobs.distort.el.addEventListener('input', () => setDistortLevel(Number(knobs.distort.el.value)));
// Pointer: a press steps one detent instead of setting the value from the
// pointer position; after 9 it wraps back to off.
knobs.distort.el.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  knobs.distort.el.dataset.pointer = 'true';
  knobs.distort.el.focus({ preventScroll: true, focusVisible: false });
  setDistortLevel((knobs.distort.level + 1) % (DISTORT_STEPS + 1));
});

async function setDrone(on) {
  const knob = knobs.drone;
  knob.on = on;
  knob.el.setAttribute('aria-pressed', String(on));
  if (on) {
    try {
      await drone.play();
    } catch (err) {
      console.error('Drone playback failed:', err);
      knob.on = false;
      knob.el.setAttribute('aria-pressed', 'false');
    }
  } else {
    drone.pause();
  }
}
knobs.drone.el.addEventListener('pointerdown', () => {
  knobs.drone.el.dataset.pointer = 'true';
});
knobs.drone.el.addEventListener('click', () => setDrone(!knobs.drone.on));

for (const knob of Object.values(knobs)) {
  knob.el.addEventListener('blur', () => delete knob.el.dataset.pointer);
  knob.el.addEventListener('keydown', () => delete knob.el.dataset.pointer);
}

// Zener-card shape flashed on the tube for 0.6 s at every detent:
// circle, cross, waves, square, star.
const SHAPE_DURATION = 0.6;
const shapeFlash = { index: 0, start: -10 };
function flashShape(level) {
  shapeFlash.index = level % 5;
  shapeFlash.start = performance.now() / 1000;
}

const clock = document.getElementById('stat-clock');
const tickClock = () => {
  clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
};
tickClock();
setInterval(tickClock, 15_000);

// ---------------------------------------------------------------------------
// Renderer
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(1); // the ResizeObserver hands us device pixels
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.transmissionResolutionScale = 1;
const gl = renderer.getContext();

RectAreaLightUniformsLib.init();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020203);
scene.fog = new THREE.Fog(0x020203, 5, 12);

const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 40);

// ---------------------------------------------------------------------------
// HTML pane textures (HTML-in-Canvas, WebGL path)
// ---------------------------------------------------------------------------
function createPaneTexture(el) {
  const glTex = gl.createTexture();
  const texture = new THREE.ExternalTexture(glTex);
  return { el, glTex, texture, state: { width: 0, height: 0 }, uploaded: false };
}

const panes = [createPaneTexture(paneTerm), createPaneTexture(paneCtrl)];
for (const knob of Object.values(knobs)) {
  knob.pane = createPaneTexture(knob.el);
  panes.push(knob.pane);
}

// Returns the element's size in canvas grid pixels, or null if the element
// has no paint record yet.
function getElementImageSize(el) {
  let image;
  try {
    image = canvas.captureElementImage(el);
  } catch {
    canvas.requestPaint(); // no paint record yet: retry on the next paint
    return null;
  }
  let width = image.width;
  let height = image.height;
  image.close();
  // Some Chrome builds ship ElementImage without width/height. Fall back to
  // the element's default (CSS px) size scaled to the canvas grid.
  if (width === undefined && typeof canvas.getElementImageDefaultSize === 'function') {
    const css = canvas.getElementImageDefaultSize(el);
    const grid = canvas.width / Math.max(1, canvas.clientWidth);
    width = css.width * grid;
    height = css.height * grid;
  }
  width = Math.ceil(width);
  height = Math.ceil(height);
  return width > 0 && height > 0 ? { width, height } : null;
}

// Allocates level 0 only on first upload or when the size changes, because
// reallocating clears the texture. Mutable storage so it can be resized.
function allocateElementTexture(pane, width, height) {
  gl.bindTexture(gl.TEXTURE_2D, pane.glTex);
  if (pane.state.width === width && pane.state.height === height) return;
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  pane.state.width = width;
  pane.state.height = height;
}

function uploadPane(pane) {
  const size = getElementImageSize(pane.el);
  if (!size) return false;
  // three.js leaves its own unpack state around; the shader expects row 0
  // at the top and straight alpha.
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  allocateElementTexture(pane, size.width, size.height);
  gl.texElementSubImage2D(gl.TEXTURE_2D, 0, 0, 0, pane.el, { width: size.width, height: size.height });
  pane.uploaded = true;
  return true;
}

// ---------------------------------------------------------------------------
// Assets
// ---------------------------------------------------------------------------
const texLoader = new THREE.TextureLoader();
const loadTex = (name, { srgb = false, repeat = 1 } = {}) =>
  texLoader.loadAsync(`assets/textures/${name}`).then((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.setScalar(repeat);
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

function imageToCanvas(img, size = 1024) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, size, size);
  return { c, ctx };
}

function canvasTexture(c, { srgb = false, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.setScalar(repeat);
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Glass roughness: scratches + fingerprints + smears, lightest wins.
function buildGlassRoughness(scratch, prints, smudge) {
  const { c, ctx } = imageToCanvas(scratch.image);
  ctx.globalCompositeOperation = 'lighten';
  ctx.globalAlpha = 0.75;
  ctx.drawImage(prints.image, 0, 0, 1024, 1024);
  ctx.globalAlpha = 0.55;
  ctx.drawImage(smudge.image, 0, 0, 1024, 1024);
  return canvasTexture(c);
}

// Dust: keep only the bright specks of the scratch map, plus a faint haze
// from the smear map.
function buildDustAlpha(scratch, smudge) {
  const { c, ctx } = imageToCanvas(scratch.image);
  const a = ctx.getImageData(0, 0, 1024, 1024);
  const { c: c2, ctx: ctx2 } = imageToCanvas(smudge.image);
  const b = ctx2.getImageData(0, 0, 1024, 1024).data;
  const d = a.data;
  for (let i = 0; i < d.length; i += 4) {
    const speck = Math.min(1, Math.max(0, (d[i + 1] / 255 - 0.6) * 2.2));
    const haze = (b[i + 1] / 255) * 0.14;
    const v = Math.min(255, (speck + haze) * 255);
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(a, 0, 0);
  c2.width = 0;
  return canvasTexture(c);
}

// Repaint the red, chipped paint as cream enamel, keeping the bare metal
// in the chips.
function buildBodyColor(src) {
  const { c, ctx } = imageToCanvas(src.image);
  const img = ctx.getImageData(0, 0, 1024, 1024);
  const d = img.data;
  const cream = [212, 203, 178];
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const red = r - (g + b) / 2;
    const t = Math.min(1, Math.max(0, (red - 0.03) / 0.12));
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const metal = 90 + luma * 120;
    const shade = 0.85 + 0.3 * r;
    d[i] = metal + (cream[0] * shade - metal) * t;
    d[i + 1] = metal + (cream[1] * shade - metal) * t;
    d[i + 2] = metal + (cream[2] * shade - metal) * t;
  }
  ctx.putImageData(img, 0, 0);
  return canvasTexture(c, { srgb: true });
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------
const screenMaterial = createScreenMaterial();
screenMaterial.uniforms.uTerm.value = panes[0].texture;
screenMaterial.uniforms.uCtrl.value = panes[1].texture;
screenMaterial.uniforms.uHasHtml.value = HTML_IN_CANVAS ? 1 : 0;

const device = new THREE.Group();
let screenMesh;
const SCREEN_POS = new THREE.Vector3(-0.04, 0.035, 0.236);

async function buildScene() {
  const [
    scratchRough, scratchNormal, smudge, prints,
    bodyRough, bodyNormal, bodyMetal, bodySrc,
    bezelColor, bezelRough, bezelNormal, hdr,
  ] = await Promise.all([
    loadTex('glass-scratches-roughness.jpg'),
    loadTex('glass-scratches-normal.jpg'),
    loadTex('glass-smudge.jpg'),
    loadTex('glass-fingerprints-roughness.jpg'),
    loadTex('body-roughness.jpg'),
    loadTex('body-normal.jpg'),
    loadTex('body-metalness.jpg'),
    loadTex('body-color-source.jpg'),
    loadTex('bezel-color.jpg', { srgb: true, repeat: 2 }),
    loadTex('bezel-roughness.jpg', { repeat: 2 }),
    loadTex('bezel-normal.jpg', { repeat: 2 }),
    new HDRLoader().loadAsync('assets/hdri/studio_small_09_1k.hdr'),
  ]);

  // Dim studio environment, mostly for reflections on metal and glass.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(hdr).texture;
  scene.environmentIntensity = 0.16;
  hdr.dispose();
  pmrem.dispose();

  // ---------------- Materials ----------------
  const bodyMat = new THREE.MeshPhysicalMaterial({
    map: buildBodyColor(bodySrc),
    roughness: 1,
    roughnessMap: bodyRough,
    metalness: 1,
    metalnessMap: bodyMetal,
    normalMap: bodyNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });

  const bezelMat = new THREE.MeshPhysicalMaterial({
    color: 0x4a4b50,
    map: bezelColor,
    metalness: 0.9,
    roughness: 0.85,
    roughnessMap: bezelRough,
    normalMap: bezelNormal,
    normalScale: new THREE.Vector2(0.4, 0.4),
  });

  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.75 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x101012, roughness: 0.6, metalness: 0.2 });
  const accentMat = new THREE.MeshPhysicalMaterial({ color: 0xd0521a, roughness: 0.38, clearcoat: 0.6 });
  const knobMat = new THREE.MeshPhysicalMaterial({ color: 0x151517, roughness: 0.4, clearcoat: 0.5 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcfd2d6, metalness: 1, roughness: 0.22 });

  // The glass: transmission keeps the screen visible behind it while the
  // specular layer catches the neon. A near-1 IOR stops scratch roughness
  // from blurring the text through the glass; specularColor restores a
  // normal glass reflectance (F0 ~ 0.04).
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.32,
    roughnessMap: buildGlassRoughness(scratchRough, prints, smudge),
    normalMap: scratchNormal,
    normalScale: new THREE.Vector2(0.06, 0.06),
    transmission: 1,
    thickness: 0,
    ior: 1.05,
    specularIntensity: 1,
    specularColor: new THREE.Color(1, 1, 1).multiplyScalar(66),
    envMapIntensity: 1.6,
  });

  const dustMat = new THREE.MeshStandardMaterial({
    color: 0xd9d6cf,
    roughness: 1,
    metalness: 0,
    alphaMap: buildDustAlpha(scratchRough, smudge),
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
  });

  // ---------------- Device ----------------
  const housing = new THREE.Mesh(new RoundedBoxGeometry(0.74, 0.58, 0.46, 6, 0.035), bodyMat);
  housing.castShadow = housing.receiveShadow = true;
  device.add(housing);

  // Rear CRT neck
  const neckGeo = new THREE.CylinderGeometry(0.17, 0.27, 0.26, 4, 1);
  neckGeo.rotateY(Math.PI / 4);
  neckGeo.rotateX(-Math.PI / 2);
  neckGeo.scale(1.25, 1, 1);
  const neck = new THREE.Mesh(neckGeo, bodyMat);
  neck.position.set(0, 0.02, -0.36);
  neck.castShadow = true;
  device.add(neck);

  const holeW = SCREEN.width + 0.012;
  const holeH = SCREEN.height + 0.012;

  const bezel = new THREE.Mesh(
    createBezelGeometry({ outerW: 0.62, outerH: 0.46, radius: 0.03, holeW, holeH, squircle: SCREEN.squircle, depth: 0.028 }),
    bezelMat,
  );
  bezel.position.set(SCREEN_POS.x, SCREEN_POS.y, 0.244);
  bezel.castShadow = bezel.receiveShadow = true;
  device.add(bezel);

  const backing = new THREE.Mesh(new THREE.ShapeGeometry(squircleShape(holeW / 2, holeH / 2, SCREEN.squircle)), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  backing.position.set(SCREEN_POS.x, SCREEN_POS.y, 0.2335);
  device.add(backing);

  screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.width, SCREEN.height), screenMaterial);
  screenMesh.position.copy(SCREEN_POS);
  device.add(screenMesh);

  const domeGeo = createDomeGeometry(SCREEN);
  const dome = new THREE.Mesh(domeGeo, glassMat);
  dome.position.set(SCREEN_POS.x, SCREEN_POS.y, SCREEN_POS.z + 0.0006);
  device.add(dome);

  const dust = new THREE.Mesh(domeGeo, dustMat);
  dust.position.copy(dome.position);
  dust.scale.set(1.002, 1.002, 1.03);
  dust.renderOrder = 2;
  device.add(dust);

  const gasket = new THREE.Mesh(
    new THREE.TubeGeometry(squircleCurve(holeW / 2, holeH / 2, SCREEN.squircle), 240, 0.0055, 10, true),
    rubberMat,
  );
  gasket.position.set(SCREEN_POS.x, SCREEN_POS.y, 0.262);
  device.add(gasket);

  // Right-hand column: indicator lamps, two knobs, a badge.
  // Lamps are dark glass when off; emissive (and casting a little light on
  // the paint) when on.
  const lampGeo = new THREE.SphereGeometry(0.0065, 24, 16);
  const makeLamp = (x, offColor, onColor) => {
    const mesh = new THREE.Mesh(lampGeo, new THREE.MeshPhysicalMaterial({
      color: offColor, roughness: 0.18, clearcoat: 1, emissive: onColor, emissiveIntensity: 0,
    }));
    mesh.position.set(x, 0.17, 0.233);
    const glow = new THREE.PointLight(onColor, 0, 0.25, 2);
    glow.position.set(x, 0.17, 0.245);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0022, 12, 32), chromeMat);
    ring.position.copy(mesh.position);
    device.add(mesh, glow, ring);
    return { mesh, glow };
  };
  const red = makeLamp(0.305, 0x2a0605, new THREE.Color(1.0, 0.03, 0.015));
  const green = makeLamp(0.338, 0x061d0c, new THREE.Color(0.25, 1.0, 0.45));
  Object.assign(knobs.distort, { lamp: red.mesh, glow: red.glow, lampGain: 2.2 });
  Object.assign(knobs.drone, { lamp: green.mesh, glow: green.glow, lampGain: 2.6 });

  // Knobs rotate as a group around their own axis; the orange tick is the
  // pointer (rotation.z = 0 is 12 o'clock, PI is 6 o'clock).
  const KNOB_FACE = 0.056; // metres covered by the HTML button
  for (const [knob, y] of [[knobs.distort, 0.06], [knobs.drone, -0.05]]) {
    const group = new THREE.Group();
    group.position.set(0.322, y, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.024, 0.03, 48), knobMat);
    body.rotation.x = Math.PI / 2;
    body.position.z = 0.245;
    body.castShadow = true;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.004, 48), chromeMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.z = 0.261;
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.0025, 0.012, 0.002), accentMat);
    tick.position.set(0, 0.013, 0.2605);
    group.add(body, cap, tick);
    group.rotation.z = knob.angle;
    device.add(group);
    knob.group = group;

    // The knob's HTML button is drawn on this quad (it's transparent except
    // for hover and focus rings) and hit-tested through it.
    const quadGeo = new THREE.PlaneGeometry(KNOB_FACE, KNOB_FACE);
    const uv = quadGeo.attributes.uv; // element textures are uploaded top row first
    for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
    const quad = new THREE.Mesh(
      quadGeo,
      new THREE.MeshBasicMaterial({
        map: knob.pane.texture, transparent: true, depthWrite: false, toneMapped: false,
        color: new THREE.Color(1.4, 1.4, 1.4), visible: HTML_IN_CANVAS,
      }),
    );
    quad.position.set(0.322, y, 0.2645);
    quad.renderOrder = 3;
    device.add(quad);
    knob.quad = quad;
  }

  const badge = new THREE.Mesh(new RoundedBoxGeometry(0.075, 0.022, 0.004, 2, 0.0015), chromeMat);
  badge.position.set(0.322, -0.135, 0.232);
  device.add(badge);

  // Speaker slots and accent stripe along the bottom band.
  const slotGeo = new RoundedBoxGeometry(0.008, 0.045, 0.006, 2, 0.0025);
  for (let i = 0; i < 12; i++) {
    const slot = new THREE.Mesh(slotGeo, darkMat);
    slot.position.set(-0.33 + i * 0.018, -0.245, 0.229);
    device.add(slot);
  }
  const stripe = new THREE.Mesh(new RoundedBoxGeometry(0.3, 0.012, 0.005, 2, 0.002), accentMat);
  stripe.position.set(0.15, -0.245, 0.231);
  device.add(stripe);

  // Top vents
  for (let i = 0; i < 6; i++) {
    const vent = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.006, 0.012, 2, 0.002), darkMat);
    vent.position.set(0, 0.289, -0.04 - i * 0.026);
    device.add(vent);
  }

  // Feet
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.17, 0.17]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.016, 32), rubberMat);
      foot.position.set(x, -0.298, z);
      foot.castShadow = true;
      device.add(foot);
    }
  }

  const PLINTH_TOP = 0.62;
  device.position.set(0, PLINTH_TOP + 0.016 + 0.29, 0);
  device.rotation.y = -0.05;
  scene.add(device);

  // ---------------- Studio ----------------
  const cyc = new THREE.Mesh(
    createCycloramaGeometry({}),
    new THREE.MeshStandardMaterial({ color: 0x1c1c1f, roughness: 0.86 }),
  );
  cyc.receiveShadow = true;
  scene.add(cyc);

  const plinth = new THREE.Mesh(
    new RoundedBoxGeometry(1.25, PLINTH_TOP, 0.9, 4, 0.012),
    new THREE.MeshPhysicalMaterial({ color: 0x0b0b0c, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.25 }),
  );
  plinth.position.set(0, PLINTH_TOP / 2, -0.04);
  plinth.castShadow = plinth.receiveShadow = true;
  scene.add(plinth);

  // ---------------- Lights ----------------
  // Overhead neon bar: an area light for the soft, stretched reflection on
  // the glass and paint, plus a visible emissive tube.
  const NEON = new THREE.Color(0xff3f9a);
  const neonPos = new THREE.Vector3(0, 1.95, 0.62);
  const neon = new THREE.RectAreaLight(NEON, 22, 1.5, 0.05);
  neon.position.copy(neonPos);
  neon.lookAt(0, 0.9, 0.05);
  scene.add(neon);

  const tube = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.012, 1.5, 8, 24),
    new THREE.MeshBasicMaterial({ color: NEON.clone().multiplyScalar(9) }),
  );
  tube.rotation.z = Math.PI / 2;
  tube.position.copy(neonPos);
  const channel = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.03, 0.05), darkMat);
  channel.position.copy(neonPos).add(new THREE.Vector3(0, 0.03, 0));
  scene.add(tube, channel);

  // Green spill from the tube onto the plinth and the floor.
  const spill = new THREE.RectAreaLight(0x5cff8a, 3.5, SCREEN.width, SCREEN.height);
  device.updateMatrixWorld(true);
  spill.position.copy(screenMesh.localToWorld(new THREE.Vector3(0, 0, 0.04)));
  spill.lookAt(screenMesh.localToWorld(new THREE.Vector3(0, -0.2, 1)));
  scene.add(spill);

  // Dim warm key for form and a contact shadow.
  const key = new THREE.SpotLight(0xffe2c4, 26, 9, 0.42, 0.85, 2);
  key.position.set(-1.7, 2.7, 2.3);
  key.target.position.set(0, 0.85, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0003;
  key.shadow.normalBias = 0.01;
  key.shadow.radius = 6;
  scene.add(key, key.target);

  // Cool rim from behind to separate the silhouette from the cyc.
  const rim = new THREE.SpotLight(0x86a8ff, 40, 10, 0.5, 0.9, 2);
  rim.position.set(1.9, 2.1, -2.2);
  rim.target.position.set(0, 0.9, 0);
  scene.add(rim, rim.target);

  // Faint pool of light on the backdrop behind the prop.
  const wash = new THREE.SpotLight(0x8a7a90, 14, 12, 0.35, 1, 2);
  wash.position.set(0, 3.2, 2.5);
  wash.target.position.set(0, 1.4, -4.2);
  scene.add(wash, wash.target);
}

// ---------------------------------------------------------------------------
// Post: bloom for the phosphor and neon, then grain / vignette / slight
// lens fringing, then tone mapping.
// ---------------------------------------------------------------------------
const composerTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, composerTarget);
composer.setPixelRatio(1);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.28, 0.95);
composer.addPass(bloom);

const lensPass = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uGrain: { value: 0.035 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAspect;
    uniform float uGrain;
    varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 p = vUv - 0.5;
      float r = length(p * vec2(uAspect, 1.0));
      vec2 off = p * 0.0025 * r;
      vec3 col = vec3(
        texture2D(tDiffuse, vUv + off).r,
        texture2D(tDiffuse, vUv).g,
        texture2D(tDiffuse, vUv - off).b
      );
      float vig = smoothstep(1.15, 0.25, r);
      col *= mix(0.35, 1.0, vig);
      float g = hash(vUv * 1024.0 + fract(uTime) * 91.0) - 0.5;
      col += g * uGrain * (0.25 + sqrt(max(col, 0.0)) * 0.5);
      gl_FragColor = vec4(max(col, 0.0), 1.0);
    }
  `,
});
composer.addPass(lensPass);
composer.addPass(new OutputPass());

// ---------------------------------------------------------------------------
// Layout: framing and virtual screen size
// ---------------------------------------------------------------------------
const target = new THREE.Vector3();
const layout = {
  cssW: 1, cssH: 1,
  screenPx: { w: 800, h: 560 },
  rects: { term: null, ctrl: null },
  H: { term: null, ctrl: null },
  dist: 3,
  zoomDist: 1.5,
};

const zoomBtn = document.getElementById('zoom-btn');
const zoomState = { active: false, value: 0, lastTime: 0 };

function setZoomed(active) {
  zoomState.active = active;
  if (zoomBtn) zoomBtn.setAttribute('aria-pressed', String(active));
}

if (zoomBtn) {
  zoomBtn.addEventListener('click', () => setZoomed(!zoomState.active));
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && zoomState.active) setZoomed(false);
});

function frameCamera() {
  const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const aspect = camera.aspect;
  const byHeight = 0.62 / (2 * t * 0.8); // device height at ~80%
  const byDeviceWidth = 0.78 / (2 * t * aspect * 0.9);
  const byScreenWidth = SCREEN.width / (2 * t * aspect * 0.96);
  layout.dist = Math.max(byHeight, Math.min(byDeviceWidth, byScreenWidth));

  // Close-up framing: pull in squarely onto the CRT screen for legibility.
  const zoomByHeight = SCREEN.height / (2 * t * 0.88);
  const zoomByWidth = SCREEN.width / (2 * t * aspect * 0.92);
  layout.zoomDist = Math.min(layout.dist * 0.82, Math.max(zoomByHeight, zoomByWidth));

  // Projected width of the screen in CSS px.
  return (SCREEN.width / (2 * layout.dist * t * aspect)) * layout.cssW;
}

function sizeVirtualScreen(screenCssW) {
  // One CSS px of HTML ~ one CSS px on the tube, within sane bounds.
  const aspect = SCREEN.width / SCREEN.height;
  const w = Math.round(THREE.MathUtils.clamp(screenCssW * 1.02, 480, 900));
  const h = Math.round(w / aspect);
  const ctrlW = Math.round(THREE.MathUtils.clamp(w * 0.27, 168, 232));
  const termW = w - ctrlW;

  layout.screenPx = { w, h };
  layout.rects.term = { x: 0, y: 0, w: termW, h };
  layout.rects.ctrl = { x: termW, y: 0, w: ctrlW, h };
  layout.H.term = paneHomography(layout.rects.term, layout.screenPx, 0.18);
  layout.H.ctrl = paneHomography(layout.rects.ctrl, layout.screenPx, 0.18);

  const root = document.documentElement.style;
  root.setProperty('--screen-w', `${w}px`);
  root.setProperty('--screen-h', `${h}px`);
  root.setProperty('--term-w', `${termW}px`);
  root.setProperty('--ctrl-w', `${ctrlW}px`);

  screenMaterial.uniforms.uScreenPx.value.set(w, h);
  screenMaterial.uniforms.uSplit.value = termW;
}

// Device-pixel-accurate canvas size.
const observer = new ResizeObserver(([entry]) => {
  const dpc = entry.devicePixelContentBoxSize;
  // Prefer the exact device-pixel box; never go below CSS size x DPR (some
  // zoom / emulation paths report the CSS box there).
  let w = Math.max(dpc ? dpc[0].inlineSize : 0, Math.round(entry.contentRect.width * devicePixelRatio));
  let h = Math.max(dpc ? dpc[0].blockSize : 0, Math.round(entry.contentRect.height * devicePixelRatio));
  // Keep the GPU budget sane on very large displays (about 4K).
  const max = 3840 * 2160;
  if (w * h > max) {
    const s = Math.sqrt(max / (w * h));
    w = Math.round(w * s);
    h = Math.round(h * s);
  }
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  layout.cssW = canvas.clientWidth;
  layout.cssH = canvas.clientHeight;
  camera.aspect = layout.cssW / layout.cssH;
  camera.updateProjectionMatrix();
  lensPass.uniforms.uAspect.value = camera.aspect;
  sizeVirtualScreen(frameCamera());
  if (HTML_IN_CANVAS) canvas.requestPaint();
});
const supportsDPCB = typeof ResizeObserverEntry !== 'undefined' && 'devicePixelContentBoxSize' in ResizeObserverEntry.prototype;
observer.observe(canvas, supportsDPCB ? { box: 'device-pixel-content-box' } : {});

// ---------------------------------------------------------------------------
// Element geometry: pane CSS px -> canvas CSS px, through the dome fit
// ---------------------------------------------------------------------------
const _m = new THREE.Matrix4();
const _h = new THREE.Matrix4();
const _vp = new THREE.Matrix4();

function paneTransform(H) {
  _vp.set(
    layout.cssW / 2, 0, 0, layout.cssW / 2,
    0, -layout.cssH / 2, 0, layout.cssH / 2,
    0, 0, 1, 0,
    0, 0, 0, 1,
  );
  _h.set(
    H[0], H[1], 0, H[2],
    H[3], H[4], 0, H[5],
    0, 0, 1, 0,
    H[6], H[7], 0, H[8],
  );
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(screenMesh.matrixWorld)
    .multiply(_h)
    .premultiply(_vp);
  return _m;
}

// Flat quad: element CSS px (0..w, 0..h, y down) -> quad local metres.
function quadTransform(mesh, el) {
  const p = mesh.geometry.parameters;
  const w = el.offsetWidth || 1;
  const h = el.offsetHeight || 1;
  _h.set(
    p.width / w, 0, 0, -p.width / 2,
    0, -p.height / h, 0, p.height / 2,
    0, 0, 1, 0,
    0, 0, 0, 1,
  );
  _m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    .multiply(mesh.matrixWorld)
    .multiply(_h)
    .premultiply(_vp);
  return _m;
}

function applyGeometry(el, m) {
  if (HTML_IN_CANVAS) {
    canvas.updateElementGeometry(el, { canvasTransform: DOMMatrix.fromFloat64Array(Float64Array.from(m.elements)) });
  } else {
    el.style.transform = `matrix3d(${m.elements.join(',')})`;
  }
}

function syncElementGeometry() {
  if (!screenMesh) return;
  for (const [el, H] of [[paneTerm, layout.H.term], [paneCtrl, layout.H.ctrl]]) {
    applyGeometry(el, paneTransform(H));
  }
  for (const knob of Object.values(knobs)) {
    if (knob.quad) applyGeometry(knob.el, quadTransform(knob.quad, knob.el));
  }
}

// ---------------------------------------------------------------------------
// Knob animation, lamps and the audio-reactive distortion
// ---------------------------------------------------------------------------
const fx = { distort: 0, env: 0, lastTime: 0 };

const WAVE_N = 256;
const waveData = new Float32Array(WAVE_N);
const waveTarget = new Float32Array(WAVE_N);
const waveTexture = new THREE.DataTexture(waveData, WAVE_N, 1, THREE.RedFormat, THREE.FloatType);
waveTexture.wrapS = THREE.MirroredRepeatWrapping; // seamless as the read drifts
waveTexture.magFilter = THREE.LinearFilter;
waveTexture.minFilter = THREE.LinearFilter;
waveTexture.needsUpdate = true;
screenMaterial.uniforms.uWave.value = waveTexture;

function updateDevice(time) {
  const dt = Math.min(0.1, Math.max(0, time - fx.lastTime));
  fx.lastTime = time;

  const ease = (rate) => (motion() ? 1 - Math.exp(-dt * rate) : 1);

  // Knob pointers ease to their detent (instantly with reduced motion).
  const dKnob = knobs.distort;
  const rKnob = knobs.drone;
  if (dKnob.group) {
    const dTarget = distortAngle(dKnob.level);
    dKnob.angle += (dTarget - dKnob.angle) * ease(12);
    dKnob.group.rotation.z = dKnob.angle;
    const rTarget = rKnob.on ? 0 : Math.PI;
    rKnob.angle += (rTarget - rKnob.angle) * ease(9);
    rKnob.group.rotation.z = rKnob.angle;

    // Red lamp: nine brightness levels, dark at 0.
    const redTarget = dKnob.level / DISTORT_STEPS;
    dKnob.lit += (redTarget - dKnob.lit) * ease(14);
    const red = dKnob.lit > 0.001 ? 0.12 + 0.88 * dKnob.lit : 0;
    dKnob.lamp.material.emissiveIntensity = red * red * dKnob.lampGain * 1.6;
    dKnob.glow.intensity = red * 0.02;

    // Green lamp: lights as its pointer passes ~3 o'clock.
    rKnob.lit = THREE.MathUtils.smoothstep(Math.PI - rKnob.angle, Math.PI * 0.35, Math.PI * 0.85);
    rKnob.lamp.material.emissiveIntensity = rKnob.lit * rKnob.lampGain;
    rKnob.glow.intensity = rKnob.lit * 0.015;
  }

  // Distortion depth: mostly set by the knob level, with the drone's
  // loudness adding the last quarter. Level 9 is unreadable even in silence.
  const { level, low } = drone.read();
  const env = Math.min(1, level * 4 + low * 0.8);
  fx.env += (env - fx.env) * (1 - Math.exp(-dt * (env > fx.env ? 6 : 2)));
  const drive = (dKnob.level / DISTORT_STEPS) * (0.75 + 0.25 * fx.env);
  fx.distort += (drive - fx.distort) * (1 - Math.exp(-dt * 5));

  // Shape flash: full for most of its 0.6 s, with a short fade out.
  const age = performance.now() / 1000 - shapeFlash.start;
  const shapeAlpha = age < 0 || age > SHAPE_DURATION ? 0 : 1 - THREE.MathUtils.smoothstep(age, SHAPE_DURATION - 0.15, SHAPE_DURATION);
  screenMaterial.uniforms.uShape.value = shapeFlash.index;
  screenMaterial.uniforms.uShapeAlpha.value = shapeAlpha;

  // Waveform texture: the live, phase-locked drone waveform, or a slowly
  // drifting sum of sines when silent; eased over time so it evolves.
  if (fx.distort > 0.001) {
    if (!drone.waveform(waveTarget)) {
      for (let i = 0; i < WAVE_N; i++) {
        const x = i / WAVE_N;
        waveTarget[i] = 0.25 * (
          Math.sin(x * 6.283 * 2 + time * 0.7) +
          0.6 * Math.sin(x * 6.283 * 5 - time * 1.1) +
          0.3 * Math.sin(x * 6.283 * 11 + time * 0.4)
        );
      }
    }
    // Normalise the shape to full range; loudness drives depth (fx.distort)
    // instead, so quiet passages still show the waveform's form.
    let peak = 0;
    for (let i = 0; i < WAVE_N; i++) peak = Math.max(peak, Math.abs(waveTarget[i]));
    const norm = 1 / Math.max(peak, 0.02);
    const ease = 1 - Math.exp(-dt * 7);
    for (let i = 0; i < WAVE_N; i++) {
      const t = waveTarget[i] * norm;
      waveData[i] += (t - waveData[i]) * ease;
    }
    waveTexture.needsUpdate = true;
  }
  screenMaterial.uniforms.uDistort.value = fx.distort;
}

// ---------------------------------------------------------------------------
// Frame
// ---------------------------------------------------------------------------
const clockStart = performance.now();
let ready = false;

function updateCamera(time) {
  const dt = Math.min(0.1, Math.max(0, time - zoomState.lastTime));
  zoomState.lastTime = time;
  const targetZoom = zoomState.active ? 1 : 0;
  const zEase = motion() ? 1 - Math.exp(-dt * 7) : 1;
  zoomState.value += (targetZoom - zoomState.value) * zEase;
  const z = zoomState.value;

  const m = motion() ? 1 : 0;
  screenMesh.getWorldPosition(target);
  target.y -= 0.02 * (1 - z);
  const normalAz = m * 0.07 * Math.sin(time * 0.06);
  const normalEl = 0.15 + m * 0.025 * Math.sin(time * 0.045 + 1.3);
  const az = THREE.MathUtils.lerp(normalAz, device.rotation.y, z);
  const el = THREE.MathUtils.lerp(normalEl, 0.015, z);
  const dist = THREE.MathUtils.lerp(layout.dist, layout.zoomDist, z);
  camera.position.set(
    target.x + Math.sin(az) * dist,
    target.y + el * dist,
    target.z + Math.cos(az) * dist,
  );
  camera.lookAt(target);
  camera.updateMatrixWorld();
}

function renderFrame() {
  if (!ready) return;
  const time = (performance.now() - clockStart) / 1000;
  const m = motion() ? 1 : 0;
  screenMaterial.uniforms.uTime.value = time;
  screenMaterial.uniforms.uMotion.value = m;
  lensPass.uniforms.uTime.value = m ? time : 0;
  updateCamera(time);
  updateDevice(time);
  composer.render();
  syncElementGeometry();
}

if (HTML_IN_CANVAS) {
  canvas.onpaint = (event) => {
    const changed = Array.from(event.changedElements ?? []);
    let touched = false;
    for (const pane of panes) {
      const dirty = !pane.uploaded || changed.some((el) => pane.el === el || pane.el.contains(el));
      if (!dirty) continue;
      try {
        if (uploadPane(pane)) touched = true;
      } catch (err) {
        console.error('texElementSubImage2D copy failed:', err);
      }
    }
    if (touched) renderer.resetState(); // we bound textures behind three's back
    renderFrame();
  };
} else {
  // Fallback: lay the real HTML over the 3D screen with CSS 3D transforms.
  const overlay = document.createElement('div');
  overlay.className = 'html-overlay';
  overlay.append(paneTerm, paneCtrl, knobs.distort.el, knobs.drone.el);
  canvas.after(overlay);
  canvas.removeAttribute('content');
  const note = document.getElementById('support-note');
  note.textContent = 'This browser does not support HTML-in-Canvas yet, so the terminal is overlaid on the 3D screen without the glass warp. Use Chrome 157 or later for the full effect.';
  note.hidden = false;
}

function loop() {
  requestAnimationFrame(loop);
  if (HTML_IN_CANVAS) canvas.requestPaint();
  else renderFrame();
}

buildScene().then(() => {
  ready = true;
  document.documentElement.dataset.ready = 'true';
  if (HTML_IN_CANVAS) canvas.requestPaint();
  shell.boot();
}).catch((err) => {
  console.error(err);
});

requestAnimationFrame(loop);
