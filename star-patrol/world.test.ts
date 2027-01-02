import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ISLANDS, LANDMARKS, LEVELS, LEVEL_COUNT, PATHS, RAILS, awayFrom, cartX, groundX, lavaX, railX, riverX, spaceAt } from './levels.ts';
import { parseResults } from './progress.ts';
import { BEAM_WARNING, CANNON, DIVE, IMPACT_WARNING, LASERS, LASER_SECONDS, MAX_POWER, MISSILE_SECONDS, SHIP_RADIUS, TANK_GUN, STRIKE_WARNING, WIDTH, World, along, beamAngle, guardsAround, hasBubble, shipAfter, startPower } from './world.ts';
import type { Controls, Enemy, GameEvent, Start } from './world.ts';

const idle: Controls = { dragX: 0, dragY: 0, moveX: 0, moveY: 0, fire: false };
const firing = { ...idle, fire: true };

/** Always the same numbers, so a test can't fail by chance. */
function numbers(seed = 1): () => number {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}

const newWorld = (start: Partial<Start> = {}): World => new World({ level: 0, difficulty: 'medium', random: numbers(), ...start });

/** An enemy that stays where it is. */
const enemyAt = (x: number, y: number, more: Partial<Enemy> = {}): Enemy =>
  ({ kind: 'ground', path: 'ground', time: 0, offset: 0, mirror: false, angle: 0, flash: 0, driven: 0, x, y, health: 1, nextShot: 99, ...more });

function run(world: World, seconds: number, controls: Controls): GameEvent[] {
  const events: GameEvent[] = [];
  for (let time = 0; time < seconds; time += 0.05) events.push(...world.step(0.05, controls));
  return events;
}

/** Goes straight to the boss, which then has the given health left. */
function atBoss(level: number, health?: number, difficulty: Start['difficulty'] = 'medium'): World {
  const world = newWorld({ level, difficulty });
  world.time = 500;
  for (let i = 0; i < 600 && world.state !== 'boss'; i++) {
    world.step(0.05, idle);
    world.enemies = [];
    world.bullets = [];
    world.lives = 3;
  }
  assert.equal(world.state, 'boss');
  if (health) world.boss!.health = health;
  world.safe = 0;
  return world;
}

test('a path goes smoothly through its points', () => {
  const points = [[0, 0], [1, 2], [3, 1]] as const;
  assert.deepEqual(along(points, 0), [0, 0]);
  assert.deepEqual(along(points, 0.5), [1, 2]);
  assert.deepEqual(along(points, 1), [3, 1]);
});

test('every flying enemy starts and ends out of sight', () => {
  for (const [name, { points }] of Object.entries(PATHS)) {
    for (const end of [points[0], points.at(-1)]) {
      if (end) assert.ok(end[0] < -0.05 || end[0] > 1.05 || end[1] < -0.05 || end[1] > 1.05, name);
    }
  }
});

test('the ship follows the finger and stays inside', () => {
  const world = newWorld();
  const { x, y } = world.ship;
  world.step(0.05, { ...idle, dragX: 30, dragY: -20 });
  assert.ok(Math.abs(world.ship.x - x - 30) < 0.01 && Math.abs(world.ship.y - y + 20) < 0.01);
  world.step(0.05, { ...idle, dragX: 5000, dragY: 5000 });
  assert.ok(world.ship.x < WIDTH && world.ship.y < world.height);
});

test('a hit costs a life and a step of firepower, then gives a moment of safety', () => {
  const world = newWorld({ power: 3 });
  world.safe = 0;
  world.bullets = [{ ...world.ship, vx: 0, vy: 0, radius: 5 }];
  world.step(0.02, idle);
  assert.equal(world.lives, 2);
  assert.equal(world.power, 2);
  world.bullets = [{ ...world.ship, vx: 0, vy: 0, radius: 5 }];
  world.step(0.02, idle);
  assert.equal(world.lives, 2);
});

test('a shield stops one hit', () => {
  const world = newWorld({ power: 3 });
  Object.assign(world, { safe: 0, hasShield: true });
  world.bullets = [{ ...world.ship, vx: 0, vy: 0, radius: 5 }];
  world.step(0.02, idle);
  assert.deepEqual([world.lives, world.power, world.hasShield], [3, 3, false]);
});

test('the last life ends the level', () => {
  const world = newWorld();
  Object.assign(world, { safe: 0, lives: 1 });
  world.bullets = [{ ...world.ship, vx: 0, vy: 0, radius: 5 }];
  assert.ok(world.step(0.02, idle).some((event) => event.type === 'lost'));
  assert.deepEqual(world.step(1, firing), []);
});

