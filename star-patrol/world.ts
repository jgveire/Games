// The rules of the game. Knows nothing about the page, so it can be tested on its own.
// The field is always 400 units wide; y points down and the height depends on the screen.

import { LANDMARKS, LANDSCAPE_LENGTH, LEVELS, PATHS, RAILS, groundX, spaceAt } from './levels.ts';
import type { BossKind, Kind, Level, PickupKind, Point, Wave } from './levels.ts';

export type Difficulty = 'easy' | 'medium' | 'hard';

interface Place { x: number; y: number }
export interface Enemy extends Place {
  kind: Kind;
  path: Wave['path'];
  /** Seconds since it came in. */
  time: number;
  offset: number;
  mirror: boolean;
  /** Where its nose points: 0 is down. */
  angle: number;
  health: number;
  nextShot: number;
  /** How far it has driven over the ground, for its tracks. */
  driven: number;
  drop?: PickupKind | undefined;
  /** Seconds left of lighting up after a hit. */
  flash: number;
}
export interface Shot extends Place { vx: number; vy: number }
/** Flies towards an enemy by itself; angle 0 is up. */
export interface Missile extends Place { angle: number; speed: number; time: number }
export interface Bullet extends Shot {
  radius: number;
  /** Something else than a shot. */
  look?: 'ice' | 'fire' | 'crystal' | 'spore' | 'shell';
  /** Seconds until it bursts into shots. */
  fuse?: number;
  /** Seconds left of following the ship. */
  follows?: number;
}
/** The gun as large as a building on the hull of the mothership. */
export interface Cannon extends Place {
  /** Where it points: 0 is down. */
  angle: number;
  health: number;
  nextShot: number;
  /** Seconds until the shells leave, while its barrels light up. */
  charge: number;
  flash: number;
  isWreck: boolean;
}
export interface Pickup extends Place { kind: PickupKind; time: number }
/** A tentacle that comes down over the whole height, after a warning. */
export interface Strike { x: number; time: number }
/** A burning rock on its way to this place, or a geyser that moves along with the ground. */
export interface Impact extends Place { time: number; isGeyser?: boolean }
/** A laser of the battle station; it moves from one angle to the next. 0 is straight down. */
export interface Beam { angles: readonly number[]; time: number }
export interface Boss extends Place {
  kind: BossKind;
  time: number;
  health: number;
  maxHealth: number;
  angry: boolean;
  nextAttack: number;
  attack: number;
  flash: number;
  /** How strong each block of ice or generator around it still is; they turn around it and stop shots. */
  guards?: number[];
  /** Seconds until it breathes fire. */
  charge?: number;
  /** Seconds left of lighting up the shield of the battle station. */
  bubbleHit?: number;
  /** Under the sand, on its way to the place where the ship was. */
  dive?: { time: number; x: number; y: number } | undefined;
}

export interface Controls {
  /** How far the finger moved since the last step. */
  dragX: number;
  dragY: number;
  /** The arrow keys: -1, 0 or 1. */
  moveX: number;
  moveY: number;
  fire: boolean;
}

/** What happened, for the sounds and effects. */
export type GameEvent =
  | { type: 'shot' | 'warning' | 'angry' | 'lost' | 'won' | 'strike' | 'laser' | 'missile' | 'zap' | 'wave' | 'charge' | 'shell' }
  | { type: 'cannonDown' | 'missileHit' | 'spark' | 'crack' | 'hurt' | 'shieldLost' | 'bossDown' | 'impact' | 'geyser' | 'burst'; x: number; y: number }
  | { type: 'tankShot'; x: number; y: number }
  | { type: 'boom'; x: number; y: number; kind: Kind }
  | { type: 'pickup'; x: number; y: number; kind: PickupKind };

export const WIDTH = 400;
export const SCROLL_SPEED = 62;
/** How fast a tank drives over the ground. */
const DRIVE_SPEED = 9;
export const MAX_POWER = 5;
export const START_LIVES = 3;
export const STRIKE_WARNING = 1.1;
export const STRIKE_SECONDS = 0.5;
const STRIKE_HALF_WIDTH = 22;
export const IMPACT_WARNING = 1.4;
export const IMPACT_SIZE = 40;
const IMPACT_SECONDS = 0.12;
export const GEYSER_SECONDS = 0.5;
const GEYSERS = Object.entries(LANDMARKS.moon).filter(([name]) => name.startsWith('geyser')).map(([, place]) => place);
export const CANNON = {
  /** Almost a whole pass of hits with the best guns, whatever the difficulty. */
  health: 165, points: 3000, reload: 4, charge: 1.1, size: 33,
  /** How fast it turns, in radians per second. */
  turn: 0.6,
  /** The ends of its barrels, and how fast the shells are. */
  reach: 52, side: 11, speed: 1.9, radius: 9,
};
/** The double barrel of a super heavy tank. Its shells go through a shield too, but are smaller and slower. */
export const TANK_GUN = { reach: 36, side: 6, speed: 1.15, radius: 7, charge: 0.5 };
/** How far above the screen it already exists. */
const CANNON_ABOVE = 70;
/** How fast a spore turns towards the ship. */
const SPORE_TURN = 0.85;
/** The steps of a dive, in seconds after its start: gone, up again at the ship, down again, back at the top. */
export const DIVE = { gone: 0.6, rises: 1.9, leaves: 3, back: 3.7, ends: 4.2 };
export const DIVE_SIZE = 58;
/** What turns around a boss to protect it. */
const GUARDS: Partial<Record<BossKind, { count: number; health: number; size: number; away: number }>> = {
  fortress: { count: 8, health: 7, size: 27, away: 94 },
  station: { count: 4, health: 17, size: 25, away: 100 },
  core: { count: 6, health: 11, size: 29, away: 92 },
};
/** How far the shield of the battle station reaches. */
export const BUBBLE_SIZE = 72;
export const BEAM_WARNING = 1.1;
const BEAM_SECONDS = 2.7;
export const BEAM_HALF_WIDTH = 8;
/** Half of the angle between two lasers: the way through. */
const BEAM_OPENING = 0.18;
/** A stream of fire that sweeps over two thirds of the screen, so the last third is safe. */
const BREATH = { charge: 0.8, seconds: 1.9, flames: 36 };
/** A wall of ice has this many blocks side by side, with an opening in it. */
const WALL_BLOCKS = 11;
const WALL_OPENING = 120;
/** Seconds between two walls, so there is time to get from one opening to the next. */
const WALL_INTERVAL = 1.5;
/** Much smaller than the ship looks, so a near miss is a miss. */
export const SHIP_RADIUS = 8;

