// Draws the world: the landscape below, then everything that flies, then light and explosions.

import { LANDSCAPE_LENGTH, LEVELS } from './levels.ts';
import type { Kind, Point, Theme } from './levels.ts';
import type { Scenery } from './scenery.ts';
import { TREADS, createSprites, recolor } from './sprites.ts';
import type { Sprite, Sprites } from './sprites.ts';
import { BEAM_HALF_WIDTH, BEAM_WARNING, BUBBLE_SIZE, CANNON, DIVE, DIVE_SIZE, GEYSER_SECONDS, IMPACT_SIZE, IMPACT_WARNING, LASER, LASERS, STRIKE_SECONDS, STRIKE_WARNING, TANK_GUN, WIDTH, beamAngle, bossUp, guardsAround, hasBubble, muzzles, showBoss, topRow } from './world.ts';
import type { Boss, Cannon, Enemy, GameEvent, World } from './world.ts';

interface Particle {
  kind: 'fire' | 'smoke' | 'dust' | 'snow' | 'flash' | 'spark' | 'ring';
  x: number; y: number; vx: number; vy: number;
  /** Below zero: still has to start. */
  age: number;
  life: number;
  size: number;
}

/** Sharper than this costs speed and can't be seen. */
const MAX_DENSITY = 2;
const MAX_PARTICLES = 320;
const BLASTS = { light: 1, medium: 1.5, heavy: 3, ground: 1.2, tank: 2.2, rock: 0.9 };
/** Three thin beams that weave through each other. Length is of one wave, speed is how fast they run up. */
const WAVES = { beams: 3, length: 190, speed: 420, spread: 70 };
const WAVE_LINES = [[10, 'rgb(70 255 130 / 0.16)'], [5.5, 'rgb(70 255 130 / 0.38)'], [3.4, '#0b7a38'], [2.2, '#a8ffc4']] as const;
const LASER_COLORS = { glow: '190 110 255', edge: '#3d1180', color: '#a04cff', core: '#f7edff' };
const CLOUD_DISTANCE = 460;
/** The Earth and the stars are much farther away than the stations and asteroids. */
const FAR_SPEED = 0.3;
/** Fast, but slow enough to see which way they turn. */
const ROTOR_SPEED = 20;

/** Where the engines are: beside the middle, and how far back. */
type Engines = readonly (readonly [side: number, back: number, width: number, length: number])[];
const EXHAUSTS: Record<Theme, Partial<Record<Kind, { engines: Engines; image: 'exhaust' | 'flame' | 'green' | 'pink' }>>> = {
  earth: {
    light: { engines: [[5.5, 15, 6, 17]], image: 'exhaust' },
    heavy: { engines: [[21, 14, 10, 18], [35, 15, 9, 16]], image: 'exhaust' },
  },
  // Water jets.
  ocean: { heavy: { engines: [[40, 29, 15, 30]], image: 'flame' } },
  desert: { heavy: { engines: [[15, 26, 11, 20]], image: 'exhaust' } },
  arctic: {
    light: { engines: [[3.6, 15, 6, 17]], image: 'flame' },
    heavy: { engines: [[17, 40, 12, 24]], image: 'exhaust' },
  },
  volcano: {
    light: { engines: [[3.2, 15, 5, 15]], image: 'exhaust' },
    heavy: { engines: [[13, 42, 12, 24]], image: 'exhaust' },
  },
  orbit: {
    light: { engines: [[4.4, 15, 6, 18]], image: 'flame' },
    heavy: { engines: [[14, 38, 11, 26], [33, 30, 11, 22]], image: 'flame' },
  },
  asteroids: {
    light: { engines: [[4.4, 15, 6, 17]], image: 'flame' },
    heavy: { engines: [[14, 36, 11, 24], [31, 36, 11, 24]], image: 'flame' },
  },
  moon: {
    light: { engines: [[4, 14, 6, 16]], image: 'flame' },
    heavy: { engines: [[12, 36, 11, 24], [27, 36, 11, 24]], image: 'flame' },
  },
  jungle: { heavy: { engines: [[11, 39, 11, 20], [25, 39, 11, 20]], image: 'green' } },
  mothership: {
    light: { engines: [[4.6, 16, 6, 18]], image: 'pink' },
    heavy: { engines: [[12, 36, 11, 24], [27, 36, 11, 24], [42, 30, 11, 20]], image: 'pink' },
  },
};
/** What drifts by: snow, ash with glowing bits in it, or dust in space. */
const FLAKES: Partial<Record<Theme, readonly string[]>> = {
  arctic: ['rgb(255 255 255 / 0.85)'],
  volcano: ['rgb(186 178 194 / 0.6)', 'rgb(186 178 194 / 0.6)', 'rgb(255 158 62 / 0.9)'],
  orbit: ['rgb(214 232 255 / 0.75)'],
  asteroids: ['rgb(226 206 220 / 0.7)'],
  moon: ['rgb(255 255 255 / 0.9)'],
  jungle: ['rgb(140 255 214 / 0.85)', 'rgb(255 156 226 / 0.8)', 'rgb(214 255 140 / 0.8)'],
};
/** Here the ground is too far away for shadows. */
const IN_SPACE: readonly Theme[] = ['orbit', 'asteroids'];
const BOSS_ENGINES: Engines = [[32, 24, 15, 30], [50, 27, 15, 27], [70, 24, 15, 24]];

