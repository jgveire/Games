// What stands in the landscapes: trees, buildings and boats, seen from above and painted in flat colors.
// The sun is at the top left, so every shadow falls to the bottom right.

import { LANDMARKS, cartX, railX } from './levels.ts';

type Context = CanvasRenderingContext2D;
type Points = readonly (readonly [x: number, y: number])[];

const SHADOW = 'rgb(22 30 84 / 0.38)';
const STONE = '#d8d2c8';

function area(context: Context, points: Points, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.fill();
}

function disc(context: Context, x: number, y: number, size: number, color: string): void {
  context.fillStyle = color;
  context.beginPath();
  context.arc(x, y, size, 0, Math.PI * 2);
  context.fill();
}

function line(context: Context, points: Points, width: number, color: string): void {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  for (const [x, y] of points) context.lineTo(x, y);
  context.stroke();
}

/** Draws something around its own middle. */
function at(context: Context, x: number, y: number, angle: number, draw: () => void): void {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  draw();
  context.restore();
}

/** A roof with two sides; the one towards the sun is lighter. */
function house(context: Context, x: number, y: number, width: number, length: number, angle: number, [light, dark]: readonly [string, string], height = 4): void {
  for (const part of [0.5, 1]) {
    at(context, x + height * part, y + height * part * 1.1, angle, () => {
      context.fillStyle = part === 1 ? SHADOW : 'rgb(22 30 84 / 0.2)';
      context.fillRect(-width / 2, -length / 2, width, length);
    });
  }
  at(context, x, y, angle, () => {
    const isLeftLit = Math.cos(angle) + Math.sin(angle) > 0;
    context.fillStyle = isLeftLit ? light : dark;
    context.fillRect(-width / 2, -length / 2, width / 2, length);
    context.fillStyle = isLeftLit ? dark : light;
    context.fillRect(0, -length / 2, width / 2, length);
    context.fillStyle = 'rgb(255 250 225 / 0.75)';
    context.fillRect(-0.5, -length / 2, 1, length);
  });
}

/** A round tower with a pointed roof. */
function tower(context: Context, x: number, y: number, size: number, height: number, [light, dark]: readonly [string, string]): void {
  line(context, [[x, y], [x + height, y + height * 1.1]], size * 2, SHADOW);
  disc(context, x, y, size + 1, STONE);
  disc(context, x, y, size, dark);
  context.fillStyle = light;
  context.beginPath();
  context.moveTo(x, y);
  context.arc(x, y, size, Math.PI * 0.72, Math.PI * 1.78);
  context.fill();
  disc(context, x, y, size * 0.2, '#fff6d8');
}

const RED = ['#ee7450', '#b8443f'] as const;
const BLUE = ['#5d9be6', '#3563ad'] as const;
const WHITE = ['#fbf6ea', '#c4c5d8'] as const;
const STRAW = ['#e9bd68', '#b98545'] as const;
const GREY = ['#a9b3c8', '#727d9b'] as const;

// ---- Trees ----

type Tones = readonly [dark: string, middle: string, light: string];
const LEAVES: readonly Tones[] = [
  ['#2c6a50', '#479150', '#86bd58'],
  ['#2a6354', '#3f8753', '#74b15a'],
  ['#357250', '#559a4c', '#9cc75c'],
  ['#245c58', '#367c5c', '#62a564'],
];
const BLOSSOM: Tones = ['#b0648f', '#e996b5', '#ffd0da'];
const FIR: Tones = ['#1f5560', '#3c7f7c', '#f4faff'];
const PALM: Tones = ['#1f6a54', '#3b9a55', '#93cf5f'];

/** How large a picture of a tree is, in units. */
export const TREE_SIZE = 30;

function picture(draw: (context: Context) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = TREE_SIZE * 2;
  const context = canvas.getContext('2d')!;
  context.setTransform(2, 0, 0, 2, TREE_SIZE, TREE_SIZE);
  draw(context);
  return canvas;
}

/** A crown of loose clusters, in three tones with hard edges. */
function crown([dark, middle, light]: Tones, turn: number): HTMLCanvasElement {
  return picture((context) => {
    const clusters = Array.from({ length: 7 }, (_, i): [number, number, number] => {
      const angle = turn + (i * Math.PI * 2) / 7;
      return [Math.cos(angle) * 5.2, Math.sin(angle) * 5.2, 3.9 + Math.sin(turn * 5 + i * 2.3) * 0.9];
    });
    disc(context, 0, 0, 6.5, dark);
    for (const [x, y, size] of clusters) disc(context, x, y, size, dark);
    disc(context, -1, -1, 5, middle);
    for (const [x, y, size] of clusters) disc(context, x * 0.9 - 1.2, y * 0.9 - 1.3, size * 0.74, middle);
    for (const [x, y, size] of clusters) if (x + y < 2.5) disc(context, x * 0.72 - 1.9, y * 0.72 - 2.1, size * 0.47, light);
  });
}

function palm(turn: number): HTMLCanvasElement {
  return picture((context) => {
    for (const [color, wide, shift] of [[PALM[0], 2.7, 1], [PALM[1], 2.1, 0], [PALM[2], 0.8, -0.5]] as const) {
      for (let i = 0; i < 8; i++) {
        at(context, shift, shift, turn + (i * Math.PI) / 4, () => area(context, [[0, 0], [4, -wide], [10.5, 0.8], [4, wide]], color));
      }
    }
    disc(context, 0, 0, 1.5, '#8a5a3a');
  });
}

/** The shadow of any tree, in a solid color so that shadows don't add up. */
const shade = (color: string): HTMLCanvasElement => picture((context) => disc(context, 0, 0, 8.6, color));

export interface Trees { crowns: HTMLCanvasElement[]; blossoms: HTMLCanvasElement[]; palms: HTMLCanvasElement[]; shade: HTMLCanvasElement }
let trees: Trees | undefined;
export const getTrees = (): Trees => (trees ??= {
  crowns: LEAVES.map((tones, i) => crown(tones, i * 1.3)),
  blossoms: [crown(BLOSSOM, 0.4), crown(BLOSSOM, 2)],
  palms: [palm(0.1), palm(0.5)],
  shade: shade('#2a5f5c'),
});

export function tree(context: Context, image: HTMLCanvasElement, x: number, y: number, size = 1): void {
  const width = TREE_SIZE * size;
  context.drawImage(image, x - width / 2, y - width / 2, width, width);
}

function blossoms(context: Context, places: Points, size = 0.8): void {
  const { blossoms: images } = getTrees();
  for (const [x, y] of places) disc(context, x + 3, y + 3.5, 8 * size, SHADOW);
  places.forEach(([x, y], i) => tree(context, images[i % images.length]!, x, y, size));
}

// ---- Earth ----

const ROAD = '#f0dcb0';
const ROAD_EDGE = '#b99d72';

/** The road from side to side, over the bridge. */
const roadY = (x: number): number => 612 + 12 * Math.sin(x / 48);

const { castle: CASTLE, village: VILLAGE } = LANDMARKS.earth;
/** From the castle and the village to the road. */
const LANES: readonly Points[] = [
  [[CASTLE.x, CASTLE.y + 42], [CASTLE.x + 5, 390], [CASTLE.x + 24, 450], [CASTLE.x + 16, 530], [CASTLE.x + 20, roadY(CASTLE.x + 20)]],
  [[VILLAGE.x, VILLAGE.y - 20], [VILLAGE.x - 6, 800], [VILLAGE.x + 8, 720], [VILLAGE.x - 2, 660], [VILLAGE.x, roadY(VILLAGE.x)]],
];

/** Whether there is a road here, so no trees. */
export const isRoad = (x: number, y: number): boolean => Math.abs(y - roadY(x)) < 14 || LANES.some((lane) => lane.some(([toX, toY], i) => {
  const [fromX, fromY] = lane[Math.max(0, i - 1)]!;
  if (y < fromY || y > toY || toY === fromY) return false;
  return Math.abs(x - fromX - ((toX - fromX) * (y - fromY)) / (toY - fromY)) < 11;
}));

function roads(context: Context): void {
  const main: [number, number][] = [];
  for (let x = -5; x <= 405; x += 5) main.push([x, roadY(x)]);
  for (const [width, color] of [[9, ROAD_EDGE], [6.4, ROAD]] as const) for (const lane of [main, ...LANES]) line(context, lane, width, color);
}

/** From bank to bank at the given place. */
function bridge(context: Context, x: number, y: number): void {
  at(context, x, y, Math.atan2(roadY(x + 5) - roadY(x - 5), 10), () => {
    context.fillStyle = SHADOW;
    context.fillRect(-27, 0, 56, 17);
    context.fillStyle = '#9c8f92';
    context.fillRect(-30, -8, 60, 16);
    for (let pillar = -18; pillar <= 18; pillar += 12) {
      context.fillRect(pillar - 3, -10.5, 6, 21);
    }
    context.fillStyle = '#efe3c8';
    context.fillRect(-30, -6.5, 60, 12);
    context.fillStyle = '#c9b594';
    context.fillRect(-30, -4.5, 60, 8.5);
    context.fillStyle = '#dcc9a6';
    for (let stone = -28; stone < 30; stone += 6) context.fillRect(stone, -4.5, 2.6, 8.5);
  });
}

function castle(context: Context): void {
  const { x, y } = LANDMARKS.earth.castle;
  at(context, x, y, 0, () => {
    // The moat, with a bank around it.
    disc(context, 0, 0, 46, '#dcc993');
    disc(context, 0, 0, 43, '#6ccfdc');
    disc(context, 0, 0, 40, '#3a9fce');
    disc(context, 0, 0, 33.5, '#dcc993');
    disc(context, 0, 0, 32, '#83b85c');
    context.fillStyle = '#b08a5c';
    context.fillRect(-4, 28, 8, 17);
    const corners = [[-19, -19], [19, -19], [19, 19], [-19, 19]] as const;
    area(context, [[-19, -19], [19, -19], [28, -9], [28, 29], [-10, 29], [-19, 19]], SHADOW);
    context.fillStyle = '#eee0c0';
    context.fillRect(-19, -19, 38, 38);
    line(context, [...corners, corners[0]], 6, '#a8a4b4');
    line(context, [...corners, corners[0]], 4, STONE);
    context.fillStyle = '#7a5a48';
    context.fillRect(-3.5, 16, 7, 6);
    house(context, 2, -3, 13, 20, Math.PI / 2, BLUE, 7);
    tower(context, -8, -4, 6, 11, BLUE);
    for (const [cx, cy] of corners) tower(context, cx, cy, 5.5, 9, RED);
  });
  blossoms(context, [[x - 35, y - 42], [x - 48, y - 30], [x + 40, y + 36], [x + 28, y + 46]]);
}

function village(context: Context): void {
  const { x, y } = LANDMARKS.earth.village;
  disc(context, x, y, 54, '#9cc768');
  for (let i = 0; i < 5; i++) {
    const angle = 0.5 + (i * Math.PI * 2) / 5;
    line(context, [[x, y], [x + Math.cos(angle) * 52, y + Math.sin(angle) * 52]], 5, ROAD);
  }
  context.strokeStyle = ROAD;
  context.lineWidth = 5;
  context.beginPath();
  context.arc(x, y, 35, 0, Math.PI * 2);
  context.stroke();
  disc(context, x, y, 19, ROAD);
  const roofs = [RED, RED, STRAW, RED, BLUE, RED, WHITE];
  for (const [count, away, size] of [[9, 26.5, 8.5], [16, 45, 9.5]] as const) {
    for (let i = 0; i < count; i++) {
      const angle = 0.2 + (i * Math.PI * 2) / count;
      // Not in the middle of a street.
      if (Math.abs((((angle - 0.5) / (Math.PI * 2)) * 5 + 10.5) % 1 - 0.5) < 0.07) continue;
      house(context, x + Math.cos(angle) * away, y + Math.sin(angle) * away, size, size + 3 + (i % 3) * 1.5, angle + (i % 2) * (Math.PI / 2), roofs[(i * 3 + count) % roofs.length]!);
    }
  }
  house(context, x + 2, y - 1, 9, 19, Math.PI / 2, WHITE, 6);
  tower(context, x - 10, y - 1, 5, 13, BLUE);
  blossoms(context, [[x + 8, y + 13], [x - 14, y + 13], [x - 50, y + 24], [x + 44, y - 38]], 0.6);
}

function mill(context: Context, x: number, y: number, turn: number): void {
  disc(context, x, y, 17, '#a5cb68');
  line(context, [[x, y], [x + 13, y + 14]], 14, SHADOW);
  for (let sail = 0; sail < 4; sail++) {
    at(context, x + 15, y + 16, turn + (sail * Math.PI) / 2, () => {
      context.fillStyle = SHADOW;
      context.fillRect(2, -1, 17, 5);
    });
  }
  disc(context, x, y, 8.5, '#b8b0ba');
  disc(context, x - 0.8, y - 0.8, 7.4, '#f6efe0');
  tower(context, x, y, 5, 0, RED);
  for (let sail = 0; sail < 4; sail++) {
    at(context, x, y, turn + (sail * Math.PI) / 2, () => {
      context.fillStyle = '#fffaf0';
      context.fillRect(4, 0, 16, 5);
      context.fillStyle = '#8b6748';
      context.fillRect(0, -1, 20, 1.6);
      for (let bar = 6; bar < 20; bar += 3.5) context.fillRect(bar, 0, 0.7, 5);
    });
  }
  disc(context, x, y, 1.9, '#6b4a3a');
}

/** Where the patrol comes from. */
function base(context: Context): void {
  const { x, y } = LANDMARKS.earth.base;
  area(context, [[x - 44, y - 30], [x - 30, y - 44], [x + 62, y - 44], [x + 62, y + 44], [x - 30, y + 44], [x - 44, y + 30]], '#8c96ac');
  area(context, [[x - 41, y - 29], [x - 29, y - 41], [x + 62, y - 41], [x + 62, y + 41], [x - 29, y + 41], [x - 41, y + 29]], '#b4bccb');
  // The landing circle.
  disc(context, x - 14, y + 12, 23, '#f4c53f');
  disc(context, x - 14, y + 12, 20.5, '#6d7891');
  context.strokeStyle = '#f5f2e8';
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x - 14, y + 12, 13, 0, Math.PI * 2);
  context.stroke();
  line(context, [[x - 20, y + 16], [x - 14, y + 6], [x - 8, y + 16]], 3, '#f5f2e8');
  for (let i = 0; i < 3; i++) house(context, x + 33, y - 22 + i * 20, 15, 30, Math.PI / 2, i === 1 ? BLUE : GREY, 6);
  // The radar dome.
  line(context, [[x - 22, y - 27], [x - 14, y - 19]], 19, SHADOW);
  disc(context, x - 22, y - 27, 10, '#a8aec9');
  disc(context, x - 23, y - 28, 8.3, '#f2f4fa');
  disc(context, x - 25.5, y - 30.5, 3, '#ffffff');
  line(context, [[x - 4, y - 27], [x + 12, y - 27]], 3, '#f4c53f');
}

function farm(context: Context): void {
  const { x, y } = LANDMARKS.earth.farm;
  disc(context, x, y, 25, '#d9bd84');
  house(context, x - 8, y - 6, 15, 24, 0.3, RED, 5);
  house(context, x + 12, y + 4, 11, 17, 0.3 + Math.PI / 2, STRAW);
  tower(context, x + 9, y - 14, 4.6, 8, GREY);
  for (const [dx, dy] of [[-4, 17], [3, 19], [10, 18]] as const) disc(context, x + dx, y + dy, 2.5, '#f4d77c');
}

function pond(context: Context): void {
  const { x, y } = LANDMARKS.earth.pond;
  for (const [size, color] of [[28, '#dcc993'], [25, '#79d3dc'], [21, '#44abd2']] as const) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, size, size * 0.78, 0.4, 0, Math.PI * 2);
    context.fill();
  }
  line(context, [[x - 10, y - 4], [x - 3, y - 6]], 1.3, '#d9f7f6');
  line(context, [[x + 2, y + 5], [x + 11, y + 3]], 1.3, '#d9f7f6');
  blossoms(context, [[x - 26, y - 12], [x - 8, y - 25], [x + 14, y - 24], [x + 29, y - 6], [x - 24, y + 14], [x + 20, y + 20], [x - 3, y + 25]], 0.8);
}

