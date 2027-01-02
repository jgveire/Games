// Draws the world as outlines. The canvas is see-through, so the gradient of the page is the background.

import { ROCKET } from './rocket.ts';
import { BOOSTER_RADIUS, BOOSTER_SECONDS, COMBO_SECONDS, EXPLOSION_RADIUS, ROCKS, SHIP_RADIUS, UFO_RADIUS } from './world.ts';
import type { BoosterKind, GameEvent, Rock, RockKind, World } from './world.ts';

const TEXT = '#f1ecfb';
const BLUE = '#7fa8ff';
const PINK = '#ff86ab';
const GOLD = '#ffd479';
const ORANGE = '#ff9a5c';
const ROCK_COLORS: Record<RockKind, { line: string; fill: string }> = {
  plain: { line: '#c3b3e8', fill: 'rgb(170 125 255 / 0.15)' },
  explosive: { line: ORANGE, fill: 'rgb(255 154 92 / 0.2)' },
  armored: { line: '#a9c3d9', fill: 'rgb(169 195 217 / 0.3)' },
  golden: { line: GOLD, fill: 'rgb(255 212 121 / 0.35)' },
};
const BOOSTERS: Record<BoosterKind, { color: string; shape: Path2D }> = {
  rapid: { color: GOLD, shape: new Path2D('M-5-4-1 0-5 4M1-4 5 0 1 4') },
  triple: { color: '#86e8b4', shape: new Path2D('M0 6V-6M-4 6-6-3M4 6 6-3') },
  shield: { color: BLUE, shape: new Path2D('M0-7 6-4V0C6 4 3 6 0 7-3 6-6 4-6 0V-4z') },
};
const SHIP = [
  { color: TEXT, shape: new Path2D(ROCKET.hull) },
  { color: BLUE, shape: new Path2D(ROCKET.window) },
  { color: PINK, shape: new Path2D(ROCKET.flame) },
];
const SHIP_SCALE = 0.12;
const UFO = new Path2D('M-16 2C-10-4 10-4 16 2 10 9-10 9-16 2ZM-8-3C-7-12 7-12 8-3');

interface Spark { x: number; y: number; vx: number; vy: number; life: number; color: string }
interface Ring { x: number; y: number; size: number; life: number; color: string }
interface Label { x: number; y: number; text: string; size: number; life: number; color: string }

const STARS = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), size: 0.4 + Math.random() * 0.9 }));

