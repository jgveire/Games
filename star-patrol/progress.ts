// What is saved: how far the player got, and the best result of each level for each difficulty.

import { load, save } from '../shared/storage.ts';
import { LEVEL_COUNT } from './levels.ts';
import type { Difficulty } from './world.ts';

export interface Result { score: number; stars: number }

const OPEN_KEY = 'star-patrol.open';
const DIFFICULTY_KEY = 'star-patrol.difficulty';
const HELP_KEY = 'star-patrol.help';
const resultKey = (difficulty: Difficulty): string => `star-patrol.results.${difficulty}`;

const whole = (value: unknown, max: number): number =>
  (Number.isSafeInteger(value) && Number(value) > 0 ? Math.min(Number(value), max) : 0);

/** Reads saved results; anything missing or damaged counts as not played. */
export function parseResults(text: string | null): Result[] {
  let saved: unknown;
  try {
    saved = JSON.parse(text ?? '[]');
  } catch {
    // Damaged: start again.
  }
  const list: unknown[] = Array.isArray(saved) ? saved : [];
  return Array.from({ length: LEVEL_COUNT }, (_, index) => {
    const result = Object(list[index]) as Partial<Record<keyof Result, unknown>>;
    return { score: whole(result.score, Number.MAX_SAFE_INTEGER), stars: whole(result.stars, 3) };
  });
}

export const loadResults = (difficulty: Difficulty): Result[] => parseResults(load(resultKey(difficulty)));

/** The highest level that may be played, counted from 0. Applies to every difficulty. */
export const openLevel = (): number => whole(Number(load(OPEN_KEY)), LEVEL_COUNT - 1);

/** Saves a finished level and returns whether it is a new best score. */
export function saveResult(difficulty: Difficulty, level: number, { score, stars }: Result): boolean {
  const results = loadResults(difficulty);
  const before = results[level]!;
  results[level] = { score: Math.max(score, before.score), stars: Math.max(stars, before.stars) };
  save(resultKey(difficulty), JSON.stringify(results));
  save(OPEN_KEY, String(Math.min(LEVEL_COUNT - 1, Math.max(openLevel(), level + 1))));
  return score > before.score;
}

/** Whether the player has seen the explanation. */
export const knowsHelp = (): boolean => load(HELP_KEY) === 'seen';
export const saveKnowsHelp = (): void => save(HELP_KEY, 'seen');

export function loadDifficulty(): Difficulty {
  const saved = load(DIFFICULTY_KEY);
  return saved === 'easy' || saved === 'hard' ? saved : 'medium';
}

export const saveDifficulty = (difficulty: Difficulty): void => save(DIFFICULTY_KEY, difficulty);
