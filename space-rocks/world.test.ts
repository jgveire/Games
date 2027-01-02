import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROCKS, World, themeOf, turnTowards } from './world.ts';
import type { GameEvent, Rock, RockKind, Size } from './world.ts';

const idle = { turn: 0, fire: false };
const UP = -Math.PI / 2;

/** Always the same numbers, so a test can't fail by chance. */
function numbers(seed = 1): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const rock = (size: Size, x: number, y: number, vx = 0, vy = 0, kind: RockKind = 'plain', hits = 1): Rock =>
  ({ size, kind, hits, passes: 0, x, y, vx, vy, corners: [1, 1, 1], angle: 0, spin: 0 });

/** A game in wave 1 with only the given rocks. */
function worldWith(...rocks: Rock[]): World {
  const world = new World(numbers());
  world.step(0.6, idle);
  for (let i = 0; i < 10; i++) world.step(1, idle);
  Object.assign(world, { rocks, score: 0, lives: 3, safe: 0, charge: 1, chain: 0, boosters: [], angle: UP });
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
  run(world, 0.1, { turn: 1, fire: false });
  const tap = world.angle;
  assert.ok(tap > 0.05 && tap < 0.15, 'a tap is a small correction');
  run(world, 0.5, { turn: 1, fire: false });
  assert.ok(world.angle > tap + 1, 'holding the key turns fast');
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
  world.charge = 0;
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
  world.ufos = [{ x: 50, y: -100, vx: 50, vy: 0, nextShot: 1 }];
  world.ufoShots = [{ x: 80, y: 0, vx: 0, vy: 0 }];
  world.useBomb();
  assert.equal(world.rocks.length + world.ufoShots.length, 0);
  assert.equal(world.ufos.length, 0);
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

/** Fires one shot up and waits until it has hit. */
function shootUp(world: World): GameEvent[] {
  world.step(0.01, { turn: 0, fire: true });
  return run(world, 0.4, idle);
}

test('quick hits raise the multiplier, and waiting ends it', () => {
  const world = worldWith(rock('small', 0, -120), rock('small', 190, 190));
  world.chain = 5;
  world.comboTime = 1;
  shootUp(world);
  assert.equal(world.score, 200);
  run(world, 2.1, idle);
  assert.equal(world.multiplier, 1);
});

test('a rock close to the ship counts double', () => {
  const world = worldWith(rock('small', 0, -70));
  shootUp(world);
  assert.equal(world.score, 200);
});

test('pieces of a rock close to the ship never hit it', () => {
  for (let seed = 1; seed < 40; seed++) {
    const world = worldWith(rock('large', 0, -80, 0, 30));
    Object.assign(world, { random: numbers(seed) });
    shootUp(world);
    assert.equal(world.rocks.length, 2);
    run(world, 2, idle);
    assert.equal(world.lives, 3);
  }
});

test('an explosive rock takes its neighbours with it, in a chain', () => {
  const world = worldWith(
    rock('large', 0, -130, 0, 0, 'explosive'), rock('large', 100, -130),
    rock('medium', -110, -130, 0, 0, 'explosive'), rock('small', -190, -60), rock('small', 190, 190));
  shootUp(world);
  assert.deepEqual(world.rocks.map(({ x }) => x), [190]);
});

test('an armored rock takes more hits', () => {
  const world = worldWith(rock('large', 0, -130, 0, 0, 'armored', 2));
  assert.ok(shootUp(world).some((event) => event.type === 'chip'));
  assert.equal(world.rocks.length, 1);
  shootUp(world);
  assert.deepEqual(world.rocks.map(({ size }) => size), ['medium', 'medium']);
});

test('a golden rock drops a booster, but does not come back', () => {
  const world = worldWith(rock('medium', 0, -130, 0, 0, 'golden'));
  shootUp(world);
  assert.equal(world.boosters.length, 1);
  const missed = worldWith(rock('medium', 215, 150, 60, 0, 'golden'));
  run(missed, 0.5, idle);
  assert.equal(missed.rocks.length, 0);
});

test('a missed rock first flies by, and then comes for the ship', () => {
  const world = worldWith(rock('small', 190, 150, 60, 0));
  run(world, 1, idle);
  const [missed] = world.rocks;
  const nearest = Math.abs(missed!.x * missed!.vy - missed!.y * missed!.vx) / Math.hypot(missed!.vx, missed!.vy);
  assert.ok(nearest > 60);
});

test('a giant costs a life but does not break on the ship', () => {
  const world = worldWith(rock('giant', 0, 80, 0, -30, 'plain', 15));
  run(world, 1, idle);
  assert.equal(world.lives, 2);
  assert.equal(world.rocks.length, 1);
  assert.ok(world.rocks[0]!.vy > 0);
});

test('shooting rocks fills the bomb', () => {
  const world = worldWith(rock('small', 0, -120), rock('small', 190, 190));
  world.charge = 0.98;
  assert.ok(shootUp(world).some((event) => event.type === 'bombReady'));
  assert.ok(world.hasBomb);
});

test('the waves have themes', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 10].map(themeOf), ['normal', 'normal', 'swarm', 'raid', 'giant', 'normal', 'giant']);
});
