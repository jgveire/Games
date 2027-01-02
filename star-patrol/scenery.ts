// Paints the landscapes like the background of an anime: flat colors with clear steps between light and dark,
// then trees in three tones, and the landmarks on top.
// Everything repeats after LANDSCAPE_LENGTH, so a landscape can scroll on forever.

import { drawArcticDetail, drawArcticLandmarks, drawAsteroidLandmarks, drawDesertDetail, drawDesertLandmarks, drawEarthLandmarks, drawFarRock, drawGlowPlant, drawHullDetail, drawJungleLandmarks, drawMoonCrater, drawMoonLandmarks, drawMothershipLandmarks, drawOceanLandmarks, drawOrbitLandmarks, drawVolcanoDetail, drawVolcanoLandmarks, getAlienTrees, getFirs, getTrees, isRoad, tree } from './landmarks.ts';
import { ISLANDS, LAKES, LANDMARKS, LANDSCAPE_LENGTH, REEFS, awayFrom, lavaX, riverX } from './levels.ts';
import type { Place, Theme } from './levels.ts';
import { remember } from './pictures.ts';
import { WIDTH } from './world.ts';

export interface Scenery {
  ground: HTMLCanvasElement;
  /** What hangs above the ground, and moves faster. */
  front?: HTMLCanvasElement;
  /** Moving light on water. */
  shimmer?: HTMLCanvasElement;
  clouds: HTMLCanvasElement[];
}

type Color = readonly [red: number, green: number, blue: number];

type Context = CanvasRenderingContext2D;

/** Dots per unit for the colors of the land. */
const DETAIL = 1.5;
/** Dots per unit for what is drawn on it. */
const SHARP = 2;
/** A preview is small, so it needs fewer dots and is ready sooner. */
const PREVIEW = { detail: 1, sharp: 1.1 };

const clamp = (value: number): number => Math.max(0, Math.min(1, value));
/** From 0 to 1 while the value goes from low to high. */
const ramp = (low: number, high: number, value: number): number => {
  const part = clamp((value - low) / (high - low));
  return part * part * (3 - 2 * part);
};
const mix = (a: Color, b: Color, part: number): Color =>
  [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, a[2] + (b[2] - a[2]) * part];

/** A fixed random number from 0 to 1 for each pair of whole numbers. */
function random(x: number, y: number, seed: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2147483647);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}

/** Soft random hills of about the given size, from 0 to 1. */
function hills(x: number, y: number, size: number, seed: number): number {
  const rows = Math.round(LANDSCAPE_LENGTH / size);
  const u = x / size;
  const v = (y / LANDSCAPE_LENGTH) * rows;
  const column = Math.floor(u);
  const row = Math.floor(v);
  const s = u - column;
  const t = v - row;
  const a = s * s * (3 - 2 * s);
  const b = t * t * (3 - 2 * t);
  const top = ((row % rows) + rows) % rows;
  const bottom = (top + 1) % rows;
  const upper = random(column, top, seed) * (1 - a) + random(column + 1, top, seed) * a;
  const lower = random(column, bottom, seed) * (1 - a) + random(column + 1, bottom, seed) * a;
  return upper * (1 - b) + lower * b;
}

/** Hills with smaller hills on them. */
function rough(x: number, y: number, size: number, seed: number, layers = 4): number {
  let sum = 0;
  let weight = 0.5;
  for (let layer = 0; layer < layers; layer++) {
    sum += hills(x, y, size / 2 ** layer, seed + layer) * weight;
    weight /= 2;
  }
  return sum / (1 - 0.5 ** layers);
}

type Field = (x: number, y: number) => number;

/** Remembers a value for every second unit and fills in what is between: much faster for what changes slowly. */
function smooth(calculate: Field): Field {
  const size = 2;
  const margin = 24;
  const columns = (WIDTH + margin * 2) / size + 2;
  const rows = LANDSCAPE_LENGTH / size;
  const known: (Float32Array | undefined)[] = new Array(rows);
  const getRow = (row: number): Float32Array => (known[row] ??= Float32Array.from({ length: columns }, (_, column) => calculate(column * size - margin, row * size)));
  return (x, y) => {
    const u = Math.max(0, Math.min(columns - 1.001, (x + margin) / size));
    const v = ((((y % LANDSCAPE_LENGTH) + LANDSCAPE_LENGTH) % LANDSCAPE_LENGTH) / size) % rows;
    const column = Math.floor(u);
    const row = Math.floor(v);
    const upper = getRow(row);
    const lower = getRow((row + 1) % rows);
    const a = u - column;
    const b = v - row;
    return (upper[column]! * (1 - a) + upper[column + 1]! * a) * (1 - b) + (lower[column]! * (1 - a) + lower[column + 1]! * a) * b;
  };
}

/** Divides the land into patches: which one this is, and how far its edge is. */
function patches(x: number, y: number, size: number, seed: number): { id: number; near: number; edge: number } {
  const rows = Math.round(LANDSCAPE_LENGTH / size);
  const height = LANDSCAPE_LENGTH / rows;
  const column = Math.floor(x / size);
  const row = Math.floor(y / height);
  let near = Infinity;
  let second = Infinity;
  let id = 0;
  for (let i = column - 1; i <= column + 1; i++) {
    for (let j = row - 1; j <= row + 1; j++) {
      const wrapped = ((j % rows) + rows) % rows;
      const dx = (i + 0.15 + random(i, wrapped, seed) * 0.7) * size - x;
      const dy = (j + 0.15 + random(i, wrapped, seed + 1) * 0.7) * height - y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance < near) {
        second = near;
        near = distance;
        id = random(i, wrapped, seed + 2);
      } else if (distance < second) {
        second = distance;
      }
    }
  }
  return { id, near, edge: second - near };
}

/** A step from 0 to 1 with a narrow edge, like one stroke of paint over another. */
const step = (at: number, value: number, soft = 0.018): number => ramp(at - soft, at + soft, value);

// ---- Earth ----