function barge(context: Context, x: number, y: number, angle: number): void {
  at(context, x, y, angle, () => {
    line(context, [[-5, 16], [-9, 27]], 1.4, 'rgb(240 255 255 / 0.8)');
    line(context, [[5, 16], [9, 27]], 1.4, 'rgb(240 255 255 / 0.8)');
    area(context, [[2, -14], [9, -6], [9, 18], [-3, 18]], SHADOW);
    area(context, [[0, -18], [5, -11], [5, 14], [-5, 14], [-5, -11]], '#a4533f');
    area(context, [[0, -14], [3.4, -9], [3.4, 6], [-3.4, 6], [-3.4, -9]], '#eccb8c');
    context.fillStyle = '#fbf6ea';
    context.fillRect(-3.5, 7, 7, 5);
  });
}

/** Everything on the land; the river is not straight, so the scenery tells where its middle is. */
export function drawEarthLandmarks(context: Context, riverMiddle: (y: number) => number): void {
  roads(context);
  let crossing = 200;
  for (let i = 0; i < 20; i++) crossing = riverMiddle(roadY(crossing));
  bridge(context, crossing, roadY(crossing));
  for (const y of [395, 1010]) barge(context, riverMiddle(y), y, Math.atan2(riverMiddle(y + 12) - riverMiddle(y - 12), -24) + Math.PI);
  base(context);
  castle(context);
  village(context);
  farm(context);
  pond(context);
  const { millA, millB } = LANDMARKS.earth;
  mill(context, millA.x, millA.y, 0.35);
  mill(context, millB.x, millB.y, 0.9);
}

// ---- Ocean ----

function lighthouse(context: Context): void {
  const { x, y } = LANDMARKS.ocean.lighthouse;
  disc(context, x + 2, y + 2, 17, '#8f8590');
  disc(context, x, y, 15.5, '#cfc3b6');
  house(context, x - 1, y + 10, 8, 12, Math.PI / 2, RED);
  line(context, [[x, y], [x + 22, y + 24]], 11, SHADOW);
  for (const [size, color] of [[9, '#fbf6ea'], [7.4, '#e3503f'], [5.8, '#fbf6ea'], [4.3, '#e3503f'], [2.9, '#ffe98a']] as const) disc(context, x, y, size, color);
}

/** A harbor town below its own gate in the water. */
function harbor(context: Context): void {
  const { x, y } = LANDMARKS.ocean.town;
  disc(context, x, y, 31, '#ecd9a8');
  for (let i = 0; i < 9; i++) {
    const angle = (i * Math.PI * 2) / 9;
    house(context, x + Math.cos(angle) * 23, y + Math.sin(angle) * 23, 9, 12 + (i % 2) * 2, angle, [WHITE, BLUE, RED][i % 3]!);
  }
  house(context, x, y, 14, 18, 0.2, RED, 6);
  house(context, x, y - 1, 8, 11, 0.2, RED, 5);
  // A pier to the open water.
  const pier: Points = [[x - 28, y + 10], [x - 88, y + 30]];
  line(context, pier.map(([px, py]) => [px + 3, py + 4] as const), 5, SHADOW);
  line(context, pier, 5, '#a87c52');
  line(context, pier, 2.6, '#d4a873');
  for (const [dx, dy, color] of [[-70, 12, '#f2f0ea'], [-80, 40, '#f4c53f'], [-60, 36, '#ee7450']] as const) {
    at(context, x + dx, y + dy, 1.9, () => {
      area(context, [[2, -5], [6, 0], [5, 9], [-1, 9]], SHADOW);
      area(context, [[0, -8], [3.4, -2], [3, 6], [-3, 6], [-3.4, -2]], '#8b5a40');
      area(context, [[0, -5], [2, -1], [1.8, 4], [-1.8, 4], [-2, -1]], color);
    });
  }
  blossoms(context, [[x + 30, y - 18], [x + 8, y - 34], [x + 24, y + 26], [x - 26, y - 20]], 0.7);
}

function gate(context: Context): void {
  const { x, y } = LANDMARKS.ocean.gate;
  area(context, [[x - 14, y + 3], [x + 18, y + 3], [x + 30, y + 17], [x - 2, y + 17]], SHADOW);
  for (const side of [-10, 10]) disc(context, x + side, y + 2, 4.2, 'rgb(240 255 255 / 0.65)');
  line(context, [[x - 11, y + 4], [x + 11, y + 4]], 2.6, '#b53b32');
  for (const side of [-10, 10]) disc(context, x + side, y + 2, 2.6, '#8e2c33');
  area(context, [[x - 19, y - 5], [x, y - 3.5], [x + 19, y - 5], [x + 17, y + 2], [x - 17, y + 2]], '#ee5b3f');
  area(context, [[x - 20, y - 6.5], [x, y - 4.6], [x + 20, y - 6.5], [x + 19, y - 3.4], [x, y - 1.6], [x - 19, y - 3.4]], '#3a3550');
}

/** An old temple with steps on all sides. */
function temple(context: Context): void {
  const { x, y } = LANDMARKS.ocean.temple;
  at(context, x, y, 0.35, () => {
    for (let step = 0; step < 5; step++) {
      const size = 25 - step * 4.7;
      area(context, [[size, -size], [size + 3, -size + 4], [size + 3, size + 4], [-size + 3, size + 4], [-size, size]], step ? 'rgb(60 40 80 / 0.35)' : SHADOW);
      // Each of the four sides has its own light.
      area(context, [[-size, -size], [size, -size], [0, 0]], '#efe0b4');
      area(context, [[-size, -size], [-size, size], [0, 0]], '#dcc898');
      area(context, [[size, -size], [size, size], [0, 0]], '#a8937f');
      area(context, [[-size, size], [size, size], [0, 0]], '#937f78');
    }
    context.fillStyle = '#f7ecc8';
    context.fillRect(-3, -25, 6, 50);
    context.fillRect(-25, -3, 50, 6);
    context.fillStyle = 'rgb(90 66 90 / 0.4)';
    for (let step = -24; step < 25; step += 2.6) {
      context.fillRect(-3, step, 6, 0.8);
      context.fillRect(step, -3, 0.8, 6);
    }
    context.fillStyle = '#c9b088';
    context.fillRect(-6, -6, 12, 12);
    disc(context, 0, 0, 3.4, '#4be0d0');
    disc(context, -0.8, -0.8, 1.6, '#e6fff8');
  });
}

/** Broken in two on the reef. */
function wreck(context: Context): void {
  const { x, y } = LANDMARKS.ocean.wreck;
  const hull = (points: Points, deck: Points): void => {
    area(context, points.map(([px, py]) => [px + 4, py + 5] as const), SHADOW);
    area(context, points, '#7a4b3c');
    area(context, deck, '#c08e5e');
  };
  at(context, x, y, 0.7, () => {
    hull([[0, -37], [7, -26], [10, -12], [9, -3], [5, -6], [1, -1], [-4, -6], [-9, -2], [-10, -12], [-7, -26]], [[0, -31], [5, -23], [7, -12], [6, -7], [1, -4], [-6, -6], [-7, -12], [-5, -23]]);
    line(context, [[-5, -20], [5, -20]], 1, '#7a4b3c');
    line(context, [[-6, -12], [6, -12]], 1, '#7a4b3c');
    line(context, [[0, -16], [24, -27]], 2.4, '#8a5a3a');
    area(context, [[7, -20], [19, -31], [25, -19], [15, -13]], 'rgb(250 244 226 / 0.85)');
  });
  at(context, x + 2, y + 6, 1.1, () => {
    hull([[-9, 3], [-4, 7], [0, 2], [5, 6], [9, 2], [10, 14], [8, 28], [-8, 28], [-10, 14]], [[-6, 7], [0, 6], [6, 6], [7, 14], [5.5, 25], [-5.5, 25], [-7, 14]]);
    context.fillStyle = '#7a4b3c';
    context.fillRect(-5, 17, 10, 7);
    context.fillStyle = '#e2b67e';
    context.fillRect(-4, 18, 8, 5);
  });
}

function rock(context: Context, x: number, y: number, size: number): void {
  disc(context, x, y + 1, size * 1.35, 'rgb(235 255 252 / 0.75)');
  area(context, [[x + size * 0.6, y - size * 0.8], [x + size * 1.9, y + size], [x + size, y + size * 1.9], [x - size * 0.7, y + size * 0.8]], SHADOW);
  area(context, [[x - size, y + size * 0.2], [x - size * 0.6, y - size * 0.8], [x + size * 0.5, y - size], [x + size, y], [x + size * 0.5, y + size * 0.9], [x - size * 0.5, y + size * 0.9]], '#75677e');
  area(context, [[x - size, y + size * 0.2], [x - size * 0.6, y - size * 0.8], [x + size * 0.5, y - size], [x + size * 0.1, y], [x - size * 0.3, y + size * 0.3]], '#c9b9b4');
}

export function drawOceanLandmarks(context: Context): void {
  for (const [x, y, size] of [[352, 262, 6], [342, 276, 4], [30, 905, 6], [44, 914, 4], [212, 1128, 5], [368, 655, 6], [357, 667, 3.5]] as const) rock(context, x, y, size);
  lighthouse(context);
  harbor(context);
  gate(context);
  temple(context);
  wreck(context);
}

// ---- Desert ----

function pyramid(context: Context, x: number, y: number, size: number): void {
  at(context, x, y, 0.06, () => {
    area(context, [[size, -size], [size * 2.1, size * 1.9], [-size, size]], SHADOW);
    // The two sides towards the sun are light, the others dark.
    area(context, [[-size, -size], [size, -size], [0, 0]], '#f6dfa8');
    area(context, [[-size, -size], [-size, size], [0, 0]], '#e6c588');
    area(context, [[size, -size], [size, size], [0, 0]], '#b5835e');
    area(context, [[-size, size], [size, size], [0, 0]], '#9a6c55');
    context.strokeStyle = 'rgb(96 58 62 / 0.28)';
    context.lineWidth = 0.7;
    for (let row = size - 4; row > 4; row -= 4) context.strokeRect(-row, -row, row * 2, row * 2);
    context.fillStyle = '#fff4d0';
    context.beginPath();
    context.moveTo(-3, -3);
    context.lineTo(3, -3);
    context.lineTo(0, 0);
    context.lineTo(-3, 3);
    context.fill();
  });
}

function pyramids(context: Context): void {
  const { x, y } = LANDMARKS.desert.pyramids;
  pyramid(context, x + 38, y - 40, 12);
  pyramid(context, x - 12, y - 10, 34);
  pyramid(context, x + 34, y + 36, 20);
  // Two rows of pillars lead to it.
  for (let i = 0; i < 4; i++) for (const side of [-5, 5]) pillar(context, x - 46 + i * 9, y + 44 + side + i * 2, 2.4);
}

function pillar(context: Context, x: number, y: number, size: number, height = 8): void {
  line(context, [[x, y], [x + height, y + height * 1.1]], size * 1.8, SHADOW);
  disc(context, x, y, size + 0.6, '#a98468');
  disc(context, x - 0.4, y - 0.4, size, '#f4e2b8');
  disc(context, x - 0.6, y - 0.6, size * 0.45, '#d2b184');
}

/** A flat roof with an edge around it. */
function block(context: Context, x: number, y: number, width: number, length: number, angle: number, color: string, height = 5): void {
  at(context, x + height, y + height * 1.1, angle, () => {
    context.fillStyle = SHADOW;
    context.fillRect(-width / 2, -length / 2, width, length);
  });
  at(context, x, y, angle, () => {
    context.fillStyle = '#fff3d4';
    context.fillRect(-width / 2, -length / 2, width, length);
    context.fillStyle = '#a77c62';
    context.fillRect(-width / 2 + 1.2, -length / 2 + 1.2, width - 1.2, length - 1.2);
    context.fillStyle = color;
    context.fillRect(-width / 2 + 1.8, -length / 2 + 1.8, width - 3.2, length - 3.2);
  });
}

function desertTown(context: Context): void {
  const { x, y } = LANDMARKS.desert.town;
  disc(context, x + 5, y + 6, 49, SHADOW);
  disc(context, x, y, 49, '#b58a68');
  disc(context, x - 0.8, y - 0.8, 47.6, '#f2dbaa');
  disc(context, x, y, 44.6, '#d9ae78');
  // The gate, and the towers on the wall.
  context.fillStyle = '#d9ae78';
  context.fillRect(x - 6, y + 40, 12, 12);
  const colors = ['#ecd0a0', '#e2bf8c', '#f0dbb4'];
  for (const [count, away] of [[14, 35], [7, 20]] as const) {
    for (let i = 0; i < count; i++) {
      const angle = Math.PI / 2 + ((i + 0.5) * Math.PI * 2) / count;
      block(context, x + Math.cos(angle) * away, y + Math.sin(angle) * away, 10.5, 9 + (i % 3) * 2, angle, colors[i % 3]!);
      // A cloth over some of the streets.
      if (i % 4 === 1) at(context, x + Math.cos(angle + 0.2) * (away - 8), y + Math.sin(angle + 0.2) * (away - 8), angle, () => {
        for (let strip = 0; strip < 4; strip++) {
          context.fillStyle = strip % 2 ? '#fbf6ea' : i % 8 === 1 ? '#d94f43' : '#3f86c9';
          context.fillRect(-3, -6 + strip * 3, 6, 3);
        }
      });
    }
  }
  // The palace with its blue dome.
  block(context, x, y, 19, 19, 0.1, '#f6e6c2', 8);
  for (const [dx, dy] of [[-10, -10], [10, -10], [10, 10], [-10, 10]] as const) tower(context, x + dx, y + dy, 3, 9, BLUE);
  disc(context, x, y, 7.6, '#2c5d9e');
  disc(context, x - 1, y - 1, 6.2, '#4f97dc');
  disc(context, x - 2.6, y - 2.8, 2.3, '#c9e8ff');
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 2 + ((i + 0.5) * Math.PI) / 3;
    tower(context, x + Math.cos(angle) * 47, y + Math.sin(angle) * 47, 4.6, 7, RED);
  }
}

/** What is left of a sand worm of long ago. */
function bones(context: Context): void {
  const { x, y } = LANDMARKS.desert.bones;
  at(context, x, y, -0.5, () => {
    const spine: [number, number][] = [];
    for (let i = 0; i < 12; i++) spine.push([Math.sin(i * 0.42) * 7, -26 + i * 5.6]);
    for (const [shift, color, extra] of [[4, SHADOW, 0], [0, '#c9a987', 0.9], [-0.5, '#fff4dc', 0]] as const) {
      spine.forEach(([px, py], i) => {
        const wide = 20 * Math.sin(((i + 1.4) / 13) * Math.PI);
        for (const side of [-1, 1]) {
          context.strokeStyle = color;
          context.lineWidth = 2 + extra;
          context.lineCap = 'round';
          context.beginPath();
          context.moveTo(px + shift, py + shift);
          context.quadraticCurveTo(px + side * wide * 0.9 + shift, py - 3 + shift, px + side * wide + shift, py + 7 + shift);
          context.stroke();
        }
      });
      line(context, spine.map(([px, py]) => [px + shift, py + shift] as const), 3.4 + extra, color);
    }
    disc(context, 4, -34, 12.5, SHADOW);
    disc(context, 0, -38, 12.5, '#c9a987');
    disc(context, -0.7, -38.7, 11.5, '#fff4dc');
    disc(context, 0, -38, 7.4, '#8d6253');
    for (let i = 0; i < 9; i++) at(context, 0, -38, (i * Math.PI * 2) / 9, () => area(context, [[-2.2, -8.4], [2.2, -8.4], [0, -3]], '#fff4dc'));
  });
}

