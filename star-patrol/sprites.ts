// Draws the ships once, in the style of a mecha anime, so that showing them in the game is fast:
// dark outlines, flat colors with hard edges between light and shadow, panel lines and glowing vents.
// All sizes are in units of the field. Enemies are drawn with their nose up and then turned around.

import type { BossKind, PickupKind, Theme } from './levels.ts';

export interface Sprite {
  image: HTMLCanvasElement;
  /** All white, to light up after a hit. */
  white: HTMLCanvasElement;
  /** All black, for the shadow on the ground. */
  shadow: HTMLCanvasElement;
  width: number;
  height: number;
}

type Context = CanvasRenderingContext2D;
type Points = readonly (readonly [x: number, y: number])[];

const INK = '#0d101c';
const WHITE = '#e8edf6';
const STEEL = '#8b95aa';
const DARK = '#3a4157';
const GOLD = '#ffc42b';
const RED = '#dc2f3c';

/** Where the light comes from: 1 is the top left, -1 the bottom right, for what is turned around afterwards. */
let sun = 1;

/** Lighter above 0; darker, and a little more purple, below 0. */
function shade(color: string, amount: number): string {
  const target = amount > 0 ? [255, 255, 255] : [18, 10, 52];
  const parts = [1, 3, 5].map((at, i) => {
    const value = parseInt(color.slice(at, at + 2), 16);
    return Math.round(value + (target[i]! - value) * Math.abs(amount));
  });
  return `rgb(${parts.join()})`;
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  return canvas;
}

/** The right half from top to bottom, mirrored to the left. */
const both = (points: Points): Points => [...points, ...points.filter(([x]) => x).map(([x, y]) => [-x, y] as const).reverse()];

const mirror = (points: Points): Points => points.map(([x, y]) => [-x, y] as const);

function shape(points: Points): Path2D {
  const path = new Path2D();
  for (const [x, y] of points) path.lineTo(x, y);
  path.closePath();
  return path;
}

function oval(x: number, y: number, width: number, height = width): Path2D {
  const path = new Path2D();
  path.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
  return path;
}

/** Fills what is inside the path, but outside the same path moved a little: an edge with a hard border. */
function rim(context: Context, path: Path2D, shift: number, color: string): void {
  const outside = new Path2D();
  outside.rect(-300, -300, 600, 600);
  outside.addPath(path, new DOMMatrix([1, 0, 0, 1, shift * sun, shift * sun]));
  context.fillStyle = color;
  context.fill(outside, 'evenodd');
}

/** An armor plate: one color, a light edge, a shadow edge and an outline. */
function armor(context: Context, path: Path2D, color: string, depth = 1.6, line = 1.1): void {
  context.save();
  context.clip(path);
  context.fillStyle = color;
  context.fillRect(-300, -300, 600, 600);
  rim(context, path, -depth, shade(color, -0.42));
  rim(context, path, depth * 0.5, shade(color, 0.5));
  context.restore();
  context.strokeStyle = INK;
  context.lineWidth = line;
  context.lineJoin = 'round';
  context.stroke(path);
}

const plate = (context: Context, points: Points, color: string, depth?: number, line?: number): void => armor(context, shape(both(points)), color, depth, line);

/** The same plate on the left and the right. */
function pair(context: Context, points: Points, color: string, depth?: number, line?: number): void {
  armor(context, shape(mirror(points)), color, depth, line);
  armor(context, shape(points), color, depth, line);
}

/** Paint on a plate, left and right, without an edge. */
function paint(context: Context, points: Points, color: string): void {
  context.fillStyle = color;
  context.fill(shape(mirror(points)));
  context.fill(shape(points));
}

/** Panel lines, left and right; each one goes through all its points. */
function panels(context: Context, lines: readonly Points[], width = 0.55): void {
  context.lineWidth = width;
  context.lineJoin = 'miter';
  context.strokeStyle = 'rgb(10 12 30 / 0.7)';
  context.beginPath();
  for (const line of lines) {
    for (const points of [line, mirror(line)]) points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  }
  context.stroke();
}

/** The treads of a track or a wheel, left and right; they move forward with part, from 0 to 1. */
function treads(context: Context, points: Points, [from, to]: readonly [number, number], gap: number, color: string, part: number): void {
  const ys = points.map(([, y]) => y);
  const top = Math.min(...ys);
  const clip = shape(points);
  clip.addPath(shape(mirror(points)));
  context.save();
  context.clip(clip);
  context.strokeStyle = color;
  context.lineWidth = 1;
  context.beginPath();
  for (let y = top + gap * (1 - part); y < Math.max(...ys); y += gap) {
    for (const side of [-1, 1]) {
      context.moveTo(side * from, y);
      context.lineTo(side * to, y);
    }
  }
  context.stroke();
  context.restore();
}

/** Something that gives light itself. */
function shine(context: Context, path: Path2D, color: string, size: number): void {
  context.save();
  context.shadowColor = color;
  // A blur is in dots and not in units.
  context.shadowBlur = size * Math.hypot(context.getTransform().a, context.getTransform().b);
  context.fillStyle = color;
  context.fill(path);
  context.restore();
}

/** Slots with a hot glow inside, left and right. */
function vents(context: Context, x: number, y: number, width: number, height: number, color: string, count = 3): void {
  for (const side of [-1, 1]) {
    context.fillStyle = INK;
    context.fillRect(side * x - width / 2 - 0.7, y - 0.7, width + 1.4, height + 1.4);
    const step = height / count;
    for (let i = 0; i < count; i++) {
      context.fillStyle = color;
      context.fillRect(side * x - width / 2, y + i * step + step * 0.15, width, step * 0.7);
      context.fillStyle = shade(color, 0.6);
      context.fillRect(side * x - width / 4, y + i * step + step * 0.3, width / 2, step * 0.35);
    }
  }
}

/** A window with a hard reflection across it. */
function canopy(context: Context, points: Points, color: string, dark = shade(color, -0.55)): void {
  const path = shape(both(points));
  const ys = points.map(([, y]) => y);
  const top = Math.min(...ys);
  const height = Math.max(...ys) - top;
  context.save();
  context.clip(path);
  context.fillStyle = dark;
  context.fillRect(-300, -300, 600, 600);
  if (sun < 0) {
    // The reflection stays on the side of the light.
    context.translate(0, top * 2 + height);
    context.rotate(Math.PI);
  }
  context.fillStyle = color;
  context.fill(shape([[-30, top - 30], [30, top - 30], [30, top + height * 0.3], [-30, top + height * 0.75]]));
  context.fillStyle = 'rgb(255 255 255 / 0.9)';
  context.fill(shape([[-30, top + height * 0.34], [30, top - height * 0.02], [30, top + height * 0.12], [-30, top + height * 0.5]]));
  context.restore();
  context.strokeStyle = INK;
  context.lineWidth = 1;
  context.stroke(path);
}

/** A cockpit window of black glass, along the middle. */
function cockpit(context: Context, top: number, bottom: number, width: number): void {
  const height = bottom - top;
  canopy(context, [[0, top], [width * 0.55, top + height * 0.14], [width, top + height * 0.55], [width * 0.6, bottom], [0, bottom]], '#3d4a68', '#07080d');
}

/** Guns left and right, with a ring at the muzzle. */
function guns(context: Context, x: number, top: number, bottom: number, width: number, color = STEEL): void {
  pair(context, [[x - width, top], [x + width, top], [x + width, bottom], [x - width, bottom]], color, width * 0.8, 0.9);
  pair(context, [[x - width * 1.5, top], [x + width * 1.5, top], [x + width * 1.5, top + width * 2.4], [x - width * 1.5, top + width * 2.4]], DARK, width * 0.6, 0.8);
}

/** Engines left and right, with a wide nozzle that glows inside. */
function boosters(context: Context, x: number, top: number, bottom: number, width: number, color: string, heat: string): void {
  pair(context, [[x - width * 0.7, top], [x + width * 0.7, top], [x + width * 0.75, bottom - width], [x + width, bottom], [x - width, bottom], [x - width * 0.75, bottom - width]], color, width * 0.45);
  for (const side of [-1, 1]) {
    context.fillStyle = INK;
    context.fill(oval(side * x, bottom, width * 0.95, width * 0.42));
    shine(context, oval(side * x, bottom, width * 0.62, width * 0.24), heat, width * 0.5);
  }
}

// ---- The player ----

/** Every step of firepower gives the ship more wings and guns. */
const drawShip = (power: number) => (context: Context): void => {
  const blue = '#2b57d6';
  if (power >= 5) {
    // Long blades along both sides.
    pair(context, [[27, -24], [30, -8], [33.5, 12], [33, 34], [28, 24], [25, 8]], blue);
    paint(context, [[27.4, -18], [29.2, -7], [29.4, 4], [26.6, 4]], GOLD);
    panels(context, [[[29.5, 6], [30, 24]]]);
  }
  if (power >= 3) {
    pair(context, [[4, 10], [13, 19], [15, 31], [10.5, 29], [4, 21]], RED);
    panels(context, [[[7, 14], [11, 26]]]);
  }
  boosters(context, 8.5, 6, 24, 3.7, DARK, '#7fe3ff');
  if (power >= 2) guns(context, power >= 3 ? 21 : 16.5, power >= 3 ? -13 : -9, 10, 1.3);
  if (power >= 3) {
    pair(context, [[4, -7], [14, -2], [25, 9], [29, 25], [20, 18], [8, 16]], WHITE);
    pair(context, [[19, 3.4], [25, 9], [29, 25], [22.5, 19.9]], blue);
    paint(context, [[14, 1], [16.5, 2.6], [18, 15.8], [15.5, 15.6]], RED);
    panels(context, [[[10, -3.5], [11.5, 7], [9.5, 15]], [[11.5, 7], [14.6, 7.5]]]);
  } else {
    pair(context, [[4, -4], [12, 1], [22, 10], [24, 20], [15, 16], [6, 16]], WHITE);
    pair(context, [[17, 5.5], [22, 10], [24, 20], [18.5, 17.5]], blue);
    paint(context, [[12.6, 3], [14.8, 4.8], [15.2, 14.8], [13, 14.8]], RED);
    panels(context, [[[9, 0], [10, 8], [8, 15]]]);
  }
  if (power >= 4) {
    // Cannons on the shoulders.
    guns(context, 11, -29, -2, 1.7, '#a9b3c6');
    pair(context, [[8.6, -11], [13.4, -11], [14.6, -3], [13.4, 7], [8.6, 7]], blue);
    vents(context, 11.4, 0, 2.6, 4, '#ffa22b', 2);
  }
  plate(context, [[0, -34], [2, -28], [3.4, -16], [6, -11], [7.6, -1], [6.6, 13], [4, 20], [0, 22]], WHITE);
  plate(context, [[0, -34], [2, -28], [2.6, -23.5], [0, -21.5]], RED, 1);
  pair(context, [[3.6, -5], [8.2, -8], [10, 2], [8, 11], [4, 8]], blue, 1.3);
  vents(context, 6.3, 1.5, 2.6, 4.4, '#ffb52b', 2);
  canopy(context, [[0, -19], [2.3, -14], [2.6, -6], [0, -3]], '#35d6c8');
  plate(context, [[0, 5], [2.6, 7], [2, 14], [0, 17]], RED, 0.9);
};

// ---- Earth ----

function drawFighter(context: Context): void {
  boosters(context, 5.5, 4, 15, 2.5, DARK, '#ffb04a');
  pair(context, [[3, -3], [11, 0], [17, -12], [20.5, -1], [19.5, 9], [14, 15], [6, 10]], '#c62334');
  pair(context, [[17, -12], [20.5, -1], [19.9, 5], [16, 1], [15.2, -7.5]], '#2f3346', 1.2);
  paint(context, [[11.2, 1], [13.4, -2.4], [15.6, 12], [13.4, 13.6]], WHITE);
  panels(context, [[[8, -0.5], [9, 11]]]);
  plate(context, [[0, -19], [2, -14], [5, -7], [6, 3], [4, 12], [0, 15]], '#e04a4a');
  plate(context, [[0, 3], [3, 5], [2.4, 12], [0, 14]], '#2f3346', 0.9);
  cockpit(context, -10, -1, 2.6);
}

function drawGunship(context: Context): void {
  const violet = '#6d4fb3';
  pair(context, [[4, -7], [14, -6], [18, 0], [14, 7], [4, 9]], '#3a3560');
  for (const side of [-1, 1]) {
    // The ring of a rotor; the blades turn, so they are drawn separately.
    const ring = new Path2D();
    ring.arc(side * 20, 0, 12, 0, Math.PI * 2);
    ring.arc(side * 20, 0, 9, 0, Math.PI * 2, true);
    context.fillStyle = 'rgb(14 18 24 / 0.8)';
    context.fill(oval(side * 20, 0, 9.5));
    context.fillStyle = violet;
    context.fill(ring);
    context.save();
    context.clip(ring);
    rim(context, oval(side * 20, 0, 12), -1.6, shade(violet, -0.42));
    rim(context, oval(side * 20, 0, 12), 0.8, shade(violet, 0.5));
    context.restore();
    context.strokeStyle = INK;
    context.lineWidth = 1;
    context.stroke(oval(side * 20, 0, 12));
    context.stroke(oval(side * 20, 0, 9));
  }
  pair(context, [[26, -11], [31, -6], [31, 6], [26, 11], [28, 0]], '#e0872a', 1);
  guns(context, 6.4, -24, -6, 1.5);
  plate(context, [[0, 12], [8, 18], [10, 24], [0, 22]], '#3a3560');
  plate(context, [[0, -20], [5, -17], [9, -6], [8.6, 7], [5, 16], [0, 21]], violet);
  pair(context, [[4.6, -5], [10, -8], [11.4, 1], [8.6, 7], [5, 5]], '#a98ae6', 1.2);
  cockpit(context, -16, -5, 3.4);
  vents(context, 2.6, 9, 2.4, 5, '#ffa22b');
  panels(context, [[[0, -5], [4.6, -3]], [[0, 5], [5, 5]]]);
}

function drawRotor(context: Context): void {
  // A faint disc for the blur of the blades.
  context.fillStyle = 'rgb(190 215 225 / 0.16)';
  context.fill(oval(0, 0, 9));
  for (let blade = 0; blade < 3; blade++) {
    context.save();
    context.rotate((blade * Math.PI * 2) / 3);
    context.fillStyle = 'rgb(205 220 225 / 0.28)';
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, 9, -0.55, 0);
    context.fill();
    context.fillStyle = '#e6edf2';
    context.fillRect(0, -1, 9, 2);
    context.restore();
  }
  armor(context, oval(0, 0, 2.4), '#e0872a', 0.8, 0.8);
}

function drawBomber(context: Context): void {
  const navy = '#2c4378';
  boosters(context, 21, -6, 14, 5, DARK, '#ffb04a');
  boosters(context, 35, 0, 15, 4.5, DARK, '#ffb04a');
  pair(context, [[6, -18], [16, -22], [32, -12], [54, 0], [61, 11], [60, 27], [47, 15], [40, 11], [14, 9], [6, 14]], navy, 2);
  pair(context, [[50, -2.2], [54, 0], [61, 11], [60, 27], [53, 20]], RED);
  paint(context, [[13, -19], [17, -20.5], [18, -7], [30, 1], [44, 5], [45, 10], [28, 7], [13, -3]], WHITE);
  panels(context, [[[13, -19], [13, -3], [28, 7], [45, 10]], [[17, -20.5], [18, -7], [30, 1], [44, 5]], [[24, -16], [25, -5]], [[36, -9], [37, 0]], [[45, -4], [47, 13]]]);
  vents(context, 31.5, -6.5, 5, 5, '#ffb52b');
  guns(context, 9.5, -29, -12, 1.5);
  plate(context, [[0, -31], [4, -27], [7, -14], [10, -6], [9.4, 9], [6, 20], [0, 26]], '#4a66a6', 2);
  plate(context, [[0, 4], [4, 7], [3.4, 18], [0, 22]], DARK, 1.2);
  cockpit(context, -26, -12, 3.4);
  panels(context, [[[4, 7], [9.4, 6]], [[3.8, 13], [8.2, 13]]]);
}

function drawTank(context: Context, part: number): void {
  const track: Points = [[8, -20], [14, -20], [16, -16], [16, 16], [14, 20], [8, 20]];
  pair(context, track, '#2c3040', 1.4);
  treads(context, track, [11, 15], 4, '#6a7188', part);
  plate(context, [[0, -19], [6, -21], [10.5, -14], [10.5, 14], [7, 19], [0, 18]], '#c79a4b');
  pair(context, [[6, -21], [12, -19], [14, -10], [10.5, -7], [7, -13]], '#8c3b34', 1.2);
  panels(context, [[[0, -12], [7, -12]], [[0, 11], [10, 11]]]);
  vents(context, 5, 12.6, 4.6, 3.8, '#ffa22b', 2);
}

