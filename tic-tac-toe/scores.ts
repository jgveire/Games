// The saved scores: one for each difficulty level and one for two players.

import { load, remove, save } from '../shared/storage.ts';
import type { Level, Player } from './rules.ts';

export type Mode = Level | 'friend';
const MODES: readonly Mode[] = ['easy', 'medium', 'hard', 'friend'];

export type Score = Record<Player | 'draw', number>;

const key = (mode: Mode): string => `tic-tac-toe.score.${mode}`;

/** Reads a saved score; anything missing or damaged counts as 0. */
export function parseScore(text: string | null): Score {
  let saved: Partial<Record<string, unknown>> = {};
  try {
    saved = Object(JSON.parse(text ?? '{}'));
  } catch {
    // Damaged: start again at 0.
  }
  const count = (value: unknown): number => (Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : 0);
  return { x: count(saved.x), o: count(saved.o), draw: count(saved.draw) };
}

export const loadScore = (mode: Mode): Score => parseScore(load(key(mode)));

export function addResult(mode: Mode, result: Player | 'draw'): void {
  const score = loadScore(mode);
  score[result]++;
  save(key(mode), JSON.stringify(score));
}

/** Clears the scores of every level and of two players. */
export function resetScores(): void {
  for (const mode of MODES) remove(key(mode));
}
