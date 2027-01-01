// What stands in the landscapes: trees, buildings and boats, seen from above and painted in flat colors.
// The sun is at the top left, so every shadow falls to the bottom right.

import { LANDMARKS, railX } from './levels.ts';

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