// ---- Ocean ----

function drawManta(context: Context): void {
  const teal = '#1aa39a';
  // A tail of loose links.
  for (const [y, size] of [[20, 1.2], [17, 1.7], [13.5, 2.3]] as const) plate(context, [[0, y - 2], [size, y - 1], [size, y + 1], [0, y + 2.4]], '#56617c', 0.7, 0.8);
  pair(context, [[3, -9], [9, -11], [17, -3], [22.5, 7], [20, 12], [14, 7], [9, 10], [3, 9]], teal);
  pair(context, [[15, -5], [17, -3], [22.5, 7], [20, 12], [17, 6]], '#ff8a2b', 1);
  paint(context, [[8, -8], [10, -8], [13, 5], [10.6, 7]], '#9ff3e4');
  panels(context, [[[6, -9], [7, 9]]]);
  pair(context, [[2, -12], [5, -19], [7, -18], [6.6, -9], [3, -7]], WHITE, 1);
  plate(context, [[0, -14], [3.4, -11], [5.6, -3], [4.4, 8], [0, 12]], '#3fd0c0');
  plate(context, [[0, 0], [2.2, 2], [1.8, 8], [0, 10]], '#174b66', 0.8);
  cockpit(context, -11, -1.5, 2.6);
}

function drawDiver(context: Context): void {
  // The claws paddle, so they are drawn separately.
  boosters(context, 8.5, 8, 20, 3.8, DARK, '#8ff0ff');
  plate(context, [[0, -18], [7, -16], [13, -9], [15.5, 1], [13, 11], [7, 16], [0, 17]], '#3a6fb0', 2.2);
  pair(context, [[8, -14.5], [13, -9], [15.5, 1], [14, 7], [10, 1]], '#6aa5dc', 1.2);
  cockpit(context, -14, -1, 4.2);
  plate(context, [[0, 1], [5, 3], [4, 11], [0, 13]], '#ff8a2b', 1.2);
  vents(context, 9, 5.5, 3, 5, '#7ff0ff');
  panels(context, [[[0, -14], [5.6, -12]], [[2, 7], [0, 7]]]);
}

/** One arm with a claw, with its hinge in the middle. */
function drawFin(context: Context): void {
  armor(context, shape([[-2, -4], [7, -8], [10, -3], [1, 4]]), '#3a6fb0', 1.1);
  armor(context, shape([[7, -9.5], [13, -14], [19.5, -12.5], [14, -9], [20, -5.5], [14, -4.5], [15.5, 1], [9, -2]]), '#ff8a2b', 1.1);
  armor(context, oval(1, -1, 2.3), STEEL, 0.8, 0.8);
}

function drawCatamaran(context: Context): void {
  const blue = '#2f6fa8';
  plate(context, [[0, -12], [18, -9], [31, -12], [31, 12], [18, 9], [0, 14]], '#27405f', 2);
  vents(context, 19, -4, 7, 7, '#7ff0ff');
  pair(context, [[46, 8], [58, 14], [61.5, 30], [52, 27], [44, 22]], '#ff8a2b');
  boosters(context, 40, 18, 29, 7, DARK, '#8ff0ff');
  pair(context, [[40, -33], [46, -24], [51, -6], [50, 14], [46, 23], [34, 23], [30, 14], [29, -6], [34, -24]], blue, 2.4);
  pair(context, [[40, -33], [46, -24], [47.4, -19], [40, -15], [32.6, -19], [34, -24]], WHITE, 1.4);
  pair(context, [[40, -10], [45, -6], [44, 12], [40, 16], [36, 12], [35, -6]], '#62a8d6', 1.5);
  paint(context, [[35.8, -1], [44.6, -1], [44.4, 2.5], [35.6, 2.5]], RED);
  panels(context, [[[46, -6], [50.5, -4]], [[35, -6], [29.5, -4]], [[44, 12], [47, 20]], [[36, 12], [33, 20]]]);
  guns(context, 7.5, -25, -6, 1.5);
  plate(context, [[0, -24], [5, -18], [10, -5], [10, 8], [6, 19], [0, 23]], '#4c93c6', 2);
  cockpit(context, -19, -3, 3.8);
  plate(context, [[0, 1], [4, 4], [3, 14], [0, 17]], '#ff8a2b', 1.2);
}

function drawBoat(context: Context): void {
  plate(context, [[0, -26], [4, -18], [8, -7], [10, 4], [9, 20], [0, 22]], '#77839c', 1.8);
  plate(context, [[0, -26], [4, -18], [5.6, -13.6], [0, -11]], RED, 1.1);
  plate(context, [[0, -8], [5, -5], [6.6, 4], [6, 17], [0, 18]], '#c9d2e0', 1.3);
  panels(context, [[[0, 10], [6, 10]]]);
  vents(context, 3, 12, 2.8, 4, '#ffa22b', 2);
}

function drawTurret(context: Context): void {
  guns(context, 2.6, -18, -3, 1.2);
  plate(context, [[0, -7], [5, -6], [7.4, 0], [5, 6], [0, 7]], '#a23d3a', 1.6);
  // A hatch, a little to the back.
  armor(context, oval(0, 1.4, 3), '#a23d3a', 0.9, 0.7);
}

// ---- Desert ----

/** Points turned around the middle, so the light still comes from the right side. */
const turned = (points: Points, angle: number): Points =>
  points.map(([x, y]) => [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)] as const);

function drawScarab(context: Context): void {
  const teal = '#149a98';
  for (const [x, y, endX, endY] of [[9, -5, 17, -11], [11, 3, 19, 2], [10, 11, 17, 16]] as const) {
    pair(context, [[x, y - 1.4], [endX, endY - 1.1], [endX + 1.6, endY], [endX, endY + 1.3], [x, y + 1.6]], '#3a4157', 0.7, 0.8);
  }
  pair(context, [[2.4, -13], [4, -20], [7.6, -19], [6, -15.5], [7, -12]], STEEL, 0.9, 0.9);
  plate(context, [[0, -6], [8, -5], [12.5, 2], [11, 12], [5, 18], [0, 19]], '#12505f', 1.6);
  pair(context, [[0.7, -4], [7.6, -4.4], [12.5, 2.6], [11, 12], [5, 18], [0.7, 17]], teal, 1.7);
  paint(context, [[4, -2], [7, -2.4], [9.6, 3], [8.6, 10], [6.4, 11.6], [7.4, 4]], '#8ff0dd');
  plate(context, [[0, -15], [5, -13.5], [8.6, -8], [7.6, -3.6], [0, -2.4]], '#0f6f78', 1.3);
  cockpit(context, -13, -4.4, 2.6);
}

/** See-through, and always moving. */
function drawWing(context: Context): void {
  const path = shape([[0, -1.4], [12, -5], [25, -4.4], [28, 0], [22, 3.6], [8, 3]]);
  context.fillStyle = 'rgb(225 246 255 / 0.55)';
  context.fill(path);
  context.strokeStyle = 'rgb(24 32 62 / 0.75)';
  context.lineWidth = 0.9;
  context.stroke(path);
  context.lineWidth = 0.5;
  context.stroke(new Path2D('M1 0H27M9-4 13 3M17-4.6 20 3.400'));
}

function drawDragonfly(context: Context): void {
  const navy = '#33406e';
  const orange = '#ee7430';
  for (const [y, width] of [[25, 2.6], [19.5, 3.2], [14, 3.9]] as const) plate(context, [[0, y - 3.6], [width, y - 2.6], [width, y + 2.4], [0, y + 3.6]], y > 20 ? orange : navy, 1, 0.9);
  guns(context, 6, -23, -6, 1.3);
  plate(context, [[0, -21], [5, -18], [8, -9], [7.6, 3], [4, 11], [0, 13]], navy);
  pair(context, [[5, -9], [11, -8], [13, -1], [10, 6], [5, 5]], orange, 1.4);
  panels(context, [[[0, 2], [5, 1]], [[8.6, -7], [9, 5]]]);
  vents(context, 2.4, 4.6, 2.2, 4.4, '#7ff0ff', 2);
  cockpit(context, -18, -5, 3.8);
}

function drawScorpion(context: Context): void {
  const maroon = '#8d2c40';
  const rust = '#d4593a';
  boosters(context, 15, 8, 26, 5, DARK, '#ffb04a');
  // Legs, arms and open claws.
  for (const [y, end] of [[-4, -2], [6, 10], [15, 22]] as const) {
    pair(context, [[16, y - 3], [32, end - 5], [46, end + 3], [47, end + 6], [31, end], [16, y + 3]], '#4a3350', 1.2, 1);
  }
  pair(context, [[14, -14], [30, -19], [40, -14], [37, -6], [18, -3]], maroon, 1.8);
  pair(context, [[36, -18], [39, -34], [46, -36], [45.5, -24], [49, -21], [51, -36], [58, -30], [60.5, -16], [54, -5], [42, -3], [35, -9]], rust, 2);
  panels(context, [[[41, -12], [55, -14]], [[26, -18], [28, -5]]]);
  plate(context, [[0, -25], [10, -22], [20, -11], [22, 4], [17, 17], [9, 25], [0, 27]], maroon, 2.4);
  plate(context, [[0, -12], [13, -9], [15, -2], [0, 1]], rust, 1.5);
  plate(context, [[0, 1], [14, -1], [14, 8], [0, 11]], '#b0443b', 1.5);
  plate(context, [[0, 11], [12, 8], [9, 18], [0, 21]], '#8d2c40', 1.5);
  vents(context, 17.4, -1, 3, 8, '#ffa22b');
  cockpit(context, -22.5, -11, 4.4);
}

const drawTail = (context: Context): void => armor(context, oval(0, 0, 8, 7), '#a63a42', 1.8, 1.2);
const drawSting = (context: Context): void => plate(context, [[0, -12], [3, -5], [6, 1], [4.6, 7], [0, 9]], '#4a3350', 1.4, 1.1);

function drawRover(context: Context, part: number): void {
  for (const y of [-15, 0, 15]) {
    const wheel: Points = [[9, y - 5.4], [15, y - 5.4], [16.4, y - 3.6], [16.4, y + 3.6], [15, y + 5.4], [9, y + 5.4]];
    pair(context, wheel, '#2c3040', 1.2);
    treads(context, wheel, [11.5, 15.6], 3.6, '#6a7188', part);
  }
  plate(context, [[0, -23], [6, -21], [10.5, -12], [11, 13], [7.6, 22], [0, 23]], '#54709e', 1.9);
  plate(context, [[0, -23], [6, -21], [8.6, -15.6], [0, -13]], '#e9eef7', 1.1);
  panels(context, [[[0, 11], [11, 11]], [[7, -12], [7.4, 11]]]);
  vents(context, 4.4, 13.4, 3.6, 4.6, '#ffa22b', 2);
}

// ---- Arctic ----

function drawPenguin(context: Context): void {
  const orange = '#f0742e';
  pair(context, [[2, 14], [6, 14], [9, 21], [3.4, 19.6]], orange, 1, 0.9);
  plate(context, [[0, -14], [5, -12], [9, -3], [9.6, 5], [7, 14], [3, 18], [0, 19]], '#2d3c72', 1.8);
  paint(context, [[6.4, -5.6], [8, -1.6], [8.2, 5], [6, 11.6], [5.6, 3]], WHITE);
  boosters(context, 3.6, 3, 15, 2.5, STEEL, '#7fe3ff');
  plate(context, [[0, -25.5], [2, -20], [0, -17]], orange, 0.9, 0.9);
  plate(context, [[0, -21], [4, -19.6], [6.4, -14], [5, -8], [0, -6.4]], '#1c2544', 1.3);
  paint(context, [[4.6, -16], [5.8, -13.6], [4.8, -10], [3.7, -11]], orange);
  cockpit(context, -18.5, -8.5, 2.5);
}

const drawFlipper = (context: Context): void => armor(context, shape([[-2, -3.4], [8, -4.4], [16, -1], [19.4, 4], [12, 4.6], [-2, 3.4]]), '#2d3c72', 1.3, 1);

/** The six arms of a snow crystal, which turn around the middle. */
function drawFlake(context: Context): void {
  const indigo = '#4a4fc0';
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3;
    for (const side of [-1, 1]) {
      armor(context, shape(turned([[side * 1, -14], [side * 8.5, -23.5], [side * 11, -21], [side * 1, -9]], angle)), '#7f8cf0', 0.9, 0.9);
      armor(context, shape(turned([[side * 1, -24], [side * 5.5, -30], [side * 7.4, -28], [side * 1, -19.5]], angle)), '#7f8cf0', 0.8, 0.9);
    }
    armor(context, shape(turned([[-2.4, -4], [2.4, -4], [2.2, -29], [0, -34], [-2.2, -29]], angle)), indigo, 1.2, 1);
  }
}

function drawFlakeHull(context: Context): void {
  const orange = '#e8682f';
  guns(context, 6, -21, -4, 1.3);
  plate(context, [[0, -17], [6, -14], [12, -6], [12, 6], [6, 13], [0, 15]], '#333a63', 1.8);
  plate(context, [[0, -17], [5, -13], [8, -4], [7.4, 6], [0, 10]], orange, 1.6);
  vents(context, 9.7, -2, 2, 5, '#7ff0ff', 2);
  panels(context, [[[0, 2], [7.6, 2]], [[4, 9], [5, 13]]]);
  cockpit(context, -13.5, -1, 3.4);
}

function drawMammoth(context: Context): void {
  const fur = '#7b3d3a';
  const light = '#b25b45';
  const ivory = '#f4ead6';
  boosters(context, 17, 18, 40, 5.5, DARK, '#ffb04a');
  // Feet beside the body.
  for (const y of [2, 21]) pair(context, [[24, y - 6], [36, y - 5], [41, y], [39, y + 7], [25, y + 6]], '#4b2c3a', 1.6);
  plate(context, [[0, -12], [18, -14], [29, -4], [32, 12], [26, 28], [12, 35], [0, 36]], fur, 2.6);
  plate(context, [[0, 2], [15, 1], [20, 11], [0, 16]], light, 1.6);
  plate(context, [[0, 14], [17, 11], [16, 21], [0, 26]], '#96493f', 1.6);
  plate(context, [[0, 24], [13, 21], [8, 31], [0, 33]], fur, 1.6);
  vents(context, 25, 6, 4, 9, '#ffa22b');
  // Ears, tusks and the head between them.
  pair(context, [[12, -24], [27, -33], [46, -27], [55, -11], [48, 2], [34, 1], [18, -8]], light, 2.4);
  paint(context, [[24, -25], [38, -23], [46, -11], [41, -4], [30, -8]], '#7b3d3a');
  panels(context, [[[46, -27], [42, -17]], [[55, -11], [45, -10]]]);
  pair(context, [[7, -33], [13, -36], [22, -43], [24, -52], [19, -61], [31, -54], [32, -41], [24, -31], [13, -25]], ivory, 2.2, 1.2);
  plate(context, [[0, -38], [8, -36], [16, -27], [18, -14], [10, -3], [0, 0]], '#96493f', 2.2);
  plate(context, [[0, -12], [9, -13], [11, -8], [6, -3], [0, -2]], light, 1.2);
  cockpit(context, -33, -15, 4.6);
}

const drawTrunk = (context: Context): void => armor(context, oval(0, 0, 6.4, 5.4), '#b25b45', 1.5, 1.1);

function drawSnowcat(context: Context, part: number): void {
  const track: Points = [[7, -19], [15, -19], [17, -16], [17, 17], [15, 20], [7, 20]];
  pair(context, track, '#272c42', 1.4);
  treads(context, track, [11.5, 16], 3.6, '#717a98', part);
  // The snow plow.
  plate(context, [[0, -27], [10, -26], [18, -22], [17, -18.5], [9, -21], [0, -22]], STEEL, 1.3);
  plate(context, [[0, -21], [7, -20], [10.5, -13], [10.5, 15], [7, 21], [0, 22]], '#e8682f', 1.9);
  paint(context, [[6.8, -18], [9, -14], [9, 14], [6.8, 18]], WHITE);
  panels(context, [[[0, -11], [10, -11]], [[0, 12], [10, 12]]]);
  vents(context, 4, 14, 3.4, 4.4, '#ffa22b', 2);
}

// ---- Volcano ----

