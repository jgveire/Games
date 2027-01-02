// The computer player.
//
// A line is safe when it gives no box away. Once the safe lines are gone, the rest of the board consists of
// chains: boxes with two open sides each, which all fall one after the other when somebody opens the chain.
// Good players don't take a whole chain. They leave its last two boxes (four in a closed loop), so the
// other player takes those and then has to open the next chain.

import { freeLines, sideCount } from './rules.ts';
import type { Grid, Lines } from './rules.ts';

export type Level = 'easy' | 'medium' | 'hard';

/** How often each level draws just any line. */
const MISTAKE_CHANCE: Record<Level, number> = { easy: 0.4, medium: 0.05, hard: 0 };
/** With more safe lines than this, looking ahead takes too long, and matters little. */
const MAX_SAFE_LINES = 8;

interface Chain {
  boxes: number[];
  /** All open lines of the boxes, in order: from one end to the other. */
  lines: number[];
  isLoop: boolean;
}

const openLines = (grid: Grid, lines: Lines, box: number): number[] => grid.boxLines[box]!.filter((line) => !lines[line]);

const takingLines = (grid: Grid, lines: Lines): number[] =>
  freeLines(lines).filter((line) => grid.lineBoxes[line]!.some((box) => sideCount(grid, lines, box) === 3));

export const safeLines = (grid: Grid, lines: Lines): number[] =>
  freeLines(lines).filter((line) => grid.lineBoxes[line]!.every((box) => sideCount(grid, lines, box) < 2));

/** Follows the chain that leaves a box through an open line, as long as the next box has one other way out. */
function follow(grid: Grid, lines: Lines, from: number, through: number): Chain {
  const boxes = [from];
  const passed = [through];
  for (;;) {
    const line = passed.at(-1)!;
    const next = grid.lineBoxes[line]!.find((box) => box !== boxes.at(-1));
    if (next === from) return { boxes, lines: passed, isLoop: true };
    if (next === undefined || sideCount(grid, lines, next) < 2) return { boxes, lines: passed, isLoop: false };
    boxes.push(next);
    const exit = openLines(grid, lines, next).find((open) => open !== line);
    if (exit === undefined) return { boxes, lines: passed, isLoop: false };
    passed.push(exit);
  }
}

/** The chains that nobody has opened yet. */
export function closedChains(grid: Grid, lines: Lines): Chain[] {
  const seen = new Set<number>();
  const chains: Chain[] = [];
  for (const box of grid.boxLines.keys()) {
    if (seen.has(box) || sideCount(grid, lines, box) !== 2) continue;
    const [back, forward] = openLines(grid, lines, box) as [number, number];
    let chain = follow(grid, lines, box, forward);
    if (!chain.isLoop) {
      const before = follow(grid, lines, box, back);
      chain = {
        boxes: [...before.boxes.slice(1).reverse(), ...chain.boxes],
        lines: [...before.lines.reverse(), ...chain.lines],
        isLoop: false,
      };
    }
    chain.boxes.forEach((member) => seen.add(member));
    chains.push(chain);
  }
  return chains;
}

/** Takes every box that can be taken, one after the other. */
function takeAll(grid: Grid, lines: Lines): { lines: Lines; count: number } {
  const result = [...lines];
  let count = 0;
  for (;;) {
    const line = takingLines(grid, result)[0];
    if (line === undefined) return { lines: result, count };
    result[line] = true;
    count += grid.lineBoxes[line]!.filter((box) => sideCount(grid, result, box) === 4).length;
  }
}

/** In chains of the same kind, opening the shortest is best. */
function shortestChains(grid: Grid, lines: Lines): Chain[] {
  const chains = closedChains(grid, lines).sort((a, b) => a.boxes.length - b.boxes.length);
  return [chains.find((chain) => !chain.isLoop), chains.find((chain) => chain.isLoop)].filter((chain) => chain !== undefined);
}

/** The line that opens a chain. Drawn in the middle of two boxes, it can't be answered by leaving both. */
const openingLine = (chain: Chain): number => chain.lines[chain.boxes.length === 2 ? 1 : 0]!;

