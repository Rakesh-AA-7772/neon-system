/**
 * Deep-space reference zones for NEON System.
 * All spatial positions and boundaries use real AU coordinates.
 * Oort Cloud and heliosphere surfaces are scientific concepts/approximations.
 *
 * Sources:
 * NASA asteroid belt: https://science.nasa.gov/solar-system/asteroids/facts/
 * NASA Kuiper Belt: https://science.nasa.gov/solar-system/kuiper-belt/facts/
 * NASA heliosphere: https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/
 * NASA Oort Cloud: https://science.nasa.gov/solar-system/oort-cloud/facts/
 * NASA Voyager status: https://science.nasa.gov/specials/apps/voyager-vital-signs/table/
 */
export const MODEL_UNITS_PER_AU = 1.15;
export const AU_KM = 149_597_870.7;
export const AU_LIGHT_SECONDS = 499.004783836;

export const DEEP_SPACE_RANGES = Object.freeze({
  asteroidBelt: Object.freeze({ innerAU: 2.2, outerAU: 3.3 }),
  kuiperBelt: Object.freeze({ innerAU: 30, outerAU: 50 }),
  scatteredDisk: Object.freeze({ innerAU: 50, outerAU: 1000 }),
  terminationShockAU: 90,
  heliopauseAU: 120,
  oortInnerAU: 2000,
  oortOuterAU: 100000,
  proximaCentauriLightYears: 4.24
});

const DEG = Math.PI / 180;
const voyager1DistanceAU = 172.69632562;
const voyager2DistanceAU = 144.78008165;
const voyager1Latitude = 35 * DEG;
const voyager2Latitude = -48 * DEG;
const voyager1Direction = [
  Math.cos(voyager1Latitude) * Math.cos(14 * DEG),
  Math.sin(voyager1Latitude),
  Math.cos(voyager1Latitude) * Math.sin(14 * DEG)
];
const voyager2Direction = [
  Math.cos(voyager2Latitude) * Math.cos(-28 * DEG),
  Math.sin(voyager2Latitude),
  Math.cos(voyager2Latitude) * Math.sin(-28 * DEG)
];

