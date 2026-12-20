// The valley: terrain colours, the river, road, town, mountains, and every
// placed feature (trees, houses, clouds, rings, runway). All positions come
// from a fixed seed, so the world is the same for every player and screenshot.

import { COLORS, HOME_RUNWAY, MISSIONS, RUNWAY, WORLD } from './config.js';
import { clamp, hash2, mulberry32, smoothstep } from './random.js';

/** The river's centre line: a slow S-curve down the valley's east side. */
export function riverX(z) {
  return 620 + 260 * Math.sin(z * 0.00035) + 120 * Math.sin(z * 0.0011 + 1.7);
}

/** Ground height in metres: flat valley floor, rising to mountains at |x| far out. */
export function groundHeight(x) {
  const ax = Math.abs(x);
  return WORLD.mountainHeight * smoothstep(WORLD.mountainX, 2300, ax);
}

/** Is (x, z) inside the town blocks? */
export function inTown(x, z) {
  const t = WORLD.town;
  return x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1;
}

/** Is (x, z) on the island runway strip (the mission-3 target)? */
export function onRunway(x, z) {
  return Math.abs(x - RUNWAY.x) <= RUNWAY.halfWidth && z >= RUNWAY.z0 && z <= RUNWAY.z1;
}

/** Is (x, z) on the home strip at the south end of the valley? */
export function onHomeRunway(x, z) {
  return Math.abs(x - HOME_RUNWAY.x) <= HOME_RUNWAY.halfWidth && z >= HOME_RUNWAY.z0 && z <= HOME_RUNWAY.z1;
}

/** Which strip, if any, is (x, z) on: 'island', 'home', or null. */
export function stripAt(x, z) {
  if (onRunway(x, z)) return 'island';
  if (onHomeRunway(x, z)) return 'home';
  return null;
}

/** Terrain colour at a ground point: patchwork fields, river, road, town, rock.
 * (The runway itself is painted by the renderer's polygon pass, not here, so
 * its edges stay smooth instead of stepping with the ground columns.) */
export function terrainColor(x, z) {
  const riverD = Math.abs(x - riverX(z));
  if (riverD < WORLD.riverWidth) {
    return riverD < WORLD.riverWidth * 0.45 ? COLORS.riverDeep : COLORS.river;
  }
  if (Math.abs(x - WORLD.roadX) < 7) return COLORS.road;
  if (inTown(x, z)) {
    const h = hash2(Math.floor(x / 60), Math.floor(z / 60));
    return h < 0.5 ? COLORS.townWall : COLORS.townRoof;
  }
  if (Math.abs(x) > WORLD.mountainX) {
    const t = smoothstep(WORLD.mountainX, 2300, Math.abs(x));
    return t > 0.85 ? COLORS.snow : COLORS.rock;
  }
  // Patchwork fields: 260 m squares, five greens.
  const h = hash2(Math.floor(x / 260), Math.floor(z / 260));
  if (h < 0.22) return COLORS.fieldA;
  if (h < 0.44) return COLORS.fieldB;
  if (h < 0.62) return COLORS.fieldC;
  if (h < 0.82) return COLORS.fieldD;
  return COLORS.fieldE;
}

/** Build every placed feature once, from seed 20261219. */
export function buildWorld() {
  const rng = mulberry32(20261219);

  const trees = [];
  for (let i = 0; i < 340; i += 1) {
    const x = (rng() * 2 - 1) * 1500;
    const z = 80 + rng() * 9600;
    if (Math.abs(x - riverX(z)) < 48) continue;
    if (Math.abs(x - WORLD.roadX) < 22) continue;
    if (inTown(x, z)) continue;
    if (onRunway(x, z) || onHomeRunway(x, z)) continue;
    if (Math.abs(x - RUNWAY.x) < 60 && z > RUNWAY.z0 - 300) continue;
    trees.push({ x, z, s: 0.8 + rng() * 0.9, hue: rng() });
  }

  const houses = [];
  for (let i = 0; i < 46; i += 1) {
    const x = WORLD.town.x0 + 30 + rng() * (WORLD.town.x1 - WORLD.town.x0 - 60);
    const z = WORLD.town.z0 + 30 + rng() * (WORLD.town.z1 - WORLD.town.z0 - 60);
    houses.push({ x, z, w: 14 + rng() * 18, h: 9 + rng() * 7, rot: (rng() - 0.5) * 0.3 });
  }

  const clouds = [];
  for (let i = 0; i < 42; i += 1) {
    clouds.push({
      x: (rng() * 2 - 1) * 2600,
      y: 480 + rng() * 380,
      z: rng() * 10000,
      s: 60 + rng() * 130,
    });
  }

  // Distant mountain peaks that ring the valley on both sides.
  const peaks = [];
  for (let i = 0; i < 26; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    peaks.push({
      x: side * (1900 + rng() * 900),
      z: 300 + rng() * 9500,
      w: 500 + rng() * 700,
      h: 380 + rng() * 420,
    });
  }

  return { trees, houses, clouds, peaks };
}

/** Rings for a mission, with a done flag each. */
export function missionRings(missionIndex) {
  return MISSIONS[missionIndex].rings.map((r) => ({ ...r, done: false }));
}

/** Distance (m) from the plane to the next objective, for the HUD arrow. */
export function objectivePoint(state) {
  if (state.missionIndex === 2) {
    return { x: RUNWAY.x, y: 0, z: (RUNWAY.z0 + RUNWAY.z1) / 2, label: 'RUNWAY 跑道' };
  }
  const ring = state.rings.find((r) => !r.done);
  if (ring) return { x: ring.x, y: ring.y, z: ring.z, label: 'RING 信环' };
  return { x: RUNWAY.x, y: 0, z: (RUNWAY.z0 + RUNWAY.z1) / 2, label: 'RUNWAY 跑道' };
}

export { clamp };
