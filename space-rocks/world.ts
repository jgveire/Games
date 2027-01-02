// The rules of the game. Knows nothing about the page, so it can be tested on its own.
// The ship is at 0,0 and never moves. The short side of the screen is always 400 units long; y points down.

export type Size = 'giant' | 'large' | 'medium' | 'small';
/** Explosive takes its neighbours with it, armored needs more hits, golden drops a booster but flies away. */
export type RockKind = 'plain' | 'explosive' | 'armored' | 'golden';
export type BoosterKind = 'rapid' | 'triple' | 'shield';
export type Theme = 'normal' | 'swarm' | 'raid' | 'giant';

interface Moving { x: number; y: number; vx: number; vy: number }
export interface Rock extends Moving {
  size: Size;
  kind: RockKind;
  /** How many more hits it takes. */
  hits: number;
  /** How often it flew past the ship. */
  passes: number;
  /** How far each corner is from the middle, as a part of the radius. */
  corners: readonly number[];
  angle: number;
  spin: number;
}
export type Shot = Moving;
export interface Booster extends Moving { kind: BoosterKind; timeLeft: number }
export interface Ufo extends Moving { nextShot: number }

/** What the player does. Aiming at an angle (phone, mouse) goes before turning (keyboard). */
export interface Controls { aim?: number | undefined; turn: number; fire: boolean }

/** What happened, for the sounds and effects. */
export type GameEvent =
  | { type: 'shot' | 'ufoShot' | 'bomb' | 'bombReady' | 'hit' | 'over' | 'shieldLost' | 'wave' }
  | { type: 'rock'; x: number; y: number; size: Size; points: number; close: boolean }
  | { type: 'chip' | 'explosion'; x: number; y: number }
  | { type: 'ufo'; x: number; y: number; points: number }
  | { type: 'booster'; x: number; y: number; kind: BoosterKind };

export const SHIP_RADIUS = 14;
export const UFO_RADIUS = 15;
export const BOOSTER_RADIUS = 14;
/** A rock shot within this distance of the ship counts double. */
const CLOSE_DISTANCE = 100;
export const EXPLOSION_RADIUS = 105;
const SHOT_RADIUS = 3;
const START_LIVES = 3;

export const ROCKS: Record<Size, { radius: number; speed: number; points: number; pieces: readonly Size[] }> = {
  giant: { radius: 62, speed: 14, points: 1000, pieces: ['large', 'large', 'large'] },
  large: { radius: 36, speed: 28, points: 20, pieces: ['medium', 'medium'] },
  medium: { radius: 21, speed: 40, points: 50, pieces: ['small', 'small'] },
  small: { radius: 12, speed: 54, points: 100, pieces: [] },
};
const ARMOR_HITS = 4;
const GOLDEN_POINTS = 250;
const GOLDEN_SPEED = 1.6;
const UFO_POINTS = 200;
const EXPLOSION_DAMAGE = 4;
const BOMB_DAMAGE = 10;

// Keyboard, in radians per second. Starts slowly, so a tap is a small correction.
const TURN_START = 0.8;
const TURN_SPEED = 4.6;
const TURN_RAMP_SECONDS = 0.35;
const AIM_SPEED = 12; // Phone and mouse: almost at once, but still a visible turn.
const SHOT_SPEED = 430;
const SHOT_INTERVAL = 0.26;
const RAPID_INTERVAL = 0.12;
const TRIPLE_SPREAD = 0.2;
const SAFE_SECONDS = 2.5;
const WAVE_PAUSE = 2;
export const BOOSTER_SECONDS = 10;
const BOOSTER_CHANCE = 0.15;
const BOOSTER_KINDS: readonly BoosterKind[] = ['rapid', 'triple', 'shield'];
/** Rocks that break this close to the ship send their pieces sideways. */
const SPLIT_SAFE_DISTANCE = 100;

export const COMBO_SECONDS = 2;
const COMBO_STEP = 5;
const MAX_MULTIPLIER = 5;
/** How many rocks fill the bomb. */
const BOMB_ROCKS = 40;

interface Coming { size: Size; kind: RockKind }

const distance = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);
const SHIP = { x: 0, y: 0 };

/** Turns from one angle towards another along the shortest way, by at most the given step. */
export function turnTowards(from: number, to: number, step: number): number {
  const difference = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-step, Math.min(step, difference));
}