/** The pool itself belongs to the land; here are the tents and the palms. */
function oasis(context: Context): void {
  const { x, y } = LANDMARKS.desert.oasis;
  const { palms } = getTrees();
  line(context, [[x - 12, y - 6], [x - 4, y - 8]], 1.3, '#d9f7f6');
  line(context, [[x + 2, y + 6], [x + 12, y + 4]], 1.3, '#d9f7f6');
  for (const [dx, dy, color] of [[-40, 22, '#d94f43'], [-28, 36, '#3f86c9'], [40, -26, '#e9a63c']] as const) {
    line(context, [[x + dx, y + dy], [x + dx + 5, y + dy + 6]], 13, SHADOW);
    for (let i = 0; i < 8; i++) {
      at(context, x + dx, y + dy, (i * Math.PI) / 4, () => area(context, [[0, 0], [7.5, -3.1], [7.5, 3.1]], i % 2 ? '#fbf6ea' : color));
    }
  }
  for (let i = 0; i < 17; i++) {
    const angle = i * 0.37 + Math.floor(i / 6) * 0.3 + 2.9;
    const away = 33 + Math.sin(i * 3.1) * 6;
    const [px, py] = [x + Math.cos(angle) * away * 1.1, y + Math.sin(angle) * away * 0.9];
    disc(context, px + 4, py + 5, 6, SHADOW);
    tree(context, palms[i % palms.length]!, px, py, 0.62 + (i % 3) * 0.08);
  }
}

/** A space ship that came down long ago, half under the sand. */
function crash(context: Context): void {
  const { x, y } = LANDMARKS.desert.crash;
  at(context, x, y, 0.75, () => {
    // The track it made.
    area(context, [[-9, -62], [9, -60], [15, -20], [-15, -20]], 'rgb(120 76 66 / 0.35)');
    area(context, [[5, -26], [16, -14], [34, 2], [34, 12], [20, 22], [12, 44], [0, 42]], SHADOW);
    area(context, [[0, 38], [-7, 26], [-11, 4], [-10, -18], [0, -24], [10, -18], [11, 4], [7, 26]], '#5d6a8c');
    area(context, [[0, 38], [-7, 26], [-11, 4], [-10, -18], [0, -24], [1, 4]], '#a8b6d0');
    area(context, [[10, -6], [30, -2], [31, 6], [11, 10]], '#75829f');
    area(context, [[-10, -6], [-22, -3], [-24, 3], [-11, 8]], '#c4cfe2');
    area(context, [[22, -4], [30, -2], [31, 6], [23, 8]], '#d2553f');
    area(context, [[0, 30], [-3.6, 22], [-3, 13], [3, 13], [3.6, 22]], '#2b3a5c');
    area(context, [[0, 30], [-3.6, 22], [-3, 17]], '#7fa6d4');
    // Holes that show the ribs.
    area(context, [[-7, -10], [5, -13], [7, -3], [-3, 2]], '#2f3550');
    for (const bar of [-5, -0.5, 4]) line(context, [[bar, -12], [bar + 0.6, -1]], 1.1, '#8794b2');
    // Sand has covered the side.
    area(context, [[-26, 1], [-15, 3], [-8, 12], [-6, 26], [-12, 32], [-22, 18]], '#e0b070');
    area(context, [[14, -24], [8, -19], [12, -10], [22, -8]], '#e0b070');
  });
  for (const [dx, dy] of [[24, 24], [-30, -14], [30, -20]] as const) {
    disc(context, x + dx + 2, y + dy + 2, 3, SHADOW);
    area(context, [[x + dx - 3, y + dy + 2], [x + dx, y + dy - 4], [x + dx + 4, y + dy + 1]], '#a8b6d0');
  }
}

function ruins(context: Context): void {
  const { x, y } = LANDMARKS.desert.ruins;
  at(context, x, y, -0.25, () => {
    context.fillStyle = SHADOW;
    context.fillRect(-28, -35, 66, 82);
    for (const [width, length, color] of [[66, 82, '#b98f6c'], [62, 78, '#ecd3a0'], [54, 70, '#d2ab7a'], [51, 67, '#f0dcb0']] as const) {
      context.fillStyle = color;
      context.fillRect(-width / 2, -length / 2, width, length);
    }
    // Tiles, some of them gone.
    for (let column = 0; column < 6; column++) {
      for (let row = 0; row < 8; row++) {
        const number = (column * 7 + row * 5) % 11;
        context.fillStyle = number < 2 ? '#cf9f6c' : number < 6 ? '#e7cd9c' : '#f5e4bd';
        context.fillRect(-25 + column * 8.4, -33 + row * 8.3, 7.6, 7.5);
      }
    }
    block(context, 0, -19, 20, 15, 0, '#e2c592', 6);
    disc(context, 0, -19, 4, '#2fa79f');
  });
  for (let i = 0; i < 7; i++) {
    for (const side of [-1, 1]) {
      const [px, py] = [side * 22, -33 + i * 11];
      const [turnedX, turnedY] = [px * Math.cos(-0.25) - py * Math.sin(-0.25), px * Math.sin(-0.25) + py * Math.cos(-0.25)];
      // Not all of them are still standing.
      if ((i * 3 + side) % 5 === 2) line(context, [[x + turnedX, y + turnedY], [x + turnedX + 9, y + turnedY + 5]], 5, '#e8cf9e');
      else pillar(context, x + turnedX, y + turnedY, 3.2, 9);
    }
  }
}

/** A few travellers on their way from the town to the oasis. */
function caravan(context: Context): void {
  for (let i = 0; i < 6; i++) {
    const [x, y] = [214 + i * 9, 618 + Math.sin(i * 0.9) * 4 + i * 5];
    disc(context, x - 12, y - 7, 0.9, 'rgb(120 76 66 / 0.5)');
    at(context, x, y, 0.5, () => {
      area(context, [[-3, 2], [5, 2], [13, 9], [5, 9]], SHADOW);
      context.fillStyle = '#9c6a48';
      context.fillRect(-4.4, -1.8, 9, 3.6);
      context.fillRect(4, -0.8, 4.4, 1.6);
      context.fillStyle = ['#d94f43', '#3f86c9', '#fbf6ea'][i % 3]!;
      context.fillRect(-2.4, -2.3, 4.6, 4.6);
    });
  }
}

export function drawDesertLandmarks(context: Context): void {
  pyramids(context);
  desertTown(context);
  bones(context);
  oasis(context);
  crash(context);
  ruins(context);
  caravan(context);
}

/** A small plant or stone in the sand. */
export function drawDesertDetail(context: Context, x: number, y: number, kind: number, size: number): void {
  disc(context, x + 2.4, y + 2.8, 2.8 * size, SHADOW);
  if (kind < 0.55) {
    for (let i = 0; i < 5; i++) at(context, x, y, i * 1.26 + kind * 9, () => area(context, [[0, -1.2 * size], [5 * size, 0], [0, 1.2 * size]], i % 2 ? '#6d9a5a' : '#47764e'));
  } else {
    area(context, [[x - 3.4 * size, y + size], [x - 2 * size, y - 2.6 * size], [x + 2 * size, y - 2.6 * size], [x + 3.4 * size, y + size], [x, y + 3 * size]], '#a4664e');
    area(context, [[x - 3.4 * size, y + size], [x - 2 * size, y - 2.6 * size], [x + 2 * size, y - 2.6 * size], [x, y + 0.4 * size]], '#e0a072');
  }
}

// ---- Arctic ----

/** A pointed tree with snow on its branches. */
function fir(turn: number): HTMLCanvasElement {
  return picture((context) => {
    for (const [size, color, shift] of [[10.5, FIR[0], 0], [8.2, FIR[1], -0.6], [6.6, FIR[2], -1.1], [4.6, FIR[1], -1], [3.4, FIR[2], -1.5]] as const) {
      const points = Array.from({ length: 18 }, (_, i) => {
        const away = i % 2 ? size * 0.62 : size;
        const angle = turn + (i * Math.PI) / 9;
        return [Math.cos(angle) * away + shift, Math.sin(angle) * away + shift] as const;
      });
      area(context, points, color);
    }
  });
}

let firs: HTMLCanvasElement[] | undefined;
export const getFirs = (): HTMLCanvasElement[] => (firs ??= [0.1, 0.25, 0.4].map(fir));

type Shades = readonly [bright: string, light: string, dark: string, darkest: string];
const SNOW: Shades = ['#ffffff', '#dfeaf8', '#9db6de', '#7b95c8'];
const CRYSTAL: Shades = ['#f0fcff', '#aee6f8', '#5fb4e2', '#3c86c6'];

/** A top with flat sides all around it: the ones towards the sun are light. */
function peak(context: Context, x: number, y: number, size: number, turn: number, [bright, light, dark, darkest]: Shades, sides = 9, height = size): void {
  const edge = Array.from({ length: sides }, (_, i) => {
    const angle = turn + (i * Math.PI * 2) / sides;
    const away = size * (0.84 + 0.16 * Math.sin(i * 2.4 + turn * 7));
    return [x + Math.cos(angle) * away, y + Math.sin(angle) * away] as const;
  });
  area(context, [[x - size * 0.5, y + size * 0.75], [x + size * 0.75, y - size * 0.5], [x + height, y + height * 1.1]], SHADOW);
  edge.forEach((from, i) => {
    const to = edge[(i + 1) % sides]!;
    const towards = -(from[0] + to[0] - 2 * x + from[1] + to[1] - 2 * y) / Math.hypot(from[0] + to[0] - 2 * x, from[1] + to[1] - 2 * y);
    area(context, [[x - size * 0.08, y - size * 0.1], from, to], towards > 0.5 ? bright : towards > -0.1 ? light : towards > -0.9 ? dark : darkest);
  });
}

function peaks(context: Context): void {
  const { x, y } = LANDMARKS.arctic.peaks;
  for (const [dx, dy, size, turn] of [[-38, -34, 24, 0.5], [34, -30, 20, 2], [-4, -6, 40, 1], [-46, 28, 22, 3], [32, 32, 27, 4.2], [-8, 46, 17, 5]] as const) {
    peak(context, x + dx, y + dy, size, turn, SNOW);
    // Bare rock where it is too steep for snow.
    for (let i = 0; i < 5; i++) {
      const angle = 0.1 + i * 0.36;
      const [rx, ry] = [x + dx + Math.cos(angle) * size * 0.55, y + dy + Math.sin(angle) * size * 0.55];
      area(context, [[rx, ry], [rx + size * 0.16, ry + size * 0.05], [rx + size * 0.1, ry + size * 0.24]], '#56699c');
    }
  }
}

function station(context: Context): void {
  const { x, y } = LANDMARKS.arctic.station;
  // The landing place.
  disc(context, x - 28, y + 26, 16, '#5d6b8f');
  disc(context, x - 28, y + 26, 14, '#f0742e');
  disc(context, x - 28, y + 26, 11.5, '#6f7ea4');
  for (const shift of [-3.6, 3.6]) line(context, [[x - 28 + shift, y + 20], [x - 28 + shift, y + 32]], 1.8, '#ffffff');
  line(context, [[x - 31.6, y + 26], [x - 24.4, y + 26]], 1.8, '#ffffff');
  line(context, [[x - 24, y + 12], [x - 10, y - 4], [x + 24, y - 4]], 4, '#8796b8');
  for (const [dx, dy, width, length, angle, colors] of [[-24, -22, 15, 30, 0.1, RED], [0, -26, 15, 30, 0.1, RED], [24, -24, 15, 30, 0.1, BLUE], [8, 16, 15, 34, 1.57, RED], [36, 14, 13, 22, 0, WHITE]] as const) {
    house(context, x + dx, y + dy, width, length, angle, colors, 6);
  }
  // The radar.
  line(context, [[x + 20, y + 36], [x + 27, y + 44]], 20, SHADOW);
  disc(context, x + 20, y + 36, 10.5, '#8fa5cc');
  disc(context, x + 19, y + 35, 9.4, '#dce8f7');
  disc(context, x + 17, y + 33, 5.6, '#ffffff');
  for (const [dx, dy] of [[-42, -2], [43, -14]] as const) {
    line(context, [[x + dx, y + dy], [x + dx + 9, y + dy + 10]], 1.4, SHADOW);
    disc(context, x + dx, y + dy, 2.2, '#d94f43');
  }
}

function igloo(context: Context, x: number, y: number, size: number, angle: number): void {
  disc(context, x + size * 0.4, y + size * 0.5, size, SHADOW);
  at(context, x, y, angle, () => {
    context.fillStyle = '#a9c1e2';
    context.fillRect(size * 0.5, -size * 0.42, size * 0.95, size * 0.84);
    context.fillStyle = '#26365f';
    context.fillRect(size * 1.2, -size * 0.28, size * 0.3, size * 0.56);
  });
  disc(context, x, y, size, '#9db8de');
  disc(context, x - size * 0.06, y - size * 0.06, size * 0.9, '#dbe8f7');
  disc(context, x - size * 0.22, y - size * 0.24, size * 0.56, '#ffffff');
  context.strokeStyle = 'rgb(92 122 176 / 0.55)';
  context.lineWidth = 0.7;
  for (const part of [0.35, 0.68]) {
    context.beginPath();
    context.arc(x, y, size * part, 0, Math.PI * 2);
    context.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const turn = i * 0.7;
    context.beginPath();
    context.moveTo(x + Math.cos(turn) * size * 0.68, y + Math.sin(turn) * size * 0.68);
    context.lineTo(x + Math.cos(turn) * size, y + Math.sin(turn) * size);
    context.stroke();
  }
}

function igloos(context: Context): void {
  const { x, y } = LANDMARKS.arctic.igloos;
  disc(context, x, y, 15, 'rgb(150 178 220 / 0.55)');
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.05 + 0.4;
    igloo(context, x + Math.cos(angle) * 31, y + Math.sin(angle) * 31, 8.5 + (i % 3) * 1.6, angle + Math.PI);
  }
  // A fire, with somebody around it.
  disc(context, x, y, 4.6, '#6b4a4a');
  disc(context, x, y, 3.4, '#f0742e');
  disc(context, x, y, 1.7, '#ffe9a8');
  for (const [dx, dy, color] of [[-8, 2, '#d94f43'], [5, 7, '#3f86c9'], [6, -6, '#8c5a3c']] as const) {
    disc(context, x + dx + 1.4, y + dy + 1.6, 2.2, SHADOW);
    disc(context, x + dx, y + dy, 2.2, color);
    disc(context, x + dx, y + dy, 1.1, '#f4dcc2');
  }
}

/** An icebreaker on its way through the floes. */
function ship(context: Context): void {
  const { x, y } = LANDMARKS.arctic.ship;
  at(context, x, y, -0.5, () => {
    // Broken water behind it.
    area(context, [[-9, 30], [9, 30], [17, 74], [-17, 74]], 'rgb(214 242 250 / 0.55)');
    area(context, [[-5, 30], [5, 30], [8, 74], [-8, 74]], 'rgb(60 142 186 / 0.8)');
    area(context, [[0, -44], [9, -26], [22, -14], [24, 38], [8, 40]], SHADOW);
    area(context, [[0, -44], [8, -30], [12, -12], [12, 26], [8, 34], [-8, 34], [-12, 26], [-12, -12], [-8, -30]], '#a92f38');
    area(context, [[0, -40], [6.5, -28], [10, -12], [10, 25], [7, 31], [-7, 31], [-10, 25], [-10, -12], [-6.5, -28]], '#e35343');
    area(context, [[0, -34], [5, -24], [7, -11], [-7, -11], [-5, -24]], '#c98d62');
    for (const [top, length, wide, color] of [[-10, 24, 16, '#c5cfe4'], [-8, 19, 13, '#ffffff'], [-5, 6, 15, '#2f3f6a']] as const) {
      context.fillStyle = color;
      context.fillRect(-wide / 2, top, wide, length);
    }
    disc(context, 0, 6, 3.8, '#f0742e');
    disc(context, 0, 6, 2.2, '#2b3352');
    disc(context, 0, 23, 6.4, '#6f7ea4');
    line(context, [[-2, 20], [-2, 26]], 1.2, '#ffffff');
    line(context, [[2, 20], [2, 26]], 1.2, '#ffffff');
  });
}