type Tones = readonly [dark: Color, middle: Color, light: Color];
const GRASS: Tones = [[92, 152, 82], [116, 172, 84], [144, 190, 92]];
const MEADOW: Tones = [[106, 162, 78], [136, 184, 84], [164, 202, 98]];
const WHEAT: Tones = [[202, 158, 76], [222, 184, 92], [236, 206, 118]];
const CLAY: Tones = [[158, 108, 80], [182, 130, 92], [200, 150, 106]];
const CABBAGE: Tones = [[66, 130, 88], [84, 152, 92], [112, 174, 102]];
const LAVENDER: Tones = [[116, 92, 166], [144, 116, 190], [172, 146, 208]];
/** What is between the rows of tulips. */
const TULIP_LEAVES: Tones = [[74, 138, 88], [88, 156, 92], [112, 174, 102]];
const TULIPS: readonly Color[] = [[222, 84, 84], [240, 196, 84], [232, 138, 166], [240, 232, 214]];
const FIELDS: readonly Tones[] = [GRASS, WHEAT, CABBAGE, TULIP_LEAVES, CLAY, GRASS, LAVENDER, MEADOW, WHEAT];

const bend = smooth((x, y) => (rough(x, y, 60, 3, 3) - 0.5) * 46);
const fromRiver = (x: number, y: number): number => Math.abs(x + bend(x, y) - riverX(y));
const forestAt = smooth((x, y) => rough(x, y, 130, 11, 3));
const brushAt = smooth((x, y) => rough(x, y, 34, 51, 3));

/** The middle of the river with its bends. */
function riverMiddle(y: number): number {
  let x = riverX(y);
  for (let i = 0; i < 12; i++) x = riverX(y) - bend(x, y);
  return x;
}

function earth(x: number, y: number): Color {
  const river = fromRiver(x, y);
  if (river < 24) {
    if (river > 20) return [222, 202, 150];
    // Deeper in the middle, with a few light strokes along the stream.
    const wobble = (hills(x, y, 16, 21) - 0.5) * 4;
    const water = mix(mix([122, 210, 214], [72, 172, 208], step(17, 37 - river - 17 + wobble - 3, 0.5)), [46, 136, 192], step(9, 20 - river + wobble, 0.5));
    return mix(water, [150, 222, 230], step(0.76, hills(x * 2.2 + bend(x, y) * 2, y, 24, 23)) * 0.55);
  }
  const forest = forestAt(x, y);
  if (forest > 0.57) return [62, 116, 78];

  const field = patches(x + (forest - 0.5) * 14, y, 96, 41);
  const brush = brushAt(x, y);
  const tones = river < 30 ? GRASS : FIELDS[Math.floor(field.id * FIELDS.length * 7) % FIELDS.length]!;
  const painted = mix(mix(tones[0], tones[1], step(0.4, brush)), tones[2], step(0.62, brush));
  if (river < 30) return painted;
  if (field.edge < 2.6) return [226, 206, 158];
  if (field.edge < 6) return mix(GRASS[1], GRASS[2], step(0.5, brush));
  if (tones === GRASS || tones === MEADOW) return painted;
  // Clear rows, in another direction in each field.
  const direction = field.id * Math.PI;
  const across = (x * Math.cos(direction) + y * Math.sin(direction)) / 6.5;
  const row = step(0.5, Math.abs((((across % 1) + 1) % 1) - 0.5) * 2, 0.16);
  if (tones === TULIP_LEAVES) return mix(TULIP_LEAVES[1], TULIPS[((Math.floor(across / 2) % 4) + 4) % 4]!, row);
  return mix(painted, tones[0], row * 0.55);
}

// ---- Ocean ----

/** Above 0 is land, below 0 is under water. */
const oceanHeight = smooth((x, y) => {
  let land = -1;
  ISLANDS.forEach((island, i) => {
    const away = awayFrom(island, x, y);
    // One island is a ring around a lagoon.
    land = Math.max(land, i === 2 ? 0.42 - Math.abs(away - 0.72) * 1.5 : 1 - away);
  });
  for (const reef of REEFS) land = Math.max(land, -0.3 - awayFrom(reef, x, y) ** 2 * 0.5);
  return land + (rough(x, y, 55, 7, 4) - 0.5) * 1.05;
});

const swellAt = smooth((x, y) => rough(x + 25 * Math.sin((y / LANDSCAPE_LENGTH) * Math.PI * 6), y, 120, 17, 3));

function ocean(x: number, y: number): Color {
  const height = oceanHeight(x, y);
  if (height > 0.2) return mix([92, 160, 84], [126, 184, 90], step(0.5, hills(x, y, 22, 33)));
  if (height > 0.02) {
    const wet = mix([206, 176, 124], [240, 218, 164], step(0.065, height, 0.01));
    return mix(wet, [250, 234, 190], step(0.13, height + (hills(x, y, 9, 9) - 0.5) * 0.06, 0.008));
  }
  // Each depth has its own color.
  const wobble = (hills(x, y, 13, 13) - 0.5) * 0.07;
  const swell = swellAt(x, y);
  let water: Color = mix([22, 84, 152], [28, 102, 170], step(0.5, swell));
  water = mix(water, [18, 72, 138], step(0.6, 1 - swell));
  water = mix(water, [34, 130, 186], step(-0.66, height + wobble));
  water = mix(water, [54, 172, 200], step(-0.42, height + wobble));
  water = mix(water, [112, 214, 206], step(-0.19, height + wobble));
  // Surf on the beach, and a broken line of foam before it.
  const broken = step(0.42, hills(x, y, 11, 19), 0.05);
  const foam = Math.max(step(-0.035, height + wobble * 0.5, 0.008), (1 - step(0.011, Math.abs(height + wobble + 0.13), 0.005)) * broken);
  return mix(water, [240, 252, 248], foam);
}

// ---- Desert ----

const DESERT_PLACES = Object.values(LANDMARKS.desert);
/** The travellers between the town and the oasis keep to the sand. */
const CARAVAN: Place = { x: 238, y: 630, size: 36 };
/** Bends the dunes. */
const duneBend = smooth((x, y) => rough(x, y, 170, 61, 3));
/** Rocks rise above the sand where this is high, but not where something stands. */
const rockAt = smooth((x, y) => rough(x, y, 150, 167, 4) - 0.055 - Math.max(0, ...[...DESERT_PLACES, CARAVAN].map((place) => 1.5 - awayFrom(place, x, y))) * 0.5);