test('more firepower means more shots', () => {
  for (let power = 1; power <= MAX_POWER; power++) {
    const world = newWorld({ power });
    world.step(0.01, firing);
    assert.equal(world.shots.length, power);
  }
});

test('a shot enemy leaves its pick-up, and flying over it collects it', () => {
  const world = newWorld({ power: 1 });
  world.enemies = [enemyAt(world.ship.x, world.ship.y - 60, { drop: 'power' })];
  const events = run(world, 1.5, firing);
  assert.ok(events.some((event) => event.type === 'boom'));
  assert.equal(world.power, 2);
  assert.ok(world.score >= 120);
});

test('from level 3 there are three special weapons, the last one just before the boss; from level 5 the middle one is the laser, from level 7 the first one the wave laser, and from level 5 there are drones too', () => {
  LEVELS.forEach(({ waves }, level) => {
    const found = waves.filter(({ drop }) => drop === 'missiles' || drop === 'laser' || drop === 'wave').sort((a, b) => a.at - b.at);
    const expected = level < 2 ? [] : [level < 6 ? 'missiles' : 'wave', level < 4 ? 'missiles' : 'laser', 'missiles'];
    assert.deepEqual(found.map(({ drop }) => drop), expected, `level ${level + 1}`);
    assert.equal(waves.filter(({ drop }) => drop === 'drones').length, level < 4 ? 0 : 1, `level ${level + 1}`);
    if (level >= 2) assert.equal(found[2]!.at, Math.max(...waves.map((wave) => wave.at)), `level ${level + 1}`);
  });
});

/** In the middle with the laser, and with nothing else around. */
function withLaser(start: Partial<Start> = {}): World {
  const world = newWorld(start);
  Object.assign(world, { laserTime: LASER_SECONDS, safe: 99 });
  return world;
}

test('the laser takes the place of the guns for eight seconds', () => {
  const world = newWorld({ power: 2 });
  world.pickups = [{ x: world.ship.x, y: world.ship.y, kind: 'laser', time: 0 }];
  world.step(0.01, idle);
  assert.equal(world.laserTime, LASER_SECONDS);
  assert.equal(world.isLaserOn, false);
  world.safe = 99;
  const events = run(world, 1, firing);
  assert.equal(world.isLaserOn, true);
  assert.ok(events.some(({ type }) => type === 'zap'));
  assert.ok(!events.some(({ type }) => type === 'shot'));
  run(world, 7.2, idle);
  assert.equal(world.laserTime, 0);
  assert.ok(run(world, 0.5, firing).some(({ type }) => type === 'shot'));
  assert.equal(world.isLaserOn, false);
});

test('the laser hurts everything in its path at once, and nothing beside or behind it', () => {
  const world = withLaser();
  const { x, y } = world.ship;
  const [near, far, edge, beside, behind] = [[x, y - 100], [x, 100], [x + 30, 300], [x + 60, 300], [x, y + 60]].map(([left, top]) => enemyAt(left!, top!, { health: 50, kind: 'medium' }));
  world.enemies = [near!, far!, edge!, beside!, behind!];
  const health = world.enemies;
  world.step(0.001, firing);
  assert.deepEqual(health.map((enemy) => enemy.health < 50), [true, true, true, false, false]);
  assert.equal(near!.health, 50 - LASERS.laser.damage);
});

test('the laser removes bullets in its path, but not the heavy shells', () => {
  const world = withLaser();
  const { x, y } = world.ship;
  const still = { vx: 0, vy: 0, radius: 5 };
  world.bullets = [{ x, y: y - 200, ...still }, { x: x + 80, y: y - 200, ...still }, { x, y: y - 300, ...still, look: 'shell' }, { x, y: y + 50, ...still }];
  world.step(0.001, firing);
  assert.deepEqual(world.bullets.map((bullet) => Math.round(bullet.x - x)), [80, 0, 0]);
});

test('the newest special weapon takes the place of the other', () => {
  const world = newWorld();
  const collect = (kind: 'missiles' | 'laser' | 'wave'): void => {
    world.pickups = [{ x: world.ship.x, y: world.ship.y, kind, time: 0 }];
    world.step(0.001, idle);
  };
  collect('missiles');
  collect('laser');
  assert.deepEqual([world.missileTime, world.laserTime], [0, LASER_SECONDS]);
  collect('missiles');
  assert.deepEqual([world.missileTime, world.laserTime], [MISSILE_SECONDS, 0]);
  collect('wave');
  assert.deepEqual([world.missileTime, world.laserTime, world.laserKind], [0, LASER_SECONDS, 'wave']);
  collect('laser');
  assert.deepEqual([world.laserTime, world.laserKind], [LASER_SECONDS, 'laser']);
});

