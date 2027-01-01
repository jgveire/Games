// The saved totals: one for each difficulty level and one for two players.

import { load, remove, save } from '../shared/storage.ts';
import type { Level } from './computer.ts';
import type { Player } from './rules.ts';

export type Mode = Level | 'friend';
const MODES: readonly Mode[] = ['easy', 'medium', 'hard', 'friend'];

/** How many games each player won, and how many were a draw. */
export type Totals = Record<Player | 'draw', number>;

const key = (mode: Mode): string => `dots-and-boxes.totals.${mode}`;

/** Reads saved totals; anything missing or damaged counts as 0. */
export function parseTotals(text: string | null): Totals {
  let saved: Partial<Record<string, unknown>> = {};
  try {
    saved = Object(JSON.parse(text ?? '{}'));
  } catch {
    // Damaged: start again at 0.
  }
  const count = (value: unknown): number => (Number.isSafeInteger(value) && Number(value) > 0 ? Number(value) : 0);
  return { blue: count(saved.blue), pink: count(saved.pink), draw: count(saved.draw) };
}

export const loadTotals = (mode: Mode): Totals => parseTotals(load(key(mode)));

export function addResult(mode: Mode, result: Player | 'draw'): void {
  const totals = loadTotals(mode);
  totals[result]++;
  save(key(mode), JSON.stringify(totals));
}

/** Clears the totals of every level and of two players. */
export function resetTotals(): void {
  for (const mode of MODES) remove(key(mode));
}