function desert(x: number, y: number): Color {
  const rock = rockAt(x, y);
  if (rock > 0.6) {
    // Layers of stone, each with a dark side.
    if (rock < 0.618) return [150, 84, 72];
    if (rock < 0.655) return mix([206, 130, 92], [218, 146, 102], step(0.637, rock, 0.003));
    if (rock < 0.667) return [166, 94, 76];
    return mix([226, 158, 110], [238, 178, 126], step(0.5, hills(x, y, 20, 69)));
  }
  const pool = awayFrom(LANDMARKS.desert.oasis, x, y) + (hills(x, y, 18, 65) - 0.5) * 0.16;
  if (pool < 0.52) {
    if (pool > 0.47) return [238, 216, 160];
    return mix(mix([120, 214, 208], [66, 176, 200], step(0.58, 1 - pool)), [44, 144, 188], step(0.74, 1 - pool));
  }
  if (pool < 1.02) return mix([132, 172, 88], [104, 150, 80], step(0.5, hills(x, y, 13, 66)));

  // Each dune: a long side in the sun, a sharp crest, and a short side in the shadow.
  const along = (y * 13) / LANDSCAPE_LENGTH + x * 0.0045 + (duneBend(x, y) - 0.5) * 4.6;
  const part = ((along % 1) + 1) % 1;
  const crest = 0.7 + 0.3 * step(0.56, hills(x, y, 130, 63), 0.16);
  const ripple = step(0.62, Math.sin(along * Math.PI * 2 * 11 + x * 0.05) * 0.5 + 0.5, 0.12);
  let sand: Color = mix([226, 176, 110], [238, 194, 126], step(0.3, part, 0.05));
  sand = mix(sand, [246, 210, 146], step(crest - 0.16, part, 0.02));
  sand = mix(sand, [214, 162, 102], ripple * 0.35 * (1 - step(crest - 0.2, part)));
  sand = mix(sand, mix([186, 128, 92], [204, 148, 100], step(crest + (1 - crest) * 0.55, part, 0.03)), step(crest, part, 0.012));
  return rockAt(x - 7, y - 8) > 0.6 ? mix(sand, [104, 70, 92], 0.5) : sand;
}

// ---- Arctic ----

const ARCTIC_PLACES = Object.values(LANDMARKS.arctic);
const DRY_PLACES = ARCTIC_PLACES.filter((place) => place !== LANDMARKS.arctic.ship && place !== LANDMARKS.arctic.whales);
const driftBend = smooth((x, y) => rough(x, y, 190, 201, 3));
const iceEdge = smooth((x, y) => rough(x, y, 46, 205, 3) - 0.5);
/** Below 1 is open water. */
const bayAt = smooth((x, y) => Math.min(awayFrom(LANDMARKS.arctic.ship, x, y), awayFrom(LANDMARKS.arctic.whales, x, y)) + iceEdge(x, y) * 0.42);
/** How wide the cracks are; they never run through a building. */
const crackWidth = smooth((x, y) => (ramp(0.4, 0.66, hills(x, y, 150, 211)) * 7.5 + 1) * ramp(1, 1.35, Math.min(...DRY_PLACES.map((place) => awayFrom(place, x, y)))) - 0.8);
const blueIceAt = smooth((x, y) => rough(x, y, 120, 221, 4));
const firsAt = smooth((x, y) => rough(x, y, 140, 231, 3));
const crackEdge = (x: number, y: number): number => patches(x + iceEdge(x, y) * 34, y + iceEdge(x + 90, y) * 34, 120, 241).edge;

function arctic(x: number, y: number): Color {
  const bay = bayAt(x, y);
  if (bay < 1) {
    // Floes, each with a wet blue edge.
    const floe = patches(x + iceEdge(x, y) * 14, y, 31, 251);
    const isClear = Math.min(awayFrom(LANDMARKS.arctic.ship, x, y), awayFrom(LANDMARKS.arctic.whales, x, y)) < 0.5;
    if (!isClear && floe.id > 0.42 && floe.edge > 4.5 && bay < 0.94) return floe.edge > 7 ? [232, 244, 251] : [146, 204, 232];
    if (bay > 0.955) return [140, 212, 226];
    const wave = (hills(x, y, 17, 255) - 0.5) * 0.1;
    return mix(mix([78, 174, 204], [44, 134, 182], step(0.14, 1 - bay + wave)), [30, 106, 160], step(0.36, 1 - bay + wave));
  }
  // The edge of the ice is high above the water.
  if (bay < 1.045) return mix([104, 172, 216], [178, 222, 242], step(1.022, bay, 0.006));

  const width = crackWidth(x, y);
  if (width > 0.3) {
    const edge = crackEdge(x, y);
    if (edge < width) return mix([34, 104, 160], [84, 166, 208], step(width * 0.5, edge, 0.3));
    if (edge < width + 1.9) return crackEdge(x + 2.5, y + 2.5) < edge ? [250, 253, 255] : [150, 190, 226];
  }
  const blue = blueIceAt(x, y);
  if (blue > 0.6) {
    // Ice without snow, with the light on it in straight lines.
    const streak = step(0.72, hills((x + y) * 0.35, x - y + 2400, 15, 261), 0.05) * 0.7;
    return blue < 0.615 ? [236, 246, 252] : mix(mix([168, 210, 236], [146, 194, 228], step(0.67, blue)), [214, 238, 249], streak);
  }
  // Drifts: in the sun on one side, blue on the other.
  const along = (y * 9) / LANDSCAPE_LENGTH + x * 0.0038 + (driftBend(x, y) - 0.5) * 4.4;
  const part = ((along % 1) + 1) % 1;
  const snow = mix(mix([206, 223, 241], [221, 234, 247], step(0.34, part, 0.03)), [240, 247, 253], step(0.6, part, 0.02));
  return mix(snow, mix([168, 192, 226], [188, 209, 235], step(0.91, part, 0.02)), step(0.82, part, 0.01) * step(0.45, hills(x, y, 110, 265), 0.12));
}

// ---- Volcano ----

