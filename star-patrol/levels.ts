// What happens in each level. Positions along a path are parts of the screen: 0,0 is the top left and 1,1 the bottom right.

export type Kind = 'light' | 'medium' | 'heavy' | 'ground' | 'tank' | 'rock';
export type PickupKind = 'power' | 'shield' | 'missiles' | 'laser' | 'wave' | 'drones';
export type Theme = 'earth' | 'ocean' | 'desert' | 'arctic' | 'volcano' | 'orbit' | 'asteroids' | 'moon' | 'jungle' | 'mothership';
export type BossKind = 'bomber' | 'kraken' | 'worm' | 'fortress' | 'dragon' | 'station' | 'giant' | 'spider' | 'queen' | 'core';
export type Point = readonly [x: number, y: number];

export interface Wave {
  /** Seconds after the start of the level. */
  at: number;
  kind: Kind;
  path: keyof typeof PATHS;
  count: number;
  /** Seconds between one enemy and the next. */
  gap?: number;
  /** Flies side by side, this far apart, with the middle one in front. */
  spread?: number;
  /** Each one at its own random place across the screen. */
  scatter?: boolean;
  /** From the other side. */
  mirror?: boolean;
  /** Which ones are a super heavy tank instead; 0 is the first. */
  tanks?: readonly number[];
  /** The same, but only on hard. */
  hardTanks?: readonly number[];
  /** Left by the last one of the wave. */
  /** Missiles, lasers and drones change places with each other each time. */
  drop?: PickupKind;
}

export interface Level { theme: Theme; boss: BossKind; bossHealth: number; waves: readonly Wave[] }

/** The landscape repeats after this many units. */
export const LANDSCAPE_LENGTH = 1200;

export const PATHS = {
  down: { seconds: 5.5, points: [[0.5, -0.1], [0.5, 0.3], [0.5, 0.7], [0.5, 1.12]] },
  // What falls and doesn't fly.
  drift: { seconds: 8.5, points: [[0.5, -0.1], [0.5, 0.3], [0.5, 0.7], [0.5, 1.12]] },
  snake: { seconds: 7, points: [[0.5, -0.1], [0.2, 0.12], [0.8, 0.32], [0.2, 0.52], [0.8, 0.74], [0.5, 1.12]] },
  // In from the left, a bend in front of the ship and out again on the same side.
  hook: { seconds: 5.5, points: [[-0.12, 0.05], [0.3, 0.14], [0.78, 0.3], [0.72, 0.5], [0.35, 0.5], [-0.15, 0.36]] },
  cross: { seconds: 5, points: [[-0.12, 0.08], [0.25, 0.2], [0.6, 0.3], [1.15, 0.52]] },
  loop: { seconds: 7, points: [[0.15, -0.1], [0.2, 0.3], [0.5, 0.48], [0.8, 0.3], [0.5, 0.14], [0.2, 0.32], [0.35, 0.65], [0.6, 1.12]] },
  // From side to side, lower every time.
  zigzag: { seconds: 7.5, points: [[-0.12, 0.02], [0.85, 0.14], [0.15, 0.3], [0.85, 0.46], [0.15, 0.62], [-0.2, 0.7]] },
  // Twice around, like a whirlwind.
  whirl: { seconds: 9, points: [[1.12, 0.08], [0.5, 0.06], [0.14, 0.23], [0.5, 0.4], [0.86, 0.23], [0.5, 0.08], [0.14, 0.26], [0.5, 0.44], [1.15, 0.5]] },
  // Slides from side to side all the way down, like on ice.
  slide: { seconds: 7, points: [[0.9, -0.1], [0.78, 0.1], [0.18, 0.2], [0.14, 0.34], [0.82, 0.48], [0.84, 0.64], [0.3, 1.12]] },
  // Dives at the ship, turns around and climbs away.
  swoop: { seconds: 5.5, points: [[0.15, -0.1], [0.18, 0.2], [0.34, 0.52], [0.56, 0.58], [0.72, 0.36], [0.8, 0.1], [0.84, -0.15]] },
  // A figure eight on its side.
  eight: { seconds: 8, points: [[-0.1, 0.06], [0.25, 0.1], [0.5, 0.24], [0.78, 0.38], [0.86, 0.22], [0.7, 0.1], [0.5, 0.24], [0.24, 0.42], [0.14, 0.26], [0.4, 0.1], [0.75, 0.2], [1.12, 0.45]] },
  // Comes in, stays for a while and leaves.
  hover: { seconds: 11, points: [[0.28, -0.12], [0.28, 0.18], [0.34, 0.22], [0.24, 0.2], [0.32, 0.23], [0.28, 0.2], [0.2, -0.15]] },
  hoverMiddle: { seconds: 13, points: [[0.5, -0.15], [0.5, 0.16], [0.36, 0.2], [0.64, 0.2], [0.36, 0.22], [0.5, 0.2], [0.5, -0.18]] },
  // Moves along with the landscape; its place depends on the level.
  ground: { seconds: 0, points: [] },
} as const satisfies Record<string, { seconds: number; points: readonly Point[] }>;

