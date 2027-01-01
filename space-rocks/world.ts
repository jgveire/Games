// The rules of the game. Knows nothing about the page, so it can be tested on its own.
// The ship is at 0,0 and never moves. The short side of the screen is always 400 units long; y points down.

export type Size = 'large' | 'medium' | 'small';
export type BoosterKind = 'rapid' | 'triple' | 'shield';

interface Moving { x: number; y: number; vx: number; vy: number }
export interface Rock extends Moving {
  size: Size;
  /** How far each corner is from the middle, as a part of the radius. */
  corners: readonly number[];
  angle: number;
  spin: number;
}
export type Shot = Moving;
export interface Booster extends Moving { kind: BoosterKind; timeLeft: number }
export interface Ufo extends Moving { nextShot: number }

/** What the player does. Aiming at an angle (phone) goes before turning (keyboard). */
export interface Controls { aim?: number | undefined; turn: number; fire: boolean }

/** What happened, for the sounds and effects. */
export type GameEvent =
  | { type: 'shot' | 'ufoShot' | 'bomb' | 'hit' | 'over' | 'shieldLost' | 'wave' }
  | { type: 'rock'; x: number; y: number; size: Size }
  | { type: 'ufo'; x: number; y: number }
  | { type: 'booster'; x: number; y: number; kind: BoosterKind };

export const SHIP_RADIUS = 14;
export const UFO_RADIUS = 15;
export const BOOSTER_RADIUS = 14;
export const BOOSTER_SECONDS = 10;
const SHOT_RADIUS = 3;
const START_LIVES = 3;

export const ROCKS: Record<Size, { radius: number; speed: number; points: number; pieces?: Size }> = {
  large: { radius: 36, speed: 28, points: 20, pieces: 'medium' },
  medium: { radius: 21, speed: 40, points: 50, pieces: 'small' },
  small: { radius: 12, speed: 54, points: 100 },
};
const UFO_POINTS = 200;

const TURN_SPEED = 4.2; // Keyboard, in radians per second.
const AIM_SPEED = 12; // Phone: almost at once, but still a visible turn.
const SHOT_SPEED = 430;
const SHOT_INTERVAL = 0.26;
const RAPID_INTERVAL = 0.12;
const TRIPLE_SPREAD = 0.2;
const SAFE_SECONDS = 2.5;
const WAVE_PAUSE = 2;
const ROCK_INTERVAL = 1.4;
const BOOSTER_CHANCE = 0.12;
const BOOSTER_KINDS: readonly BoosterKind[] = ['rapid', 'triple', 'shield'];

const distance = (a: Moving, b: Moving): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Turns from one angle towards another along the shortest way, by at most the given step. */
export function turnTowards(from: number, to: number, step: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-step, Math.min(step, difference));
}

export class World {
  halfWidth = 200;
  halfHeight = 200;
  angle = -Math.PI / 2;
  rocks: Rock[] = [];
  shots: Shot[] = [];
  ufoShots: Shot[] = [];
  boosters: Booster[] = [];
  ufo: Ufo | undefined;
  score = 0;
  wave = 0;
  lives = START_LIVES;
  hasBomb = true;
  hasShield = false;
  /** Seconds left. */
  rapid = 0;
  triple = 0;
  safe = 0;

  private readonly random: () => number;
  private events: GameEvent[] = [];
  private reload = 0;
  private rocksToCome = 0;
  private nextRock = 0;
  private nextWave = 0.5;
  private nextUfo = 12;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get isOver(): boolean {
    return this.lives === 0;
  }

  resize(width: number, height: number): void {
    const scale = 400 / Math.min(width, height);
    this.halfWidth = (width * scale) / 2;
    this.halfHeight = (height * scale) / 2;
  }

  /** Moves the game on and returns what happened. */
  step(seconds: number, controls: Controls): GameEvent[] {
    this.events = [];
    // In small steps, so a fast shot can't jump over a small rock.
    const steps = Math.ceil(seconds * 60);
    for (let i = 0; i < steps && !this.isOver; i++) this.smallStep(seconds / steps, controls);
    return this.events;
  }

  /** Destroys everything dangerous. Each life has one bomb. */
  useBomb(): GameEvent[] {
    this.events = [];
    if (!this.hasBomb || this.isOver) return this.events;
    this.hasBomb = false;
    this.events.push({ type: 'bomb' });
    for (const rock of this.rocks) this.scoreRock(rock);
    this.rocks = [];
    this.ufoShots = [];
    if (this.ufo) this.destroyUfo(this.ufo);
    return this.events;
  }

