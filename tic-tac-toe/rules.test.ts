import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bestMoves, chooseMove, emptyBoard, freeCells, otherPlayer, winningLine } from './rules.ts';
import type { Board, Player } from './rules.ts';

/** Reads a board such as 'xx- -o- --o'. */
const board = (text: string): Board =>
  [...text.replaceAll(' ', '')].map((cell) => (cell === 'x' || cell === 'o' ? cell : null));

test('finds rows, columns and diagonals', () => {
  assert.deepEqual(winningLine(board('xxx oo- ---')), [0, 1, 2]);
  assert.deepEqual(winningLine(board('ox- ox- o-x')), [0, 3, 6]);
  assert.deepEqual(winningLine(board('xo- ox- --x')), [0, 4, 8]);
  assert.deepEqual(winningLine(board('xxo xo- o--')), [2, 4, 6]);
  assert.equal(winningLine(board('xox xox oxo')), undefined);
  assert.equal(winningLine(emptyBoard()), undefined);
});

test('wins when it can, rather than blocking', () => {
  assert.deepEqual(bestMoves(board('oo- xx- x--'), 'o'), [2]);
});

test('blocks a threat', () => {
  assert.deepEqual(bestMoves(board('xx- -o- ---'), 'o'), [2]);
});

test('hard never loses, whatever the opponent does and whoever starts', () => {
  let games = 0;
  const play = (current: Board, turn: Player): void => {
    if (winningLine(current)) {
      assert.equal(otherPlayer(turn), 'o', `x won: ${current.join()}`);
      games++;
    } else if (!freeCells(current).length) {
      games++;
    } else {
      for (const cell of turn === 'o' ? bestMoves(current, 'o') : freeCells(current)) {
        play(current.with(cell, turn), otherPlayer(turn));
      }
    }
  };
  play(emptyBoard(), 'x');
  play(emptyBoard(), 'o');
  assert.ok(games > 100);
});

test('the level decides how often the best move is played', () => {
  const threat = board('xx- -o- ---');
  // The first number decides whether to play the best move, the second which of the moves.
  const numbers = (...values: number[]) => () => values.shift()!;
  assert.equal(chooseMove(threat, 'o', 'easy', numbers(0.5, 0.99)), 8);
  assert.equal(chooseMove(threat, 'o', 'medium', numbers(0.5, 0.99)), 2);
  assert.equal(chooseMove(threat, 'o', 'medium', numbers(0.9, 0.99)), 8);
  assert.equal(chooseMove(threat, 'o', 'hard', numbers(0.99, 0.99)), 2);
});
