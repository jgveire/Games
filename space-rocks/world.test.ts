import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROCKS, World, turnTowards } from './world.ts';
import type { GameEvent, Rock, Size } from './world.ts';

const idle = { turn: 0, fire: false };
const UP = -Math.PI / 2;

/** Always the same numbers, so a test can't fail by chance. */
function numbers(seed = 1): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const rock = (size: Size, x: number, y: number, vx = 0, vy = 0): Rock =>
  ({ size, x, y, vx, vy, corners: [1, 1, 1], angle: 0, spin: 0 });

/** A game in wave 1 with only the given rocks. */
function worldWith(...rocks: Rock[]): World {
  const world = new World(numbers());
  world.step(0.6, idle);
  for (let i = 0; i < 10; i++) world.step(1, idle);
  Object.assign(world, { rocks, score: 0, lives: 3, safe: 0, hasBomb: true, boosters: [], angle: UP });
  assert.equal(world.wave, 1);
  return world;
}

function run(world: World, seconds: number, controls: Parameters<World['step']>[1]): GameEvent[] {
  const events: GameEvent[] = [];
  for (let time = 0; time < seconds; time += 0.05) events.push(...world.step(0.05, controls));
  return events;
}

test('turns along the shortest way', () => {
  assert.equal(turnTowards(0, 1, 0.5), 0.5);
  assert.ok(Math.abs(turnTowards(0, 0.2, 0.5) - 0.2) < 0.0001);
  assert.ok(turnTowards(3, -3, 0.1) > 3);
});

test('aims at an angle on a phone and turns with the keyboard', () => {
  const world = worldWith();
  run(world, 0.5, { aim: 0, turn: 0, fire: false });
  assert.ok(Math.abs(world.angle) < 0.001);
  run(world, 0.2, { turn: 1, fire: false });
  assert.ok(world.angle > 0.5);
});

test('a large rock splits in two, twice, and then is gone', () => {
  for (const [size, pieces] of [['large', 'medium'], ['medium', 'small'], ['small', undefined]] as const) {
    const world = worldWith(rock(size, 0, -120));
    world.step(0.01, { turn: 0, fire: true });
    run(world, 0.4, idle);
    assert.deepEqual(world.rocks.map((piece) => piece.size), pieces ? [pieces, pieces] : []);
    assert.equal(world.score, ROCKS[size].points);
  }
});

test('a rock that flies past comes back', () => {
  const world = worldWith(rock('small', 190, 150, 60, 0));
  run(world, 2, idle);
  assert.equal(world.rocks.length, 1);
  assert.ok(world.rocks[0]!.vx < 0);
});

test('a hit costs a life, gives a new bomb and a moment of safety', () => {
  const world = worldWith(rock('small', 0, 30, 0, -50), rock('small', 30, 0, -50, 0));
  world.hasBomb = false;
  const events = run(world, 1, idle);
  assert.equal(world.lives, 2);
  assert.equal(world.hasBomb, true);
  assert.equal(events.filter((event) => event.type === 'hit').length, 1);
});

test('a shield stops one hit', () => {
  const world = worldWith(rock('small', 0, 30, 0, -50));
  world.hasShield = true;
  run(world, 0.5, idle);
  assert.equal(world.lives, 3);
  assert.equal(world.hasShield, false);
});

test('the game is over after the last life and then stands still', () => {
  const world = worldWith(rock('small', 0, 30, 0, -50));
  world.lives = 1;
  assert.ok(run(world, 1, idle).some((event) => event.type === 'over'));
  assert.ok(world.isOver);
  assert.deepEqual(world.step(1, { turn: 0, fire: true }), []);
  assert.deepEqual(world.useBomb(), []);
});

test('the bomb clears everything once', () => {
  const world = worldWith(rock('large', 100, 100), rock('small', -100, 0));
  world.ufo = { x: 50, y: -100, vx: 50, vy: 0, nextShot: 1 };
  world.ufoShots = [{ x: 80, y: 0, vx: 0, vy: 0 }];
  world.useBomb();
  assert.equal(world.rocks.length + world.ufoShots.length, 0);
  assert.equal(world.ufo, undefined);
  assert.equal(world.score, 20 + 100 + 200);
  assert.deepEqual(world.useBomb(), []);
});

test('shooting a booster collects it', () => {
  const world = worldWith(rock('small', 150, 150));
  world.boosters = [{ x: 0, y: -80, vx: 0, vy: 0, kind: 'triple', timeLeft: 5 }];
  world.step(0.01, { turn: 0, fire: true });
  run(world, 0.3, idle);
  assert.ok(world.triple > 9);
  world.shots = [];
  world.step(0.01, { turn: 0, fire: true });
  assert.equal(world.shots.length, 3);
});

test('a cleared wave is followed by a bigger one', () => {
  const world = worldWith();
  const events = run(world, 2.5, idle);
  assert.ok(events.some((event) => event.type === 'wave'));
  assert.equal(world.wave, 2);
});