/** Every five waves: two normal ones, a swarm of small rocks, a UFO raid and a giant rock. */
export function themeOf(wave: number): Theme {
  return ({ 3: 'swarm', 4: 'raid', 0: 'giant' } as const)[wave % 5] ?? 'normal';
}

export class World {
  halfWidth = 200;
  halfHeight = 200;
  angle = -Math.PI / 2;
  rocks: Rock[] = [];
  shots: Shot[] = [];
  ufoShots: Moving[] = [];
  boosters: Booster[] = [];
  ufos: Ufo[] = [];
  score = 0;
  wave = 0;
  lives = START_LIVES;
  /** From 0 to 1; the bomb works when it is full. */
  charge = 1;
  hasShield = false;
  /** Hits in a row, and the seconds left for the next one. */
  chain = 0;
  comboTime = 0;
  /** Seconds left. */
  rapid = 0;
  triple = 0;
  safe = 0;

  private readonly random: () => number;
  private events: GameEvent[] = [];
  private reload = 0;
  private turning = 0;
  private coming: Coming[] = [];
  private nextRock = 0;
  private rockInterval = 0;
  private nextWave = 0.5;
  private nextUfo = 12;
  private ufosToCome = 0;
  private swarmSide = 0;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  get isOver(): boolean {
    return this.lives === 0;
  }

  get hasBomb(): boolean {
    return this.charge === 1;
  }