const VOLCANO_PLACES = Object.values(LANDMARKS.volcano);
const lavaBend = smooth((x, y) => (rough(x, y, 74, 301, 3) - 0.5) * 48);
const lavaWidth = smooth((x, y) => 12 + hills(x, y, 90, 307) * 12);
/** Below 0 is lava. */
const fromLava = (x: number, y: number): number => Math.abs(x + lavaBend(x, y) - lavaX(y)) - lavaWidth(x, y);
const glowWidth = smooth((x, y) => (ramp(0.42, 0.7, hills(x, y, 140, 311)) * 5.4 + 0.5) * ramp(1, 1.3, Math.min(...VOLCANO_PLACES.map((place) => awayFrom(place, x, y)))) - 0.6);
const plateBend = smooth((x, y) => rough(x, y, 44, 315, 3) - 0.5);
const plateEdge = (x: number, y: number): { id: number; edge: number } => patches(x + plateBend(x, y) * 30, y + plateBend(x + 90, y) * 30, 96, 321);
/** Less precise, but much faster. */
const nearPlateEdge = smooth((x, y) => plateEdge(x, y).edge);
const ashAt = smooth((x, y) => rough(x, y, 130, 331, 4));
const rustAt = smooth((x, y) => rough(x, y, 110, 341, 4));
const basaltAt = smooth((x, y) => rough(x, y, 30, 351, 3));

function volcano(x: number, y: number): Color {
  const lava = fromLava(x, y);
  if (lava < 0) {
    // Pieces of cold crust float on it.
    const crust = patches(x + lavaBend(x, y), y, 24, 361);
    if (crust.id > 0.66 && lava < -3 && crust.edge > 3) return crust.edge > 5.4 ? [74, 48, 66] : [168, 50, 44];
    const wave = (hills(x + lavaBend(x, y), y, 15, 365) - 0.5) * 7;
    const hot = mix(mix([222, 72, 42], [246, 128, 44], step(3.5, wave - lava, 0.7)), [255, 184, 70], step(8.5, wave - lava, 0.7));
    return mix(hot, [255, 228, 140], step(13, wave - lava, 0.7));
  }
  if (lava < 2) return [255, 176, 84];
  if (lava < 5.5) return [112, 42, 56];
  const width = glowWidth(x, y);
  const { id, edge } = plateEdge(x, y);
  if (width > 0.3) {
    if (edge < width) return mix([236, 88, 44], [255, 186, 78], step(width * 0.55, width - edge, 0.3));
    if (edge < width + 2) return [116, 44, 58];
  } else if (edge < 1.3) {
    return [54, 46, 74];
  }
  // The side of each plate that catches the light.
  const brush = basaltAt(x, y);
  let ground: Color = mix(mix([74, 65, 94], [86, 76, 107], step(0.44, brush)), [99, 88, 120], step(0.6, brush));
  ground = mix(ground, [60, 52, 82], id > 0.6 ? 0.35 : 0);
  const rust = rustAt(x, y);
  ground = mix(ground, mix([122, 70, 82], [140, 82, 86], step(0.5, brush)), step(0.58, rust));
  const ash = ashAt(x, y);
  ground = mix(ground, mix([140, 130, 152], [160, 149, 167], step(0.52, brush)), step(0.57, ash));
  ground = mix(ground, [110, 98, 126], step(0.557, ash) - step(0.57, ash));
  if (edge < width + 5 && nearPlateEdge(x + 2.5, y + 2.5) > edge) ground = mix(ground, [134, 120, 152], 0.55);
  // Lit by the lava.
  return mix(ground, [204, 84, 66], (1 - step(13, lava, 0.8)) * 0.3 + (1 - step(24, lava, 0.8)) * 0.12);
}

// ---- Orbit ----

const CYCLONE: Place = { x: 118, y: 655, size: 108 };
const continentAt = smooth((x, y) => rough(x, y, 240, 401, 6) - 0.035);
const drynessAt = smooth((x, y) => rough(x, y, 170, 411, 4));
const windAt = smooth((x, y) => (rough(x, y, 130, 421, 3) - 0.5) * 110);
/** Above 0.5 are clouds: long streaks, and one great storm. */
const skyAt = smooth((x, y) => {
  const wind = windAt(x, y);
  const streaks = rough(x * 0.55 + wind, y + wind * 0.5, 62, 431, 5) * 0.9 + hills(x, y, 190, 437) * 0.36 - 0.2;
  const away = awayFrom(CYCLONE, x, y);
  if (away > 1.2) return streaks;
  const turn = Math.atan2(y - CYCLONE.y, x - CYCLONE.x);
  const arms = 0.5 + 0.5 * Math.sin(turn * 2 - Math.log(away + 0.06) * 5.5);
  const storm = away < 0.075 ? 0 : ramp(1.1, 0.3, away) * 0.5 + arms * 0.34 * ramp(1.2, 0.85, away);
  return streaks + (storm - streaks) * ramp(1.2, 0.8, away);
});
/** From 0 by day to 1 by night; the sun goes down at the right. */
const nightAt = (x: number, y: number): number => ramp(238, 400, x + 34 * Math.sin((y / LANDSCAPE_LENGTH) * Math.PI * 2 + 1) + (hills(x, y, 90, 441) - 0.5) * 20);

function orbit(x: number, y: number): Color {
  const land = continentAt(x, y);
  let color: Color;
  if (land > 0.53) {
    const dry = drynessAt(x, y);
    const brush = hills(x, y, 13, 451) * 0.4 + land * 0.6;
    const green = mix([64, 124, 88], [98, 154, 92], step(0.5, brush));
    const sand = mix([196, 160, 108], [218, 188, 132], step(0.52, brush));
    color = mix(mix(green, [150, 168, 100], step(0.53, dry)), sand, step(0.585, dry));
    color = mix(color, [140, 118, 104], step(0.65, land));
    if (land < 0.536) color = [226, 210, 164];
  } else {
    color = mix([20, 70, 142], [26, 88, 162], step(0.5, hills(x, y, 60, 455)));
    color = mix(color, [40, 122, 186], step(0.475, land));
    color = mix(color, [88, 184, 204], step(0.512, land));
  }
  // Clouds, and their shadow to the bottom right.
  const sky = skyAt(x, y);
  if (sky > 0.5) color = mix(mix([176, 198, 228], [212, 226, 243], step(0.535, sky)), [240, 246, 253], step(0.59, sky));
  else if (skyAt(x - 5, y - 6) > 0.5) color = mix(color, [14, 30, 82], 0.38);
  const night = nightAt(x, y);
  return mix(color, [9, 15, 46], step(0.2, night, 0.03) * 0.3 + step(0.48, night, 0.03) * 0.3 + step(0.76, night, 0.03) * 0.22);
}