test('the wave laser is wide but weaker, and removes bullets over its full width', () => {
  const world = withLaser();
  world.laserKind = 'wave';
  const { x, y } = world.ship;
  const still = { y: y - 200, vx: 0, vy: 0, radius: 5 };
  world.bullets = [{ x: x + 28, ...still }, { x: x - 28, ...still }, { x: x + 40, ...still }, { x, ...still, look: 'shell' }];
  const enemies = [0, 40, 80].map((left) => enemyAt(x + left, 300, { health: 50, kind: 'medium' }));
  world.enemies = [...enemies];
  const events = world.step(0.001, firing);
  assert.deepEqual(world.bullets.map((bullet) => Math.round(bullet.x - x)), [40, 0]);
  assert.deepEqual(enemies.map(({ health }) => health), [50 - LASERS.wave.damage, 50 - LASERS.wave.damage, 50]);
  assert.ok(LASERS.wave.damage < LASERS.laser.damage);
  assert.ok(events.some(({ type }) => type === 'wave'));
});

test('the laser can hurt a boss and what protects it, but not through the shield of the battle station', () => {
  for (const level of [3, 5]) {
    const world = atBoss(level);
    const boss = world.boss!;
    Object.assign(world, { laserTime: 5, safe: 99 });
    world.ship.x = boss.x;
    boss.time = 0;
    const guards = [...boss.guards!];
    const { health } = boss;
    world.step(0.001, firing);
    assert.ok(boss.guards!.some((left, i) => left < guards[i]!), 'guards');
    assert.equal(boss.health < health, level === 3);
  }
});

test('the special weapons of a level come in another order each time', () => {
  const dropsOf = (seed: number): string[] => {
    const world = newWorld({ level: 6, random: numbers(seed) });
    const drops: string[] = [];
    for (let time = 0; time < 85; time += 0.05) {
      world.safe = 99;
      world.step(0.05, idle);
      for (const enemy of world.enemies) {
        if (enemy.drop && enemy.drop !== 'power' && enemy.drop !== 'shield') drops.push(enemy.drop);
        enemy.drop = undefined;
      }
    }
    return drops;
  };
  const orders = [1, 2, 3, 4, 5, 6].map(dropsOf);
  for (const order of orders) assert.deepEqual([...order].sort(), ['drones', 'laser', 'missiles', 'wave']);
  assert.ok(new Set(orders.map(String)).size > 1);
});

test('two drones fly beside the ship and fire along with any weapon', () => {
  const world = newWorld({ power: 1 });
  world.pickups = [{ x: world.ship.x, y: world.ship.y, kind: 'drones', time: 0 }];
  world.step(0.01, idle);
  world.safe = 99;
  run(world, 1, idle);
  const [left, right] = world.drones;
  assert.ok(left!.x < world.ship.x - 40 && right!.x > world.ship.x + 40);
  world.step(0.001, firing);
  assert.equal(world.shots.length, 3);
  world.shots = [];
  world.laserTime = 5;
  run(world, 0.3, firing);
  assert.ok(world.isLaserOn && world.shots.length >= 2);
});

test('the drones stay until a life is lost, and a shield saves them', () => {
  const world = newWorld({ hasDrones: true });
  const hit = (): void => {
    world.safe = 0;
    world.bullets = [{ x: world.ship.x, y: world.ship.y, vx: 0, vy: 0, radius: 5 }];
    world.step(0.01, idle);
  };
  assert.equal(world.drones.length, 2);
  world.hasShield = true;
  hit();
  assert.deepEqual([world.hasShield, world.drones.length], [false, 2]);
  hit();
  assert.equal(world.drones.length, 0);
});

test('missiles come on top of the shots for ten seconds', () => {
  const world = newWorld({ power: 2 });
  world.pickups = [{ x: world.ship.x, y: world.ship.y, kind: 'missiles', time: 0 }];
  world.step(0.01, idle);
  assert.equal(world.missileTime, MISSILE_SECONDS);
  const events = run(world, 1.5, firing);
  assert.equal(events.filter(({ type }) => type === 'missile').length, 2);
  assert.ok(events.some(({ type }) => type === 'shot'));
  world.safe = 99;
  run(world, 9.2, idle);
  assert.equal(world.missileTime, 0);
  world.missiles = [];
  run(world, 1, firing);
  assert.equal(world.missiles.length, 0);
});