  get multiplier(): number {
    return Math.min(1 + Math.floor(this.chain / COMBO_STEP), MAX_MULTIPLIER);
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

  /** Hits everything dangerous. Shooting rocks fills it again, and so does losing a life. */
  useBomb(): GameEvent[] {
    this.events = [];
    if (!this.hasBomb || this.isOver) return this.events;
    this.charge = 0;
    this.events.push({ type: 'bomb' });
    for (const rock of this.rocks) {
      rock.hits -= BOMB_DAMAGE;
      if (rock.hits <= 0) this.scoreRock(rock, false);
    }
    this.rocks = this.rocks.filter((rock) => rock.hits > 0);
    this.ufoShots = [];
    for (const ufo of this.ufos) this.destroyUfo(ufo, false);
    return this.events;
  }

  private smallStep(dt: number, controls: Controls): void {
    this.rapid = Math.max(0, this.rapid - dt);
    this.triple = Math.max(0, this.triple - dt);
    this.safe = Math.max(0, this.safe - dt);
    this.comboTime = Math.max(0, this.comboTime - dt);
    if (!this.comboTime) this.chain = 0;

    this.turn(dt, controls);
    this.reload = Math.max(0, this.reload - dt);
    if (controls.fire && !this.reload) this.fire();

    this.bringRocks(dt);
    this.bringUfos(dt);
    this.moveUfos(dt);
    for (const thing of [this.rocks, this.shots, this.ufoShots, this.boosters].flat()) {
      thing.x += thing.vx * dt;
      thing.y += thing.vy * dt;
    }
    for (const rock of this.rocks) rock.angle += rock.spin * dt;
    this.returnRocks();
    this.shots = this.shots.filter((shot) => !this.isOutside(shot, 0));
    this.ufoShots = this.ufoShots.filter((shot) => !this.isOutside(shot, 0));
    for (const booster of this.boosters) booster.timeLeft -= dt;
    this.boosters = this.boosters.filter((booster) => booster.timeLeft > 0 && !this.isOutside(booster, BOOSTER_RADIUS));

    this.shots = this.shots.filter((shot) => !this.hitSomething(shot));
    this.checkShip();
  }

  private turn(dt: number, { aim, turn }: Controls): void {
    if (aim !== undefined) {
      this.turning = 0;
      this.angle = turnTowards(this.angle, aim, AIM_SPEED * dt);
      return;
    }
    // The other way starts slowly again.
    if (Math.sign(turn) !== Math.sign(this.turning)) this.turning = 0;
    if (!turn) return;
    const speed = TURN_START + (TURN_SPEED - TURN_START) * Math.min(Math.abs(this.turning) / TURN_RAMP_SECONDS, 1);
    this.angle += turn * speed * dt;
    this.turning += turn * dt;
  }

  private between(low: number, high: number): number {
    return low + this.random() * (high - low);
  }

  private side(): number {
    return this.random() < 0.5 ? -1 : 1;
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
    if (this.coming.length) {
      this.nextRock -= dt;
      if (this.nextRock > 0) return;
      this.nextRock = this.rockInterval;
      const { size, kind } = this.coming.shift()!;
      this.rocks.push(this.placeAtEdge(this.createRock(size, kind, 0, 0)));
    } else if (!this.rocks.length && !this.ufosToCome && !(themeOf(this.wave) === 'raid' && this.ufos.length)) {
      this.nextWave -= dt;
      if (this.nextWave > 0) return;
      this.startWave();
    }
  }

  private startWave(): void {
    this.nextWave = WAVE_PAUSE;
    this.wave++;
    this.nextRock = 0;
    // The rocks of later waves follow each other faster.
    const hurry = Math.max(1 - (this.wave - 1) * 0.04, 0.35);
    this.rockInterval = 1.4 * hurry;
    const theme = themeOf(this.wave);
    const some = (count: number, size: Size): Coming[] => Array.from({ length: count }, () => ({ size, kind: 'plain' }));
    if (theme === 'swarm') {
      this.coming = some(Math.min(10 + this.wave * 2, 36), 'small');
      this.rockInterval = 0.55 * hurry;
    } else if (theme === 'raid') {
      this.coming = some(3, 'large');
      this.rockInterval = 5 * hurry;
      this.ufosToCome = Math.min(3 + Math.floor(this.wave / 5), 8);
      this.nextUfo = 1;
    } else if (theme === 'giant') {
      this.coming = [...some(1, 'giant'), ...some(Math.min(2 + Math.floor(this.wave / 5), 6), 'medium')];
      this.rockInterval = 4 * hurry;
    } else {
      this.coming = Array.from({ length: Math.min(2 + this.wave, 20) }, (_, index) => ({ size: 'large', kind: this.pickKind(index) }));
    }
    if (this.wave > 1 && theme !== 'giant') {
      this.coming.splice(Math.floor(this.between(1, this.coming.length)), 0, { size: 'medium', kind: 'golden' });
    }
    this.events.push({ type: 'wave' });
  }

  private pickKind(index: number): RockKind {
    if (this.wave < 2) return 'plain';
    // One for certain, after another rock that it can take with it.
    if (index === 1) return 'explosive';
    const chance = this.random();
    if (chance < 0.12) return 'explosive';
    return this.wave > 5 && chance < 0.3 ? 'armored' : 'plain';
  }

  private createRock(size: Size, kind: RockKind, x: number, y: number): Rock {
    return {
      size, kind, x, y, vx: 0, vy: 0, passes: 0,
      hits: size === 'giant' ? 12 + this.wave : kind === 'armored' ? ARMOR_HITS : 1,
      corners: Array.from({ length: 10 }, () => this.between(0.78, 1.1)),
      angle: this.between(0, Math.PI * 2),
      spin: this.between(-0.8, 0.8) * (size === 'giant' ? 0.3 : 1),
    };
  }

  /** Just out of sight: anywhere, or for a swarm six at a time from the same direction. */
  private placeAtEdge(rock: Rock): Rock {
    const { radius } = ROCKS[rock.size];
    if (themeOf(this.wave) === 'swarm') {
      if (this.coming.length % 6 === 0 || !this.swarmSide) this.swarmSide = this.between(0.01, Math.PI * 2);
      const direction = this.swarmSide + this.between(-0.35, 0.35);
      const far = this.halfWidth + this.halfHeight;
      const reach = Math.min(far, (this.halfWidth + radius) / Math.abs(Math.cos(direction)), (this.halfHeight + radius) / Math.abs(Math.sin(direction)));
      rock.x = Math.cos(direction) * reach;
      rock.y = Math.sin(direction) * reach;
    } else {
      const along = this.between(-1, 1);
      const side = this.side();
      const fromSide = this.random() < this.halfHeight / (this.halfWidth + this.halfHeight);
      rock.x = fromSide ? side * (this.halfWidth + radius) : along * this.halfWidth;
      rock.y = fromSide ? along * this.halfHeight : side * (this.halfHeight + radius);
    }
    this.send(rock, radius);
    return rock;
  }

  private rockSpeed({ size, kind }: Rock): number {
    const faster = Math.min(1 + (this.wave - 1) * 0.11, 4) * (kind === 'golden' ? GOLDEN_SPEED : 1);
    return ROCKS[size].speed * faster * this.between(0.85, 1.15);
  }

  /** From the edge towards the ship. After a miss it first flies by at a distance; a golden rock always does. */
  private send(rock: Rock, margin: number): void {
    rock.x = Math.max(-this.halfWidth - margin, Math.min(this.halfWidth + margin, rock.x));
    rock.y = Math.max(-this.halfHeight - margin, Math.min(this.halfHeight + margin, rock.y));
    let x = this.between(-60, 60);
    let y = this.between(-60, 60);
    if (rock.size !== 'giant' && (rock.kind === 'golden' || rock.passes % 2 === 1)) {
      // A point beside the ship, seen from the rock.
      const beside = Math.atan2(rock.y, rock.x) + this.side() * Math.PI / 2;
      x = Math.cos(beside) * 120;
      y = Math.sin(beside) * 120;
    }
    const direction = Math.atan2(y - rock.y, x - rock.x);
    const speed = this.rockSpeed(rock);
    rock.vx = Math.cos(direction) * speed;
    rock.vy = Math.sin(direction) * speed;
  }

  /** A rock that flew past comes back, except a golden one. */
  private returnRocks(): void {
    this.rocks = this.rocks.filter((rock) => {
      const { radius } = ROCKS[rock.size];
      if (!this.isOutside(rock, radius)) return true;
      if (rock.kind === 'golden') return false;
      rock.passes++;
      this.send(rock, radius);
      return true;
    });
  }

  private bringUfos(dt: number): void {
    const isRaid = themeOf(this.wave) === 'raid';
    if (this.wave < 2 || (isRaid ? !this.ufosToCome || this.ufos.length > 1 : this.ufos.length)) return;
    this.nextUfo -= dt;
    if (this.nextUfo > 0) return;
    this.nextUfo = isRaid ? 3.5 : this.between(14, 24);
    if (isRaid) this.ufosToCome--;
    const side = this.side();
    const height = this.between(80, Math.max(this.halfHeight * 0.65, 100)) * this.side();
    this.ufos.push({ x: side * (this.halfWidth + UFO_RADIUS), y: height, vx: -side * 50, vy: 0, nextShot: 1.5 });
  }

  private moveUfos(dt: number): void {
    for (const ufo of this.ufos) {
      ufo.x += ufo.vx * dt;
      ufo.nextShot -= dt;
      if (ufo.nextShot > 0) continue;
      ufo.nextShot = Math.max(1.9 - this.wave * 0.04, 1);
      // Not a perfect shot: about half of them miss.
      const direction = Math.atan2(-ufo.y, -ufo.x) + this.between(-0.2, 0.2);
      const speed = Math.min(95 + this.wave * 4, 190);
      this.ufoShots.push({ x: ufo.x, y: ufo.y, vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed });
      this.events.push({ type: 'ufoShot' });
    }
    this.ufos = this.ufos.filter((ufo) => !this.isOutside(ufo, UFO_RADIUS + 1));
  }

  private destroyUfo(ufo: Ufo, inCombo = true): void {
    this.ufos = this.ufos.filter((other) => other !== ufo);
    const points = UFO_POINTS * (inCombo ? this.multiplier : 1);
    this.events.push({ type: 'ufo', x: ufo.x, y: ufo.y, points });
    this.score += points;
    if (inCombo) this.addToCombo();
  }

  private addToCombo(): void {
    this.chain++;
    this.comboTime = COMBO_SECONDS;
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
    const ufo = this.ufos.find((other) => distance(shot, other) < UFO_RADIUS + SHOT_RADIUS);
    if (ufo) {
      this.destroyUfo(ufo);
      return true;
    }
    // A bit generous, because these are small.
    const ufoShot = this.ufoShots.find((other) => distance(shot, other) < 10);
    if (ufoShot) {
      this.ufoShots = this.ufoShots.filter((other) => other !== ufoShot);
      this.addToCombo();
      return true;
    }
    const rock = this.rocks.find((other) => distance(shot, other) < ROCKS[other.size].radius + SHOT_RADIUS);
    if (!rock) return false;
    this.damage(rock, 1);
    return true;
  }

  private damage(rock: Rock, hits: number, isExplosion = false): void {
    rock.hits -= hits;
    if (rock.hits > 0) {
      // Keeps the combo going, but only a destroyed rock adds to it.
      if (this.chain) this.comboTime = COMBO_SECONDS;
      this.events.push({ type: 'chip', x: rock.x, y: rock.y });
      return;
    }
    this.rocks = this.rocks.filter((other) => other !== rock);
    this.scoreRock(rock, true);
    this.addToCombo();
    this.fillBomb();
    if (rock.kind === 'explosive') this.explode(rock);
    else if (rock.kind === 'golden') this.dropBooster(rock);
    else if (!isExplosion || rock.size === 'giant') this.split(rock);
  }

  /** Destroys what is near without leaving pieces, and sets off other explosive rocks. */
  private explode({ x, y }: Rock): void {
    this.events.push({ type: 'explosion', x, y });
    const isNear = (other: Moving, radius: number): boolean => distance({ x, y }, other) < EXPLOSION_RADIUS + radius;
    for (const rock of this.rocks.filter((other) => isNear(other, ROCKS[other.size].radius))) {
      // Another explosion may have been first.
      if (this.rocks.includes(rock)) this.damage(rock, EXPLOSION_DAMAGE, true);
    }
    for (const ufo of this.ufos.filter((other) => isNear(other, UFO_RADIUS))) this.destroyUfo(ufo);
    this.ufoShots = this.ufoShots.filter((other) => !isNear(other, 0));
  }

  private fillBomb(): void {
    if (this.hasBomb) return;
    // Rounding must not keep it from getting full.
    const charge = this.charge + 1 / BOMB_ROCKS;
    this.charge = charge > 0.999 ? 1 : charge;
    if (this.hasBomb) this.events.push({ type: 'bombReady' });
  }

  private scoreRock(rock: Rock, inCombo: boolean): void {
    const close = inCombo && distance(SHIP, rock) < CLOSE_DISTANCE;
    const base = rock.kind === 'golden' ? GOLDEN_POINTS : ROCKS[rock.size].points * (rock.kind === 'armored' ? 3 : 1);
    const points = base * (inCombo ? this.multiplier : 1) * (close ? 2 : 1);
    this.events.push({ type: 'rock', x: rock.x, y: rock.y, size: rock.size, points, close });
    this.score += points;
  }

  private split(rock: Rock): void {
    const { pieces } = ROCKS[rock.size];
    if (!pieces.length) return;
    // Close to the ship they go sideways or away from it, because nobody could stop them in time.
    const isClose = distance(SHIP, rock) < SPLIT_SAFE_DISTANCE;
    const direction = isClose ? Math.atan2(rock.y, rock.x) : Math.atan2(rock.vy, rock.vx);
    pieces.forEach((size, index) => {
      const piece = this.createRock(size, 'plain', rock.x, rock.y);
      const part = (index / (pieces.length - 1)) * 2 - 1;
      const turned = direction + part * (isClose ? this.between(1.1, 1.5) : this.between(0.4, 1.1));
      const speed = this.rockSpeed(piece);
      piece.vx = Math.cos(turned) * speed;
      piece.vy = Math.sin(turned) * speed;
      this.rocks.push(piece);
    });
    if (!this.boosters.length && this.random() < BOOSTER_CHANCE) this.dropBooster(rock);
  }

  private dropBooster({ x, y }: Rock): void {
    const kind = BOOSTER_KINDS[Math.floor(this.random() * BOOSTER_KINDS.length)]!;
    const drift = this.between(0, Math.PI * 2);
    this.boosters.push({ x, y, vx: Math.cos(drift) * 14, vy: Math.sin(drift) * 14, kind, timeLeft: 9 });
  }

  private checkShip(): void {
    if (this.safe) return;
    const rock = this.rocks.find((other) => distance(SHIP, other) < ROCKS[other.size].radius * 0.9 + SHIP_RADIUS * 0.8);
    const shot = this.ufoShots.find((other) => distance(SHIP, other) < SHIP_RADIUS);
    if (!rock && !shot) return;
    this.ufoShots = this.ufoShots.filter((other) => other !== shot);
    if (rock?.size === 'giant') this.bounce(rock);
    else if (rock) {
      this.rocks = this.rocks.filter((other) => other !== rock);
      this.events.push({ type: 'rock', x: rock.x, y: rock.y, size: rock.size, points: 0, close: false });
    }
    if (this.hasShield) {
      this.hasShield = false;
      this.safe = 1;
      this.events.push({ type: 'shieldLost' });
      return;
    }
    this.lives--;
    this.rapid = 0;
    this.triple = 0;
    this.chain = 0;
    this.charge = 1;
    this.safe = SAFE_SECONDS;
    this.events.push({ type: this.isOver ? 'over' : 'hit' });
  }

  /** A giant is too big to break on the ship: it goes back to where it came from. */
  private bounce(rock: Rock): void {
    const direction = Math.atan2(rock.y, rock.x);
    const speed = this.rockSpeed(rock) * 2;
    rock.vx = Math.cos(direction) * speed;
    rock.vy = Math.sin(direction) * speed;
  }
}