// ---- Asteroid belt ----

const nebulaAt = smooth((x, y) => rough(x, y, 260, 501, 5));
const gasAt = smooth((x, y) => rough(x + 40 * Math.sin((y / LANDSCAPE_LENGTH) * Math.PI * 4), y, 150, 511, 5));

function asteroids(x: number, y: number): Color {
  const nebula = nebulaAt(x, y);
  const gas = gasAt(x, y);
  let color: Color = mix([15, 15, 44], [25, 24, 66], step(0.44, nebula));
  color = mix(color, [45, 33, 92], step(0.51, nebula));
  color = mix(color, [74, 42, 112], step(0.56, nebula));
  color = mix(color, [112, 54, 120], step(0.61, nebula));
  color = mix(color, [158, 76, 122], step(0.66, nebula));
  // A second cloud, in another color.
  color = mix(color, [24, 62, 104], step(0.56, gas) * 0.75);
  color = mix(color, [38, 104, 132], step(0.62, gas) * 0.75);
  return mix(color, [88, 164, 170], step(0.68, gas) * 0.7);
}

// ---- Ice moon ----

const MOON_PLACES = Object.values(LANDMARKS.moon);
const plainAt = smooth((x, y) => rough(x, y, 210, 521, 4));
const ridgeBend = smooth((x, y) => rough(x, y, 150, 527, 3));
const iceBend = smooth((x, y) => rough(x, y, 50, 531, 3) - 0.5);
const veinWidth = smooth((x, y) => (ramp(0.5, 0.72, hills(x, y, 130, 535)) * 7 + 0.9) * ramp(1, 1.35, Math.min(...MOON_PLACES.map((place) => awayFrom(place, x, y)))) - 0.8);
const veinEdge = (x: number, y: number): number => patches(x + iceBend(x, y) * 40, y + iceBend(x + 90, y) * 40, 150, 541).edge;

function moon(x: number, y: number): Color {
  const width = veinWidth(x, y);
  if (width > 0.3) {
    const edge = veinEdge(x, y);
    // Old ice shines through the cracks.
    if (edge < width) return mix([46, 150, 178], [126, 226, 226], step(width * 0.5, width - edge, 0.3));
    if (edge < width + 1.8) return veinEdge(x + 2.5, y + 2.5) < edge ? [246, 247, 255] : [118, 120, 172];
  }
  const along = (y * 8) / LANDSCAPE_LENGTH + x * 0.0042 + (ridgeBend(x, y) - 0.5) * 4;
  const part = ((along % 1) + 1) % 1;
  let ground: Color = mix(mix([172, 174, 212], [190, 193, 226], step(0.35, part, 0.03)), [211, 214, 240], step(0.62, part, 0.02));
  ground = mix(ground, [150, 151, 196], step(0.85, part, 0.01) * step(0.46, hills(x, y, 110, 545), 0.1));
  // The dark plains.
  const plain = plainAt(x, y);
  ground = mix(ground, mix([128, 128, 176], [142, 143, 190], step(0.5, hills(x, y, 26, 549))), step(0.56, plain));
  return mix(ground, [110, 110, 160], step(0.63, plain));
}

// ---- Alien jungle ----

const JUNGLE_PLACES = Object.values(LANDMARKS.jungle);
const mossAt = smooth((x, y) => rough(x, y, 90, 551, 4));
/** Above 0.565 is water. */
const swampAt = smooth((x, y) => 0.565 + (1 - Math.min(...LAKES.map((lake) => awayFrom(lake, x, y)))) * 0.14 + (rough(x, y, 60, 561, 3) - 0.5) * 0.15);
const growthAt = smooth((x, y) => rough(x, y, 150, 571, 3));

function jungle(x: number, y: number): Color {
  const swamp = swampAt(x, y);
  if (swamp > 0.565) {
    // Water that gives light.
    if (swamp < 0.574) return [150, 250, 226];
    const wave = (hills(x, y, 14, 565) - 0.5) * 0.03;
    return mix(mix([56, 186, 196], [32, 126, 172], step(0.6, swamp + wave)), [24, 84, 142], step(0.64, swamp + wave));
  }
  if (swamp > 0.552) return [32, 92, 92];
  const moss = mossAt(x, y);
  const brush = hills(x, y, 17, 575);
  let ground: Color = mix([46, 44, 84], [56, 54, 98], step(0.5, brush));
  ground = mix(ground, mix([40, 84, 98], [48, 100, 106], step(0.5, brush)), step(0.46, moss));
  ground = mix(ground, mix([54, 122, 110], [70, 142, 114], step(0.5, brush)), step(0.57, moss));
  return mix(ground, [104, 62, 122], step(0.68, 1 - moss) * 0.8);
}

// ---- Mothership ----

/** One plate of the hull: which one this is, and the place on it. */
function hullPlate(x: number, y: number): { id: number; u: number; v: number; size: number } {
  for (const size of [100, 50, 25]) {
    const [column, row] = [Math.floor(x / size), Math.floor(y / size)];
    const rows = LANDSCAPE_LENGTH / size;
    const id = random(column, ((row % rows) + rows) % rows, 581 + size);
    if (size === 25 || id < 0.36) return { id: random(column, ((row % rows) + rows) % rows, 587 + size), u: x - column * size, v: y - row * size, size };
  }
  throw new Error('No plate');
}

const HULL: readonly Color[] = [[82, 90, 124], [94, 103, 138], [106, 116, 152], [74, 81, 114], [94, 103, 138]];