function drawBat(context: Context): void {
  const red = '#e4553a';
  boosters(context, 3.2, 4, 15, 2.2, DARK, '#ffb04a');
  pair(context, [[3, -6], [9, -13], [18, -12], [23, -1], [20.5, 9], [16.6, 4.6], [13.4, 12], [9.4, 6.4], [4, 10]], red, 1.5);
  paint(context, [[6, -5], [10, -9], [14.4, 7.4], [13, 9], [9.8, 4.6]], '#a82c36');
  panels(context, [[[9, -12], [13.4, 11]], [[9, -12], [20.5, 8]]], 0.8);
  pair(context, [[1.4, -13], [3.4, -20], [6, -13], [4.6, -9]], '#a82c36', 0.9, 0.9);
  plate(context, [[0, -16], [3.6, -13], [5.4, -4], [4, 8], [0, 12]], '#f0dfc4', 1.5);
  plate(context, [[0, 1], [2.4, 2], [1.8, 8], [0, 10]], '#a82c36', 0.8, 0.8);
  cockpit(context, -12, -2, 2.6);
}

function drawPhoenix(context: Context): void {
  const teal = '#1a9fa6';
  // Long feathers behind it.
  for (const [x, length, color] of [[7, 21, '#ee7430'], [3.4, 27, '#f5a03c']] as const) pair(context, [[x - 2.6, 7], [x + 1.4, 7], [x + 3.4, length - 5], [x + 1, length], [x - 1.6, length - 5]], color, 1.1, 0.9);
  guns(context, 5.6, -21, -5, 1.3);
  plate(context, [[0, -18], [5.4, -14], [9, -4], [7.4, 8], [3.6, 14], [0, 16]], teal, 1.8);
  pair(context, [[4.4, -6], [9, -7], [11.6, 0], [8.6, 8], [4.6, 5]], WHITE, 1.3);
  plate(context, [[0, -25], [2.4, -19], [0, -15]], '#ee7430', 0.8, 0.9);
  vents(context, 2.2, 6, 2, 4.6, '#ffa22b', 2);
  cockpit(context, -15.5, -4, 3.4);
}

/** A wing of loose feathers, with its hinge in the middle. */
function drawFeathers(context: Context): void {
  for (let i = 0; i < 5; i++) {
    const angle = -1.05 + i * 0.3;
    const length = 21 + i * 3.6;
    armor(context, shape(turned([[2, -3.2], [length * 0.7, -4], [length, 0], [length * 0.7, 3.4], [2, 3]], angle)), i % 2 ? '#23b3b0' : '#1a9fa6', 1.2, 0.9);
    armor(context, shape(turned([[length * 0.7, -4], [length, 0], [length * 0.7, 3.4], [length * 0.62, 0]], angle)), '#ee7430', 0.9, 0.8);
  }
  armor(context, shape([[-3, -4], [10, -6], [21, -1], [20, 4], [6, 5], [-3, 4]]), WHITE, 1.3, 1);
}

function drawTurtle(context: Context): void {
  const blue = '#3d64a6';
  const light = '#6c98d2';
  boosters(context, 13, 24, 42, 5.4, DARK, '#ffb04a');
  // The head comes out of the shell.
  plate(context, [[0, -50], [7, -47], [11, -37], [9, -24], [0, -22]], '#d8b27a', 2, 1.2);
  plate(context, [[0, -50], [7, -47], [8.6, -43], [0, -41]], '#a8743f', 1.1, 0.9);
  cockpit(context, -43, -28, 4.2);
  // Glowing seams between the plates of the shell.
  plate(context, [[0, -31], [18, -29], [37, -17], [46, 0], [39, 19], [22, 30], [0, 33]], '#ff8f2e', 1.4, 1.4);
  pair(context, [[1.4, -28.6], [17, -26.6], [27.6, -19], [15, -11.6], [1.4, -18.4]], blue, 1.9, 1);
  pair(context, [[29.6, -18], [36, -14.6], [43.6, 0], [37, 16.8], [32, 11], [16.8, 8], [16.8, -9.4]], light, 2, 1);
  pair(context, [[1.4, 18], [15, 10.6], [30, 13.4], [35, 19], [21.4, 27.6], [1.4, 30.4]], blue, 1.9, 1);
  plate(context, [[0, -16], [13.6, -9], [13.6, 8.4], [0, 15.6]], light, 2.2, 1);
  plate(context, [[0, -8], [6.4, -4.4], [6.4, 4], [0, 7.6]], blue, 1.3, 0.9);
  panels(context, [[[27, -14], [30, 9]], [[16, -25], [13, -13]], [[18, 27], [16, 12]]]);
}

const drawPaddle = (context: Context): void => {
  armor(context, shape([[-5, -6], [12, -9], [27, -4], [32, 4], [24, 8], [8, 8], [-5, 6]]), '#d8b27a', 1.9, 1.1);
  armor(context, shape([[17, -7.4], [27, -4], [32, 4], [24, 8], [19, 3]]), '#a8743f', 1.2, 0.9);
};

function drawDriller(context: Context, part: number): void {
  const ochre = '#e2a233';
  const track: Points = [[7, -17], [15, -17], [17, -14], [17, 18], [15, 21], [7, 21]];
  pair(context, track, '#272c42', 1.4);
  treads(context, track, [11.5, 16], 3.6, '#717a98', part);
  plate(context, [[0, -21], [9, -20], [11, -13], [11, 15], [7, 22], [0, 23]], ochre, 1.9);
  plate(context, [[0, -21], [9, -20], [10.4, -15], [0, -14]], DARK, 1.1);
  // Warning stripes.
  for (const x of [-7, -2, 3]) {
    context.fillStyle = '#272c42';
    context.fill(shape([[x, 15], [x + 2.4, 15], [x + 4.6, 11], [x + 2.2, 11]]));
  }
  panels(context, [[[0, 10.4], [11, 10.4]], [[0, 15.6], [10.6, 15.6]]]);
  vents(context, 4, 17, 3, 3.4, '#ffa22b', 2);
}

/** The grooves move a little in every step, so the drill seems to turn. */
const drawDrill = (part: number) => (context: Context): void => {
  const cone = shape(both([[0, -13], [3.4, -4], [7, 7], [0, 9]]));
  armor(context, cone, '#aeb8cc', 1.4, 1.1);
  context.save();
  context.clip(cone);
  context.strokeStyle = '#4c5670';
  context.lineWidth = 1.7;
  for (let i = -2; i < 5; i++) {
    context.beginPath();
    context.moveTo(-8, (i + part) * 5.4 + 3);
    context.lineTo(8, (i + part) * 5.4 - 3);
    context.stroke();
  }
  context.restore();
  context.strokeStyle = INK;
  context.stroke(cone);
};

/** A burning rock. */
function drawMeteor(context: Context): void {
  const edge = [[-4, -17], [9, -15], [16, -4], [14, 9], [4, 17], [-9, 14], [-17, 4], [-14, -9]] as const;
  armor(context, shape(edge), '#6a4a58', 3.4, 1.4);
  context.strokeStyle = '#ffb04a';
  context.lineWidth = 2;
  context.lineCap = 'round';
  context.stroke(new Path2D('M-11-8-4-3-7 6-2 11M-4-3 4-6 10-1M4-6 3-12'));
}

// ---- Orbit ----

const GRAPHITE = '#454b68';
const LIME = '#86c53c';
const VIOLET = '#7a52c4';

function drawDart(context: Context): void {
  boosters(context, 4.4, 4, 15, 2.6, DARK, '#7fe3ff');
  // Wings that point forward.
  pair(context, [[3, 1], [12, 0], [18, -15], [21.5, -20], [22, -2], [16, 11], [5, 12]], GRAPHITE, 1.6);
  pair(context, [[15.4, -8], [18, -15], [21.5, -20], [22, -2], [18.4, 5.6]], LIME, 1.3, 0.9);
  panels(context, [[[9, 1], [11, 11]]]);
  plate(context, [[0, -22], [2.4, -16], [5, -6], [5.6, 6], [3, 13], [0, 15]], LIME, 1.6);
  plate(context, [[0, 3], [3, 4], [2.4, 11], [0, 13]], GRAPHITE, 0.9, 0.9);
  cockpit(context, -13, -2, 2.6);
}

function drawProbe(context: Context): void {
  guns(context, 6.4, -20, -6, 1.4);
  plate(context, [[0, -17], [7, -14], [12, -6], [12, 7], [7, 14], [0, 16]], VIOLET, 2);
  pair(context, [[7, -13.6], [12, -6], [12, 7], [8.6, 11.4], [7.4, 0]], '#b296ea', 1.2, 0.9);
  // A dish at the back.
  armor(context, oval(0, 12, 7.4, 4.4), WHITE, 1.4, 1);
  armor(context, oval(0, 12, 2, 1.5), LIME, 0.5, 0.7);
  vents(context, 4, 2, 2.6, 4.4, '#7ff0ff', 2);
  cockpit(context, -14, -2, 3.8);
}

/** A solar panel, from its hinge at the left. */
function drawPanel(context: Context): void {
  context.translate(-19, 0);
  armor(context, shape([[0, -1.6], [6, -1.6], [6, 1.6], [0, 1.6]]), STEEL, 0.7, 0.9);
  armor(context, shape([[5, -11], [36, -11], [36, 11], [5, 11]]), WHITE, 1, 1);
  for (let column = 0; column < 4; column++) {
    for (const top of [-9.4, 0.5]) {
      context.fillStyle = (column + Number(top > 0)) % 2 ? '#2f56c8' : '#4677e6';
      context.fillRect(6.6 + column * 7.2, top, 6.4, 8.9);
    }
  }
}

function drawCruiser(context: Context): void {
  boosters(context, 14, 18, 38, 4.8, DARK, '#7fe3ff');
  boosters(context, 33, 10, 30, 4.8, DARK, '#7fe3ff');
  pair(context, [[8, -22], [24, -25], [42, -16], [57, -24], [61, -6], [56, 18], [43, 22], [30, 17], [8, 26]], GRAPHITE, 2.6, 1.3);
  pair(context, [[47, -19.4], [57, -24], [61, -6], [56, 18], [49, 20]], VIOLET, 2, 1.1);
  paint(context, [[41, -16], [44.6, -18], [46, 20.6], [42.6, 21.6]], LIME);
  panels(context, [[[41, -16], [42.6, 21.6]], [[22, -24], [26, -6], [24, 19]], [[26, -6], [42, -4]]]);
  for (const x of [51.5, 57]) guns(context, x, -36, -16, 1.5);
  vents(context, 34, -11, 6, 7, '#7ff0ff', 3);
  plate(context, [[0, -42], [7, -39], [12, -27], [15, -8], [14, 14], [9, 28], [0, 31]], '#69728f', 2.5, 1.3);
  plate(context, [[0, -42], [7, -39], [9.4, -33], [0, -31]], LIME, 1.3, 1);
  cockpit(context, -32, -20, 4);
}

/** A ring that turns on top of the cruiser. */
function drawGyro(context: Context): void {
  for (let i = 0; i < 3; i++) {
    armor(context, shape(turned([[-10.5, -11.4], [-6.6, -16], [6.6, -16], [10.5, -11.4], [6, -8.6], [-6, -8.6]], (i * Math.PI * 2) / 3)), i ? '#b296ea' : LIME, 1.3, 1);
    armor(context, shape(turned([[-1.7, -9], [1.7, -9], [1.7, 0], [-1.7, 0]], (i * Math.PI * 2) / 3)), STEEL, 0.7, 0.8);
  }
  armor(context, oval(0, 0, 5), VIOLET, 1.3, 1);
}

/** A carriage that clamps the rail. */
function drawCarriage(context: Context): void {
  for (const y of [-14, 12]) pair(context, [[9, y - 5], [16, y - 4], [19, y], [17, y + 5], [9, y + 5]], DARK, 1.2, 1);
  plate(context, [[0, -23], [7, -22], [12, -14], [12, 14], [8, 21], [0, 22]], '#69728f', 2);
  plate(context, [[0, -23], [7, -22], [9.6, -17.6], [0, -16]], LIME, 1.1, 0.9);
  paint(context, [[8, -12], [10.4, -12], [10.4, 12], [8, 12]], VIOLET);
  panels(context, [[[0, 11.6], [12, 11.6]]]);
  vents(context, 4, 14, 3.4, 4, '#7ff0ff', 2);
}

// ---- Asteroid belt ----

const ORANGE = '#e5822e';
const PINE = '#1f6f70';

/** A small drone with two claws. */
function drawHornet(context: Context): void {
  boosters(context, 4.4, 3, 15, 2.3, DARK, '#7fe3ff');
  pair(context, [[4, -5], [11, -8], [15, -19], [19, -9], [18, 2], [11, 9], [4, 8]], ORANGE);
  pair(context, [[13.4, -14.6], [15, -19], [19, -9], [18.6, -3]], DARK, 1, 0.9);
  panels(context, [[[10, -6], [12, 7]]]);
  plate(context, [[0, -16], [3.6, -12], [6, -2], [5, 9], [0, 13]], PINE);
  plate(context, [[0, 3], [3, 4], [2.6, 10], [0, 11.4]], ORANGE, 0.9);
  cockpit(context, -11, -1, 2.8);
}

/** Flies behind a turning saw. */
function drawGrinder(context: Context): void {
  pair(context, [[5, -10], [15, -14], [23, -2], [22, 12], [12, 18], [5, 12]], ORANGE, 2);
  paint(context, [[15, -11.6], [17.6, -8.6], [12, 15], [8, 14]], DARK);
  pair(context, [[17, -9], [24, -18], [27, -8], [23, 2]], DARK, 1.2);
  plate(context, [[0, -15], [6, -11], [9, 1], [7, 15], [0, 20]], PINE, 2);
  plate(context, [[0, 7], [4, 8], [3.4, 15], [0, 17]], DARK, 1);
  cockpit(context, -10, 2, 3.8);
  vents(context, 17, 2, 4, 5, '#ffb52b', 2);
}

function drawSaw(context: Context): void {
  const teeth = new Path2D();
  for (let i = 0; i < 14; i++) {
    const angle = (i / 14) * Math.PI * 2;
    teeth.lineTo(Math.cos(angle) * 15, Math.sin(angle) * 15);
    teeth.lineTo(Math.cos(angle + 0.28) * 20, Math.sin(angle + 0.28) * 20);
  }
  teeth.closePath();
  armor(context, teeth, '#aeb9cc', 1.5, 1);
  armor(context, oval(0, 0, 9), STEEL, 1.3, 0.8);
  for (let i = 0; i < 4; i++) {
    context.fillStyle = INK;
    context.fill(shape(turned([[-1.4, -12.6], [1.4, -12.6], [2.2, -9.6], [-2.2, -9.6]], (i * Math.PI) / 2)));
  }
  armor(context, oval(0, 0, 4), ORANGE, 1, 0.8);
}

/** Carries containers full of ore. */
function drawHauler(context: Context): void {
  for (const x of [14, 31]) boosters(context, x, 18, 36, 5, DARK, '#7fe3ff');
  pair(context, [[6, -18], [20, -20], [56, -10], [58, 14], [44, 24], [6, 22]], '#4b566e', 2);
  for (const [x, y, color] of [[21, -8, ORANGE], [38, -5, PINE], [21, 10, '#8b95aa'], [38, 11, ORANGE]] as const) {
    pair(context, [[x - 7.4, y - 7.4], [x + 7.4, y - 7.4], [x + 7.4, y + 7.4], [x - 7.4, y + 7.4]], color, 1.8);
    panels(context, [[[x - 3.4, y - 6], [x - 3.4, y + 6]], [[x + 0.4, y - 6], [x + 0.4, y + 6]], [[x + 4.2, y - 6], [x + 4.2, y + 6]]]);
  }
  pair(context, [[49, -12], [55, -24], [61, -9], [61, 12], [52, 18]], PINE, 1.8);
  guns(context, 55, -34, -18, 1.8);
  plate(context, [[0, -38], [7, -33], [11, -16], [11, 16], [7, 26], [0, 29]], PINE, 2.4);
  plate(context, [[0, -38], [7, -33], [8.6, -26], [0, -23]], ORANGE, 1.2);
  cockpit(context, -22, -8, 4.4);
  vents(context, 5.4, 4, 4, 11, '#ffb52b');
}

