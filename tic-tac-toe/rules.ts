// The rules of the game and the computer player. Knows nothing about the page, so it can be tested on its own.

export type Player = 'x' | 'o';
export type Board = readonly (Player | null)[];
export type Level = 'easy' | 'medium' | 'hard';

/** How often the computer plays its best move; otherwise it plays any free cell. */
const BEST_MOVE_CHANCE: Record<Level, number> = { easy: 0.2, medium: 0.75, hard: 1 };

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
] as const;

export const emptyBoard = (): Board => Array<null>(9).fill(null);

export const otherPlayer = (player: Player): Player => (player === 'x' ? 'o' : 'x');

export const freeCells = (board: Board): number[] => [...board.keys()].filter((cell) => !board[cell]);

/** The three cells in a row, if somebody won. */
export const winningLine = (board: Board): readonly [number, number, number] | undefined =>
  LINES.find(([a, b, c]) => board[a] && board[a] === board[b] && board[a] === board[c]);

const knownValues = new Map<string, number>();

/** What the board is worth to the player whose turn it is when both play perfectly: above 0 wins, below 0 loses. */
function value(board: Board, player: Player): number {
  const key = player + board.map((cell) => cell ?? '-').join('');
  let result = knownValues.get(key);
  if (result === undefined) {
    const free = freeCells(board);
    // Only the other player can have just won. More free cells is an earlier win, which counts as better.
    if (winningLine(board)) result = -1 - free.length;
    else if (!free.length) result = 0;
    else result = Math.max(...free.map((cell) => moveValue(board, player, cell)));
    knownValues.set(key, result);
  }
  return result;
}

const moveValue = (board: Board, player: Player, cell: number): number =>
  -value(board.with(cell, player), otherPlayer(player));

/** All moves that are equally good when both play perfectly. */
export function bestMoves(board: Board, player: Player): number[] {
  const best = value(board, player);
  return freeCells(board).filter((cell) => moveValue(board, player, cell) === best);
}

/** The computer's move. The board must have a free cell. */
export function chooseMove(board: Board, player: Player, level: Level, random: () => number = Math.random): number {
  const moves = random() < BEST_MOVE_CHANCE[level] ? bestMoves(board, player) : freeCells(board);
  return moves[Math.floor(random() * moves.length)]!;
}