const ENEMIES: Record<Kind, { health: number; width: number; height: number; points: number; reload: number }> = {
  light: { health: 2, width: 17, height: 17, points: 50, reload: 2.6 },
  medium: { health: 12, width: 26, height: 22, points: 150, reload: 1.5 },
  heavy: { health: 55, width: 58, height: 30, points: 500, reload: 1.35 },
  ground: { health: 7, width: 18, height: 20, points: 120, reload: 1.9 },
  tank: { health: 20, width: 26, height: 30, points: 400, reload: 2.8 },
  rock: { health: 9, width: 24, height: 24, points: 80, reload: Infinity },
};
export const BOSSES: Record<BossKind, { width: number; height: number; y: number; points: number }> = {
  bomber: { width: 120, height: 42, y: 130, points: 5000 },
  kraken: { width: 62, height: 66, y: 135, points: 6000 },
  worm: { width: 54, height: 52, y: 140, points: 7000 },
  fortress: { width: 62, height: 58, y: 155, points: 8000 },
  dragon: { width: 44, height: 64, y: 150, points: 9000 },
  station: { width: 58, height: 58, y: 158, points: 12000 },
  giant: { width: 66, height: 52, y: 145, points: 13000 },
  spider: { width: 44, height: 56, y: 160, points: 14000 },
  queen: { width: 42, height: 66, y: 150, points: 15000 },
  core: { width: 50, height: 50, y: 165, points: 20000 },
};
const DIFFICULTIES: Record<Difficulty, { speed: number; reload: number; health: number }> = {
  easy: { speed: 0.75, reload: 1.6, health: 0.8 },
  medium: { speed: 1, reload: 1, health: 1 },
  hard: { speed: 1.22, reload: 0.72, health: 1.25 },
};
/** Where the shots of each firepower step start and how far they fan out. */
const GUNS: readonly (readonly [offset: number, turn: number][])[] = [
  [[0, 0]],
  [[-7, 0], [7, 0]],
  [[0, 0], [-10, -0.07], [10, 0.07]],
  [[-6, 0], [6, 0], [-14, -0.12], [14, 0.12]],
  [[0, 0], [-9, -0.05], [9, 0.05], [-16, -0.19], [16, 0.19]],
];
const SHOT_INTERVAL = 0.15;
const SHOT_SPEED = 620;
/** How long you have missiles after picking them up. */
export const MISSILE_SECONDS = 10;
const MISSILE = {
  interval: 1, damage: 5,
  /** For every other enemy this close to the hit. */
  blast: 2, reach: 48,
  start: 160, acceleration: 800, speed: 560,
  /** How fast it turns, and how long it keeps looking for an enemy. */
  turn: 4.5, steers: 1.8,
};
/** How long you have a laser after picking it up. */
export const LASER_SECONDS = 8;
export type LaserKind = 'laser' | 'wave';
/** Lasers go through everything. The narrow one is about twice as strong as the best guns, the wide waves about as strong. */
export const LASER = { interval: 0.12, nose: 24 };
export const LASERS: Record<LaserKind, { damage: number; halfWidth: number }> = {
  laser: { damage: 7.2, halfWidth: 9 },
  wave: { damage: 3.6, halfWidth: 30 },
};
/** Two drones beside the ship, each as strong as one of its guns. Nothing can hit them. */
const DRONES = { beside: 48, behind: 8, nose: 14, follow: 11 };
const WEAPONS: readonly (PickupKind | undefined)[] = ['missiles', 'laser', 'wave', 'drones'];
const BULLET_SPEED = 180;
const KEY_SPEED = 270;
const SAFE_SECONDS = 2.5;
const WARNING_SECONDS = 3;
const BOSS_ENTERS = 3;
const ATTACKS = {
  bomber: { calm: ['fan', 'burst', 'rain', 'burst'], angry: ['spiral', 'fan', 'burst', 'rain', 'fan'] },
  kraken: { calm: ['strike', 'ring', 'burst'], angry: ['strike', 'spiral', 'strike', 'ring', 'burst'] },
  worm: { calm: ['fan', 'dive', 'rain', 'burst'], angry: ['dive', 'spiral', 'rain', 'dive', 'fan'] },
  fortress: { calm: ['wall', 'burst', 'fan'], angry: ['wall', 'burst', 'spiral', 'wall', 'ring'] },
  dragon: { calm: ['breath', 'meteors', 'fan'], angry: ['meteors', 'breath', 'burst', 'meteors', 'spiral'] },
  station: { calm: ['burst', 'lasers', 'ring'], angry: ['lasers', 'spiral', 'burst', 'lasers', 'ring', 'fan'] },
  giant: { calm: ['boulders', 'fan', 'strike'], angry: ['strike', 'boulders', 'spiral', 'strike', 'burst'] },
  spider: { calm: ['crystals', 'geysers', 'burst'], angry: ['crystals', 'spiral', 'geysers', 'crystals', 'ring'] },
  queen: { calm: ['swarm', 'spores', 'fan'], angry: ['spores', 'swarm', 'burst', 'spores', 'spiral'] },
  core: { calm: ['ring', 'lasers', 'strike'], angry: ['lasers', 'spiral', 'strike', 'swarm', 'lasers', 'burst'] },
} as const;
type Attack = (typeof ATTACKS)[BossKind]['calm' | 'angry'][number];

/** A smooth line through all points; part goes from 0 to 1. */
export function along(points: readonly Point[], part: number): Point {
  const position = Math.max(0, Math.min(1, part)) * (points.length - 1);
  const index = Math.min(Math.floor(position), points.length - 2);
  const t = position - index;
  const at = (i: number): Point => points[Math.max(0, Math.min(points.length - 1, i))]!;
  const [a, b, c, d] = [at(index - 1), at(index), at(index + 1), at(index + 2)];
  const smooth = (axis: 0 | 1): number =>
    0.5 * (2 * b[axis] + (c[axis] - a[axis]) * t + (2 * a[axis] - 5 * b[axis] + 4 * c[axis] - d[axis]) * t * t
      + (3 * b[axis] - a[axis] - 3 * c[axis] + d[axis]) * t * t * t);
  return [smooth(0), smooth(1)];
}

/** The firepower for somebody who starts at this level instead of playing on. */
export const startPower = (level: number): number => Math.min(4, 1 + Math.ceil(level / 3));

/** The ship in the overview grows with the finished missions: the one for the next mission, and the biggest after the last. */
export const shipAfter = (finished: number): number => finished < LEVELS.length ? startPower(finished) : MAX_POWER;

/** How far the boss is above the ground, from 0 to 1. */
export function bossUp({ dive }: Boss): number {
  if (!dive) return 1;
  const { time } = dive;
  const part = time < DIVE.gone ? 1 - time / DIVE.gone : time < DIVE.rises ? 0 : time < DIVE.leaves ? (time - DIVE.rises) / 0.2
    : time < DIVE.back ? 1 - (time - DIVE.leaves) / 0.5 : (time - DIVE.back) / (DIVE.ends - DIVE.back);
  return Math.max(0, Math.min(1, part));
}
/** The ends of the barrels of a tank that points this way; 0 is down. */
export const muzzles = ({ x, y }: Place, angle: number): Place[] =>
  [-TANK_GUN.side, TANK_GUN.side].map((side) => ({
    x: x + Math.sin(angle) * TANK_GUN.reach + Math.cos(angle) * side,
    y: y + Math.cos(angle) * TANK_GUN.reach - Math.sin(angle) * side,
  }));

/** A boss to look at, with everything around it, for the briefing. */
export const showBoss = (kind: BossKind, x: number, y: number): Boss => ({
  kind, x, y, time: 1.2, health: 1, maxHealth: 1, angry: false, nextAttack: 9, attack: 0, flash: 0,
  ...(GUARDS[kind] && { guards: Array<number>(GUARDS[kind].count).fill(99) }),
});
/** Where the blocks of ice or the generators around the boss are. */
export const guardsAround = ({ kind, x, y, time, guards = [] }: Boss): { x: number; y: number; angle: number; health: number }[] =>
  guards.map((health, i) => {
    const angle = time * 0.55 + (i / guards.length) * Math.PI * 2;
    const { away } = GUARDS[kind]!;
    return { x: x + Math.cos(angle) * away, y: y + Math.sin(angle) * away, angle, health };
  });