/** A mine cart on a monorail, with a gun on top of the ore. */
function drawCart(context: Context): void {
  // The shoes that hold the beam, in front and behind, and a skirt on each side.
  for (const y of [-20, 20]) plate(context, [[0, y - 3], [7, y - 3], [9, y], [7, y + 3], [0, y + 3]], DARK, 1.2, 1);
  pair(context, [[11, -13], [15, -10], [16, 0], [15, 11], [11, 14]], DARK, 1.2, 1);
  plate(context, [[0, -21], [10, -20], [13, -15], [13, 16], [10, 20], [0, 21]], ORANGE, 2);
  plate(context, [[0, -16], [8.6, -15], [9.6, 14], [0, 16]], '#3b2f3a', 1.6);
  for (const [x, y, size] of [[-5, -11, 3.4], [4, -12, 3.8], [6, 10, 3.6], [-4, 12, 3.4], [-7, 2, 2.6], [7, 0, 2.8]] as const) {
    armor(context, shape([[x - size, y], [x - size * 0.3, y - size], [x + size, y - size * 0.4], [x + size * 0.7, y + size * 0.8], [x - size * 0.5, y + size]]), '#57c7d8', 1, 0.7);
  }
}

const drawRock = (seed: number) => (context: Context): void => {
  const edge: Points = Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 13) * Math.PI * 2;
    const away = 26 * (0.9 + 0.1 * Math.sin(i * 2.3 + seed) + 0.06 * Math.sin(i * 4.1 + seed * 3));
    return [Math.cos(angle) * away, Math.sin(angle) * away] as const;
  });
  // Warmer and brighter than the rocks in the background, because these hurt.
  armor(context, shape(edge), '#cf8a4e', 5, 1.9);
  context.save();
  context.clip(shape(edge));
  // A flat side, and craters with a lit edge.
  context.fillStyle = '#eab070';
  context.fill(shape([[-22, -12], [-6, -24], [10, -17], [2, -3], [-14, 2]]));
  for (const [x, y, size] of [[9, -4, 6.5], [-9, 9, 5], [8, 14, 3.6], [-7, -12, 3.4]] as const) {
    const [dx, dy] = turned([[x, y]], seed)[0]!;
    context.fillStyle = '#ffd9a0';
    context.fill(oval(dx + 1, dy + 1, size));
    context.fillStyle = '#6e3428';
    context.fill(oval(dx, dy, size * 0.88));
    context.fillStyle = '#9c5334';
    context.fill(oval(dx + 1.3, dy + 1.3, size * 0.62));
  }
  context.restore();
};

/** The body of the mining giant; its arms move, so they are drawn separately. */
function drawGiant(context: Context): void {
  const iron = '#56627c';
  // Chimneys on the back.
  pair(context, [[20, -66], [31, -66], [32, -40], [19, -40]], DARK, 2, 1.3);
  for (const side of [-1, 1]) shine(context, oval(side * 25.5, -65, 4, 1.8), '#ffb04a', 3);
  plate(context, [[0, -56], [28, -52], [44, -30], [44, 8], [32, 36], [15, 50], [0, 54]], iron, 3.4, 1.5);
  pair(context, [[34, -42], [62, -50], [86, -32], [90, -4], [74, 14], [46, 10], [34, -10]], ORANGE, 3.4, 1.5);
  paint(context, [[60, -46], [67, -43], [60, 9], [52, 8]], DARK);
  paint(context, [[72, -40], [78, -36], [74, 11], [67, 11]], DARK);
  pair(context, [[58, -34], [76, -26], [79, -9], [63, -4], [55, -16]], PINE, 2.4, 1.3);
  pair(context, [[6, -18], [35, -26], [38, 4], [24, 11], [6, 7]], ORANGE, 2.6, 1.3);
  vents(context, 27, -13, 11, 13, '#ffb52b', 4);
  // The furnace, behind bars.
  plate(context, [[0, 7], [20, 10], [26, 24], [15, 40], [0, 44]], DARK, 2.4, 1.3);
  const furnace = shape(both([[0, 13], [15, 15], [19, 24], [11, 35], [0, 38]]));
  shine(context, furnace, '#ff9a3c', 6);
  context.fillStyle = '#ffe08a';
  context.fill(shape(both([[0, 19], [9, 20], [11, 25], [6, 31], [0, 33]])));
  context.fillStyle = '#2b3042';
  for (const x of [-12, -4, 4, 12]) context.fillRect(x - 1.5, 10, 3, 31);
  // The head.
  plate(context, [[0, -64], [13, -60], [20, -42], [18, -25], [9, -14], [0, -11]], PINE, 2.8, 1.4);
  plate(context, [[0, -64], [6, -62], [8, -48], [0, -45]], ORANGE, 1.6, 1);
  canopy(context, [[0, -41], [13, -39], [14, -30], [7, -22], [0, -20]], '#3d4a68', '#07080d');
  panels(context, [[[0, -45], [18, -45]], [[9, 46], [10, 51]]], 0.8);
}

/** A piece of an arm, from top to bottom. */
function drawGiantArm(context: Context): void {
  plate(context, [[0, -24], [9, -22], [11, -8], [9, 22], [0, 24]], '#56627c', 2.6, 1.3);
  pair(context, [[2.4, -15], [6, -14], [6, 15], [2.4, 16]], '#aeb9cc', 1, 0.9);
  armor(context, oval(0, -20, 8), ORANGE, 2, 1.1);
  armor(context, oval(0, -20, 3.4), DARK, 1, 0.9);
}

const drawGiantDrill = (turn: number) => (context: Context): void => {
  plate(context, [[0, -34], [15, -32], [19, -22], [16, -12], [0, -10]], ORANGE, 2.6, 1.4);
  paint(context, [[5, -33], [9, -32], [7, -11], [3, -10]], DARK);
  const cone = shape([[-15, -12], [15, -12], [7, 14], [0, 34], [-7, 14]]);
  armor(context, cone, '#aeb9cc', 3, 1.4);
  context.save();
  context.clip(cone);
  context.strokeStyle = '#4b566e';
  context.lineWidth = 2.6;
  for (let i = -2; i < 6; i++) {
    const y = -16 + (i + turn) * 10;
    context.beginPath();
    context.moveTo(-18, y);
    context.lineTo(18, y + 9);
    context.stroke();
  }
  context.restore();
  context.stroke(cone);
};

// ---- Ice moon ----

const MAGENTA = '#c43a80';
const NIGHT = '#38346a';

/** A tick with wings of crystal. */
function drawMite(context: Context): void {
  boosters(context, 4, 3, 14, 2.2, DARK, '#8ff4ff');
  for (const side of [-1, 1]) {
    gem(context, ([[4, -3], [13, -12], [21, -15], [19, -3], [10, 5]] as const).map(([x, y]) => [x * side, y] as const), 12 * side, -5, 1);
    gem(context, ([[5, 4], [13, 5], [18, 12], [11, 14], [5, 10]] as const).map(([x, y]) => [x * side, y] as const), 11 * side, 9, 0.9);
  }
  plate(context, [[0, -17], [3.4, -13], [6.4, -2], [5.4, 9], [0, 13]], MAGENTA);
  pair(context, [[3, 0], [7, -3], [8, 5], [5, 9], [3, 7]], NIGHT, 1);
  cockpit(context, -12, -2, 2.8);
}

/** Hides behind a ring of crystals. */
function drawPrismHull(context: Context): void {
  pair(context, [[4, -6], [12, -9], [16, 0], [12, 9], [4, 7]], NIGHT, 1.6);
  guns(context, 9, -19, -5, 1.4);
  plate(context, [[0, -17], [5, -13], [8.4, -1], [6, 12], [0, 17]], MAGENTA, 2);
  plate(context, [[0, 5], [3.6, 6], [3, 12], [0, 14]], NIGHT, 1);
  cockpit(context, -12, 0, 3.6);
}

function drawPrism(context: Context): void {
  const frame = new Path2D();
  frame.arc(0, 0, 21, 0, Math.PI * 2);
  for (const [width, color] of [[5, INK], [3, '#6a64a8']] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(frame);
  }
  for (let i = 0; i < 6; i++) gem(context, turned([[-5, -20], [-3.4, -28], [0, -32], [3.4, -28], [5, -20], [0, -15]], (i * Math.PI) / 3), ...turned([[-0.6, -23]], (i * Math.PI) / 3)[0]!, 1);
}

function drawCrab(context: Context): void {
  for (const x of [12, 27]) boosters(context, x, 20, 36, 4.6, DARK, '#8ff4ff');
  // Legs along the sides, and the claws in front.
  for (const y of [2, 12, 22]) pair(context, [[30, y - 3], [47, y - 4], [56, y + 6], [46, y + 3], [30, y + 4]], NIGHT, 1.6);
  pair(context, [[28, -12], [40, -16], [50, -8], [44, 2], [30, 0]], NIGHT, 1.8);
  pair(context, [[40, -12], [45, -26], [43, -40], [51, -31], [53, -24], [59, -36], [61, -20], [54, -6]], MAGENTA, 2.2);
  plate(context, [[0, -24], [14, -23], [30, -14], [38, 2], [32, 18], [16, 26], [0, 28]], MAGENTA, 2.8);
  panels(context, [[[12, -20], [16, 2], [12, 24]], [[16, 2], [36, 2]]]);
  for (const side of [-1, 1]) {
    gem(context, ([[20, -10], [28, -8], [31, 2], [25, 9], [19, 3]] as const).map(([x, y]) => [x * side, y] as const), 24 * side, -2, 1);
    gem(context, ([[15, 12], [23, 12], [24, 18], [17, 22]] as const).map(([x, y]) => [x * side, y] as const), 19 * side, 15, 0.9);
  }
  plate(context, [[0, -28], [7, -24], [10, -8], [8, 12], [0, 18]], NIGHT, 2.2);
  cockpit(context, -22, -6, 5);
  vents(context, 4, 2, 4, 9, '#8ff4ff');
}

function drawBuggy(context: Context, part: number): void {
  for (const y of [-14.5, 0, 14.5]) {
    const wheel: Points = [[9.6, y - 6], [16, y - 6], [18, y - 4], [18, y + 4], [16, y + 6], [9.6, y + 6]];
    pair(context, wheel, '#8b95aa', 1.2, 1);
    treads(context, wheel, [11.6, 17], 4, '#3a4157', part);
  }
  plate(context, [[0, -22], [7, -21], [11, -14], [11, 15], [7, 21], [0, 22]], MAGENTA, 2);
  plate(context, [[0, -22], [7, -21], [9.4, -16.6], [0, -15]], NIGHT, 1.1, 0.9);
  panels(context, [[[0, 11], [11, 11]]]);
  vents(context, 4, 13, 3.4, 5, '#8ff4ff', 2);
}

/** The body of the spider, with its head down; its legs are drawn separately. */
function drawSpider(context: Context): void {
  // The abdomen with crystals on its back.
  plate(context, [[0, -78], [18, -74], [34, -56], [37, -34], [26, -14], [0, -6]], NIGHT, 3.6, 1.5);
  pair(context, [[14, -66], [25, -58], [31, -42], [26, -26], [16, -20], [12, -40]], '#6a64a8', 2.4, 1.2);
  for (const side of [-1, 1]) {
    gem(context, ([[14, -62], [23, -76], [28, -62], [24, -50], [16, -50]] as const).map(([x, y]) => [x * side, y] as const), 20 * side, -60, 1.2);
    gem(context, ([[17, -44], [32, -50], [33, -36], [25, -28], [18, -32]] as const).map(([x, y]) => [x * side, y] as const), 24 * side, -40, 1.2);
  }
  gem(context, [[-10, -52], [-7, -70], [0, -88], [7, -70], [10, -52], [6, -34], [0, -26], [-6, -34]], -2, -54, 1.4);
  // Where the legs start.
  plate(context, [[0, -18], [16, -16], [28, -6], [30, 14], [22, 32], [0, 38]], MAGENTA, 3.2, 1.5);
  pair(context, [[9, -8], [22, -4], [24, 12], [14, 22], [8, 12]], NIGHT, 2, 1.2);
  vents(context, 16, 0, 6, 11, '#8ff4ff', 3);
  const heart = shape([[0, -12], [6.4, -3], [6.4, 8], [0, 17], [-6.4, 8], [-6.4, -3]]);
  armor(context, heart, '#232840', 1.5, 1.1);
  shine(context, shape([[0, -8], [4, -1.6], [4, 6.6], [0, 13], [-4, 6.6], [-4, -1.6]]), '#8ff4ff', 4);
  // The head: black glass, and jaws of crystal.
  for (const side of [-1, 1]) gem(context, ([[5, 54], [13, 50], [17, 60], [12, 74], [8, 78], [8, 64]] as const).map(([x, y]) => [x * side, y] as const), 11 * side, 60, 1.1);
  plate(context, [[0, 26], [15, 28], [22, 42], [17, 54], [8, 60], [0, 61]], MAGENTA, 2.6, 1.4);
  // Eyes of black glass: two large ones, and two small ones above them.
  for (const side of [-1, 1]) {
    for (const [x, y, size] of [[7.4, 47, 1], [13.4, 38.6, 0.62]] as const) {
      context.save();
      context.translate(side * x, y);
      context.scale(size, size);
      canopy(context, [[0, -7], [4.4, -5], [6, 0], [4.2, 5.4], [0, 7]], '#3d4a68', '#07080d');
      context.restore();
    }
  }
  plate(context, [[0, 28], [3, 31], [2.4, 38], [0, 41]], NIGHT, 0.9, 0.9);
}

function drawSpiderThigh(context: Context): void {
  plate(context, [[0, -28], [6, -26], [8.4, -10], [6, 20], [4, 27], [0, 28]], MAGENTA, 2.4, 1.3);
  paint(context, [[0, -14], [3, -13], [2.4, 15], [0, 16]], NIGHT);
  armor(context, oval(0, 25, 6), NIGHT, 1.6, 1.1);
}

/** The lower leg: one long splinter. */
const drawSpiderShin = (context: Context): void => gem(context, [[-5.4, -26], [0, -32], [5.4, -26], [6, -8], [0, 32], [-6, -8]], -1, -12, 1.2);

/** Thrown by the spider; bursts. */
function drawCrystal(context: Context): void {
  for (let i = 0; i < 4; i++) gem(context, turned([[-5, -5], [0, -17], [5, -5], [0, 0]], (i * Math.PI) / 2), ...turned([[-0.6, -8]], (i * Math.PI) / 2)[0]!, 1.1);
  gem(context, turned([[-6, -6], [6, -6], [6, 6], [-6, 6]], Math.PI / 4), -1, -1, 1.1);
}

// ---- Alien jungle ----

const AMBER = '#f2ae2e';
const BARK = '#332b47';
const LEAF = '#43a35c';

function drawWasp(context: Context): void {
  // The sting is at the back.
  plate(context, [[0, 11], [3, 12], [0, 21]], '#aeb9cc', 0.7, 0.9);
  plate(context, [[0, 0], [5.6, 2], [6, 9], [3.4, 14.4], [0, 16]], AMBER, 1.5);
  paint(context, [[0, 4.4], [5.8, 4.4], [6, 7], [0, 7]], BARK);
  paint(context, [[0, 9.6], [5.6, 9.6], [4.6, 12], [0, 12]], BARK);
  pair(context, [[3, -5], [9, -8], [11, -16], [13, -6], [9, 1], [4, 2]], BARK, 1.2);
  plate(context, [[0, -8], [5.4, -7], [6.6, -1], [4, 3], [0, 4]], BARK, 1.3);
  plate(context, [[0, -18], [4, -15], [5.6, -10], [4, -5], [0, -4]], AMBER, 1.3);
  cockpit(context, -15, -6, 3);
}

const drawWaspWing = (context: Context): void => {
  const wing = shape([[-20, -1.5], [-6, -5], [10, -6.6], [20, -2], [17, 3.4], [4, 5], [-20, 1.5]]);
  context.fillStyle = 'rgb(214 246 255 / 0.66)';
  context.fill(wing);
  context.strokeStyle = INK;
  context.lineWidth = 0.9;
  context.stroke(wing);
  context.stroke(new Path2D('M-20 0 14-1M-6-.6 4 4.6M0-.8 8-6'));
};

/** A seed pod that floats, with vines below it. */
function drawPod(context: Context): void {
  for (let i = 0; i < 6; i++) armor(context, shape(turned([[-7, -10], [0, -25], [7, -10], [0, -4]], (i / 6) * Math.PI * 2 + 0.52)), i % 2 ? '#c4529a' : '#d873b2', 1.8, 1.1);
  armor(context, oval(0, 0, 13.5), LEAF, 2.6, 1.2);
  pair(context, [[3, -11], [9, -8], [11, 0], [8, 7], [3, 9]], '#2f7a55', 1.5, 0.9);
  cockpit(context, -10, 3, 3.8);
  for (const side of [-1, 1]) shine(context, oval(side * 6.8, 0, 1.7, 2.8), '#b6ff9a', 2);
}