/** The middle of the river. */
export const riverX = (y: number): number => 200 + 105 * Math.sin((y / LANDSCAPE_LENGTH) * Math.PI * 2);

/** The middle of the lava: on the other side of whatever stands in the landscape. */
export const lavaX = (y: number): number => 200 - 60 * Math.cos(((y - 150) / (LANDSCAPE_LENGTH / 2)) * Math.PI * 2);

/** The rail between the space stations. */
export const railX = (y: number): number => 200 + 100 * Math.max(-1, Math.min(1, 1.8 * Math.sin((y / LANDSCAPE_LENGTH) * Math.PI * 2)));

/** The monorail of the mine carts, between the asteroids. */
export const cartX = (y: number): number => 200 - 80 * Math.cos((y / (LANDSCAPE_LENGTH / 2)) * Math.PI * 2);

/** Where the ground enemies can't leave their track. */
export const RAILS: Partial<Record<Theme, (y: number) => number>> = { orbit: railX, asteroids: cartX };

/** Something round in the landscape. */
export interface Place { readonly x: number; readonly y: number; readonly size: number }

export const ISLANDS = [{ x: 288, y: 190, size: 62 }, { x: 242, y: 520, size: 84 }, { x: 109, y: 800, size: 54 }, { x: 130, y: 1060, size: 76 }] as const satisfies readonly Place[];

/** Shallow water, with corals. */
export const REEFS = [{ x: 325, y: 805, size: 50 }, { x: 58, y: 330, size: 38 }] as const satisfies readonly Place[];

/** The lakes in the jungle. */
export const LAKES = [
  { x: 356, y: 185, size: 56 }, { x: 40, y: 325, size: 54 }, { x: 362, y: 478, size: 58 }, { x: 34, y: 625, size: 56 }, { x: 364, y: 755, size: 54 }, { x: 34, y: 905, size: 58 }, { x: 360, y: 1003, size: 42 },
] as const satisfies readonly Place[];

