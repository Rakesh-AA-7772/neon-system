# NEON System V7 — Major Christmas Release 2
**Release date:** 25 December 2026

## Astronomy and simulation clock
- Added an editable UTC date/time control and a one-click return to current UTC.
- Replaced randomized orbital starting angles with date-dependent JPL approximate Keplerian positions. The 1800–2050 element set is used for 2027.
- Retained elliptical orbits and apply date-specific orbital elements, including eccentricity, inclination, ascending node and perihelion orientation.
- Added a truncated Meeus lunar model for geocentric longitude, latitude, distance and phase-dependent placement. The Moon's plotted position is no longer an arbitrary offset from Earth.
- Planetary and lunar spin uses the signed sidereal periods in the data, preserving retrograde Venus and Uranus. The UTC simulation clock drives positions and rotation.
- Moon distance readouts are calculated from the current Earth–Moon coordinates.

## Physical scale and solar rendering
- Set one linear AU scale of 40 scene units per AU across the Solar System and AU-based deep-space regions.
- The Sun's surface radius is based on its physical radius. Planet markers use measured radii on the same scale; the marker floor remains below actual body radii.
- Mercury's perihelion and aphelion are approximately 33.1 and 50.2 Sun diameters from the Sun's centre.
- Added an animated photospheric plasma/granulation layer and a wider warm corona over the existing Sun texture.
- Preserved the separate normalized Milky Way coordinate frame.

## Controls and cleanup
- Removed the planetary trail renderer and its checkbox.
- Removed the Grid Lines control and keyboard shortcut.
- Show Orbits independently controls planetary orbit paths.
- Kept the zoom range at 0.5–10.
- Applied the same date-dependent ephemeris to the Canvas 2D fallback.
- Updated the PWA cache name, package version, README and in-app release archive.

## Scientific limits
- Planet positions use JPL approximate Keplerian elements, not numerically integrated Horizons vectors. The 1800–2050 element set covers 2027; the extended approximate set is used outside that interval.
- The Moon position uses a shortened Meeus periodic series. It is suitable for a date-aware visual lunar position and phase, not precision navigation or observer-specific topocentric predictions.
- UTC-to-TT uses a fixed 69.184-second current-era offset.
- Belt particles, Voyager markers, heliosphere/Oort representations and the Milky Way presentation remain visual/explanatory layers.