/** The battle station can't be hit while one of its generators works. */
export const hasBubble = ({ kind, guards = [] }: Boss): boolean => kind === 'station' && guards.some((health) => health > 0);

/** Where a laser points at the moment. */
export function beamAngle({ angles, time }: Beam): number {
  const part = Math.max(0, Math.min(1, (time - BEAM_WARNING) / BEAM_SECONDS)) * (angles.length - 1);
  const index = Math.min(Math.floor(part), angles.length - 2);
  return angles[index]! + (angles[index + 1]! - angles[index]!) * (part - index);
}
/** Whether a shot hits an oval. */
const isInside = ({ x, y }: Place, other: Place, { width, height }: { width: number; height: number }): boolean =>
  ((x - other.x) / (width + 3)) ** 2 + ((y - other.y) / (height + 6)) ** 2 < 1;
/** Below this it can't hit anything, or be hit. */
const OUT_OF_REACH = 0.6;

export interface Start { level: number; difficulty: Difficulty; power?: number; hasDrones?: boolean; random?: () => number }

export class World {
  height = 800;
  readonly level: number;
  readonly plan: Level;
  ship = { x: WIDTH / 2, y: 660, tilt: 0 };
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  missiles: Missile[] = [];
  /** Seconds left of having missiles. */
  missileTime = 0;
  /** Seconds left of having a laser; never together with missiles. */
  laserTime = 0;
  laserKind: LaserKind = 'laser';
  isLaserOn = false;
  /** Two or none. They stay until a life is lost, and come along to the next level. */
  drones: Place[] = [];
  bullets: Bullet[] = [];
  pickups: Pickup[] = [];
  strikes: Strike[] = [];
  impacts: Impact[] = [];
  beams: Beam[] = [];
  boss: Boss | undefined;
  cannon: Cannon | undefined;
  state: 'flying' | 'warning' | 'boss' | 'won' | 'lost' = 'flying';
  time = 0;
  /** How far the landscape has moved. */
  distance = 0;
  score = 0;
  lives = START_LIVES;
  power: number;
  hasShield = false;
  safe = 1.5;

  private readonly difficulty: Difficulty;
  /** Where the opening of the last wall of ice is. */
  private opening = 0;
  private readonly settings: (typeof DIFFICULTIES)[Difficulty];
  private readonly random: () => number;
  private readonly arrivals: { at: number; enemy: Enemy }[];
  /** Shots of the boss that are still to come. */
  private planned: { at: number; fire: () => void }[] = [];
  private events: GameEvent[] = [];
  private reload = 0;
  private missileReload = 0;
  private laserReload = 0;
  private droneReload = 0;
  private stateTime = 0;

  constructor({ level, difficulty, power = startPower(level), hasDrones = false, random = Math.random }: Start) {
    this.level = level;
    this.plan = LEVELS[level]!;
    this.difficulty = difficulty;
    this.settings = DIFFICULTIES[difficulty];
    this.power = power;
    this.random = random;
    this.arrivals = this.shuffleWeapons(this.plan.waves).flatMap((wave) => this.expand(wave)).sort((a, b) => a.at - b.at);
    this.moveCannon(0);
    if (hasDrones) this.addDrones(0);
  }

  /** One for finishing, one more for losing at most one life, and the third for losing none. */
  get stars(): number {
    return Math.max(1, this.lives);
  }

  resize(width: number, height: number): void {
    const before = this.height;
    this.height = (WIDTH * height) / width;
    this.ship.y += this.height - before;
    this.keepShipInside();
  }

  /** Moves the game on and returns what happened. */
  step(seconds: number, controls: Controls): GameEvent[] {
    this.events = [];
    const steps = Math.max(1, Math.ceil(seconds * 60));
    const part = { ...controls, dragX: controls.dragX / steps, dragY: controls.dragY / steps };
    for (let i = 0; i < steps && this.state !== 'lost'; i++) this.smallStep(seconds / steps, part);
    return this.events;
  }

  private smallStep(dt: number, controls: Controls): void {
    this.time += dt;
    this.stateTime += dt;
    this.distance += SCROLL_SPEED * dt;
    this.safe = Math.max(0, this.safe - dt);
    this.moveShip(dt, controls);
    this.reload = Math.max(0, this.reload - dt);
    this.useLaser(dt, controls.fire);
    if (controls.fire && !this.isLaserOn && !this.reload && this.state !== 'won') this.fire();
    this.launchMissiles(dt, controls.fire);
    this.moveDrones(dt, controls.fire);

    while (this.arrivals[0] && this.arrivals[0].at <= this.time) this.arrive(this.arrivals.shift()!.enemy);
    for (const enemy of this.enemies) this.moveEnemy(enemy, dt);
    this.enemies = this.enemies.filter((enemy) => !this.isGone(enemy));
    this.moveOn(dt);
    this.moveCannon(dt);
    this.movePickups(dt);
    this.changeBullets(dt);

    for (const thing of [...this.shots, ...this.bullets]) {
      thing.x += thing.vx * dt;
      thing.y += thing.vy * dt;
    }
    this.bullets = this.bullets.filter(({ x, y }) => x > -20 && x < WIDTH + 20 && y > -40 && y < this.height + 20);
    this.shots = this.shots.filter((shot) => shot.y > -20 && !this.hitSomething(shot));
    this.missiles = this.missiles.filter((missile) => this.moveMissile(missile, dt));
    this.checkShip();
  }

  // ---- The ship ----

  private moveShip(dt: number, { dragX, dragY, moveX, moveY }: Controls): void {
    const { ship } = this;
    if (this.state === 'won') {
      // Flies off to the next level.
      if (this.stateTime > 1.4) ship.y -= (this.stateTime - 1.4) * 700 * dt;
      ship.tilt *= 0.9;
      return;
    }
    const slower = moveX && moveY ? Math.SQRT1_2 : 1;
    const x = dragX + moveX * slower * KEY_SPEED * dt;
    ship.x += x;
    ship.y += dragY + moveY * slower * KEY_SPEED * dt;
    this.keepShipInside();
    // Leans into the turn, and back again.
    ship.tilt += (Math.max(-1, Math.min(1, x / dt / 260)) - ship.tilt) * Math.min(1, dt * 10);
  }

  private keepShipInside(): void {
    this.ship.x = Math.max(20, Math.min(WIDTH - 20, this.ship.x));
    this.ship.y = Math.max(90, Math.min(this.height - 40, this.ship.y));
  }

  private fire(): void {
    this.reload = SHOT_INTERVAL;
    for (const [offset, turn] of GUNS[this.power - 1]!) {
      this.shots.push({
        x: this.ship.x + offset, y: this.ship.y - 22 + Math.abs(offset) * 0.6,
        vx: Math.sin(turn) * SHOT_SPEED, vy: -Math.cos(turn) * SHOT_SPEED,
      });
    }
    this.events.push({ type: 'shot' });
  }

  /** They come from below. */
  private addDrones(below: number): void {
    const { x, y } = this.ship;
    this.drones = [-1, 1].map((side) => ({ x: x + side * DRONES.beside, y: y + below }));
  }

  private moveDrones(dt: number, isFiring: boolean): void {
    this.droneReload = Math.max(0, this.droneReload - dt);
    const { ship, drones } = this;
    const part = 1 - Math.exp(-DRONES.follow * dt);
    drones.forEach((drone, index) => {
      drone.x += (ship.x + (index ? 1 : -1) * DRONES.beside - drone.x) * part;
      drone.y += (ship.y + DRONES.behind - drone.y) * part;
    });
    if (!drones.length || !isFiring || this.droneReload || this.state === 'won') return;
    this.droneReload = SHOT_INTERVAL;
    for (const { x, y } of drones) this.shots.push({ x, y: y - DRONES.nose, vx: 0, vy: -SHOT_SPEED });
  }