export const LANDMARKS = {
  earth: {
    base: { x: 342, y: 75, size: 48 }, castle: { x: 84, y: 290, size: 50 }, village: { x: 318, y: 905, size: 58 }, farm: { x: 52, y: 1110, size: 30 },
    pond: { x: 42, y: 735, size: 38 }, millA: { x: 356, y: 452, size: 24 }, millB: { x: 332, y: 545, size: 24 },
  },
  ocean: {
    lighthouse: { x: 306, y: 168, size: 20 }, town: { x: 244, y: 512, size: 36 }, gate: { x: 145, y: 442, size: 22 },
    temple: { x: 130, y: 1062, size: 34 }, wreck: { x: 325, y: 805, size: 40 },
  },
  desert: {
    pyramids: { x: 98, y: 175, size: 66 }, town: { x: 304, y: 420, size: 54 }, bones: { x: 92, y: 575, size: 44 },
    oasis: { x: 296, y: 765, size: 56 }, crash: { x: 88, y: 905, size: 44 }, ruins: { x: 302, y: 1070, size: 50 },
  },
  arctic: {
    station: { x: 304, y: 120, size: 52 }, igloos: { x: 84, y: 318, size: 44 }, ship: { x: 342, y: 372, size: 84 }, frozen: { x: 92, y: 540, size: 40 },
    crystals: { x: 312, y: 628, size: 44 }, whales: { x: 52, y: 775, size: 82 }, palace: { x: 298, y: 905, size: 54 }, peaks: { x: 92, y: 1060, size: 62 },
  },
  volcano: {
    crater: { x: 312, y: 150, size: 84 }, forge: { x: 76, y: 382, size: 48 }, nest: { x: 82, y: 522, size: 42 }, springs: { x: 322, y: 690, size: 48 },
    temple: { x: 318, y: 822, size: 48 }, obsidian: { x: 76, y: 980, size: 44 }, cones: { x: 84, y: 1112, size: 50 },
  },
  orbit: {
    wheel: { x: 94, y: 212, size: 72 }, solar: { x: 92, y: 404, size: 58 }, wreck: { x: 52, y: 606, size: 34 }, satellite: { x: 344, y: 604, size: 34 },
    dock: { x: 304, y: 800, size: 74 }, dish: { x: 308, y: 990, size: 52 }, shuttle: { x: 342, y: 1146, size: 36 },
  },
  asteroids: {
    port: { x: 322, y: 70, size: 62 }, mine: { x: 80, y: 300, size: 76 }, refinery: { x: 312, y: 600, size: 74 },
    crystals: { x: 82, y: 905, size: 68 }, drill: { x: 326, y: 1080, size: 54 },
  },
  moon: {
    crater: { x: 92, y: 165, size: 70 }, base: { x: 304, y: 320, size: 60 }, lander: { x: 84, y: 590, size: 38 }, crystals: { x: 316, y: 735, size: 50 },
    hollow: { x: 80, y: 905, size: 48 }, telescope: { x: 302, y: 1010, size: 46 },
    geyserA: { x: 112, y: 405, size: 24 }, geyserB: { x: 306, y: 545, size: 24 }, geyserC: { x: 122, y: 745, size: 24 }, geyserD: { x: 128, y: 1085, size: 24 }, geyserE: { x: 318, y: 130, size: 24 },
  },
  jungle: {
    tree: { x: 88, y: 170, size: 70 }, hive: { x: 312, y: 325, size: 54 }, pool: { x: 86, y: 475, size: 58 }, temple: { x: 310, y: 620, size: 54 },
    mushrooms: { x: 82, y: 765, size: 50 }, flower: { x: 306, y: 885, size: 58 }, pods: { x: 86, y: 1040, size: 46 }, wreck: { x: 326, y: 1110, size: 40 },
  },
  mothership: {
    reactor: { x: 92, y: 150, size: 70 }, bridge: { x: 308, y: 330, size: 64 }, hangar: { x: 88, y: 475, size: 60 }, cannon: { x: 310, y: 640, size: 58 },
    fans: { x: 86, y: 790, size: 56 }, dish: { x: 314, y: 900, size: 46 }, silos: { x: 90, y: 1050, size: 52 }, mast: { x: 322, y: 1110, size: 40 },
  },
} as const satisfies Record<Theme, Record<string, Place>>;

/** How far a place is from the middle of something: 1 is about the edge. */
export function awayFrom(place: Place, x: number, y: number): number {
  const away = Math.abs((((y - place.y) % LANDSCAPE_LENGTH) + LANDSCAPE_LENGTH) % LANDSCAPE_LENGTH);
  return Math.hypot(x - place.x, Math.min(away, LANDSCAPE_LENGTH - away) * 0.85) / place.size;
}

/** How far the river reaches from its middle, with all its bends. */
const RIVER_REACH = 46;
const LAVA_REACH = 42;

/** How far this place is from the river, the lava and everything that stands in the landscape. */
export function spaceAt(theme: Theme, x: number, y: number): number {
  const places: readonly Place[] = [...Object.values(LANDMARKS[theme]), ...(theme === 'ocean' ? [...ISLANDS, ...REEFS] : theme === 'jungle' ? LAKES : [])];
  return Math.min(theme === 'earth' ? Math.abs(x - riverX(y)) - RIVER_REACH : theme === 'volcano' ? Math.abs(x - lavaX(y)) - LAVA_REACH : Infinity,
    ...places.map((place) => (awayFrom(place, x, y) - 1) * place.size));
}

/** Where a tank stays out of the river or the lava, and off the buildings, or a boat off the islands. On a rail there is no choice. */
export function groundX(theme: Theme, y: number): number {
  const rail = RAILS[theme];
  if (rail) return rail(y);
  const space = (x: number): number => spaceAt(theme, x, y);
  return [60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340].reduce((best, x) => (space(x) > space(best) ? x : best));
}

