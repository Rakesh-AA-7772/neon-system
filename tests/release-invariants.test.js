import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEEP_SPACE_STOPS,
  OUTBOUND_STOP_IDS,
  HOMEWARD_STOP_IDS
} from '../src/data/deep-space.js';

const stopIds = new Set(DEEP_SPACE_STOPS.map((stop) => stop.id));
const deepSpaceSource = readFileSync(new URL('../src/core/deep-space.js', import.meta.url), 'utf8');
const rendererSource = readFileSync(new URL('../src/core/renderer.js', import.meta.url), 'utf8');
const galaxySource = readFileSync(new URL('../src/core/milky-way.js', import.meta.url), 'utf8');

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

test('grid overlays and scientific heliosphere boundaries are separate layers', () => {
  assert.match(deepSpaceSource, /root\.add\(heliosphereGroup\)/);
  assert.match(deepSpaceSource, /root\.add\(gridLinesGroup\)/);
  assert.match(deepSpaceSource, /heliosphereEnabled && heliosphereStage/);
  assert.match(deepSpaceSource, /gridLinesGroup\.visible = gridLinesVisible/);
  assert.match(rendererSource, /state\.showGridLines && state\.showOrbits/);
  assert.doesNotMatch(deepSpaceSource, /wireframe:\s*true/);
  assert.doesNotMatch(galaxySource, /wireframe:\s*true/);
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