  private launchMissiles(dt: number, isFiring: boolean): void {
    this.missileReload = Math.max(0, this.missileReload - dt);
    // The time stands still while the boss comes in, because nothing can hit it yet.
    if (!this.missileTime || this.state === 'warning' || this.state === 'won') return;
    this.missileTime = Math.max(0, this.missileTime - dt);
    if (!isFiring || this.missileReload) return;
    this.missileReload = MISSILE.interval;
    for (const side of [-1, 1]) this.missiles.push({ x: this.ship.x + side * 20, y: this.ship.y, angle: side * 0.35, speed: MISSILE.start, time: 0 });
    this.events.push({ type: 'missile' });
  }

  /** Takes the place of the guns, and stands still just like the missiles while the boss comes in. */
  private useLaser(dt: number, isFiring: boolean): void {
    this.laserReload = Math.max(0, this.laserReload - dt);
    this.isLaserOn = isFiring && this.laserTime > 0 && this.state !== 'won';
    if (this.state !== 'warning' && this.state !== 'won') this.laserTime = Math.max(0, this.laserTime - dt);
    if (!this.isLaserOn) return;
    // The heavy shells of the cannon go through it.
    this.bullets = this.bullets.filter((bullet) => {
      if (bullet.look === 'shell' || !this.isInLaser(bullet, bullet.radius, bullet.radius)) return true;
      this.events.push({ type: 'spark', x: bullet.x, y: bullet.y });
      return false;
    });
    if (this.laserReload) return;
    this.laserReload = LASER.interval;
    this.events.push({ type: this.laserKind === 'wave' ? 'wave' : 'zap' });
    this.burn();
  }

  private isInLaser({ x, y }: Place, width: number, height: number): boolean {
    return Math.abs(x - this.ship.x) < width + LASERS[this.laserKind].halfWidth && y + height > 0 && y < this.ship.y - LASER.nose;
  }

  /** Hurts everything in the laser at once. */
  private burn(): void {
    const { boss, cannon, ship } = this;
    const { damage } = LASERS[this.laserKind];
    const spark = (place: Place, width: number, height: number): void => {
      this.events.push({ type: 'spark', x: Math.max(place.x - width, Math.min(place.x + width, ship.x)), y: place.y + height * 0.5 });
    };
    for (const enemy of [...this.enemies]) {
      const { width, height } = ENEMIES[enemy.kind];
      if (!this.isInLaser(enemy, width, height)) continue;
      spark(enemy, width, height);
      this.damage(enemy, damage);
    }
    if (cannon && this.isCannonOn && this.isInLaser(cannon, CANNON.size, CANNON.size)) {
      spark(cannon, CANNON.size, CANNON.size);
      this.damageCannon(cannon, damage);
    }
    if (!boss || this.state !== 'boss') return;
    const isProtected = hasBubble(boss);
    const size = GUARDS[boss.kind]?.size ?? 0;
    for (const guard of guardsAround(boss)) if (guard.health > 0 && this.isInLaser(guard, size, size)) this.hitGuard(boss, guard, damage);
    const { width, height } = BOSSES[boss.kind];
    if (isProtected) {
      if (this.isInLaser(boss, BUBBLE_SIZE, BUBBLE_SIZE)) boss.bubbleHit = LASER.interval;
    } else if (bossUp(boss) > OUT_OF_REACH && this.isInLaser(boss, width, height)) {
      spark(boss, width, height);
      this.damageBoss(boss, damage);
    }
  }

  /** Returns whether it still flies. */
  private moveMissile(missile: Missile, dt: number): boolean {
    missile.time += dt;
    missile.speed = Math.min(MISSILE.speed, missile.speed + MISSILE.acceleration * dt);
    const target = missile.time < MISSILE.steers && this.missileTarget(missile);
    if (target) {
      const turn = Math.atan2(target.x - missile.x, missile.y - target.y) - missile.angle;
      const shortest = Math.atan2(Math.sin(turn), Math.cos(turn));
      missile.angle += Math.max(-MISSILE.turn * dt, Math.min(MISSILE.turn * dt, shortest));
    }
    missile.x += Math.sin(missile.angle) * missile.speed * dt;
    missile.y -= Math.cos(missile.angle) * missile.speed * dt;
    const { x, y } = missile;
    if (x < -30 || x > WIDTH + 30 || y < -30 || y > this.height + 30) return false;
    const struck = this.enemyAt(missile);
    if (!this.hitSomething(missile, MISSILE.damage)) return true;
    for (const enemy of [...this.enemies]) {
      if (enemy !== struck && Math.hypot(enemy.x - x, enemy.y - y) < MISSILE.reach + ENEMIES[enemy.kind].width / 2) this.damage(enemy, MISSILE.blast);
    }
    this.events.push({ type: 'missileHit', x, y });
    return false;
  }

  /** The nearest thing on the screen that it can hurt, and that it doesn't have to turn back for. */
  private missileTarget({ x, y }: Missile): Place | undefined {
    const { boss } = this;
    const targets: Place[] = this.enemies.filter((enemy) => enemy.y > 0 && enemy.x > 0 && enemy.x < WIDTH);
    if (boss && this.state === 'boss') {
      if (hasBubble(boss)) targets.push(...guardsAround(boss).filter(({ health }) => health > 0));
      else if (bossUp(boss) > OUT_OF_REACH) targets.push(boss);
    }
    const distance = (place: Place): number => Math.hypot(place.x - x, place.y - y);
    return targets.filter((place) => place.y < y + 40).sort((a, b) => distance(a) - distance(b))[0];
  }

  private checkShip(): void {
    if (this.safe || this.state === 'won') return;
    const { x, y } = this.ship;
    const bullets = this.bullets.filter((other) => Math.hypot(other.x - x, other.y - y) < other.radius + SHIP_RADIUS);
    const isShell = bullets.some(({ look }) => look === 'shell');
    // Ground enemies are far below.
    const enemy = this.enemies.find((other) => other.path !== 'ground' && this.touches(other, ENEMIES[other.kind], SHIP_RADIUS, 0.8));
    const boss = this.boss && bossUp(this.boss) > OUT_OF_REACH && this.touches(this.boss, BOSSES[this.boss.kind], SHIP_RADIUS, 0.8);
    const guard = this.boss && guardsAround(this.boss).some((other) => other.health > 0 && Math.hypot(other.x - x, other.y - y) < GUARDS[this.boss!.kind]!.size * 0.8 + SHIP_RADIUS);
    const beam = this.beams.some((other) => this.isInBeam(other));
    const strike = this.strikes.some((other) => other.time > STRIKE_WARNING && Math.abs(other.x - x) < STRIKE_HALF_WIDTH + SHIP_RADIUS / 2);
    const impact = this.impacts.some((other) => other.time > IMPACT_WARNING && Math.hypot(other.x - x, other.y - y) < IMPACT_SIZE + SHIP_RADIUS / 2);
    if (!bullets.length && !enemy && !boss && !guard && !strike && !impact && !beam) return;
    if (enemy) this.damage(enemy, 10);
    // A fair chance to recover.
    this.bullets = [];
    // A shell goes straight through the shield.
    if (this.hasShield && !isShell) {
      this.hasShield = false;
      this.safe = 1.2;
      this.events.push({ type: 'shieldLost', x, y });
      return;
    }
    this.hasShield = false;
    this.lives--;
    this.power = Math.max(1, this.power - 1);
    this.missileTime = 0;
    this.laserTime = 0;
    for (const drone of this.drones) this.events.push({ type: 'boom', ...drone, kind: 'light' });
    this.drones = [];
    this.safe = SAFE_SECONDS;
    this.events.push({ type: 'hurt', x, y });
    if (!this.lives) {
      this.state = 'lost';
      this.events.push({ type: 'lost' });
    }
  }