function whale(context: Context, x: number, y: number, size: number, angle: number): void {
  at(context, x, y, angle, () => {
    context.scale(size, size);
    area(context, [[-7, -12], [-22, -2], [-19, 3], [-7, -2]], '#1d3f70');
    area(context, [[7, -12], [22, -2], [19, 3], [7, -2]], '#1d3f70');
    area(context, [[0, -30], [6, -27], [9, -17], [8.5, -4], [4, 14], [1.5, 26], [-1.5, 26], [-4, 14], [-8.5, -4], [-9, -17], [-6, -27]], '#26508a');
    area(context, [[0, -28], [-5, -25], [-7.5, -15], [-6.5, -2], [-2, 14], [0, 20], [1, -4]], '#4a7cb8');
    area(context, [[0, 23], [13, 31], [11, 35], [0, 30], [-11, 35], [-13, 31]], '#26508a');
  });
}

function whales(context: Context): void {
  const { x, y } = LANDMARKS.arctic.whales;
  whale(context, x - 4, y - 14, 1.15, 0.9);
  whale(context, x + 16, y + 30, 0.62, 1.1);
  // One of them blows.
  for (const [dx, dy, size] of [[26, -31, 5], [32, -35, 4], [29, -39, 3.4], [36, -31, 2.6]] as const) disc(context, x + dx, y + dy, size, 'rgb(240 251 255 / 0.85)');
  peak(context, x - 20, y - 52, 15, 0.7, CRYSTAL, 7);
  peak(context, x - 28, y + 44, 18, 2.4, CRYSTAL, 7);
}

/** A mammoth of long ago, still in the ice. */
function frozen(context: Context): void {
  const { x, y } = LANDMARKS.arctic.frozen;
  for (const [size, color] of [[38, '#7fb4dc'], [35.5, '#b5e0f4'], [33, '#79bfe2'], [25, '#5ea9d6']] as const) {
    area(context, Array.from({ length: 11 }, (_, i) => {
      const away = size * (0.92 + 0.08 * Math.sin(i * 3.7));
      return [x + Math.cos(i * 0.571) * away, y + Math.sin(i * 0.571) * away] as const;
    }), color);
  }
  at(context, x + 1, y + 3, 0.5, () => {
    context.globalAlpha = 0.72;
    for (const [lx, ly] of [[-12, -4], [12, -4], [-11, 13], [11, 13]] as const) disc(context, lx, ly, 4.4, '#33405f');
    area(context, [[-7, -12], [7, -12], [13, 0], [11, 15], [0, 21], [-11, 15], [-13, 0]], '#4b4561');
    area(context, [[-7, -24], [7, -24], [14, -17], [7, -9], [-7, -9], [-14, -17]], '#5d4f66');
    line(context, [[0, -23], [1, -30], [-3, -34]], 3.4, '#5d4f66');
    for (const side of [-1, 1]) line(context, [[side * 5, -23], [side * 10, -29], [side * 7, -35]], 2.2, '#fff6e2');
    context.globalAlpha = 1;
  });
  // The light on top of the ice.
  area(context, [[x - 24, y - 8], [x - 5, y - 27], [x + 1, y - 25], [x - 23, y - 1]], 'rgb(255 255 255 / 0.5)');
  line(context, [[x + 8, y + 26], [x + 17, y + 15], [x + 27, y + 12]], 1.2, '#eafaff');
}

function crystals(context: Context): void {
  const { x, y } = LANDMARKS.arctic.crystals;
  for (const [dx, dy, size, turn] of [[-26, -20, 12, 0], [20, -26, 14, 1], [-4, -6, 24, 2], [28, 8, 13, 3], [-28, 16, 15, 4], [6, 28, 16, 5]] as const) {
    peak(context, x + dx, y + dy, size, turn, CRYSTAL, 6, size * 1.5);
  }
}

function palace(context: Context): void {
  const { x, y } = LANDMARKS.arctic.palace;
  const corner = (i: number, away: number): readonly [number, number] => [x + Math.cos((i * Math.PI) / 3) * away, y + Math.sin((i * Math.PI) / 3) * away];
  const ring = (away: number, shift = 0): Points => Array.from({ length: 6 }, (_, i) => [corner(i, away)[0] + shift, corner(i, away)[1] + shift * 1.1] as const);
  area(context, ring(48, 8), SHADOW);
  area(context, ring(48), '#5f9fd4');
  area(context, ring(46), '#e9f8ff');
  area(context, ring(41), '#8cc4e8');
  area(context, ring(38), '#bfe3f5');
  // A path from the gate to the great hall.
  area(context, [[x - 5, y + 42], [x + 5, y + 42], [x + 4, y], [x - 4, y]], '#eefaff');
  for (let i = 0; i < 6; i++) {
    const [cx, cy] = corner(i + 0.5, 25);
    if (i !== 1) peak(context, cx, cy, 8, i, CRYSTAL, 6, 11);
  }
  for (let i = 0; i < 6; i++) tower(context, ...corner(i, 45), 6.2, 11, BLUE);
  peak(context, x, y - 2, 19, 0.5, CRYSTAL, 6, 27);
  disc(context, x - 1.5, y - 4, 2.6, '#ffffff');
}

/** They stand in a row at the edge of the water. */
function penguins(context: Context): void {
  for (let i = 0; i < 9; i++) {
    const [x, y] = [236 + Math.sin(i * 1.3) * 4 + i * 1.4, 408 + i * 6.4];
    disc(context, x + 1.4, y + 1.7, 1.9, SHADOW);
    disc(context, x, y, 2, '#26304f');
    disc(context, x + 0.7, y, 1.1, '#ffffff');
    disc(context, x + 2, y, 0.6, '#f0742e');
  }
}

export function drawArcticLandmarks(context: Context): void {
  peaks(context);
  station(context);
  igloos(context);
  ship(context);
  whales(context);
  frozen(context);
  crystals(context);
  palace(context);
  penguins(context);
}

/** A block of ice that sticks out of the snow. */
export const drawArcticDetail = (context: Context, x: number, y: number, kind: number, size: number): void => peak(context, x, y, 3 * size, kind * 6, kind < 0.6 ? CRYSTAL : SNOW, 6);

// ---- Volcano ----

const BASALT: Shades = ['#a497b6', '#7f7394', '#564b70', '#3d3456'];
const GLASS: Shades = ['#d9c6ff', '#8d72d0', '#4c3a86', '#2f2460'];
const LAVA = ['#a8323a', '#ee6a34', '#ffb04c', '#ffe79a'] as const;

/** A round shape with an uneven edge. */
function blob(context: Context, x: number, y: number, size: number, turn: number, color: string, uneven = 0.1): void {
  area(context, Array.from({ length: 28 }, (_, i) => {
    const angle = (i * Math.PI) / 14;
    const away = size * (1 - uneven + uneven * Math.sin(angle * 3 + turn) * 0.6 + uneven * Math.sin(angle * 5 + turn * 2) * 0.4);
    return [x + Math.cos(angle) * away, y + Math.sin(angle) * away] as const;
  }), color);
}

/** A hole with lava in it, in steps from red to almost white. */
function lavaPool(context: Context, x: number, y: number, size: number, turn: number): void {
  LAVA.forEach((color, i) => blob(context, x + i * size * 0.03, y + i * size * 0.03, size * [1, 0.86, 0.62, 0.3][i]!, turn + i, color));
}

function smoke(context: Context, x: number, y: number, size: number): void {
  for (const [color, shift, part] of [['rgb(58 50 74 / 0.75)', 0, 1], ['rgb(122 110 136 / 0.8)', -0.18, 0.8], ['rgb(170 158 180 / 0.75)', -0.34, 0.5]] as const) {
    for (let i = 0; i < 5; i++) {
      const away = i * size * 0.85;
      const width = size * (0.5 + i * 0.16);
      disc(context, x + away + shift * width, y - away * 0.55 + Math.sin(i * 2.2) * size * 0.25 + shift * width, width * part, color);
    }
  }
}

function crater(context: Context, middleOfLava: (y: number) => number): void {
  const { x, y } = LANDMARKS.volcano.crater;
  peak(context, x + 6, y + 6, 84, 0.3, BASALT, 17, 92);
  // Ribs of old lava along the slopes.
  for (let i = 0; i < 13; i++) {
    const angle = i * 0.483 + 0.2;
    const at = (away: number, turn = 0): readonly [number, number] => [x + Math.cos(angle + turn) * away, y + Math.sin(angle + turn) * away];
    line(context, [at(40), at(56, 0.06), at(68 + (i % 3) * 5, -0.02)], 3.4 - (i % 2), i % 3 ? 'rgb(46 38 68 / 0.65)' : 'rgb(190 176 204 / 0.4)');
  }
  // It flows over the edge, down to the river.
  const end = y + 34;
  for (const [width, color, reach] of [[15, '#5c2440', 24], [10.5, LAVA[1], 10], [6, LAVA[2], 5], [2, LAVA[3], 2]] as const) {
    line(context, [[x - 20, y + 6], [x - 44, y + 12], [x - 66, y + 4], [x - 92, y + 20], [middleOfLava(end) + reach, end]], width, color);
  }
  blob(context, x, y, 43, 1, '#b8abc8');
  blob(context, x + 2, y + 2, 39, 1.2, '#4a3f62');
  blob(context, x + 4, y + 4, 34, 1.5, '#2e2544');
  lavaPool(context, x + 3, y + 4, 29, 2);
  for (const [dx, dy, size] of [[-9, 10, 4], [12, -8, 5], [14, 13, 3]] as const) blob(context, x + dx, y + dy, size, dx, '#5c2c44', 0.2);
  line(context, [[x - 20, y + 6], [x - 42, y + 11]], 9, LAVA[2]);
  smoke(context, x + 20, y - 26, 20);
}

/** Lava becomes steel here. */
function forge(context: Context, middleOfLava: (y: number) => number): void {
  const { x, y } = LANDMARKS.volcano.forge;
  // A channel from the river to the furnace.
  for (const [width, color, reach] of [[11, '#3a3350', 27], [6, LAVA[1], 10], [2.6, LAVA[3], 4]] as const) line(context, [[x + 18, y + 4], [x + 60, y + 4], [x + 84, y - 8], [middleOfLava(y - 8) - reach, y - 8]], width, color);
  block(context, x - 2, y, 76, 74, 0, '#6c6384', 3);
  for (const shift of [-24, 0, 24]) line(context, [[x - 38, y + shift], [x + 34, y + shift]], 0.8, 'rgb(40 32 62 / 0.6)');
  house(context, x - 22, y - 16, 24, 36, 0, ['#b4bdd0', '#77809e'], 8);
  house(context, x + 8, y - 22, 20, 24, 0, ['#e48a4c', '#a5503c'], 8);
  house(context, x - 18, y + 24, 30, 17, 0, ['#b4bdd0', '#77809e'], 6);
  disc(context, x + 21, y + 11, 16, SHADOW);
  disc(context, x + 17, y + 5, 15, '#4d4564');
  disc(context, x + 17, y + 5, 12.6, '#8d84a4');
  disc(context, x + 17, y + 5, 9.6, '#3a3350');
  lavaPool(context, x + 17, y + 5, 8.6, 1);
  for (let i = 0; i < 3; i++) {
    const [cx, cy] = [x - 30 + i * 11, y - 34 + (i % 2) * 5];
    line(context, [[cx, cy], [cx + 11, cy + 12]], 7, SHADOW);
    disc(context, cx, cy, 4.8, '#c9cede');
    disc(context, cx, cy, 2.9, '#2e2544');
    smoke(context, cx + 3, cy - 3, 8);
  }
  // Bars of steel, some still hot.
  for (let i = 0; i < 5; i++) {
    context.fillStyle = i > 2 ? LAVA[2] : '#dfe4ee';
    context.fillRect(x + 8 + i * 5, y + 27, 3.4, 13);
  }
}

/** Where the small dragons come from. */
function nest(context: Context): void {
  const { x, y } = LANDMARKS.volcano.nest;
  blob(context, x + 6, y + 7, 40, 2, SHADOW);
  blob(context, x, y, 39, 1, '#4a3a4c');
  for (let i = 0; i < 46; i++) {
    const angle = i * 2.4;
    const away = 27 + ((i * 7) % 10);
    at(context, x + Math.cos(angle) * away, y + Math.sin(angle) * away, angle + 1.4 + Math.sin(i * 3) * 0.35, () =>
      line(context, [[-10, 0], [2, 1.4], [11, -1]], 2.6, ['#6d5350', '#94715e', '#b99070', '#54404a'][i % 4]!));
  }
  blob(context, x, y, 24, 3, '#3a2c40');
  blob(context, x + 1, y + 1, 21, 3, '#5d4650');
  for (const [dx, dy, angle, color, light] of [[-9, -6, -0.4, '#2c9aa0', '#8fe6da'], [9, -8, 0.5, '#d2553c', '#ffb18a'], [-4, 10, 0.2, '#8a5cc4', '#d4b6f5'], [12, 8, 1, '#2c9aa0', '#8fe6da']] as const) {
    at(context, x + dx, y + dy, angle, () => {
      context.scale(1, 1.32);
      disc(context, 2, 1.6, 6.6, SHADOW);
      disc(context, 0, 0, 6.4, color);
      disc(context, -1.6, -1.6, 3.9, light);
      for (const [sx, sy] of [[2.6, 2], [-2.6, 3], [3, -2.4]] as const) disc(context, sx, sy, 0.9, 'rgb(40 26 60 / 0.45)');
    });
  }
}

/** Hot water, with another color at every temperature. */
function springs(context: Context): void {
  const { x, y } = LANDMARKS.volcano.springs;
  const colors = ['#8a3f4a', '#cf6a3c', '#eeb04c', '#b9cf6a', '#4cc4b0', '#2f8fc4', '#1f5fa0'];
  for (const [dx, dy, size, turn] of [[-6, -10, 36, 1], [22, 28, 18, 3], [-28, 32, 13, 5]] as const) {
    colors.forEach((color, i) => blob(context, x + dx, y + dy, size * (1 - i * 0.125), turn + i * 0.25, color, 0.14));
    for (let i = 0; i < 4; i++) disc(context, x + dx - size * 0.2 + i * size * 0.16, y + dy - size * 0.1 - (i % 2) * size * 0.16, size * (0.14 - i * 0.015), 'rgb(240 250 255 / 0.5)');
  }
}

/** A temple of black glass, in a square of lava. */
function lavaTemple(context: Context): void {
  const { x, y } = LANDMARKS.volcano.temple;
  block(context, x, y, 92, 88, 0, '#6c6384', 4);
  for (const [size, color] of [[84, '#3a3350'], [80, LAVA[1]], [75, LAVA[2]]] as const) {
    context.fillStyle = color;
    context.fillRect(x - size / 2, y - size / 2 + 1, size, size - 4);
  }
  for (const [size, color, height] of [[64, '#4c4270', 6], [50, '#5d5186', 5], [36, '#71639c', 5], [22, '#8a7ab6', 4]] as const) block(context, x, y, size, size, 0, color, height);
  // Stairs over the lava, up to the fire.
  block(context, x, y + 31, 15, 30, 0, '#a79bc4', 2);
  for (let i = 0; i < 7; i++) line(context, [[x - 7, y + 19 + i * 4], [x + 7, y + 19 + i * 4]], 0.9, 'rgb(40 32 62 / 0.6)');
  disc(context, x, y, 8, '#2e2544');
  lavaPool(context, x, y, 6.6, 2);
  for (const [dx, dy] of [[-38, -37], [38, -37], [-38, 36], [38, 36]] as const) {
    tower(context, x + dx, y + dy, 6.4, 9, ['#8d72d0', '#4c3a86']);
    disc(context, x + dx, y + dy, 2.6, LAVA[2]);
  }
}

function obsidian(context: Context): void {
  const { x, y } = LANDMARKS.volcano.obsidian;
  for (const [dx, dy, size, turn] of [[-26, -20, 12, 0], [18, -28, 14, 1], [-6, -4, 25, 2], [26, 6, 14, 3], [-28, 20, 15, 4], [6, 28, 16, 5]] as const) {
    peak(context, x + dx, y + dy, size, turn, GLASS, 6, size * 1.5);
  }
}