  private smallStep(dt: number, controls: Controls): void {
    this.rapid = Math.max(0, this.rapid - dt);
    this.triple = Math.max(0, this.triple - dt);
    this.safe = Math.max(0, this.safe - dt);

    this.angle = controls.aim === undefined
      ? this.angle + controls.turn * TURN_SPEED * dt
      : turnTowards(this.angle, controls.aim, AIM_SPEED * dt);
    this.reload = Math.max(0, this.reload - dt);
    if (controls.fire && !this.reload) this.fire();

    this.bringRocks(dt);
    this.moveUfo(dt);
    const everything = [this.rocks, this.shots, this.ufoShots, this.boosters].flat();
    for (const thing of everything) {
      thing.x += thing.vx * dt;
      thing.y += thing.vy * dt;
    }
    for (const rock of this.rocks) {
      rock.angle += rock.spin * dt;
      // A rock that flew past comes back.
      if (this.isOutside(rock, ROCKS[rock.size].radius)) this.sendToShip(rock, ROCKS[rock.size].radius);
    }
    this.shots = this.shots.filter((shot) => !this.isOutside(shot, 0));
    this.ufoShots = this.ufoShots.filter((shot) => !this.isOutside(shot, 0));
    for (const booster of this.boosters) booster.timeLeft -= dt;
    this.boosters = this.boosters.filter((booster) => booster.timeLeft > 0 && !this.isOutside(booster, BOOSTER_RADIUS));

    this.shots = this.shots.filter((shot) => !this.hitSomething(shot));
    this.checkShip();
  }

  private between(low: number, high: number): number {
    return low + this.random() * (high - low);
  }

  private isOutside({ x, y }: Moving, margin: number): boolean {
    return Math.abs(x) > this.halfWidth + margin || Math.abs(y) > this.halfHeight + margin;
  }

  private fire(): void {
    this.reload = this.rapid ? RAPID_INTERVAL : SHOT_INTERVAL;
    for (const turn of this.triple ? [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD] : [0]) {
      const x = Math.cos(this.angle + turn);
      const y = Math.sin(this.angle + turn);
      this.shots.push({ x: x * SHIP_RADIUS, y: y * SHIP_RADIUS, vx: x * SHOT_SPEED, vy: y * SHOT_SPEED });
    }
    this.events.push({ type: 'shot' });
  }

  private bringRocks(dt: number): void {
    if (this.rocksToCome) {
      this.nextRock -= dt;
      if (this.nextRock > 0) return;
      this.nextRock = ROCK_INTERVAL;
      this.rocksToCome--;
      const rock = this.createRock('large', 0, 0);
      const { radius } = ROCKS.large;
      // Anywhere along the edge, just out of sight.
      const along = this.between(-1, 1);
      const side = this.random() < 0.5 ? -1 : 1;
      const fromSide = this.random() < this.halfHeight / (this.halfWidth + this.halfHeight);
      rock.x = fromSide ? side * (this.halfWidth + radius) : along * this.halfWidth;
      rock.y = fromSide ? along * this.halfHeight : side * (this.halfHeight + radius);
      this.sendToShip(rock, radius);
      this.rocks.push(rock);
    } else if (!this.rocks.length) {
      this.nextWave -= dt;
      if (this.nextWave > 0) return;
      this.nextWave = WAVE_PAUSE;
      this.wave++;
      this.rocksToCome = Math.min(2 + this.wave, 10);
      this.nextRock = 0;
      this.events.push({ type: 'wave' });
    }
  }

  private createRock(size: Size, x: number, y: number): Rock {
    return {
      size, x, y, vx: 0, vy: 0,
      corners: Array.from({ length: 10 }, () => this.between(0.78, 1.1)),
      angle: this.between(0, Math.PI * 2),
      spin: this.between(-0.8, 0.8),
    };
  }

  private rockSpeed(size: Size): number {
    return ROCKS[size].speed * Math.min(1 + (this.wave - 1) * 0.1, 2.6) * this.between(0.85, 1.15);
  }

  /** From the edge towards the ship, or just past it. */
  private sendToShip(rock: Rock, margin: number): void {
    rock.x = Math.max(-this.halfWidth - margin, Math.min(this.halfWidth + margin, rock.x));
    rock.y = Math.max(-this.halfHeight - margin, Math.min(this.halfHeight + margin, rock.y));
    const direction = Math.atan2(this.between(-60, 60) - rock.y, this.between(-60, 60) - rock.x);
    const speed = this.rockSpeed(rock.size);
    rock.vx = Math.cos(direction) * speed;
    rock.vy = Math.sin(direction) * speed;
  }

