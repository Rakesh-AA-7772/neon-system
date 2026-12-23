import * as THREE from 'three';
import {
  CELESTIAL_BODIES, PLANETS, MOON, formatAU, formatAverageDistance
} from '../data/solar-system.js';
import { DEEP_SPACE_STOPS, HOMEWARD_STOP_IDS, MODEL_UNITS_PER_AU } from '../data/deep-space.js';
import { createDeepSpaceSystem } from './deep-space.js';
import { createMilkyWaySystem } from './milky-way.js';
import { clamp, MAX_ORBIT_AU, TWO_PI } from './math.js';

const GLOBAL_SPEED = 0.28;
const MAX_TRAIL_POINTS = 72;
const ORBIT_SEGMENTS = 144;
const FOCUS_CAMERA_FACTOR = 0.11;
const BACKGROUND_RADIUS = 1200;
const MIN_BACKGROUND_FAR = 1800;

function journeyCameraDistance(stop, zoom = 1) {
  const baseDistance = stop.cameraDistanceScene ?? (stop.cameraDistanceAU * MODEL_UNITS_PER_AU);
  return baseDistance / Math.sqrt(Math.max(0.5, zoom));
}

function journeyVisibleExtent(stop) {
  return stop.visibleExtentScene ?? (stop.visibleExtentAU * MODEL_UNITS_PER_AU);
}

function orbitalCoordinates(body, eccentricAnomaly, target = new THREE.Vector3()) {
  const semiMajor = body.distAU * MODEL_UNITS_PER_AU;
  const eccentricity = body.orbitalEccentricity || 0;
  const semiMinor = semiMajor * Math.sqrt(1 - eccentricity * eccentricity);
  const inclination = THREE.MathUtils.degToRad(body.orbitalInclinationDeg || 0);
  const x = semiMajor * (Math.cos(eccentricAnomaly) - eccentricity);
  const planeY = semiMinor * Math.sin(eccentricAnomaly);
  return target.set(x, planeY * Math.sin(inclination), planeY * Math.cos(inclination));
}

function eccentricAnomalyFromMean(meanAnomaly, eccentricity) {
  let estimate = eccentricity < 0.8 ? meanAnomaly : Math.PI;
  for (let iteration = 0; iteration < 6; iteration += 1) {
    const error = estimate - eccentricity * Math.sin(estimate) - meanAnomaly;
    estimate -= error / (1 - eccentricity * Math.cos(estimate));
  }
  return estimate;
}