  private isInBeam(beam: Beam): boolean {
    if (!this.boss || beam.time < BEAM_WARNING) return false;
    const angle = beamAngle(beam);
    const [dx, dy] = [this.ship.x - this.boss.x, this.ship.y - this.boss.y];
    return dx * Math.sin(angle) + dy * Math.cos(angle) > 0 && Math.abs(dx * Math.cos(angle) - dy * Math.sin(angle)) < BEAM_HALF_WIDTH + SHIP_RADIUS / 2;
  }

  /** Whether the ship touches an oval, a bit smaller than it looks. */
  private touches(other: Place, { width, height }: { width: number; height: number }, margin: number, size: number): boolean {
    return ((other.x - this.ship.x) / (width * size + margin)) ** 2 + ((other.y - this.ship.y) / (height * size + margin)) ** 2 < 1;
  }

  // ---- Enemies ----

  /** The special weapons of the level in another order each time. */
  private shuffleWeapons(waves: readonly Wave[]): Wave[] {
    const places = waves.filter(({ drop }) => WEAPONS.includes(drop));
    const weapons = places.map(({ drop }) => drop!);
    for (let i = weapons.length - 1; i > 0; i--) {
      const other = Math.floor(this.random() * (i + 1));
      [weapons[i], weapons[other]] = [weapons[other]!, weapons[i]!];
    }
    return waves.map((wave) => places.includes(wave) ? { ...wave, drop: weapons[places.indexOf(wave)]! } : wave);
  }

  private expand(wave: Wave): { at: number; enemy: Enemy }[] {
    const middle = (wave.count - 1) / 2;
    return Array.from({ length: wave.count }, (_, index) => {
      const delay = wave.spread ? Math.abs(index - middle) * 0.28 : index * (wave.gap ?? 0);
      return { at: wave.at + delay, enemy: this.create(wave, index) };
    });
  }

  private create({ kind: usual, path, count, spread, scatter, mirror = false, tanks, hardTanks, drop }: Wave, index = 0): Enemy {
    const isTank = tanks?.includes(index) || (this.difficulty === 'hard' && hardTanks?.includes(index));
    const kind = isTank ? 'tank' : usual;
    return {
      kind, path, time: 0, mirror,
      offset: scatter ? (this.random() - 0.5) * (WIDTH - 60) : spread ? (index - (count - 1) / 2) * spread : 0,
      x: 0, y: -60, angle: 0, flash: 0, driven: 0,
      health: ENEMIES[kind].health * this.settings.health,
      nextShot: ENEMIES[kind].reload * this.settings.reload * (0.4 + this.random() * 0.6),
      drop: index === count - 1 ? drop : undefined,
    };
  }

  private arrive(enemy: Enemy): void {
    if (enemy.path === 'ground') {
      const { theme } = this.plan;
      const y = -40 - this.distance;
      enemy.x = groundX(theme, y);
      enemy.y = -40;
      // On the rail, or anywhere in the free space; a large tank needs all of it.
      if (!RAILS[theme] && enemy.kind !== 'tank') enemy.x += (this.random() - 0.5) * 40;
    }
    this.enemies.push(enemy);
  }

  private moveEnemy(enemy: Enemy, dt: number): void {
    enemy.time += dt;
    enemy.flash = Math.max(0, enemy.flash - dt);
    if (enemy.path === 'ground') {
      this.drive(enemy, dt);
    } else {
      const { seconds, points } = PATHS[enemy.path];
      const [x, y] = along(points, enemy.time / seconds);
      const newX = (enemy.mirror ? 1 - x : x) * WIDTH + enemy.offset;
      const newY = y * this.height;
      if (enemy.time > dt) enemy.angle = Math.atan2(enemy.x - newX, newY - enemy.y);
      enemy.x = newX;
      enemy.y = newY;
    }
    enemy.nextShot -= dt;
    if (enemy.nextShot > 0 || !this.canAim(enemy) || this.state === 'won') return;
    enemy.nextShot = ENEMIES[enemy.kind].reload * this.settings.reload * (0.8 + this.random() * 0.4);
    if (enemy.kind === 'tank') this.fireTank(enemy);
    else if (enemy.kind === 'heavy') this.fan(enemy, 5, 0.26);
    else if (enemy.kind !== 'light' || this.random() < 0.7) this.aim(enemy);
  }

  /** Not from behind or beside the ship: that can't be seen coming. */
  private canAim({ y }: Enemy): boolean {
    return y >= 10 && y <= this.ship.y - 130;
  }

  /** Its barrels light up just before it fires. */
  isCharging(enemy: Enemy): boolean {
    return enemy.kind === 'tank' && enemy.nextShot < TANK_GUN.charge && this.canAim(enemy);
  }

  /** Two shells side by side. */
  private fireTank(tank: Enemy): void {
    const angle = this.aimAngle(tank);
    for (const muzzle of muzzles(tank, angle)) this.shoot(muzzle, angle, TANK_GUN.speed, TANK_GUN.radius, 'shell');
    this.events.push({ type: 'tankShot', x: tank.x + Math.sin(angle) * TANK_GUN.reach, y: tank.y + Math.cos(angle) * TANK_GUN.reach });
  }

  /** Slowly over the ground, around whatever is in the way; it stops where it can't get through. */
  private drive(enemy: Enemy, dt: number): void {
    enemy.y += SCROLL_SPEED * dt;
    const { theme } = this.plan;
    const y = enemy.y - this.distance;
    const way = DRIVE_SPEED * dt;
    const rail = RAILS[theme];
    if (rail) {
      enemy.angle = Math.atan2(rail(y - 5) - rail(y + 5), 10);
      enemy.y += way * Math.cos(enemy.angle);
      enemy.x = rail(y + way * Math.cos(enemy.angle));
      enemy.driven += way;
      return;
    }
    // To the side with the most space, in time.
    const ahead = (side: number): number => spaceAt(theme, enemy.x + side, y + 45);
    const [wide, narrow] = enemy.kind === 'tank' ? [40, 25] : [30, 18];
    const wanted = ahead(0) > wide ? 0 : ahead(8) > ahead(-8) ? -0.6 : 0.6;
    const angle = enemy.angle + Math.max(-0.5 * dt, Math.min(0.5 * dt, wanted - enemy.angle));
    const x = Math.max(28, Math.min(WIDTH - 28, enemy.x - Math.sin(angle) * way));
    const next = y + Math.cos(angle) * way;
    enemy.angle = angle;
    const space = spaceAt(theme, x, next);
    if (space < narrow && space < spaceAt(theme, enemy.x, y)) return;
    enemy.x = x;
    enemy.y += next - y;
    enemy.driven += way;
  }

  private isGone(enemy: Enemy): boolean {
    return enemy.path === 'ground' ? enemy.y > this.height + 40 : enemy.time > PATHS[enemy.path].seconds;
  }

