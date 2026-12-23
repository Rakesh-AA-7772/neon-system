import * as THREE from 'three';

const GALAXY_RADIUS = 92;
const SUN_POSITION = Object.freeze([55, 0, 18]);

function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function makeGlowTexture(inner, middle, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.18, middle);
  gradient.addColorStop(1, outer);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

function makeStarSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.13, 'rgba(226,242,255,0.96)');
  gradient.addColorStop(0.34, 'rgba(137,190,255,0.38)');
  gradient.addColorStop(1, 'rgba(95,148,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  return texture;
}

/**
 * A dedicated, normalized galactic-scale scene.
 *
 * The galaxy does not share the Solar System's AU coordinate frame. Its
 * dimensions are illustrative scene units, because putting a 100,000-light-year
 * disk and AU-scale planetary orbits in one floating-point scene would destroy
 * useful camera precision. The HUD states this clearly at the galactic stops.
 */
export function createMilkyWaySystem({ lowPowerDevice = false } = {}) {
  const root = new THREE.Group();
  root.name = 'Milky Way · normalized galactic-scale visualization';
  root.visible = false;

  const random = seededRandom(0x4d574159);
  const starTexture = makeStarSpriteTexture();
  const positions = [];
  const colours = [];
  const palette = {
    blue: new THREE.Color(0x9fc9ff),
    white: new THREE.Color(0xeaf1ff),
    warm: new THREE.Color(0xffd7a4),
    pink: new THREE.Color(0xff9dbd),
    cyan: new THREE.Color(0x8ce4ee),
    gold: new THREE.Color(0xffd58b)
  };

  function pushStar(x, y, z, color, brightness = 1) {
    positions.push(x, y, z);
    colours.push(
      Math.min(1, color.r * brightness),
      Math.min(1, color.g * brightness),
      Math.min(1, color.b * brightness)
    );
  }

  const majorArms = [
    { name: 'Scutum–Centaurus Arm', start: 0.40, major: true },
    { name: 'Perseus Arm', start: Math.PI + 0.40, major: true }
  ];
  const minorArms = [
    { name: 'Sagittarius–Carina Arm', start: Math.PI * 0.5 + 0.40, major: false },
    { name: 'Norma Arm', start: Math.PI * 1.5 + 0.40, major: false }
  ];
  const arms = [...majorArms, ...minorArms];
  const armLineGroups = [];
  const pitch = THREE.MathUtils.degToRad(13);

  for (let armIndex = 0; armIndex < arms.length; armIndex += 1) {
    const arm = arms[armIndex];
    const count = lowPowerDevice ? (arm.major ? 2100 : 1050) : (arm.major ? 4600 : 2200);
    const linePoints = [];
    for (let index = 0; index < count; index += 1) {
      const radius = 11 + random() * 78;
      const theta = arm.start + Math.log(radius / 11) / Math.tan(pitch);
      const radialScatter = (random() - 0.5) * (arm.major ? 3.1 : 2.4);
      const angularScatter = (random() - 0.5) * 0.13;
      const angle = theta + angularScatter;
      const r = radius + radialScatter;
      const height = (random() - 0.5) * (arm.major ? 4.8 : 6.2);
      let color;
      const hueRoll = random();
      if (hueRoll < 0.52) color = palette.white;
      else if (hueRoll < 0.76) color = palette.blue;
      else if (hueRoll < 0.90) color = palette.warm;
      else color = palette.pink;
      pushStar(Math.cos(angle) * r, height, Math.sin(angle) * r, color, 0.68 + random() * 0.48);
    }

    for (let index = 0; index <= 120; index += 1) {
      const radius = 10 + (index / 120) * 80;
      const theta = arm.start + Math.log(radius / 11) / Math.tan(pitch);
      linePoints.push(new THREE.Vector3(
        Math.cos(theta) * radius,
        0,
        Math.sin(theta) * radius
      ));
    }
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(linePoints),
      new THREE.LineBasicMaterial({
        color: arm.major ? 0x7e9ec9 : 0x806d9e,
        transparent: true,
        opacity: arm.major ? 0.22 : 0.12,
        depthWrite: false,
        toneMapped: false
      })
    );
    line.name = arm.name + ' structural guide · schematic';
    line.frustumCulled = false;
    armLineGroups.push(line);
  }

  // The Orion Spur is a smaller local segment between the major arms. It is
  // drawn separately so the Sun's home region can be found when zooming in.
  const spurCount = lowPowerDevice ? 600 : 1450;
  for (let index = 0; index < spurCount; index += 1) {
    const radius = 43 + random() * 27;
    const angle = 0.31 + Math.log(radius / 58) / Math.tan(THREE.MathUtils.degToRad(16));
    const scatter = (random() - 0.5) * 0.12;
    const r = radius + (random() - 0.5) * 2.1;
    const c = random() > 0.58 ? palette.cyan : palette.white;
    pushStar(
      Math.cos(angle + scatter) * r,
      (random() - 0.5) * 3.4,
      Math.sin(angle + scatter) * r,
      c,
      0.72 + random() * 0.38
    );
  }
  const spurPoints = [];
  for (let index = 0; index <= 80; index += 1) {
    const radius = 42 + (index / 80) * 29;
    const angle = 0.31 + Math.log(radius / 58) / Math.tan(THREE.MathUtils.degToRad(16));
    spurPoints.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }
  const spurLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(spurPoints),
    new THREE.LineBasicMaterial({
      color: 0x77d9e4, transparent: true, opacity: 0.32,
      depthWrite: false, toneMapped: false
    })
  );
  spurLine.name = 'Orion Spur · local partial arm';
  spurLine.frustumCulled = false;
  armLineGroups.push(spurLine);

  // Old stellar populations form a bright, flattened central bulge.
  const bulgeCount = lowPowerDevice ? 2000 : 4400;
  for (let index = 0; index < bulgeCount; index += 1) {
    const radius = Math.pow(random(), 1.65) * 17;
    const angle = random() * Math.PI * 2;
    const vertical = (random() + random() + random() - 1.5) * 5.8;
    const c = random() > 0.70 ? palette.gold : palette.warm;
    pushStar(Math.cos(angle) * radius, vertical, Math.sin(angle) * radius * 0.78, c, 0.55 + random() * 0.65);
  }

  // A dense, elongated stellar bar connects the central bulge to the arms.
  const barCount = lowPowerDevice ? 850 : 1900;
  for (let index = 0; index < barCount; index += 1) {
    const x = (random() * 2 - 1) * 20;
    const z = (random() * 2 - 1) * 3.6;
    const y = (random() + random() - 1) * 4.2;
    pushStar(x, y, z, random() > 0.35 ? palette.warm : palette.gold, 0.7 + random() * 0.5);
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  starGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  const stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({
      map: starTexture,
      size: lowPowerDevice ? 0.56 : 0.72,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      alphaTest: 0.018,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false
    })
  );
  stars.name = 'Milky Way stellar disk · deterministic point sample';
  stars.frustumCulled = false;
  root.add(stars);
  armLineGroups.forEach((line) => root.add(line));

  const disk = new THREE.Mesh(
    new THREE.SphereGeometry(1, 40, 20),
    new THREE.MeshBasicMaterial({
      color: 0x293b62, transparent: true, opacity: 0.055,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    })
  );
  disk.scale.set(GALAXY_RADIUS, 2.2, GALAXY_RADIUS);
  disk.name = 'Milky Way thin stellar disk · illustrative envelope';
  root.add(disk);

  const bulge = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 24),
    new THREE.MeshBasicMaterial({
      color: 0xc59a79, transparent: true, opacity: 0.12,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    })
  );
  bulge.scale.set(17, 7.2, 12);
  bulge.name = 'Galactic central bulge';
  root.add(bulge);

  const bar = new THREE.Mesh(
    new THREE.CylinderGeometry(3.0, 3.0, 35, 24, 1, false),
    new THREE.MeshBasicMaterial({
      color: 0xc58c70, transparent: true, opacity: 0.16,
      depthWrite: false, toneMapped: false
    })
  );
  bar.rotation.z = Math.PI / 2;
  bar.scale.y = 0.52;
  bar.name = 'Milky Way central stellar bar · schematic';
  root.add(bar);

  const centralTexture = makeGlowTexture(
    'rgba(255,241,204,0.82)',
    'rgba(255,185,126,0.24)',
    'rgba(130,95,180,0)'
  );
  const centralGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: centralTexture, transparent: true, opacity: 0.74,
    depthWrite: false, toneMapped: false
  }));
  centralGlow.scale.set(58, 38, 1);
  centralGlow.name = 'Galactic bulge diffuse glow';
  root.add(centralGlow);

  const blackHole = new THREE.Mesh(
    new THREE.SphereGeometry(0.78, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0x03040a, toneMapped: false })
  );
  blackHole.name = 'Galactic Centre · Sagittarius A* region marker';
  root.add(blackHole);
  const accretionRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.105, 8, 96),
    new THREE.MeshBasicMaterial({
      color: 0xb9a3dc, transparent: true, opacity: 0.52,
      depthWrite: false, toneMapped: false
    })
  );
  accretionRing.rotation.x = Math.PI / 2;
  accretionRing.name = 'Galactic Centre · illustrative ring marker';
  root.add(accretionRing);

  // Dense local star field and a subtle Local Bubble outline make the Orion
  // Spur stop readable at close range without inventing a literal star census.
  const localPositions = [];
  const localColours = [];
  const localCount = lowPowerDevice ? 260 : 620;
  const localCenter = new THREE.Vector3(...SUN_POSITION);
  for (let index = 0; index < localCount; index += 1) {
    const vertical = random() * 2 - 1;
    const azimuth = random() * Math.PI * 2;
    const radius = 1.5 + random() * 18;
    const planar = Math.sqrt(Math.max(0, 1 - vertical * vertical));
    const c = random() > 0.5 ? palette.blue : palette.white;
    localPositions.push(
      SUN_POSITION[0] + Math.cos(azimuth) * planar * radius,
      SUN_POSITION[1] + vertical * radius * 0.34,
      SUN_POSITION[2] + Math.sin(azimuth) * planar * radius
    );
    localColours.push(c.r, c.g, c.b);
  }
  const localGeometry = new THREE.BufferGeometry();
  localGeometry.setAttribute('position', new THREE.Float32BufferAttribute(localPositions, 3));
  localGeometry.setAttribute('color', new THREE.Float32BufferAttribute(localColours, 3));
  const localStars = new THREE.Points(
    localGeometry,
    new THREE.PointsMaterial({
      map: starTexture,
      size: lowPowerDevice ? 0.54 : 0.72,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      alphaTest: 0.018,
      blending: THREE.AdditiveBlending,
      depthTest: true,
      depthWrite: false,
      toneMapped: false
    })
  );
  localStars.name = 'Local stellar neighborhood · illustrative sample';
  localStars.frustumCulled = false;
  root.add(localStars);

  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(8.5, 28, 18),
    new THREE.MeshBasicMaterial({
      color: 0x7edfe9, transparent: true, opacity: 0.028,
      wireframe: false, side: THREE.FrontSide,
      depthTest: true, depthWrite: false, toneMapped: false
    })
  );
  bubble.position.copy(localCenter);
  bubble.name = 'Local Bubble · conceptual nearby interstellar cavity';
  root.add(bubble);

  const sunTexture = makeGlowTexture(
    'rgba(255,255,222,1)',
    'rgba(255,205,111,0.72)',
    'rgba(255,151,55,0)'
  );
  const sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: sunTexture, transparent: true, opacity: 0.92,
    depthWrite: false, toneMapped: false
  }));
  sunHalo.position.copy(localCenter);
  sunHalo.scale.set(6.2, 6.2, 1);
  sunHalo.name = 'Sun position in the Orion Spur · halo';
  root.add(sunHalo);

  const sunMarker = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe6a2, toneMapped: false })
  );
  sunMarker.position.copy(localCenter);
  sunMarker.name = 'Sun · our location in the Milky Way';
  root.add(sunMarker);

  return {
    root,
    sunPosition: localCenter,
    update() {},
    // Geometry and materials are disposed by the renderer's single scene-wide
    // resource pass. This module owns only its canvas textures.
    dispose() {
      centralTexture.dispose();
      sunTexture.dispose();
      starTexture.dispose();
    }
  };
}
