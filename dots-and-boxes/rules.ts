// The rules of the game. Knows nothing about the page, so it can be tested on its own.

export type Player = 'blue' | 'pink';

/** A line, with its position in boxes from the top left corner. */
export interface Line {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

/** The empty board: all lines and boxes have a number. */
export interface Grid {
  readonly columns: number;
  readonly rows: number;
  /** First all horizontal lines, row by row, and then all vertical ones. */
  readonly lines: readonly Line[];
  /** The four lines around each box. */
  readonly boxLines: readonly (readonly number[])[];
  /** The one or two boxes beside each line. */
  readonly lineBoxes: readonly (readonly number[])[];
}

/** For each line: has it been drawn? */
export type Lines = readonly boolean[];

export interface Game {
  readonly grid: Grid;
  readonly lines: Lines;
  /** Who claimed each box. */
  readonly owners: readonly (Player | null)[];
  readonly turn: Player;
  readonly last?: { readonly line: number; readonly player: Player };
}

type Size = Pick<Grid, 'columns' | 'rows'>;

export const horizontal = (grid: Size, row: number, column: number): number => row * grid.columns + column;
export const vertical = (grid: Size, row: number, column: number): number =>
  grid.columns * (grid.rows + 1) + row * (grid.columns + 1) + column;

export function createGrid(columns: number, rows: number): Grid {
  const lines: Line[] = [];
  for (let y = 0; y <= rows; y++) for (let x = 0; x < columns; x++) lines.push({ x1: x, y1: y, x2: x + 1, y2: y });
  for (let y = 0; y < rows; y++) for (let x = 0; x <= columns; x++) lines.push({ x1: x, y1: y, x2: x, y2: y + 1 });

  const size = { columns, rows };
  const boxLines = Array.from({ length: columns * rows }, (_, box) => {
    const row = Math.floor(box / columns);
    const column = box % columns;
    return [
      horizontal(size, row, column), horizontal(size, row + 1, column),
      vertical(size, row, column), vertical(size, row, column + 1),
    ];
  });
  const lineBoxes = lines.map((_, line) => [...boxLines.keys()].filter((box) => boxLines[box]!.includes(line)));
  return { columns, rows, lines, boxLines, lineBoxes };
}

export const otherPlayer = (player: Player): Player => (player === 'blue' ? 'pink' : 'blue');

export const newGame = (grid: Grid, starter: Player): Game => ({
  grid,
  lines: Array<boolean>(grid.lines.length).fill(false),
  owners: Array<null>(grid.boxLines.length).fill(null),
  turn: starter,
});

export const freeLines = (lines: Lines): number[] => [...lines.keys()].filter((line) => !lines[line]);

/** How many sides of a box have been drawn. */
export const sideCount = (grid: Grid, lines: Lines, box: number): number =>
  grid.boxLines[box]!.filter((line) => lines[line]).length;

/** Draws a line for the player whose turn it is. Whoever completes a box claims it and goes again. */
export function drawLine(game: Game, line: number): Game {
  const lines = game.lines.with(line, true);
  const claimed = game.grid.lineBoxes[line]!.filter((box) => sideCount(game.grid, lines, box) === 4);
  return {
    grid: game.grid,
    lines,
    owners: game.owners.map((owner, box) => (claimed.includes(box) ? game.turn : owner)),
    turn: claimed.length ? game.turn : otherPlayer(game.turn),
    last: { line, player: game.turn },
  };
}

export const boxCount = (game: Game, player: Player): number => game.owners.filter((owner) => owner === player).length;

export const isFinished = (game: Game): boolean => game.owners.every(Boolean);

/** Who has the most boxes. */
export function leader(game: Game): Player | 'draw' {
  const difference = boxCount(game, 'blue') - boxCount(game, 'pink');
  if (!difference) return 'draw';
  return difference > 0 ? 'blue' : 'pink';
}
