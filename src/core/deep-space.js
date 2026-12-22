import * as THREE from 'three';
import { DEEP_SPACE_RANGES, MODEL_UNITS_PER_AU } from '../data/deep-space.js';

function createSeededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function createBeltPoints({ count, innerAU, outerAU, maxInclinationDeg, seed, color, size, name }) {
  const random = createSeededRandom(seed);
  const positions = new Float32Array(count * 3);
  const maxInclination = THREE.MathUtils.degToRad(maxInclinationDeg);
  for (let index = 0; index < count; index += 1) {
    const radiusAU = innerAU + (outerAU - innerAU) * (0.18 + random() * 0.82);
    const angle = random() * Math.PI * 2;
    const inclination = (random() - 0.5) * maxInclination;
    const planar = radiusAU * Math.sin(angle);
    positions[index * 3] = radiusAU * Math.cos(angle) * MODEL_UNITS_PER_AU;
    positions[index * 3 + 1] = planar * Math.sin(inclination) * MODEL_UNITS_PER_AU;
    positions[index * 3 + 2] = planar * Math.cos(inclination) * MODEL_UNITS_PER_AU;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color, size, sizeAttenuation: true, transparent: true,
    opacity: 0.9, depthWrite: false, toneMapped: false
  });
  const points = new THREE.Points(geometry, material);
  points.name = name;
  points.frustumCulled = false;
  return points;
}

function addCircularBoundary(parent, radiusAU, color, opacity, name, segments = 256) {
  const points = [];
  const radius = radiusAU * MODEL_UNITS_PER_AU;
  for (let index = 0; index < segments; index += 1) {
    const angle = (index / segments) * Math.PI * 2;
    points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius));
  }
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false })
  );
  line.name = name;
  line.frustumCulled = false;
  parent.add(line);
}

function makeVoyagerProbe(name, color) {
  const root = new THREE.Group();
  root.name = name;
  const busMaterial = new THREE.MeshStandardMaterial({
    color: 0xc5b38a, metalness: 0.62, roughness: 0.46,
    emissive: color, emissiveIntensity: 0.10
  });
  const goldMaterial = new THREE.MeshStandardMaterial({
    color: 0xe2c47b, metalness: 0.72, roughness: 0.30,
    emissive: 0x443318, emissiveIntensity: 0.08, side: THREE.DoubleSide
  });
  const darkMaterial = new THREE.MeshStandardMaterial({
    color: 0x77869a, metalness: 0.65, roughness: 0.42
  });
  root.add(new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.24), busMaterial));
  const dish = new THREE.Mesh(new THREE.CircleGeometry(0.46, 32), goldMaterial);
  dish.position.z = 0.22;
  dish.name = `${name} high-gain antenna`;
  root.add(dish);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.48, 8), darkMaterial);
  mast.rotation.x = Math.PI / 2;
  mast.position.z = -0.22;
  root.add(mast);
  for (const side of [-1, 1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), darkMaterial);
    boom.position.set(side * 0.38, 0.04, -0.12);
    boom.rotation.z = side * 0.12;
    root.add(boom);
  }
  const locator = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 10),
    new THREE.MeshBasicMaterial({ color, toneMapped: false })
  );
  locator.name = `${name} locator light`;
  root.add(locator);
  root.scale.setScalar(1.15);
  return root;
}

function makeStarTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(64, 64, 2, 64, 64, 64);
  gradient.addColorStop(0, 'rgba(255,248,220,1)');
  gradient.addColorStop(0.12, 'rgba(255,220,158,0.92)');
  gradient.addColorStop(0.35, 'rgba(255,153,96,0.28)');
  gradient.addColorStop(1, 'rgba(255,110,70,0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createDeepSpaceSystem({ lowPowerDevice = false } = {}) {
  const root = new THREE.Group();
  root.name = 'NEON deep-space regions at linear AU positions';
  root.frustumCulled = false;
  const layerGroups = new Map();

  const asteroidGroup = new THREE.Group();
  asteroidGroup.name = 'Main asteroid belt · 2.2–3.3 AU';
  asteroidGroup.add(createBeltPoints({
    count: lowPowerDevice ? 950 : 2600,
    innerAU: DEEP_SPACE_RANGES.asteroidBelt.innerAU,
    outerAU: DEEP_SPACE_RANGES.asteroidBelt.outerAU,
    maxInclinationDeg: 18, seed: 0x2a57a11,
    color: 0xd0b994, size: lowPowerDevice ? 0.028 : 0.035,
    name: 'Asteroid belt sampled rocky bodies'
  }));
  addCircularBoundary(asteroidGroup, 2.2, 0xb58d6a, 0.30, 'Asteroid belt inner edge · 2.2 AU');
  addCircularBoundary(asteroidGroup, 3.3, 0xd1b18a, 0.24, 'Asteroid belt outer edge · 3.3 AU');
  const asteroidMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0xd9c29a, toneMapped: false });
  [
    { name: 'Ceres marker', au: 2.77, angle: 0.38 },
    { name: 'Vesta marker', au: 2.36, angle: 2.18 },
    { name: 'Pallas marker', au: 2.77, angle: 4.2 },
    { name: 'Hygiea marker', au: 3.14, angle: 5.35 }
  ].forEach((asteroid) => {
    const marker = new THREE.Mesh(new THREE.SphereGeometry(0.032, 10, 8), asteroidMarkerMaterial);
    marker.position.set(
      Math.cos(asteroid.angle) * asteroid.au * MODEL_UNITS_PER_AU,
      0,
      Math.sin(asteroid.angle) * asteroid.au * MODEL_UNITS_PER_AU
    );
    marker.name = `${asteroid.name} illustrative marker · not a live ephemeris`;
    asteroidGroup.add(marker);
  });
  root.add(asteroidGroup);
  layerGroups.set('asteroid-belt', asteroidGroup);
  
  const kuiperGroup = new THREE.Group();
  kuiperGroup.name = 'Kuiper Belt · 30–50 AU';
  kuiperGroup.add(createBeltPoints({
    count: lowPowerDevice ? 800 : 2100,
    innerAU: DEEP_SPACE_RANGES.kuiperBelt.innerAU,
    outerAU: DEEP_SPACE_RANGES.kuiperBelt.outerAU,
    maxInclinationDeg: 22, seed: 0x4b17e2,
    color: 0x83a8c9, size: lowPowerDevice ? 0.045 : 0.055,
    name: 'Kuiper Belt sampled icy bodies'
  }));
  addCircularBoundary(kuiperGroup, 30, 0x5c8cb0, 0.22, 'Kuiper Belt inner edge · 30 AU');
  addCircularBoundary(kuiperGroup, 50, 0x79a8ce, 0.18, 'Kuiper Belt outer edge · 50 AU');
  kuiperGroup.add(createBeltPoints({
    count: lowPowerDevice ? 150 : 380,
    innerAU: 50, outerAU: 1000,
    maxInclinationDeg: 35, seed: 0x5ca77e,
    color: 0x687fba, size: lowPowerDevice ? 0.07 : 0.09,
    name: 'Scattered disk illustrative sample · 50–1,000 AU'
  }));
  root.add(kuiperGroup);
  layerGroups.set('kuiper-belt', kuiperGroup);
  
  const heliosphereGroup = new THREE.Group();
  heliosphereGroup.name = 'Heliosphere boundaries · conceptual model';
  const gridLinesGroup = new THREE.Group();
  gridLinesGroup.name = 'Heliosphere wireframes and solar-wind streamlines · optional overlay';
  const journeyRegionMeshes = new Map();
  function addHeliosphereShell({ xAU, yAU, zAU, color, opacity, name }) {
    const material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, wireframe: true,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 56, 36), material);
    shell.scale.set(xAU * MODEL_UNITS_PER_AU, yAU * MODEL_UNITS_PER_AU, zAU * MODEL_UNITS_PER_AU);
    shell.name = name;
    shell.frustumCulled = false;
    shell.userData.baseOpacity = opacity;
    heliosphereGroup.add(shell);
    return shell;
  }
  const heliopauseShell = addHeliosphereShell({
    xAU: 145, yAU: 116, zAU: 116,
    color: 0x53d7ee, opacity: 0.22,
    name: 'Heliopause concept surface · outer plasma boundary · approximately 120 AU'
  });
  const terminationShell = addHeliosphereShell({
    xAU: 92, yAU: 82, zAU: 82,
    color: 0xa99bff, opacity: 0.25,
    name: 'Termination shock concept surface · solar-wind slowdown · approximately 90 AU'
  });

  // A translucent outer envelope and an inner solar-wind cavity make the
  // heliosheath read as a real region between two different boundaries.
  const heliosheathVolume = new THREE.Mesh(
    new THREE.SphereGeometry(1, 56, 36),
    new THREE.MeshBasicMaterial({
      color: 0x1c6e9d, transparent: true, opacity: 0.055,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    })
  );
  heliosheathVolume.scale.set(139 * MODEL_UNITS_PER_AU, 111 * MODEL_UNITS_PER_AU, 111 * MODEL_UNITS_PER_AU);
  heliosheathVolume.name = 'Heliosheath volume · compressed solar wind between shock and heliopause';
  heliosheathVolume.frustumCulled = false;
  heliosheathVolume.userData.baseOpacity = 0.055;
  heliosphereGroup.add(heliosheathVolume);

  const solarWindCavity = new THREE.Mesh(
    new THREE.SphereGeometry(1, 48, 32),
    new THREE.MeshBasicMaterial({
      color: 0x3476a5, transparent: true, opacity: 0.035,
      side: THREE.BackSide, depthWrite: false, toneMapped: false
    })
  );
  solarWindCavity.scale.set(84 * MODEL_UNITS_PER_AU, 76 * MODEL_UNITS_PER_AU, 76 * MODEL_UNITS_PER_AU);
  solarWindCavity.name = 'Inner solar-wind cavity · conceptual volume';
  solarWindCavity.frustumCulled = false;
  heliosphereGroup.add(solarWindCavity);

  journeyRegionMeshes.set('termination-shock', [terminationShell]);
  journeyRegionMeshes.set('heliosheath', [heliosheathVolume]);
  journeyRegionMeshes.set('heliopause', [heliopauseShell]);
  // Fine solar-wind streamlines add depth to the heliosphere layer.
  // They are an explanatory schematic, not a plasma-flow simulation.
  const windSegments = [];
  const windDirections = 16;
  const windRadiiAU = [4, 18, 34, 50, 66, 82, 90];
  for (let index = 0; index < windDirections; index += 1) {
    const azimuth = (index / windDirections) * Math.PI * 2;
    const elevation = Math.sin(index * 2.399) * 0.12;
    const direction = new THREE.Vector3(
      Math.cos(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.sin(azimuth) * Math.cos(elevation)
    ).normalize();
    const tangent = new THREE.Vector3(-Math.sin(azimuth), 0, Math.cos(azimuth)).normalize();
    let previous = null;
    for (const radiusAU of windRadiiAU) {
      const bendAU = Math.max(0, radiusAU - 68) * 0.06;
      const point = direction.clone()
        .multiplyScalar(radiusAU)
        .addScaledVector(tangent, bendAU)
        .multiplyScalar(MODEL_UNITS_PER_AU);
      if (previous) {
        windSegments.push(
          previous.x, previous.y, previous.z,
          point.x, point.y, point.z
        );
      }
      previous = point;
    }
  }
  const windGeometry = new THREE.BufferGeometry();
  windGeometry.setAttribute('position', new THREE.Float32BufferAttribute(windSegments, 3));
  const windLines = new THREE.LineSegments(
    windGeometry,
    new THREE.LineBasicMaterial({
      color: 0x62c9e7, transparent: true, opacity: 0.12,
      depthWrite: false, toneMapped: false
    })
  );
  windLines.name = 'Solar-wind streamlines · schematic explanatory paths';
  windLines.frustumCulled = false;
  gridLinesGroup.add(windLines);
  heliosphereGroup.add(gridLinesGroup);
  root.add(heliosphereGroup);
  layerGroups.set('grid-lines', gridLinesGroup);
  layerGroups.set('heliosphere', heliosphereGroup);

  const interstellarGroup = new THREE.Group();
  interstellarGroup.name = 'Local interstellar medium · sparse gas and dust illustration';
  const randomInterstellar = createSeededRandom(0x1a57e11a);
  const interstellarCount = lowPowerDevice ? 420 : 1050;
  const interstellarPositions = new Float32Array(interstellarCount * 3);
  for (let index = 0; index < interstellarCount; index += 1) {
    const vertical = randomInterstellar() * 2 - 1;
    const azimuth = randomInterstellar() * Math.PI * 2;
    const radiusAU = 350 + randomInterstellar() * 1650;
    const planar = Math.sqrt(Math.max(0, 1 - vertical * vertical));
    interstellarPositions[index * 3] = radiusAU * planar * Math.cos(azimuth) * MODEL_UNITS_PER_AU;
    interstellarPositions[index * 3 + 1] = radiusAU * vertical * MODEL_UNITS_PER_AU;
    interstellarPositions[index * 3 + 2] = radiusAU * planar * Math.sin(azimuth) * MODEL_UNITS_PER_AU;
  }
  const interstellarGeometry = new THREE.BufferGeometry();
  interstellarGeometry.setAttribute('position', new THREE.BufferAttribute(interstellarPositions, 3));
  const interstellarDust = new THREE.Points(
    interstellarGeometry,
    new THREE.PointsMaterial({
      color: 0x8fb9d8, size: lowPowerDevice ? 13 : 18,
      sizeAttenuation: true, transparent: true, opacity: 0.28,
      depthWrite: false, toneMapped: false
    })
  );
  interstellarDust.name = 'Interstellar gas and dust · illustrative sparse sample';
  interstellarDust.frustumCulled = false;
  interstellarGroup.add(interstellarDust);
  root.add(interstellarGroup);
  layerGroups.set('interstellar-space', interstellarGroup);

  const oortGroup = new THREE.Group();
  oortGroup.name = 'Oort Cloud · conceptual spherical shell';
  const oortRadius = DEEP_SPACE_RANGES.oortOuterAU * MODEL_UNITS_PER_AU;
  const oortOuter = new THREE.Mesh(
    new THREE.SphereGeometry(oortRadius, lowPowerDevice ? 28 : 40, lowPowerDevice ? 18 : 26),
    new THREE.MeshBasicMaterial({
      color: 0x8d80d7, transparent: true, opacity: 0.028,
      side: THREE.DoubleSide, depthWrite: false, toneMapped: false
    })
  );
  oortOuter.name = 'Oort Cloud estimated outer extent · up to 100,000 AU';
  oortGroup.add(oortOuter);
  const oortWire = new THREE.Mesh(
    new THREE.SphereGeometry(oortRadius, lowPowerDevice ? 18 : 28, lowPowerDevice ? 12 : 18),
    new THREE.MeshBasicMaterial({
      color: 0x9f95df, transparent: true, opacity: 0.05,
      wireframe: true, depthWrite: false, toneMapped: false
    })
  );
  oortWire.name = 'Oort Cloud estimated outer wireframe';
  oortGroup.add(oortWire);
  const oortInner = new THREE.Mesh(
    new THREE.SphereGeometry(3500 * MODEL_UNITS_PER_AU, lowPowerDevice ? 24 : 32, lowPowerDevice ? 16 : 22),
    new THREE.MeshBasicMaterial({
      color: 0xb4a7e8, transparent: true, opacity: 0.08,
      wireframe: true, depthWrite: false, toneMapped: false
    })
  );
  oortInner.name = 'Oort Cloud possible inner region · 2,000–5,000 AU';
  oortGroup.add(oortInner);
  const randomOort = createSeededRandom(0x00a47c10);
  const oortCount = lowPowerDevice ? 320 : 760;
  const oortPositions = new Float32Array(oortCount * 3);
  for (let index = 0; index < oortCount; index += 1) {
    const vertical = randomOort() * 2 - 1;
    const azimuth = randomOort() * Math.PI * 2;
    const radiusAU = 2000 + randomOort() * 98000;
    const planar = Math.sqrt(Math.max(0, 1 - vertical * vertical));
    oortPositions[index * 3] = radiusAU * planar * Math.cos(azimuth) * MODEL_UNITS_PER_AU;
    oortPositions[index * 3 + 1] = radiusAU * vertical * MODEL_UNITS_PER_AU;
    oortPositions[index * 3 + 2] = radiusAU * planar * Math.sin(azimuth) * MODEL_UNITS_PER_AU;
  }
  const oortGeometry = new THREE.BufferGeometry();
  oortGeometry.setAttribute('position', new THREE.BufferAttribute(oortPositions, 3));
  const oortPoints = new THREE.Points(
    oortGeometry,
    new THREE.PointsMaterial({
      color: 0xb4a8ed, size: 780, sizeAttenuation: true,
      transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false
    })
  );
  oortPoints.name = 'Oort Cloud illustrative particle sample';
  oortPoints.frustumCulled = false;
  oortGroup.add(oortPoints);
  root.add(oortGroup);
  layerGroups.set('oort-cloud', oortGroup);

  const voyagerGroup = new THREE.Group();
  voyagerGroup.name = 'Voyager spacecraft markers';
  const voyagerPathsGroup = new THREE.Group();
  voyagerPathsGroup.name = 'Voyager trajectory guide lines · optional grid overlay';
  const voyagerData = [
    {
      name: 'Voyager 1',
      distanceAU: 172.69632562,
      direction: [Math.cos(35 * Math.PI / 180) * Math.cos(14 * Math.PI / 180), Math.sin(35 * Math.PI / 180), Math.cos(35 * Math.PI / 180) * Math.sin(14 * Math.PI / 180)],
      color: 0x62e8c8
    },
    {
      name: 'Voyager 2',
      distanceAU: 144.78008165,
      direction: [Math.cos(-48 * Math.PI / 180) * Math.cos(-28 * Math.PI / 180), Math.sin(-48 * Math.PI / 180), Math.cos(-48 * Math.PI / 180) * Math.sin(-28 * Math.PI / 180)],
      color: 0xffbd72
    }
  ];
  for (const item of voyagerData) {
    const direction = new THREE.Vector3(...item.direction).normalize();
    const position = direction.clone().multiplyScalar(item.distanceAU * MODEL_UNITS_PER_AU);
    const path = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), position.clone()]),
      new THREE.LineBasicMaterial({
        color: item.color, transparent: true, opacity: 0.34, depthWrite: false, toneMapped: false
      })
    );
    path.name = `${item.name} trajectory · schematic direction`;
    voyagerPathsGroup.add(path);
    const probe = makeVoyagerProbe(item.name, item.color);
    probe.position.copy(position);
    probe.lookAt(position.clone().add(direction));
    probe.name = `${item.name} spacecraft marker · size exaggerated`;
    voyagerGroup.add(probe);
  }
  gridLinesGroup.add(voyagerPathsGroup);
  layerGroups.set('voyager-paths', voyagerPathsGroup);
  root.add(voyagerGroup);
  layerGroups.set('voyagers', voyagerGroup);

  const proximaGroup = new THREE.Group();
  proximaGroup.name = 'Proxima Centauri distance reference';
  const proximaTexture = makeStarTexture();
  const proximaSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: proximaTexture, color: 0xffc28d, transparent: true,
    opacity: 0.9, depthWrite: false, toneMapped: false
  }));
  proximaSprite.position.set(268000 * MODEL_UNITS_PER_AU, 0, 0);
  proximaSprite.scale.set(3400 * MODEL_UNITS_PER_AU, 3400 * MODEL_UNITS_PER_AU, 1);
  proximaSprite.name = 'Proxima Centauri marker · 4.24 light-years · enlarged';
  proximaGroup.add(proximaSprite);
  root.add(proximaGroup);
  layerGroups.set('proxima-centauri', proximaGroup);

  return {
    root,
    setLayerVisible(layerId, visible) {
      const group = layerGroups.get(layerId);
      if (!group) return false;
      group.visible = Boolean(visible);
      // Show Voyagers controls both probe markers and their separate guide lines.
      // The guide-line group is also nested in gridLinesGroup, so grid visibility
      // can hide the two Sun-originating paths without hiding either spacecraft.
      if (layerId === 'voyagers') {
        const paths = layerGroups.get('voyager-paths');
        if (paths) paths.visible = Boolean(visible);
      }
      return true;
    },
    setActiveJourneyStop(stopId) {
      for (const [regionId, objects] of journeyRegionMeshes) {
        const active = stopId === regionId;
        for (const object of objects) {
          const material = object.material;
          if (!material || object.userData.baseOpacity === undefined) continue;
          material.opacity = object.userData.baseOpacity * (active ? 2.35 : 1);
        }
      }
    },
    update() {},
    dispose() {
      proximaTexture.dispose();
    }
  };
}