export const DEEP_SPACE_STOPS = Object.freeze([
  Object.freeze({
    id: 'solar-neighborhood',
    name: 'Planetary system',
    category: 'STARTING POINT',
    distanceAU: 0,
    distanceText: '0–30.1 AU · planetary zone',
    lightTimeText: 'Earth receives sunlight in about 8 min 19 s',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 39,
    visibleExtentAU: 35,
    description: 'Begin at the Sun and travel outward through the eight planets. The same linear AU coordinates used by the planetary model remain active throughout this expedition.',
    scienceNote: 'The planets are not drawn at literal diameter-to-orbit scale. Their orbital locations remain linear in AU; body and spacecraft markers are enlarged for visibility.',
    nasaUrl: 'https://science.nasa.gov/solar-system/'
  }),
  Object.freeze({
    id: 'asteroid-belt',
    name: 'Main asteroid belt',
    category: 'ROCKY DEBRIS REGION',
    distanceAU: 2.75,
    distanceText: '2.2–3.3 AU · mean region',
    lightTimeText: 'Sunlight takes about 23 minutes to reach the belt centre',
    focusAU: [2.75, 0, 0],
    cameraDistanceAU: 2.35,
    visibleExtentAU: 4.5,
    description: 'A broad, sparse population of rocky and metallic bodies between Mars and Jupiter. Most known asteroids occupy this region, but the belt is not a dense wall of rocks.',
    scienceNote: 'The belt particles are a visual sample, not every asteroid. Their displayed sizes and spacing are enlarged; the belt boundaries are plotted at their real AU distances.',
    nasaUrl: 'https://science.nasa.gov/solar-system/asteroids/facts/'
  }),
  Object.freeze({
    id: 'kuiper-belt',
    name: 'Kuiper Belt',
    category: 'TRANS-NEPTUNIAN REGION',
    distanceAU: 40,
    distanceText: '30–50 AU · main belt',
    lightTimeText: 'Sunlight takes about 5 hours 33 minutes to reach 40 AU',
    focusAU: [40, 0, 0],
    cameraDistanceAU: 19,
    visibleExtentAU: 65,
    description: 'A thick, doughnut-shaped region beyond Neptune containing icy remnants from the Solar System’s formation. Pluto and many other small worlds orbit here.',
    scienceNote: 'The main Kuiper Belt occupies roughly 30–50 AU. The scattered disk extends much farther, in some cases toward 1,000 AU; it is a distinct population.',
    nasaUrl: 'https://science.nasa.gov/solar-system/kuiper-belt/facts/'
  }),
  Object.freeze({
    id: 'pale-blue-dot',
    name: 'Pale Blue Dot',
    category: 'HISTORIC VOYAGER VIEWPOINT',
    distanceAU: 40.1,
    distanceText: 'About 40 AU from the Sun · 14 February 1990',
    lightTimeText: 'Sunlight takes about 5 h 33 min to travel 40 AU',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 40.1,
    cameraYaw: 0,
    cameraPitch: 0.025,
    visibleExtentAU: 58,
    description: 'Travel to a viewpoint about 40 AU from the Sun and look back toward the planetary system. This recreates the scale of Voyager 1’s historic look-back, when Earth appeared as a tiny point of light.',
    scienceNote: 'NASA’s Pale Blue Dot photograph was taken on 14 February 1990 from about 3.7 billion miles (6 billion km) away. This camera view is a scale illustration, not a reconstruction of the spacecraft’s exact attitude or camera optics.',
    nasaUrl: 'https://science.nasa.gov/mission/voyager/voyager-1s-pale-blue-dot/'
  }),
  Object.freeze({
    id: 'termination-shock',
    name: 'Termination shock',
    category: 'HELIOSPHERE BOUNDARY',
    distanceAU: 90,
    distanceText: 'About 90 AU · approximate',
    lightTimeText: 'Sunlight takes about 12 hours 28 minutes to travel 90 AU',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 250,
    visibleExtentAU: 150,
    description: 'The solar wind slows abruptly as it begins to feel the pressure of the surrounding interstellar medium. This boundary is not a perfect sphere and varies with direction and solar conditions.',
    scienceNote: 'Shown as an approximate heliospheric surface. NASA mission observations place the termination shock at different distances along the Voyager trajectories.',
    nasaUrl: 'https://science.nasa.gov/mission/voyager/interstellar-mission/'
  }),
  Object.freeze({
    id: 'heliosheath',
    name: 'Heliosheath',
    category: 'SLOWING SOLAR WIND',
    distanceAU: 105,
    distanceText: 'Between the approximate 90–120 AU boundaries',
    lightTimeText: 'About 14 h 34 min to the illustrative 105 AU midpoint',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 292,
    visibleExtentAU: 155,
    description: 'The broad region between the termination shock and heliopause. Here the solar wind has slowed, heated and become more compressed as it interacts with the surrounding interstellar environment.',
    scienceNote: '105 AU is only a camera focus inside the region, not a measured boundary. The heliosheath has no single universal radius and its shape changes with direction and solar conditions.',
    nasaUrl: 'https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/'
  }),
  Object.freeze({
    id: 'heliopause',
    name: 'Heliopause',
    category: 'SOLAR WIND BOUNDARY',
    distanceAU: 120,
    distanceText: 'About 120 AU · approximate',
    lightTimeText: 'Sunlight takes about 16 hours 38 minutes to travel 120 AU',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 340,
    visibleExtentAU: 175,
    description: 'The heliopause marks where the outward pressure of the solar wind is balanced by the surrounding interstellar medium. Beyond it, Voyager probes sample interstellar space.',
    scienceNote: 'The heliopause is the edge of the solar-wind bubble, not the outer gravitational edge of the Solar System. The Oort Cloud lies much farther out.',
    nasaUrl: 'https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/'
  }),
  Object.freeze({
    id: 'voyager-2',
    name: 'Voyager 2',
    category: 'INTERSTELLAR SPACECRAFT',
    distanceAU: voyager2DistanceAU,
    distanceText: '144.780 AU from the Sun · NASA snapshot',
    lightTimeText: 'Earth-to-probe radio light time: 20 h 09 min 59 s',
    focusAU: voyager2Direction.map((component) => component * voyager2DistanceAU),
    cameraDistanceAU: 3.5,
    visibleExtentAU: 220,
    description: 'Launched in 1977, Voyager 2 crossed the heliopause in November 2018. It followed a different path from Voyager 1 and is traveling below the planetary orbital plane.',
    scienceNote: 'Distance snapshot dated 20 December 2026 from NASA’s Voyager mission-status table. The plotted direction is schematic; the heliocentric distance is the measured reference value.',
    nasaUrl: 'https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/'
  }),
  Object.freeze({
    id: 'voyager-1',
    name: 'Voyager 1',
    category: 'INTERSTELLAR SPACECRAFT',
    distanceAU: voyager1DistanceAU,
    distanceText: '172.696 AU from the Sun · NASA snapshot',
    lightTimeText: 'Earth-to-probe radio light time: 24 h 02 min 50 s',
    focusAU: voyager1Direction.map((component) => component * voyager1DistanceAU),
    cameraDistanceAU: 3.5,
    visibleExtentAU: 245,
    description: 'Voyager 1 crossed the heliopause in August 2012 and is the most distant human-made spacecraft. In November 2026 it reached the one-light-day milestone from Earth.',
    scienceNote: 'Distance snapshot dated 20 December 2026 from NASA’s Voyager mission-status table. The plotted direction is schematic; the heliocentric distance is the measured reference value.',
    nasaUrl: 'https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/'
  }),
  Object.freeze({
    id: 'interstellar-space',
    name: 'Interstellar medium',
    category: 'BETWEEN THE STARS',
    distanceAU: 600,
    distanceText: 'Illustrative viewpoint · 600 AU from the Sun',
    lightTimeText: 'Sunlight takes about 3 days 11 hours to travel 600 AU',
    focusAU: [600, 0, 0],
    cameraDistanceAU: 1050,
    visibleExtentAU: 1900,
    description: 'Beyond the heliopause, the Voyagers measure the interstellar medium: the extremely thin mixture of gas, dust, charged particles and magnetic fields between stars. It is not an empty void, but it is far thinner than the air around Earth.',
    scienceNote: 'This is a representative deep-interstellar viewpoint, not a new hard boundary. The interstellar medium begins just outside the heliopause; the Oort Cloud is a much larger, hypothesized comet reservoir that overlaps this broader region.',
    nasaUrl: 'https://science.nasa.gov/mission/voyager/interstellar-mission/'
  }),
  Object.freeze({
    id: 'oort-cloud',
    name: 'Oort Cloud',
    category: 'HYPOTHESIZED COMET RESERVOIR',
    distanceAU: null,
    distanceText: 'Estimated range: 2,000–100,000 AU',
    lightTimeText: 'Light travel time: roughly 11.6 days to 1.58 years',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 265000,
    visibleExtentAU: 115000,
    description: 'A theorized, roughly spherical reservoir of icy bodies surrounding the planetary system. Its full shape and population have not been directly mapped; it is inferred from the paths of long-period comets.',
    scienceNote: 'The inner and outer limits are estimates, not sharp walls. NASA describes possible inner edges around 2,000–5,000 AU and outer reaches from around 10,000 up to 100,000 AU.',
    nasaUrl: 'https://science.nasa.gov/solar-system/oort-cloud/facts/'
  }),
  Object.freeze({
    id: 'proxima-centauri',
    name: 'Proxima Centauri',
    category: 'NEAREST STAR SYSTEM',
    distanceAU: 268000,
    distanceText: 'About 4.24 light-years · ~268,000 AU',
    lightTimeText: 'Light takes about 4.24 years to arrive',
    focusAU: [268000, 0, 0],
    cameraDistanceAU: 85000,
    visibleExtentAU: 300000,
    description: 'Proxima Centauri is the nearest known star beyond the Sun. Its distance gives a final scale reference beyond the estimated outer reach of the Oort Cloud.',
    scienceNote: 'The star marker is deliberately enlarged and placed along a schematic direction. Its distance is the scientific reference; the rendered marker is not a star-size model.',
    nasaUrl: 'https://science.nasa.gov/'
  }),
  Object.freeze({
    id: 'milky-way',
    name: 'The Milky Way',
    category: 'OUR HOME GALAXY',
    coordinateSystem: 'galactic',
    distanceAU: null,
    distanceText: 'A barred spiral galaxy · more than 100,000 light-years across',
    lightTimeText: 'Light needs over 100,000 years to cross the galactic disk',
    focusScene: [0, 0, 0],
    cameraDistanceScene: 230,
    visibleExtentScene: 104,
    cameraYaw: 0,
    cameraPitch: 1.16,
    description: 'The Solar System is one tiny member of the Milky Way: a vast barred spiral of stars, gas and dust. The view opens above the galactic disk, revealing its central bar, spiral structure and our small position in the Orion Spur.',
    scienceNote: 'The galaxy is rendered in a separate normalized coordinate frame so its light-year scale does not corrupt the precision of the AU-scale Solar System. Spiral arms and the Sun marker are an educational model, not a star-by-star map.',
    nasaUrl: 'https://science.nasa.gov/resource/the-milky-way-galaxy/'
  }),
  Object.freeze({
    id: 'orion-spur',
    name: 'The Orion Spur',
    category: 'OUR GALACTIC ADDRESS',
    coordinateSystem: 'galactic',
    distanceAU: null,
    distanceText: 'About 26,000 light-years from the Galactic Centre',
    lightTimeText: 'The Sun takes roughly 230–240 million years to orbit the galaxy',
    focusScene: [55, 0, 18],
    cameraDistanceScene: 14,
    visibleExtentScene: 20,
    cameraYaw: 0,
    cameraPitch: 0.92,
    description: 'Zoom into the small, partial Orion Spur, also called the Local Arm. Our Sun sits here between the larger Sagittarius and Perseus arms—not at the galactic centre and not on one of the two dominant arms.',
    scienceNote: 'The Sun’s galactic position and the detailed structure of the Milky Way are reconstructed from observations. This close view is a normalized illustration of the local region, not a literal survey of every nearby star.',
    nasaUrl: 'https://science.nasa.gov/resource/the-milky-way-galaxy/'
  }),
  Object.freeze({
    id: 'sun-close',
    name: 'The Sun',
    category: 'HOME · FINAL DESTINATION',
    distanceAU: 0,
    distanceText: '0 AU · the centre of our planetary system',
    lightTimeText: 'Sunlight reaches Earth in about 8 minutes 19 seconds',
    focusAU: [0, 0, 0],
    cameraDistanceAU: 3.2,
    visibleExtentAU: 7,
    cameraYaw: 0,
    cameraPitch: 0.20,
    description: 'The journey returns to the star that connects every scale we crossed: the Sun. From here, the planets, the heliosphere and our place in the Milky Way all belong to one connected system.',
    scienceNote: 'This final close view is intentionally framed for exploration. The Sun’s displayed size and camera distance are visual aids; the planetary orbit positions elsewhere in NEON remain linear in AU.',
    nasaUrl: 'https://science.nasa.gov/sun/'
  })
]);


/** The normal outward expedition ends at the Milky Way overview. */
export const OUTBOUND_STOP_IDS = Object.freeze([
  'solar-neighborhood',
  'asteroid-belt',
  'kuiper-belt',
  'pale-blue-dot',
  'termination-shock',
  'heliosheath',
  'heliopause',
  'voyager-2',
  'voyager-1',
  'interstellar-space',
  'oort-cloud',
  'proxima-centauri',
  'milky-way'
]);

/** The inward zoom revisits every major scale landmark and finishes at the Sun. */
export const HOMEWARD_STOP_IDS = Object.freeze([
  'orion-spur',
  'proxima-centauri',
  'oort-cloud',
  'interstellar-space',
  'voyager-1',
  'voyager-2',
  'heliopause',
  'heliosheath',
  'termination-shock',
  'pale-blue-dot',
  'kuiper-belt',
  'asteroid-belt',
  'solar-neighborhood',
  'sun-close'
]);
