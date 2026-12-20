# Neon System — Solar System Visualizer

A cinematic, interactive Solar System visualizer built with Vite and Three.js.

## Features

- Real 3D textured Sun, eight planets and the Moon
- Planetary orbit paths positioned from NASA's published mean Sun distances in AU
- Eccentric elliptical paths and orbital inclinations for a more realistic layout
- Average distance labels and a distance reference panel in AU and kilometres
- Full System and Inner System camera views; both preserve the same linear AU coordinates
- Fresnel-rim atmospheric shells for Venus, Earth, Mars, Uranus and Neptune
- A drifting procedural cloud layer over Earth, layered Saturn ring bands, Jupiter's Great Red Spot and Mars polar cap accents
- Planetary physical-property profiles: equatorial diameter, mass, gravity and mean density
- Two GPU-shaded procedural nebula shells, animated with layered 3D noise rather than a flat background image
- Three spherical star layers at distinct distances, with drag-linked rotation and camera-movement parallax
- Ambient deep-space animation continues while orbital motion is paused
- Eased camera focus transitions
- Drag to rotate, scroll or slider to zoom, and click a planet for its details
- Pause, time-scale, focus-object, orbit, trail and label controls
- Performance mode with reduced sphere detail, fewer stars, disabled atmosphere layers, 1.0 pixel ratio and a 30 FPS cap
- No real-time shadows or post-processing effects
- WebGL 2 renderer with a Canvas 2D compatibility fallback
- Optional background audio (starts only after pressing Play)
- PNG export of the rendered view and responsive mobile controls

## Scientific scale notes

- Planetary mean Sun distances use NASA Planet Compare's published Orbit Distance values in kilometres. AU values are derived relative to Earth's 149,598,262 km mean distance; these represent orbital semi-major axes, not instantaneous planet-to-Sun distances.
- The 3D orbit paths share one linear AU scale and use each planet's semi-major axis, eccentricity and inclination. No orbit is compressed or expanded to make the outer planets appear closer.
- Full System fits the complete planetary ellipses through Neptune's aphelion (about 30.36 AU). Inner System uses the same coordinates and scale, but frames Mercury through Mars.
- Camera framing changes only what is visible. Planet display radii use a documented compressed mapping derived from measured physical radii; they are not drawn at the same scale as the linear AU orbit paths. Measured diameters remain visible in exploration profiles.
- The Moon's displayed Earth separation is also enlarged for visibility; its real average distance (384,400 km) is shown in its profile and tooltip.
- Orbital motion uses simplified Kepler-style ellipses and illustrative starting phases. It is not a date-specific ephemeris or a prediction of exact current planetary positions.

### Sources

- NASA, [Planet Compare — Orbit Distance](https://solarsystem.nasa.gov/planet-compare/)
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
    math.js
    renderer.js
    renderer-2d.js
  data/
    solar-system.js
  services/
    audio.js
  ui/
    controls.js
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


## Automated verification

GitHub Actions runs the Vite production build on pushes to `main` and on pull requests targeting `main`. This catches JavaScript and bundling errors before release.