export class Picture {
  private readonly canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private scale = 1;
  private theme: Theme = 'earth';
  private scenery: Scenery | undefined;
  private cloudShadows: HTMLCanvasElement[] = [];
  private sprites: Sprites | undefined;
  private spritesFor = '';
  private particles: Particle[] = [];
  private shake = 0;
  /** How far the barrels of the cannon have jumped back, from 1 to 0. */
  private recoil = 0;
  private time = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d', { alpha: false })!;
  }

  get isBusy(): boolean {
    return this.particles.length > 0;
  }

  /** Shows this landscape from now on, and makes the ships of its level. */
  prepare(theme: Theme, scenery: Scenery): void {
    this.theme = theme;
    this.scenery = scenery;
    if (!this.cloudShadows.length) this.cloudShadows = scenery.clouds.map((cloud) => recolor(cloud, '#04101c'));
    this.particles = [];
    this.shake = 0;
    this.createSprites();
  }

  /** The boss of this level with all its parts, cut out. */
  createBossPicture(world: World): HTMLCanvasElement {
    const [width, height, scale] = [340, 300, 2];
    const canvas = document.createElement('canvas');
    canvas.width = width * scale;
    canvas.height = height * scale;
    const { context, particles } = this;
    this.context = canvas.getContext('2d', { willReadFrequently: true })!;
    this.context.setTransform(scale, 0, 0, scale, (width / 2 - WIDTH / 2) * scale, 0);
    if (this.sprites) this.drawBoss(showBoss(world.plan.boss, WIDTH / 2, height / 2), world, this.sprites);
    const { data } = this.context.getImageData(0, 0, canvas.width, canvas.height);
    this.context = context;
    this.particles = particles;
    // Without the empty space around it.
    let [left, top, right, bottom] = [canvas.width, canvas.height, 0, 0];
    for (let y = 0; y < canvas.height; y += 2) {
      for (let x = 0; x < canvas.width; x += 2) {
        if (data[(y * canvas.width + x) * 4 + 3]! < 60) continue;
        [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x + 2), Math.min(top, y), Math.max(bottom, y + 2)];
      }
    }
    const cut = document.createElement('canvas');
    cut.width = Math.max(1, right - left);
    cut.height = Math.max(1, bottom - top);
    cut.getContext('2d')!.drawImage(canvas, -left, -top);
    return cut;
  }

  resize(): void {
    const density = Math.min(window.devicePixelRatio || 1, MAX_DENSITY);
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * density));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * density));
    this.scale = this.canvas.width / WIDTH;
    this.createSprites();
  }

  private createSprites(): void {
    if (!this.scenery) return;
    const wanted = `${this.theme} ${this.scale}`;
    const { boss } = LEVELS.find(({ theme }) => theme === this.theme)!;
    if (wanted === this.spritesFor) return;
    this.spritesFor = wanted;
    this.sprites = createSprites(this.theme, boss, this.scale);
  }

  // ---- Effects ----

  show(events: readonly GameEvent[], world: World): void {
    for (const event of events) {
      if (event.type === 'spark') this.add('spark', event.x, event.y, 2, 90, 0.2, 5);
      else if (event.type === 'crack') {
        this.add('snow', event.x, event.y, 7, 130, 0.6, 26);
        this.ring(event.x, event.y, 34, 0.3);
      } else if (event.type === 'boom') this.blast(event.x, event.y, BLASTS[event.kind]);
      else if (event.type === 'missileHit') {
        this.blast(event.x, event.y, 0.8);
        this.ring(event.x, event.y, 48, 0.25);
      } else if (event.type === 'pickup') this.ring(event.x, event.y, 45, 0.35);
      else if (event.type === 'shieldLost') this.ring(event.x, event.y, 70, 0.4);
      else if (event.type === 'hurt') {
        this.blast(event.x, event.y, 2);
        this.shake = 0.5;
      } else if (event.type === 'impact') {
        this.blast(event.x, event.y, 1.8);
        this.ring(event.x, event.y, 62, 0.35);
        this.shake = Math.max(this.shake, 0.2);
      } else if (event.type === 'geyser') {
        this.add('snow', event.x, event.y, 14, 170, 0.9, 34);
        this.ring(event.x, event.y, 62, 0.35);
      } else if (event.type === 'burst') {
        this.add('snow', event.x, event.y, 6, 110, 0.5, 20);
        this.ring(event.x, event.y, 34, 0.25);
      } else if (event.type === 'shell') {
        this.recoil = 1;
        this.shake = Math.max(this.shake, 0.15);
      } else if (event.type === 'tankShot') {
        this.blast(event.x, event.y, 0.5);
      } else if (event.type === 'cannonDown') {
        for (let i = 0; i < 5; i++) this.blast(event.x + (Math.random() - 0.5) * 80, event.y + (Math.random() - 0.5) * 70, 1.6, i * 0.1);
        this.blast(event.x, event.y, 4, 0.4);
        this.ring(event.x, event.y, 180, 0.7, 0.4);
        this.shake = 0.8;
      } else if (event.type === 'strike') {
        this.shake = 0.3;
      } else if (event.type === 'angry' && world.boss) {
        this.blast(world.boss.x, world.boss.y, 2.4);
        this.shake = 0.4;
      } else if (event.type === 'bossDown') {
        // A chain of explosions, and then the big one.
        for (let i = 0; i < 9; i++) this.blast(event.x + (Math.random() - 0.5) * 170, event.y + (Math.random() - 0.5) * 80, 1.7, i * 0.12);
        this.blast(event.x, event.y, 5, 1);
        this.ring(event.x, event.y, 420, 0.9, 1);
        this.shake = 1.4;
      }
    }
  }

  private add(kind: Particle['kind'], x: number, y: number, count: number, speed: number, life: number, size: number, delay = 0): void {
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2;
      const fast = speed * (0.25 + Math.random() * 0.75);
      this.particles.push({
        kind, x, y, vx: Math.cos(angle) * fast, vy: Math.sin(angle) * fast,
        age: -delay - Math.random() * 0.06, life: life * (0.6 + Math.random() * 0.4), size: size * (0.6 + Math.random() * 0.4),
      });
    }
  }

  private ring(x: number, y: number, size: number, life: number, delay = 0): void {
    this.particles.push({ kind: 'ring', x, y, vx: 0, vy: 0, age: -delay, life, size });
  }

  private blast(x: number, y: number, power: number, delay = 0): void {
    const spread = 34 * Math.sqrt(power);
    this.add('smoke', x, y, Math.round(4 + power * 2), spread * 1.1, 1.1, 40 * Math.sqrt(power), delay);
    this.add('fire', x, y, Math.round(6 + power * 3), spread * 1.6, 0.55, 34 * Math.sqrt(power), delay);
    this.add('flash', x, y, 1, 0, 0.18, 110 * Math.sqrt(power), delay);
    this.add('spark', x, y, Math.round(6 + power * 4), 190 * Math.sqrt(power), 0.55, 9, delay);
  }

  private moveParticles(seconds: number): void {
    for (const particle of this.particles) {
      particle.age += seconds;
      if (particle.age < 0) continue;
      const slower = Math.exp(-2.6 * seconds);
      particle.vx *= slower;
      particle.vy *= slower;
      particle.x += particle.vx * seconds;
      particle.y += (particle.vy + 25) * seconds;
    }
    this.particles = this.particles.filter((particle) => particle.age < particle.life);
  }

  // ---- The picture ----

  draw(world: World, seconds: number): void {
    const { context, canvas, scenery, sprites } = this;
    context.setTransform(1, 0, 0, 1, 0, 0);
    if (!scenery || !sprites) {
      context.fillStyle = '#0b1524';
      context.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }
    this.time += seconds;
    this.moveParticles(seconds);
    this.shake = Math.max(0, this.shake - seconds);

    const jolt = this.calm ? 0 : this.shake * 9;
    // A little larger while shaking, so the edges stay out of sight.
    const zoom = this.scale * (1 + jolt / 180);
    context.setTransform(zoom, 0, 0, zoom,
      (canvas.width - WIDTH * zoom) / 2 + (Math.random() - 0.5) * jolt * this.scale,
      (canvas.height - world.height * zoom) / 2 + (Math.random() - 0.5) * jolt * this.scale);

    this.drawLandscape(world, scenery);
    if (world.cannon) this.drawCannon(world.cannon, seconds, sprites);
    for (const enemy of world.enemies) if (enemy.path === 'ground') this.drawGroundEnemy(enemy, world, sprites);
    this.drawClouds(world, scenery);
    const flakes = FLAKES[this.theme];
    if (flakes && !this.calm) this.drawFlakes(world, flakes);
    this.drawShadows(world, sprites);
    this.drawStrikes(world, sprites);
    this.drawImpacts(world, sprites);
    if (world.boss) this.drawBoss(world.boss, world, sprites);
    for (const enemy of world.enemies) {
      if (enemy.kind === 'ground' || enemy.kind === 'tank') continue;
      if (enemy.kind === 'rock') {
        this.sprite(this.rock(enemy, sprites), enemy.x, enemy.y, this.rockAngle(enemy), enemy.flash > 0);
        continue;
      }
      // Only the small ones turn with their path.
      const angle = enemy.kind === 'light' ? enemy.angle : 0;
      this.drawBehind(enemy, angle, sprites);
      this.sprite(sprites.enemies[enemy.kind], enemy.x, enemy.y, angle, enemy.flash > 0, this.wingWidth(enemy));
      this.drawOnTop(enemy, sprites);
    }
    this.drawParticles('smoke');
    for (const pickup of world.pickups) {
      const sprite = sprites.pickups[pickup.kind];
      const size = 1 + Math.sin(pickup.time * 6) * 0.07;
      context.drawImage(sprite.image, pickup.x - (sprite.width * size) / 2, pickup.y - (sprite.height * size) / 2, sprite.width * size, sprite.height * size);
    }
    for (const shot of world.shots) context.drawImage(sprites.shot, shot.x - 5, shot.y - 16, 10, 32);
    this.drawMissiles(world, seconds, sprites);
    if (world.state !== 'lost') {
      if (world.isLaserOn && world.laserKind === 'laser') this.drawLaser(world);
      if (world.isLaserOn && world.laserKind === 'wave') this.drawWaves(world);
      this.drawDrones(world, sprites);
      this.drawShip(world, sprites);
    }
    context.globalCompositeOperation = 'lighter';
    this.drawParticles('fire');
    context.globalCompositeOperation = 'source-over';
    // On top of everything: what can hit you must always be visible.
    if (world.boss) this.drawBeams(world.boss, world);
    this.drawFire(world, sprites);
    // All of these first, so the glow of one shell doesn't cover the other.
    for (const { x, y, radius, look } of world.bullets) if (look === 'shell') context.drawImage(sprites.pink, x - radius * 3.8, y - radius * 3.8, radius * 7.6, radius * 7.6);
    for (const { x, y, radius, look, fuse } of world.bullets) {
      if (look === 'fire') continue;
      if (look === 'crystal' || look === 'spore') {
        const thing = sprites.part(look);
        const size = look === 'spore' ? 52 : 78;
        context.drawImage(sprites.danger, x - size / 2, y - size / 2, size, size);
        // It trembles just before it bursts.
        const grown = fuse === undefined ? 1 : 1 + Math.max(0, 0.4 - fuse) * (0.5 + 0.4 * Math.sin(this.time * 50));
        this.image(thing.image, thing, x, y, this.time * (look === 'spore' ? 1.4 : 3) + radius, grown);
        continue;
      }
      if (look === 'shell') {
        const shell = sprites.part(look);
        this.image(shell.image, shell, x, y, 0, (radius / CANNON.radius) * (1 + 0.08 * Math.sin(this.time * 40)));
        continue;
      }
      if (look === 'ice') {
        const ice = sprites.part('icicle');
        context.drawImage(sprites.danger, x - 36, y - 36, 72, 72);
        this.image(ice.image, ice, x, y, Math.sin(x) * 0.4);
        continue;
      }
      const size = radius * 4.8;
      context.drawImage(sprites.bullet, x - size / 2, y - size / 2, size, size);
    }
  }

  /** Flames that are close together become one stream. */
  private drawFire({ bullets }: World, sprites: Sprites): void {
    const { context } = this;
    const flames = bullets.filter(({ look }) => look === 'fire');
    if (!flames.length) return;
    for (const { x, y } of flames) context.drawImage(sprites.fire, x - 26, y - 26, 52, 52);
    for (const [size, color] of [[1.3, '#7a1400'], [1.1, '#ff6a1c'], [0.72, '#ffb13c'], [0.4, '#fff2b0']] as const) {
      context.fillStyle = color;
      context.beginPath();
      flames.forEach(({ x, y, radius }, i) => {
        const width = radius * size * (1 + 0.12 * Math.sin(this.time * 30 + i * 2.1));
        context.moveTo(x + width, y);
        context.arc(x, y, width, 0, Math.PI * 2);
      });
      context.fill();
    }
  }

  /** What moves below an enemy: flames, fins and wings. */
  private drawBehind(enemy: Enemy, angle: number, sprites: Sprites): void {
    const exhaust = EXHAUSTS[this.theme][enemy.kind];
    if (exhaust) this.drawExhaust(enemy, angle, exhaust.engines, sprites[exhaust.image]);
    if (this.theme === 'ocean' && enemy.kind === 'medium') this.drawFins(enemy, sprites);
    if (this.theme === 'desert' && enemy.kind === 'light') this.drawWings(enemy, angle, [[7, -2, -0.35]], 0.85, 55, sprites);
    if (this.theme === 'desert' && enemy.kind === 'medium') this.drawWings(enemy, 0, [[9, 5, 0.3], [9, -1, -0.3]], 1.15, 34, sprites);
    if (this.theme === 'arctic' && enemy.kind === 'light') this.drawWings(enemy, angle, [[7, 4, -0.3]], 1, 13, sprites, 'flipper');
    if (this.theme === 'arctic' && enemy.kind === 'medium') {
      const flake = sprites.part('flake');
      this.image(flake.image, flake, enemy.x, enemy.y, enemy.time * 1.6);
    }
    if (this.theme === 'arctic' && enemy.kind === 'heavy') this.drawTrunk(enemy, sprites);
    if (this.theme === 'volcano' && enemy.kind === 'medium') this.drawWings(enemy, 0, [[6, 0, 0]], 1, 7, sprites, 'feathers');
    if (this.theme === 'volcano' && enemy.kind === 'heavy') this.drawWings(enemy, 0, [[31, -17, 0.25], [30, 17, -0.25]], 1, 4, sprites, 'paddle');
    if (this.theme === 'orbit' && enemy.kind === 'medium') this.drawPanels(enemy, sprites);
    if (this.theme === 'asteroids' && enemy.kind === 'medium') {
      const saw = sprites.part('saw');
      this.image(saw.image, saw, enemy.x, enemy.y + 15, enemy.time * 9);
    }
    if (this.theme === 'moon' && enemy.kind === 'medium') {
      const prism = sprites.part('prism');
      this.image(prism.image, prism, enemy.x, enemy.y, enemy.time * 1.5);
    }
    if (this.theme === 'mothership' && enemy.kind === 'medium') {
      const halo = sprites.part('halo');
      this.image(halo.image, halo, enemy.x, enemy.y, enemy.time * 3.2);
    }
    if (this.theme === 'jungle' && enemy.kind === 'light') this.drawWings(enemy, angle, [[22, 1, -0.3], [19, -4, -0.75]], 0.72, 60, sprites, 'waspWing');
    if (this.theme === 'jungle' && enemy.kind === 'medium') this.drawVines(enemy, sprites);
  }

  private rock({ offset }: Enemy, sprites: Sprites): Sprite {
    return sprites.part(Math.abs(Math.round(offset)) % 2 ? 'rock' : 'rock2');
  }
  /** Each one tumbles in its own way. */
  private rockAngle = ({ offset, time }: Enemy): number => offset + time * (offset > 0 ? 0.9 : -0.7);

  /** They trail behind a pod. */
  private drawVines({ x, y, time }: Enemy, sprites: Sprites): void {
    const vine = sprites.part('vine');
    for (let i = 0; i < 4; i++) {
      let angle = (i - 1.5) * 0.35;
      let [vineX, vineY] = [x + (i - 1.5) * 7, y - 12];
      for (let j = 0; j < 8; j++) {
        const size = 1.15 - j * 0.08;
        this.image(vine.image, vine, vineX, vineY, angle, size);
        angle += Math.sin(time * 2.6 - j * 0.7 + i * 1.4) * 0.24;
        vineX += Math.sin(angle) * 7 * size;
        vineY -= Math.cos(angle) * 7 * size;
      }
    }
  }

  /** What moves above an enemy: rotors and a tail. */
  private drawOnTop({ kind, x, y, time }: Enemy, sprites: Sprites): void {
    if (this.theme === 'earth' && kind === 'medium') {
      const rotor = sprites.part('rotor');
      // In opposite directions, as on a real one.
      for (const side of [-1, 1]) this.image(rotor.image, rotor, x + side * 20, y, side * this.time * ROTOR_SPEED);
    } else if (this.theme === 'desert' && kind === 'heavy') {
      this.drawTail(x, y - 22, time, sprites);
    } else if (this.theme === 'orbit' && kind === 'heavy') {
      const gyro = sprites.part('gyro');
      this.image(gyro.image, gyro, x, y - 8, time * 2.4);
    }
  }

  private drawLandscape(world: World, { ground, front, shimmer }: Scenery): void {
    const { context } = this;
    // On whole pixels, because a seam shows when two halves of a pixel meet.
    const whole = (y: number): number => Math.round(y * this.scale) / this.scale;
    const draw = (image: HTMLCanvasElement, top: number, overlap = 0): void => {
      for (let y = -top; y < world.height; y += LANDSCAPE_LENGTH) {
        context.drawImage(image, 0, whole(y), WIDTH, whole(y + LANDSCAPE_LENGTH) - whole(y) + overlap);
      }
    };
    // One pixel over the next one, so nothing shows in between while the picture shakes.
    draw(ground, topRow(world.distance * (front ? FAR_SPEED : 1)), 1 / this.scale);
    if (front) draw(front, topRow(world.distance));
    if (!shimmer) return;
    // Two layers that slide over each other make the light dance.
    context.globalCompositeOperation = 'overlay';
    for (const [speed, alpha] of [[9, 0.55], [-7, 0.45]] as const) {
      context.globalAlpha = alpha;
      draw(shimmer, topRow(world.distance + this.time * speed + (speed < 0 ? 10 * LANDSCAPE_LENGTH + 400 : 0)));
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = 'source-over';
  }

  private drawClouds(world: World, { clouds }: Scenery): void {
    if (!clouds.length) return;
    const { context } = this;
    // Closer than the ground, so they pass faster.
    const travelled = world.distance * 1.4;
    const first = Math.floor((travelled - world.height) / CLOUD_DISTANCE) - 1;
    for (const layer of ['shadow', 'cloud'] as const) {
      for (let i = first; i * CLOUD_DISTANCE < travelled + 300; i++) {
        const number = ((i * 7) % 11 + 11) % 11;
        const image = (layer === 'shadow' ? this.cloudShadows : clouds)[number % clouds.length]!;
        const size = 0.8 + number * 0.07;
        const x = -130 + number * 36;
        const y = travelled - i * CLOUD_DISTANCE - 220;
        context.globalAlpha = layer === 'shadow' ? 0.22 : 0.6;
        const shift = layer === 'shadow' ? 55 : 0;
        context.drawImage(image, x + shift, y + shift, 300 * size, 190 * size);
      }
    }
    context.globalAlpha = 1;
  }

  /** The shadows on the ground show how high everything flies. */
  private drawShadows(world: World, sprites: Sprites): void {
    // The Earth is too far away.
    if (IN_SPACE.includes(this.theme)) return;
    const { context } = this;
    context.globalAlpha = 0.26;
    const shadow = (sprite: Sprite, x: number, y: number, angle: number, height: number, wide = 1): void => {
      this.image(sprite.shadow, sprite, x + height, y + height * 1.2, angle, 0.85, wide);
    };
    for (const enemy of world.enemies) {
      if (enemy.kind === 'rock') shadow(this.rock(enemy, sprites), enemy.x, enemy.y, this.rockAngle(enemy), 24);
      else if (enemy.kind !== 'ground' && enemy.kind !== 'tank') shadow(sprites.enemies[enemy.kind], enemy.x, enemy.y, enemy.kind === 'light' ? enemy.angle : 0, 24, this.wingWidth(enemy));
    }
    if (world.boss && world.boss.kind !== 'kraken' && world.boss.kind !== 'worm') shadow(sprites.boss, world.boss.x, world.boss.y, 0, 34);
    if (world.state !== 'lost') shadow(this.ship(world, sprites), world.ship.x, world.ship.y, 0, 24);
    context.globalAlpha = 1;
  }

  private drawCannon({ x, y, angle, charge, flash, isWreck }: Cannon, seconds: number, sprites: Sprites): void {
    const { context } = this;
    if (y > 1000) return;
    this.recoil = Math.max(0, this.recoil - seconds * 2.5);
    const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
    const [body, barrel] = [sprites.part('hullGun'), sprites.part('barrel')];
    const barrels = [-CANNON.side, CANNON.side].map((side, i) => {
      // One barrel of the wreck is bent.
      const bend = isWreck && i ? 0.5 : 0;
      const far = (isWreck ? 20 : 24) - this.recoil * 9;
      return { x: x + Math.sin(angle + bend) * far + cos * side, y: y + Math.cos(angle + bend) * far - sin * side, turn: -angle - bend, endX: x + sin * CANNON.reach + cos * side, endY: y + cos * CANNON.reach - sin * side };
    });
    context.globalAlpha = 0.34;
    for (const one of barrels) this.image(barrel.shadow, barrel, one.x + 7, one.y + 9, one.turn);
    this.image(body.shadow, body, x + 7, y + 9, -angle);
    context.globalAlpha = 1;
    for (const one of barrels) this.sprite(barrel, one.x, one.y, one.turn, flash > 0);
    this.sprite(body, x, y, -angle, flash > 0);
    if (isWreck) {
      // Burned black, and still on fire.
      context.globalAlpha = 0.68;
      for (const one of barrels) this.image(barrel.shadow, barrel, one.x, one.y, one.turn);
      this.image(body.shadow, body, x, y, -angle);
      context.globalAlpha = 1;
      if (Math.random() < seconds * 14) this.add('smoke', x + (Math.random() - 0.5) * 34, y + (Math.random() - 0.5) * 30, 1, 22, 1.3, 42);
      if (Math.random() < seconds * 22) this.add('fire', x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 26, 1, 18, 0.5, 24);
    }
    if (!charge) return;
    const part = 1 - charge / CANNON.charge;
    const size = (18 + part * 40) * (0.9 + Math.random() * 0.2);
    context.globalCompositeOperation = 'lighter';
    for (const { endX, endY } of barrels) context.drawImage(sprites.pink, endX - size / 2, endY - size / 2, size, size);
    context.globalCompositeOperation = 'source-over';
  }

  private drawGroundEnemy(enemy: Enemy, world: World, sprites: Sprites): void {
    const isTank = enemy.kind === 'tank';
    if (this.theme === 'ocean') this.drawWake(enemy, sprites);
    if (this.theme === 'desert') this.drawDust(enemy, sprites.dust);
    if (this.theme === 'arctic') this.drawDust(enemy, sprites.snow);
    if (this.theme === 'volcano') {
      this.drawDust(enemy, sprites.ash);
      if (!isTank) {
        const drill = sprites.part((['drill', 'drill2', 'drill3'] as const)[Math.floor(enemy.time * 14) % 3]!);
        this.image(drill.image, drill, enemy.x - Math.sin(enemy.angle) * 26, enemy.y + Math.cos(enemy.angle) * 26, enemy.angle);
      }
    }
    const vehicles = isTank ? sprites.tanks : sprites.vehicles;
    const turned = (enemy.driven / (TREADS[this.theme] ?? 1)) % 1;
    this.sprite(vehicles[Math.floor(turned * vehicles.length)]!, enemy.x, enemy.y, enemy.angle, enemy.flash > 0);
    const aim = Math.atan2(enemy.x - world.ship.x, world.ship.y - enemy.y);
    this.sprite(isTank ? sprites.part('tankTurret') : sprites.turret, enemy.x, enemy.y, aim, enemy.flash > 0);
    if (!world.isCharging(enemy)) return;
    const { context } = this;
    const size = 34 * (1 - enemy.nextShot / TANK_GUN.charge);
    context.globalCompositeOperation = 'lighter';
    for (const { x, y } of muzzles(enemy, -aim)) context.drawImage(sprites.pink, x - size / 2, y - size / 2, size, size);
    context.globalCompositeOperation = 'source-over';
  }

  /** The ship gets more wings and guns with its firepower. */
  private ship({ power }: World, { ships }: Sprites): Sprite {
    return ships[Math.min(ships.length, Math.max(1, power)) - 1]!;
  }

  private drawDrones({ drones, ship }: World, { drone: { image, width, height }, flame }: Sprites): void {
    const { context } = this;
    for (const { x, y } of drones) {
      context.globalCompositeOperation = 'lighter';
      context.drawImage(flame, x - 4, y + 9, 8, 12 + Math.random() * 6);
      context.globalCompositeOperation = 'source-over';
      const narrow = width * (1 - Math.abs(ship.tilt) * 0.28);
      context.drawImage(image, x - narrow / 2, y - height / 2, narrow, height);
    }
  }

  private drawShip(world: World, sprites: Sprites): void {
    const { context } = this;
    const { x, y, tilt } = world.ship;
    // Blinks while it can't be hit.
    if (world.safe && world.state !== 'won' && Math.floor(this.time * 12) % 2) context.globalAlpha = 0.45;
    context.save();
    context.globalCompositeOperation = 'lighter';
    const length = 24 + Math.random() * 9 + (world.state === 'won' ? 22 : 0);
    for (const side of [-1, 1]) context.drawImage(sprites.flame, x + side * 8.5 * (1 - Math.abs(tilt) * 0.3) - 5, y + 21, 10, length);
    context.restore();
    // Narrower while leaning into a turn.
    context.save();
    context.translate(x, y);
    context.transform(1 - Math.abs(tilt) * 0.28, tilt * 0.08, 0, 1, 0, 0);
    const { image, width, height } = this.ship(world, sprites);
    context.drawImage(image, -width / 2, -height / 2, width, height);
    context.restore();
    context.globalAlpha = 1;
    if (world.hasShield) {
      const gradient = context.createRadialGradient(x, y, 22, x, y, 39);
      gradient.addColorStop(0, 'rgb(90 180 255 / 0)');
      gradient.addColorStop(0.85, 'rgb(110 195 255 / 0.42)');
      gradient.addColorStop(1, 'rgb(190 230 255 / 0.1)');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, 39 + Math.sin(this.time * 5), 0, Math.PI * 2);
      context.fill();
    }
  }

  private drawBoss(boss: Boss, world: World, sprites: Sprites): void {
    if (boss.kind === 'worm') {
      this.drawWorm(boss, sprites);
    } else if (boss.kind === 'fortress') {
      this.drawFortress(boss, world, sprites);
    } else if (boss.kind === 'dragon') {
      this.drawDragon(boss, sprites);
    } else if (boss.kind === 'station') {
      this.drawStation(boss, world, sprites);
    } else if (boss.kind === 'giant') {
      this.drawGiant(boss, sprites);
    } else if (boss.kind === 'spider') {
      this.drawSpider(boss, sprites);
    } else if (boss.kind === 'queen') {
      this.drawQueen(boss, sprites);
    } else if (boss.kind === 'core') {
      this.drawCore(boss, sprites);
    } else {
      if (boss.kind === 'kraken') this.drawArms(boss, sprites);
      else this.drawExhaust(boss, 0, BOSS_ENGINES, sprites.exhaust);
      this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
    }
    if (boss.angry && !boss.dive && Math.random() < 0.25) this.add('smoke', boss.x + (Math.random() - 0.5) * 120, boss.y, 1, 20, 0.9, 30);
  }

  /** Flickering flames behind something that flies nose down. */
  private drawExhaust({ x, y }: { x: number; y: number }, angle: number, engines: Engines, image: HTMLCanvasElement): void {
    const { context } = this;
    context.save();
    context.translate(x, y);
    context.rotate(angle);
    context.globalCompositeOperation = 'lighter';
    for (const [side, back, width, length] of engines) {
      for (const place of [-side, side]) {
        const flame = length * (0.8 + Math.random() * 0.4);
        context.drawImage(image, place - width / 2, width * 0.5 - back - flame, width, flame);
      }
    }
    context.restore();
  }

  /** The manta and the bat flap their wings: seen from above they get narrower and wider. Each one in its own rhythm. */
  private wingWidth(enemy: Enemy): number {
    if (enemy.kind !== 'light') return 1;
    return this.theme === 'ocean' ? 0.84 + 0.18 * Math.sin(enemy.time * 8) : this.theme === 'volcano' ? 0.8 + 0.22 * Math.sin(enemy.time * 15) : 1;
  }

  /** The diver paddles with its fins and leaves bubbles. */
  private drawFins({ x, y, time }: Enemy, sprites: Sprites): void {
    const { context } = this;
    const { image, width, height } = sprites.part('fin');
    for (const side of [-1, 1]) {
      // The front and back fins take turns.
      for (const [hinge, direction, turn] of [[6, 1, Math.sin(time * 6)], [-8, -1, -Math.sin(time * 6)]] as const) {
        context.save();
        context.translate(x + side * 9, y + hinge);
        context.scale(-side, direction);
        context.rotate(turn * 0.38);
        context.drawImage(image, -width / 2, -height / 2, width, height);
        context.restore();
      }
    }
    context.strokeStyle = 'rgb(225 250 255)';
    context.lineWidth = 0.9;
    for (let i = 0; i < 8; i++) {
      const part = (time * 1.3 + i / 8) % 1;
      const side = i % 2 ? 9 : -9;
      context.globalAlpha = (1 - part) * 0.85;
      context.beginPath();
      context.arc(x + side + Math.sin(i * 2.4 + part * 7) * 4, y - 21 - part * 32, 1.3 + part * 2.4, 0, Math.PI * 2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  /** Foam along the boat, and waves that run away behind it. */
  private drawWake({ x, y, time, kind }: Enemy, { foam }: Sprites): void {
    const { context } = this;
    const broad = kind === 'tank' ? 2.2 : 1;
    for (let i = 0; i < 16; i++) {
      const part = (time * 0.8 + i / 16) % 1;
      const size = 9 + part * 15;
      const side = Math.sin(i * 5.3) * (6 + part * 6) * broad;
      context.globalAlpha = (1 - part) * 0.5;
      context.drawImage(foam, x + side - size / 2, y + 8 - part * 66 - size / 2, size, size);
    }
    context.strokeStyle = 'rgb(240 252 252)';
    context.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const part = (time * 0.9 + i / 5) % 1;
      const top = y + 12 - part * 62;
      const wide = (8 + part * 18) * broad;
      context.globalAlpha = (1 - part) * 0.75;
      context.lineWidth = 2.8 - part * 1.4;
      for (const side of [-1, 1]) {
        context.beginPath();
        context.moveTo(x + side * wide * 0.72, top + 9);
        context.quadraticCurveTo(x + side * wide * 0.95, top + 3, x + side * wide, top - 8);
        context.stroke();
      }
    }
    context.globalAlpha = 1;
    context.lineCap = 'butt';
  }

  /** Wings that beat too fast to see: at the given places beside the middle, each with its own angle. */
  private drawWings({ x, y, time }: Enemy, angle: number, places: readonly (readonly [side: number, back: number, turn: number])[], size: number, speed: number, sprites: Sprites, name: 'wing' | 'flipper' | 'feathers' | 'paddle' | 'waspWing' = 'wing'): void {
    const { context } = this;
    const { image, width, height } = sprites.part(name);
    places.forEach(([side, back, turn], i) => {
      for (const direction of [-1, 1]) {
        context.save();
        context.translate(x, y);
        context.rotate(angle);
        context.scale(direction * size, size);
        context.translate(side / size, back);
        context.rotate(turn + Math.sin(time * speed + i * 2) * 0.24);
        context.drawImage(image, -width / 2, -height / 2, width, height);
        context.restore();
      }
    });
  }

  /** Sways behind the scorpion. */
  private drawTail(x: number, y: number, time: number, sprites: Sprites): void {
    const tail = sprites.part('tail');
    let angle = 0;
    for (let i = 0; i < 6; i++) {
      const size = 1 - i * 0.08;
      this.image(tail.image, tail, x, y, angle, size);
      angle += Math.sin(time * 2.2 - i * 0.5) * 0.2;
      x += Math.sin(angle) * 9 * size;
      y -= Math.cos(angle) * 9 * size;
    }
    const sting = sprites.part('sting');
    this.image(sting.image, sting, x, y - 3, angle);
  }

  /** Swings below the head of the mammoth. */
  private drawTrunk({ x, y, time }: Enemy, sprites: Sprites): void {
    const trunk = sprites.part('trunk');
    let angle = 0;
    y += 35;
    for (let i = 0; i < 7; i++) {
      const size = 1.1 - i * 0.08;
      this.image(trunk.image, trunk, x, y, angle, size);
      angle += Math.sin(time * 2.4 - i * 0.6) * 0.22;
      x -= Math.sin(angle) * 7 * size;
      y += Math.cos(angle) * 7 * size;
    }
  }

  /** Sand or snow behind the wheels. */
  private drawDust({ x, y, time }: Enemy, image: HTMLCanvasElement): void {
    for (let i = 0; i < 12; i++) {
      const part = (time * 0.9 + i / 12) % 1;
      const size = 14 + part * 26;
      this.context.globalAlpha = (1 - part) * 0.55;
      this.context.drawImage(image, x + (i % 2 ? 11 : -11) + Math.sin(i * 4.1) * 5 * part - size / 2, y - 16 - part * 46 - size / 2, size, size);
    }
    this.context.globalAlpha = 1;
  }

  private drawFortress(boss: Boss, { ship }: World, sprites: Sprites): void {
    this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
    const cannon = sprites.part('cannon');
    for (const side of [-1, 1]) {
      const [x, y] = [boss.x + side * 48, boss.y + 20];
      this.image(cannon.image, cannon, x, y, Math.atan2(x - ship.x, ship.y - y));
    }
    for (const { x, y, angle, health } of guardsAround(boss)) {
      if (health <= 0) continue;
      const ice = sprites.part(health < Math.max(...boss.guards!) * 0.6 || health < 4 ? 'crackedIce' : 'iceBlock');
      this.image(ice.image, ice, x, y, angle + Math.PI / 2);
    }
  }

  /** Below everything that flies. */
  private drawFlakes(world: World, colors: readonly string[]): void {
    const { context } = this;
    colors.forEach((color, first) => {
      context.fillStyle = color;
      context.beginPath();
      for (let i = first; i < 70; i += colors.length) {
        const size = 0.7 + (i % 5) * 0.28;
        const x = (((i * 137.5 + Math.sin(this.time * 0.9 + i) * 14 + this.time * (12 + (i % 4) * 5)) % 420) + 420) % 420 - 10;
        const y = (i * 91.7 + this.time * (70 + (i % 7) * 16)) % (world.height + 20) - 10;
        context.moveTo(x + size, y);
        context.arc(x, y, size, 0, Math.PI * 2);
      }
      context.fill();
    });
  }

  /** The solar panels of a probe turn, so they get narrower and wider. */
  private drawPanels({ x, y, time }: Enemy, sprites: Sprites): void {
    const { context } = this;
    const { image, width, height } = sprites.part('panel');
    for (const side of [-1, 1]) {
      context.save();
      context.translate(x + side * 9, y);
      context.scale(side, 0.45 + 0.55 * Math.abs(Math.cos(time * 1.9)));
      context.drawImage(image, 0, -height / 2, width, height);
      context.restore();
    }
  }

  private drawStation(boss: Boss, { ship }: World, sprites: Sprites): void {
    const { context } = this;
    const guards = guardsAround(boss);
    const arms = sprites.part('arms');
    this.image(arms.image, arms, boss.x, boss.y, guards[0]?.angle ?? 0);
    for (const { x, y, angle, health } of guards) {
      const pod = sprites.part(health > 0 ? 'generator' : 'brokenGenerator');
      this.image(pod.image, pod, x, y, angle);
      if (health <= 0 && Math.random() < 0.12) this.add('smoke', x, y, 1, 14, 0.7, 20);
    }
    this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
    const cannon = sprites.part('cannon');
    for (const side of [-1, 1]) {
      const [x, y] = [boss.x + side * 38, boss.y + 28];
      this.image(cannon.image, cannon, x, y, Math.atan2(x - ship.x, ship.y - y), 0.85);
    }
    if (!hasBubble(boss)) return;
    // The shield, with the power that the generators send to it.
    context.globalCompositeOperation = 'lighter';
    context.lineCap = 'round';
    for (const { x, y, angle, health } of guards) {
      if (health <= 0) continue;
      context.strokeStyle = 'rgb(90 220 255 / 0.7)';
      context.lineWidth = 2 + Math.random() * 2;
      context.beginPath();
      context.moveTo(x - Math.cos(angle) * 16, y - Math.sin(angle) * 16);
      context.lineTo(boss.x + Math.cos(angle) * BUBBLE_SIZE, boss.y + Math.sin(angle) * BUBBLE_SIZE);
      context.stroke();
    }
    context.lineCap = 'butt';
    const gradient = context.createRadialGradient(boss.x, boss.y, BUBBLE_SIZE * 0.55, boss.x, boss.y, BUBBLE_SIZE);
    const strength = boss.bubbleHit ? 0.75 : 0.42;
    gradient.addColorStop(0, 'rgb(60 180 255 / 0.04)');
    gradient.addColorStop(0.86, `rgb(70 190 255 / ${strength * 0.7})`);
    gradient.addColorStop(1, `rgb(190 240 255 / ${strength})`);
    context.fillStyle = gradient;
    context.beginPath();
    context.arc(boss.x, boss.y, BUBBLE_SIZE + Math.sin(this.time * 6), 0, Math.PI * 2);
    context.fill();
    context.globalCompositeOperation = 'source-over';
  }

  /** First thin lines that show where the lasers start, then the lasers themselves. */
  private drawBeams(boss: Boss, { beams, height }: World): void {
    const { context } = this;
    for (const beam of beams) {
      const isWarning = beam.time < BEAM_WARNING;
      context.save();
      context.translate(boss.x, boss.y);
      context.rotate(-beamAngle(beam));
      const strip = (width: number, color: string): void => {
        context.fillStyle = color;
        context.fillRect(-width / 2, 46, width, height * 1.6);
      };
      if (isWarning) {
        strip(BEAM_HALF_WIDTH * 2, `rgb(255 40 60 / ${Math.floor(beam.time * 10) % 2 ? 0.34 : 0.16})`);
        strip(1.6, 'rgb(255 120 140 / 0.95)');
      } else {
        const wide = BEAM_HALF_WIDTH * 2 * (0.94 + Math.random() * 0.12);
        strip(wide * 2.1, 'rgb(255 40 90 / 0.22)');
        strip(wide * 1.45, 'rgb(255 40 90 / 0.4)');
        strip(wide, '#8a0030');
        strip(wide * 0.84, '#ff3d74');
        strip(wide * 0.4, '#fff0f4');
        context.fillStyle = '#ff3d74';
        context.beginPath();
        context.arc(0, 46, wide * 0.7, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = '#fff0f4';
        context.beginPath();
        context.arc(0, 46, wide * 0.4, 0, Math.PI * 2);
        context.fill();
      }
      context.restore();
    }
  }

  /** A part that reaches from one place to the next. */
  private limb({ image, width }: Sprite, [fromX, fromY]: Point, [toX, toY]: Point, size = 1): void {
    const { context } = this;
    context.save();
    context.translate(fromX, fromY);
    context.rotate(Math.atan2(fromX - toX, toY - fromY));
    context.drawImage(image, (-width * size) / 2, 0, width * size, Math.hypot(toX - fromX, toY - fromY));
    context.restore();
  }

  private giantDrill(sprites: Sprites): Sprite {
    return sprites.part((['giantDrill', 'giantDrill2', 'giantDrill3'] as const)[Math.floor(this.time * 16) % 3]!);
  }

  private drawGiant(boss: Boss, sprites: Sprites): void {
    const { x, y } = boss;
    const arm = sprites.part('giantArm');
    const drill = this.giantDrill(sprites);
    const speed = boss.angry ? 3.2 : 1.8;
    const saw = sprites.part('saw');
    for (const side of [-1, 1]) this.image(saw.image, saw, x + side * 84, y - 38, this.time * 11 * side, 1.15);
    for (const side of [-1, 1]) {
      const swing = Math.sin(this.time * speed + side);
      const shoulder = [x + side * 72, y - 4] as const;
      const elbow = [x + side * (100 + swing * 5), y + 36] as const;
      const hand = [x + side * (80 + swing * 11), y + 78 + swing * 7] as const;
      this.limb(arm, elbow, hand);
        this.image(drill.image, drill, hand[0], hand[1] + 20, side * (0.14 - swing * 0.12));
      this.limb(arm, shoulder, elbow, 1.15);
    }
    this.sprite(sprites.boss, x, y, 0, boss.flash > 0);
  }

  /** Eight legs that step one after the other. */
  private drawSpider(boss: Boss, sprites: Sprites): void {
    const { x, y } = boss;
    const [thigh, shin] = [sprites.part('spiderThigh'), sprites.part('spiderShin')];
    const speed = boss.angry ? 7 : 4;
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const step = Math.sin(this.time * speed + i * 2.2 + (side > 0 ? Math.PI : 0));
        const lift = Math.max(0, Math.cos(this.time * speed + i * 2.2 + (side > 0 ? Math.PI : 0))) * 5;
        const hip = [x + side * 22, y - 8 + i * 11] as const;
        const foot = [x + side * ([88, 112, 110, 78][i]! - lift), y + [-82, -32, 44, 92][i]! + step * 9] as const;
        const knee = [x + side * [64, 76, 74, 62][i]!, y + [-50, -38, 6, 34][i]! + step * 4] as const;
        this.limb(shin, knee, foot, 1.1);
        this.limb(thigh, hip, knee, 1.05);
      }
    }
    this.sprite(sprites.boss, x, y, 0, boss.flash > 0);
  }

  private drawQueen(boss: Boss, sprites: Sprites): void {
    const { context } = this;
    const tail = sprites.part('queenTail');
    let [tailX, tailY, angle] = [boss.x, boss.y - 54, 0];
    for (let i = 0; i < 7; i++) {
      const size = [0.9, 1.15, 1.25, 1.2, 1.05, 0.8, 0.5][i]!;
      this.image(tail.image, tail, tailX, tailY, angle, size);
      angle += Math.sin(this.time * 1.8 - i * 0.5) * 0.1;
      tailX += Math.sin(angle) * 17 * size;
      tailY -= Math.cos(angle) * 17 * size;
    }
    const wing = sprites.part('queenWing');
    for (const [back, turn, size] of [[-34, -0.55, 0.82], [-22, -0.05, 1]] as const) {
      for (const side of [-1, 1]) {
        context.save();
        context.translate(boss.x + side * 16, boss.y + back);
        context.scale(side * size, size);
        context.rotate(turn + Math.sin(this.time * (boss.angry ? 46 : 34) + back) * 0.13);
        context.drawImage(wing.image, -wing.width / 2, -wing.height / 2, wing.width, wing.height);
        context.restore();
      }
    }
    this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
  }

  private drawCore(boss: Boss, sprites: Sprites): void {
    const { context } = this;
    const guards = guardsAround(boss);
    const frame = sprites.part('coreFrame');
    this.image(frame.image, frame, boss.x, boss.y, (guards[0]?.angle ?? 0) + Math.PI / 2);
    this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
    // Its heart beats, faster when it is angry.
    const size = 74 + Math.sin(this.time * (boss.angry ? 9 : 4)) * 14;
    context.globalCompositeOperation = 'lighter';
    context.drawImage(sprites.pink, boss.x - size / 2, boss.y - size / 2, size, size);
    context.globalCompositeOperation = 'source-over';
    for (const { x, y, angle, health } of guards) {
      if (health <= 0) continue;
      const plate = sprites.part(health < 6 ? 'crackedPlate' : 'corePlate');
      this.image(plate.image, plate, x, y, angle);
    }
  }

  private drawDragon(boss: Boss, sprites: Sprites): void {
    const { context } = this;
    const beat = Math.sin(this.time * (boss.angry ? 5.5 : 3.4));
    // The tail, from the back to the tip.
    const tail = sprites.part('dragonTail');
    let angle = 0;
    let x = boss.x;
    let y = boss.y - 48;
    for (let i = 0; i < 10; i++) {
      const size = 1 - i * 0.07;
      this.image(tail.image, tail, x, y, angle, size);
      angle += Math.sin(this.time * 1.9 - i * 0.55) * 0.13;
      x += Math.sin(angle) * 15 * size;
      y -= Math.cos(angle) * 15 * size;
    }
    const wing = sprites.part('dragonWing');
    for (const side of [-1, 1]) {
      context.save();
      context.translate(boss.x + side * 17, boss.y - 14);
      context.scale(side * (0.86 + beat * 0.14), 1);
      context.rotate(beat * 0.07);
      context.drawImage(wing.image, -wing.width / 2, -wing.height / 2, wing.width, wing.height);
      context.restore();
    }
    this.sprite(sprites.boss, boss.x, boss.y, 0, boss.flash > 0);
    if (!boss.charge) return;
    // It takes a deep breath.
    const size = 120 - boss.charge * 90;
    context.globalCompositeOperation = 'lighter';
    context.drawImage(sprites.fire, boss.x - size / 2, boss.y + 72 - size / 2, size, size);
    context.globalCompositeOperation = 'source-over';
  }

  /** A circle where a burning rock comes down, and the rock itself. */
  private drawImpacts(world: World, sprites: Sprites): void {
    const { context } = this;
    for (const { x, y, time, isGeyser } of world.impacts) {
      if (isGeyser && time > IMPACT_WARNING) continue;
      const part = Math.min(1, time / IMPACT_WARNING);
      context.beginPath();
      context.arc(x, y, IMPACT_SIZE, 0, Math.PI * 2);
      context.fillStyle = `rgb(255 40 60 / ${0.16 + 0.26 * part * (Math.floor(time * 10) % 2 ? 1 : 0.55)})`;
      context.fill();
      context.strokeStyle = 'rgb(255 110 130 / 0.95)';
      context.lineWidth = 2;
      context.stroke();
      context.beginPath();
      context.arc(x, y, IMPACT_SIZE * part, 0, Math.PI * 2);
      context.stroke();
    }
    for (const { x, y, time, isGeyser } of world.impacts) {
      if (isGeyser) {
        this.drawGeyser(x, y, time - IMPACT_WARNING, sprites);
        continue;
      }
      const rock = sprites.part('meteor');
      const left = Math.max(0, 1 - time / IMPACT_WARNING);
      const [rockX, rockY] = [x + left * 150, y - left * 620];
      context.globalCompositeOperation = 'lighter';
      for (let i = 5; i >= 0; i--) {
        const size = 62 - i * 8;
        context.globalAlpha = 1 - i * 0.15;
        context.drawImage(sprites.fire, rockX + i * 4.5 - size / 2, rockY - i * 17 - size / 2, size, size);
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = 'source-over';
      this.image(rock.image, rock, rockX, rockY, this.time * 4 + x, 1 + left * 0.5);
    }
  }

  /** First some steam, then a column of ice water; seen from above it becomes wide. */
  private drawGeyser(x: number, y: number, time: number, { foam }: Sprites): void {
    const { context } = this;
    const part = Math.max(0, time / GEYSER_SECONDS);
    const count = time < 0 ? 5 : 20;
    for (let i = 0; i < count; i++) {
      const turn = i * 2.4;
      const moment = (this.time * (time < 0 ? 1.2 : 2.6) + i / count) % 1;
      const away = moment * (time < 0 ? 16 : IMPACT_SIZE * 0.9);
      const size = time < 0 ? 12 + moment * 16 : 30 + moment * 34;
      context.globalAlpha = (1 - moment) * (time < 0 ? 0.6 : 0.95) * (part > 0.6 ? (1 - part) / 0.4 : 1);
      context.drawImage(foam, x + Math.cos(turn) * away - size / 2, y + Math.sin(turn) * away - size / 2, size, size);
    }
    context.globalAlpha = 1;
  }

  private drawWorm(boss: Boss, sprites: Sprites): void {
    const { context } = this;
    const { dive } = boss;
    const up = bossUp(boss);
    const isAway = dive && dive.time > DIVE.gone && dive.time < DIVE.back;
    if (isAway && dive.time < DIVE.rises) {
      // It can come up anywhere inside the circle.
      const part = (dive.time - DIVE.gone) / (DIVE.rises - DIVE.gone);
      context.beginPath();
      context.arc(dive.x, dive.y, DIVE_SIZE, 0, Math.PI * 2);
      context.fillStyle = `rgb(255 40 60 / ${0.16 + 0.24 * part * (Math.floor(dive.time * 10) % 2 ? 1 : 0.55)})`;
      context.fill();
      context.strokeStyle = 'rgb(255 70 90 / 0.9)';
      context.lineWidth = 2;
      context.stroke();
      context.beginPath();
      context.arc(dive.x, dive.y, DIVE_SIZE * part, 0, Math.PI * 2);
      context.stroke();
      if (Math.random() < 0.5) this.add('dust', dive.x + (Math.random() - 0.5) * 60, dive.y + (Math.random() - 0.5) * 60, 1, 30, 0.7, 26);
      return;
    }
    const isMoving = dive && up < 1;
    if (isMoving && Math.random() < 0.8) this.add('dust', boss.x + (Math.random() - 0.5) * 90, boss.y + (Math.random() - 0.5) * 90, 2, 90, 0.8, 44);
    if (isAway || (dive && up < 1)) {
      const crater = sprites.part('crater');
      context.globalAlpha = Math.min(1, up * 2);
      this.image(crater.image, crater, boss.x, boss.y, 0, 0.75 + up * 0.25);
      context.globalAlpha = 1;
    }
    if (up <= 0) return;
    if (!isAway) {
      // The body comes from beyond the top of the screen, and follows the head into the sand.
      const segment = sprites.part('segment');
      for (let i = 7; i > 0; i--) {
        const size = Math.min(1, Math.max(0, up * 1.7 - i * 0.1));
        if (size < 0.2) continue;
        const sway = (place: number): number => Math.sin(this.time * 1.7 - place * 0.6) * 7 * Math.sqrt(place);
        const x = boss.x + sway(i);
        this.image(segment.image, segment, x, boss.y - 20 - i * 27, Math.atan2(sway(i + 1) - sway(i), 27), size * (1 - i * 0.02));
      }
    }
    const size = 0.35 + up * 0.65;
    this.image(sprites.boss.image, sprites.boss, boss.x, boss.y, 0, size);
    const speed = boss.angry ? 2.6 : 1.3;
    for (const [name, turn] of [['innerTeeth', -speed * 1.4], ['teeth', speed]] as const) {
      const teeth = sprites.part(name);
      this.image(teeth.image, teeth, boss.x, boss.y, this.time * turn, size * (1 + Math.sin(this.time * speed * 2) * 0.03));
    }
    if (boss.flash > 0) {
      context.globalAlpha = 0.16;
      this.image(sprites.boss.white, sprites.boss, boss.x, boss.y, 0, size);
      context.globalAlpha = 1;
    }
  }

  private drawArms(boss: Boss, sprites: Sprites): void {
    const speed = boss.angry ? 2.6 : 1.6;
    for (let arm = 0; arm < 8; arm++) {
      const side = arm < 4 ? -1 : 1;
      const place = arm % 4;
      let x = boss.x + side * (14 + place * 9);
      let y = boss.y + 46 - place * 7;
      let angle = side * (0.25 + place * 0.5);
      for (let i = 0; i < 15; i++) {
        const size = 24 * (1 - i / 17);
        this.context.drawImage(sprites.part('tentacle').image, x - size / 2, y - size / 2, size, size);
        angle += Math.sin(this.time * speed - i * 0.5 + arm * 1.7) * 0.17;
        x += Math.sin(angle) * size * 0.5;
        y += Math.cos(angle) * size * 0.5;
      }
    }
  }

  private drawStrikes(world: World, sprites: Sprites): void {
    const { context } = this;
    for (const { x, time } of world.strikes) {
      if (time < STRIKE_WARNING) {
        const part = time / STRIKE_WARNING;
        context.fillStyle = `rgb(255 40 60 / ${0.12 + 0.2 * part * (Math.floor(time * 10) % 2 ? 1 : 0.55)})`;
        context.fillRect(x - 22, 0, 44, world.height);
        context.fillStyle = 'rgb(255 90 100 / 0.8)';
        context.fillRect(x - 22, 0, 1.5, world.height);
        context.fillRect(x + 20.5, 0, 1.5, world.height);
        continue;
      }
      if (world.boss?.kind === 'core') {
        this.drawColumn(x, (time - STRIKE_WARNING) / STRIKE_SECONDS, world.height);
        continue;
      }
      // Shoots down, and back up at the end.
      const part = (time - STRIKE_WARNING) / STRIKE_SECONDS;
      const length = (world.height + 60) * Math.min(1, part * 7, (1 - part) * 5);
      if (world.boss?.kind === 'giant') {
        const arm = sprites.part('giantArm');
        for (let y = -40; y < length - 60; y += 40) this.limb(arm, [x, y], [x, y + 46]);
        const drill = this.giantDrill(sprites);
        this.image(drill.image, drill, x, length - 40, 0);
        continue;
      }
      for (let y = -20; y < length; y += 17) {
        const size = 52 * (1 - (y / (world.height + 60)) * 0.45);
        context.drawImage(sprites.part('tentacle').image, x + Math.sin(y * 0.02 + time * 9) * 5 - size / 2, y - size / 2, size, size);
      }
    }
  }

  /** Energy from the core. */
  private drawColumn(x: number, part: number, height: number): void {
    const { context } = this;
    const wide = 40 * Math.min(1, part * 8, (1 - part) * 4) * (0.94 + Math.random() * 0.12);
    for (const [size, color] of [[1.5, 'rgb(214 80 255 / 0.3)'], [1, '#6a12a8'], [0.84, '#d050ff'], [0.42, '#ffeaff']] as const) {
      context.fillStyle = color;
      context.fillRect(x - (wide * size) / 2, 0, wide * size, height);
    }
  }

  /** From the nose of the ship to the top of the screen. */
  private drawWaves({ ship }: World): void {
    const { context } = this;
    const bottom = ship.y - LASER.nose;
    const paths = Array.from({ length: WAVES.beams }, (_, i) => {
      const path = new Path2D();
      for (let up = 0; up < bottom + 15; up += 5) {
        // All beams leave from the nose, and then spread.
        const open = Math.min(1, up / WAVES.spread);
        const swing = LASERS.wave.halfWidth * open * open * (3 - 2 * open);
        path.lineTo(ship.x + swing * Math.sin(((up - this.time * WAVES.speed) / WAVES.length + i / WAVES.beams) * Math.PI * 2), bottom - up);
      }
      return path;
    });
    context.lineJoin = 'round';
    context.lineCap = 'round';
    for (const [width, color] of WAVE_LINES) {
      context.lineWidth = width;
      context.strokeStyle = color;
      for (const path of paths) context.stroke(path);
    }
    for (const [size, color] of [[this.calm ? 9 : 8 + Math.random() * 2, 'rgb(120 255 165 / 0.45)'], [4.5, '#eafff0']] as const) {
      context.fillStyle = color;
      context.beginPath();
      context.arc(ship.x, bottom, size, 0, Math.PI * 2);
      context.fill();
    }
  }

  private drawLaser({ ship }: World): void {
    const { context } = this;
    const bottom = ship.y - LASER.nose;
    const wide = LASERS.laser.halfWidth * 2 * (this.calm ? 1 : 0.92 + Math.random() * 0.16);
    const { glow, edge, color, core } = LASER_COLORS;
    for (const [size, style] of [[2.4, `rgb(${glow} / 0.16)`], [1.6, `rgb(${glow} / 0.34)`], [1, edge], [0.82, color], [0.4, core]] as const) {
      const width = wide * size;
      context.fillStyle = style;
      context.beginPath();
      context.moveTo(ship.x - width / 2, -20);
      context.lineTo(ship.x + width / 2, -20);
      // Narrow at the nose.
      context.lineTo(ship.x + width / 2, bottom - 14);
      context.quadraticCurveTo(ship.x + width / 2, bottom, ship.x, bottom + 5);
      context.quadraticCurveTo(ship.x - width / 2, bottom, ship.x - width / 2, bottom - 14);
      context.fill();
    }
    // Energy that runs up through it.
    context.fillStyle = 'rgb(255 255 255 / 0.75)';
    for (let y = bottom - 20 - ((this.time * 900) % 90); y > -30; y -= 90) context.fillRect(ship.x - wide * 0.34, y, wide * 0.68, 12);
  }

  private drawMissiles({ missiles }: World, seconds: number, { missile: sprite, exhaust }: Sprites): void {
    const { context } = this;
    for (const { x, y, angle } of missiles) {
      const [backX, backY] = [x - Math.sin(angle) * 14, y + Math.cos(angle) * 14];
      if (Math.random() < seconds * 24) this.add('smoke', backX, backY, 1, 12, 0.5, 13);
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      context.globalCompositeOperation = 'lighter';
      const length = 20 + Math.random() * 8;
      context.drawImage(exhaust, -5, 6, 10, length);
      context.restore();
      this.image(sprite.image, sprite, x, y, angle);
    }
  }

  private drawParticles(layer: 'smoke' | 'fire'): void {
    const { context, sprites } = this;
    for (const { kind, x, y, vx, vy, age, life, size } of this.particles) {
      if (age < 0 || (kind === 'smoke' || kind === 'dust' || kind === 'snow') !== (layer === 'smoke')) continue;
      const part = age / life;
      if (kind === 'spark') {
        context.globalAlpha = 1 - part;
        context.strokeStyle = '#ffd08a';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - vx * 0.05, y - vy * 0.05);
        context.stroke();
      } else if (kind === 'ring') {
        context.globalAlpha = (1 - part) * 0.8;
        context.strokeStyle = '#bfe6ff';
        context.lineWidth = 2 + (1 - part) * 7;
        context.beginPath();
        context.arc(x, y, size * (1 - (1 - part) ** 2), 0, Math.PI * 2);
        context.stroke();
      } else {
        const image = sprites![kind];
        const width = size * (layer === 'smoke' ? 0.6 + part * 1.1 : kind === 'fire' ? 1 - part * 0.55 : 1);
        context.globalAlpha = layer === 'smoke' ? (1 - part) * (kind === 'smoke' ? 0.5 : 0.8) : 1 - part;
        context.drawImage(image, x - width / 2, y - width / 2, width, width);
      }
    }
    context.globalAlpha = 1;
  }

  private sprite(sprite: Sprite, x: number, y: number, angle: number, isHit: boolean, wide = 1): void {
    this.image(sprite.image, sprite, x, y, angle, 1, wide);
    if (!isHit) return;
    // Large ones are hit all the time, and would stay white.
    this.context.globalAlpha = Math.max(sprite.width, sprite.height) > 100 ? 0.16 : 0.55;
    this.image(sprite.white, sprite, x, y, angle, 1, wide);
    this.context.globalAlpha = 1;
  }

  private image(image: HTMLCanvasElement, { width, height }: Sprite, x: number, y: number, angle: number, size = 1, wide = 1): void {
    const { context } = this;
    context.save();
    context.translate(x, y);
    if (angle) context.rotate(angle);
    context.drawImage(image, (-width * size * wide) / 2, (-height * size) / 2, width * size * wide, height * size);
    context.restore();
  }
}