function createGlowTexture() {
  const surface = document.createElement('canvas');
  surface.width = 128;
  surface.height = 128;
  const context = surface.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,250,220,0.94)');
  gradient.addColorStop(0.16, 'rgba(255,208,132,0.52)');
  gradient.addColorStop(0.44, 'rgba(255,132,64,0.16)');
  gradient.addColorStop(1, 'rgba(255,92,40,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}


const NEBULA_VERTEX_SHADER = `
varying vec3 vDirection;
void main() {
  vDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const NEBULA_FRAGMENT_SHADER = `
precision highp float;
varying vec3 vDirection;

uniform float uTime;
uniform float uScale;
uniform float uOpacity;
uniform vec3 uTint;
uniform vec3 uHighlight;
uniform vec3 uOffset;

float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float noise3(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float n000 = hash31(cell);
  float n100 = hash31(cell + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(cell + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(cell + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(cell + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(cell + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(cell + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(cell + vec3(1.0, 1.0, 1.0));
  float x00 = mix(n000, n100, f.x);
  float x10 = mix(n010, n110, f.x);
  float x01 = mix(n001, n101, f.x);
  float x11 = mix(n011, n111, f.x);
  return mix(mix(x00, x10, f.y), mix(x01, x11, f.y), f.z);
}

float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.52;
  for (int octave = 0; octave < 5; octave++) {
    value += noise3(p) * amplitude;
    p = p * 2.02 + vec3(17.17, 9.23, 13.87);
    amplitude *= 0.5;
  }
  return value;
}

void main() {
  vec3 direction = normalize(vDirection + uOffset * 0.0001);
  float time = uTime * 0.018;
  vec3 point = direction * uScale + uOffset;
  float warp = fbm(point * 0.72 + vec3(time * 0.65, -time * 0.42, time * 0.28));
  point += vec3(warp - 0.5, 0.5 - warp, warp - 0.5) * 1.55;
  float broad = fbm(point + vec3(time, -time * 0.68, time * 0.43));
  float detail = fbm(point * 2.18 + vec3(-time * 0.48, time * 0.72, time * 0.31));
  float density = smoothstep(0.39, 0.68, broad * 0.74 + detail * 0.26);
  float filaments = smoothstep(0.57, 0.82, detail) * density;
  float alpha = clamp((density * 0.68 + filaments * 0.32) * uOpacity, 0.0, 0.82);
  vec3 colour = mix(uTint, uHighlight, smoothstep(0.40, 0.78, detail));
  colour *= 0.70 + density * 0.68;
  gl_FragColor = vec4(colour, alpha);
}
`;

const ATMOSPHERE_VERTEX_SHADER = `
varying vec3 vNormalView;
varying vec3 vViewDirection;
void main() {
  vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vViewDirection = normalize(-viewPosition.xyz);
  gl_Position = projectionMatrix * viewPosition;
}
`;
const ATMOSPHERE_FRAGMENT_SHADER = `
precision highp float;
uniform vec3 uColor;
uniform float uOpacity;
varying vec3 vNormalView;
varying vec3 vViewDirection;
void main() {
  float facing = max(dot(normalize(vNormalView), normalize(vViewDirection)), 0.0);
  float rim = pow(1.0 - facing, 2.25);
  gl_FragColor = vec4(uColor, clamp(rim * uOpacity, 0.0, 0.55));
}
`;
const CLOUD_VERTEX_SHADER = `
varying vec3 vCloudDirection;
void main() {
  vCloudDirection = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const CLOUD_FRAGMENT_SHADER = `
precision highp float;
varying vec3 vCloudDirection;
uniform float uTime;
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 cell = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(hash31(cell), hash31(cell + vec3(1.0,0.0,0.0)), f.x);
  float b = mix(hash31(cell + vec3(0.0,1.0,0.0)), hash31(cell + vec3(1.0,1.0,0.0)), f.x);
  float c = mix(hash31(cell + vec3(0.0,0.0,1.0)), hash31(cell + vec3(1.0,0.0,1.0)), f.x);
  float d = mix(hash31(cell + vec3(0.0,1.0,1.0)), hash31(cell + vec3(1.0,1.0,1.0)), f.x);
  return mix(mix(a,b,f.y), mix(c,d,f.y), f.z);
}
float fbm(vec3 p) {
  float value = 0.0;
  float amplitude = 0.55;
  for (int i = 0; i < 4; i++) {
    value += noise3(p) * amplitude;
    p = p * 2.03 + vec3(11.7, 4.2, 8.9);
    amplitude *= 0.5;
  }
  return value;
}
void main() {
  vec3 p = normalize(vCloudDirection) * 5.4 + vec3(uTime * 0.014, 0.0, -uTime * 0.005);
  float broad = fbm(p);
  float detail = fbm(p * 1.85 + vec3(4.7, 9.1, 2.3));
  float cloud = smoothstep(0.49, 0.60, broad * 0.72 + detail * 0.28);
  gl_FragColor = vec4(vec3(0.91, 0.95, 1.0), cloud * 0.26);
}
`;
const SATURN_RING_VERTEX_SHADER = `
varying float vRingRadius;
void main() {
  vRingRadius = length(position.xy);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
const SATURN_RING_FRAGMENT_SHADER = `
precision highp float;
varying float vRingRadius;
void main() {
  float radial = clamp((vRingRadius - 1.24) / 0.92, 0.0, 1.0);
  float fineBands = 0.50 + 0.20 * sin(radial * 410.0) + 0.12 * sin(radial * 1040.0) + 0.06 * sin(radial * 2130.0);
  float broadBands = 0.78 + 0.22 * sin(radial * 48.0 + 0.7);
  float cassiniGap = 1.0 - 0.94 * (1.0 - smoothstep(0.004, 0.026, abs(radial - 0.66)));
  float innerGap = 1.0 - 0.68 * (1.0 - smoothstep(0.002, 0.012, abs(radial - 0.24)));
  float density = clamp(fineBands * broadBands * cassiniGap * innerGap, 0.06, 0.95);
  vec3 colour = mix(vec3(0.30, 0.25, 0.18), vec3(0.86, 0.76, 0.58), density);
  gl_FragColor = vec4(colour, mix(0.16, 0.86, density));
}
`;

function createProceduralNebulaShell({ radius, scale, opacity, tint, highlight, offset, drift, name, renderOrder, lowPowerDevice }) {
  const uniforms = {
    uTime: { value: 0 },
    uScale: { value: scale },
    uOpacity: { value: opacity },
    uTint: { value: new THREE.Color(tint) },
    uHighlight: { value: new THREE.Color(highlight) },
    uOffset: { value: new THREE.Vector3(...offset) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: NEBULA_VERTEX_SHADER,
    fragmentShader: NEBULA_FRAGMENT_SHADER,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    toneMapped: false
  });
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, lowPowerDevice ? 32 : 56, lowPowerDevice ? 20 : 36),
    material
  );
  mesh.name = name;
  mesh.userData.drift = drift;
  mesh.renderOrder = renderOrder;
  mesh.frustumCulled = false;
  return mesh;
}
function createStarSpriteTexture() {
  const surface = document.createElement('canvas');
  surface.width = 64;
  surface.height = 64;
  const context = surface.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.10, 'rgba(236,246,255,0.98)');
  gradient.addColorStop(0.28, 'rgba(135,190,255,0.42)');
  gradient.addColorStop(1, 'rgba(90,150,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);

  const texture = new THREE.CanvasTexture(surface);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

function createStarPositions(count, minRadius, maxRadius, seed) {
  const positions = new Float32Array(count * 3);
  let randomState = seed >>> 0;
  const random = () => {
    randomState = (randomState * 1664525 + 1013904223) >>> 0;
    return randomState / 0x100000000;
  };

  for (let index = 0; index < count; index += 1) {
    // Uniformly distribute directions over a sphere, then vary radial depth.
    const vertical = random() * 2 - 1;
    const azimuth = random() * TWO_PI;
    const radius = minRadius + random() * (maxRadius - minRadius);
    const planar = Math.sqrt(Math.max(0, 1 - vertical * vertical));
    positions[index * 3] = radius * planar * Math.cos(azimuth);
    positions[index * 3 + 1] = radius * vertical;
    positions[index * 3 + 2] = radius * planar * Math.sin(azimuth);
  }
  return positions;
}

function makeLabel(body) {
  const element = document.createElement('span');
  element.className = 'scene-label';
  const name = document.createElement('span');
  name.className = 'scene-label-name';
  name.textContent = body.name;
  element.appendChild(name);

  if (body.kind === 'planet' || body.kind === 'moon') {
    const distance = document.createElement('small');
    distance.className = 'scene-label-distance';
    distance.textContent = body.kind === 'moon' ? '384,400 km' : `${formatAU(body.distAU)} AU`;
    element.appendChild(distance);
  }
  element.hidden = true;
  return element;
}

function bodyDistanceLine(body) {
  if (body.kind === 'planet') {
    return `Average distance from Sun: ${formatAverageDistance(body)} (${formatAU(body.distAU)} AU)`;
  }
  if (body.kind === 'moon') return `Average distance from Earth: ${formatAverageDistance(body)}`;
  return 'The Sun is at the center of the Solar System.';
}

/**
 * Three.js renderer with linear AU-scaled orbits.
 * Shares sphere geometry, avoids shadows/post-processing, builds orbit buffers
 * once, and scales detail/resolution/frame rate down in Performance Mode.
 */
export function createSolarSystemRenderer({
  canvas, tooltip, onSelect, onZoomChange, onExploreChange, onJourneyChange
}) {
  const host = canvas.parentElement;
  const hardwareThreads = navigator.hardwareConcurrency || 4;
  const smallScreen = window.matchMedia?.('(max-width: 820px)').matches ?? false;
  const lowPowerDevice = hardwareThreads <= 4 || smallScreen;

  const renderer = new THREE.WebGLRenderer({
    canvas, alpha: false, antialias: !lowPowerDevice,
    powerPreference: lowPowerDevice ? 'low-power' : 'default',
    stencil: false, depth: true
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = false;
  renderer.setClearColor(0x050711, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050711);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, MIN_BACKGROUND_FAR);
  const systemRoot = new THREE.Group();
  systemRoot.rotation.order = 'YXZ';
  scene.add(systemRoot);
  const deepSpaceSystem = createDeepSpaceSystem({ lowPowerDevice });
  systemRoot.add(deepSpaceSystem.root);
  const milkyWaySystem = createMilkyWaySystem({ lowPowerDevice });
  scene.add(milkyWaySystem.root);

  const state = {
    running: true, timeScale: 1, zoom: 1, targetZoom: 1,
    yaw: -0.12, pitch: -0.30, targetYaw: -0.12, targetPitch: -0.30,
    centerOn: 'sun', showOrbits: true, showTrails: false, showGridLines: true,
    showLabels: true, performanceMode: false, explorationId: null, viewMode: 'full',
    exploreYaw: 0, targetExploreYaw: 0,
    explorePitch: 0.28, targetExplorePitch: 0.28,
    exploreZoom: 1, targetExploreZoom: 1,
    journeyStopId: null, journeyZoom: 1, targetJourneyZoom: 1,
    journeyYaw: 0, targetJourneyYaw: 0,
    journeyPitch: Math.atan(0.38), targetJourneyPitch: Math.atan(0.38),
    journeyReturning: false, homewardJourney: false, homewardStopIndex: 0
  };
  let savedOverview = null;

  const angles = Object.fromEntries(CELESTIAL_BODIES.map((body) => [body.id, Math.random() * TWO_PI]));
  const bodyGroups = new Map();
  const bodyMeshes = new Map();
  const bodyMaterials = new Map();
  const textures = new Map();
  const skyRoot = new THREE.Group();
  skyRoot.name = 'Camera-responsive deep-space environment';
  skyRoot.rotation.order = 'YXZ';
  scene.add(skyRoot);
  scene.background = new THREE.Color(0x02040b);

  // GPU-shaded animated nebula shells. Their different radii create
  // camera-movement parallax without using a flat background image.
  const nebulaLayers = [];
  const outerNebula = createProceduralNebulaShell({
    radius: 620, scale: 2.7, opacity: 0.78,
    tint: 0x172d78, highlight: 0x6546a8,
    offset: [2.1, 0.7, 3.4], drift: 0.00020,
    name: 'Outer procedural violet nebula', renderOrder: -20, lowPowerDevice
  });
  const innerNebula = createProceduralNebulaShell({
    radius: 310, scale: 4.1, opacity: 0.64,
    tint: 0x075b78, highlight: 0x4b3d9c,
    offset: [7.2, 1.8, 4.6], drift: -0.00034,
    name: 'Inner procedural cyan nebula', renderOrder: -10, lowPowerDevice
  });
  skyRoot.add(outerNebula, innerNebula);
  nebulaLayers.push(outerNebula, innerNebula);

  const starSpriteTexture = createStarSpriteTexture();
  textures.set('star-sprite', starSpriteTexture);
  const sphereMeshes = [];
  const atmosphereMeshes = [];
  let earthCloudLayer = null;
  const interactiveMeshes = [];
  const labelElements = new Map();
  const labelPositions = new Map();
  const trails = new Map();
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const worldPoint = new THREE.Vector3();
  const focusPoint = new THREE.Vector3();

  let sphereGeometry = new THREE.SphereGeometry(1, lowPowerDevice ? 32 : 48, lowPowerDevice ? 22 : 32);
  let starField = null;
  let width = 1, height = 1;
  let baseCameraDistance = 100, currentCameraDistance = 100, targetCameraDistance = 100;
  let frameCount = 0, previousFrameTime = performance.now(), lastTrailTime = 0;
  let dragging = false, pointerStart = null, pointerMoved = false, suppressClick = false, suppressClickUntil = 0;
  const activePointers = new Map();
  let pinchDistance = 0;
  let pinchGesture = false;
  let destroyed = false;

  scene.add(new THREE.HemisphereLight(0xb5c5ef, 0x111629, 0.48));
  const fillLight = new THREE.DirectionalLight(0x9eb7ff, 0.16);
  fillLight.position.set(-18, 24, 32);
  scene.add(fillLight);
  const sunlight = new THREE.PointLight(0xffe0b3, 96, 0, 2);
  systemRoot.add(sunlight);

  const textureLoader = new THREE.TextureLoader();
  const anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), lowPowerDevice ? 2 : 4);

  function loadTexture(body) {
    const texture = textureLoader.load(
      body.texture,
      undefined,
      undefined,
      () => {
        console.warn(`Texture could not be loaded: ${body.texture}`);
        const material = bodyMaterials.get(body.id);
        if (material) {
          material.map = null;
          material.color.set(body.color);
          material.needsUpdate = true;
        }
      }
    );
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    textures.set(body.id, texture);
    return texture;
  }

  function addAtmosphere(body, parent) {
    if (!body.atmosphereColor) return;
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(body.atmosphereColor) },
        uOpacity: { value: body.atmosphereOpacity || 0.14 }
      },
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      transparent: true, blending: THREE.AdditiveBlending,
      side: THREE.FrontSide, depthWrite: false, toneMapped: false
    });
    const shell = new THREE.Mesh(sphereGeometry, material);
    shell.scale.setScalar(1.075);
    shell.renderOrder = 2;
    shell.name = `${body.name} limb atmosphere`;
    parent.add(shell);
    sphereMeshes.push(shell);
    atmosphereMeshes.push(shell);
  }
  function addEarthCloudLayer(mesh) {
    const material = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: CLOUD_VERTEX_SHADER,
      fragmentShader: CLOUD_FRAGMENT_SHADER,
      transparent: true, depthWrite: false,
      side: THREE.FrontSide, toneMapped: false
    });
    earthCloudLayer = new THREE.Mesh(sphereGeometry, material);
    earthCloudLayer.scale.setScalar(1.014);
    earthCloudLayer.renderOrder = 1;
    earthCloudLayer.name = 'Animated procedural Earth cloud layer';
    mesh.add(earthCloudLayer);
    sphereMeshes.push(earthCloudLayer);
  }

  function addJupiterDetails(mesh) {
    const bandMaterial = new THREE.MeshBasicMaterial({
      color: 0xe4c5a0, transparent: true, opacity: 0.30,
      depthWrite: false, toneMapped: false
    });
    for (const radius of [0.986, 0.994]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.006, 5, 72), bandMaterial);
      band.rotation.x = Math.PI / 2;
      band.renderOrder = 3;
      mesh.add(band);
    }
    const storm = new THREE.Mesh(
      new THREE.SphereGeometry(0.105, 14, 10),
      new THREE.MeshBasicMaterial({
        color: 0xb65d43, transparent: true, opacity: 0.86, toneMapped: false
      })
    );
    storm.position.set(0.34, 0.15, 0.918);
    storm.scale.set(1.35, 0.58, 0.24);
    storm.renderOrder = 4;
    storm.name = 'Great Red Spot detail';
    mesh.add(storm);
  }

  function addMarsPolarCap(mesh) {
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.10, 12, 8),
      new THREE.MeshBasicMaterial({
        color: 0xf2e7dd, transparent: true, opacity: 0.58, toneMapped: false
      })
    );
    cap.position.set(0, 0.955, 0);
    cap.scale.set(0.82, 0.22, 0.82);
    cap.renderOrder = 4;
    cap.name = 'Mars polar cap detail';
    mesh.add(cap);
  }

  function addBody(body) {
    const group = new THREE.Group();
    group.name = `${body.name} group`;
    group.userData.bodyId = body.id;
    group.rotation.z = THREE.MathUtils.degToRad(body.axialTiltDeg || 0);

    const texture = loadTexture(body);
    const material = body.kind === 'star'
      ? new THREE.MeshBasicMaterial({ map: texture, color: 0xffffff, toneMapped: false })
      : new THREE.MeshStandardMaterial({
          map: texture, color: 0xffffff,
          roughness: body.kind === 'moon' ? 1 : 0.93, metalness: 0.005
        });
    bodyMaterials.set(body.id, material);

    const mesh = new THREE.Mesh(sphereGeometry, material);
    mesh.name = body.name;
    mesh.userData.bodyId = body.id;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    group.add(mesh);

    group.scale.setScalar(body.visualRadius || 0.1);
    systemRoot.add(group);
    bodyGroups.set(body.id, group);
    bodyMeshes.set(body.id, mesh);
    sphereMeshes.push(mesh);
    interactiveMeshes.push(mesh);

    if (body.id === 'saturn') {
      const ringMaterial = new THREE.ShaderMaterial({
        vertexShader: SATURN_RING_VERTEX_SHADER,
        fragmentShader: SATURN_RING_FRAGMENT_SHADER,
        transparent: true, side: THREE.DoubleSide,
        depthWrite: false, toneMapped: false
      });
      const rings = new THREE.Mesh(
        new THREE.RingGeometry(1.24, 2.16, lowPowerDevice ? 128 : 192),
        ringMaterial
      );
      rings.rotation.x = -Math.PI / 2;
      rings.position.y = 0.006;
      rings.renderOrder = 2;
      rings.name = 'Saturn rings';
      group.add(rings);
    }
    if (body.id === 'jupiter') addJupiterDetails(mesh);
    if (body.id === 'mars') addMarsPolarCap(mesh);
    if (body.id === 'earth') addEarthCloudLayer(mesh);
    addAtmosphere(body, mesh);
  }

  for (const body of CELESTIAL_BODIES) addBody(body);

  const glowTexture = createGlowTexture();
  textures.set('sun-glow', glowTexture);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture, color: 0xffd7a6, transparent: true, opacity: 0.60,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false
  }));
  // Keep the corona close to the Sun instead of washing across the inner orbits.
  sunGlow.scale.set(0.30, 0.30, 1);
  sunGlow.renderOrder = 3;
  systemRoot.add(sunGlow);

  const orbitMaterial = new THREE.LineBasicMaterial({
    color: 0x9fb9f5, transparent: true, opacity: 0.27, depthWrite: false
  });
  const orbitLines = [];
  for (const body of PLANETS) {
    if (body.kind === 'star') continue;
    const positions = new Float32Array(ORBIT_SEGMENTS * 3);
    for (let index = 0; index < ORBIT_SEGMENTS; index += 1) {
      const point = orbitalCoordinates(body, (index / ORBIT_SEGMENTS) * TWO_PI);
      positions[index * 3] = point.x;
      positions[index * 3 + 1] = point.y;
      positions[index * 3 + 2] = point.z;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const line = new THREE.LineLoop(geometry, orbitMaterial);
    line.name = `${body.name} orbit (${formatAU(body.distAU)} AU)`;
    line.userData.bodyId = body.id;
    line.frustumCulled = false;
    systemRoot.add(line);
    orbitLines.push(line);
  }

  const trailMaterial = new THREE.LineBasicMaterial({
    color: 0xaec9ff, transparent: true, opacity: 0.24, depthWrite: false
  });
  for (const body of CELESTIAL_BODIES) {
    if (body.kind === 'star') continue;
    const geometry = new THREE.BufferGeometry();
    const attribute = new THREE.BufferAttribute(new Float32Array(MAX_TRAIL_POINTS * 3), 3);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', attribute);
    geometry.setDrawRange(0, 0);
    const line = new THREE.Line(geometry, trailMaterial);
    line.name = `${body.name} trail`;
    line.frustumCulled = false;
    line.visible = false;
    systemRoot.add(line);
    trails.set(body.id, { points: [], geometry, attribute, line });
  }

  const labelsLayer = document.createElement('div');
  labelsLayer.className = 'scene-labels';
  labelsLayer.setAttribute('aria-hidden', 'true');
  host.appendChild(labelsLayer);
  for (const body of CELESTIAL_BODIES) {
    const label = makeLabel(body);
    labelsLayer.appendChild(label);
    labelElements.set(body.id, label);
  }

  const defaultStarCount = lowPowerDevice ? 360 : 760;

  function buildStarField(count) {
    if (starField) {
      skyRoot.remove(starField);
      starField.traverse((object) => {
        object.geometry?.dispose();
        if (Array.isArray(object.material)) {
          object.material.forEach((material) => material.dispose());
        } else {
          object.material?.dispose();
        }
      });
    }

    const layers = [
      {
        fraction: 0.36, minRadius: 118, maxRadius: 178,
        size: lowPowerDevice ? 3.8 : 4.4, color: 0xb6d4ff,
        opacity: 0.96, seed: 0x1a2b3c, drift: 0.0038,
        name: 'Foreground parallax stars'
      },
      {
        fraction: 0.34, minRadius: 205, maxRadius: 315,
        size: lowPowerDevice ? 3.0 : 3.6, color: 0xe7edff,
        opacity: 0.84, seed: 0x4d5e6f, drift: 0.0021,
        name: 'Mid-distance star layer'
      },
      {
        fraction: 0.30, minRadius: 350, maxRadius: 520,
        size: lowPowerDevice ? 2.5 : 3.0, color: 0x91dfff,
        opacity: 0.76, seed: 0x7a8b9c, drift: 0.0010,
        name: 'Far star layer'
      }
    ];

    starField = new THREE.Group();
    starField.name = 'Three-dimensional layered star field';
    starField.frustumCulled = false;

    let allocated = 0;
    layers.forEach((layer, index) => {
      const layerCount = index === layers.length - 1
        ? count - allocated
        : Math.max(1, Math.round(count * layer.fraction));
      allocated += layerCount;

      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(
          createStarPositions(layerCount, layer.minRadius, layer.maxRadius, layer.seed),
          3
        )
      );

      const material = new THREE.PointsMaterial({
        map: starSpriteTexture,
        color: layer.color,
        size: layer.size,
        transparent: true,
        opacity: layer.opacity,
        alphaTest: 0.015,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
        depthWrite: false,
        toneMapped: false
      });

      const points = new THREE.Points(geometry, material);
      points.name = layer.name;
      points.userData.drift = layer.drift;
      points.frustumCulled = false;
      starField.add(points);
    });

    skyRoot.add(starField);
  }
  buildStarField(defaultStarCount);

  function getBaseCameraDistance() {
    const aspect = width / Math.max(1, height);
    const framedPlanets = PLANETS.filter((body) =>
      body.kind === 'planet' && (state.viewMode !== 'inner' || body.distAU <= 2)
    );
    const furthestAphelionAU = state.viewMode === 'extended'
      ? 55
      : Math.max(...framedPlanets.map((body) =>
        body.distAU * (1 + (body.orbitalEccentricity || 0))
      ));
    const limitingHalfFov = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))
      * Math.min(1, aspect);
    const padding = state.viewMode === 'inner' ? 1.12 : state.viewMode === 'extended' ? 1.14 : 1.10;
    const fitDistance = (furthestAphelionAU * MODEL_UNITS_PER_AU * padding)
      / Math.max(0.05, limitingHalfFov);
    // Tighter inner framing uses more of the canvas without changing AU coordinates.
    return Math.max(state.viewMode === 'inner' ? 6.25 : state.viewMode === 'extended' ? 78 : 40, fitDistance);
  }

  function getFocusCameraDistance(bodyId) {
    if (bodyId === 'sun') return baseCameraDistance;
    const body = CELESTIAL_BODIES.find((candidate) => candidate.id === bodyId);
    const bodyClearance = (body?.visualRadius || 0.1) * 18;
    const contextualDistance = Math.min(baseCameraDistance * FOCUS_CAMERA_FACTOR, 6.2);
    return Math.min(baseCameraDistance, Math.max(contextualDistance, bodyClearance));
  }

  function resize() {
    if (destroyed) return;
    const rect = host.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // Frame complete planetary ellipses through Neptune's aphelion; the inner view
    // keeps the same AU scale and simply frames Mercury through Mars.
    baseCameraDistance = getBaseCameraDistance();
    const activeJourneyStop = DEEP_SPACE_STOPS.find((stop) => stop.id === state.journeyStopId);
    if (activeJourneyStop || state.journeyReturning) {
      const destinationDistance = activeJourneyStop
        ? journeyCameraDistance(activeJourneyStop, state.journeyZoom)
        : currentCameraDistance;
      const extentDistance = activeJourneyStop ? journeyVisibleExtent(activeJourneyStop) : 0;
      camera.near = Math.max(0.05, Math.min(destinationDistance, currentCameraDistance) * 0.00001);
      camera.far = Math.max(MIN_BACKGROUND_FAR, (destinationDistance + extentDistance) * 1.7, currentCameraDistance * 1.7);
      targetCameraDistance = activeJourneyStop
        ? destinationDistance
        : getFocusCameraDistance(state.centerOn);
    } else {
      camera.near = 0.1;
      camera.far = Math.max(MIN_BACKGROUND_FAR, baseCameraDistance + MAX_ORBIT_AU * MODEL_UNITS_PER_AU * 10 + 120, currentCameraDistance * 1.25);
      targetCameraDistance = state.explorationId
        ? getExplorationCameraDistance(state.explorationId) / Math.sqrt(state.exploreZoom)
        : getFocusCameraDistance(state.centerOn);
    }
    camera.updateProjectionMatrix();
    const pixelRatio = state.performanceMode
      ? 1
      : Math.min(window.devicePixelRatio || 1, lowPowerDevice ? 1.25 : 1.5);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  function getExplorationCameraDistance(bodyId) {
    const body = CELESTIAL_BODIES.find((candidate) => candidate.id === bodyId);
    return clamp((body?.visualRadius || 0.1) * 7.8, 0.62, 12);
  }

  function bodyWorldPosition(id, target = new THREE.Vector3()) {
    const group = bodyGroups.get(id);
    return group ? target.copy(group.position) : target.set(0, 0, 0);
  }

  function updateBodyPositions(deltaTime) {
    for (const body of PLANETS) {
      const group = bodyGroups.get(body.id);
      const mesh = bodyMeshes.get(body.id);
      if (body.kind === 'star') group.position.set(0, 0, 0);
      else orbitalCoordinates(body, eccentricAnomalyFromMean(angles[body.id], body.orbitalEccentricity || 0), group.position);

      if (body.rotationPeriodHours) {
        const direction = Math.sign(body.rotationPeriodHours);
        const spin = 0.075 * (24 / Math.abs(body.rotationPeriodHours)) * direction;
        mesh.rotation.y += deltaTime * spin;
      }
    }

    const earthPosition = bodyGroups.get('earth').position;
    const moonGroup = bodyGroups.get(MOON.id);
    const moonRadius = MOON.visualOrbitRadius || 0.42;
    moonGroup.position.set(
      earthPosition.x + Math.cos(angles.moon) * moonRadius,
      earthPosition.y + Math.sin(angles.moon) * moonRadius * 0.08,
      earthPosition.z + Math.sin(angles.moon) * moonRadius
    );
    const moonPeriod = Math.abs(MOON.rotationPeriodHours || 655.7);
    bodyMeshes.get(MOON.id).rotation.y += deltaTime * 0.075 * (24 / moonPeriod);
  }

  function updateCamera(deltaTime) {
    const easing = 1 - Math.exp(-deltaTime * 3.3);
    state.exploreYaw += (state.targetExploreYaw - state.exploreYaw) * easing;
    state.explorePitch += (state.targetExplorePitch - state.explorePitch) * easing;
    state.exploreZoom += (state.targetExploreZoom - state.exploreZoom) * (1 - Math.exp(-deltaTime * 7));
    state.journeyZoom += (state.targetJourneyZoom - state.journeyZoom) * (1 - Math.exp(-deltaTime * 6));
    state.journeyYaw += (state.targetJourneyYaw - state.journeyYaw) * easing;
    state.journeyPitch += (state.targetJourneyPitch - state.journeyPitch) * easing;
    const journeyStop = DEEP_SPACE_STOPS.find((stop) => stop.id === state.journeyStopId);
    const destination = journeyStop
      ? journeyCameraDistance(journeyStop, state.journeyZoom)
      : state.explorationId
        ? getExplorationCameraDistance(state.explorationId) / Math.sqrt(state.exploreZoom)
        : targetCameraDistance;
    currentCameraDistance += (destination - currentCameraDistance) * easing;
    if (state.explorationId) {
      const pitch = state.explorePitch;
      const distance = currentCameraDistance;
      camera.position.set(
        Math.sin(state.exploreYaw) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(state.exploreYaw) * Math.cos(pitch) * distance
      );
    } else if (journeyStop) {
      const pitch = state.journeyPitch;
      const distance = currentCameraDistance;
      camera.position.set(
        Math.sin(state.journeyYaw) * Math.cos(pitch) * distance,
        Math.sin(pitch) * distance,
        Math.cos(state.journeyYaw) * Math.cos(pitch) * distance
      );
    } else {
      camera.position.set(0, currentCameraDistance * 0.38, currentCameraDistance);
    }
    camera.lookAt(0, 0, 0);
  }

    function updateSystemTransform(deltaTime) {
    const journeyStop = DEEP_SPACE_STOPS.find((stop) => stop.id === state.journeyStopId);
    const galacticFrame = journeyStop?.coordinateSystem === 'galactic';
    // Keep the galactic model in its own normalized frame; never multiply its
    // light-year-scale geometry by the Solar System's AU conversion.
    systemRoot.visible = !galacticFrame;
    milkyWaySystem.root.visible = galacticFrame;

    // Dragging rotates the complete view, not only the planets.
    skyRoot.rotation.y = state.yaw;
    skyRoot.rotation.x = state.pitch;
    const easing = 1 - Math.exp(-deltaTime * 8.5);

    if (galacticFrame) {
      milkyWaySystem.root.scale.setScalar(1);
      focusPoint.set(
        journeyStop.focusScene[0],
        journeyStop.focusScene[1],
        journeyStop.focusScene[2]
      ).negate();
      milkyWaySystem.root.position.lerp(focusPoint, easing);
      return;
    }

    systemRoot.rotation.y = state.yaw;
    systemRoot.rotation.x = state.pitch;
    if (journeyStop) {
      systemRoot.scale.setScalar(1);
      focusPoint.set(
        journeyStop.focusAU[0] * MODEL_UNITS_PER_AU,
        journeyStop.focusAU[1] * MODEL_UNITS_PER_AU,
        journeyStop.focusAU[2] * MODEL_UNITS_PER_AU
      );
    } else {
      systemRoot.scale.setScalar(state.zoom);
      bodyWorldPosition(state.centerOn, focusPoint);
      focusPoint.multiplyScalar(state.zoom);
    }
    focusPoint.applyEuler(systemRoot.rotation).negate();
    systemRoot.position.lerp(focusPoint, easing);
  }

  function setTooltip(bodyId, clientX, clientY) {
    if (!tooltip) return;
    if (!bodyId) {
      tooltip.hidden = true;
      tooltip.style.display = 'none';
      return;
    }
    const body = CELESTIAL_BODIES.find((candidate) => candidate.id === bodyId);
    if (!body) return;
    const rect = host.getBoundingClientRect();
    const x = clamp(clientX - rect.left + 15, 8, Math.max(8, width - 300));
    const y = clamp(clientY - rect.top - 12, 8, Math.max(8, height - 100));
    tooltip.textContent = `${body.name}\n${body.description}\n${bodyDistanceLine(body)}`;
    tooltip.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    tooltip.hidden = false;
    tooltip.style.display = 'block';
  }

  function pickBody(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    pointerNdc.set(
      ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
      -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1
    );
    raycaster.setFromCamera(pointerNdc, camera);
    const intersections = raycaster.intersectObjects(interactiveMeshes, false);
    return intersections.length ? intersections[0].object.userData.bodyId : null;
  }

  function updateLabels() {
    labelsLayer.hidden = !state.showLabels;
    if (!state.showLabels || state.journeyStopId) {
      for (const label of labelElements.values()) label.hidden = true;
      labelPositions.clear();
      return;
    }
    labelPositions.clear();
    for (const body of CELESTIAL_BODIES) {
      const group = bodyGroups.get(body.id);
      const label = labelElements.get(body.id);
      if (!group || !label) continue;
      if (state.explorationId && body.id !== state.explorationId) {
        label.hidden = true;
        continue;
      }
      group.getWorldPosition(worldPoint);
      worldPoint.project(camera);
      const visible = worldPoint.z >= -1 && worldPoint.z <= 1 &&
        worldPoint.x > -1.08 && worldPoint.x < 1.08 &&
        worldPoint.y > -1.08 && worldPoint.y < 1.08;
      label.hidden = !visible;
      if (!visible) continue;
      const x = (worldPoint.x * 0.5 + 0.5) * width;
      const y = (-worldPoint.y * 0.5 + 0.5) * height;
      label.style.left = `${x.toFixed(1)}px`;
      label.style.top = `${y.toFixed(1)}px`;
      labelPositions.set(body.id, {
        x, y,
        text: body.kind === 'planet'
          ? `${body.name} · ${formatAU(body.distAU)} AU`
          : body.kind === 'moon' ? `${body.name} · 384,400 km` : body.name
      });
    }
  }

  function clearTrails() {
    for (const trail of trails.values()) {
      trail.points.length = 0;
      trail.geometry.setDrawRange(0, 0);
      trail.line.visible = false;
    }
  }

  function updateTrails(now) {
    if (state.explorationId || state.journeyStopId || !state.showTrails || now - lastTrailTime < (state.performanceMode ? 150 : 90)) return;
    lastTrailTime = now;
    for (const [id, trail] of trails) {
      const group = bodyGroups.get(id);
      if (!group) continue;
      const point = group.position;
      const previous = trail.points[trail.points.length - 1];
      if (previous && previous.distanceToSquared(point) < 0.00015) continue;
      trail.points.push(point.clone());
      if (trail.points.length > MAX_TRAIL_POINTS) trail.points.shift();
      const array = trail.attribute.array;
      for (let index = 0; index < trail.points.length; index += 1) {
        const value = trail.points[index];
        array[index * 3] = value.x;
        array[index * 3 + 1] = value.y;
        array[index * 3 + 2] = value.z;
      }
      trail.attribute.needsUpdate = true;
      trail.geometry.setDrawRange(0, trail.points.length);
      trail.line.visible = trail.points.length > 1;
    }
  }

  function changePerformanceMode(enabled) {
    const nextGeometry = new THREE.SphereGeometry(
      1, enabled ? 20 : (lowPowerDevice ? 32 : 48),
      enabled ? 14 : (lowPowerDevice ? 22 : 32)
    );
    for (const mesh of sphereMeshes) mesh.geometry = nextGeometry;
    sphereGeometry.dispose();
    sphereGeometry = nextGeometry;
    for (const atmosphere of atmosphereMeshes) atmosphere.visible = !enabled;
    buildStarField(enabled ? 140 : defaultStarCount);
    if (enabled) clearTrails();
    resize();
  }

  function animate(now) {
    if (destroyed) return;
    if (document.hidden) {
      previousFrameTime = now;
      return;
    }
    if (state.performanceMode && now - previousFrameTime < 1000 / 30) return;

    const deltaTime = Math.min(0.05, Math.max(0, (now - previousFrameTime) / 1000));
    previousFrameTime = now;
    frameCount += 1;
    const motionDelta = state.running ? deltaTime * state.timeScale : 0;
    const easing = 1 - Math.exp(-deltaTime * 7.5);

    state.yaw += (state.targetYaw - state.yaw) * easing;
    state.pitch += (state.targetPitch - state.pitch) * easing;
    state.zoom += (state.targetZoom - state.zoom) * (1 - Math.exp(-deltaTime * 8));

    for (const body of CELESTIAL_BODIES) {
      if (body.kind !== 'star' && body.orbitalPeriodDays) {
        const relativeSpeed = 365.256 / body.orbitalPeriodDays;
        angles[body.id] += relativeSpeed * GLOBAL_SPEED * motionDelta;
      }
    }

    updateBodyPositions(motionDelta);
    updateSystemTransform(deltaTime);
    updateCamera(deltaTime);
    if (state.journeyStopId) {
      const adaptiveNear = Math.max(0.05, currentCameraDistance * 0.001);
      if (Math.abs(adaptiveNear - camera.near) > Math.max(0.02, camera.near * 0.06)) {
        camera.near = adaptiveNear;
        camera.updateProjectionMatrix();
      }
    }
    skyRoot.position.copy(camera.position);
    deepSpaceSystem.update(deltaTime);
    milkyWaySystem.update(deltaTime);
    if (state.journeyReturning && currentCameraDistance <= targetCameraDistance * 1.10) {
      state.journeyReturning = false;
      resize();
    }
    // Keep the deep-space environment gently alive even when orbital motion is paused.
    for (const layer of nebulaLayers) {
      layer.material.uniforms.uTime.value += deltaTime;
      const drift = layer.userData.drift || 0;
      layer.rotation.y += deltaTime * drift;
      layer.rotation.x += deltaTime * drift * 0.28;
    }
    if (earthCloudLayer) {
      earthCloudLayer.material.uniforms.uTime.value += deltaTime;
      earthCloudLayer.rotation.y += deltaTime * 0.0018;
    }
    if (starField) {
      for (const layer of starField.children) {
        const drift = layer.userData.drift || 0;
        layer.rotation.y += deltaTime * drift;
        layer.rotation.x += deltaTime * drift * 0.22;
      }
    }
    updateTrails(now);
    if (frameCount % (state.performanceMode ? 3 : 2) === 0) updateLabels();
    renderer.render(scene, camera);
  }

  function getTouchPointers() {
    return [...activePointers.values()].filter((pointer) => pointer.pointerType === 'touch');
  }

  function applyGestureZoom(factor) {
    if (!Number.isFinite(factor) || factor <= 0) return;
    if (state.journeyStopId) {
      applyJourneyZoom(factor);
    } else if (state.explorationId) {
      state.targetExploreZoom = clamp(state.targetExploreZoom * factor, 0.5, 10);
      onZoomChange?.(state.targetExploreZoom);
    } else {
      state.targetZoom = clamp(state.targetZoom * factor, 0.5, 10);
      onZoomChange?.(state.targetZoom);
    }
  }

  function getPinchDistance(points) {
    if (points.length < 2) return 0;
    return Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y);
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return;
    activePointers.set(event.pointerId, {
      x: event.clientX, y: event.clientY, pointerType: event.pointerType
    });
    canvas.setPointerCapture?.(event.pointerId);

    const touches = getTouchPointers();
    if (touches.length >= 2) {
      dragging = false;
      pointerStart = null;
      pinchDistance = getPinchDistance(touches);
      pinchGesture = true;
      pointerMoved = true;
      return;
    }

    dragging = true;
    pointerMoved = false;
    pinchGesture = false;
    pointerStart = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY };
    canvas.style.cursor = 'grabbing';
  }

  function onPointerMove(event) {
    const active = activePointers.get(event.pointerId);
    if (active) {
      active.x = event.clientX;
      active.y = event.clientY;
    }

    const touches = getTouchPointers();
    if (event.pointerType === 'touch' && touches.length >= 2) {
      const nextDistance = getPinchDistance(touches);
      if (pinchDistance > 0 && nextDistance > 0) {
        applyGestureZoom(nextDistance / pinchDistance);
      }
      pinchDistance = nextDistance;
      pinchGesture = true;
      pointerMoved = true;
      suppressClick = true;
      return;
    }

    if (dragging && pointerStart && (event.pointerType !== 'touch' || touches.length === 1)) {
      const dx = event.clientX - pointerStart.lastX;
      const dy = event.clientY - pointerStart.lastY;
      if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 4) pointerMoved = true;
      if (state.journeyStopId) {
        state.targetJourneyYaw += dx * 0.0048;
        state.targetJourneyPitch = clamp(state.targetJourneyPitch + dy * 0.0048, -Math.PI / 2 + 0.12, Math.PI / 2 - 0.12);
      } else if (state.explorationId) {
        state.targetExploreYaw += dx * 0.0048;
        state.targetExplorePitch = clamp(state.targetExplorePitch + dy * 0.0048, -Math.PI / 2 + 0.12, Math.PI / 2 - 0.12);
      } else {
        state.targetYaw += dx * 0.0048;
        state.targetPitch = clamp(state.targetPitch + dy * 0.0048, -Math.PI / 2 + 0.12, Math.PI / 2 - 0.12);
      }
      pointerStart.lastX = event.clientX;
      pointerStart.lastY = event.clientY;
      return;
    }
    if (event.pointerType !== 'touch') {
      const bodyId = pickBody(event.clientX, event.clientY);
      canvas.style.cursor = bodyId ? 'pointer' : 'grab';
      setTooltip(bodyId, event.clientX, event.clientY);
    }
  }

  function finishPointer(event) {
    if (event?.pointerId !== undefined) activePointers.delete(event.pointerId);
    const touches = getTouchPointers();
    if (touches.length >= 2) {
      pinchDistance = getPinchDistance(touches);
      dragging = false;
      pointerStart = null;
      return;
    }
    if (pinchGesture) {
      dragging = false;
      pointerStart = null;
      pinchDistance = 0;
      suppressClick = true;
      suppressClickUntil = performance.now() + 450;
    } else if (dragging) {
      dragging = false;
      suppressClick = pointerMoved;
      pointerStart = null;
    }
    if (!touches.length) pinchGesture = false;
    canvas.style.cursor = 'grab';
  }

  function onClick(event) {
    if (suppressClick || performance.now() < suppressClickUntil) {
      suppressClick = false;
      return;
    }
    const bodyId = pickBody(event.clientX, event.clientY);
    if (bodyId) onSelect?.(bodyId);
  }

  function advanceHomewardJourney() {
    if (!state.journeyStopId) return false;
    if (!state.homewardJourney) {
      if (state.journeyStopId !== 'milky-way') return false;
      state.homewardJourney = true;
      state.homewardStopIndex = 0;
      return setJourneyStop(HOMEWARD_STOP_IDS[0]);
    }
    const nextIndex = state.homewardStopIndex + 1;
    if (nextIndex >= HOMEWARD_STOP_IDS.length) return false;
    state.homewardStopIndex = nextIndex;
    return setJourneyStop(HOMEWARD_STOP_IDS[nextIndex]);
  }

  function applyJourneyZoom(factor) {
    const nextZoom = clamp(state.targetJourneyZoom * factor, 0.5, 3.5);
    // A deliberate zoom-in becomes the next inward scale transition. Each stop
    // gets its own close look before the camera advances to the next frame.
    if (factor > 1 && nextZoom >= 2.15 &&
        (state.journeyStopId === 'milky-way' || state.homewardJourney)) {
      // Advance only when another homeward stop exists. At the final Sun stop,
      // normal zoom remains available instead of locking the camera.
      if (advanceHomewardJourney()) return;
    }
    state.targetJourneyZoom = nextZoom;
    onZoomChange?.(state.targetJourneyZoom);
  }

  function onWheel(event) {
    event.preventDefault();
    if (state.journeyStopId) {
      applyJourneyZoom(1 - event.deltaY * 0.0011);
    } else if (state.explorationId) {
      state.targetExploreZoom = clamp(state.targetExploreZoom * (1 - event.deltaY * 0.0011), 0.5, 10);
      onZoomChange?.(state.targetExploreZoom);
    } else {
      state.targetZoom = clamp(state.targetZoom * (1 - event.deltaY * 0.0011), 0.5, 10);
      onZoomChange?.(state.targetZoom);
    }
  }

  function onPointerLeave() {
    if (dragging) return;
    setTooltip(null);
  }

  function onVisibilityChange() {
    previousFrameTime = performance.now();
  }

  function updateOrbitVisibility() {
    const stop = DEEP_SPACE_STOPS.find((candidate) => candidate.id === state.journeyStopId);
    for (const line of orbitLines) {
      const bodyId = line.userData.bodyId;
      line.visible = state.showGridLines && state.showOrbits && !state.explorationId && (!stop ||
        stop.id === 'solar-neighborhood' ||
        (stop.id === 'asteroid-belt' && ['mars', 'jupiter'].includes(bodyId)) ||
        (stop.id === 'kuiper-belt' && bodyId === 'neptune'));
    }
  }

  function setJourneyStop(stopId) {
    const stop = DEEP_SPACE_STOPS.find((candidate) => candidate.id === stopId);
    if (!stop || !state.journeyStopId) return false;
    state.journeyStopId = stopId;
    state.journeyZoom = 1;
    state.targetJourneyZoom = 1;
    state.targetJourneyYaw = stop.cameraYaw ?? 0;
    state.targetJourneyPitch = stop.cameraPitch ?? Math.atan(0.38);
    if (stopId === 'milky-way') {
      state.homewardJourney = false;
      state.homewardStopIndex = 0;
    } else if (stopId === 'orion-spur' || stopId === 'sun-close') {
      state.homewardJourney = true;
      state.homewardStopIndex = HOMEWARD_STOP_IDS.indexOf(stopId);
    } else if (state.homewardJourney) {
      // Several landmarks are shared by the outward and inward routes.
      // Preserve the current direction instead of inferring it from membership.
      const homewardIndex = HOMEWARD_STOP_IDS.indexOf(stopId);
      if (homewardIndex >= 0) state.homewardStopIndex = homewardIndex;
    }
    targetCameraDistance = journeyCameraDistance(stop, 1);
    deepSpaceSystem.setActiveJourneyStop?.(stopId);
    resize();
    clearTrails();
    updateLabels();
    updateOrbitVisibility();
    onJourneyChange?.(stopId);
    onZoomChange?.(1);
    return true;
  }

  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
  resizeObserver?.observe(host);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibilityChange);
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', finishPointer);
  canvas.addEventListener('pointercancel', finishPointer);
  canvas.addEventListener('click', onClick);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('pointerleave', onPointerLeave);

  if (tooltip) tooltip.hidden = true;
  resize();
  updateBodyPositions(0);
  updateSystemTransform(1);
  renderer.setAnimationLoop(animate);

  return {
    setPaused(paused) { state.running = !paused; },
    enterJourney(stopId = 'solar-neighborhood') {
      const stop = DEEP_SPACE_STOPS.find((candidate) => candidate.id === stopId);
      if (!stop) return false;
      if (state.journeyStopId) return setJourneyStop(stopId);
      if (state.explorationId) this.exitExplore();
      savedOverview = {
        centerOn: state.centerOn,
        yaw: state.yaw, targetYaw: state.targetYaw,
        pitch: state.pitch, targetPitch: state.targetPitch,
        zoom: state.zoom, targetZoom: state.targetZoom,
        viewMode: state.viewMode
      };
      state.journeyStopId = stopId;
      state.journeyReturning = false;
      state.homewardJourney = stopId === 'orion-spur' || stopId === 'sun-close';
      state.homewardStopIndex = Math.max(0, HOMEWARD_STOP_IDS.indexOf(stopId));
      deepSpaceSystem.setActiveJourneyStop?.(stopId);
      state.journeyZoom = 1;
      state.targetJourneyZoom = 1;
      state.journeyYaw = state.targetJourneyYaw = stop.cameraYaw ?? 0;
      state.journeyPitch = state.targetJourneyPitch = stop.cameraPitch ?? Math.atan(0.38);
      state.centerOn = 'sun';
      state.zoom = 1;
      state.targetZoom = 1;
      targetCameraDistance = journeyCameraDistance(stop, 1);
      clearTrails();
      updateLabels();
      updateOrbitVisibility();
      resize();
      onJourneyChange?.(stopId);
      onZoomChange?.(1);
      return true;
    },
    setJourneyStop,
    startHomewardJourney() {
      if (state.journeyStopId !== 'milky-way') return false;
      state.homewardJourney = true;
      state.homewardStopIndex = 0;
      return setJourneyStop(HOMEWARD_STOP_IDS[0]);
    },
    exitJourney() {
      if (!state.journeyStopId) return false;
      state.journeyStopId = null;
      state.homewardJourney = false;
      state.homewardStopIndex = 0;
      deepSpaceSystem.setActiveJourneyStop?.(null);
      state.journeyReturning = true;
      state.journeyZoom = 1;
      state.targetJourneyZoom = 1;
      if (savedOverview) {
        state.centerOn = savedOverview.centerOn;
        state.yaw = savedOverview.yaw;
        state.targetYaw = savedOverview.targetYaw;
        state.pitch = savedOverview.pitch;
        state.targetPitch = savedOverview.targetPitch;
        state.zoom = savedOverview.zoom;
        state.targetZoom = savedOverview.targetZoom;
        state.viewMode = savedOverview.viewMode;
      } else {
        state.centerOn = 'sun';
        state.zoom = 1;
        state.targetZoom = 1;
      }
      savedOverview = null;
      baseCameraDistance = getBaseCameraDistance();
      targetCameraDistance = getFocusCameraDistance(state.centerOn);
      resize();
      clearTrails();
      updateLabels();
      updateOrbitVisibility();
      onJourneyChange?.(null);
      onZoomChange?.(state.targetZoom);
      return true;
    },
    setDeepSpaceLayer(layerId, visible) {
      return deepSpaceSystem.setLayerVisible(layerId, visible);
    },
    setTimeScale(value) { state.timeScale = clamp(Number(value), 0, 8); },
    setZoom(value) {
      const next = clamp(Number(value), 0.5, 10);
      if (state.journeyStopId) {
        const factor = next / Math.max(0.5, state.targetJourneyZoom);
        applyJourneyZoom(factor);
      } else if (state.explorationId) state.targetExploreZoom = next;
      else state.targetZoom = next;
    },
    setViewMode(mode) {
      if (!['full', 'inner', 'extended'].includes(mode)) return false;
      if (state.journeyStopId) {
        this.exitJourney();
        state.journeyReturning = false;
      }
      state.viewMode = mode;
      baseCameraDistance = getBaseCameraDistance();
      if (!state.explorationId) {
        // A view-mode change adjusts the camera framing, not the selected object or zoom.
        targetCameraDistance = getFocusCameraDistance(state.centerOn);
        clearTrails();
      }
      resize();
      return true;
    },
    setShowOrbits(enabled) {
      state.showOrbits = Boolean(enabled);
      updateOrbitVisibility();
    },
    setShowTrails(enabled) {
      state.showTrails = Boolean(enabled);
      if (!state.showTrails || state.explorationId) clearTrails();
    },
    setShowGridLines(enabled) {
      state.showGridLines = Boolean(enabled);
      deepSpaceSystem.setLayerVisible('grid-lines', state.showGridLines);
      updateOrbitVisibility();
    },
    enterExplore(id) {
      if (!bodyGroups.has(id)) return false;
      if (state.journeyStopId) {
        this.exitJourney();
        state.journeyReturning = false;
      }
      if (!state.explorationId) {
        savedOverview = {
          centerOn: state.centerOn,
          yaw: state.yaw, targetYaw: state.targetYaw,
          pitch: state.pitch, targetPitch: state.targetPitch,
          zoom: state.zoom, targetZoom: state.targetZoom
        };
        state.exploreYaw = 0;
        state.targetExploreYaw = 0;
        state.explorePitch = 0.28;
        state.targetExplorePitch = 0.28;
        state.exploreZoom = 1;
        state.targetExploreZoom = 1;
      }
      state.explorationId = id;
      state.centerOn = id;
      state.zoom = 1;
      state.targetZoom = 1;
      targetCameraDistance = getExplorationCameraDistance(id);
      resize();
      updateOrbitVisibility();
      clearTrails();
      updateLabels();
      onExploreChange?.(id);
      onZoomChange?.(1);
      return true;
    },
    exitExplore() {
      if (!state.explorationId) return false;
      state.explorationId = null;
      if (savedOverview) {
        state.centerOn = savedOverview.centerOn;
        state.yaw = savedOverview.yaw;
        state.targetYaw = savedOverview.targetYaw;
        state.pitch = savedOverview.pitch;
        state.targetPitch = savedOverview.targetPitch;
        state.zoom = savedOverview.zoom;
        state.targetZoom = savedOverview.targetZoom;
      } else {
        state.centerOn = 'sun';
        state.zoom = 1;
        state.targetZoom = 1;
      }
      savedOverview = null;
      targetCameraDistance = getFocusCameraDistance(state.centerOn);
      updateOrbitVisibility();
      clearTrails();
      updateLabels();
      onExploreChange?.(null);
      onZoomChange?.(state.targetZoom);
      return true;
    },
    setShowLabels(enabled) {
      state.showLabels = Boolean(enabled);
      updateLabels();
    },
    setCenterOn(id) {
      if (!bodyGroups.has(id)) return;
      if (state.journeyStopId) {
        this.exitJourney();
        state.journeyReturning = false;
      }
      if (state.explorationId) {
        this.enterExplore(id);
        return;
      }
      state.centerOn = id;
      state.zoom = 1;
      state.targetZoom = 1;
      onZoomChange?.(1);
      targetCameraDistance = getFocusCameraDistance(id);
      resize();
    },
    setPerformanceMode(enabled) {
      const value = Boolean(enabled);
      if (state.performanceMode === value) return;
      state.performanceMode = value;
      changePerformanceMode(value);
    },
    reset() {
      state.running = true;
      state.timeScale = 1;
      state.zoom = 1;
      state.targetZoom = 1;
      state.yaw = -0.12;
      state.pitch = -0.30;
      state.targetYaw = -0.12;
      state.targetPitch = -0.30;
      state.centerOn = 'sun';
      state.explorationId = null;
      state.journeyStopId = null;
      state.journeyReturning = false;
      state.homewardJourney = false;
      state.homewardStopIndex = 0;
      deepSpaceSystem.setActiveJourneyStop?.(null);
      state.journeyZoom = 1;
      state.targetJourneyZoom = 1;
      state.exploreZoom = 1;
      state.targetExploreZoom = 1;
      state.exploreYaw = 0;
      state.targetExploreYaw = 0;
      state.explorePitch = 0.28;
      state.targetExplorePitch = 0.28;
      savedOverview = null;
      state.viewMode = 'full';
      baseCameraDistance = getBaseCameraDistance();
      onExploreChange?.(null);
      state.showOrbits = true;
      state.showTrails = false;
      state.showGridLines = true;
      deepSpaceSystem.setLayerVisible('grid-lines', true);
      state.showLabels = true;
      targetCameraDistance = baseCameraDistance;
      if (state.performanceMode) {
        state.performanceMode = false;
        changePerformanceMode(false);
      }
      for (const line of orbitLines) line.visible = true;
      for (const layerId of ['asteroid-belt', 'kuiper-belt', 'heliosphere', 'oort-cloud', 'voyagers']) {
        deepSpaceSystem.setLayerVisible(layerId, true);
      }
      clearTrails();
      updateOrbitVisibility();
      updateLabels();
      onJourneyChange?.(null);
      resize();
    },
    saveImage() {
      const size = renderer.getDrawingBufferSize(new THREE.Vector2());
      const exportWidth = Math.max(1, Math.floor(size.x));
      const exportHeight = Math.max(1, Math.floor(size.y));
      const target = new THREE.WebGLRenderTarget(exportWidth, exportHeight, {
        format: THREE.RGBAFormat, type: THREE.UnsignedByteType,
        depthBuffer: true, stencilBuffer: false
      });
      const pixels = new Uint8Array(exportWidth * exportHeight * 4);
      const previousTarget = renderer.getRenderTarget();
      const restoreGridLines = state.showGridLines;
      state.showGridLines = false;
      deepSpaceSystem.setLayerVisible('grid-lines', false);
      updateOrbitVisibility();

      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(target, 0, 0, exportWidth, exportHeight, pixels);
      } catch (error) {
        console.error('Could not export the 3D scene:', error);
        return;
      } finally {
        renderer.setRenderTarget(previousTarget);
        target.dispose();
        state.showGridLines = restoreGridLines;
        deepSpaceSystem.setLayerVisible('grid-lines', restoreGridLines);
        updateOrbitVisibility();
      }

      const output = document.createElement('canvas');
      output.width = exportWidth;
      output.height = exportHeight;
      const context = output.getContext('2d');
      if (!context) return;
      const imageData = context.createImageData(exportWidth, exportHeight);
      const rowBytes = exportWidth * 4;

      for (let row = 0; row < exportHeight; row += 1) {
        const start = (exportHeight - row - 1) * rowBytes;
        imageData.data.set(pixels.subarray(start, start + rowBytes), row * rowBytes);
      }
      context.putImageData(imageData, 0, 0);

      if (state.showLabels) {
        const pixelRatio = renderer.getPixelRatio();
        context.font = Math.round(10 * pixelRatio) + 'px Poppins, sans-serif';
        context.textBaseline = 'middle';
        for (const position of labelPositions.values()) {
          context.fillStyle = 'rgba(0,0,0,0.8)';
          context.fillText(position.text, (position.x + 8) * pixelRatio + 1, position.y * pixelRatio + 1);
          context.fillStyle = '#f4f7ff';
          context.fillText(position.text, (position.x + 8) * pixelRatio, position.y * pixelRatio);
        }
      }
      const pixelRatio = renderer.getPixelRatio();
      const footerHeight = Math.round(38 * pixelRatio);
      const footer = context.createLinearGradient(0, exportHeight - footerHeight, 0, exportHeight);
      footer.addColorStop(0, 'rgba(4, 8, 19, 0)');
      footer.addColorStop(1, 'rgba(4, 8, 19, 0.88)');
      context.fillStyle = footer;
      context.fillRect(0, exportHeight - footerHeight, exportWidth, footerHeight);
      context.textBaseline = 'middle';
      context.textAlign = 'left';
      context.font = '700 ' + Math.round(10 * pixelRatio) + 'px "Space Grotesk", sans-serif';
      context.fillStyle = 'rgba(236, 244, 255, 0.94)';
      context.fillText('NEON SYSTEM', Math.round(18 * pixelRatio), exportHeight - Math.round(15 * pixelRatio));
      context.font = Math.round(7 * pixelRatio) + 'px Inter, sans-serif';
      context.fillStyle = 'rgba(174, 192, 220, 0.76)';
      context.fillText('SOLAR SYSTEM EXPLORER  ·  LINEAR AU POSITIONS', Math.round(18 * pixelRatio), exportHeight - Math.round(5 * pixelRatio));
      context.textAlign = 'right';
      context.font = '600 ' + Math.round(8 * pixelRatio) + 'px Inter, sans-serif';
      context.fillStyle = 'rgba(191, 207, 232, 0.84)';
      context.fillText('A. RAKESH', exportWidth - Math.round(18 * pixelRatio), exportHeight - Math.round(10 * pixelRatio));
      context.textAlign = 'left';

      const link = document.createElement('a');
      link.href = output.toDataURL('image/png');
      link.download = 'neon-system-solar-view.png';
      link.click();
    },
    destroy() {
      destroyed = true;
      renderer.setAnimationLoop(null);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', finishPointer);
      canvas.removeEventListener('pointercancel', finishPointer);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      activePointers.clear();
      labelsLayer.remove();

      const geometries = new Set();
      const materials = new Set();
      scene.traverse((object) => {
        if (object.geometry) geometries.add(object.geometry);
        if (Array.isArray(object.material)) object.material.forEach((material) => materials.add(material));
        else if (object.material) materials.add(object.material);
      });
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures.values()) texture.dispose();
      deepSpaceSystem.dispose();
      milkyWaySystem.dispose();
      renderer.dispose();
    }
  };
}