function drawVine(context: Context): void {
  armor(context, oval(0, 0, 3.6, 5), '#2f7a55', 1.1, 0.9);
  context.fillStyle = '#b6ff9a';
  context.fill(oval(0, 0, 1.1));
}

function drawBeetle(context: Context): void {
  for (const x of [11, 25]) boosters(context, x, 24, 39, 4.6, DARK, '#9dff8a');
  // Legs, and the horns in front.
  for (const [y, far] of [[-10, 52], [4, 57], [18, 52]] as const) pair(context, [[28, y - 3], [far - 10, y - 6], [far, y - 14], [far - 5, y], [28, y + 5]], BARK, 1.6);
  pair(context, [[5, -26], [14, -30], [21, -43], [13, -38], [9, -35], [3, -33]], '#e9dfc8', 1.8);
  // Shells over the back.
  pair(context, [[2, -14], [22, -16], [37, -2], [38, 16], [26, 30], [2, 34]], '#2c7f6c', 3.2);
  pair(context, [[8, -8], [21, -9], [31, 1], [30, 7], [8, 4]], LEAF, 1.8, 1);
  pair(context, [[8, 10], [29, 13], [22, 24], [8, 27]], LEAF, 1.8, 1);
  for (const side of [-1, 1]) for (const [x, y] of [[20, -2], [18, 17]] as const) shine(context, oval(side * x, y, 2.6), '#b6ff9a', 3);
  plate(context, [[0, -32], [10, -29], [20, -18], [18, -9], [0, -6]], AMBER, 2.4);
  paint(context, [[13, -25], [16, -22], [14, -9], [11, -8]], BARK);
  cockpit(context, -27, -11, 4.8);
  panels(context, [[[0, -6], [0, 34]]], 1);
}

/** Crawls on many feet, which move like the treads of a tank. */
function drawCrawler(context: Context, part: number): void {
  const feet: Points = [[8, -20], [15, -20], [18, -16], [18, 16], [15, 20], [8, 20]];
  pair(context, feet, BARK, 1.4);
  treads(context, feet, [11, 17], 5, '#8d7fb4', part);
  plate(context, [[0, -25], [6, -23], [10, -15], [0, -12]], AMBER, 1.4);
  for (const [y, width] of [[-12, 11.6], [0, 12.6], [12, 11.6]] as const) plate(context, [[0, y - 7], [width * 0.8, y - 6], [width, y + 1], [width * 0.8, y + 7], [0, y + 8]], LEAF, 1.8);
  plate(context, [[0, 18], [6, 19], [0, 27]], AMBER, 1.1);
}

/** The body of the queen, with her head down; her wings and tail are drawn separately. */
function drawQueen(context: Context): void {
  const shell = '#7b3fa0';
  for (const y of [-26, -8, 12]) pair(context, [[14, y - 3], [30, y - 9], [42, y + 2], [46, y + 20], [37, y + 6], [28, y - 1], [14, y + 5]], BARK, 1.8, 1.2);
  plate(context, [[0, -50], [16, -46], [25, -28], [27, -4], [20, 18], [0, 26]], shell, 3.4, 1.5);
  pair(context, [[11, -38], [21, -24], [22, -4], [14, 10], [8, -8]], '#a765cc', 2.2, 1.2);
  vents(context, 15.6, -22, 5, 14, '#b6ff9a', 4);
  plate(context, [[0, -42], [7, -36], [8, -10], [5, 12], [0, 17]], AMBER, 2.2, 1.2);
  for (const y of [-26, -14, -2]) paint(context, [[0, y - 2.4], [7.4, y - 1], [7.4, y + 1.6], [0, y + 3]], BARK);
  plate(context, [[0, 14], [11, 16], [14, 27], [10, 35], [0, 37]], BARK, 2, 1.2);
  // A crown of spines.
  for (const [x, far, y] of [[16, 34, 26], [20, 40, 40], [18, 34, 55]] as const) pair(context, [[x - 6, y + 4], [far, y - 7], [x + 2, y + 10]], '#e9dfc8', 1.4, 1.1);
  plate(context, [[0, 30], [14, 33], [23, 46], [21, 60], [11, 71], [0, 74]], shell, 2.8, 1.4);
  pair(context, [[3, 72], [11, 69], [15, 77], [11, 90], [4, 94], [8, 82]], '#e9dfc8', 1.7, 1.1);
  // Two large eyes of black glass.
  for (const side of [-1, 1]) {
    context.save();
    context.translate(side * 11.5, 54);
    context.rotate(side * -0.5);
    canopy(context, [[0, -11], [5, -7], [6.4, 2], [3.4, 10], [0, 12]], '#3d4a68', '#07080d');
    context.restore();
  }
  plate(context, [[0, 34], [4, 38], [4.4, 52], [0, 60]], AMBER, 1.5, 1);
}

/** Thin skin between veins; its hinge is in the middle of the picture. */
function drawQueenWing(context: Context): void {
  const skin = shape([[-2, -4], [30, -22], [76, -32], [108, -20], [104, 2], [70, 14], [30, 12], [-2, 6]]);
  context.fillStyle = 'rgb(168 236 226 / 0.6)';
  context.fill(skin);
  context.save();
  context.clip(skin);
  context.fillStyle = 'rgb(230 255 250 / 0.6)';
  context.fill(shape([[-2, -8], [30, -26], [76, -36], [112, -24], [78, -22], [30, -12]]));
  context.restore();
  context.strokeStyle = '#3b6f86';
  context.lineWidth = 1.2;
  context.stroke(new Path2D('M0 0 104-10M26-4 74-31M44-4 100-22M30-3 66 13M56-5 96 5M14-1 34 11'));
  context.strokeStyle = INK;
  context.lineWidth = 1.6;
  context.stroke(skin);
}

/** One ring of her abdomen. */
function drawQueenTail(context: Context): void {
  plate(context, [[0, -13], [17, -11], [23, 0], [17, 11], [0, 13]], '#7b3fa0', 2.8, 1.4);
  plate(context, [[0, -10], [11, -8], [14, 1], [10, 8], [0, 10]], AMBER, 1.9, 1.1);
  paint(context, [[0, -2], [13, -1.4], [13, 2.4], [0, 3]], BARK);
}

function drawSpore(context: Context): void {
  for (let i = 0; i < 9; i++) armor(context, shape(turned([[-2, -6], [0, -12], [2, -6]], (i / 9) * Math.PI * 2)), '#c4529a', 0.8, 0.9);
  armor(context, oval(0, 0, 7.4), '#e35aa8', 1.8, 1.1);
  context.fillStyle = '#ffe3f4';
  context.fill(oval(-1.6, -1.6, 2.6));
}

// ---- Mothership ----

const CRIMSON = '#b3243c';
const COAL = '#33364c';
const BONE = '#e9e3ec';

function drawBlade(context: Context): void {
  boosters(context, 4.6, 4, 16, 2.4, COAL, '#ff8ad8');
  pair(context, [[3, -2], [10, -4], [13, -20], [18, -12], [21, 4], [16, 16], [12, 6], [4, 9]], CRIMSON);
  pair(context, [[13, -20], [18, -12], [19.4, -4.6], [14, -7], [11.6, -12]], BONE, 1.1, 0.9);
  panels(context, [[[10, -3], [12, 6]]]);
  plate(context, [[0, -19], [2.6, -14], [5.4, -3], [4.6, 9], [0, 14]], COAL);
  plate(context, [[0, 2], [3, 4], [2.4, 10], [0, 12]], CRIMSON, 0.9);
  cockpit(context, -12, -1, 2.7);
}

function drawSentinel(context: Context): void {
  pair(context, [[5, -9], [13, -6], [15, 3], [10, 11], [5, 9]], CRIMSON, 1.7);
  guns(context, 7, -21, -6, 1.5);
  plate(context, [[0, -15], [6, -11], [8.6, 0], [6, 12], [0, 17]], COAL, 2);
  plate(context, [[0, 5], [4, 6], [3.2, 12], [0, 14]], BONE, 1);
  cockpit(context, -11, 1, 3.7);
}

/** A ring with blades that turns around it. */
function drawHalo(context: Context): void {
  for (let i = 0; i < 4; i++) armor(context, shape(turned([[-9, -23], [2, -33], [10, -25], [6, -19], [-6, -18]], (i * Math.PI) / 2)), i % 2 ? CRIMSON : BONE, 1.8, 1.1);
  const frame = new Path2D();
  frame.arc(0, 0, 20.5, 0, Math.PI * 2);
  for (const [width, color] of [[5.6, INK], [3.4, '#6b6f8c']] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(frame);
  }
}

function drawDestroyer(context: Context): void {
  for (const x of [12, 27, 42]) boosters(context, x, 16, x > 40 ? 30 : 36, 5, COAL, '#ff8ad8');
  pair(context, [[6, -20], [22, -18], [40, -8], [57, -26], [62, -4], [58, 20], [40, 26], [6, 26]], COAL, 2.6);
  pair(context, [[50, -16], [57, -26], [62, -4], [60, 9], [52, 4]], CRIMSON, 1.8);
  pair(context, [[14, -13], [26, -10], [42, 2], [42, 13], [28, 8], [14, 6]], CRIMSON, 2);
  paint(context, [[24, -8.4], [29, -6], [31, 7], [26, 5.6]], BONE);
  panels(context, [[[14, 12], [38, 20]], [[46, 0], [47, 22]], [[20, 10], [20, 25]]]);
  vents(context, 50, 9, 5, 8, '#ff8ad8');
  guns(context, 34, -26, -6, 1.8);
  guns(context, 11, -36, -14, 1.8);
  plate(context, [[0, -42], [5, -36], [10, -16], [11, 8], [7, 24], [0, 30]], BONE, 2.5);
  plate(context, [[0, -42], [5, -36], [6.8, -28], [0, -25]], CRIMSON, 1.3);
  plate(context, [[0, 4], [5, 6], [4, 20], [0, 24]], COAL, 1.3);
  cockpit(context, -23, -6, 4.8);
}

function drawSentry(context: Context, part: number): void {
  for (const [top, bottom] of [[-22, -3], [3, 22]] as const) {
    const track: Points = [[8, top], [16, top], [19, top + 4], [19, bottom - 4], [16, bottom], [8, bottom]];
    pair(context, track, '#232636', 1.3);
    treads(context, track, [12, 18], 3.8, '#747995', part);
  }
  plate(context, [[0, -21], [8, -19], [12, -10], [12, 11], [8, 20], [0, 22]], COAL, 2);
  pair(context, [[6, -16], [12, -10], [12, 10], [7, 15], [8.6, 0]], CRIMSON, 1.3);
  plate(context, [[0, -21], [6, -19.6], [5, -14], [0, -12.6]], BONE, 1, 0.9);
  vents(context, 3.4, 13, 3, 5, '#ff8ad8', 2);
}

/** The gun as large as a building, without its barrels. */
function drawHullGun(context: Context): void {
  pair(context, [[14, -12], [25, -8], [28, 2], [25, 15], [15, 19]], COAL, 2.2, 1.3);
  plate(context, [[0, -21], [13, -19], [19, -9], [19, 11], [13, 22], [0, 25]], BONE, 2.6, 1.5);
  plate(context, [[0, -18], [7, -16.6], [9, -6], [8, 15], [0, 20]], CRIMSON, 2, 1.1);
  panels(context, [[[10, -12], [14, -5], [14, 9]]], 0.8);
  vents(context, 13.4, 13, 3.4, 5, '#ff8ad8', 2);
  // A hatch.
  armor(context, oval(0, 5, 6), COAL, 1.6, 1.1);
  armor(context, oval(0, 5, 3.4), CRIMSON, 1, 0.8);
}

/** One barrel; it jumps back when it fires. */
function drawBarrel(context: Context): void {
  plate(context, [[0, -29], [4, -29], [4.6, 22], [0, 22]], '#6b6f8c', 1.8, 1.3);
  for (const y of [-6, 6]) plate(context, [[0, y], [5.6, y], [5.6, y + 4], [0, y + 4]], COAL, 1, 1);
  plate(context, [[0, -32], [6.4, -31], [6.8, -20], [0, -20]], CRIMSON, 1.6, 1.3);
  context.fillStyle = INK;
  context.fillRect(-3.4, -31.6, 6.8, 2.6);
}

function drawShell(context: Context): void {
  armor(context, oval(0, 0, 11), '#8a2fd0', 2.4, 1.8);
  for (const [size, color] of [[7.4, '#d050ff'], [4.4, '#ffeaff']] as const) {
    context.fillStyle = color;
    context.fill(oval(0, 0, size));
  }
}

function drawCore(context: Context): void {
  const ring = (size: number, half = 0): Points => Array.from({ length: 12 }, (_, i) => turned([[0, -size]], ((i + half) * Math.PI) / 6)[0]!);
  const around = (points: Points, color: string, depth: number, count: number, half = 0): void => {
    for (let i = 0; i < count; i++) armor(context, shape(turned(points, ((i + half) * Math.PI * 2) / count)), color, depth, 1.2);
  };
  around([[-8, -44], [-5, -58], [5, -58], [8, -44]], '#6b6f8c', 2, 6);
  armor(context, shape(ring(53, 0.5)), COAL, 4, 1.6);
  around([[-12.6, -40], [-11, -49], [11, -49], [12.6, -40], [8, -33], [-8, -33]], CRIMSON, 2.2, 6, 0.5);
  around([[-9, -39], [-8, -47], [8, -47], [9, -39], [6, -33], [-6, -33]], BONE, 1.8, 6);
  armor(context, shape(ring(33, 0.5)), '#6b6f8c', 2.6, 1.4);
  armor(context, shape(ring(28, 0.5)), '#232636', 2, 1.1);
  // The heart of the ship, in a cage.
  shine(context, oval(0, 0, 21), '#c86bff', 7);
  for (const [size, color] of [[21, '#8a2fd0'], [17, '#c86bff'], [11.5, '#f0c2ff'], [6, '#ffffff']] as const) {
    context.fillStyle = color;
    context.fill(shape(ring(size, 0.5)));
  }
  around([[-2, -18], [-2.6, -29], [2.6, -29], [2, -18], [0, -14]], COAL, 1, 6, 0.5);
}

/** Carries the plates; turns with them. */
function drawCoreFrame(context: Context): void {
  const ring = new Path2D();
  ring.arc(0, 0, 76, 0, Math.PI * 2);
  for (const [width, color] of [[8, INK], [5.6, '#6b6f8c'], [1.8, '#ff8ad8']] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(ring);
  }
  for (let i = 0; i < 6; i++) {
    armor(context, shape(turned([[-5, -46], [-3.4, -90], [3.4, -90], [5, -46]], (i * Math.PI) / 3)), COAL, 1.8, 1.2);
    armor(context, shape(turned([[-6, -83], [6, -83], [4.6, -70], [-4.6, -70]], ((i + 0.5) * Math.PI) / 3)), CRIMSON, 1.5, 1.1);
  }
}

/** Points to the right, away from the core. */
const drawCorePlate = (isCracked: boolean) => (context: Context): void => {
  armor(context, shape([[-9, -33], [6, -29], [13, -12], [14, 0], [13, 12], [6, 29], [-9, 33], [-5, 14], [-3, 0], [-5, -14]]), CRIMSON, 3, 1.5);
  armor(context, shape([[1, -19], [7, -16], [9, 0], [7, 16], [1, 19], [3, 0]]), BONE, 1.7, 1.1);
  for (const side of [-1, 1]) armor(context, oval(-1.6, side * 25, 2.6), COAL, 0.9, 0.9);
  if (!isCracked) return;
  context.strokeStyle = INK;
  context.lineWidth = 1.7;
  context.stroke(new Path2D('M12-9 5-5 7 1 0 5M6 27 3 19 8 14M-7-29-1-22-3-15'));
};

// ---- Bosses ----