/** Small volcanoes that are still growing. */
function cones(context: Context): void {
  const { x, y } = LANDMARKS.volcano.cones;
  for (const [dx, dy, size, turn] of [[-30, -28, 19, 0], [22, -26, 24, 1], [-16, 14, 29, 2], [30, 24, 20, 3]] as const) {
    peak(context, x + dx, y + dy, size, turn, BASALT, 11);
    blob(context, x + dx - 1, y + dy - 1, size * 0.42, turn, '#2e2544');
    lavaPool(context, x + dx - 1, y + dy - 1, size * 0.34, turn);
    if (turn % 2) smoke(context, x + dx + 2, y + dy - 4, size * 0.45);
  }
}

/** A steel bridge over the lava. */
function steelBridge(context: Context, x: number, y: number): void {
  context.fillStyle = SHADOW;
  context.fillRect(x - 36, y + 4, 76, 13);
  for (const [top, height, color] of [[-7, 14, '#3a3350'], [-5.5, 11, '#a9b3c8'], [-3.5, 7, '#727d9b']] as const) {
    context.fillStyle = color;
    context.fillRect(x - 38, y + top, 76, height);
  }
  for (let i = -32; i <= 32; i += 8) line(context, [[x + i, y - 5], [x + i, y + 5]], 1, '#3a3350');
}

export function drawVolcanoLandmarks(context: Context, middleOfLava: (y: number) => number): void {
  crater(context, middleOfLava);
  forge(context, middleOfLava);
  nest(context);
  springs(context);
  lavaTemple(context);
  obsidian(context);
  cones(context);
  for (const y of [586, 905]) steelBridge(context, middleOfLava(y), y);
}

/** A rock, a burnt tree or a small hole with lava. */
export function drawVolcanoDetail(context: Context, x: number, y: number, kind: number, size: number): void {
  if (kind < 0.62) {
    peak(context, x, y, 4.6 * size, kind * 12, BASALT, 6);
  } else if (kind < 0.78) {
    const turn = kind * 20;
    for (const [shift, color, width] of [[2, SHADOW, 1.5], [0, '#2b2238', 1.4]] as const) {
      // A fallen trunk with what is left of its branches.
      const along = (away: number, aside = 0): readonly [number, number] =>
        [x + shift + (Math.cos(turn) * away - Math.sin(turn) * aside) * size, y + shift + (Math.sin(turn) * away + Math.cos(turn) * aside) * size];
      line(context, [along(-9), along(0, 0.8), along(8)], width * 2, color);
      for (const [from, to, aside] of [[-2, 3, 5.5], [1, 6, -5], [5, 9, 3.4]] as const) line(context, [along(from), along(to, aside)], width, color);
    }
  } else {
    blob(context, x, y, 6.4 * size, kind * 9, '#9184a4');
    blob(context, x + 0.6, y + 0.6, 4.8 * size, kind * 9, '#3a3050');
    blob(context, x + 0.8, y + 0.8, 3.2 * size, kind * 9, LAVA[1]);
    blob(context, x + 0.9, y + 0.9, 1.7 * size, kind * 9, LAVA[3]);
  }
}

// ---- Orbit ----

const SPACE = { ink: '#141a34', dark: '#3c4768', steel: '#7d8bb0', light: '#b9c5de', white: '#eef3fb', glow: '#8ff4ff', gold: '#e8b45a' } as const;

function ring(context: Context, x: number, y: number, size: number, width: number, color: string, from = 0, to = Math.PI * 2): void {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'butt';
  context.beginPath();
  context.arc(x, y, size, from, to);
  context.stroke();
}

/** A box with a dark outline, light at the top left. */
function part(context: Context, x: number, y: number, width: number, height: number, color: string, angle = 0): void {
  at(context, x, y, angle, () => {
    context.fillStyle = SPACE.ink;
    context.fillRect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2);
    context.fillStyle = color;
    context.fillRect(-width / 2, -height / 2, width, height);
    context.fillStyle = 'rgb(255 255 255 / 0.4)';
    context.fillRect(-width / 2, -height / 2, width, Math.min(1.6, height / 3));
    context.fillStyle = 'rgb(18 20 60 / 0.35)';
    context.fillRect(-width / 2, height / 2 - Math.min(2.4, height / 3), width, Math.min(2.4, height / 3));
  });
}

/** Solar cells in a frame. */
function cells(context: Context, x: number, y: number, width: number, height: number, columns: number, rows: number, angle = 0): void {
  at(context, x, y, angle, () => {
    context.fillStyle = SPACE.ink;
    context.fillRect(-width / 2 - 1, -height / 2 - 1, width + 2, height + 2);
    context.fillStyle = SPACE.gold;
    context.fillRect(-width / 2, -height / 2, width, height);
    for (let column = 0; column < columns; column++) {
      for (let row = 0; row < rows; row++) {
        // A band of light runs across.
        context.fillStyle = (column + row) % 5 === 1 ? '#7fa8f4' : (column + row) % 2 ? '#2c50b4' : '#3a65d2';
        context.fillRect(-width / 2 + 0.8 + (column * (width - 0.8)) / columns, -height / 2 + 0.8 + (row * (height - 0.8)) / rows, (width - 0.8) / columns - 0.8, (height - 0.8) / rows - 0.8);
      }
    }
  });
}

function rails(context: Context): void {
  const points: [number, number][] = [];
  for (let y = -30; y <= 1230; y += 6) points.push([railX(y), y]);
  for (const [width, color] of [[29, SPACE.ink], [26.5, SPACE.steel], [20, SPACE.dark]] as const) line(context, points, width, color);
  // Beams from side to side.
  for (let i = 0; i < 105; i++) {
    const side = i % 2 ? 1 : -1;
    const [y, next] = [i * 12 - 30, i * 12 - 18];
    line(context, [[railX(y) + side * 9, y], [railX(next) - side * 9, next]], 2, SPACE.steel);
  }
  for (const [width, color] of [[7, SPACE.ink], [4.6, SPACE.light], [1.4, SPACE.dark]] as const) line(context, points, width, color);
  for (let i = 0; i < 20; i++) {
    const y = i * 60 + 30;
    for (const side of [-1, 1]) disc(context, railX(y) + side * 11.6, y, 1.6, i % 2 ? SPACE.glow : '#ffb75a');
  }
}

/** From the rail to a station. */
function gangway(context: Context, y: number, to: number): void {
  const from = railX(y);
  part(context, (from + to) / 2, y, Math.abs(from - to), 7, SPACE.steel);
  for (let x = Math.min(from, to) + 6; x < Math.max(from, to) - 4; x += 8) {
    context.fillStyle = SPACE.glow;
    context.fillRect(x, y - 1.2, 3.4, 2.2);
  }
}

/** A station like a wheel, where people live. */
function wheel(context: Context): void {
  const { x, y } = LANDMARKS.orbit.wheel;
  gangway(context, y, x);
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + 0.3;
    part(context, x + Math.cos(angle) * 34, y + Math.sin(angle) * 34, 50, 6.5, SPACE.steel, angle);
  }
  for (const [width, color] of [[21, SPACE.ink], [18.6, SPACE.light]] as const) ring(context, x, y, 58, width, color);
  ring(context, x, y, 64.6, 5, SPACE.steel, -0.7, 2.3);
  ring(context, x, y, 64.6, 4, SPACE.white, 2.4, 5.4);
  ring(context, x, y, 52, 4, SPACE.dark);
  for (let i = 0; i < 48; i++) {
    const angle = (i * Math.PI) / 24;
    at(context, x + Math.cos(angle) * 58.6, y + Math.sin(angle) * 58.6, angle, () => {
      context.fillStyle = i % 7 === 3 ? SPACE.dark : SPACE.glow;
      context.fillRect(-1.5, -1.5, 3, 3);
    });
  }
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3 + 0.3;
    part(context, x + Math.cos(angle) * 58, y + Math.sin(angle) * 58, 21, 15, i % 2 ? '#4fb0a4' : SPACE.white, angle);
  }
  disc(context, x, y, 19, SPACE.ink);
  disc(context, x, y, 17.6, SPACE.light);
  disc(context, x + 1, y + 1, 14, SPACE.steel);
  disc(context, x, y, 11, SPACE.dark);
  // A garden under glass.
  disc(context, x, y, 9, '#4f9a5e');
  disc(context, x - 2, y - 2, 4.6, '#8fcc70');
  disc(context, x - 3.4, y - 3.6, 2.2, 'rgb(255 255 255 / 0.85)');
}

function solar(context: Context): void {
  const { x, y } = LANDMARKS.orbit.solar;
  gangway(context, y, x);
  part(context, x, y, 9, 96, SPACE.light);
  for (const side of [-1, 1]) for (const shift of [-33, 0, 33]) cells(context, x + side * 31, y + shift, 48, 27, 8, 4);
  part(context, x, y, 17, 20, SPACE.white);
  disc(context, x, y, 5, SPACE.dark);
  disc(context, x - 0.6, y - 0.6, 3.4, SPACE.glow);
}

/** A new ship, still without its skin in the middle. */
function dock(context: Context): void {
  const { x, y } = LANDMARKS.orbit.dock;
  gangway(context, y + 20, x - 40);
  for (const side of [-1, 1]) {
    part(context, x + side * 49, y, 15, 142, SPACE.steel);
    for (let i = -3; i <= 3; i++) {
      part(context, x + side * 49, y + i * 19, 11, 8, i % 2 ? SPACE.dark : '#e08a3c');
      part(context, x + side * 35, y + i * 19 + 5, 16, 3.4, SPACE.light);
    }
  }
  part(context, x, y - 66, 84, 11, SPACE.steel);
  const hull = (size: number): Points => [[0, -58], [9, -46], [15, -22], [17, 12], [25, 36], [24, 52], [10, 48], [0, 52], [-10, 48], [-24, 52], [-25, 36], [-17, 12], [-15, -22], [-9, -46]].map(([dx, dy]) => [x + dx! * size, y + 4 + dy! * size] as const);
  area(context, hull(1.05), SPACE.ink);
  area(context, hull(1), SPACE.white);
  area(context, hull(1).map(([hx, hy]) => [Math.max(hx, x + 3), hy] as const), SPACE.light);
  context.fillStyle = SPACE.ink;
  context.fillRect(x - 15.6, y - 16, 31.2, 32);
  for (let i = 0; i < 5; i++) part(context, x, y - 13 + i * 6.6, 29, 2, '#e08a3c');
  part(context, x, y, 4, 32, SPACE.steel);
  area(context, [[x, y - 42], [x + 5, y - 32], [x + 4, y - 24], [x - 4, y - 24], [x - 5, y - 32]], '#26335c');
  for (const side of [-1, 1]) part(context, x + side * 15, y + 54, 9, 8, SPACE.dark);
  // Sparks from the welding.
  for (const [dx, dy] of [[-14, -8], [13, 7]] as const) {
    for (let i = 0; i < 6; i++) line(context, [[x + dx, y + dy], [x + dx + Math.cos(i * 1.05) * 6, y + dy + Math.sin(i * 1.05) * 6]], 0.9, '#bff6ff');
    disc(context, x + dx, y + dy, 2.2, '#ffffff');
  }
}

function dish(context: Context): void {
  const { x, y } = LANDMARKS.orbit.dish;
  gangway(context, y, x);
  cells(context, x + 50, y + 27, 34, 15, 6, 2, 0.5);
  cells(context, x - 20, y + 48, 34, 15, 6, 2, -0.2);
  disc(context, x, y, 43, SPACE.ink);
  disc(context, x, y, 41.4, SPACE.white);
  disc(context, x + 2, y + 2, 38, SPACE.light);
  disc(context, x + 5, y + 5, 30, SPACE.steel);
  disc(context, x + 7, y + 7, 19, '#5d6b92');
  for (let i = 0; i < 12; i++) line(context, [[x + 6, y + 6], [x + Math.cos(i * 0.524) * 40, y + Math.sin(i * 0.524) * 40]], 0.9, 'rgb(20 26 52 / 0.4)');
  for (const size of [14, 27]) ring(context, x + 3, y + 3, size, 0.9, 'rgb(20 26 52 / 0.35)');
  for (let i = 0; i < 3; i++) line(context, [[x + Math.cos(i * 2.09 + 0.5) * 36, y + Math.sin(i * 2.09 + 0.5) * 36], [x - 4, y - 5]], 2, SPACE.dark);
  disc(context, x - 4, y - 5, 6, SPACE.ink);
  disc(context, x - 4, y - 5, 4.6, '#e08a3c');
}

function satellite(context: Context): void {
  const { x, y } = LANDMARKS.orbit.satellite;
  at(context, x, y, 0.5, () => {
    part(context, 0, 0, 64, 3, SPACE.light);
    for (const side of [-1, 1]) cells(context, side * 25, 0, 24, 19, 4, 3);
    part(context, 0, 0, 17, 24, SPACE.gold);
    for (const shift of [-6, 0, 6]) line(context, [[-7, shift], [7, shift + 2]], 0.8, '#a9742e');
    disc(context, 0, 15, 8, SPACE.ink);
    disc(context, 0, 15, 6.8, SPACE.white);
    disc(context, 0.8, 15.8, 4, SPACE.steel);
  });
}

/** What is left of a ship that met the enemy. */
function spaceWreck(context: Context): void {
  const { x, y } = LANDMARKS.orbit.wreck;
  at(context, x, y, -0.6, () => {
    for (const [color, size] of [[SPACE.ink, 1.08], ['#68718c', 1]] as const) {
      area(context, ([[-8, -34], [3, -30], [9, -14], [4, -6], [7, 0], [-4, 2], [-9, -4], [-12, -16]] as const).map(([dx, dy]) => [dx * size, dy * size] as const), color);
      area(context, ([[-6, 12], [1, 9], [5, 13], [11, 11], [14, 28], [8, 35], [-5, 34], [-12, 25]] as const).map(([dx, dy]) => [dx * size + 3, dy * size + 2] as const), color);
    }
    area(context, [[-6, -31], [0, -28], [3, -16], [-5, -14]], '#9aa5c2');
    line(context, [[4, -6], [7, 0], [-4, 2]], 2.4, '#e07a3c');
    line(context, [[-3, 14], [4, 11], [8, 15], [14, 13]], 2.4, '#e07a3c');
    for (const [dx, dy, size] of [[16, -8, 3.4], [-16, 6, 2.8], [19, 6, 2], [-20, -10, 2.2], [0, 6, 1.8]] as const) {
      area(context, [[dx - size, dy], [dx, dy - size], [dx + size, dy + 1], [dx, dy + size]], '#8490b0');
    }
  });
}

function shuttle(context: Context): void {
  const { x, y } = LANDMARKS.orbit.shuttle;
  at(context, x, y, 0.7, () => {
    area(context, [[0, -35], [8, -25], [9.4, 0], [27, 22], [27, 28], [9, 28], [7, 34], [-7, 34], [-9, 28], [-27, 28], [-27, 22], [-9.4, 0], [-8, -25]], SPACE.ink);
    area(context, [[0, -33], [6.6, -24], [8, 0], [25, 22], [25, 26], [-25, 26], [-25, 22], [-8, 0], [-6.6, -24]], SPACE.white);
    area(context, [[1, -32], [6.6, -24], [8, 0], [25, 22], [25, 26], [1, 26]], SPACE.light);
    for (const side of [-1, 1]) line(context, [[side * 9, 2], [side * 25, 23]], 2.4, '#26335c');
    area(context, [[0, -29], [4.4, -22], [3.6, -18], [-3.6, -18], [-4.4, -22]], '#26335c');
    part(context, 0, 2, 8, 25, SPACE.steel);
    part(context, 0, 24, 3, 15, '#e08a3c');
    for (const side of [-1, 1]) disc(context, side * 4.4, 31, 3, SPACE.dark);
  });
}

export function drawOrbitLandmarks(context: Context): void {
  rails(context);
  wheel(context);
  solar(context);
  spaceWreck(context);
  satellite(context);
  dock(context);
  dish(context);
  shuttle(context);
}