  private moveUfo(dt: number): void {
    const { ufo } = this;
    if (!ufo) {
      if (this.wave < 2) return;
      this.nextUfo -= dt;
      if (this.nextUfo > 0) return;
      const side = this.random() < 0.5 ? -1 : 1;
      const height = this.between(80, this.halfHeight * 0.65) * (this.random() < 0.5 ? -1 : 1);
      this.ufo = { x: side * (this.halfWidth + UFO_RADIUS), y: height, vx: -side * 50, vy: 0, nextShot: 1.5 };
      return;
    }
    ufo.x += ufo.vx * dt;
    ufo.nextShot -= dt;
    if (ufo.nextShot <= 0) {
      ufo.nextShot = 1.8;
      // Not a perfect shot: about half of them miss.
      const direction = Math.atan2(-ufo.y, -ufo.x) + this.between(-0.2, 0.2);
      const speed = 105;
      this.ufoShots.push({ x: ufo.x, y: ufo.y, vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed });
      this.events.push({ type: 'ufoShot' });
    }
    if (this.isOutside(ufo, UFO_RADIUS + 1)) this.removeUfo();
  }

  private removeUfo(): void {
    this.ufo = undefined;
    this.nextUfo = this.between(14, 24);
  }

  private destroyUfo(ufo: Ufo): void {
    this.score += UFO_POINTS;
    this.events.push({ type: 'ufo', x: ufo.x, y: ufo.y });
    this.removeUfo();
  }

  private hitSomething(shot: Shot): boolean {
    const booster = this.boosters.find((other) => distance(shot, other) < BOOSTER_RADIUS + SHOT_RADIUS);
    if (booster) {
      this.boosters = this.boosters.filter((other) => other !== booster);
      if (booster.kind === 'shield') this.hasShield = true;
      else this[booster.kind] = BOOSTER_SECONDS;
      this.events.push({ type: 'booster', x: booster.x, y: booster.y, kind: booster.kind });
      return true;
    }
    if (this.ufo && distance(shot, this.ufo) < UFO_RADIUS + SHOT_RADIUS) {
      this.destroyUfo(this.ufo);
      return true;
    }
    // A bit generous, because these are small.
    const ufoShot = this.ufoShots.find((other) => distance(shot, other) < 10);
    if (ufoShot) {
      this.ufoShots = this.ufoShots.filter((other) => other !== ufoShot);
      return true;
    }
    const rock = this.rocks.find((other) => distance(shot, other) < ROCKS[other.size].radius + SHOT_RADIUS);
    if (!rock) return false;
    this.scoreRock(rock);
    this.split(rock);
    return true;
  }

  private scoreRock(rock: Rock): void {
    this.score += ROCKS[rock.size].points;
    this.events.push({ type: 'rock', x: rock.x, y: rock.y, size: rock.size });
  }

  private split(rock: Rock): void {
    this.rocks = this.rocks.filter((other) => other !== rock);
    const { pieces } = ROCKS[rock.size];
    if (!pieces) return;
    const direction = Math.atan2(rock.vy, rock.vx);
    for (const side of [-1, 1]) {
      const piece = this.createRock(pieces, rock.x, rock.y);
      const turned = direction + side * this.between(0.4, 1.1);
      const speed = this.rockSpeed(pieces);
      piece.vx = Math.cos(turned) * speed;
      piece.vy = Math.sin(turned) * speed;
      this.rocks.push(piece);
    }
    if (!this.boosters.length && this.random() < BOOSTER_CHANCE) {
      const kind = BOOSTER_KINDS[Math.floor(this.random() * BOOSTER_KINDS.length)]!;
      const drift = this.between(0, Math.PI * 2);
      this.boosters.push({ x: rock.x, y: rock.y, vx: Math.cos(drift) * 14, vy: Math.sin(drift) * 14, kind, timeLeft: 9 });
    }
  }

  private checkShip(): void {
    if (this.safe) return;
    const ship = { x: 0, y: 0, vx: 0, vy: 0 };
    const rock = this.rocks.find((other) => distance(ship, other) < ROCKS[other.size].radius * 0.9 + SHIP_RADIUS * 0.8);
    const shot = this.ufoShots.find((other) => distance(ship, other) < SHIP_RADIUS);
    if (!rock && !shot) return;
    this.rocks = this.rocks.filter((other) => other !== rock);
    this.ufoShots = this.ufoShots.filter((other) => other !== shot);
    if (rock) this.events.push({ type: 'rock', x: rock.x, y: rock.y, size: rock.size });
    if (this.hasShield) {
      this.hasShield = false;
      this.safe = 1;
      this.events.push({ type: 'shieldLost' });
      return;
    }
    this.lives--;
    this.rapid = 0;
    this.triple = 0;
    this.hasBomb = this.lives > 0;
    this.safe = SAFE_SECONDS;
    this.events.push({ type: this.isOver ? 'over' : 'hit' });
  }
}