function drawBossBomber(context: Context): void {
  const coal = '#3c4258';
  for (const [x, bottom] of [[32, 24], [50, 27], [70, 24]] as const) boosters(context, x, bottom - 28, bottom, 7.5, '#2b3042', '#ffb04a');
  // The wings, with a blade at the tip.
  pair(context, [[10, -44], [30, -42], [50, -30], [92, -10], [112, -4], [112, 14], [90, 14], [64, 18], [26, 16], [10, 30]], coal, 3, 1.4);
  pair(context, [[104, -22], [116, -12], [126, 10], [125, 44], [114, 28], [104, 20], [100, 2]], RED, 2.4, 1.3);
  pair(context, [[108, -12], [114, -7], [120, 9], [119, 24], [111, 12]], '#ff6a5c', 1.4, 0.9);
  paint(context, [[76, -17.5], [84, -13.7], [84, 13.8], [76, 15]], GOLD);
  panels(context, [[[76, -17.5], [76, 15]], [[84, -13.7], [84, 13.8]], [[92, -10], [93, 14]], [[40, -36], [42, -20]], [[58, 8], [60, 18]], [[26, 16], [30, 2], [66, 2], [72, 16]]], 0.8);
  // Gun towers on big shoulders.
  for (const barrel of [45, 55]) guns(context, barrel, -50, -18, 2.3, '#98a2b8');
  pair(context, [[34, -30], [44, -36], [58, -32], [68, -18], [66, -2], [52, 6], [36, 0]], '#596280', 2.6, 1.3);
  pair(context, [[40, -25], [48, -29], [57, -26], [62, -17], [60, -8], [51, -3], [41, -7]], RED, 2, 1);
  vents(context, 51, -21, 10, 11, '#ffb52b', 4);
  pair(context, [[10, -36], [22, -34], [32, -18], [32, 8], [22, 26], [10, 30]], '#596280', 2.6, 1.3);
  vents(context, 23.5, -6, 8, 15, '#ff7a2b', 5);
  panels(context, [[[14, -28], [22, -26], [28, -16]], [[14, 18], [26, 14]]], 0.8);
  // The body, with a head in front.
  plate(context, [[0, 22], [14, 30], [20, 48], [10, 46], [0, 52]], RED, 2, 1.3);
  plate(context, [[0, -60], [7, -56], [15, -40], [17, -14], [14, 18], [8, 36], [0, 42]], '#747f9c', 3, 1.4);
  plate(context, [[0, -16], [9, -10], [10, 6], [5, 18], [0, 22]], '#2b3042', 1.8, 1.1);
  armor(context, oval(0, 0, 7), '#8a1f38', 1.6, 1.1);
  shine(context, oval(0, 0, 4.4), '#ff3f5c', 6);
  context.fillStyle = 'rgb(255 255 255 / 0.9)';
  context.fill(oval(0, 0, 1.9));
  plate(context, [[0, -62], [6, -58], [12, -46], [13, -32], [7, -24], [0, -21]], coal, 2.4, 1.3);
  cockpit(context, -57, -39, 6);
  panels(context, [[[0, -30], [6, -27]]], 0.7);
}

function drawKraken(context: Context): void {
  const red = '#b52a48';
  // The collar that the arms come from.
  plate(context, [[0, 30], [34, 26], [52, 36], [48, 54], [26, 64], [0, 68]], '#343a54', 3, 1.4);
  vents(context, 34, 48, 9, 8, '#7ff0ff', 3);
  // Long plates over the head, like a helmet.
  pair(context, [[24, -60], [42, -42], [54, -14], [52, 8], [42, 18], [34, -4]], '#7c1c3c', 2.6, 1.4);
  panels(context, [[[36, -40], [44, -14], [44, 10]]], 0.8);
  pair(context, [[10, -72], [26, -62], [40, -38], [44, -10], [38, 12], [24, 20], [14, 4]], red, 3, 1.4);
  plate(context, [[0, -78], [11, -72], [17, -44], [17, -6], [9, 14], [0, 18]], '#e0506a', 3, 1.4);
  paint(context, [[24, -50], [28, -46], [34, -22], [29, -18]], WHITE);
  panels(context, [[[24, -50], [28, -46], [34, -22], [29, -18], [24, -50]], [[0, -52], [15, -50]], [[0, -36], [17, -34]]], 0.8);
  vents(context, 28, -13, 9, 9, '#ffa22b', 4);
  armor(context, shape([[0, -32], [8, -24], [8, -12], [0, -4], [-8, -12], [-8, -24]]), '#343a54', 1.8, 1.1);
  shine(context, shape([[0, -27], [4.6, -21], [4.6, -15], [0, -9], [-4.6, -15], [-4.6, -21]]), '#39e6ff', 6);
  context.fillStyle = 'rgb(255 255 255 / 0.85)';
  context.fill(shape([[0, -23], [2, -20], [2, -16], [0, -13], [-2, -16], [-2, -20]]));
  // The face: angry eyes in a dark mask, below a heavy brow.
  plate(context, [[0, 14], [20, 16], [42, 12], [44, 28], [32, 42], [14, 44], [8, 54], [0, 56]], '#232840', 2.2, 1.4);
  for (const points of [[[9, 31], [37, 18], [38, 27], [28, 35], [14, 36]]] as const) {
    for (const side of [points, mirror(points)]) {
      shine(context, shape(side), '#ffd028', 7);
      context.fillStyle = '#fff3b8';
      context.fill(shape(side.map(([x, y]) => [x * 0.72 + Math.sign(x) * 7, y * 0.5 + 15] as const)));
    }
  }
  panels(context, [[[4, 44], [5, 54]]], 0.9);
  plate(context, [[0, 10], [14, 12], [42, 5], [43, 13], [20, 21], [7, 29], [0, 31]], '#7c1c3c', 1.8, 1.2);
}

function drawTentacle(context: Context): void {
  armor(context, oval(0, 0, 11), '#7c1c3c', 3, 1.5);
  armor(context, oval(0, 0, 6), '#e0506a', 1.8, 1.1);
  context.fillStyle = '#ffd9a0';
  context.fill(oval(0, 0, 1.8));
}

function drawWormHead(context: Context): void {
  // Two rows of armor around the mouth.
  for (let i = 0; i < 10; i++) {
    const angle = ((i + 0.5) / 10) * Math.PI * 2;
    armor(context, shape(turned([[-13, -60], [0, -69], [13, -60], [17, -44], [-17, -44]], angle)), i % 2 ? '#5a3c78' : '#4a3168', 2.6, 1.4);
  }
  for (let i = 0; i < 10; i++) {
    armor(context, shape(turned([[-12, -53], [0, -57], [12, -53], [15, -36], [-15, -36]], (i / 10) * Math.PI * 2)), '#7d57a0', 2.4, 1.3);
  }
  for (let i = 0; i < 10; i++) {
    const [x, y] = turned([[0, -48]], (i / 10) * Math.PI * 2)[0]!;
    armor(context, oval(x, y, 3.2), '#ee7430', 1, 0.9);
  }
  armor(context, oval(0, 0, 41), '#c4503f', 3, 1.5);
  armor(context, oval(0, 0, 35), '#6e1f33', 3, 1.2);
  context.fillStyle = '#35101f';
  context.fill(oval(0, 0, 23));
  context.fillStyle = '#12060f';
  context.fill(oval(0, 0, 13));
}

/** A ring of teeth that point to the middle. */
const drawTeeth = (count: number, outside: number, inside: number) => (context: Context): void => {
  const half = (outside * Math.PI) / count;
  for (let i = 0; i < count; i++) {
    armor(context, shape(turned([[-half * 0.8, -outside], [0, -outside - 2], [half * 0.8, -outside], [0, -inside]], (i / count) * Math.PI * 2)), '#f5e9d0', 1.3, 1);
  }
};

function drawSegment(context: Context): void {
  pair(context, [[36, -12], [52, -19], [60, -8], [54, 2], [40, 8]], '#4a3168', 2, 1.3);
  plate(context, [[0, -24], [26, -21], [43, -9], [45, 9], [32, 20], [0, 24]], '#5a3c78', 3, 1.4);
  plate(context, [[0, -24], [19, -21], [25, -4], [19, 12], [0, 17]], '#7d57a0', 2.6, 1.3);
  vents(context, 34, -5, 7, 9, '#ffa22b');
  panels(context, [[[0, -6], [24, -5]], [[27, 14], [40, 11]]], 0.8);
}

/** Sand that is pushed aside. */
function drawCrater(context: Context): void {
  for (const [size, color, shift] of [[84, 'rgb(112 70 62 / 0.45)', 5], [80, '#f0cd92', 0], [74, '#cf9a66', 2], [66, '#8d5c4c', 0]] as const) {
    context.fillStyle = color;
    const path = new Path2D();
    for (let i = 0; i < 60; i++) {
      const angle = (i / 60) * Math.PI * 2;
      const away = size * (0.94 + 0.03 * Math.sin(angle * 7) + 0.03 * Math.sin(angle * 11 + 1));
      path.lineTo(Math.cos(angle) * away + shift, Math.sin(angle) * away + shift);
    }
    context.fill(path);
  }
}

/** A piece of ice with flat sides, lighter towards the sun. */
function gem(context: Context, points: Points, x: number, y: number, line = 1.2): void {
  points.forEach(([px, py], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]!;
    const light = (-sun * ((px + nextX) / 2 - x + (py + nextY) / 2 - y)) / Math.hypot(px + nextX - 2 * x, py + nextY - 2 * y);
    context.fillStyle = light > 0.35 ? '#f2fcff' : light > -0.2 ? '#b9e6fa' : light > -0.55 ? '#74bfe8' : '#4a93cd';
    context.fill(shape([[x, y], [px, py], [nextX, nextY]]));
  });
  context.strokeStyle = INK;
  context.lineWidth = line;
  context.lineJoin = 'round';
  context.stroke(shape(points));
}

function drawFortress(context: Context): void {
  const around = (points: Points, color: string, depth: number, half = 0): void => {
    for (let i = 0; i < 6; i++) armor(context, shape(turned(points, ((i + half) * Math.PI) / 3)), color, depth, 1.3);
  };
  // Spires of ice behind the walls.
  for (let i = 0; i < 6; i++) {
    gem(context, turned([[-15, -46], [-9, -63], [0, -78], [9, -63], [15, -46]], (i * Math.PI) / 3), ...turned([[0, -58]], (i * Math.PI) / 3)[0]!);
  }
  around([[-12, -48], [-10, -64], [10, -64], [12, -48]], '#3a4d80', 2.4, 0.5);
  const ring = (size: number, half = 0): Points => Array.from({ length: 6 }, (_, i) => turned([[0, -size]], ((i + half) * Math.PI) / 3)[0]!);
  armor(context, shape(ring(64, 0.5)), '#2c3d6b', 4, 1.6);
  around([[-25, -47], [-22, -53], [22, -53], [25, -47], [19, -37], [-19, -37]], '#5675b4', 2.4);
  around([[-8, -51], [8, -51], [6, -41], [-6, -41]], WHITE, 1.4);
  // Towers on the corners.
  for (const [x, y] of ring(56, 0.5)) {
    armor(context, shape(ring(9).map(([dx, dy]) => [dx + x, dy + y] as const)), '#8b95aa', 2, 1.2);
    armor(context, shape(ring(5).map(([dx, dy]) => [dx + x, dy + y] as const)), '#3f5c9c', 1.2, 0.9);
  }
  armor(context, shape(ring(37, 0.5)), WHITE, 3, 1.5);
  armor(context, shape(ring(30, 0.5)), '#2c3d6b', 2, 1.1);
  // The castle of ice in the middle.
  for (let i = 0; i < 6; i++) gem(context, turned([[-8, -12], [-6, -22], [0, -28], [6, -22], [8, -12]], (i * Math.PI) / 3), ...turned([[0, -18]], (i * Math.PI) / 3)[0]!, 0.9);
  gem(context, ring(17, 0.5), -2, -3, 1.2);
  vents(context, 33, -5, 4, 10, '#ffa22b');
}

const drawIceBlock = (isCracked: boolean) => (context: Context): void => {
  gem(context, [[-29, 8], [-31, -3], [-22, -11], [-6, -14], [9, -13], [24, -10], [31, -2], [28, 9], [13, 6], [-12, 5]], -3, -4, 1.4);
  if (!isCracked) return;
  context.strokeStyle = '#1d4a7c';
  context.lineWidth = 1.5;
  context.stroke(new Path2D('M-20-11-14-4-19 1-13 6M4-13 1-6 8-1 5 6M24-10 18-4 22 1 18 7'));
};

/** Falls down in a wall. */
const drawIcicle = (context: Context): void => gem(context, [[-15, -12], [-5, -19], [9, -17], [17, -6], [13, 9], [2, 20], [-10, 12], [-17, 2]], -3, -4, 1.5);

/** A big gun of the fortress. */
function drawCannon(context: Context): void {
  guns(context, 4.5, -27, -3, 2, '#a9b3c6');
  plate(context, [[0, -11], [8, -9], [12, 0], [8, 10], [0, 12]], '#a23d3a', 2.2, 1.3);
  armor(context, oval(0, 3, 4.6), '#a23d3a', 1.2, 0.9);
}

function drawDragon(context: Context): void {
  const red = '#b8283e';
  const dark = '#7a1a38';
  const orange = '#ee7a3a';
  const ivory = '#f4ead6';
  // Hind legs with claws, folded against the body.
  pair(context, [[16, -44], [30, -42], [38, -28], [30, -22], [18, -26]], dark, 2, 1.2);
  pair(context, [[31, -33], [39, -31], [37, -16], [33, -11], [29, -22]], red, 1.6, 1.1);
  for (const x of [31, 35]) pair(context, [[x - 1.6, -16], [x + 1.6, -16], [x, -6]], ivory, 0.8, 0.8);
  // The body, with plates over its back.
  plate(context, [[0, -62], [13, -58], [22, -42], [27, -20], [23, 4], [13, 20], [0, 24]], red, 3, 1.4);
  vents(context, 19, -32, 6, 13, '#ffb52b', 4);
  pair(context, [[14, -18], [27, -24], [35, -12], [32, 2], [20, 8]], dark, 2.4, 1.3);
  pair(context, [[18, -14], [26, -18], [31, -10], [28, -3], [20, 0]], orange, 1.6, 1);
  for (const [y, width] of [[-52, 8], [-38, 11], [-23, 12.5], [-8, 12], [6, 10]] as const) {
    plate(context, [[0, y - 9], [width * 0.8, y - 7], [width, y + 2], [0, y + 9]], orange, 1.9, 1.1);
  }
  // Neck and head.
  plate(context, [[0, 12], [10, 13], [12, 26], [11, 38], [0, 40]], red, 2.2, 1.3);
  plate(context, [[0, 15], [5, 16], [6, 24], [0, 28]], orange, 1.3, 0.9);
  pair(context, [[10, 42], [17, 35], [25, 20], [25, 4], [31, 16], [30, 31], [22, 45], [14, 49]], ivory, 2.2, 1.2);
  pair(context, [[14, 48], [25, 44], [33, 47], [25, 53], [29, 58], [18, 59]], dark, 1.5, 1.1);
  plate(context, [[0, 36], [11, 38], [19, 49], [17, 61], [11, 70], [10, 82], [5, 88], [0, 89]], red, 2.6, 1.4);
  pair(context, [[5, 41], [12, 41], [18, 50], [15.6, 58], [8, 54]], dark, 1.5, 1);
  plate(context, [[0, 63], [6, 65], [6.4, 78], [0, 83]], orange, 1.5, 1);
  context.fillStyle = INK;
  for (const side of [-1, 1]) context.fill(oval(side * 6.6, 82, 1.5, 2.2));
  // Teeth along the jaw.
  for (const [x, y] of [[13.4, 66], [11.4, 72], [11, 78]] as const) pair(context, [[x - 1.6, y - 2], [x + 2.6, y], [x - 1.6, y + 2]], ivory, 0.5, 0.7);
  canopy(context, [[0, 43], [4, 44], [7, 51], [4, 62], [0, 64]], '#3d4a68', '#07080d');
  panels(context, [[[0, 36], [0, 43]], [[6, 65], [11, 70]]], 0.8);
}

/** A wing with long fingers and skin between them; its hinge is in the middle. */
function drawDragonWing(context: Context): void {
  const bone = '#8c1f3c';
  const skin = shape([[-6, 8], [24, 22], [54, 30], [98, 24], [136, -6], [114, -14], [110, -48], [86, -34], [72, -66], [50, -40], [30, -58], [18, -32], [-6, -24]]);
  armor(context, skin, '#ee7a3a', 3, 1.4);
  context.save();
  context.clip(skin);
  // Darker towards the body, with a hard edge.
  context.fillStyle = '#d2532f';
  context.fill(shape([[-10, 10], [54, 30], [70, -2], [48, -22], [20, -24], [-10, -30]]));
  context.restore();
  for (const [x, y] of [[110, -48], [72, -66], [30, -58]] as const) {
    const length = Math.hypot(x - 54, y - 27);
    const [side, along] = [(-(y - 27) / length) * 3.2, ((x - 54) / length) * 3.2];
    armor(context, shape([[54 + side, 27 + along], [x, y], [54 - side, 27 - along]]), bone, 1.1, 1);
  }
  armor(context, shape([[50, 22], [98, 16], [136, -6], [100, 27], [54, 34]]), bone, 1.8, 1.2);
  armor(context, shape([[-8, -4], [22, 9], [52, 20], [57, 30], [48, 35], [18, 24], [-8, 13]]), '#b8283e', 2.4, 1.3);
  armor(context, oval(53, 27, 7), '#7a1a38', 1.7, 1.1);
  armor(context, shape([[50, 32], [57, 32], [58, 46]]), '#f4ead6', 1, 0.9);
}