function mothership(x: number, y: number): Color {
  // A trench along the whole ship, with a few across.
  const along = Math.abs(x - 200);
  const across = Math.abs((((y - 245) % 400) + 400) % 400 - 200);
  const trench = Math.min(along / 17, across / 11);
  if (trench < 1) {
    if (along < 1.5 && y % 40 < 24) return [132, 240, 255];
    if (along < 3.4 && y % 40 < 24) return [48, 112, 148];
    if (along >= 17 && across < 1.2 && x % 40 < 22) return [255, 150, 222];
    // The side towards the sun lies in the shadow.
    return (along < 17 && x < 190) || (along >= 17 && (((y - 245) % 400) + 400) % 400 < 195) ? [30, 32, 58] : y % 20 < 1.4 ? [34, 37, 64] : [46, 50, 82];
  }
  if (along < 20 || across < 13.5) return [150, 160, 194];
  const { id, u, v, size } = hullPlate(x, y);
  if (u < 1.2 || v < 1.2) return [140, 150, 184];
  if (u > size - 1.5 || v > size - 1.5) return [44, 48, 78];
  const tone = HULL[Math.floor(id * 97) % HULL.length]!;
  // Some plates have stripes or a colored edge.
  if (id > 0.9 && v > size * 0.3 && v < size * 0.44) return [158, 46, 74];
  if (id < 0.1 && size < 100 && (u + v) % 12 < 5) return [66, 72, 104];
  return mix(tone, [122, 132, 168], (1 - step(size * 0.52, u + v * 0.7, 0.6)) * 0.35);
}

const LANDSCAPES: Record<Theme, (x: number, y: number) => Color> = { earth, ocean, desert, arctic, volcano, orbit, asteroids, moon, jungle, mothership };

// ---- Trees and other details ----

interface Spot { x: number; y: number; chance: number; kind: number }

/** Places all over the landscape, never in straight lines, from top to bottom. */
function spots(size: number, seed: number): Spot[] {
  const rows = Math.round(LANDSCAPE_LENGTH / size);
  const found: Spot[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = -1; column <= WIDTH / size; column++) {
      found.push({
        x: (column + random(column, row, seed) * 0.8 + (row % 2) * 0.5) * size,
        y: ((row + random(column, row, seed + 1) * 0.8) * LANDSCAPE_LENGTH) / rows,
        chance: random(column, row, seed + 2), kind: random(column, row, seed + 3),
      });
    }
  }
  return found.sort((a, b) => a.y - b.y);
}

interface Planted { image: HTMLCanvasElement; x: number; y: number; size: number }

/** Shadows first, so they never fall on a tree. What sticks out at one end comes back at the other. */
function plant(context: Context, planted: readonly Planted[], length: number): void {
  const { shade } = getTrees();
  for (const isShadow of [true, false]) {
    for (const { image, x, y, size } of planted) {
      for (const shift of [-LANDSCAPE_LENGTH, 0, LANDSCAPE_LENGTH]) {
        if (y + shift < -20 || y + shift > length + 20) continue;
        if (isShadow) tree(context, shade, x + 3.5 * size, y + shift + 4 * size, size);
        else tree(context, image, x, y + shift, size);
      }
    }
  }
}

const isFree = (places: readonly Place[], x: number, y: number, margin = 1.12): boolean => places.every((place) => awayFrom(place, x, y) > margin);

function decorateEarth(context: Context, length: number): void {
  const { crowns } = getTrees();
  const places = Object.values(LANDMARKS.earth);
  const planted: Planted[] = [];
  for (const { x, y, chance, kind } of spots(11.5, 81)) {
    const river = fromRiver(x, y);
    if (river < 31 || isRoad(x, y) || !isFree(places, x, y)) continue;
    const forest = forestAt(x, y);
    const isForest = forest > 0.56;
    const isBank = river < 42 && chance < forest * 0.75;
    const isHedge = chance < 0.5 && patches(x + (forest - 0.5) * 14, y, 96, 41).edge < 7;
    if (!isForest && !isBank && !isHedge && chance > 0.012) continue;
    planted.push({ image: crowns[Math.floor(kind * crowns.length)]!, x, y, size: (isForest ? 0.85 : 0.6) + chance * 0.3 });
  }
  drawEarthLandmarks(context, riverMiddle);
  plant(context, planted, length);
}

const CORALS = ['#f0849a', '#f5a667', '#c78be0', '#f7d37a'];

function decorateOcean(context: Context, length: number): void {
  const { crowns, palms } = getTrees();
  const places = Object.values(LANDMARKS.ocean);
  const planted: Planted[] = [];
  for (const { x, y, chance, kind } of spots(10.5, 91)) {
    const height = oceanHeight(x, y);
    if (height < 0.15 || !isFree(places, x, y, 1)) continue;
    // Palms along the beach, a jungle behind them.
    const isPalm = height < 0.36 || chance < 0.12;
    if (isPalm && height < 0.2 && chance > 0.4) continue;
    planted.push({ image: isPalm ? palms[Math.floor(kind * palms.length)]! : crowns[Math.floor(kind * crowns.length)]!, x, y, size: 0.7 + kind * 0.25 });
  }
  // Corals below the water.
  for (const { x, y, chance, kind } of spots(8, 95)) {
    const height = oceanHeight(x, y);
    if (height > -0.16 || height < -0.5 || chance > 0.62 || hills(x, y, 50, 97) < 0.48) continue;
    context.globalAlpha = 0.5;
    context.fillStyle = CORALS[Math.floor(kind * CORALS.length)]!;
    context.beginPath();
    for (let i = 0; i < 4; i++) context.arc(x + Math.sin(i * 2.1 + kind * 9) * 2.6, y + Math.cos(i * 2.1 + kind * 9) * 2.6, 1.2 + chance * 2.4, 0, Math.PI * 2);
    context.fill();
  }
  // Small waves on the open sea.
  context.lineCap = 'round';
  context.strokeStyle = '#bfe9f4';
  for (const { x, y, chance, kind } of spots(30, 99)) {
    if (chance > 0.6 || y < 6 || y > LANDSCAPE_LENGTH - 6 || oceanHeight(x, y) > -0.5) continue;
    const wide = 4 + kind * 5;
    context.globalAlpha = 0.3 + chance * 0.5;
    context.lineWidth = 1.3;
    context.beginPath();
    context.moveTo(x - wide, y);
    context.quadraticCurveTo(x - wide / 2, y - 3.4, x, y);
    context.quadraticCurveTo(x + wide / 2, y - 3.4, x + wide, y);
    context.stroke();
  }
  context.globalAlpha = 1;
  plant(context, planted, length);
  drawOceanLandmarks(context);
}

function decorateDesert(context: Context): void {
  for (const { x, y, chance, kind } of spots(26, 161)) {
    if (chance > 0.3 || y < 8 || y > LANDSCAPE_LENGTH - 8 || rockAt(x, y) > 0.58 || !isFree(DESERT_PLACES, x, y)) continue;
    drawDesertDetail(context, x, y, kind, 0.7 + chance * 2);
  }
  drawDesertLandmarks(context);
}

