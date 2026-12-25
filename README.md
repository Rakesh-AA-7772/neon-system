# NEON System — Solar System & Deep-Space Explorer

A cinematic, interactive Solar System visualizer built with Vite and Three.js.

## V7 release — Major Christmas Release 2 · 25 December 2026

V7 makes the Solar System scene date-driven instead of animating planets from randomized starting angles. It keeps the Three.js experience, deep-space journey, existing textures, responsive controls and original soundtrack.

- Planet positions use JPL approximate Keplerian elements. The 1800–2050 element set covers 2027; JPL's extended element set is used outside this interval.
- Added a UTC date/time selector, a current-UTC shortcut and a shared simulation clock. Changing the date updates the planets and Moon immediately.
- Added an approximate Meeus lunar series for geocentric longitude, latitude, distance and phase-dependent placement. It is a visualization model, not a precision lunar ephemeris.
- Planet rotation now uses the signed sidereal periods in the data model, including retrograde Venus and Uranus. Positions and spin advance from one simulation clock.
- Increased the common AU scene scale to 40 units per AU. The Sun radius uses its physical radius on this same scale; Mercury's perihelion/aphelion are approximately 33.1/50.2 solar diameters from the Sun's centre.
- Planet markers use measured physical radii with a small stated visibility floor where a true-size rendering would be sub-pixel. Measured diameters remain in the planet profiles.
- Added animated photospheric plasma granulation and a warmer corona over the existing Sun texture.
- Removed the trail renderer and its control. Removed the Grid Lines control and shortcut. Show Orbits now independently controls planetary paths.
- Applied the date-based ephemeris to the Canvas 2D compatibility renderer. Existing AU-based deep-space layers use the updated scene scale; the Milky Way remains separately normalized.

The planetary implementation uses JPL approximate Keplerian elements, not numerically integrated Horizons vectors. The Moon uses a shortened Meeus periodic series, and UTC is converted to TT with a fixed current-era offset. Treat the scene as a date-aware educational visualizer, not a navigation-grade ephemeris.

## Validation

Run the release checks locally with:

```bash
npm test
npm run build
```

The repository does not currently track a `package-lock.json`. CI therefore continues to use `npm install`; switching to `npm ci` is intentionally deferred until a complete lockfile can be generated and committed. `npm ci` without that lockfile would fail rather than improve reproducibility.

## Features

- Real 3D textured Sun, eight planets and the Moon
- Planetary orbit paths positioned from NASA's published mean Sun distances in AU
- Eccentric elliptical paths and orbital inclinations for a more realistic layout
- Average distance labels and a distance reference panel in AU and kilometres
- Full System, Inner System and Extended System camera views; all preserve the same linear AU coordinates
- Main asteroid belt sampled between 2.2–3.3 AU and Kuiper Belt samples between 30–50 AU, with a separate scattered-disk sample extending toward 1,000 AU
- Approximate heliosphere boundaries, Voyager 1 and 2 position snapshots, a conceptual Oort Cloud and a Proxima Centauri distance reference
- A camera-driven scale journey through real AU coordinates, including a 40 AU Pale Blue Dot viewpoint, the termination shock, heliosheath and heliopause, and an interstellar-medium stage
- Stage-specific, optional explanatory solar-wind streamlines inside the heliosphere journey
- A contextual Voyager Mission Control disclosure with distance, speed, radio light-time, mission elapsed clocks and instrument-state snapshot
- Fresnel-rim atmospheric shells for Venus, Earth, Mars, Uranus and Neptune
- A drifting procedural cloud layer over Earth, layered Saturn ring bands, Jupiter's Great Red Spot and Mars polar cap accents
- Planetary physical-property profiles: equatorial diameter, mass, gravity and mean density
- Two GPU-shaded procedural nebula shells, animated with layered 3D noise rather than a flat background image
- Three spherical star layers at distinct distances, with filtered radial sprites, drag-linked rotation and camera-movement parallax
- Ambient deep-space animation continues while orbital motion is paused
- Eased camera focus transitions
- Drag to rotate, scroll or slider to zoom, and click a planet for its details
- Pause, simulation time-scale, UTC date/time, focus-object, independent orbit and label controls
- Performance mode with reduced sphere detail, fewer stars, disabled atmosphere layers, 1.0 pixel ratio and a 30 FPS cap
- No real-time shadows or post-processing effects
- WebGL 2 renderer with a Canvas 2D compatibility fallback
- Original NEON background soundtrack with looped playback, autoplay-policy fallback and a compact pause/resume control
- Clean, branded cinematic PNG export
- Responsive mobile controls, touch rotation and pinch zoom
- Installable PWA with dedicated 192 px and 512 px PNG icons; its service-worker cache is versioned for V7.