function drawDragonTail(context: Context): void {
  pair(context, [[6, -5], [16, -10], [13, 3], [7, 7]], '#7a1a38', 1.1, 1);
  plate(context, [[0, -11], [8, -8], [10, 2], [6, 10], [0, 11]], '#b8283e', 1.9, 1.2);
  plate(context, [[0, -9], [4, -6], [4.6, 2], [0, 7]], '#ee7a3a', 1.1, 0.9);
}

function drawStation(context: Context): void {
  const around = (points: Points, color: string, depth: number, half = 0): void => {
    for (let i = 0; i < 8; i++) armor(context, shape(turned(points, ((i + half) * Math.PI) / 4)), color, depth, 1.2);
  };
  const ring = (size: number): Points => Array.from({ length: 8 }, (_, i) => turned([[0, -size]], ((i + 0.5) * Math.PI) / 4)[0]!);
  around([[-9, -50], [-7, -64], [7, -64], [9, -50]], GRAPHITE, 2);
  armor(context, shape(ring(61)), '#343a56', 4, 1.6);
  around([[-20, -44], [-17, -53], [17, -53], [20, -44], [13, -35], [-13, -35]], '#69728f', 2.4);
  around([[-9, -50.6], [9, -50.6], [7, -42], [-7, -42]], VIOLET, 1.5);
  // Lit windows in the wall.
  for (let i = 0; i < 8; i++) {
    context.fillStyle = '#8ff4ff';
    for (const x of [-4.6, -1, 2.6]) context.fill(shape(turned([[x, -39.6], [x + 2, -39.6], [x + 2, -37.4], [x, -37.4]], (i * Math.PI) / 4)));
  }
  armor(context, shape(ring(37)), WHITE, 3, 1.5);
  armor(context, shape(ring(31)), '#343a56', 2.2, 1.1);
  around([[-9, -18], [-7, -28], [7, -28], [9, -18]], LIME, 1.6, 0.5);
  armor(context, shape(ring(20)), VIOLET, 2.6, 1.3);
  // The reactor.
  const reactor = shape([[0, -14], [9, -5], [9, 5], [0, 14], [-9, 5], [-9, -5]]);
  armor(context, reactor, '#232840', 1.6, 1.1);
  shine(context, shape([[0, -10], [6, -3.6], [6, 3.6], [0, 10], [-6, 3.6], [-6, -3.6]]), '#39e6ff', 5);
  context.fillStyle = 'rgb(255 255 255 / 0.85)';
  context.fill(shape([[0, -6], [3, -2], [3, 2], [0, 6], [-3, 2], [-3, -2]]));
}

/** The four arms that carry the generators, with a ring around the station. */
function drawArms(context: Context): void {
  const ring = new Path2D();
  ring.arc(0, 0, 80, 0, Math.PI * 2);
  for (const [width, color] of [[9, INK], [6.6, '#69728f'], [2, '#343a56']] as const) {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.stroke(ring);
  }
  for (let i = 0; i < 4; i++) {
    armor(context, shape(turned([[-9, -48], [-5, -94], [5, -94], [9, -48]], (i * Math.PI) / 2)), GRAPHITE, 2.2, 1.3);
    armor(context, shape(turned([[-3, -56], [-2, -88], [2, -88], [3, -56]], (i * Math.PI) / 2)), '#8b95aa', 1, 0.8);
    armor(context, shape(turned([[-7, -86], [7, -86], [7, -74], [-7, -74]], (i * Math.PI) / 2 + Math.PI / 4)), VIOLET, 1.6, 1.1);
  }
}

/** Points to the right, away from the station. */
const drawGenerator = (isBroken: boolean) => (context: Context): void => {
  const hull = isBroken ? '#3b3f52' : LIME;
  for (const side of [-1, 1]) armor(context, shape([[-12, side * 12], [4, side * 21], [17, side * 17], [13, side * 9], [-8, side * 6]]), isBroken ? '#2d3040' : GRAPHITE, 1.8, 1.2);
  armor(context, shape([[-18, -9], [-4, -15], [12, -13], [22, -5], [22, 5], [12, 13], [-4, 15], [-18, 9]]), hull, 2.6, 1.4);
  const cell = (size: number): Path2D => shape([[1 - size, 0], [1 - size * 0.5, -size * 0.8], [1 + size * 0.5, -size * 0.8], [1 + size, 0], [1 + size * 0.5, size * 0.8], [1 - size * 0.5, size * 0.8]]);
  armor(context, cell(11), '#232840', 1.6, 1.1);
  if (isBroken) {
    context.strokeStyle = '#ff9a3c';
    context.lineWidth = 1.6;
    context.stroke(new Path2D('M-12-6-5-2-8 4M6-9 3-2 9 3 5 9M14-6 12 1 17 4'));
    return;
  }
  shine(context, cell(7.6), '#39e6ff', 4);
  context.fillStyle = '#232840';
  for (const x of [-2.6, 2.4]) context.fillRect(x, -7, 2, 14);
};

/** Nose up. */
function drawMissile(context: Context): void {
  pair(context, [[2, 3], [6, 8], [6, 11], [2, 9]], '#d8303a', 1, 0.9);
  plate(context, [[0, -11], [2.4, -7], [3, -2], [3, 8], [2, 10], [0, 10]], WHITE, 1.2, 1);
  paint(context, [[0, -10.4], [2, -7], [2.4, -4.6], [0, -4.6]], '#2b57d6');
  paint(context, [[0, 3], [2.5, 3], [2.5, 5], [0, 5]], '#2b57d6');
}

/** A small copy of the ship. Nose up. */
function drawDrone(context: Context): void {
  const blue = '#2b57d6';
  plate(context, [[0, 6], [2.6, 7], [2.8, 12], [0, 12.5]], DARK, 1, 1);
  pair(context, [[2, -2], [6, 2], [11, 8], [11.5, 13], [7, 10.5], [2, 10]], WHITE, 1.3, 1);
  pair(context, [[8.4, 5], [11, 8], [11.5, 13], [8.8, 11.4]], blue, 1, 0.9);
  paint(context, [[5, 2], [6.6, 3.4], [6.6, 9.6], [5, 9.6]], RED);
  plate(context, [[0, -15], [1.6, -10], [3.2, -4], [3.6, 3], [2.6, 9], [0, 10.5]], WHITE, 1.3, 1);
  plate(context, [[0, -15], [1.6, -10], [2, -8], [0, -7]], RED, 0.8, 0.9);
  canopy(context, [[0, -5.5], [1.7, -2.5], [1.7, 1.5], [0, 3]], '#35d6c8');
}

// ---- Pick-ups ----

const PICKUPS: Record<PickupKind, { color: string; sign: string; isFilled?: boolean; size?: number }> = {
  power: { color: '#f58a1f', sign: 'M-5-.8 0-6.8 5-.8M-5 4.2 0-1.8 5 4.2' },
  missiles: { color: '#16a35c', size: 0.82, sign: 'M0-10.4C1.1-8.8 1.5-7.6 1.5-6.2V2.3L4.8 5.3V7.4H1.5L1.9 8.8H-1.9L-1.5 7.4H-4.8V5.3L-1.5 2.3V-6.2C-1.5-7.6-1.1-8.8 0-10.4z', isFilled: true },
  laser: { color: '#8a3fe0', size: 0.82, sign: 'M0-3.5V9M0-9.5V-8.5M-6.5-3.5H-5M5-3.5H6.5M-4.8-8.3-4-7.5M4.8-8.3 4-7.5M-4.8 1.3-4 .5M4.8 1.3 4 .5' },
  wave: { color: '#7fc41c', sign: 'M-2.7 6.7C-7 3 1.6 0-2.7-3.1-4.1-4.5-3.4-5.9-2.7-6.8M2.7 6.7C-1.6 3 7 0 2.7-3.1 1.3-4.5 2-5.9 2.7-6.8' },
  drones: { color: '#e8b400', size: 0.82, sign: 'M-5.5-7.5-3.7-2-.8 3-1.5 5-4 4.5-5.5 7-7 4.5-9.5 5-10.2 3-7.3-2zM5.5-7.5 7.3-2 10.2 3 9.5 5 7 4.5 5.5 7 4 4.5 1.5 5 .8 3 3.7-2z', isFilled: true },
  shield: { color: '#2f7df0', sign: 'M0-7 6-4V0C6 4 3 6 0 8-3 6-6 4-6 0V-4z' },
};

const drawPickup = (kind: PickupKind) => (context: Context): void => {
  const { color, sign, isFilled, size: signSize = 1 } = PICKUPS[kind];
  const hexagon = (size: number): Path2D => shape([[0, -size], [size * 0.87, -size / 2], [size * 0.87, size / 2], [0, size], [-size * 0.87, size / 2], [-size * 0.87, -size / 2]]);
  shine(context, hexagon(16), color, 2);
  armor(context, hexagon(16.5), WHITE, 2, 1.3);
  armor(context, hexagon(12.5), color, 2, 1.1);
  context.scale(signSize, signSize);
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const [width, ink] of [[isFilled ? 1.7 : 4.4, INK], [isFilled ? 0.4 : 2.3, 'white']] as const) {
    context.strokeStyle = ink;
    context.fillStyle = ink;
    context.lineWidth = width;
    context.stroke(new Path2D(sign));
    if (isFilled) context.fill(new Path2D(sign));
  }
};

// ---- All together ----

