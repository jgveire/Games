// The panels beside the field on a wide screen: the target and the controls, the score and the ship.
// Only changes when something happened, so it costs nothing while flying.

import type { Picture } from './draw.ts';
import { loadResults } from './progress.ts';
import { createPickup, createShip } from './sprites.ts';
import type { TEXTS } from './texts.ts';
import { shipAfter } from './world.ts';
import type { Difficulty, World } from './world.ts';

/** Smaller than this, and there is only the hull beside the field. */
const MIN_SIDE = 270;
const MIN_HEIGHT = 560;

const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;

export class Cockpit {
  private readonly texts: (typeof TEXTS)['en'];
  private readonly picture: Picture;
  private isOpen = false;
  private shownPower = 0;
  /** Null before the first time. */
  private shownTarget: World | undefined | null = null;
  private shownBest = '';

  constructor(texts: (typeof TEXTS)['en'], picture: Picture) {
    this.texts = texts;
    this.picture = picture;
  }

  /** Opens when there is space for it; then the bars and the lives move from the field to the panel of the ship. */
  layout(): void {
    const isOpen = find('#left').clientWidth >= MIN_SIDE && window.innerHeight >= MIN_HEIGHT;
    if (isOpen === this.isOpen) return;
    this.isOpen = isOpen;
    document.body.classList.toggle('cockpit', isOpen);
    find(isOpen ? '#ship-status' : '#controls').append(find('#status'));
    for (const kind of ['power', 'shield'] as const) {
      const icon = find(`#${kind}-icon`);
      if (!icon.childElementCount) icon.append(createPickup(kind, 3).image);
    }
  }

  /** Without a world no mission has been chosen. */
  show(world: World | undefined, difficulty: Difficulty): void {
    if (!this.isOpen) return;
    const { texts } = this;
    const best = `${world?.level} ${difficulty}`;
    const results = world && best === this.shownBest ? undefined : loadResults(difficulty);
    const power = world?.power ?? shipAfter(results!.filter(({ stars }) => stars).length);
    if (power !== this.shownPower) {
      this.shownPower = power;
      find('#ship-picture').replaceChildren(createShip(power, 4).image);
    }
    find('#ship-status').hidden = !world;
    find('#shield-icon').classList.toggle('off', !world?.hasShield);
    this.showTarget(world);
    if (world) find('#side-score').textContent = String(world.score);
    if (!results) return;
    this.shownBest = best;
    const sum = (key: 'score' | 'stars'): number => results.reduce((total, result) => total + result[key], 0);
    find('#score-title').textContent = world ? texts.labels.score : texts.total;
    if (!world) find('#side-score').textContent = String(sum('score'));
    find('#side-best').textContent = world ? `${texts.labels.best} ${results[world.level]!.score}` : texts.allStars(sum('stars'), results.length * 3);
  }

  private showTarget(world: World | undefined): void {
    const screen = find('#target-screen');
    if (world === this.shownTarget) return;
    this.shownTarget = world;
    screen.querySelector('canvas')?.remove();
    screen.classList.toggle('searching', !world);
    if (world) screen.append(this.picture.createBossPicture(world));
    const { texts } = this;
    find('#target-name').textContent = world ? texts.bosses[world.plan.boss] : '';
    find('#target-place').textContent = world ? texts.mission(world.level + 1, texts.themes[world.plan.theme]) : texts.labels.chooseLevel;
  }
}