## Scientific scale notes

- Planetary mean Sun distances use NASA Planet Compare's published Orbit Distance values in kilometres. AU values are derived relative to Earth's 149,598,262 km mean distance; these represent orbital semi-major axes, not instantaneous planet-to-Sun distances.
- The 3D orbit paths share one linear AU scale and use the selected-date JPL approximate semi-major axes, eccentricities, inclinations and orbital orientation. No orbit is compressed or expanded to make the outer planets appear closer.
- Full System fits the complete planetary ellipses through Neptune's aphelion (about 30.36 AU). Inner System uses the same coordinates and scale, but frames Mercury through Mars.
- Planetary positions and the Sun's physical radius use one linear AU scale (40 scene units per AU). A small marker floor keeps sub-pixel planets visible; measured diameters remain in the profiles. Heliosphere/Oort geometry remains explanatory, and the Milky Way retains its own normalized galactic frame.
- The Moon's displayed Earth separation is also enlarged for visibility; its real average distance (384,400 km) is shown in its profile and tooltip.
- Orbital motion uses simplified Kepler-style ellipses and illustrative starting phases. It is not a date-specific ephemeris or a prediction of exact current planetary positions.

### Sources

- NASA, [Planet Compare — Orbit Distance](https://solarsystem.nasa.gov/planet-compare/)
- NASA, [Asteroid Facts — Main Belt](https://science.nasa.gov/solar-system/asteroids/facts/)
- NASA, [Kuiper Belt Facts](https://science.nasa.gov/solar-system/kuiper-belt/facts/)
- NASA, [Components of the Heliosphere](https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/)
- NASA, [The Milky Way Galaxy](https://science.nasa.gov/resource/the-milky-way-galaxy/)
- NASA, [Galaxies](https://science.nasa.gov/universe/galaxies/)
- NASA, [Oort Cloud Facts](https://science.nasa.gov/solar-system/oort-cloud/facts/)
- NASA, [Voyager Mission Status and Locations](https://science.nasa.gov/specials/apps/voyager-vital-signs/table/)
- NASA JPL, [Planetary Physical Parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html)
- NASA NSSDC, [Planetary Fact Sheet — Metric](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)
- NASA NSSDC, [Planetary Fact Sheet Notes — mean distance and semi-major axis](https://nssdc.gsfc.nasa.gov/planetary/factsheet/planetfact_ratio_notes.html)
- NASA, [Planet Sizes and Locations](https://science.nasa.gov/solar-system/planets/planet-sizes-and-locations-in-our-solar-system/)
- NASA, [The Solar System — mean planetary distances and orbital data](https://science.nasa.gov/learn/basics-of-space-flight/chapter1-2/)

## Run locally

Requirements: Node.js 18+ and npm.

```bash
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

Vercel build command: `npm run build`. Output directory: `dist`.

## Project structure

```text
public/
  audio/
  textures/
src/
  core/
    deep-space.js
    milky-way.js
    math.js
    renderer.js
    renderer-2d.js
  data/
    deep-space.js
    solar-system.js
  services/
    audio.js
  ui/
    controls.js
    deep-space-journey.js
    exploration-hud.js
    planet-modal.js
  main.js
  style.css
index.html
package.json
vite.config.js
```

## Performance approach

- Reuses one sphere geometry for body surfaces and atmosphere shells.
- Loads each surface texture once and reuses it.
- Builds orbit paths once rather than regenerating them every frame.
- Uses three batched `THREE.Points` layers and two low-polygon procedural nebula shells to create a lightweight 3D environment.
- Caps device pixel ratio, adapts antialiasing to smaller devices, and skips rendering while the document is hidden.
- Performance Mode simplifies geometry, reduces the layered star count, hides atmosphere effects, uses a 1.0 pixel ratio and caps rendering at 30 FPS.
- Real-time shadows, bloom and post-processing are intentionally disabled.

## Assets

Texture and audio files are served from `public/textures/` and `public/audio/`. Keep names and letter casing in sync with the paths in the data module and audio selector. Confirm redistribution rights for third-party media before publishing.


## Planet exploration mode

- Select any planet or the Sun to enter a close-up view with a smooth camera dolly and selected-body camera orbit.
- Drag in exploration mode to orbit the camera around the selected body; scroll or use the zoom slider to move closer or farther away.
- Returning from exploration restores the previous overview framing, focus, zoom and orientation.
- Use the exploration HUD to browse previous/next worlds, review measured physical properties and sunlight travel time, or open the full fact sheet.
- Press Escape or use Return to Solar System to move back to the orbital overview.
- The HUD reuses the current scene, meshes, materials and textures. It does not create another WebGL scene or add a post-processing pipeline.
- The Canvas 2D compatibility renderer supports the same basic exploration flow.


## Extended Solar System, interstellar scale journey and Milky Way atlas

- Planet and small-body orbital positions use one linear AU-to-scene conversion. The Extended System view frames the main Kuiper Belt through 55 AU without changing any planetary coordinates.
- The main asteroid belt is sampled between 2.2 and 3.3 AU. Its points and named asteroid markers are enlarged for legibility; the particle sample is illustrative, static and not a census or date-specific ephemeris.
- The Kuiper Belt is shown as a thick disk from about 30 to 50 AU. A separate, sparse scattered-disk sample extends toward 1,000 AU.
- The termination shock (~90 AU) and heliopause (~120 AU) are approximate conceptual surfaces. The heliosheath is the broad region between them. These boundaries are asymmetric and vary with direction and solar conditions; the geometry is an educational envelope, not a surveyed spherical wall.
- The journey frames the shock, sheath and heliopause from outside the conceptual envelope so the boundaries and the intervening volume are visible. A stage highlight distinguishes the selected boundary/region; the solar-wind cavity, boundary meshes and heliosheath volume remain illustrative.
- Voyager 1 and Voyager 2 positions use the NASA mission-status snapshot dated 20 December 2026. Both have crossed the heliopause and are in interstellar space. Their heliocentric distances are the reference values; plotted directions are schematic and spacecraft models are enlarged.
- The interstellar-medium stop adds a sparse procedural gas-and-dust sample beyond the heliopause. It is a visual aid, not a gas-density map or plasma simulation.
- The Oort Cloud is an estimated, roughly spherical comet reservoir, not a directly mapped surface. The visualization illustrates a possible range of 2,000–100,000 AU and does not claim a known particle density. The Voyager spacecraft are still far inside this hypothesized distant reservoir.
- Proxima Centauri is included as a distance reference at approximately 4.24 light-years. The star marker is enlarged and is not a size model.
- The Milky Way stop switches to a dedicated normalized galactic coordinate frame: a central bulge, elongated stellar bar, two major spiral arms, secondary arms, the Orion Spur, and an annotated Sun location. Its synthetic stars and arm geometry are explanatory rather than a star-by-star catalogue.
- The outward route ends at the Milky Way. The inward route zooms from the Orion Spur through Proxima Centauri, the Oort Cloud, interstellar medium, Voyager 1 and 2, heliopause, heliosheath, termination shock, Pale Blue Dot, Kuiper Belt, asteroid belt, planetary system and final Sun close-up.
- Galactic scene units are deliberately separate from Solar System AU units. This protects the precision of the AU-based planetary and heliosphere model; the Milky Way's galaxy-wide dimensions are stated in light-years instead.
- The camera journey does not compress or logarithmically remap AU coordinates. Spacecraft, debris and star markers are enlarged for legibility. Small-body sample points are static illustrations rather than simulated rigid-ring motion..

## Automated verification

GitHub Actions runs the Vite production build on pushes to `main` and on pull requests targeting `main`. This catches JavaScript and bundling errors before release.

## Voyager look-back and mission console

- The Pale Blue Dot stop places the camera about 40 AU from the Sun and looks back toward the planetary system. It is an educational camera-scale recreation, not an exact reconstruction of Voyager 1's 1990 camera attitude, optical response or ephemeris.
- NASA's original Pale Blue Dot photograph was taken on 14 February 1990 from about 3.7 billion miles (6 billion kilometres) away. The image is linked from the journey panel and credited to NASA/JPL-Caltech.
- The heliosphere journey distinguishes the termination shock, heliosheath and heliopause. The heliosheath stop uses 105 AU only as a convenient camera focus between approximate boundaries; it is not a measured boundary.
- Solar-wind streamlines are understated explanatory paths grouped with the existing heliosphere layer. They are not a magnetohydrodynamic simulation or a live measurement of the solar wind.
- Voyager mission distances, speed estimates and Earth-to-spacecraft one-way radio light times are displayed as a dated NASA vital-signs snapshot (20 December 2026), not as real-time telemetry. The mission elapsed counters are calculated in the browser from each spacecraft's published launch timestamp.
- Instrument states follow the NASA status table updated 17 April 2026. They can change as NASA powers instruments down to conserve spacecraft energy; the panel links to the live NASA status page for the latest published data.

Additional NASA references:
- NASA, [Voyager 1's Pale Blue Dot](https://science.nasa.gov/mission/voyager/voyager-1s-pale-blue-dot/)
- NASA, [Voyager Vital Signs Table](https://science.nasa.gov/specials/apps/voyager-vital-signs/table/)
- NASA, [Where Are Voyager 1 and 2 Now?](https://science.nasa.gov/mission/voyager/where-are-voyager-1-and-voyager-2-now/)
- NASA, [Components of the Heliosphere](https://science.nasa.gov/learn/heat/resource/components-of-the-heliosphere/)


## Version 5 release — 21 December 2026

NEON System V5 adds the original `public/neonsystem.mp3` soundtrack, a branded `bg.jpg` sidebar mark, improved focus-object camera framing, an independent solar-wind field-line visibility control, clean cinematic PNG exports and a compact Connect with Me menu. The scene status now reports the active focus and view mode, and keyboard shortcuts are available for grid lines (G), orbits (O), trails (T), labels (L), animation pause (Space) and the sidebar (H).

### V5 scientific scale clarification

Planetary orbital coordinates continue to use the same linear AU conversion and NASA-referenced mean Sun distances. No inner orbit has been compressed, expanded or logarithmically remapped. The Sun and planets use enlarged display radii for visibility, so rendered body diameters are not on the same physical scale as the orbital distances. The Sun's visual marker and corona have been reduced to help the inner planets remain visually distinct. The schematic solar-wind streamlines can be hidden independently and are omitted from PNG exports.

### Version history

- **V1 — First orbit:** the original interactive Solar System visualizer and the foundation for the later rebuild.
- **V2 — 3D scientific foundation:** modular Vite/Three.js architecture, textured celestial bodies, NASA-referenced AU distances and elliptical/inclined orbit paths.
- **V3 — Planetary exploration:** close-up camera exploration, scientific fact sheets, physical-property profiles, procedural 3D space, atmospheric and surface details, and performance-aware rendering.
- **V4 — Beyond Neptune:** asteroid and Kuiper Belt layers, heliosphere and Voyager context, interstellar scale journey, Pale Blue Dot, PWA installation, mobile gestures, search, light-time readouts and shareable views.
- **V5 — Stellar release:** original NEON ambience, updated identity, more reliable focus framing, field-line toggle, cinematic exports, live scene context, keyboard shortcuts and developer links.

> THANKS FOR SHOWING UP! DO FOLLOW ME, AND CHECK MY OTHER WORK.


## Previous milestone — NEON System v5.1 — 21 December 2026

The Christmas v5.1 release expands the scale journey beyond the Voyager spacecraft and into the Milky Way. The heliosphere is now framed as a readable, layered region; the interstellar medium has its own stop; and a procedural barred-spiral Milky Way scene introduces the Galactic Centre, stellar bar, spiral-arm structure, Orion Spur and Sun location. The galaxy uses a separate normalized coordinate frame, preserving the existing linear AU model.

### Inward journey

At the Milky Way, the inward route follows the Orion Spur → Proxima Centauri → Oort Cloud → interstellar medium → Voyager 1 → Voyager 2 → heliopause → heliosheath → termination shock → Pale Blue Dot viewpoint → Kuiper Belt → asteroid belt → planetary system → Sun. Scroll-wheel and pinch zoom can advance through the inward route; the HUD also provides a direct start control at the galactic overview.

### Rendering and science boundaries

- The heliosphere boundaries are not perfect spheres; the display uses a restrained conceptual envelope to make the three regions visible, not a directional plasma model.
- Voyager positions and mission statistics are dated snapshots, not live telemetry. Both spacecraft have crossed the heliopause, but they have not crossed the hypothesized Oort Cloud.
- The Milky Way's stellar points, arms, Local Bubble and central-region markers are procedural explanatory geometry. They do not claim precise star catalogues, physical diameters or an exact reconstruction of galactic morphology.
- The galaxy and Solar System use separate camera/coordinate frames because a single float-based scene cannot usefully show AU-scale planetary detail and a 100,000-light-year galactic disk at the same numerical precision.



- The two Voyager trajectory guide lines now follow Show grid lines, while the spacecraft markers remain controlled separately by the Voyager layer checkbox.
- Switching Full, Inner and Extended view modes preserves the selected focus object and zoom. The Inner view uses more of the canvas while retaining the same linear AU positions.
- The Moon's displayed radius is now exactly 1/3.7 of Earth's displayed radius. Its overview separation from Earth remains enlarged for visibility and is explicitly described as such.
- The Sun's display marker is more prominent. Body diameters remain visually enhanced and are not presented as a single physical size-to-distance scale.