test('a missile steers to an enemy, and also hurts the ones next to it', () => {
  const world = newWorld();
  const target = enemyAt(300, 300, { health: 50, kind: 'medium' });
  const near = enemyAt(345, 290, { health: 50, kind: 'medium' });
  const far = enemyAt(60, 100, { health: 50, kind: 'medium' });
  world.missiles = [{ x: 200, y: 600, angle: 0, speed: 160, time: 0 }];
  for (let i = 0; i < 90 && world.missiles.length; i++) {
    // They stay where they are.
    world.enemies = [target, near, far];
    Object.assign(target, { x: 300, y: 300 });
    Object.assign(near, { x: 345, y: 290 });
    Object.assign(far, { x: 60, y: 100 });
    world.step(1 / 60, idle);
  }
  assert.deepEqual([target.health, near.health, far.health], [45, 48, 50]);
});

test('losing a life also loses the missiles or the laser, but a shield keeps them', () => {
  for (const hasShield of [true, false]) {
    const world = newWorld();
    Object.assign(world, { safe: 0, hasShield, missileTime: 5, laserTime: 5 });
    world.bullets = [{ x: world.ship.x, y: world.ship.y, vx: 0, vy: 0, radius: 5 }];
    world.step(0.01, idle);
    assert.equal(world.missileTime > 0, hasShield);
    assert.equal(world.laserTime > 0, hasShield);
  }
});

test('the time of the missiles stands still while the boss comes in', () => {
  const world = newWorld({ level: 2 });
  world.time = 500;
  for (let i = 0; i < 600 && world.state !== 'boss'; i++) {
    if (world.state === 'flying') world.missileTime = 5;
    world.step(0.05, firing);
    world.enemies = [];
    world.lives = 3;
  }
  assert.equal(world.state, 'boss');
  assert.ok(world.missileTime > 4.8);
  const { health } = world.boss!;
  world.safe = 99;
  world.shots = [];
  world.missiles = [{ x: world.boss!.x, y: world.boss!.y, angle: 0, speed: 1, time: 0 }];
  world.step(0.01, idle);
  assert.equal(world.boss!.health, health - 5);
});

/** The mothership without its enemies, with the cannon at this height. */
function atCannon(y: number, start: Partial<Start> = {}): World {
  const world = newWorld({ level: 9, ...start });
  world.distance = y - LANDMARKS.mothership.cannon.y + 1200;
  world.cannon = undefined;
  world.time = -999;
  world.step(0.001, idle);
  world.safe = 0;
  return world;
}

test('the cannon of the mothership slowly turns to the ship and fires two shells after a warning', () => {
  const world = atCannon(150);
  Object.assign(world.ship, { x: 60, y: 600 });
  const { angle } = world.cannon!;
  world.step(0.5, idle);
  assert.ok(Math.abs(world.cannon!.angle - angle) <= CANNON.turn * 0.5 + 0.001);
  const events: GameEvent[] = [];
  let shells = 0;
  for (let i = 0; i < 100; i++) {
    world.safe = 1;
    events.push(...world.step(0.05, idle));
    shells = Math.max(shells, world.bullets.filter(({ look }) => look === 'shell').length);
  }
  const types = events.map(({ type }) => type);
  assert.ok(types.indexOf('charge') >= 0 && types.indexOf('charge') < types.indexOf('shell'));
  assert.equal(types.filter((type) => type === 'shell').length, 1);
  assert.equal(shells, 2);
});

test('a shell costs a life, even with a shield', () => {
  const world = atCannon(150);
  world.hasShield = true;
  world.bullets = [{ x: world.ship.x, y: world.ship.y, vx: 0, vy: 0, radius: 9, look: 'shell' }];
  world.step(0.01, idle);
  assert.deepEqual([world.lives, world.hasShield], [2, false]);
});

test('the cannon is hard to destroy, leaves a shield, and is there again the next time', () => {
  const world = atCannon(150);
  const hit = (): void => {
    world.shots = [{ x: world.cannon!.x, y: world.cannon!.y, vx: 0, vy: 0 }];
    world.step(0.001, idle);
  };
  for (let i = 0; i < CANNON.health - 1; i++) hit();
  assert.ok(!world.cannon!.isWreck);
  hit();
  assert.ok(world.cannon!.isWreck);
  assert.equal(world.score, CANNON.points);
  assert.equal(world.pickups[0]?.kind, 'shield');
  // A wreck doesn't stop shots.
  hit();
  assert.equal(world.shots.length, 1);
  // Out of the screen, and then the next one.
  world.distance += 1150;
  world.step(0.001, idle);
  assert.ok(!world.cannon!.isWreck);
});