function decorateArctic(context: Context, length: number): void {
  const images = getFirs();
  const isSnow = (x: number, y: number): boolean => bayAt(x, y) > 1.12 && crackEdge(x, y) > crackWidth(x, y) + 7 && isFree(DRY_PLACES, x, y, 1.15);
  for (const { x, y, chance, kind } of spots(34, 271)) {
    if (chance < 0.3 && y > 10 && y < LANDSCAPE_LENGTH - 10 && isSnow(x, y)) drawArcticDetail(context, x, y, kind, 0.8 + chance * 3);
  }
  const planted: Planted[] = [];
  for (const { x, y, chance, kind } of spots(13, 281)) {
    const forest = firsAt(x, y);
    if ((forest < 0.655 && chance > 0.025) || !isSnow(x, y)) continue;
    planted.push({ image: images[Math.floor(kind * images.length)]!, x, y, size: 0.62 + chance * 0.35 });
  }
  drawArcticLandmarks(context);
  plant(context, planted, length);
}

function decorateVolcano(context: Context): void {
  for (const { x, y, chance, kind } of spots(25, 371)) {
    if (chance > 0.36 || y < 12 || y > LANDSCAPE_LENGTH - 12 || fromLava(x, y) < 13 || nearPlateEdge(x, y) < glowWidth(x, y) + 6 || !isFree(VOLCANO_PLACES, x, y)) continue;
    drawVolcanoDetail(context, x, y, kind, 0.7 + chance * 1.6);
  }
  drawVolcanoLandmarks(context, (y) => {
    let x = lavaX(y);
    for (let i = 0; i < 12; i++) x = lavaX(y) - lavaBend(x, y);
    return x;
  });
}

/** The lights of the cities, where it is night. */
function decorateOrbit(context: Context): void {
  for (const { x, y, chance, kind } of spots(5.5, 461)) {
    if (nightAt(x, y) < 0.5 || continentAt(x, y) < 0.54 || skyAt(x, y) > 0.49) continue;
    // Together in cities, with a few in between.
    if (chance > ramp(0.5, 0.68, hills(x, y, 32, 465)) * 0.8 + 0.05) continue;
    context.fillStyle = 'rgb(255 176 74 / 0.3)';
    context.beginPath();
    context.arc(x, y, 1.6 + kind * 1.6, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = kind > 0.5 ? '#ffe3a0' : '#ffc76a';
    context.fillRect(x - 0.5, y - 0.5, 0.9 + kind * 0.5, 0.9 + kind * 0.5);
  }
}

/** Stars, and rocks that are far away. */
function decorateAsteroids(context: Context): void {
  for (const { x, y, chance, kind } of spots(13, 601)) {
    if (chance > 0.62) continue;
    context.fillStyle = kind > 0.85 ? '#ffd9a8' : kind > 0.7 ? '#a8dcff' : 'rgb(255 255 255 / 0.8)';
    const size = chance < 0.03 ? 1.5 : 0.35 + chance * 0.8;
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
    if (chance > 0.03) continue;
    context.fillRect(x - 4, y - 0.3, 8, 0.6);
    context.fillRect(x - 0.3, y - 4, 0.6, 8);
  }
  for (const { x, y, chance, kind } of spots(38, 611)) {
    if (chance > 0.4 || y < 16 || y > LANDSCAPE_LENGTH - 16) continue;
    drawFarRock(context, x, y, 2 + chance * 18, kind * 9);
  }
}

function decorateMoon(context: Context): void {
  for (const { x, y, chance, kind } of spots(30, 621)) {
    const size = chance < 0.12 ? 10 + kind * 7 : 2.5 + kind * 4;
    if (chance > 0.55 || y < size + 4 || y > LANDSCAPE_LENGTH - size - 4 || veinEdge(x, y) < veinWidth(x, y) + size + 3 || !isFree(MOON_PLACES, x, y, 1.2)) continue;
    drawMoonCrater(context, x, y, size, kind * 9);
  }
  drawMoonLandmarks(context);
}

function decorateJungle(context: Context, length: number): void {
  const { crowns, ferns } = getAlienTrees();
  const planted: Planted[] = [];
  for (const { x, y, chance, kind } of spots(12.5, 631)) {
    if (swampAt(x, y) > 0.54 || !isFree(JUNGLE_PLACES, x, y, 1.1)) continue;
    const isForest = growthAt(x, y) > 0.55;
    if (!isForest && chance > 0.14) continue;
    const images = isForest && kind > 0.1 ? crowns : ferns;
    planted.push({ image: images[Math.floor(kind * 97) % images.length]!, x, y, size: 0.72 + chance * 0.42 });
  }
  for (const { x, y, chance, kind } of spots(20, 641)) {
    if (chance > 0.42 || y < 8 || y > LANDSCAPE_LENGTH - 8 || swampAt(x, y) > 0.54 || growthAt(x, y) > 0.55 || !isFree(JUNGLE_PLACES, x, y)) continue;
    drawGlowPlant(context, x, y, kind, 0.7 + chance);
  }
  drawJungleLandmarks(context);
  plant(context, planted, length);
}

function decorateMothership(context: Context): void {
  for (const { x, y, chance, kind } of spots(25, 651)) {
    const [column, row] = [Math.round(x / 25) * 25 + 12.5, Math.floor(y / 25) * 25 + 12.5];
    if (chance > 0.34 || Math.abs(column - 200) < 32 || Math.abs((((row - 245) % 400) + 400) % 400 - 200) < 26 || !isFree(Object.values(LANDMARKS.mothership), column, row, 1.15)) continue;
    drawHullDetail(context, column, row, kind);
  }
  drawMothershipLandmarks(context);
}

const DECORATIONS: Record<Theme, (context: Context, length: number) => void> = { earth: decorateEarth, ocean: decorateOcean, desert: decorateDesert, arctic: decorateArctic, volcano: decorateVolcano, orbit: decorateOrbit, asteroids: decorateAsteroids, moon: decorateMoon, jungle: decorateJungle, mothership: decorateMothership };

const HAZE: Record<Theme, string> = { earth: 'rgb(38 62 128 / 0.15)', ocean: 'rgb(38 62 128 / 0.15)', desert: 'rgb(150 62 52 / 0.1)', arctic: 'rgb(38 62 128 / 0.1)', volcano: 'rgb(40 24 92 / 0.12)', orbit: 'rgb(16 28 96 / 0.2)', asteroids: 'rgb(12 12 60 / 0.15)', moon: 'rgb(38 42 128 / 0.1)', jungle: 'rgb(30 20 92 / 0.12)', mothership: 'rgb(20 24 84 / 0.18)' };

/** What hangs above the ground, for where the ground is far away. */
const FRONTS: Partial<Record<Theme, (context: Context) => void>> = { orbit: drawOrbitLandmarks, asteroids: drawAsteroidLandmarks };
/** Only where there is air. */
const CLOUDS: Partial<Record<Theme, readonly [string, string, string]>> = {
  earth: ['#b4c8ea', '#dbe6f8', '#ffffff'], ocean: ['#b4c8ea', '#dbe6f8', '#ffffff'], desert: ['#b4c8ea', '#dbe6f8', '#ffffff'], arctic: ['#b4c8ea', '#dbe6f8', '#ffffff'],
  // Smoke above the volcano, and mist above the jungle.
  volcano: ['#3f3850', '#5c536d', '#7d728c'], jungle: ['#5b6fb4', '#7fa0d0', '#a9d0e6'],
};

// ---- Pictures ----

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  return canvas;
}

