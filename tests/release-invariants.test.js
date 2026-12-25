import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEEP_SPACE_STOPS,
  OUTBOUND_STOP_IDS,
  HOMEWARD_STOP_IDS,
  MODEL_UNITS_PER_AU
} from '../src/data/deep-space.js';
import { CELESTIAL_BODIES } from '../src/data/solar-system.js';
import { ASTRONOMICAL_SCALE, calculateSolarSystemPositions } from '../src/core/ephemeris.js';

const stopIds = new Set(DEEP_SPACE_STOPS.map((stop) => stop.id));
const deepSpaceSource = readFileSync(new URL('../src/core/deep-space.js', import.meta.url), 'utf8');
const rendererSource = readFileSync(new URL('../src/core/renderer.js', import.meta.url), 'utf8');
const galaxySource = readFileSync(new URL('../src/core/milky-way.js', import.meta.url), 'utf8');
const fallbackSource = readFileSync(new URL('../src/core/renderer-2d.js', import.meta.url), 'utf8');
const htmlSource = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('journey stop identifiers are unique and routes reference real stops', () => {
  assert.equal(stopIds.size, DEEP_SPACE_STOPS.length, 'stop IDs must be unique');
  for (const id of [...OUTBOUND_STOP_IDS, ...HOMEWARD_STOP_IDS]) {
    assert.ok(stopIds.has(id), `route references missing stop: ${id}`);
  }
});

test('outward route reaches the Milky Way after the heliosphere and Voyagers', () => {
  assert.equal(OUTBOUND_STOP_IDS.at(-1), 'milky-way');
  assert.ok(OUTBOUND_STOP_IDS.indexOf('termination-shock') < OUTBOUND_STOP_IDS.indexOf('heliosheath'));
  assert.ok(OUTBOUND_STOP_IDS.indexOf('heliosheath') < OUTBOUND_STOP_IDS.indexOf('heliopause'));
  assert.ok(OUTBOUND_STOP_IDS.indexOf('heliopause') < OUTBOUND_STOP_IDS.indexOf('voyager-2'));
  assert.ok(OUTBOUND_STOP_IDS.indexOf('voyager-2') < OUTBOUND_STOP_IDS.indexOf('voyager-1'));
  assert.ok(OUTBOUND_STOP_IDS.indexOf('voyager-1') < OUTBOUND_STOP_IDS.indexOf('interstellar-space'));
  assert.ok(OUTBOUND_STOP_IDS.indexOf('interstellar-space') < OUTBOUND_STOP_IDS.indexOf('oort-cloud'));
});

test('homeward route begins in the Orion Spur and returns to the Sun', () => {
  assert.equal(HOMEWARD_STOP_IDS[0], 'orion-spur');
  assert.equal(HOMEWARD_STOP_IDS.at(-1), 'sun-close');
  assert.ok(HOMEWARD_STOP_IDS.indexOf('voyager-1') < HOMEWARD_STOP_IDS.indexOf('voyager-2'));
  assert.ok(HOMEWARD_STOP_IDS.indexOf('heliopause') < HOMEWARD_STOP_IDS.indexOf('heliosheath'));
  assert.ok(HOMEWARD_STOP_IDS.indexOf('heliosheath') < HOMEWARD_STOP_IDS.indexOf('termination-shock'));
});

test('Milky Way stops use a dedicated galactic coordinate frame', () => {
  const byId = new Map(DEEP_SPACE_STOPS.map((stop) => [stop.id, stop]));
  assert.equal(byId.get('milky-way')?.coordinateSystem, 'galactic');
  assert.equal(byId.get('orion-spur')?.coordinateSystem, 'galactic');
  assert.notEqual(byId.get('sun-close')?.coordinateSystem, 'galactic');
});

test('planetary orbits are independent; grid and trail controls are removed', () => {
  assert.match(deepSpaceSource, /root\.add\(heliosphereGroup\)/);
  assert.match(deepSpaceSource, /root\.add\(gridLinesGroup\)/);
  assert.match(deepSpaceSource, /heliosphereEnabled && heliosphereStage/);
  assert.match(deepSpaceSource, /gridLinesGroup\.visible = false/);
  assert.match(rendererSource, /line\.visible = state\.showOrbits/);
  assert.doesNotMatch(rendererSource, /showGridLines|showTrails|updateTrails|clearTrails|MAX_TRAIL_POINTS/);
  assert.doesNotMatch(fallbackSource, /showGridLines|showTrails|appendTrail|MAX_TRAIL_POINTS/);
  const controls = htmlSource.slice(htmlSource.indexOf('<div class="switch-grid">'), htmlSource.indexOf('<div class="select-control">'));
  assert.doesNotMatch(controls, /id="showGridLines"|id="showTrails"/);
  assert.doesNotMatch(deepSpaceSource, /wireframe:\s*true/);
  assert.doesNotMatch(galaxySource, /wireframe:\s*true/);
});