test('during the boss the cannon only fires on hard', () => {
  for (const difficulty of ['medium', 'hard'] as const) {
    const world = atCannon(150, { difficulty });
    world.state = 'boss';
    const events: GameEvent[] = [];
    for (let i = 0; i < 120; i++) {
      world.safe = 1;
      events.push(...world.step(0.05, idle));
    }
    assert.equal(events.some(({ type }) => type === 'shell'), difficulty === 'hard', difficulty);
  }
});

test('every level ends with its boss, and beating it wins the level', () => {
  LEVELS.forEach((level, index) => {
    const world = atBoss(index, 1);
    assert.equal(world.boss?.kind, level.boss);
    // What protects it has its own tests.
    world.boss!.guards = [];
    world.ship.x = world.boss!.x;
    const events = run(world, 3, firing);
    assert.ok(events.some((event) => event.type === 'won'));
    assert.equal(world.state, 'won');
    assert.ok(world.score >= 5000);
  });
});

test('a boss gets angry at half its health', () => {
  const world = atBoss(0);
  world.boss!.health = world.boss!.maxHealth / 2 + 1;
  assert.equal(world.boss!.angry, false);
  world.ship.x = world.boss!.x;
  run(world, 1.5, firing);
  assert.equal(world.boss!.angry, true);
});

test('a tentacle only hurts after its warning, and only where it comes down', () => {
  const world = atBoss(1);
  world.ship.y = 700;
  world.strikes = [{ x: world.ship.x, time: 0 }];
  world.bullets = [];
  world.step(STRIKE_WARNING - 0.1, idle);
  const before = world.lives;
  assert.equal(before, 3);
  world.step(0.2, idle);
  assert.equal(world.lives, 2);
});

test('the sand worm only hurts where it comes up, and after its warning', () => {
  const world = atBoss(2);
  const boss = world.boss!;
  boss.dive = { time: DIVE.gone - 0.01, x: 0, y: 0 };
  boss.nextAttack = 99;
  world.ship.x = 200;
  world.ship.y = 600;
  world.step(0.05, idle);
  assert.deepEqual([boss.x, boss.y], [200, 600]);
  // Under the sand it can't be hit either.
  const { health } = boss;
  run(world, DIVE.rises - DIVE.gone - 0.2, firing);
  assert.deepEqual([world.lives, boss.health], [3, health]);
  run(world, 0.5, idle);
  assert.equal(world.lives, 2);
  run(world, DIVE.ends - DIVE.rises, idle);
  assert.equal(boss.dive, undefined);
  assert.ok(boss.y < 160);
});

test('the ice around the fortress stops shots until it breaks, and comes back when it gets angry', () => {
  const world = atBoss(3);
  const boss = world.boss!;
  boss.nextAttack = 99;
  const shootAtIce = (): void => {
    const [block] = guardsAround(boss);
    world.shots = [{ x: block!.x, y: block!.y, vx: 0, vy: 0 }];
    world.step(0.001, idle);
  };
  const { health } = boss;
  const strength = boss.guards![0]!;
  for (let i = 0; i < strength; i++) shootAtIce();
  assert.deepEqual([boss.guards![0], boss.health], [0, health]);
  boss.health = boss.maxHealth / 2;
  world.shots = [{ x: boss.x, y: boss.y, vx: 0, vy: 0 }];
  world.step(0.001, idle);
  assert.ok(boss.angry && boss.guards![0]! > 0);
});

test('a wall of ice always has an opening that is wide enough', () => {
  const world = atBoss(3);
  for (let i = 0; i < 20; i++) {
    world.bullets = [];
    world.boss!.attack = 0;
    world.boss!.nextAttack = 0;
    world.ship.x = 20 + i * 19;
    world.safe = 9;
    world.step(0.05, idle);
    world.step(0.05, idle);
    const edges = [0, ...world.bullets.filter(({ look }) => look === 'ice').map(({ x }) => x), WIDTH];
    assert.ok(edges.length > 8);
    assert.ok(Math.max(...edges.slice(1).map((x, j) => x - edges[j]!)) > 100);
  }
});