  private shoot({ x, y }: Place, angle: number, speed = 1, radius = 5, look?: Bullet['look']): void {
    const fast = BULLET_SPEED * speed * this.settings.speed;
    this.bullets.push({ x, y, vx: Math.sin(angle) * fast, vy: Math.cos(angle) * fast, radius, ...(look && { look }) });
  }

  /** Crystals burst, and spores follow the ship for a while. */
  private changeBullets(dt: number): void {
    for (const bullet of this.bullets) {
      if (bullet.follows && bullet.follows > 0) {
        bullet.follows -= dt;
        const angle = Math.atan2(bullet.vx, bullet.vy);
        const off = ((this.aimAngle(bullet) - angle + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
        const next = angle + Math.max(-SPORE_TURN * dt, Math.min(SPORE_TURN * dt, off));
        const speed = Math.hypot(bullet.vx, bullet.vy);
        Object.assign(bullet, { vx: Math.sin(next) * speed, vy: Math.cos(next) * speed });
      }
      if (bullet.fuse) bullet.fuse -= dt;
    }
    const isDone = ({ fuse }: Bullet): boolean => fuse !== undefined && fuse <= 0;
    const done = this.bullets.filter(isDone);
    if (!done.length) return;
    this.bullets = this.bullets.filter((bullet) => !isDone(bullet));
    for (const { x, y } of done) {
      this.events.push({ type: 'burst', x, y });
      for (let i = 0; i < 8; i++) this.shoot({ x, y }, ((i + 0.5) / 8) * Math.PI * 2, 0.8);
    }
  }

  /** Towards the ship; 0 is straight down. */
  private aimAngle(from: Place): number {
    return Math.atan2(this.ship.x - from.x, this.ship.y - from.y);
  }

  private aim(from: Place, speed = 1): void {
    this.shoot(from, this.aimAngle(from), speed);
  }

  private fan(from: Place, count: number, step: number): void {
    for (let i = 0; i < count; i++) this.shoot(from, (i - (count - 1) / 2) * step);
  }

  private damage(enemy: Enemy, amount: number): void {
    enemy.health -= amount;
    enemy.flash = 0.08;
    if (enemy.health > 0) return;
    this.enemies = this.enemies.filter((other) => other !== enemy);
    this.score += ENEMIES[enemy.kind].points;
    this.events.push({ type: 'boom', x: enemy.x, y: enemy.y, kind: enemy.kind });
    if (enemy.drop) this.pickups.push({ x: Math.max(25, Math.min(WIDTH - 25, enemy.x)), y: enemy.y, kind: enemy.drop, time: 0 });
  }

  private enemyAt(place: Place): Enemy | undefined {
    return this.enemies.find((enemy) => isInside(place, enemy, ENEMIES[enemy.kind]));
  }

  private hitSomething(shot: Place, amount = 1): boolean {
    const enemy = this.enemyAt(shot);
    const { boss, cannon } = this;
    if (enemy) this.damage(enemy, amount);
    else if (boss && this.state === 'boss' && this.hitGuard(boss, shot, amount)) return true;
    else if (boss && this.state === 'boss' && hasBubble(boss) && Math.hypot(shot.x - boss.x, shot.y - boss.y) < BUBBLE_SIZE) boss.bubbleHit = 0.12;
    else if (boss && this.state === 'boss' && bossUp(boss) > OUT_OF_REACH && isInside(shot, boss, BOSSES[boss.kind])) this.damageBoss(boss, amount);
    // While it is off, shots fly over it, so it doesn't protect the boss.
    else if (cannon && this.isCannonOn && cannon.y > 0 && Math.hypot(shot.x - cannon.x, shot.y - cannon.y) < CANNON.size) this.damageCannon(cannon, amount);
    else return false;
    this.events.push({ type: 'spark', x: shot.x, y: shot.y });
    return true;
  }

  private hitGuard(boss: Boss, { x, y }: Place, amount: number): boolean {
    const index = guardsAround(boss).findIndex((other) => other.health > 0 && Math.hypot(other.x - x, other.y - y) < GUARDS[boss.kind]!.size);
    if (index < 0) return false;
    const left = (boss.guards![index] = boss.guards![index]! - amount);
    this.events.push(left > 0 ? { type: 'spark', x, y } : boss.kind === 'fortress' ? { type: 'crack', x, y } : { type: 'boom', x, y, kind: 'medium' });
    return true;
  }

  // ---- Pick-ups ----

  private movePickups(dt: number): void {
    const { ship } = this;
    for (const pickup of this.pickups) {
      pickup.time += dt;
      const distance = Math.hypot(ship.x - pickup.x, ship.y - pickup.y);
      if (distance < 75) {
        // Close enough: it comes to the ship.
        pickup.x += ((ship.x - pickup.x) / distance) * 260 * dt;
        pickup.y += ((ship.y - pickup.y) / distance) * 260 * dt;
      } else {
        pickup.y += 75 * dt;
      }
      if (distance < 26) this.collect(pickup);
    }
    this.pickups = this.pickups.filter((pickup) => pickup.y < this.height + 30);
  }

  private collect(pickup: Pickup): void {
    this.pickups = this.pickups.filter((other) => other !== pickup);
    const { kind, x, y } = pickup;
    const isFull = kind === 'power' ? this.power === MAX_POWER : kind === 'shield' ? this.hasShield : kind === 'drones' && this.drones.length > 0;
    if (isFull) this.score += 500;
    else if (kind === 'power') this.power++;
    else if (kind === 'shield') this.hasShield = true;
    else if (kind === 'drones') this.addDrones(this.height - this.ship.y + 30);
    else {
      // One special weapon at a time: the newest.
      this.missileTime = kind === 'missiles' ? MISSILE_SECONDS : 0;
      this.laserTime = kind === 'missiles' ? 0 : LASER_SECONDS;
      if (kind !== 'missiles') this.laserKind = kind;
    }
    this.events.push({ type: 'pickup', x, y, kind });
  }

  // ---- The boss ----

  private moveOn(dt: number): void {
    for (const strike of this.strikes) {
      const before = strike.time;
      strike.time += dt;
      if (before <= STRIKE_WARNING && strike.time > STRIKE_WARNING) this.events.push({ type: 'strike' });
    }
    this.strikes = this.strikes.filter((strike) => strike.time < STRIKE_WARNING + STRIKE_SECONDS);
    for (const impact of this.impacts) {
      const before = impact.time;
      impact.time += dt;
      if (impact.isGeyser) impact.y += SCROLL_SPEED * dt;
      if (before <= IMPACT_WARNING && impact.time > IMPACT_WARNING) this.events.push({ type: impact.isGeyser ? 'geyser' : 'impact', x: impact.x, y: impact.y });
    }
    this.impacts = this.impacts.filter((impact) => impact.time < IMPACT_WARNING + (impact.isGeyser ? GEYSER_SECONDS : IMPACT_SECONDS));
    if (this.plan.theme === 'moon' && this.state === 'flying') this.wakeGeysers(dt);
    for (const beam of this.beams) {
      const before = beam.time;
      beam.time += dt;
      if (before <= BEAM_WARNING && beam.time > BEAM_WARNING && beam === this.beams[0]) this.events.push({ type: 'laser' });
    }
    this.beams = this.beams.filter((beam) => beam.time < BEAM_WARNING + BEAM_SECONDS);

    if (this.state === 'flying' && !this.arrivals.length && !this.enemies.some((enemy) => enemy.path !== 'ground')) {
      this.enter('warning');
      this.events.push({ type: 'warning' });
    } else if (this.state === 'warning' && this.stateTime > WARNING_SECONDS && !this.boss) {
      // Stronger for a stronger ship, so the fight takes about as long. Missiles do about twice as much as they add here, so they still help.
      const health = Math.round(this.plan.bossHealth * this.settings.health * (0.55 + 0.15 * this.power) + this.missileTime * 5);
      this.boss = {
        kind: this.plan.boss, x: WIDTH / 2, y: -140, time: 0, health, maxHealth: health,
        angry: false, nextAttack: 0.6, attack: 0, flash: 0,
      };
      this.protect(this.boss);
    }
    if (this.boss) this.moveBoss(this.boss, dt);
  }

  /** It is part of the landscape, so every time that comes by there is a new one. */
  private moveCannon(dt: number): void {
    if (this.plan.theme !== 'mothership') return;
    const place = LANDMARKS.mothership.cannon;
    const y = ((place.y + this.distance + CANNON_ABOVE) % LANDSCAPE_LENGTH) - CANNON_ABOVE;
    if (!this.cannon || y < this.cannon.y) {
      this.cannon = {
        x: place.x, y, angle: -0.5, health: CANNON.health,
        nextShot: CANNON.reload * this.settings.reload * 0.5, charge: 0, flash: 0, isWreck: false,
      };
    }
    const { cannon, ship } = this;
    cannon.y = y;
    cannon.flash = Math.max(0, cannon.flash - dt);
    if (!this.isCannonOn) {
      cannon.charge = 0;
      return;
    }
    if (cannon.charge) {
      // It doesn't turn now, so you can see where the shells will go.
      cannon.charge = Math.max(0, cannon.charge - dt);
      if (!cannon.charge) this.fireCannon(cannon);
      return;
    }
    const turn = Math.atan2(ship.x - cannon.x, ship.y - y) - cannon.angle;
    const fastest = CANNON.turn * this.settings.speed * dt;
    cannon.angle += Math.max(-fastest, Math.min(fastest, Math.atan2(Math.sin(turn), Math.cos(turn))));
    // Not while it is only partly on the screen.
    if (y < 20 || y > this.height - 40) return;
    cannon.nextShot -= dt;
    if (cannon.nextShot > 0) return;
    cannon.nextShot = CANNON.reload * this.settings.reload - CANNON.charge;
    cannon.charge = CANNON.charge;
    this.events.push({ type: 'charge' });
  }

  /** The boss is enough to watch, except for the best. */
  private get isCannonOn(): boolean {
    return !!this.cannon && !this.cannon.isWreck && (this.state === 'flying' || (this.difficulty === 'hard' && this.state !== 'won'));
  }

  private fireCannon({ x, y, angle }: Cannon): void {
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    for (const side of [-CANNON.side, CANNON.side]) {
      this.shoot({ x: x + sin * CANNON.reach + cos * side, y: y + cos * CANNON.reach - sin * side }, angle, CANNON.speed, CANNON.radius, 'shell');
    }
    this.events.push({ type: 'shell' });
  }

  private damageCannon(cannon: Cannon, amount: number): void {
    cannon.health -= amount;
    cannon.flash = 0.06;
    if (cannon.health > 0) return;
    const { x, y } = cannon;
    Object.assign(cannon, { isWreck: true, charge: 0 });
    this.score += CANNON.points;
    this.pickups.push({ x, y, kind: 'shield', time: 0 });
    this.events.push({ type: 'cannonDown', x, y });
  }

  /** Each geyser on the map erupts once while it passes by, near the ship. */
  private wakeGeysers(dt: number): void {
    GEYSERS.forEach((place, i) => {
      const y = (place.y + this.distance) % LANDSCAPE_LENGTH;
      const wakes = this.height - 300 + (i % 3) * 60;
      if (y >= wakes && y - SCROLL_SPEED * dt < wakes) this.impacts.push({ x: place.x, y, time: 0, isGeyser: true });
    });
  }

  /** New ice, generators or plates around it. */
  private protect(boss: Boss): void {
    const guards = GUARDS[boss.kind];
    if (guards) boss.guards = Array.from({ length: guards.count }, () => Math.ceil(guards.health * this.settings.health * (0.4 + 0.2 * this.power)));
  }

  private enter(state: World['state']): void {
    this.state = state;
    this.stateTime = 0;
  }

  private moveBoss(boss: Boss, dt: number): void {
    boss.time += dt;
    boss.flash = Math.max(0, boss.flash - dt);
    boss.charge = Math.max(0, (boss.charge ?? 0) - dt);
    boss.bubbleHit = Math.max(0, (boss.bubbleHit ?? 0) - dt);
    const { y } = BOSSES[boss.kind];
    if (this.state === 'warning') {
      const part = Math.min(1, boss.time / BOSS_ENTERS);
      boss.y = -140 + (y + 140) * (1 - (1 - part) ** 2);
      if (part === 1) {
        boss.time = 0;
        this.enter('boss');
      }
      return;
    }
    const sway = { bomber: 85, kraken: 45, worm: 75, fortress: 55, dragon: 65, station: 45, giant: 50, spider: 80, queen: 75, core: 35 }[boss.kind];
    boss.x = WIDTH / 2 + Math.sin(boss.time * 0.55) * sway;
    boss.y = y + Math.sin(boss.time * 0.9) * 14;
    if (boss.dive) this.moveDive(boss, boss.dive, dt);

    for (const shot of this.planned.filter((other) => other.at <= boss.time)) if (bossUp(boss) > OUT_OF_REACH) shot.fire();
    this.planned = this.planned.filter((other) => other.at > boss.time);
    boss.nextAttack -= dt;
    if (boss.nextAttack > 0) return;
    const attacks: readonly Attack[] = ATTACKS[boss.kind][boss.angry ? 'angry' : 'calm'];
    const attack = attacks[boss.attack++ % attacks.length]!;
    this.attack(boss, attack);
    const takes = attack === 'dive' ? DIVE.ends : attack === 'breath' ? BREATH.charge + BREATH.seconds * (boss.angry ? 2 : 1) : attack === 'lasers' ? 1.7 : attack === 'wall' && boss.angry ? WALL_INTERVAL : 0;
    boss.nextAttack = (boss.angry ? 1.25 : 1.7) * this.settings.reload + takes;
  }

  private moveDive(boss: Boss, dive: NonNullable<Boss['dive']>, dt: number): void {
    const before = dive.time;
    dive.time += dt;
    const passes = (moment: number): boolean => before < moment && dive.time >= moment;
    if (passes(DIVE.gone)) {
      dive.x = Math.max(60, Math.min(WIDTH - 60, this.ship.x));
      dive.y = Math.max(250, Math.min(this.height - 70, this.ship.y));
    }
    if (dive.time > DIVE.gone && dive.time < DIVE.back) Object.assign(boss, { x: dive.x, y: dive.y });
    if (passes(DIVE.rises)) {
      this.events.push({ type: 'strike' });
      for (let i = 0; i < 12; i++) this.shoot(boss, ((i + 0.5) / 12) * Math.PI * 2, 0.8, 6);
    }
    if (dive.time > DIVE.ends) boss.dive = undefined;
  }

  private attack(boss: Boss, attack: Attack): void {
    const later = (seconds: number, fire: () => void): void => {
      this.planned.push({ at: boss.time + seconds, fire });
    };
    const mouth = (): Place => ({ x: boss.x, y: boss.y + 35 });
    if (attack === 'fan') {
      later(0, () => this.fan(mouth(), 7, 0.24));
      later(0.5, () => this.fan(mouth(), 6, 0.24));
    } else if (attack === 'burst') {
      for (let i = 0; i < 4; i++) {
        later(i * 0.16, () => {
          for (const side of [-1, 1]) this.aim({ x: boss.x + side * 50, y: boss.y + 20 }, 1.35);
        });
      }
    } else if (attack === 'rain') {
      for (let i = 0; i < 10; i++) {
        later(i * 0.13, () => this.shoot({ x: boss.x + (this.random() - 0.5) * 210, y: boss.y + 15 }, 0, 0.9, 7));
      }
    } else if (attack === 'spiral') {
      for (let i = 0; i < 26; i++) later(i * 0.065, () => this.shoot(mouth(), -1.3 + Math.sin(i * 0.5) * 0.15 + (i / 25) * 2.6, 0.95));
    } else if (attack === 'ring') {
      const turn = this.random();
      later(0, () => {
        for (let i = 0; i < 16; i++) this.shoot(boss, ((i + turn) / 16) * Math.PI * 2, 0.85, 6);
      });
    } else if (attack === 'wall') {
      // The ship still has to get through a wall that is on its way.
      let opening = this.bullets.some(({ look, y }) => look === 'ice' && y < this.ship.y) ? this.opening : this.ship.x;
      for (let i = 0; i < (boss.angry ? 2 : 1); i++) {
        // Never far from the one before, so there is time to get there.
        opening += (this.random() < 0.5 ? -1 : 1) * (70 + this.random() * 60);
        if (opening < 60 || opening > WIDTH - 60) opening = WIDTH / 2 + (opening < 60 ? -30 : 30);
        const middle = opening;
        later(i * WALL_INTERVAL, () => this.dropWall(middle));
      }
      this.opening = opening;
    } else if (attack === 'breath') {
      boss.charge = BREATH.charge;
      const side = this.random() < 0.5 ? -1 : 1;
      for (let sweep = 0; sweep < (boss.angry ? 2 : 1); sweep++) {
        const start = BREATH.charge + sweep * BREATH.seconds;
        const from = sweep ? -side : side;
        later(start, () => this.events.push({ type: 'strike' }));
        for (let i = 0; i < BREATH.flames; i++) {
          later(start + i * 0.034, () => this.shoot({ x: boss.x, y: boss.y + 72 }, from * (0.6 - (i / BREATH.flames) * 0.7), 1.45, 9, 'fire'));
        }
      }
    } else if (attack === 'meteors') {
      // Every second one where the ship is at that moment, the others elsewhere.
      for (let i = 0; i < (boss.angry ? 9 : 6); i++) {
        later(i * 0.26, () => this.impacts.push(i % 2
          ? { x: 30 + this.random() * (WIDTH - 60), y: this.height - 60 - this.random() * 330, time: 0 }
          : { x: this.ship.x, y: this.ship.y, time: 0 }));
      }
    } else if (attack === 'geysers') {
      for (let i = 0; i < (boss.angry ? 8 : 5); i++) {
        // They move down with the ground, so they start a bit higher.
        later(i * 0.3, () => this.impacts.push({
          x: i % 2 ? 30 + this.random() * (WIDTH - 60) : this.ship.x,
          y: (i % 2 ? this.height - 60 - this.random() * 300 : this.ship.y) - SCROLL_SPEED * IMPACT_WARNING, time: 0, isGeyser: true,
        }));
      }
    } else if (attack === 'boulders') {
      const count = boss.angry ? 7 : 5;
      for (let i = 0; i < count; i++) later(i * 0.4, () => this.enemies.push(this.create({ at: 0, kind: 'rock', path: 'drift', count: 1, scatter: true })));
    } else if (attack === 'swarm') {
      const mirror = this.random() < 0.5;
      const path = this.random() < 0.5 ? 'swoop' : 'hook';
      for (let i = 0; i < (boss.angry ? 7 : 5); i++) later(i * 0.3, () => this.enemies.push(this.create({ at: 0, kind: 'light', path, count: 1, mirror })));
    } else if (attack === 'crystals') {
      const count = boss.angry ? 5 : 3;
      for (let i = 0; i < count; i++) {
        later(i * 0.28, () => {
          this.shoot(mouth(), (i - (count - 1) / 2) * (boss.angry ? 0.42 : 0.6), 0.95, 10, 'crystal');
          this.bullets.at(-1)!.fuse = 1.15 + (i % 2) * 0.35;
        });
      }
    } else if (attack === 'spores') {
      const count = boss.angry ? 6 : 5;
      for (let i = 0; i < count; i++) {
        later(i * 0.22, () => {
          this.shoot(mouth(), (i - (count - 1) / 2) * 0.45, 0.78, 7, 'spore');
          this.bullets.at(-1)!.follows = 2.2;
        });
      }
    } else if (attack === 'lasers') {
      // They close in on both sides, and leave a way through. When it is angry that way moves to the other side.
      const middle = (this.random() < 0.5 ? -1 : 1) * (0.06 + this.random() * 0.12);
      this.beams = [-1, 1].map((side) => ({
        time: 0, angles: [side * 0.72, middle + side * BEAM_OPENING, (boss.angry ? -middle : middle) + side * BEAM_OPENING],
      }));
    } else if (attack === 'dive') {
      boss.dive = { time: 0, x: boss.x, y: boss.y };
      later(0, () => this.events.push({ type: 'strike' }));
    } else {
      // One where the ship is, the others elsewhere, so there is always a way out.
      const first = Math.max(30, Math.min(WIDTH - 30, this.ship.x));
      const places = boss.angry ? [first, (first + 130) % WIDTH, (first + 260) % WIDTH] : [first, (first + 200) % WIDTH];
      this.strikes.push(...places.map((x) => ({ x, time: 0 })));
    }
  }

  /** A row of ice over the whole width, except for one opening. */
  private dropWall(opening: number): void {
    this.events.push({ type: 'strike' });
    for (let i = 0; i < WALL_BLOCKS; i++) {
      const x = ((i + 0.5) * WIDTH) / WALL_BLOCKS;
      if (Math.abs(x - opening) < WALL_OPENING / 2) continue;
      this.bullets.push({ x, y: -25 - (i % 2) * 7, vx: 0, vy: BULLET_SPEED * 0.85 * this.settings.speed, radius: 15, look: 'ice' });
    }
  }

  private damageBoss(boss: Boss, amount: number): void {
    if (this.state !== 'boss') return;
    boss.health -= amount;
    boss.flash = 0.06;
    if (!boss.angry && boss.health < boss.maxHealth / 2) {
      boss.angry = true;
      boss.attack = 0;
      this.protect(boss);
      this.events.push({ type: 'angry' });
    }
    if (boss.health > 0) return;
    this.score += BOSSES[boss.kind].points + this.lives * 1000;
    this.events.push({ type: 'bossDown', x: boss.x, y: boss.y }, { type: 'won' });
    this.boss = undefined;
    this.planned = [];
    this.bullets = [];
    this.strikes = [];
    this.impacts = [];
    this.beams = [];
    this.enemies = [];
    this.enter('won');
  }
}

/** The row of the landscape that is at the top of the screen. */
export const topRow = (distance: number): number => LANDSCAPE_LENGTH - (distance % LANDSCAPE_LENGTH);