function paint(canvas: HTMLCanvasElement, dot: (column: number, row: number, into: Uint8ClampedArray, at: number) => void): void {
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(canvas.width, canvas.height);
  for (let row = 0, at = 0; row < canvas.height; row++) {
    for (let column = 0; column < canvas.width; column++, at += 4) dot(column, row, image.data, at);
  }
  context.putImageData(image, 0, 0);
}

/** The stations or the asteroids, without anything behind them. */
function createFront(draw: (context: Context) => void, length = LANDSCAPE_LENGTH, sharp = SHARP): HTMLCanvasElement {
  const canvas = createCanvas(WIDTH * sharp, length * sharp);
  const context = canvas.getContext('2d')!;
  context.scale(sharp, sharp);
  draw(context);
  return canvas;
}

/** A small picture of the level, from the start of the landscape. */
export function getPreview(theme: Theme, length: number): Promise<HTMLCanvasElement> {
  return remember(`preview ${theme}`, () => {
    const canvas = createGround(theme, length, PREVIEW.detail, PREVIEW.sharp);
    const front = FRONTS[theme];
    if (front) canvas.getContext('2d')!.drawImage(createFront(front, length, PREVIEW.sharp), 0, 0, WIDTH, length);
    return canvas;
  });
}

function createGround(theme: Theme, length = LANDSCAPE_LENGTH, detail = DETAIL, sharp = SHARP): HTMLCanvasElement {
  const colors = createCanvas(WIDTH * detail, length * detail);
  const landscape = LANDSCAPES[theme];
  paint(colors, (column, row, into, at) => {
    const color = landscape(column / detail, row / detail);
    into[at] = color[0];
    into[at + 1] = color[1];
    into[at + 2] = color[2];
    into[at + 3] = 255;
  });
  const canvas = createCanvas(WIDTH * sharp, length * sharp);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  context.drawImage(colors, 0, 0, canvas.width, canvas.height);
  context.scale(sharp, sharp);
  DECORATIONS[theme](context, length);
  // A haze makes it look far below, so the ships and bullets stand out.
  context.fillStyle = HAZE[theme];
  context.fillRect(0, 0, WIDTH, length);
  return canvas;
}

function createShimmer(): HTMLCanvasElement {
  const detail = 0.8;
  const canvas = createCanvas(WIDTH * detail, LANDSCAPE_LENGTH * detail);
  paint(canvas, (column, row, into, at) => {
    // Thin bright lines where two sets of hills meet.
    const line = 1 - Math.abs(rough(column / detail, row / detail, 34, 71, 3) - 0.5) * 9;
    into[at] = 190;
    into[at + 1] = 235;
    into[at + 2] = 245;
    into[at + 3] = step(0.55, line, 0.25) * 70;
  });
  return canvas;
}

/** A heap of round puffs: white on the sunny side, blue below, with hard edges in between. */
function createCloud(seed: number, [dark, middle, light]: readonly [string, string, string]): HTMLCanvasElement {
  const canvas = createCanvas(450, 285);
  const context = canvas.getContext('2d')!;
  context.scale(1.5, 1.5);
  const puffs = Array.from({ length: 17 }, (_, i) => {
    const along = (i + 0.5) / 17;
    // Large in the middle, small at the ends.
    const size = 11 + 30 * Math.sin(along * Math.PI) * (0.55 + random(i, 0, seed) * 0.45);
    return { x: 30 + along * 240, y: 95 + (random(i, 1, seed) - 0.5) * 62 * Math.sin(along * Math.PI), size };
  });
  const layer = (shift: number, part: number, color: string): void => {
    context.fillStyle = color;
    for (const { x, y, size } of puffs) {
      context.beginPath();
      context.arc(x - shift, y - shift, size * part, 0, Math.PI * 2);
      context.fill();
    }
  };
  layer(0, 1, dark);
  context.globalCompositeOperation = 'source-atop';
  layer(3.5, 0.94, middle);
  layer(8, 0.8, light);
  return canvas;
}

const createClouds = (theme: Theme): HTMLCanvasElement[] => {
  const colors = CLOUDS[theme];
  return colors ? [101, 202, 303].map((seed) => createCloud(seed, colors)) : [];
};
const made = new Map<Theme, Scenery>();

/** Takes a moment the first time, and is remembered after that, also when the game starts again. */
export async function getScenery(theme: Theme): Promise<Scenery> {
  let scenery = made.get(theme);
  if (!scenery) {
    const front = FRONTS[theme];
    scenery = {
      ground: await remember(`ground ${theme}`, () => createGround(theme)),
      clouds: createClouds(theme),
      ...(front && { front: await remember(`front ${theme}`, () => createFront(front)) }),
      ...(theme === 'ocean' && { shimmer: await remember('shimmer', createShimmer) }),
    };
    // A landscape takes megabytes, so only the last two are kept.
    if (made.size > 1) made.delete([...made.keys()][0]!);
    made.set(theme, scenery);
  }
  return scenery;
}