test('there is time to steer through every wall of ice, one after the other', () => {
  for (const difficulty of ['easy', 'medium', 'hard'] as const) {
    const world = atBoss(3, undefined, difficulty);
    const boss = world.boss!;
    boss.angry = true;
    world.ship.y = 700;
    let hits = 0;
    let walls = 0;
    for (let i = 0; i < 60 * 90; i++) {
      // Only the walls count here.
      world.bullets = world.bullets.filter(({ look }) => look === 'ice');
      world.safe = 9;
      const { ship, bullets } = world;
      // Goes to the opening of the first wall that isn't past the ship yet, with the arrow keys.
      const coming = bullets.filter(({ y }) => y < ship.y + 24);
      const lowest = Math.max(...coming.map(({ y }) => y));
      const edges = [-18, ...coming.filter(({ y }) => y > lowest - 10).map(({ x }) => x).sort((a, b) => a - b), WIDTH + 18];
      const index = edges.slice(1).map((x, j) => x - edges[j]!).reduce((best, size, j, all) => (size > all[best]! ? j : best), 0);
      const way = coming.length ? (edges[index]! + edges[index + 1]!) / 2 - ship.x : 0;
      walls += world.step(1 / 60, { ...idle, moveX: Math.max(-1, Math.min(1, way / 4.5)) }).filter(({ type }) => type === 'strike').length;
      if (world.bullets.some(({ x, y, radius }) => Math.hypot(x - ship.x, y - ship.y) < radius + SHIP_RADIUS)) hits++;
    }
    assert.ok(walls > 15, `${walls} walls`);
    assert.equal(hits, 0, `hit for ${hits} steps on ${difficulty}`);
  }
});

test('a burning rock only hurts where it lands, and after its warning', () => {
  const world = atBoss(4);
  world.boss!.nextAttack = 99;
  world.ship.y = 700;
  world.impacts = [{ x: world.ship.x, y: world.ship.y, time: 0 }, { x: world.ship.x, y: world.ship.y - 200, time: 0 }];
  world.step(IMPACT_WARNING - 0.1, idle);
  assert.equal(world.lives, 3);
  world.step(0.2, idle);
  assert.equal(world.lives, 2);
});

test('the breath of the dragon never reaches one side of the screen', () => {
  for (const random of [0.2, 0.8]) {
    const world = newWorld({ level: 4, random: () => random });
    world.boss = { kind: 'dragon', x: WIDTH / 2, y: 150, time: 0, health: 999, maxHealth: 999, angry: false, nextAttack: 0, attack: 0, flash: 0 };
    world.state = 'boss';
    const [left, right] = [60, WIDTH - 60].map((x) => {
      world.ship.x = x;
      let isHit = false;
      world.boss!.attack = 0;
      world.boss!.nextAttack = 0;
      for (let i = 0; i < 110; i++) {
        world.safe = 9;
        world.step(0.05, idle);
        isHit ||= world.bullets.some((flame) => flame.look === 'fire' && Math.hypot(flame.x - x, flame.y - world.ship.y) < 22);
      }
      return isHit;
    });
    assert.notEqual(left, right);
  }
});

test('the battle station can only be hit without its generators', () => {
  const world = atBoss(5);
  const boss = world.boss!;
  boss.nextAttack = 99;
  const { health } = boss;
  const shootAtStation = (): void => {
    world.shots = [{ x: boss.x, y: boss.y, vx: 0, vy: 0 }];
    world.step(0.001, idle);
  };
  shootAtStation();
  assert.deepEqual([boss.health, world.shots.length, hasBubble(boss)], [health, 0, true]);
  for (let i = 0; i < boss.guards!.length; i++) {
    while (boss.guards![i]! > 0) {
      const { x, y } = guardsAround(boss)[i]!;
      world.shots = [{ x, y, vx: 0, vy: 0 }];
      world.step(0.001, idle);
    }
  }
  shootAtStation();
  assert.deepEqual([boss.health, hasBubble(boss)], [health - 1, false]);
});

test('lasers only hurt after their warning, and there is always a way between them', () => {
  const world = atBoss(5);
  const boss = world.boss!;
  for (const angry of [false, true]) {
    Object.assign(boss, { angry, attack: angry ? 0 : 1, nextAttack: 0 });
    world.step(0.01, idle);
    assert.equal(world.beams.length, 2);
    world.lives = 3;
    while (world.beams.length) {
      const [left, right] = world.beams.map(beamAngle);
      assert.ok(right! - left! > 0.3);
      // Stays in the middle, where nothing should hurt.
      world.ship.y = 680;
      world.ship.x = boss.x + Math.tan((left! + right!) / 2) * (world.ship.y - boss.y);
      Object.assign(world, { safe: 0, bullets: [], planned: [] });
      boss.nextAttack = 99;
      world.step(0.02, idle);
      assert.equal(world.lives, 3);
    }
  }
  world.beams = [{ angles: [0, 0], time: 0 }];
  world.ship.x = boss.x;
  world.step(BEAM_WARNING - 0.1, idle);
  assert.equal(world.lives, 3);
  world.ship.x = boss.x;
  world.step(0.2, idle);
  assert.equal(world.lives, 2);
});