export class Picture {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private sparks: Spark[] = [];
  private rings: Ring[] = [];
  private labels: Label[] = [];

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d')!;
  }

  get isBusy(): boolean {
    return this.sparks.length + this.rings.length + this.labels.length > 0;
  }

  resize(): void {
    // Sharper than twice is hard to see and only costs battery.
    const sharpness = Math.min(window.devicePixelRatio, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * sharpness);
    this.canvas.height = Math.round(this.canvas.clientHeight * sharpness);
  }

  show(events: readonly GameEvent[]): void {
    for (const event of events) {
      if (event.type === 'rock') {
        this.burst(event.x, event.y, ROCK_COLORS.plain.line, { giant: 50, large: 14, medium: 10, small: 7 }[event.size]);
        if (event.points) this.label(event.x, event.y, `+${event.points}`, event.close ? GOLD : TEXT, event.close ? 15 : 12);
      } else if (event.type === 'ufo') {
        this.burst(event.x, event.y, PINK, 18);
        this.label(event.x, event.y, `+${event.points}`, PINK, 15);
      } else if (event.type === 'chip') this.burst(event.x, event.y, ROCK_COLORS.armored.line, 3);
      else if (event.type === 'explosion') {
        this.burst(event.x, event.y, ORANGE, 24);
        this.ring(event.x, event.y, EXPLOSION_RADIUS, ORANGE);
      } else if (event.type === 'booster') this.ring(event.x, event.y, 40, BOOSTERS[event.kind].color);
      else if (event.type === 'bomb') this.ring(0, 0, 480, PINK);
      else if (event.type === 'shieldLost') this.ring(0, 0, 60, BLUE);
      else if (event.type === 'hit' || event.type === 'over') {
        this.burst(0, 0, TEXT, 26);
        this.ring(0, 0, 90, PINK);
      }
    }
  }

  draw(world: World, seconds: number): void {
    const { context, canvas } = this;
    const scale = canvas.width / (world.halfWidth * 2);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = 'rgb(241 236 251 / 0.5)';
    for (const star of STARS) {
      context.fillRect(star.x * canvas.width, star.y * canvas.height, star.size * scale, star.size * scale);
    }
    context.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
    context.lineWidth = 2;
    context.lineCap = 'round';
    context.lineJoin = 'round';

    for (const rock of world.rocks) this.drawRock(rock);
    for (const booster of world.boosters) {
      // Blinks when it is about to go.
      if (booster.timeLeft < 2.5 && booster.timeLeft % 0.4 < 0.15) continue;
      const { color, shape } = BOOSTERS[booster.kind];
      this.at(booster.x, booster.y, 0, () => {
        context.strokeStyle = color;
        this.circle(0, 0, BOOSTER_RADIUS);
        context.stroke(shape);
      });
    }
    for (const ufo of world.ufos) {
      this.at(ufo.x, ufo.y, 0, () => {
        context.strokeStyle = PINK;
        context.scale(UFO_RADIUS / 15, UFO_RADIUS / 15);
        context.stroke(UFO);
      });
    }
    context.fillStyle = PINK;
    for (const shot of world.ufoShots) this.dot(shot.x, shot.y, 4);
    context.fillStyle = TEXT;
    for (const shot of world.shots) this.dot(shot.x, shot.y, 2.5);
    if (!world.isOver) this.drawShip(world);
    this.drawCombo(world);
    this.drawEffects(seconds);
  }

  /** The multiplier under the ship fades until the next hit. */
  private drawCombo(world: World): void {
    if (world.multiplier < 2 || world.isOver) return;
    this.context.globalAlpha = 0.3 + 0.7 * Math.min(world.comboTime / COMBO_SECONDS, 1);
    this.write(`×${world.multiplier}`, 0, 54, 14 + world.multiplier * 2, GOLD);
    this.context.globalAlpha = 1;
  }

  private drawShip(world: World): void {
    const { context } = this;
    if (world.safe && world.safe % 0.3 < 0.12) return;
    // The rocket is drawn pointing up, while angle 0 is to the right.
    this.at(0, 0, world.angle + Math.PI / 2, () => {
      context.scale(SHIP_SCALE, SHIP_SCALE);
      context.translate(-256, -230);
      context.lineWidth = 20;
      for (const { color, shape } of SHIP) {
        context.strokeStyle = color;
        context.stroke(shape);
      }
    });
    if (world.hasShield) {
      context.strokeStyle = BLUE;
      this.circle(0, 0, SHIP_RADIUS + 13);
    }
    // An arc for each booster shows how long it lasts.
    for (const [kind, radius] of [['rapid', 31], ['triple', 35]] as const) {
      if (!world[kind]) continue;
      context.strokeStyle = BOOSTERS[kind].color;
      context.beginPath();
      context.arc(0, 0, radius, -Math.PI / 2, -Math.PI / 2 + (world[kind] / BOOSTER_SECONDS) * Math.PI * 2);
      context.stroke();
    }
  }

  private drawRock(rock: Rock): void {
    const { context } = this;
    const { radius } = ROCKS[rock.size];
    const { line, fill } = ROCK_COLORS[rock.kind];
    this.at(rock.x, rock.y, rock.angle, () => {
      context.beginPath();
      rock.corners.forEach((part, index) => {
        const angle = (index / rock.corners.length) * Math.PI * 2;
        context.lineTo(Math.cos(angle) * radius * part, Math.sin(angle) * radius * part);
      });
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      context.strokeStyle = line;
      context.lineWidth = rock.kind === 'armored' ? 4 : 2;
      context.stroke();
      context.lineWidth = 2;
      if (rock.kind === 'explosive') {
        // A star, so it doesn't depend on the color alone.
        for (let i = 0; i < 4; i++) {
          const x = Math.cos((i * Math.PI) / 4) * radius * 0.4;
          const y = Math.sin((i * Math.PI) / 4) * radius * 0.4;
          context.beginPath();
          context.moveTo(-x, -y);
          context.lineTo(x, y);
          context.stroke();
        }
      }
    });
    if (rock.size === 'giant' || rock.kind === 'armored') {
      this.write(String(rock.hits), rock.x, rock.y, radius * 0.6, line);
    }
  }

  private drawEffects(seconds: number): void {
    const { context } = this;
    for (const spark of this.sparks) {
      spark.life -= seconds * 1.6;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
      context.globalAlpha = Math.max(0, spark.life);
      context.fillStyle = spark.color;
      this.dot(spark.x, spark.y, 1.8);
    }
    for (const ring of this.rings) {
      ring.life -= seconds * 1.8;
      context.globalAlpha = Math.max(0, ring.life);
      context.strokeStyle = ring.color;
      this.circle(ring.x, ring.y, ring.size * (1 - Math.max(0, ring.life)));
    }
    for (const label of this.labels) {
      label.life -= seconds * 1.2;
      label.y -= seconds * 22;
      context.globalAlpha = Math.max(0, label.life);
      this.write(label.text, label.x, label.y, label.size, label.color);
    }
    context.globalAlpha = 1;
    this.labels = this.labels.filter((label) => label.life > 0);
    this.sparks = this.sparks.filter((spark) => spark.life > 0);
    this.rings = this.rings.filter((ring) => ring.life > 0);
  }

  private burst(x: number, y: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const direction = Math.random() * Math.PI * 2;
      const speed = 20 + Math.random() * 90;
      this.sparks.push({ x, y, vx: Math.cos(direction) * speed, vy: Math.sin(direction) * speed, life: 0.6 + Math.random() * 0.4, color });
    }
  }

  private ring(x: number, y: number, size: number, color: string): void {
    this.rings.push({ x, y, size, life: 1, color });
  }

  private label(x: number, y: number, text: string, color: string, size: number): void {
    this.labels.push({ x, y, text, size, life: 1, color });
  }

  private write(text: string, x: number, y: number, size: number, color: string): void {
    const { context } = this;
    context.font = `700 ${size}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(text, x, y);
  }

  private at(x: number, y: number, angle: number, paint: () => void): void {
    this.context.save();
    this.context.translate(x, y);
    this.context.rotate(angle);
    paint();
    this.context.restore();
  }

  private circle(x: number, y: number, radius: number): void {
    this.context.beginPath();
    this.context.arc(x, y, radius, 0, Math.PI * 2);
    this.context.stroke();
  }

  private dot(x: number, y: number, radius: number): void {
    this.context.beginPath();
    this.context.arc(x, y, radius, 0, Math.PI * 2);
    this.context.fill();
  }
}