// ---- Asteroid belt ----

type Rock = readonly [light: string, middle: string, dark: string];
const ROCK: Rock = ['#9f93b4', '#7a7094', '#4d456c'];
/** In the haze, so nobody takes them for the rocks that fall. */
const HAZY_ROCK: Rock = ['#625a92', '#4c4579', '#332d5a'];

const rockEdge = (x: number, y: number, size: number, turn: number): Points => Array.from({ length: 24 }, (_, i) => {
  const angle = (i * Math.PI) / 12;
  const away = size * (0.9 + 0.07 * Math.sin(angle * 3 + turn) + 0.05 * Math.sin(angle * 5 + turn * 2) + 0.03 * Math.sin(i * 2.7 + turn));
  return [x + Math.cos(angle) * away, y + Math.sin(angle) * away] as const;
});

/** A flying mountain, light at the top left. */
function asteroid(context: Context, x: number, y: number, size: number, turn: number, [light, middle, dark]: Rock = ROCK): void {
  const edge = rockEdge(x, y, size, turn);
  area(context, rockEdge(x, y, size + 1.6, turn), SPACE.ink);
  context.save();
  context.beginPath();
  for (const point of edge) context.lineTo(...point);
  context.clip();
  context.fillStyle = dark;
  context.fillRect(x - size * 2, y - size * 2, size * 4, size * 4);
  area(context, rockEdge(x - size * 0.13, y - size * 0.13, size, turn), middle);
  area(context, rockEdge(x - size * 0.34, y - size * 0.36, size * 0.68, turn + 1), light);
  for (let i = 0; i < 9; i++) {
    const angle = i * 2.4 + turn;
    const away = size * (0.45 + (i % 4) * 0.14);
    const wide = size * (0.05 + (i % 3) * 0.035);
    const [cx, cy] = [x + Math.cos(angle) * away, y + Math.sin(angle) * away];
    disc(context, cx + 0.9, cy + 0.9, wide + 0.5, light);
    disc(context, cx, cy, wide, dark);
    disc(context, cx + wide * 0.25, cy + wide * 0.25, wide * 0.66, middle);
  }
  context.restore();
}

/** Far away, in the haze of the nebula. */
export function drawFarRock(context: Context, x: number, y: number, size: number, turn: number): void {
  area(context, rockEdge(x, y, size, turn), '#2b2652');
  area(context, rockEdge(x - size * 0.18, y - size * 0.18, size * 0.76, turn), '#473c70');
  area(context, rockEdge(x - size * 0.34, y - size * 0.34, size * 0.38, turn), '#6a5788');
}

/** One beam that the mine carts hang on to, held up by pylons. */
function monorail(context: Context): void {
  const points: [number, number][] = [];
  for (let y = -30; y <= 1230; y += 6) points.push([cartX(y), y]);
  const across = (y: number): number => -Math.atan2(cartX(y + 4) - cartX(y - 4), 8);
  // The pylons stick out on both sides, each with a lamp at the ends.
  for (let y = 0; y <= 1200; y += 100) {
    at(context, cartX(y), y, across(y), () => {
      part(context, 0, 0, 36, 9, SPACE.steel);
      for (const side of [-1, 1]) {
        part(context, side * 16, 0, 7, 13, '#e5822e');
        disc(context, side * 16, 0, 1.8, '#ffe79a');
      }
    });
  }
  line(context, points, 17, SPACE.ink);
  line(context, points, 14, SPACE.dark);
  line(context, points, 10, SPACE.steel);
  line(context, points.map(([x, y]) => [x - 2.6, y] as const), 2.4, SPACE.light);
  // The seams between the pieces of the beam.
  for (let y = 50; y < 1200; y += 50) at(context, cartX(y), y, across(y), () => { context.fillStyle = SPACE.ink; context.fillRect(-7, -0.7, 14, 1.4); });
  // The strip that powers the carts.
  line(context, points, 3.6, SPACE.ink);
  line(context, points, 2, '#57c7d8');
}

/** From the monorail to an asteroid. */
function siding(context: Context, y: number, to: number): void {
  const from = cartX(y);
  part(context, (from + to) / 2, y, Math.abs(from - to), 9, SPACE.steel);
  for (let x = Math.min(from, to) + 6; x < Math.max(from, to) - 4; x += 9) part(context, x, y, 2, 9, SPACE.dark);
}

/** Yellow and black stripes. */
function hazard(context: Context, x: number, y: number, width: number, height: number): void {
  context.save();
  context.beginPath();
  context.rect(x - width / 2, y - height / 2, width, height);
  context.clip();
  context.fillStyle = '#f0b43c';
  context.fillRect(x - width / 2, y - height / 2, width, height);
  for (let i = -width; i < width; i += 7) area(context, [[x + i, y - height], [x + i + 3.5, y - height], [x + i + 3.5 - height, y + height], [x + i - height, y + height]], SPACE.ink);
  context.restore();
}

function port(context: Context): void {
  const { x, y } = LANDMARKS.asteroids.port;
  siding(context, y, x);
  asteroid(context, x, y, 62, 0.6);
  part(context, x - 2, y, 62, 66, SPACE.steel);
  for (const [dx, dy] of [[-15, -15], [15, -15], [-15, 17]] as const) {
    disc(context, x - 2 + dx, y + dy, 13, SPACE.dark);
    ring(context, x - 2 + dx, y + dy, 10.5, 1.6, '#f0b43c');
  }
  hazard(context, x - 2, y + 30, 60, 4);
  // Two freighters have landed.
  for (const [dx, dy, color] of [[-17, -15, '#e5822e'], [13, -15, '#4fb0a4']] as const) {
    area(context, [[x + dx, y + dy - 14], [x + dx + 6, y + dy - 5], [x + dx + 8, y + dy + 9], [x + dx - 8, y + dy + 9], [x + dx - 6, y + dy - 5]], SPACE.ink);
    area(context, [[x + dx, y + dy - 12], [x + dx + 4.6, y + dy - 4], [x + dx + 6.4, y + dy + 7.6], [x + dx - 6.4, y + dy + 7.6], [x + dx - 4.6, y + dy - 4]], color);
    part(context, x + dx, y + dy + 2, 6, 6, SPACE.white);
  }
  part(context, x + 14, y + 16, 18, 15, SPACE.white);
  disc(context, x + 14, y + 16, 4.4, '#26335c');
  disc(context, x + 13, y + 15, 2, SPACE.glow);
}

/** An open pit, in steps, with blue ore at the bottom. */
function mine(context: Context): void {
  const { x, y } = LANDMARKS.asteroids.mine;
  siding(context, y, x);
  asteroid(context, x, y, 76, 2.2);
  ['#5f567c', '#7c7296', '#524a70', '#6b6288', '#433b60', '#564d76', '#2a2444'].forEach((color, i) => area(context, rockEdge(x - 6 + i * 0.5, y + i * 0.5, 50 - i * 6, 1), color));
  for (let i = 0; i < 9; i++) peak(context, x - 4 + Math.cos(i * 2.4) * i * 1.5, y + 2 + Math.sin(i * 2.4) * i * 1.5, 3.4, i, CRYSTAL, 5);
  // A road down, and a crane over the edge.
  for (let i = 0; i < 9; i++) ring(context, x - 5, y + 1, 45 - i * 2.6, 3, '#c9b09c', i * 0.5 - 0.4, i * 0.5 + 0.14);
  part(context, x + 40, y - 18, 19, 19, '#e5822e');
  part(context, x + 17, y - 9, 56, 5, '#f0b43c', -0.38);
  for (let i = 0; i < 6; i++) part(context, x - 4 + i * 8, y - 1 - i * 3.2, 1.4, 5, SPACE.ink, -0.38);
  disc(context, x - 7, y, 3, SPACE.ink);
  disc(context, x + 40, y - 18, 5, SPACE.dark);
}

function refinery(context: Context): void {
  const { x, y } = LANDMARKS.asteroids.refinery;
  siding(context, y + 8, x);
  asteroid(context, x, y, 74, 4.1);
  for (const [points, color] of [[[[-34, -20], [-34, 24], [22, 24]], '#e5822e'], [[[-10, -30], [30, -30], [30, 8]], '#4fb0a4'], [[[-30, 2], [30, 2]], SPACE.light]] as const) {
    const shifted = points.map(([dx, dy]) => [x + dx, y + dy] as const);
    line(context, shifted, 6, SPACE.ink);
    line(context, shifted, 3.6, color);
  }
  // Tanks, each with a lid in the sun.
  for (const [dx, dy, size, color] of [[-34, -22, 15, SPACE.white], [-5, -32, 12, '#e5822e'], [-36, 22, 12, '#4fb0a4'], [30, 10, 17, SPACE.white]] as const) {
    disc(context, x + dx + 3, y + dy + 3.4, size + 1, 'rgb(20 16 48 / 0.5)');
    disc(context, x + dx, y + dy, size + 1, SPACE.ink);
    disc(context, x + dx, y + dy, size, color);
    disc(context, x + dx + size * 0.14, y + dy + size * 0.14, size * 0.72, 'rgb(20 26 60 / 0.25)');
    disc(context, x + dx - size * 0.1, y + dy - size * 0.1, size * 0.5, 'rgb(255 255 255 / 0.5)');
  }
  part(context, x + 1, y + 16, 27, 26, SPACE.steel);
  // Ovens.
  for (const shift of [-6, 6]) {
    disc(context, x + 1 + shift, y + 16, 5, SPACE.ink);
    disc(context, x + 1 + shift, y + 16, 3.8, '#ee6a34');
    disc(context, x + 0.6 + shift, y + 15.6, 2, '#ffe79a');
  }
  hazard(context, x + 1, y + 32, 28, 4);
}

function oreCrystals(context: Context): void {
  const { x, y } = LANDMARKS.asteroids.crystals;
  asteroid(context, x, y, 68, 5.4, ['#8f86b4', '#6d6493', '#443c6c']);
  area(context, rockEdge(x, y + 2, 42, 2), '#352c5c');
  for (const [dx, dy, size, turn, kind] of [[-24, -14, 13, 1, 0], [10, -22, 16, 2, 1], [26, 4, 11, 3, 0], [-16, 16, 15, 4, 1], [12, 18, 12, 5, 0], [-2, -2, 21, 0.5, 0]] as const) peak(context, x + dx, y + dy, size, turn, kind ? CRYSTAL : GLASS, 7, size * 1.1);
}

/** A tower that drills into the rock. */
function drillTower(context: Context): void {
  const { x, y } = LANDMARKS.asteroids.drill;
  siding(context, y, x);
  asteroid(context, x, y, 55, 3.3);
  disc(context, x, y, 27, '#3b3048');
  for (const turn of [0, Math.PI / 2]) at(context, x, y, turn + Math.PI / 4, () => part(context, 0, 0, 78, 6, '#f0b43c'));
  for (let i = 0; i < 4; i++) part(context, x + Math.cos(i * 1.571 + 0.785) * 36, y + Math.sin(i * 1.571 + 0.785) * 36, 11, 11, SPACE.steel);
  ring(context, x, y, 20, 6.6, SPACE.ink);
  ring(context, x, y, 20, 4.4, '#e5822e');
  disc(context, x, y, 12, SPACE.ink);
  disc(context, x, y, 10.6, SPACE.light);
  for (let i = 0; i < 3; i++) ring(context, x, y, 3 + i * 3, 1.3, SPACE.dark, i, i + 4.4);
}

export function drawAsteroidLandmarks(context: Context): void {
  for (const [x, y, size, turn] of [[24, 74, 15, 1], [48, 118, 8, 2], [372, 232, 13, 3], [352, 268, 7, 4], [364, 408, 21, 5], [330, 440, 8, 1], [24, 470, 19, 2], [60, 508, 9, 3], [36, 655, 15, 4], [64, 700, 8, 6], [370, 760, 18, 1], [344, 806, 9, 2], [376, 926, 13, 4], [22, 1062, 14, 5], [54, 1120, 11, 0], [374, 1164, 7, 3]] as const) asteroid(context, x, y, size, turn, HAZY_ROCK);
  port(context);
  mine(context);
  refinery(context);
  oreCrystals(context);
  drillTower(context);
  // Over the ends of the bridges.
  monorail(context);
}

// ---- Ice moon ----

/** A hole with its rim: the side away from the sun is lit inside. */
export function drawMoonCrater(context: Context, x: number, y: number, size: number, turn: number): void {
  blob(context, x + size * 0.1, y + size * 0.1, size * 1.2, turn, '#9294c6', 0.06);
  blob(context, x - size * 0.04, y - size * 0.04, size * 1.14, turn, '#e6e8fa', 0.06);
  blob(context, x, y, size, turn, '#60619c', 0.06);
  blob(context, x + size * 0.17, y + size * 0.17, size * 0.8, turn, '#8789bd', 0.06);
  blob(context, x + size * 0.28, y + size * 0.28, size * 0.55, turn, '#adb0da', 0.06);
}

function bigCraters(context: Context): void {
  const { crater: wide, hollow } = LANDMARKS.moon;
  drawMoonCrater(context, wide.x, wide.y, 58, 1);
  for (const [dx, dy, size] of [[-14, 18, 7], [20, 26, 5], [26, 2, 4]] as const) drawMoonCrater(context, wide.x + dx, wide.y + dy, size, dx);
  peak(context, wide.x + 5, wide.y + 5, 13, 1, SNOW, 7);
  // This one has a lake of ice.
  drawMoonCrater(context, hollow.x, hollow.y, 40, 4);
  blob(context, hollow.x + 5, hollow.y + 5, 25, 2, '#eafcff', 0.08);
  blob(context, hollow.x + 5.6, hollow.y + 5.6, 22.6, 2, '#58bcd2', 0.08);
  blob(context, hollow.x + 2, hollow.y + 2, 14, 3, '#9ae6ea', 0.1);
}

function geyser(context: Context, x: number, y: number): void {
  for (let i = 0; i < 9; i++) {
    const angle = i * 0.7 + x;
    line(context, [[x + Math.cos(angle) * 11, y + Math.sin(angle) * 11], [x + Math.cos(angle) * (19 + (i % 3) * 4), y + Math.sin(angle) * (19 + (i % 3) * 4)]], 3.4 - (i % 3) * 0.6, '#d9f8ff');
  }
  blob(context, x + 2, y + 2, 16, x, '#8b8ec4', 0.08);
  blob(context, x, y, 15, x, '#f4fbff', 0.08);
  blob(context, x + 0.6, y + 0.6, 11, x, '#86d9e6', 0.08);
  blob(context, x + 1, y + 1, 7.4, x, '#2b87ac', 0.08);
  blob(context, x + 1.6, y + 1.6, 4, x, '#123f66', 0.08);
}

/** A glass dome with a garden, and tunnels to the other buildings. */
function moonBase(context: Context): void {
  const { x, y } = LANDMARKS.moon.base;
  for (const [dx, dy] of [[-34, -22], [34, -20], [-28, 30], [32, 28]] as const) line(context, [[x, y], [x + dx, y + dy]], 9, SPACE.ink);
  for (const [dx, dy] of [[-34, -22], [34, -20], [-28, 30], [32, 28]] as const) line(context, [[x, y], [x + dx, y + dy]], 6.4, SPACE.white);
  const dome = (dx: number, dy: number, size: number, color: string, light: string): void => {
    disc(context, x + dx + size * 0.26, y + dy + size * 0.3, size, SHADOW);
    disc(context, x + dx, y + dy, size + 1.2, SPACE.ink);
    disc(context, x + dx, y + dy, size, SPACE.white);
    disc(context, x + dx, y + dy, size * 0.82, color);
    disc(context, x + dx - size * 0.12, y + dy - size * 0.14, size * 0.56, light);
    for (let i = 0; i < 3; i++) at(context, x + dx, y + dy, (i * Math.PI) / 3, () => {
      context.fillStyle = 'rgb(255 255 255 / 0.55)';
      context.fillRect(-size * 0.82, -0.5, size * 1.64, 1);
    });
    ring(context, x + dx, y + dy, size * 0.62, 2, 'rgb(255 255 255 / 0.9)', 3.4, 4.5);
  };
  dome(0, 2, 25, '#3f8f62', '#82c870');
  dome(-36, -24, 13, '#3c7ac4', '#7db6ee');
  dome(34, 30, 13, '#3c7ac4', '#7db6ee');
  part(context, x + 36, y - 22, 20, 15, '#d9578e', 0.3);
  part(context, x - 30, y + 32, 20, 15, '#d9578e', -0.3);
  for (const shift of [-8, 0, 8]) cells(context, x + shift * 1.4 + 2, y - 47, 9, 16, 2, 4);
}