test('rocks fall all over the screen, and can be shot', () => {
  const world = newWorld({ level: 6 });
  const places: number[] = [];
  for (let time = 0; time < 30; time += 0.05) {
    world.safe = 9;
    world.step(0.05, idle);
    for (const rock of world.enemies.filter(({ kind, time: age }) => kind === 'rock' && age < 0.06)) places.push(rock.x);
  }
  assert.ok(places.length > 8 && Math.min(...places) < 120 && Math.max(...places) > 280);
  assert.ok(places.every((x) => x > 20 && x < WIDTH - 20));
  world.enemies = [enemyAt(world.ship.x, 400, { kind: 'rock', path: 'drift', offset: world.ship.x - 200, time: 3, health: 2 })];
  const { score } = world;
  run(world, 1, firing);
  assert.ok(world.score >= score + 80);
});

test('a geyser only hurts after its warning, and moves along with the ground', () => {
  const world = atBoss(7);
  world.boss!.nextAttack = 99;
  world.ship.y = 700;
  world.impacts = [{ x: world.ship.x, y: 700 - 62 * IMPACT_WARNING, time: 0, isGeyser: true }];
  world.step(IMPACT_WARNING - 0.1, idle);
  assert.equal(world.lives, 3);
  world.step(0.2, idle);
  assert.equal(world.lives, 2);
  assert.ok(Math.abs(world.impacts[0]!.y - 700) < 15);
});

test('a crystal bursts into shots', () => {
  const world = atBoss(7);
  world.boss!.nextAttack = 99;
  world.bullets = [{ x: 200, y: 300, vx: 0, vy: 0, radius: 10, look: 'crystal', fuse: 0.3 }];
  world.step(0.2, idle);
  assert.equal(world.bullets.length, 1);
  assert.ok(world.step(0.2, idle).some(({ type }) => type === 'burst'));
  assert.equal(world.bullets.filter(({ look }) => !look).length, 8);
});

test('a spore turns towards the ship, but not forever', () => {
  const world = atBoss(8);
  world.boss!.nextAttack = 99;
  Object.assign(world.ship, { x: 350, y: 600 });
  world.bullets = [{ x: 100, y: 200, vx: 0, vy: 100, radius: 7, look: 'spore', follows: 1 }];
  world.step(0.9, idle);
  const [spore] = world.bullets;
  assert.ok(spore!.vx > 40);
  world.step(0.3, idle);
  const { vx } = spore!;
  world.step(0.5, idle);
  assert.ok(Math.abs(spore!.vx - vx) < 0.001);
});

test('tanks stay out of the river and off the buildings, and boats off the islands', () => {
  for (let y = -2400; y < 1200; y += 10) {
    const tank = groundX('earth', y);
    assert.ok(Math.abs(riverX(y) - tank) > 80, `tank in the river at ${y}`);
    for (const place of Object.values(LANDMARKS.earth)) assert.ok((awayFrom(place, tank, y) - 1) * place.size > 25, `tank on a building at ${y}`);
    const rover = groundX('desert', y);
    for (const place of Object.values(LANDMARKS.desert)) assert.ok((awayFrom(place, rover, y) - 1) * place.size > 25, `rover on a building at ${y}`);
    assert.equal(groundX('orbit', y), railX(y));
    for (const name of ['solar', 'dock', 'dish', 'wheel', 'satellite', 'wreck', 'shuttle'] as const) assert.ok((awayFrom(LANDMARKS.orbit[name], railX(y), y) - 1) * LANDMARKS.orbit[name].size > 15, `the rail runs through the ${name} at ${y}`);
    for (const [name, place] of Object.entries(LANDMARKS.asteroids)) assert.ok((awayFrom(place, cartX(y), y) - 1) * place.size > 15, `the track runs through the ${name} at ${y}`);
    for (const theme of ['moon', 'jungle', 'mothership'] as const) assert.ok(spaceAt(theme, groundX(theme, y), y) > 25, `tank on a building of the ${theme} at ${y}`);
    const driller = groundX('volcano', y);
    assert.ok(Math.abs(lavaX(y) - driller) > 65, `driller in the lava at ${y}`);
    for (const place of Object.values(LANDMARKS.volcano)) assert.ok((awayFrom(place, driller, y) - 1) * place.size > 25, `driller on a building at ${y}`);
    const snowcat = groundX('arctic', y);
    for (const place of Object.values(LANDMARKS.arctic)) assert.ok((awayFrom(place, snowcat, y) - 1) * place.size > 25, `snowcat in the water or on a building at ${y}`);
    // Also at the side of the boat, and where the coast sticks out.
    for (const side of [-32, 32]) {
      for (const island of ISLANDS) assert.ok(awayFrom(island, groundX('ocean', y) + side, y) > 1.25, `boat on land at ${y}`);
    }
  }
});