const EARTH: Level = {
  theme: 'earth',
  boss: 'bomber',
  bossHealth: 440,
  waves: [
    { at: 2, kind: 'light', path: 'down', count: 3, spread: 70 },
    { at: 6, kind: 'light', path: 'cross', count: 5, gap: 0.45, drop: 'shield' },
    { at: 10, kind: 'light', path: 'cross', count: 5, gap: 0.45, mirror: true, drop: 'power' },
    { at: 14, kind: 'ground', path: 'ground', count: 2, gap: 2 },
    { at: 16, kind: 'light', path: 'snake', count: 6, gap: 0.5 },
    { at: 22, kind: 'medium', path: 'hover', count: 1 },
    { at: 23, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 28, kind: 'light', path: 'down', count: 5, spread: 62 },
    { at: 32, kind: 'light', path: 'hook', count: 6, gap: 0.4, drop: 'power' },
    { at: 36, kind: 'ground', path: 'ground', count: 3, gap: 2.2, hardTanks: [0] },
    { at: 38, kind: 'light', path: 'hook', count: 6, gap: 0.4, mirror: true },
    { at: 43, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 48, kind: 'light', path: 'cross', count: 5, gap: 0.4 },
    { at: 53, kind: 'light', path: 'loop', count: 7, gap: 0.42 },
    { at: 58, kind: 'light', path: 'loop', count: 7, gap: 0.42, mirror: true, drop: 'power' },
    { at: 62, kind: 'ground', path: 'ground', count: 3, gap: 1.8 },
    { at: 64, kind: 'medium', path: 'down', count: 3, spread: 100 },
    { at: 69, kind: 'light', path: 'snake', count: 8, gap: 0.4 },
    { at: 74, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 77, kind: 'medium', path: 'hover', count: 1 },
    { at: 78, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 84, kind: 'light', path: 'down', count: 5, spread: 70, drop: 'power' },
  ],
};