function lander(context: Context): void {
  const { x, y } = LANDMARKS.moon.lander;
  // Footprints around it.
  for (let i = 0; i < 16; i++) disc(context, x + 18 + i * 2 + Math.sin(i) * 2, y + 12 + Math.sin(i * 0.5) * 9 + (i % 2) * 3, 1, '#7c7eb6');
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = [Math.cos(i * 1.571 + 0.785), Math.sin(i * 1.571 + 0.785)];
    line(context, [[x + dx * 26 + 4, y + dy * 26 + 5], [x + 4, y + 5]], 3, SHADOW);
    line(context, [[x, y], [x + dx * 24, y + dy * 24]], 3, SPACE.dark);
    disc(context, x + dx * 25, y + dy * 25, 5, SPACE.ink);
    disc(context, x + dx * 25, y + dy * 25, 3.8, SPACE.light);
  }
  const octagon = (size: number): Points => Array.from({ length: 8 }, (_, i) => [x + Math.cos((i + 0.5) * 0.785) * size, y + Math.sin((i + 0.5) * 0.785) * size] as const);
  area(context, octagon(18.4), SPACE.ink);
  area(context, octagon(17), SPACE.gold);
  area(context, octagon(17).map(([px, py]) => [Math.max(px, x), py] as const), '#b98434');
  area(context, octagon(11), SPACE.ink);
  area(context, octagon(10), SPACE.white);
  disc(context, x - 1, y - 1, 4.6, '#26335c');
  // The flag of the visitors.
  line(context, [[x - 28, y + 22], [x - 28, y + 8]], 1.3, SPACE.ink);
  area(context, [[x - 28, y + 8], [x - 16, y + 9], [x - 16, y + 16], [x - 28, y + 15]], '#d9578e');
}

function moonCrystals(context: Context): void {
  const { x, y } = LANDMARKS.moon.crystals;
  blob(context, x, y, 46, 3, '#8f92c8', 0.1);
  blob(context, x - 1, y - 1, 42, 3, '#74d6e0', 0.1);
  for (const [dx, dy, size, turn, kind] of [[-26, -12, 11, 2, 0], [4, -25, 14, 1, 1], [25, -5, 13, 3, 0], [-15, 15, 15, 4, 0], [13, 19, 11, 5, 1], [0, -2, 20, 0.4, 0]] as const) peak(context, x + dx, y + dy, size, turn, kind ? GLASS : CRYSTAL, 6, size * 1.3);
}

function telescope(context: Context): void {
  const { x, y } = LANDMARKS.moon.telescope;
  disc(context, x + 7, y + 8, 38, SHADOW);
  disc(context, x, y, 38, SPACE.ink);
  disc(context, x, y, 36.6, SPACE.light);
  disc(context, x, y, 30, SPACE.white);
  area(context, [[x - 30, y], [x - 21, y + 21], [x, y + 30], [x + 21, y + 21], [x + 30, y], [x + 21, y - 21]], '#c9d3ea');
  // The roof is open.
  at(context, x, y, 0.6, () => {
    context.fillStyle = SPACE.ink;
    context.fillRect(-8, -30, 16, 47);
    context.fillStyle = '#26335c';
    context.fillRect(-6.6, -29, 13.2, 45);
  });
  part(context, x + 7, y - 11, 9, 34, '#d9578e', 0.6);
  part(context, x + 16, y - 24, 12, 6, SPACE.white, 0.6);
  for (let i = 0; i < 12; i++) disc(context, x + Math.cos(i * 0.524) * 33.4, y + Math.sin(i * 0.524) * 33.4, 1.5, '#5d9be6');
}

export function drawMoonLandmarks(context: Context): void {
  bigCraters(context);
  const { geyserA, geyserB, geyserC, geyserD, geyserE } = LANDMARKS.moon;
  for (const { x, y } of [geyserA, geyserB, geyserC, geyserD, geyserE]) geyser(context, x, y);
  moonBase(context);
  lander(context);
  moonCrystals(context);
  telescope(context);
}

// ---- Alien jungle ----

const ALIEN_LEAVES: readonly Tones[] = [
  ['#2b2f6e', '#4653a4', '#7d8fd8'],
  ['#1f4f6c', '#2f8392', '#67c8bc'],
  ['#4a2a72', '#7a46a6', '#b882d8'],
  ['#24436e', '#3a6fa6', '#79b6dc'],
];
const SHINING = ['#8dffdc', '#ff9be2', '#d6ff8c', '#8fd8ff'] as const;

/** A light with a soft edge. */
function glimmer(context: Context, x: number, y: number, size: number, color: string): void {
  context.globalAlpha = 0.28;
  disc(context, x, y, size * 2.2, color);
  context.globalAlpha = 1;
  disc(context, x, y, size, color);
  disc(context, x - size * 0.2, y - size * 0.2, size * 0.45, '#ffffff');
}

/** A plant with long leaves that have a bright edge. */
const fern = (turn: number, [dark, middle, light]: Tones): HTMLCanvasElement => picture((context) => {
  for (let i = 0; i < 8; i++) {
    at(context, 0, 0, turn + i * 0.785, () => {
      area(context, [[0, 0], [3, 4], [2.6, 9], [0, 13], [-2.6, 9], [-3, 4]], i % 2 ? dark : middle);
      line(context, [[0, 2], [0, 11.4]], 0.9, light);
    });
  }
  glimmer(context, 0, 0, 1.8, SHINING[Math.floor(turn * 7) % 4]!);
});

let alienTrees: { crowns: HTMLCanvasElement[]; ferns: HTMLCanvasElement[] } | undefined;
export const getAlienTrees = (): NonNullable<typeof alienTrees> => (alienTrees ??= {
  crowns: ALIEN_LEAVES.flatMap((tones, i) => [crown(tones, i * 0.9), crown(tones, i * 0.9 + 2)]),
  ferns: ALIEN_LEAVES.map((tones, i) => fern(i * 0.31, tones)),
});

export function drawGlowPlant(context: Context, x: number, y: number, kind: number, size: number): void {
  const color = SHINING[Math.floor(kind * 97) % 4]!;
  if (kind < 0.4) {
    for (let i = 0; i < 3; i++) glimmer(context, x + Math.cos(i * 2.1 + kind * 9) * 4.4 * size, y + Math.sin(i * 2.1 + kind * 9) * 4.4 * size, (1.1 + i * 0.4) * size, color);
  } else if (kind < 0.7) {
    for (let i = 0; i < 6; i++) line(context, [[x, y], [x + Math.cos(i * 1.05 + kind * 9) * 6.4 * size, y + Math.sin(i * 1.05 + kind * 9) * 6.4 * size]], 1.5, '#3c9c94');
    for (let i = 0; i < 6; i++) disc(context, x + Math.cos(i * 1.05 + kind * 9) * 6.8 * size, y + Math.sin(i * 1.05 + kind * 9) * 6.8 * size, 1.3, color);
  } else {
    mushroom(context, x, y, 5 * size, color === '#d6ff8c' ? '#3aa39c' : '#b2529f', color);
  }
}

function mushroom(context: Context, x: number, y: number, size: number, color: string, light: string): void {
  disc(context, x + size * 0.34, y + size * 0.4, size, SHADOW);
  disc(context, x, y, size, '#2b1f4c');
  disc(context, x, y, size * 0.93, color);
  disc(context, x - size * 0.16, y - size * 0.18, size * 0.66, 'rgb(255 255 255 / 0.22)');
  const count = size > 9 ? 8 : 5;
  for (let i = 0; i < count; i++) disc(context, x + Math.cos(i * 2.4) * size * 0.72 * Math.sqrt(i / count + 0.05), y + Math.sin(i * 2.4) * size * 0.72 * Math.sqrt(i / count + 0.05), size * (0.15 - i * 0.008), light);
}

/** As tall as a mountain: roots, and a crown in layers. */
function giantTree(context: Context): void {
  const { x, y } = LANDMARKS.jungle.tree;
  for (let i = 0; i < 9; i++) {
    const turn = i * 0.7 + 0.2;
    const root = [0, 0.35, 0.7, 1].map((part) => [x + Math.cos(turn + part * 0.5) * 74 * part, y + Math.sin(turn + part * 0.5) * 74 * part] as const);
    line(context, root, 9, '#2b1f4c');
    line(context, root, 6, '#6a4b86');
  }
  disc(context, x + 13, y + 15, 52, SHADOW);
  for (const [size, color, shift] of [[54, '#2a2f70', 0], [51, '#3f57a6', -1], [39, '#2f7f9a', -4], [27, '#4fb0b0', -7], [15, '#9be8cf', -9]] as const) {
    for (let i = 0; i < 11; i++) disc(context, x + shift + Math.cos(i * 0.571 + size) * size * 0.66, y + shift + Math.sin(i * 0.571 + size) * size * 0.66, size * 0.34, color);
    disc(context, x + shift, y + shift, size * 0.72, color);
  }
  for (let i = 0; i < 16; i++) glimmer(context, x - 4 + Math.cos(i * 2.4) * 11 * Math.sqrt(i), y - 4 + Math.sin(i * 2.4) * 11 * Math.sqrt(i), 1.7, SHINING[i % 4]!);
}

/** Made of wax, with light in the cells. */
function hive(context: Context): void {
  const { x, y } = LANDMARKS.jungle.hive;
  blob(context, x + 9, y + 10, 50, 1, SHADOW);
  ['#4a2c3c', '#a86a34', '#d3953c', '#eec05e'].forEach((color, i) => blob(context, x - i * 1.6, y - i * 1.6, [50, 47.6, 37, 25][i]!, 1 + i * 0.3, color, 0.08));
  for (let i = 0; i < 19; i++) {
    const [dx, dy] = [Math.cos(i * 2.4) * 9.2 * Math.sqrt(i), Math.sin(i * 2.4) * 9.2 * Math.sqrt(i)];
    const cell = (size: number): Points => Array.from({ length: 6 }, (_, j) => [x - 2 + dx + Math.cos(j * 1.047) * size, y - 2 + dy + Math.sin(j * 1.047) * size] as const);
    area(context, cell(5.6), '#4a2c3c');
    area(context, cell(4.2), i % 3 ? '#8a5028' : '#ffe38a');
  }
}

/** A lake with leaves on it that could carry a house. */
function lake(context: Context): void {
  const { x, y } = LANDMARKS.jungle.pool;
  ['#2c5c6c', '#9dffe6', '#46c0c6', '#2a8fb8', '#1f66a0'].forEach((color, i) => blob(context, x, y, [56, 52, 50, 41, 28][i]!, 2, color, 0.13));
  for (const [dx, dy, size, turn, color] of [[-24, -14, 13, 1, '#4f9f78'], [12, -24, 11, 3, '#7a58b4'], [22, 12, 14, 5, '#4f9f78'], [-10, 20, 12, 2, '#7a58b4'], [-1, -3, 8, 0, '#4f9f78']] as const) {
    disc(context, x + dx + 1.5, y + dy + 2, size, 'rgb(16 40 96 / 0.4)');
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x + dx, y + dy);
    context.arc(x + dx, y + dy, size, turn, turn + 5.7);
    context.fill();
    for (let i = 1; i < 7; i++) line(context, [[x + dx, y + dy], [x + dx + Math.cos(turn + i * 0.8) * size * 0.8, y + dy + Math.sin(turn + i * 0.8) * size * 0.8]], 0.8, 'rgb(255 255 255 / 0.35)');
  }
  for (const [dx, dy] of [[12, -24], [-24, -14]] as const) {
    for (let i = 0; i < 7; i++) disc(context, x + dx + Math.cos(i * 0.9) * 3.4, y + dy + Math.sin(i * 0.9) * 3.4, 2.4, '#ffb3e6');
    glimmer(context, x + dx, y + dy, 1.8, '#fff3a8');
  }
}

/** Built by somebody, long ago; its signs still give light. */
function alienTemple(context: Context): void {
  const { x, y } = LANDMARKS.jungle.temple;
  const square = (size: number, shift = 0): Points => Array.from({ length: 6 }, (_, i) => [x + shift + Math.cos(i * 1.047 + 0.52) * size, y + shift + Math.sin(i * 1.047 + 0.52) * size] as const);
  area(context, square(50, 9), SHADOW);
  for (const [size, color] of [[50, '#39405e'], [48, '#8790ac'], [37, '#4c5475'], [35.5, '#a3abc4'], [24, '#4c5475'], [22.6, '#bcc4d8']] as const) area(context, square(size), color);
  for (const size of [48, 35.5, 22.6]) {
    const points = square(size);
    area(context, [points[0]!, points[1]!, [(points[1]![0] + x) / 2, (points[1]![1] + y) / 2], [(points[0]![0] + x) / 2, (points[0]![1] + y) / 2]], 'rgb(30 30 80 / 0.28)');
  }
  for (let i = 0; i < 6; i++) {
    const angle = i * 1.047;
    line(context, [[x + Math.cos(angle) * 27, y + Math.sin(angle) * 27], [x + Math.cos(angle) * 42, y + Math.sin(angle) * 42]], 2.4, '#8dffdc');
    glimmer(context, x + Math.cos(angle + 0.52) * 43, y + Math.sin(angle + 0.52) * 43, 2.3, '#8dffdc');
  }
  disc(context, x, y, 13, '#2d3454');
  glimmer(context, x, y, 7.4, '#8dffdc');
  // The jungle takes it back.
  for (const [dx, dy, size] of [[-38, 20, 9], [-31, 29, 7], [34, -25, 9], [40, -14, 6]] as const) {
    disc(context, x + dx, y + dy, size, '#1f4f6c');
    disc(context, x + dx - 1.4, y + dy - 1.4, size * 0.7, '#2f8392');
    disc(context, x + dx - 2.4, y + dy - 2.4, size * 0.34, '#67c8bc');
  }
}

function mushrooms(context: Context): void {
  const { x, y } = LANDMARKS.jungle.mushrooms;
  for (const [dx, dy, size, color, light] of [[-27, -20, 15, '#3aa39c', '#d6ff8c'], [22, 24, 17, '#3aa39c', '#d6ff8c'], [-22, 24, 13, '#b2529f', '#ffd0f2'], [28, -18, 12, '#b2529f', '#ffd0f2'], [0, -1, 25, '#b2529f', '#ffd0f2'], [-38, 4, 8, '#3aa39c', '#d6ff8c'], [3, 38, 8, '#b2529f', '#ffd0f2'], [5, -36, 8, '#3aa39c', '#d6ff8c']] as const) mushroom(context, x + dx, y + dy, size, color, light);
}

/** Eats everything that lands on it. */
function flower(context: Context): void {
  const { x, y } = LANDMARKS.jungle.flower;
  disc(context, x + 8, y + 9, 44, SHADOW);
  const petals = (count: number, size: number, wide: number, turn: number, color: string, light: string): void => {
    for (let i = 0; i < count; i++) {
      at(context, x, y, turn + (i * Math.PI * 2) / count, () => {
        area(context, [[0, 4], [wide, size * 0.45], [wide * 0.8, size * 0.8], [0, size + 1.4], [-wide * 0.8, size * 0.8], [-wide, size * 0.45]], '#3a1640');
        area(context, [[0, 4], [wide - 1.3, size * 0.45], [wide * 0.8 - 1.2, size * 0.8], [0, size - 0.6], [-wide * 0.8 + 1.2, size * 0.8], [-wide + 1.3, size * 0.45]], color);
        line(context, [[0, size * 0.3], [0, size * 0.84]], 2, light);
      });
    }
  };
  petals(7, 55, 14, 0.2, '#2f8a72', '#67c8a4');
  petals(8, 44, 15, 0, '#c43a80', '#ff9be2');
  petals(8, 31, 11, 0.4, '#e868a8', '#ffd0ec');
  disc(context, x, y, 14, '#3a1640');
  for (let i = 0; i < 12; i++) at(context, x, y, i * 0.524, () => area(context, [[-2.6, 13], [2.6, 13], [0, 6.4]], '#fff3d8'));
  glimmer(context, x, y, 4.6, '#d6ff8c');
}

