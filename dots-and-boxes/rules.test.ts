import assert from 'node:assert/strict';
import { test } from 'node:test';
import { boxCount, createGrid, drawLine, horizontal, isFinished, leader, newGame, vertical } from './rules.ts';
import type { Game } from './rules.ts';

const GRID = createGrid(6, 8);

const draw = (game: Game, lines: number[]): Game => lines.reduce(drawLine, game);

test('a grid has a line on every side of its boxes', () => {
  for (const [columns, rows, boxes, lines] of [[3, 3, 9, 24], [5, 5, 25, 60], [6, 8, 48, 110]] as const) {
    const grid = createGrid(columns, rows);
    assert.deepEqual([grid.boxLines.length, grid.lines.length], [boxes, lines]);
    assert.equal(grid.lineBoxes.filter((beside) => beside.length === 1).length, 2 * (columns + rows));
    assert.ok(grid.lineBoxes.every((beside) => beside.length === 1 || beside.length === 2));
  }
});

test('knows where the lines run', () => {
  assert.deepEqual(GRID.lines[horizontal(GRID, 8, 5)], { x1: 5, y1: 8, x2: 6, y2: 8 });
  assert.deepEqual(GRID.lines[vertical(GRID, 7, 6)], { x1: 6, y1: 7, x2: 6, y2: 8 });
});

test('the turn passes after a line that completes nothing', () => {
  const game = drawLine(newGame(GRID, 'blue'), 0);
  assert.equal(game.turn, 'pink');
  assert.deepEqual(game.last, { line: 0, player: 'blue' });
});

test('whoever completes a box claims it and goes again', () => {
  const game = draw(newGame(GRID, 'blue'), [...GRID.boxLines[0]!]);
  assert.equal(game.owners[0], 'pink');
  assert.equal(game.turn, 'pink');
});

test('one line can complete two boxes', () => {
  const shared = vertical(GRID, 0, 1);
  const around = [...GRID.boxLines[0]!, ...GRID.boxLines[1]!].filter((line) => line !== shared);
  const game = draw(newGame(GRID, 'blue'), [...around, shared]);
  assert.equal(boxCount(game, 'blue'), 2);
  assert.equal(game.turn, 'blue');
});

test('the game ends when all boxes are claimed, and the most boxes win', () => {
  const game = draw(newGame(GRID, 'blue'), [...Array(GRID.lines.length).keys()]);
  assert.ok(isFinished(game));
  const difference = boxCount(game, 'blue') - boxCount(game, 'pink');
  assert.equal(leader(game), difference > 0 ? 'blue' : difference < 0 ? 'pink' : 'draw');
  const half = Array.from({ length: GRID.boxLines.length }, (_, box) => (box % 2 ? 'blue' : 'pink') as 'blue' | 'pink');
  assert.equal(leader({ ...game, owners: half }), 'draw');
});