export function recolor(image: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const canvas = createCanvas(image.width, image.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function create(width: number, height: number, scale: number, draw: (context: Context) => void, turned = false): Sprite {
  const image = createCanvas(width * scale, height * scale);
  const context = image.getContext('2d')!;
  context.setTransform(scale, 0, 0, scale, image.width / 2, image.height / 2);
  if (turned) context.rotate(Math.PI);
  sun = turned ? -1 : 1;
  draw(context);
  return { image, width, height, white: recolor(image, 'white'), shadow: recolor(image, 'black') };
}

/** A round glow: white in the middle, then the color, then nothing. */
function glow(size: number, scale: number, color: string, middle = 0.25): HTMLCanvasElement {
  const canvas = createCanvas(size * scale, size * scale);
  const context = canvas.getContext('2d')!;
  const half = canvas.width / 2;
  const gradient = context.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'white');
  gradient.addColorStop(middle, `rgb(${color})`);
  gradient.addColorStop(1, `rgb(${color} / 0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

function bullet(scale: number): HTMLCanvasElement {
  const canvas = createCanvas(24 * scale, 24 * scale);
  const context = canvas.getContext('2d')!;
  context.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
  context.drawImage(glow(24, scale, '255 40 90', 0.3), -12, -12, 24, 24);
  // A dark edge keeps it visible above every landscape.
  context.fillStyle = '#5c0024';
  context.fill(oval(0, 0, 6.2));
  context.fillStyle = '#ff3d74';
  context.fill(oval(0, 0, 5.2));
  context.fillStyle = 'white';
  context.fill(oval(0, 0, 2.9));
  return canvas;
}

const ENEMIES: Record<Theme, Record<'light' | 'medium' | 'heavy' | 'ground', [number, number, (context: Context, part: number) => void]>> = {
  earth: { light: [46, 46, drawFighter], medium: [66, 52, drawGunship], heavy: [128, 68, drawBomber], ground: [36, 44, drawTank] },
  ocean: { light: [50, 50, drawManta], medium: [60, 48, drawDiver], heavy: [128, 72, drawCatamaran], ground: [28, 56, drawBoat] },
  desert: { light: [46, 46, drawScarab], medium: [34, 62, drawDragonfly], heavy: [128, 80, drawScorpion], ground: [38, 50, drawRover] },
  arctic: { light: [26, 54, drawPenguin], medium: [30, 46, drawFlakeHull], heavy: [116, 128, drawMammoth], ground: [40, 58, drawSnowcat] },
  volcano: { light: [50, 44, drawBat], medium: [34, 60, drawPhoenix], heavy: [100, 106, drawTurtle], ground: [40, 50, drawDriller] },
  orbit: { light: [48, 48, drawDart], medium: [30, 46, drawProbe], heavy: [128, 90, drawCruiser], ground: [42, 50, drawCarriage] },
  asteroids: { light: [44, 46, drawHornet], medium: [60, 46, drawGrinder], heavy: [128, 84, drawHauler], ground: [38, 46, drawCart] },
  moon: { light: [46, 42, drawMite], medium: [38, 46, drawPrismHull], heavy: [128, 86, drawCrab], ground: [40, 48, drawBuggy] },
  jungle: { light: [32, 46, drawWasp], medium: [56, 56, drawPod], heavy: [120, 92, drawBeetle], ground: [40, 58, drawCrawler] },
  mothership: { light: [46, 46, drawBlade], medium: [36, 46, drawSentinel], heavy: [128, 90, drawDestroyer], ground: [42, 48, drawSentry] },
};

// ---- Super heavy tanks ----

const TRACK = '#272c42';

/** The big brother of the normal tank: wide tracks under red side plates. */
function drawFieldTank(context: Context, part: number): void {
  const track: Points = [[13, -31], [25, -31], [28, -26], [28, 25], [25, 31], [13, 31]];
  pair(context, track, TRACK, 1.6);
  treads(context, track, [18, 27], 4, '#717a98', part);
  plate(context, [[0, -33], [11, -34], [18, -23], [18, 23], [12, 32], [0, 33]], '#c79a4b', 2.6);
  plate(context, [[0, -33], [11, -34], [15.4, -27], [0, -23]], DARK, 1.3, 1);
  // Plates over the tracks, with a gap in the middle.
  pair(context, [[14, -25], [21, -22], [23, -17], [23, -3], [14, -2]], '#8c3b34', 1.5, 1);
  pair(context, [[14, 2], [23, 3], [23, 17], [21, 21], [14, 23]], '#8c3b34', 1.5, 1);
  panels(context, [[[0, 16], [18, 16]], [[18.6, -19], [18.6, -5]], [[18.6, 5], [18.6, 18]]]);
  vents(context, 7, 20, 6, 7, '#ffa22b', 2);
}

/** An armored gunship of the sea: a broad hull with a red bow, and a float on each side. */
function drawWarship(context: Context): void {
  pair(context, [[17, -8], [27, -5], [27, 6], [17, 8]], DARK, 1.3, 1);
  pair(context, [[24, -24], [28, -13], [28.4, 20], [26, 27], [21, 27], [20, -12]], '#77839c', 1.6);
  pair(context, [[24, -24], [28, -13], [28, -8], [20.2, -8], [20, -12]], RED, 1.1, 0.9);
  plate(context, [[0, -37], [6, -28], [13, -15], [17, 0], [17, 21], [13, 33], [0, 35]], '#77839c', 2.6);
  plate(context, [[0, -37], [6, -28], [10, -20.6], [0, -16]], RED, 1.5);
  plate(context, [[0, -14], [8, -12], [12.6, -1], [13, 19], [10, 29], [0, 30]], '#c9d2e0', 1.8);
  panels(context, [[[0, 16], [13, 16]]]);
  vents(context, 5.6, 20, 5, 6, '#ffa22b', 2);
}

/** A desert cruiser on six balloon tires, with a white nose and sand-colored covers. */
function drawDesertTank(context: Context, part: number): void {
  for (const y of [-22, 0, 22]) {
    const wheel: Points = [[13, y - 9], [24, y - 9], [28, y - 5.5], [28, y + 5.5], [24, y + 9], [13, y + 9]];
    pair(context, wheel, '#2c3040', 1.6);
    treads(context, wheel, [19, 27], 3.6, '#6a7188', part);
  }
  plate(context, [[0, -35], [10, -32], [17, -18], [18, 18], [12, 32], [0, 34]], '#54709e', 2.6);
  plate(context, [[0, -35], [10, -32], [14.4, -23], [0, -19]], WHITE, 1.5);
  // Covers over the wheels in the middle.
  pair(context, [[14, -11], [21, -8], [22, 8], [14, 11]], '#d9a860', 1.6, 1);
  panels(context, [[[0, 16], [18, 16]], [[18, -5], [18.4, 5]]]);
  vents(context, 7, 20, 6, 7, '#ffa22b', 2);
}

/** A snow crawler: a wide plow, heavy tracks, and white stripes over its orange armor. */
function drawArcticTank(context: Context, part: number): void {
  const track: Points = [[13, -25], [25, -25], [28, -20], [28, 26], [25, 31], [13, 31]];
  pair(context, track, TRACK, 1.6);
  treads(context, track, [18, 27], 3.6, '#717a98', part);
  plate(context, [[0, -37], [15, -35], [28.6, -29], [27, -24], [14, -29], [0, -31]], STEEL, 1.7);
  plate(context, [[0, -29], [11, -28], [18, -18], [18, 22], [12, 31], [0, 33]], '#e8682f', 2.6);
  plate(context, [[0, -29], [11, -28], [15, -22], [0, -19]], DARK, 1.3, 1);
  pair(context, [[14, -14], [21, -11], [22, 10], [18, 14], [14, 14]], WHITE, 1.6, 1);
  paint(context, [[11, 16], [15, 16], [15, 23], [11, 28]], WHITE);
  panels(context, [[[0, 16], [18, 16]], [[17.6, -6], [18, 7]]]);
  vents(context, 5.6, 20, 5.4, 7, '#ffa22b', 2);
}

/** A crawler for the lava: two wide tracks, a dozer blade and hot vents. */
function drawMagmaTank(context: Context, part: number): void {
  const track: Points = [[13, -27], [25, -27], [28, -22], [28, 25], [25, 30], [13, 30]];
  pair(context, track, TRACK, 1.6);
  treads(context, track, [18, 27], 3.6, '#717a98', part);
  // The blade, with its arms.
  pair(context, [[8, -32], [12, -32], [12, -22], [8, -22]], DARK, 1.2, 1);
  plate(context, [[0, -36], [22, -35], [27, -32], [26, -29], [20, -30], [0, -31]], STEEL, 1.5);
  plate(context, [[0, -27], [12, -26], [19, -16], [19, 20], [13, 29], [0, 31]], '#e2a233', 2.4);
  plate(context, [[0, -27], [12, -26], [16, -20], [0, -18]], DARK, 1.3);
  pair(context, [[14, -12], [22, -12], [23, -9], [23, 4], [20, 7], [14, 7]], '#56505f', 1.4, 1);
  for (const x of [-10, -4, 2, 8]) {
    context.fillStyle = TRACK;
    context.fill(shape([[x - 1, 20], [x + 1.6, 20], [x + 4, 15.4], [x + 1.4, 15.4]]));
  }
  panels(context, [[[0, 14.6], [18, 14.6]], [[0, 20.8], [17, 20.8]]]);
  vents(context, 7, 23, 6, 5, '#ffa22b', 2);
}

/** An armored train on four trucks, for the rail between the stations. */
function drawRailTank(context: Context): void {
  for (const y of [-21, 20]) {
    pair(context, [[12, y - 9], [23, y - 8], [27, y - 3], [27, y + 4], [23, y + 9], [12, y + 9]], DARK, 1.5, 1);
    pair(context, [[19, y - 4], [24, y - 3], [24, y + 3], [19, y + 4]], STEEL, 1, 0.8);
  }
  plate(context, [[0, -34], [8, -33], [17, -23], [17, 22], [10, 32], [0, 34]], '#69728f', 2.6);
  plate(context, [[0, -34], [8, -33], [13.6, -26], [0, -23]], LIME, 1.3, 1);
  pair(context, [[14, -13], [22, -10], [22, 10], [14, 13]], '#4d556f', 1.6, 1);
  paint(context, [[16, -7], [19.6, -5.6], [19.6, 5.6], [16, 7]], VIOLET);
  plate(context, [[0, 27], [9, 26], [6, 32], [0, 33]], VIOLET, 1.1, 0.9);
  panels(context, [[[0, 15], [17, 15]], [[0, -17], [16, -17]]]);
  vents(context, 7, 18, 6, 5, '#7ff0ff', 2);
}

/** A mine train that carries its armor: plates of ore steel, and crystals in the back. */
function drawOreTank(context: Context): void {
  for (const y of [-31, 31]) plate(context, [[0, y - 4], [11, y - 4], [14, y], [11, y + 4], [0, y + 4]], DARK, 1.4, 1);
  pair(context, [[16, -25], [24, -21], [26, -12], [26, -2], [16, -1]], PINE, 1.6);
  pair(context, [[16, 1], [26, 2], [26, 14], [24, 22], [16, 26]], PINE, 1.6);
  plate(context, [[0, -32], [14, -31], [19, -24], [19, 25], [14, 32], [0, 33]], ORANGE, 2.6);
  plate(context, [[0, -32], [14, -31], [16.6, -27], [0, -24]], DARK, 1.2, 1);
  plate(context, [[0, 15], [14, 15], [14, 28], [0, 29]], '#3b2f3a', 1.6);
  for (const [x, y, size] of [[-9, 20, 4], [-1, 19, 4.4], [8, 21, 4.2], [-5, 25, 3.6], [4, 25.4, 3.8]] as const) {
    armor(context, shape([[x - size, y], [x - size * 0.3, y - size], [x + size, y - size * 0.4], [x + size * 0.7, y + size * 0.8], [x - size * 0.5, y + size]]), '#57c7d8', 1, 0.7);
  }
  panels(context, [[[0, -17], [19, -17]], [[21, -20], [21, -4]], [[21, 5], [21, 20]]]);
}

/** Eight large wheels, each with its own guard. */
function drawMoonTank(context: Context, part: number): void {
  for (const y of [-25, -8.4, 8.4, 25]) {
    const wheel: Points = [[14, y - 7], [25, y - 7], [28, y - 4.6], [28, y + 4.6], [25, y + 7], [14, y + 7]];
    pair(context, wheel, STEEL, 1.4, 1);
    treads(context, wheel, [19, 27], 4, DARK, part);
  }
  plate(context, [[0, -34], [10, -32], [18, -22], [18, 22], [11, 32], [0, 34]], MAGENTA, 2.6);
  plate(context, [[0, -34], [10, -32], [14, -27], [0, -22]], NIGHT, 1.4, 1);
  pair(context, [[14, -17], [21, -14], [21, -3], [14, -1]], NIGHT, 1.3, 1);
  pair(context, [[14, 1], [21, 3], [21, 14], [14, 17]], NIGHT, 1.3, 1);
  panels(context, [[[0, 16], [17, 16]]]);
  vents(context, 7, 20, 6, 7, '#8ff4ff', 2);
}

/** A giant wood louse: shells over shells, and bark with treads below. */
function drawJungleTank(context: Context, part: number): void {
  const feet: Points = [[14, -28], [24, -28], [28, -22], [28, 22], [24, 29], [14, 29]];
  pair(context, feet, BARK, 1.6);
  treads(context, feet, [19, 27], 5, '#8d7fb4', part);
  plate(context, [[0, -36], [9, -33], [16, -23], [0, -18]], AMBER, 1.8);
  for (const [y, width] of [[-20, 17], [-6, 21], [8, 21], [21, 17]] as const) plate(context, [[0, y - 9], [width * 0.75, y - 8], [width, y + 1], [width * 0.85, y + 8], [0, y + 10]], LEAF, 2.3);
  for (const y of [-6, 8]) pair(context, [[14, y - 3], [18, y - 1], [17, y + 4], [13.6, y + 3]], AMBER, 1, 0.8);
  plate(context, [[0, 27], [9, 28], [6, 33], [0, 34]], AMBER, 1.4);
}

/** The guard of the mothership: four separate tracks under black and red armor. */
function drawMothershipTank(context: Context, part: number): void {
  for (const [top, bottom] of [[-32, -4], [4, 32]] as const) {
    const track: Points = [[13, top], [24, top], [28, top + 5], [28, bottom - 5], [24, bottom], [13, bottom]];
    pair(context, track, '#232636', 1.6);
    treads(context, track, [19, 27], 3.8, '#747995', part);
  }
  plate(context, [[0, -33], [11, -30], [18, -17], [18, 17], [11, 30], [0, 33]], COAL, 2.6);
  pair(context, [[9, -26], [20, -16], [23, -5], [23, 5], [20, 16], [11, 24], [14, 0]], CRIMSON, 1.8);
  plate(context, [[0, -33], [9, -30.6], [7, -22], [0, -19]], BONE, 1.3, 1);
  plate(context, [[0, 25], [7, 24], [5, 31], [0, 32]], BONE, 1.1, 0.9);
  panels(context, [[[18, -12], [18, 12]]]);
  vents(context, 6, 17, 5, 7, '#ff8ad8', 3);
}

/** The same double barrel everywhere, so it is clear what is coming. */
function drawTankTurret(context: Context): void {
  guns(context, 6, -36, -6, 2.3);
  pair(context, [[2.6, -15], [9.4, -15], [9.4, -7], [2.6, -7]], DARK, 1.2, 0.9);
  plate(context, [[0, -12], [9, -11], [14, -3], [13, 7], [8, 13], [0, 14]], '#a23d3a', 2.3);
  panels(context, [[[0, -5], [12, -5]]]);
  armor(context, oval(0, 4, 4.6), '#a23d3a', 1.2, 0.9);
}

const TANKS: Record<Theme, (context: Context, part: number) => void> = {
  earth: drawFieldTank, ocean: drawWarship, desert: drawDesertTank, arctic: drawArcticTank,
  volcano: drawMagmaTank, orbit: drawRailTank, asteroids: drawOreTank, moon: drawMoonTank, jungle: drawJungleTank, mothership: drawMothershipTank,
};

/** How far a vehicle drives before its treads look the same again. Without one nothing turns. */
export const TREADS: Partial<Record<Theme, number>> = { earth: 4, desert: 3.6, arctic: 3.6, volcano: 3.6, moon: 4, jungle: 5, mothership: 3.8 };
const TREAD_STEPS = 8;

type Draw = (context: Context) => void;
/** Flies nose down, so it is turned. */
const BOSS_SPRITES: Record<BossKind, [width: number, height: number, draw: Draw, isTurned?: boolean]> = {
  bomber: [260, 136, drawBossBomber, true],
  kraken: [132, 164, drawKraken],
  worm: [146, 146, drawWormHead],
  fortress: [168, 168, drawFortress],
  dragon: [84, 184, drawDragon],
  station: [136, 136, drawStation],
  giant: [188, 140, drawGiant],
  spider: [84, 184, drawSpider],
  queen: [100, 196, drawQueen],
  core: [124, 124, drawCore],
};
/** What moves on its own, and is only needed in some levels. */
const PARTS = {
  rotor: [20, 20, drawRotor],
  fin: [44, 44, drawFin, true],
  tentacle: [24, 24, drawTentacle],
  wing: [60, 14, drawWing],
  tail: [20, 18, drawTail],
  sting: [16, 28, drawSting],
  teeth: [84, 84, drawTeeth(14, 34, 21)],
  innerTeeth: [56, 56, drawTeeth(9, 22, 12)],
  segment: [126, 54, drawSegment],
  crater: [190, 190, drawCrater],
  flipper: [44, 14, drawFlipper],
  flake: [74, 74, drawFlake],
  trunk: [18, 16, drawTrunk],
  iceBlock: [68, 34, drawIceBlock(false)],
  crackedIce: [68, 34, drawIceBlock(true)],
  icicle: [40, 44, drawIcicle],
  cannon: [28, 60, drawCannon, true],
  feathers: [80, 72, drawFeathers],
  paddle: [70, 24, drawPaddle],
  drill: [18, 30, drawDrill(0), true],
  drill2: [18, 30, drawDrill(1 / 3), true],
  drill3: [18, 30, drawDrill(2 / 3), true],
  meteor: [40, 40, drawMeteor],
  dragonWing: [280, 140, drawDragonWing],
  dragonTail: [36, 26, drawDragonTail],
  panel: [38, 26, drawPanel],
  gyro: [36, 36, drawGyro],
  arms: [200, 200, drawArms],
  generator: [48, 48, drawGenerator(false)],
  brokenGenerator: [48, 48, drawGenerator(true)],
  rock: [60, 60, drawRock(0.4)],
  rock2: [60, 60, drawRock(2.9)],
  saw: [44, 44, drawSaw],
  giantArm: [30, 54, drawGiantArm],
  giantDrill: [44, 74, drawGiantDrill(0)],
  giantDrill2: [44, 74, drawGiantDrill(1 / 3)],
  giantDrill3: [44, 74, drawGiantDrill(2 / 3)],
  prism: [70, 70, drawPrism],
  spiderThigh: [20, 64, drawSpiderThigh],
  spiderShin: [16, 68, drawSpiderShin],
  crystal: [40, 40, drawCrystal],
  waspWing: [44, 16, drawWaspWing],
  vine: [12, 14, drawVine],
  queenWing: [224, 76, drawQueenWing],
  queenTail: [50, 30, drawQueenTail],
  spore: [28, 28, drawSpore],
  tankTurret: [32, 76, drawTankTurret, true],
  hullGun: [62, 54, drawHullGun, true],
  barrel: [18, 68, drawBarrel, true],
  shell: [28, 28, drawShell],
  halo: [72, 72, drawHalo],
  coreFrame: [190, 190, drawCoreFrame],
  corePlate: [34, 72, drawCorePlate(false)],
  crackedPlate: [34, 72, drawCorePlate(true)],
} as const satisfies Record<string, readonly [width: number, height: number, draw: Draw, isTurned?: boolean]>;

/** Also for the explanation on the page. */
export const createPickup = (kind: PickupKind, scale: number): Sprite => create(38, 38, scale, drawPickup(kind));

/** Also for the loading screen and the lives. */
export const createShip = (power: number, scale: number): Sprite => create(72, 76, scale, drawShip(power));

export type Sprites = ReturnType<typeof createSprites>;

export function createSprites(theme: Theme, bossKind: BossKind, scale: number) {
  const parts = new Map<keyof typeof PARTS, Sprite>();
  const enemy = (kind: keyof (typeof ENEMIES)[Theme], part = 0): Sprite => {
    const [width, height, draw] = ENEMIES[theme][kind];
    return create(width, height, scale, (context) => draw(context, part), true);
  };
  const tank = TANKS[theme];
  const positions = TREADS[theme] ? TREAD_STEPS : 1;
  return {
    /** One for each step of firepower. */
    ships: [1, 2, 3, 4, 5].map((power) => createShip(power, scale)),
    enemies: { light: enemy('light'), medium: enemy('medium'), heavy: enemy('heavy'), ground: enemy('ground') },
    /** The ground enemy with its treads in every position. */
    vehicles: Array.from({ length: positions }, (_, i) => enemy('ground', i / TREAD_STEPS)),
    tanks: Array.from({ length: positions }, (_, i) => create(60, 76, scale, (context) => tank(context, i / TREAD_STEPS), true)),
    /** Made when it is needed for the first time. */
    part: (name: keyof typeof PARTS): Sprite => {
      let sprite = parts.get(name);
      if (!sprite) {
        const [width, height, draw, isTurned = false]: readonly [number, number, Draw, boolean?] = PARTS[name];
        parts.set(name, (sprite = create(width, height, scale, draw, isTurned)));
      }
      return sprite;
    },
    turret: create(20, 40, scale, drawTurret, true),
    boss: create(BOSS_SPRITES[bossKind][0], BOSS_SPRITES[bossKind][1], scale, BOSS_SPRITES[bossKind][2], BOSS_SPRITES[bossKind][3]),
    pickups: {
      power: createPickup('power', scale),
      shield: createPickup('shield', scale),
      missiles: createPickup('missiles', scale),
      laser: createPickup('laser', scale),
      wave: createPickup('wave', scale),
      drones: createPickup('drones', scale),
    },
    missile: create(16, 26, scale, drawMissile),
    drone: create(28, 34, scale, drawDrone),
    bullet: bullet(scale),
    // Darker above ice and clouds, where light blue would not stand out.
    shot: glow(20, scale, theme === 'arctic' || theme === 'moon' ? '0 60 235' : theme === 'orbit' ? '0 105 255' : '20 150 255', 0.45),
    danger: glow(64, 1, '255 30 70', 0),
    flame: glow(24, scale, '70 150 255', 0.3),
    exhaust: glow(24, scale, '255 120 40', 0.3),
    green: glow(24, scale, '120 255 90', 0.3),
    pink: glow(64, scale, '255 90 210', 0.3),
    fire: glow(64, scale, '255 140 40', 0.22),
    foam: glow(32, 1, '225 245 248', 0.1),
    dust: glow(64, 1, '214 168 112', 0),
    snow: glow(64, 1, '240 249 255', 0.1),
    ash: glow(64, 1, '176 164 178', 0),
    smoke: glow(64, 1, '52 48 50', 0),
    flash: glow(64, scale, '255 225 170', 0.35),
  };
}