test('tanks drive slowly over the map, and never into the water or a building', () => {
  LEVELS.forEach(({ theme }, level) => {
    let driven = 0;
    let count = 0;
    for (let distance = 0; distance < 1200; distance += 15) {
      // A super heavy tank always starts in the middle of the free space, and needs more of it.
      for (const aside of [-20, 0, 20, undefined]) {
        const world = newWorld({ level });
        world.distance = distance;
        const tank = enemyAt(groundX(theme, -40 - distance) + (RAILS[theme] ? 0 : aside ?? 0), -40, { kind: aside === undefined ? 'tank' : 'ground' });
        world.enemies = [tank];
        for (let time = 0; time < 11; time += 0.05) {
          world.time = 0;
          world.safe = 9;
          world.step(0.05, idle);
          const y = tank.y - world.distance;
          if (RAILS[theme]) assert.ok(Math.abs(tank.x - RAILS[theme](y)) < 1, `off the rail at ${y}`);
          else assert.ok(spaceAt(theme, tank.x, y) > (aside === undefined ? 22 : 15), `${theme}: ${spaceAt(theme, tank.x, y)} at ${y}`);
        }
        driven += tank.driven;
        count++;
      }
    }
    assert.ok(driven / count > 80, `${theme}: ${driven / count}`);
  });
});

test('super heavy tanks come from mission 3 on, on hard in every mission, and more of them later', () => {
  for (const { waves } of LEVELS) for (const { kind, tanks, hardTanks } of waves) assert.ok(kind === 'ground' || !(tanks || hardTanks));
  const counts = (difficulty: Start['difficulty']): number[] => LEVELS.map((_, level) => {
    const world = newWorld({ level, difficulty });
    const tanks = new Set<Enemy>();
    while (world.state === 'flying') {
      world.safe = 9;
      world.step(0.05, idle);
      for (const enemy of world.enemies) if (enemy.kind === 'tank') tanks.add(enemy);
    }
    return tanks.size;
  });
  assert.deepEqual(counts('easy'), [0, 0, 1, 2, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(counts('medium'), [0, 0, 1, 2, 2, 2, 3, 3, 4, 4]);
  assert.deepEqual(counts('hard'), [1, 1, 1, 2, 2, 2, 3, 3, 4, 4]);
});

test('a super heavy tank fires two shells side by side, that no shield stops', () => {
  const world = newWorld({ level: 4 });
  world.time = 0;
  world.ship.x = 200;
  world.enemies = [enemyAt(200, 200, { kind: 'tank', health: 20, nextShot: 0.3 })];
  assert.ok(world.isCharging(world.enemies[0]!));
  const events = run(world, 0.4, idle);
  assert.equal(events.filter(({ type }) => type === 'tankShot').length, 1);
  assert.equal(world.bullets.length, 2);
  const [left, right] = world.bullets;
  assert.ok(Math.abs(Math.abs(left!.x - right!.x) - 2 * TANK_GUN.side) < 1);
  assert.deepEqual([left!.vx, left!.vy, left!.look], [right!.vx, right!.vy, 'shell']);
  world.safe = 0;
  world.hasShield = true;
  const { lives } = world;
  world.bullets = [{ ...left!, x: world.ship.x, y: world.ship.y }];
  world.step(0.01, idle);
  assert.deepEqual([world.lives, world.hasShield], [lives - 1, false]);
});

test('a later level starts with more firepower', () => {
  assert.deepEqual([0, 1, 4, 9].map(startPower), [1, 2, 3, 4]);
});

test('the ship in the overview grows with the finished missions', () => {
  assert.deepEqual([0, 1, 3, 4, 6, 7, 9, 10].map(shipAfter), [1, 2, 2, 3, 3, 4, 4, MAX_POWER]);
});

test('reads saved results and ignores damaged ones', () => {
  assert.deepEqual(parseResults('[{"score":1200,"stars":3}]')[0], { score: 1200, stars: 3 });
  for (const text of [null, '{', 'null', '[null,5]', '[{"score":-1,"stars":"2"}]']) {
    const results = parseResults(text);
    assert.equal(results.length, LEVEL_COUNT);
    assert.deepEqual(results[0], { score: 0, stars: 0 });
  }
});