/** Eggs of the queen, in a net of threads. */
function pods(context: Context): void {
  const { x, y } = LANDMARKS.jungle.pods;
  blob(context, x, y, 43, 5, '#3c2858', 0.12);
  const eggs = [[-22, -12, 11], [2, -24, 10], [24, -8, 11], [-14, 15, 12], [13, 17, 11], [0, -3, 9]] as const;
  for (const [dx, dy] of eggs) line(context, [[x, y], [x + dx * 1.7, y + dy * 1.7]], 2, '#7d5ca8');
  for (const [dx, dy, size] of eggs) {
    disc(context, x + dx + 2.4, y + dy + 2.8, size, 'rgb(14 10 50 / 0.5)');
    disc(context, x + dx, y + dy, size, '#3a1f56');
    disc(context, x + dx, y + dy, size - 1.2, '#e0942e');
    disc(context, x + dx - 1, y + dy - 1, size * 0.66, '#ffd05c');
    disc(context, x + dx + 1, y + dy + 1, size * 0.34, '#8a4a22');
    disc(context, x + dx - size * 0.36, y + dy - size * 0.4, size * 0.2, '#fffbe2');
  }
}

/** An explorer that never came back. */
function explorer(context: Context): void {
  const { x, y } = LANDMARKS.jungle.wreck;
  blob(context, x + 4, y + 2, 33, 2, '#2e2a58', 0.2);
  at(context, x, y, 0.9, () => {
    area(context, [[0, -34], [9, -22], [10, 4], [24, 17], [22, 24], [8, 22], [6, 29], [-6, 29], [-9, 21], [-17, 20], [-19, 12], [-10, 3], [-9, -22]], SPACE.ink);
    area(context, [[0, -32], [7.6, -21], [8.6, 4.6], [22, 17.4], [20.6, 22], [-8, 19], [-15.6, 18], [-17, 13], [-8.6, 3], [-7.6, -21]], SPACE.light);
    area(context, [[0, -32], [7.6, -21], [8.6, 4.6], [22, 17.4], [20.6, 22], [1, 20]], SPACE.steel);
    area(context, [[0, -26], [4.4, -19], [3.6, -12], [-3.6, -12], [-4.4, -19]], '#26335c');
    line(context, [[-8, -4], [-1, 0], [-4, 6], [4, 9]], 2, SPACE.ink);
    part(context, 0, 15, 5, 10, '#e5822e');
  });
  for (const [dx, dy, size] of [[-16, 10, 8], [9, 15, 7], [17, -14, 6]] as const) {
    disc(context, x + dx, y + dy, size, '#1f4f6c');
    disc(context, x + dx - 1.2, y + dy - 1.2, size * 0.66, '#2f8392');
    glimmer(context, x + dx, y + dy, 1.3, '#ff9be2');
  }
}

export function drawJungleLandmarks(context: Context): void {
  lake(context);
  pods(context);
  explorer(context);
  hive(context);
  alienTemple(context);
  mushrooms(context);
  flower(context);
  giantTree(context);
}

// ---- Mothership ----

const HULL = { ink: '#1a1c36', dark: '#343a5e', middle: '#5b6590', light: '#98a3c8', pale: '#d3d8ec', red: '#a83250', cyan: '#84f0ff', pink: '#ff96de' } as const;

/** A block on the hull with its shadow. */
function box(context: Context, x: number, y: number, width: number, height: number, color: string, angle = 0, high = 4): void {
  at(context, x + high, y + high * 1.1, angle, () => {
    context.fillStyle = 'rgb(14 14 50 / 0.5)';
    context.fillRect(-width / 2, -height / 2, width, height);
  });
  part(context, x, y, width, height, color, angle);
}

export function drawHullDetail(context: Context, x: number, y: number, kind: number): void {
  if (kind < 0.25) {
    box(context, x, y, 16, 16, HULL.middle, 0, 3);
    for (let i = -2; i <= 2; i++) {
      context.fillStyle = HULL.ink;
      context.fillRect(x - 6, y + i * 2.9 - 0.7, 12, 1.5);
    }
  } else if (kind < 0.5) {
    for (const shift of [-5, 0, 5]) {
      context.fillStyle = HULL.ink;
      context.fillRect(x - 8, y + shift - 1.5, 16, 3);
      context.fillStyle = kind < 0.38 ? '#ffd27a' : HULL.cyan;
      for (let i = 0; i < 4; i++) if ((i * 7 + Math.round(shift + kind * 50)) % 3) context.fillRect(x - 7 + i * 3.8, y + shift - 0.8, 2.6, 1.6);
    }
  } else if (kind < 0.72) {
    disc(context, x + 2, y + 2.4, 8, 'rgb(14 14 50 / 0.5)');
    disc(context, x, y, 8.4, HULL.ink);
    disc(context, x, y, 7.4, HULL.light);
    disc(context, x + 0.8, y + 0.8, 4.8, HULL.middle);
    disc(context, x, y, 2, HULL.ink);
  } else {
    for (const shift of [-5, 0, 5]) {
      line(context, [[x + shift + 1.2, y - 8], [x + shift + 1.2, y + 10]], 3, 'rgb(14 14 50 / 0.5)');
      line(context, [[x + shift, y - 9], [x + shift, y + 9]], 3.4, HULL.ink);
      line(context, [[x + shift, y - 9], [x + shift, y + 9]], 2, kind > 0.86 ? HULL.red : HULL.light);
    }
    part(context, x, y, 17, 4, HULL.dark);
  }
}

/** A round hole in the hull with energy inside. */
function hullReactor(context: Context): void {
  const { x, y } = LANDMARKS.mothership.reactor;
  disc(context, x + 6, y + 7, 60, 'rgb(14 14 50 / 0.5)');
  for (const [size, color] of [[60, HULL.ink], [58.4, HULL.middle], [50, HULL.ink], [48.6, HULL.light], [38, HULL.ink], [36.6, '#4a1f86'], [30, '#8a3fd8'], [21, '#c98aff'], [11, '#ffffff']] as const) disc(context, x, y, size, color);
  for (let i = 0; i < 12; i++) {
    const angle = i * 0.524;
    part(context, x + Math.cos(angle) * 54, y + Math.sin(angle) * 54, 9, 7, i % 3 ? HULL.dark : HULL.red, angle);
    line(context, [[x + Math.cos(angle) * 37, y + Math.sin(angle) * 37], [x + Math.cos(angle + 0.3) * 24, y + Math.sin(angle + 0.3) * 24]], 3.4, HULL.ink);
  }
  ring(context, x, y, 43, 2.6, HULL.red);
  for (let i = 0; i < 24; i++) disc(context, x + Math.cos(i * 0.262) * 43.2, y + Math.sin(i * 0.262) * 43.2, 1.1, HULL.pink);
}

/** Where the captain is. */
function commandTower(context: Context): void {
  const { x, y } = LANDMARKS.mothership.bridge;
  const hull = (size: number, shift = 0): Points => ([[0, -58], [22, -44], [34, -10], [48, 22], [40, 40], [14, 34], [0, 48], [-14, 34], [-40, 40], [-48, 22], [-34, -10], [-22, -44]] as const).map(([dx, dy]) => [x + dx * size + shift, y + dy * size + shift] as const);
  area(context, hull(1, 8), 'rgb(14 14 50 / 0.5)');
  area(context, hull(1.03), HULL.ink);
  area(context, hull(1), HULL.light);
  area(context, hull(1).map(([px, py]) => [Math.max(px, x), py] as const), HULL.middle);
  area(context, hull(0.74), HULL.ink);
  area(context, hull(0.71), HULL.red);
  area(context, hull(0.71).map(([px, py]) => [Math.max(px, x), py] as const), '#7a2142');
  area(context, hull(0.44), HULL.ink);
  area(context, hull(0.41), HULL.pale);
  // Windows all around.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) part(context, x + side * (21 + i * 3.5), y - 36 + i * 9, 3, 5, '#ffd27a', side * -0.34);
    line(context, [[x + side * 30, y + 24], [x + side * 42, y + 31]], 2.4, HULL.cyan);
  }
  area(context, [[x - 8, y - 9], [x + 8, y - 9], [x + 5, y - 17], [x - 5, y - 17]], '#10152e');
  line(context, [[x - 4, y - 14], [x + 2, y - 14]], 1.4, HULL.cyan);
  disc(context, x, y + 6, 5, HULL.ink);
  disc(context, x, y + 6, 3.6, HULL.cyan);
}

/** An open door, with fighters ready to go. */
function hullHangar(context: Context): void {
  const { x, y } = LANDMARKS.mothership.hangar;
  box(context, x, y, 92, 82, HULL.middle, 0, 6);
  context.fillStyle = HULL.ink;
  context.fillRect(x - 38, y - 33, 76, 66);
  context.fillStyle = '#262b4c';
  context.fillRect(x - 34, y - 27, 72, 60);
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) disc(context, x - 36 + i * 9, y + side * 37, 1.6, i % 2 ? '#ffd27a' : HULL.red);
  for (const [dx, dy] of [[-20, -13], [2, -13], [24, -13], [-20, 16], [24, 16]] as const) {
    context.fillStyle = '#3a4170';
    context.fillRect(x + dx - 9.6, y + dy - 12, 19.2, 24);
    area(context, [[0, 11], [3, 3], [8.6, 9], [8, -4], [3, -9], [-3, -9], [-8, -4], [-8.6, 9], [-3, 3]].map(([px, py]) => [x + dx + px!, y + dy + py!] as const), HULL.ink);
    area(context, [[0, 9], [2, 2], [7.4, 6.6], [7, -3.4], [2.6, -7.8], [-2.6, -7.8], [-7, -3.4], [-7.4, 6.6], [-2, 2]].map(([px, py]) => [x + dx + px!, y + dy + py!] as const), '#b3243c');
  }
  // One place is empty.
  ring(context, x + 2, y + 16, 7, 1.6, '#ffd27a');
}

/** A gun as large as a building; it points at the Earth. */
function hullCannon(context: Context): void {
  const { x, y } = LANDMARKS.mothership.cannon;
  disc(context, x + 7, y + 8, 41, 'rgb(14 14 50 / 0.5)');
  for (const [size, color] of [[41, HULL.ink], [39.6, HULL.dark], [34, HULL.ink], [32.6, HULL.light]] as const) disc(context, x, y, size, color);
  for (let i = 0; i < 16; i++) disc(context, x + Math.cos(i * 0.393) * 36.8, y + Math.sin(i * 0.393) * 36.8, 1.4, i % 4 ? HULL.middle : HULL.pink);
  at(context, x, y, 0.5, () => {
    for (const side of [-12, 12]) {
      context.fillStyle = 'rgb(14 14 50 / 0.45)';
      context.fillRect(side - 2, 8, 13, 50);
      part(context, side, 26, 11, 56, HULL.middle);
      part(context, side, 50, 14, 9, HULL.red);
      part(context, side, 14, 13.6, 7, HULL.dark);
    }
    part(context, 0, -4, 42, 34, HULL.pale);
    part(context, 0, -4, 24, 34, HULL.red);
    part(context, 0, -15, 14, 7, HULL.dark);
  });
}

/** They cool the engines. */
function hullFans(context: Context): void {
  const { x, y } = LANDMARKS.mothership.fans;
  box(context, x, y, 88, 88, HULL.dark, 0, 5);
  for (const [dx, dy, turn] of [[-21, -21, 0.3], [21, -21, 1], [-21, 21, 0.7], [21, 21, 0.1]] as const) {
    disc(context, x + dx, y + dy, 19.6, HULL.ink);
    ring(context, x + dx, y + dy, 18, 2.6, HULL.light);
    for (let i = 0; i < 7; i++) {
      at(context, x + dx, y + dy, turn + i * 0.898, () => {
        area(context, [[0, 0], [5.6, -6], [7, -15.6], [1, -16.4]], HULL.middle);
        area(context, [[0, 0], [2.4, -7], [1, -16.4], [-1, -16]], HULL.light);
      });
    }
    disc(context, x + dx, y + dy, 5, HULL.ink);
    disc(context, x + dx, y + dy, 3.8, HULL.red);
  }
  part(context, x, y, 9, 9, HULL.pale);
}

function hullDish(context: Context): void {
  const { x, y } = LANDMARKS.mothership.dish;
  disc(context, x + 8, y + 9, 36, 'rgb(14 14 50 / 0.5)');
  for (const [dx, size, color] of [[0, 37, HULL.ink], [0, 35.6, HULL.pale], [2, 32, HULL.light], [5, 24, HULL.middle], [7, 14, HULL.dark]] as const) disc(context, x + dx, y + dx, size, color);
  for (let i = 0; i < 10; i++) line(context, [[x + 6, y + 6], [x + Math.cos(i * 0.628) * 34, y + Math.sin(i * 0.628) * 34]], 0.9, 'rgb(20 20 56 / 0.45)');
  for (let i = 0; i < 3; i++) line(context, [[x + Math.cos(i * 2.09) * 31, y + Math.sin(i * 2.09) * 31], [x - 3, y - 4]], 2, HULL.ink);
  disc(context, x - 3, y - 4, 5.4, HULL.ink);
  disc(context, x - 3, y - 4, 4, HULL.pink);
}

/** Rockets in their holes, some already open. */
function hullSilos(context: Context): void {
  const { x, y } = LANDMARKS.mothership.silos;
  box(context, x, y, 84, 74, HULL.middle, 0, 5);
  for (let i = 0; i < 6; i++) {
    const [siloX, siloY] = [x - 26 + (i % 3) * 26, y - 17 + Math.floor(i / 3) * 34];
    disc(context, siloX, siloY, 12, HULL.ink);
    if (i % 4 === 1) {
      ring(context, siloX, siloY, 10.6, 2, HULL.light);
      disc(context, siloX, siloY, 6.4, HULL.pale);
      disc(context, siloX + 1, siloY + 1, 4.6, HULL.red);
      disc(context, siloX - 0.8, siloY - 0.8, 1.8, '#ffd9e2');
    } else {
      disc(context, siloX, siloY, 10.6, HULL.light);
      disc(context, siloX + 1, siloY + 1, 8, HULL.dark);
      for (const turn of [0.785, -0.785]) at(context, siloX, siloY, turn, () => part(context, 0, 0, 17, 2, HULL.light));
    }
  }
  hazard(context, x, y, 80, 5);
}

function hullMast(context: Context): void {
  const { x, y } = LANDMARKS.mothership.mast;
  for (let i = 0; i < 3; i++) {
    const [dx, dy] = [Math.cos(i * 2.09 + 0.5) * 29, Math.sin(i * 2.09 + 0.5) * 29];
    box(context, x + dx, y + dy, 13, 13, HULL.dark, 0.5, 3);
    line(context, [[x, y], [x + dx, y + dy]], 5, HULL.ink);
    line(context, [[x, y], [x + dx, y + dy]], 2.8, HULL.light);
  }
  line(context, [[x, y], [x + 30, y + 33]], 5, 'rgb(14 14 50 / 0.5)');
  for (const [size, color] of [[14, HULL.ink], [12.6, HULL.red], [8, HULL.ink], [6.8, HULL.pale], [3, HULL.cyan]] as const) disc(context, x, y, size, color);
}

export function drawMothershipLandmarks(context: Context): void {
  hullReactor(context);
  commandTower(context);
  hullHangar(context);
  hullCannon(context);
  hullFans(context);
  hullDish(context);
  hullSilos(context);
  hullMast(context);
}