type Values = Map<string, number>;

/** How many more boxes than the other the player gets who opens this chain. */
function openingValue(grid: Grid, lines: Lines, chain: Chain, values: Values): number {
  const after = takeAll(grid, lines.with(openingLine(chain), true));
  const next = value(grid, after.lines, values);
  const takingAll = after.count + next;
  if (chain.boxes.length < 3) return -takingAll;
  const left = chain.isLoop ? 4 : 2;
  return -Math.max(takingAll, after.count - 2 * left - next);
}

/** How many more boxes than the other the player gets whose turn it is, when there is no box to take. */
function value(grid: Grid, lines: Lines, values: Values): number {
  const key = lines.map(Number).join('');
  let result = values.get(key);
  if (result === undefined) {
    const safe = safeLines(grid, lines);
    const options = safe.length
      ? safe.map((line) => -value(grid, lines.with(line, true), values))
      : shortestChains(grid, lines).map((chain) => openingValue(grid, lines, chain, values));
    result = options.length ? Math.max(...options) : 0;
    values.set(key, result);
  }
  return result;
}

/** All options with the highest score. */
function best<T>(options: readonly T[], score: (option: T) => number): T[] {
  const scores = options.map(score);
  const highest = Math.max(...scores);
  return options.filter((_, index) => scores[index] === highest);
}

/** The opened chains, each from the box that can be taken now. */
function openedChains(grid: Grid, lines: Lines): Chain[] {
  const seen = new Set<number>();
  const chains: Chain[] = [];
  for (const box of grid.boxLines.keys()) {
    if (seen.has(box) || sideCount(grid, lines, box) !== 3) continue;
    const chain = follow(grid, lines, box, openLines(grid, lines, box)[0]!);
    chain.boxes.forEach((member) => seen.add(member));
    chains.push(chain);
  }
  return chains;
}

/** Takes a box, or leaves the last ones of a chain when that forces the other player to open the next. */
function takeOrLeave(grid: Grid, lines: Lines): number {
  // Open at both ends, as an opened loop is: there is one line less than usual.
  const isOpenAtBothEnds = (chain: Chain): boolean => chain.lines.length < chain.boxes.length;
  const canLeave = (chain: Chain): boolean => chain.boxes.length >= (isOpenAtBothEnds(chain) ? 4 : 2);

  const chains = openedChains(grid, lines);
  // Kept for last, so its end can still be left.
  const kept = chains.find((chain) => canLeave(chain) && !isOpenAtBothEnds(chain)) ?? chains.find(canLeave) ?? chains[0]!;
  const other = chains.find((chain) => chain !== kept);
  if (other) return other.lines[0]!;

  const left = isOpenAtBothEnds(kept) ? 4 : 2;
  if (kept.boxes.length === left && canLeave(kept)) {
    const after = takeAll(grid, lines);
    // Either way the same board remains. The question is who has to go on from there.
    if (safeLines(grid, after.lines).length <= MAX_SAFE_LINES
      && value(grid, after.lines, new Map()) < -after.count) {
      return kept.lines[1]!;
    }
  }
  return kept.lines[0]!;
}

/** The line that the computer draws. There must be a free line. */
export function chooseLine(grid: Grid, lines: Lines, level: Level, random: () => number = Math.random): number {
  const pick = <T>(options: readonly T[]): T => options[Math.floor(random() * options.length)]!;

  if (random() < MISTAKE_CHANCE[level]) return pick(freeLines(lines));

  const taking = takingLines(grid, lines);
  if (taking.length) return level === 'hard' ? takeOrLeave(grid, lines) : pick(taking);

  const safe = safeLines(grid, lines);
  if (level === 'hard' && safe.length <= MAX_SAFE_LINES) {
    const values: Values = new Map();
    return safe.length
      ? pick(best(safe, (line) => -value(grid, lines.with(line, true), values)))
      : openingLine(pick(best(shortestChains(grid, lines), (chain) => openingValue(grid, lines, chain, values))));
  }
  if (safe.length) return pick(safe);
  return pick(pick(best(closedChains(grid, lines), (chain) => -chain.boxes.length)).lines);
}