test('the shared AU scale maps Mercury perihelion and aphelion to Sun diameters', () => {
  assert.equal(MODEL_UNITS_PER_AU, 40);
  assert.ok(ASTRONOMICAL_SCALE.mercuryPerihelionSolarDiameters > 32.8);
  assert.ok(ASTRONOMICAL_SCALE.mercuryPerihelionSolarDiameters < 33.4);
  assert.ok(ASTRONOMICAL_SCALE.mercuryAphelionSolarDiameters > 49.8);
  assert.ok(ASTRONOMICAL_SCALE.mercuryAphelionSolarDiameters < 50.6);
});

test('sidereal rotation data preserves measured periods and retrograde directions', () => {
  const periods = Object.fromEntries(CELESTIAL_BODIES.map(body => [body.id, body.rotationPeriodHours]));
  assert.equal(periods.mercury, 1407.6);
  assert.equal(periods.venus, -5832.5);
  assert.equal(periods.earth, 23.934);
  assert.equal(periods.moon, 655.7);
  assert.equal(periods.mars, 24.623);
  assert.equal(periods.jupiter, 9.925);
  assert.equal(periods.saturn, 10.7);
  assert.equal(periods.uranus, -17.24);
  assert.equal(periods.neptune, 16.11);
  assert.ok(periods.venus < 0 && periods.uranus < 0, 'retrograde rotation must remain negative');
});

test('date-driven 2027 ephemerides return plausible planetary and lunar distances', () => {
  const utc = Date.UTC(2027, 0, 1);
  const result = calculateSolarSystemPositions(utc);
  const positions = result.positionsAU;
  const radiusAU = (id) => Math.hypot(positions[id].x, positions[id].y, positions[id].z);
  assert.ok(radiusAU('earth') > 0.98 && radiusAU('earth') < 1.02);
  assert.ok(radiusAU('mercury') > 0.30 && radiusAU('mercury') < 0.48);
  assert.ok(result.moonDistanceKm > 350000 && result.moonDistanceKm < 410000);
  assert.ok(result.moonIlluminatedFraction >= 0 && result.moonIlluminatedFraction <= 1);
  const earth = CELESTIAL_BODIES.find((body) => body.id === 'earth');
  const moon = CELESTIAL_BODIES.find((body) => body.id === 'moon');
  assert.ok(moon.visualRadius < earth.visualRadius);
  assert.equal(calculateSolarSystemPositions(Date.UTC(2027, 0, 2)).model, 'JPL approximate elements · 1800–2050');
});

test('the late-December 2026 full Moon and waning phase use the selected UTC date', () => {
  const fullMoon = calculateSolarSystemPositions(Date.UTC(2026, 11, 24, 1, 28));
  const nextDay = calculateSolarSystemPositions(Date.UTC(2026, 11, 25, 12, 51));
  assert.ok(fullMoon.moonIlluminatedFraction > 0.99);
  assert.ok(nextDay.moonIlluminatedFraction > 0.94);
  assert.ok(nextDay.moonIlluminatedFraction < fullMoon.moonIlluminatedFraction);
  assert.notDeepEqual(fullMoon.positionsAU.moon, nextDay.positionsAU.moon);
});

test('WebGL and Canvas fallback share the UTC ephemeris interface', () => {
  assert.match(rendererSource, /calculateSolarSystemPositions/);
  assert.match(fallbackSource, /calculateSolarSystemPositions/);
  assert.match(rendererSource, /setDateTimeUTC/);
  assert.match(fallbackSource, /setDateTimeUTC/);
});

test('all particle point materials use radial sprite textures', () => {
  for (const [name, source] of [
    ['deep-space', deepSpaceSource],
    ['Milky Way', galaxySource],
    ['background', rendererSource]
  ]) {
    const materials = [...source.matchAll(/new THREE\.PointsMaterial\(\{([\s\S]*?)\}\)/g)];
    assert.ok(materials.length > 0, `${name} should define point materials`);
    assert.ok(materials.every((match) => /\bmap\s*:/.test(match[1])),
      `${name} has a square/untextured PointsMaterial`);
  }
});