const OCEAN: Level = {
  theme: 'ocean',
  boss: 'kraken',
  bossHealth: 400,
  waves: [
    { at: 2, kind: 'light', path: 'hook', count: 5, gap: 0.4 },
    { at: 5, kind: 'light', path: 'hook', count: 5, gap: 0.4, mirror: true },
    { at: 9, kind: 'ground', path: 'ground', count: 3, gap: 1.8, drop: 'power' },
    { at: 12, kind: 'light', path: 'down', count: 5, spread: 66 },
    { at: 16, kind: 'medium', path: 'hover', count: 1 },
    { at: 16.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 21, kind: 'light', path: 'loop', count: 8, gap: 0.36 },
    { at: 26, kind: 'light', path: 'snake', count: 8, gap: 0.38, drop: 'power' },
    { at: 30, kind: 'ground', path: 'ground', count: 4, gap: 1.6 },
    { at: 33, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 38, kind: 'light', path: 'cross', count: 6, gap: 0.36 },
    { at: 39, kind: 'light', path: 'cross', count: 6, gap: 0.36, mirror: true },
    { at: 45, kind: 'medium', path: 'down', count: 3, spread: 110, drop: 'power' },
    { at: 50, kind: 'light', path: 'hook', count: 7, gap: 0.34 },
    { at: 53, kind: 'ground', path: 'ground', count: 4, gap: 1.5, hardTanks: [0] },
    { at: 56, kind: 'light', path: 'loop', count: 8, gap: 0.34, mirror: true },
    { at: 61, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 64, kind: 'light', path: 'snake', count: 8, gap: 0.36, mirror: true },
    { at: 70, kind: 'medium', path: 'snake', count: 4, gap: 0.9, drop: 'power' },
    { at: 75, kind: 'light', path: 'down', count: 5, spread: 72 },
    { at: 78, kind: 'light', path: 'down', count: 5, spread: 72 },
    { at: 82, kind: 'medium', path: 'hover', count: 1 },
    { at: 82.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
  ],
};

const DESERT: Level = {
  theme: 'desert',
  boss: 'worm',
  bossHealth: 215,
  waves: [
    { at: 2, kind: 'light', path: 'zigzag', count: 6, gap: 0.42 },
    { at: 7, kind: 'light', path: 'zigzag', count: 6, gap: 0.42, mirror: true, drop: 'power' },
    { at: 12, kind: 'ground', path: 'ground', count: 3, gap: 1.8 },
    { at: 13, kind: 'medium', path: 'hover', count: 1 },
    { at: 13.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 19, kind: 'light', path: 'whirl', count: 9, gap: 0.38, drop: 'missiles' },
    { at: 26, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 31, kind: 'light', path: 'down', count: 5, spread: 68 },
    { at: 35, kind: 'ground', path: 'ground', count: 4, gap: 1.6, tanks: [0] },
    { at: 36, kind: 'light', path: 'hook', count: 6, gap: 0.36 },
    { at: 39, kind: 'light', path: 'hook', count: 6, gap: 0.36, mirror: true },
    { at: 44, kind: 'medium', path: 'down', count: 3, spread: 105, drop: 'shield' },
    { at: 49, kind: 'light', path: 'whirl', count: 10, gap: 0.34, mirror: true, drop: 'missiles' },
    { at: 56, kind: 'medium', path: 'snake', count: 4, gap: 0.9, drop: 'power' },
    { at: 61, kind: 'ground', path: 'ground', count: 4, gap: 1.5 },
    { at: 63, kind: 'heavy', path: 'hoverMiddle', count: 1 },
    { at: 64, kind: 'light', path: 'cross', count: 6, gap: 0.36 },
    { at: 70, kind: 'light', path: 'zigzag', count: 8, gap: 0.34, drop: 'shield' },
    { at: 75, kind: 'medium', path: 'hover', count: 1 },
    { at: 75.5, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 81, kind: 'light', path: 'down', count: 5, spread: 70, drop: 'power' },
    { at: 84, kind: 'light', path: 'down', count: 5, spread: 70, drop: 'missiles' },
  ],
};

const ARCTIC: Level = {
  theme: 'arctic',
  boss: 'fortress',
  bossHealth: 370,
  waves: [
    { at: 2, kind: 'light', path: 'slide', count: 6, gap: 0.42 },
    { at: 6.5, kind: 'light', path: 'slide', count: 6, gap: 0.42, mirror: true, drop: 'power' },
    { at: 11, kind: 'medium', path: 'down', count: 2, spread: 190, drop: 'missiles' },
    { at: 14, kind: 'ground', path: 'ground', count: 4, gap: 1.6 },
    { at: 16, kind: 'light', path: 'loop', count: 8, gap: 0.36, drop: 'shield' },
    { at: 22, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 28, kind: 'light', path: 'cross', count: 6, gap: 0.34 },
    { at: 30, kind: 'light', path: 'cross', count: 6, gap: 0.34, mirror: true },
    { at: 35, kind: 'medium', path: 'snake', count: 4, gap: 1, drop: 'shield' },
    { at: 41, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 42, kind: 'light', path: 'down', count: 5, spread: 70, drop: 'missiles' },
    { at: 45, kind: 'light', path: 'slide', count: 9, gap: 0.34, drop: 'power' },
    { at: 51, kind: 'medium', path: 'hover', count: 1 },
    { at: 51.5, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 53, kind: 'light', path: 'whirl', count: 9, gap: 0.36 },
    { at: 61, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 63, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 67, kind: 'light', path: 'hook', count: 7, gap: 0.34, mirror: true },
    { at: 72, kind: 'medium', path: 'down', count: 3, spread: 110, drop: 'power' },
    { at: 77, kind: 'light', path: 'slide', count: 8, gap: 0.34, mirror: true, drop: 'shield' },
    { at: 82, kind: 'light', path: 'zigzag', count: 8, gap: 0.34, drop: 'missiles' },
  ],
};

const VOLCANO: Level = {
  theme: 'volcano',
  boss: 'dragon',
  bossHealth: 410,
  waves: [
    { at: 2, kind: 'light', path: 'swoop', count: 6, gap: 0.4 },
    { at: 6, kind: 'light', path: 'swoop', count: 6, gap: 0.4, mirror: true, drop: 'power' },
    { at: 10, kind: 'ground', path: 'ground', count: 4, gap: 1.6 },
    { at: 12, kind: 'medium', path: 'hover', count: 1 },
    { at: 12.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 17, kind: 'light', path: 'zigzag', count: 8, gap: 0.34, drop: 'missiles' },
    { at: 23, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 27, kind: 'light', path: 'down', count: 5, spread: 70 },
    { at: 31, kind: 'light', path: 'whirl', count: 10, gap: 0.32 },
    { at: 34, kind: 'medium', path: 'down', count: 2, spread: 200 },
    { at: 38, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 39, kind: 'medium', path: 'snake', count: 4, gap: 0.9, drop: 'shield' },
    { at: 45, kind: 'light', path: 'swoop', count: 8, gap: 0.32, drop: 'power' },
    { at: 48, kind: 'light', path: 'swoop', count: 8, gap: 0.32, mirror: true, drop: 'laser' },
    { at: 53, kind: 'medium', path: 'down', count: 3, spread: 110 },
    { at: 55, kind: 'light', path: 'hook', count: 7, gap: 0.32 },
    { at: 58, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 60, kind: 'ground', path: 'ground', count: 4, gap: 1.5 },
    { at: 63, kind: 'light', path: 'cross', count: 6, gap: 0.34 },
    { at: 65, kind: 'light', path: 'cross', count: 6, gap: 0.34, mirror: true, drop: 'drones' },
    { at: 70, kind: 'medium', path: 'hover', count: 1 },
    { at: 70.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'power' },
    { at: 73, kind: 'light', path: 'loop', count: 8, gap: 0.32 },
    { at: 75, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 79, kind: 'light', path: 'swoop', count: 8, gap: 0.3, drop: 'shield' },
    { at: 82, kind: 'light', path: 'down', count: 5, spread: 72, drop: 'missiles' },
  ],
};

const ORBIT: Level = {
  theme: 'orbit',
  boss: 'station',
  bossHealth: 310,
  waves: [
    { at: 2, kind: 'light', path: 'eight', count: 8, gap: 0.34 },
    { at: 7, kind: 'light', path: 'eight', count: 8, gap: 0.34, mirror: true, drop: 'power' },
    { at: 11, kind: 'ground', path: 'ground', count: 4, gap: 1.5 },
    { at: 13, kind: 'medium', path: 'hover', count: 1 },
    { at: 13.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 17, kind: 'light', path: 'swoop', count: 7, gap: 0.32, drop: 'missiles' },
    { at: 19, kind: 'light', path: 'swoop', count: 7, gap: 0.32, mirror: true },
    { at: 24, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 27, kind: 'ground', path: 'ground', count: 4, gap: 1.4, tanks: [0] },
    { at: 29, kind: 'light', path: 'cross', count: 7, gap: 0.3 },
    { at: 31, kind: 'light', path: 'cross', count: 7, gap: 0.3, mirror: true },
    { at: 34, kind: 'medium', path: 'down', count: 3, spread: 115, drop: 'shield' },
    { at: 38, kind: 'light', path: 'whirl', count: 10, gap: 0.3 },
    { at: 43, kind: 'medium', path: 'snake', count: 5, gap: 0.8, drop: 'power' },
    { at: 46, kind: 'ground', path: 'ground', count: 4, gap: 1.4 },
    { at: 49, kind: 'light', path: 'zigzag', count: 9, gap: 0.3, drop: 'laser' },
    { at: 51, kind: 'medium', path: 'down', count: 2, spread: 220 },
    { at: 55, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 57, kind: 'light', path: 'hook', count: 7, gap: 0.3 },
    { at: 60, kind: 'light', path: 'hook', count: 7, gap: 0.3, mirror: true, drop: 'drones' },
    { at: 64, kind: 'ground', path: 'ground', count: 5, gap: 1.3, tanks: [0] },
    { at: 66, kind: 'medium', path: 'hover', count: 1 },
    { at: 66.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'power' },
    { at: 70, kind: 'light', path: 'eight', count: 10, gap: 0.28 },
    { at: 73, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 77, kind: 'medium', path: 'down', count: 3, spread: 120 },
    { at: 79, kind: 'light', path: 'down', count: 5, spread: 72, drop: 'power' },
    { at: 81, kind: 'light', path: 'swoop', count: 8, gap: 0.28, drop: 'missiles' },
  ],
};

const ASTEROIDS: Level = {
  theme: 'asteroids',
  boss: 'giant',
  bossHealth: 410,
  waves: [
    { at: 1.5, kind: 'rock', path: 'drift', count: 5, gap: 0.9, scatter: true },
    { at: 5, kind: 'light', path: 'cross', count: 6, gap: 0.34 },
    { at: 7, kind: 'light', path: 'cross', count: 6, gap: 0.34, mirror: true, drop: 'power' },
    { at: 11, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 12, kind: 'rock', path: 'drift', count: 7, gap: 0.8, scatter: true },
    { at: 17, kind: 'medium', path: 'hover', count: 1 },
    { at: 17.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 22, kind: 'light', path: 'snake', count: 9, gap: 0.32, drop: 'wave' },
    { at: 27, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 31, kind: 'rock', path: 'drift', count: 8, gap: 0.7, scatter: true },
    { at: 33, kind: 'light', path: 'swoop', count: 7, gap: 0.32 },
    { at: 38, kind: 'medium', path: 'down', count: 3, spread: 115, drop: 'shield' },
    { at: 41, kind: 'ground', path: 'ground', count: 4, gap: 1.4, tanks: [0] },
    { at: 43, kind: 'light', path: 'eight', count: 9, gap: 0.3, drop: 'laser' },
    { at: 48, kind: 'rock', path: 'drift', count: 9, gap: 0.6, scatter: true, drop: 'power' },
    { at: 53, kind: 'light', path: 'hook', count: 7, gap: 0.3 },
    { at: 55.5, kind: 'light', path: 'hook', count: 7, gap: 0.3, mirror: true, drop: 'drones' },
    { at: 59, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 62, kind: 'rock', path: 'drift', count: 7, gap: 0.9, scatter: true },
    { at: 66, kind: 'ground', path: 'ground', count: 4, gap: 1.3, tanks: [0] },
    { at: 68, kind: 'medium', path: 'hover', count: 1 },
    { at: 68.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'power' },
    { at: 72, kind: 'light', path: 'zigzag', count: 9, gap: 0.3 },
    { at: 76, kind: 'rock', path: 'drift', count: 10, gap: 0.55, scatter: true, drop: 'shield' },
    { at: 80, kind: 'light', path: 'down', count: 5, spread: 72, drop: 'missiles' },
  ],
};

const MOON: Level = {
  theme: 'moon',
  boss: 'spider',
  bossHealth: 410,
  waves: [
    { at: 2, kind: 'light', path: 'loop', count: 8, gap: 0.34 },
    { at: 6, kind: 'light', path: 'loop', count: 8, gap: 0.34, mirror: true, drop: 'power' },
    { at: 10, kind: 'ground', path: 'ground', count: 4, gap: 1.5, tanks: [0] },
    { at: 12, kind: 'medium', path: 'hover', count: 1 },
    { at: 12.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 17, kind: 'light', path: 'slide', count: 9, gap: 0.3, drop: 'wave' },
    { at: 22, kind: 'medium', path: 'snake', count: 4, gap: 0.9, drop: 'power' },
    { at: 27, kind: 'heavy', path: 'hoverMiddle', count: 1 },
    { at: 29, kind: 'light', path: 'cross', count: 7, gap: 0.3 },
    { at: 31, kind: 'light', path: 'cross', count: 7, gap: 0.3, mirror: true, drop: 'shield' },
    { at: 36, kind: 'ground', path: 'ground', count: 5, gap: 1.3, tanks: [0] },
    { at: 37, kind: 'light', path: 'whirl', count: 11, gap: 0.3 },
    { at: 43, kind: 'medium', path: 'down', count: 3, spread: 115, drop: 'power' },
    { at: 47, kind: 'light', path: 'swoop', count: 8, gap: 0.3, drop: 'laser' },
    { at: 49, kind: 'light', path: 'swoop', count: 8, gap: 0.3, mirror: true },
    { at: 54, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 57, kind: 'medium', path: 'hover', count: 1 },
    { at: 57.5, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 61, kind: 'ground', path: 'ground', count: 4, gap: 1.3, tanks: [0] },
    { at: 63, kind: 'light', path: 'eight', count: 10, gap: 0.28, drop: 'drones' },
    { at: 69, kind: 'medium', path: 'snake', count: 5, gap: 0.8, mirror: true, drop: 'power' },
    { at: 73, kind: 'light', path: 'hook', count: 8, gap: 0.28 },
    { at: 76, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 80, kind: 'light', path: 'down', count: 5, spread: 72, drop: 'missiles' },
  ],
};

const JUNGLE: Level = {
  theme: 'jungle',
  boss: 'queen',
  bossHealth: 410,
  waves: [
    { at: 2, kind: 'light', path: 'zigzag', count: 8, gap: 0.32 },
    { at: 5, kind: 'light', path: 'zigzag', count: 8, gap: 0.32, mirror: true, drop: 'power' },
    { at: 10, kind: 'medium', path: 'down', count: 3, spread: 115 },
    { at: 12, kind: 'ground', path: 'ground', count: 4, gap: 1.4, tanks: [0], drop: 'shield' },
    { at: 15, kind: 'light', path: 'whirl', count: 11, gap: 0.3, drop: 'wave' },
    { at: 21, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 25, kind: 'light', path: 'hook', count: 8, gap: 0.28 },
    { at: 27, kind: 'light', path: 'hook', count: 8, gap: 0.28, mirror: true },
    { at: 31, kind: 'medium', path: 'hover', count: 1 },
    { at: 31.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 35, kind: 'ground', path: 'ground', count: 5, gap: 1.3, tanks: [0] },
    { at: 36, kind: 'light', path: 'eight', count: 10, gap: 0.28 },
    { at: 41, kind: 'medium', path: 'snake', count: 5, gap: 0.8, drop: 'power' },
    { at: 46, kind: 'light', path: 'swoop', count: 9, gap: 0.28, drop: 'laser' },
    { at: 48, kind: 'light', path: 'swoop', count: 9, gap: 0.28, mirror: true },
    { at: 53, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 55, kind: 'light', path: 'loop', count: 9, gap: 0.3, drop: 'drones' },
    { at: 60, kind: 'ground', path: 'ground', count: 5, gap: 1.2, tanks: [0, 4] },
    { at: 61, kind: 'medium', path: 'hover', count: 1 },
    { at: 61.5, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 64, kind: 'light', path: 'snake', count: 10, gap: 0.28, drop: 'power' },
    { at: 69, kind: 'medium', path: 'down', count: 3, spread: 120 },
    { at: 72, kind: 'light', path: 'cross', count: 8, gap: 0.28 },
    { at: 74, kind: 'light', path: 'cross', count: 8, gap: 0.28, mirror: true },
    { at: 77, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 81, kind: 'light', path: 'whirl', count: 10, gap: 0.28, drop: 'missiles' },
  ],
};

const MOTHERSHIP: Level = {
  theme: 'mothership',
  boss: 'core',
  bossHealth: 410,
  waves: [
    { at: 2, kind: 'light', path: 'swoop', count: 8, gap: 0.3 },
    { at: 4, kind: 'light', path: 'swoop', count: 8, gap: 0.3, mirror: true, drop: 'power' },
    { at: 8, kind: 'ground', path: 'ground', count: 5, gap: 1.3, tanks: [0] },
    { at: 10, kind: 'medium', path: 'hover', count: 1 },
    { at: 10.5, kind: 'medium', path: 'hover', count: 1, mirror: true, drop: 'shield' },
    { at: 14, kind: 'light', path: 'eight', count: 10, gap: 0.28, drop: 'wave' },
    { at: 19, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'power' },
    { at: 22, kind: 'light', path: 'down', count: 5, spread: 72 },
    { at: 25, kind: 'medium', path: 'snake', count: 5, gap: 0.8 },
    { at: 29, kind: 'ground', path: 'ground', count: 5, gap: 1.2, tanks: [0], drop: 'shield' },
    { at: 31, kind: 'light', path: 'cross', count: 8, gap: 0.28 },
    { at: 33, kind: 'light', path: 'cross', count: 8, gap: 0.28, mirror: true },
    { at: 37, kind: 'medium', path: 'down', count: 3, spread: 120, drop: 'power' },
    { at: 41, kind: 'light', path: 'whirl', count: 12, gap: 0.28, drop: 'laser' },
    { at: 46, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 49, kind: 'medium', path: 'hover', count: 1 },
    { at: 49.5, kind: 'medium', path: 'hover', count: 1, mirror: true },
    { at: 53, kind: 'light', path: 'hook', count: 8, gap: 0.28 },
    { at: 55, kind: 'light', path: 'hook', count: 8, gap: 0.28, mirror: true },
    { at: 58, kind: 'ground', path: 'ground', count: 5, gap: 1.2, tanks: [0] },
    { at: 60, kind: 'medium', path: 'snake', count: 5, gap: 0.8, mirror: true, drop: 'power' },
    { at: 64, kind: 'light', path: 'zigzag', count: 10, gap: 0.27, drop: 'drones' },
    { at: 68, kind: 'heavy', path: 'hoverMiddle', count: 1, drop: 'shield' },
    { at: 71, kind: 'light', path: 'slide', count: 9, gap: 0.28 },
    { at: 74, kind: 'medium', path: 'down', count: 3, spread: 120 },
    { at: 77, kind: 'ground', path: 'ground', count: 4, gap: 1.2, tanks: [0] },
    { at: 79, kind: 'light', path: 'swoop', count: 9, gap: 0.27, mirror: true, drop: 'power' },
    { at: 81, kind: 'light', path: 'swoop', count: 9, gap: 0.27, drop: 'missiles' },
  ],
};

/** In the order in which they are played. */
export const LEVELS: readonly Level[] = [EARTH, OCEAN, DESERT, ARCTIC, VOLCANO, ORBIT, ASTEROIDS, MOON, JUNGLE, MOTHERSHIP];
export const LEVEL_COUNT = LEVELS.length;
