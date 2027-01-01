import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseLine, closedChains, safeLines } from './computer.ts';
import type { Level } from './computer.ts';
import { createGrid, drawLine, horizontal, isFinished, leader, newGame, sideCount, vertical } from './rules.ts';
import type { Grid, Lines } from './rules.ts';

const GRID = createGrid(6, 8);

/** The same numbers in every run, so a test never fails by chance. */
function seeded(seed: number): () => number {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

/** A board where only these lines are still open. */
const onlyOpen = (...open: number[]): Lines => Array.from({ length: GRID.lines.length }, (_, line) => !open.includes(line));
/** The open lines of a closed chain of six: a whole row. */
const wholeRow = (row: number): number[] => Array.from({ length: 7 }, (_, column) => vertical(GRID, row, column));
/** The open lines of an opened chain at the end of the first row, where the leftmost box can be taken. */
const opened = (length: number): number[] => wholeRow(0).slice(-length);
/** The open lines of a closed chain of two: the boxes in the top left corner. */
const TWO = [vertical(GRID, 0, 0), horizontal(GRID, 1, 0), vertical(GRID, 1, 0)];

test('finds chains and loops', () => {
  const loop = [vertical(GRID, 4, 1), vertical(GRID, 5, 1), horizontal(GRID, 5, 0), horizontal(GRID, 5, 1)];
  const found = closedChains(GRID, onlyOpen(...TWO, ...wholeRow(2), ...loop));
  assert.deepEqual(found.map(({ boxes, isLoop }) => [boxes.length, isLoop]), [[2, false], [6, false], [4, true]]);
});

test('medium and hard take a box when that is all there is', () => {
  for (const level of ['medium', 'hard'] as const) assert.equal(chooseLine(GRID, onlyOpen(vertical(GRID, 0, 0)), level), vertical(GRID, 0, 0));
});

test('medium and hard never give a box away while there is a safe line', () => {
  for (const level of ['medium', 'hard'] as const) {
    const random = seeded(7);
    let game = newGame(GRID, 'blue');
    while (safeLines(GRID, game.lines).length) {
      game = drawLine(game, chooseLine(GRID, game.lines, level, random));
      for (let box = 0; box < GRID.boxLines.length; box++) assert.ok(sideCount(GRID, game.lines, box) < 3);
    }
  }
});

test('hard leaves the last two boxes of a chain when another long one follows', () => {
  assert.equal(chooseLine(GRID, onlyOpen(...opened(2), ...wholeRow(4)), 'hard'), vertical(GRID, 0, 6));
  // With three left, it first takes one.
  assert.equal(chooseLine(GRID, onlyOpen(...opened(3), ...wholeRow(4)), 'hard'), vertical(GRID, 0, 4));
});

test('hard leaves the last four boxes of a loop when long chains follow', () => {
  // The four boxes in the corner, opened between the upper two.
  const loop = [horizontal(GRID, 1, 0), vertical(GRID, 1, 1), horizontal(GRID, 1, 1)];
  assert.equal(chooseLine(GRID, onlyOpen(...loop, ...wholeRow(4), ...wholeRow(6)), 'hard'), vertical(GRID, 1, 1));
});

test('hard takes everything when nothing follows', () => {
  assert.equal(chooseLine(GRID, onlyOpen(...opened(2)), 'hard'), vertical(GRID, 0, 5));
});

test('hard opens two boxes in the middle, so they can not both be left', () => {
  assert.equal(chooseLine(GRID, onlyOpen(...TWO, ...wholeRow(4)), 'hard'), horizontal(GRID, 1, 0));
});

/** How many of the games the first level wins; they take turns to start. */
function wins(grid: Grid, level: Level, opponent: Level, games: number): number {
  const random = seeded(42);
  let count = 0;
  for (let index = 0; index < games; index++) {
    let game = newGame(grid, index % 2 ? 'blue' : 'pink');
    while (!isFinished(game)) {
      const line = chooseLine(grid, game.lines, game.turn === 'blue' ? level : opponent, random);
      assert.ok(!game.lines[line]);
      game = drawLine(game, line);
    }
    if (leader(game) === 'blue') count++;
  }
  return count;
}

test('each level is clearly stronger than the one below', (t) => {
  for (const [columns, rows, least] of [[3, 3, 24], [5, 5, 30], [6, 8, 34]] as const) {
    const grid = createGrid(columns, rows);
    const medium = wins(grid, 'medium', 'easy', 40);
    const hard = wins(grid, 'hard', 'medium', 40);
    t.diagnostic(`${columns}×${rows}: medium beats easy ${medium}/40, hard beats medium ${hard}/40`);
    assert.ok(medium >= least);
    assert.ok(hard >= least);
  }
});
