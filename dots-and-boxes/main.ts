import { currentLanguage, translatePage } from '../shared/language.ts';
import '../shared/press.ts';
import '../shared/settings.ts';
import { isMuted, play, setMuted, unlockSound } from '../shared/sound.ts';
import type { Note } from '../shared/sound.ts';
import { load, save } from '../shared/storage.ts';
import { chooseLine } from './computer.ts';
import type { Level } from './computer.ts';
import { boxCount, createGrid, drawLine, freeLines, isFinished, leader, newGame, otherPlayer } from './rules.ts';
import type { Player } from './rules.ts';
import { addResult, loadTotals, resetTotals } from './scores.ts';
import type { Mode } from './scores.ts';
import { TEXTS } from './texts.ts';

const THINKING_MS = 650;
/** Shorter while the computer takes one box after the other. */
const NEXT_BOX_MS = 350;
/** Leaves time to see the last box before the dialog covers the board. */
const OVER_MS = 900;
/** How far from a line a finger can be, in boxes. */
const REACH = 0.75;
/** The space around the board, in boxes. */
const MARGIN = 0.3;

const OPPONENT_KEY = 'dots-and-boxes.opponent';
const LEVEL_KEY = 'dots-and-boxes.level';
const SIZE_KEY = 'dots-and-boxes.size';

/** The sizes in the settings, in boxes. */
const GRIDS = { '3x3': createGrid(3, 3), '5x5': createGrid(5, 5), '6x8': createGrid(6, 8) };
type Size = keyof typeof GRIDS;

const notes = (pitches: number[], gap: number, length: number): Note[] =>
  pitches.map((pitch, index) => ({ pitch, at: index * gap, length }));
const SOUNDS = {
  blue: notes([440], 0, 0.08),
  pink: notes([350], 0, 0.08),
  blueBox: notes([523, 784], 0.07, 0.14),
  pinkBox: notes([392, 587], 0.07, 0.14),
  win: notes([523, 659, 784, 1047], 0.11, 0.25),
  lose: notes([392, 330, 262], 0.16, 0.3),
  draw: notes([440, 440], 0.16, 0.2),
};

const find = <T extends Element>(selector: string): T => document.querySelector<T>(selector)!;
const boardElement = find<SVGSVGElement>('#board');
const settingsDialog = find<HTMLDialogElement>('#settings');
const overDialog = find<HTMLDialogElement>('#over');
const levels = find<HTMLFieldSetElement>('#levels');
const resetButton = find<HTMLButtonElement>('#reset');
const muteButton = find<HTMLButtonElement>('#mute');

const language = currentLanguage();
const texts = TEXTS[language];

// Against the computer, you are always blue.
let friend = load(OPPONENT_KEY) === 'friend';
let level = readLevel(load(LEVEL_KEY));
let size = readSize(load(SIZE_KEY));
let starter: Player = 'blue';
let game = newGame(GRIDS[size], starter);
/** The line under the finger, or chosen with the keys. It isn't drawn yet. */
let chosen: number | undefined;
let pointer: number | undefined;
/** The next move of the computer, or the dialog at the end. */
let timer: number | undefined;

function readLevel(text: string | null): Level {
  return text === 'easy' || text === 'hard' ? text : 'medium';
}

function readSize(text: string | null): Size {
  return text === '3x3' || text === '6x8' ? text : '5x5';
}

const mode = (): Mode => (friend ? 'friend' : level);
const canPlay = (): boolean => !isFinished(game) && (friend || game.turn === 'blue');
const playerName = (player: Player): string =>
  friend ? texts[player] : player === 'blue' ? texts.you : texts.labels.computer;

function create<T extends keyof SVGElementTagNameMap>(tag: T, attributes: Record<string, number>): SVGElementTagNameMap[T] {
  const element = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

let boxElements: SVGElement[] = [];
let lineElements: SVGElement[] = [];

/** Puts an empty board of the chosen size on the page. */
function buildBoard(): void {
  const { columns, rows, lines, boxLines } = GRIDS[size];
  boxElements = boxLines.map((_, box) =>
    create('rect', { x: box % columns, y: Math.floor(box / columns), width: 1, height: 1 }));
  lineElements = lines.map((line) => create('line', { ...line }));
  const dots = Array.from({ length: (columns + 1) * (rows + 1) }, (_, dot) =>
    create('circle', { cx: dot % (columns + 1), cy: Math.floor(dot / (columns + 1)), r: 0.1 }));
  const width = columns + 2 * MARGIN;
  const height = rows + 2 * MARGIN;
  boardElement.setAttribute('viewBox', [-MARGIN, -MARGIN, width, height].join(' '));
  boardElement.style.setProperty('--shape', String(width / height));
  boardElement.replaceChildren(...boxElements, ...lineElements, ...dots);
}

function startGame(): void {
  clearTimeout(timer);
  game = newGame(GRIDS[size], starter);
  stopChoosing();
  render();
  letComputerPlay(THINKING_MS);
}

function letComputerPlay(delay: number): void {
  if (isFinished(game) || canPlay()) return;
  timer = window.setTimeout(() => makeMove(chooseLine(game.grid, game.lines, level)), delay);
}

function makeMove(line: number): void {
  const player = game.turn;
  const before = boxCount(game, player);
  game = drawLine(game, line);
  const claimed = boxCount(game, player) > before;
  play(SOUNDS[claimed ? `${player}Box` as const : player]);
  chosen = undefined;
  render();
  if (isFinished(game)) finish();
  else letComputerPlay(claimed ? NEXT_BOX_MS : THINKING_MS);
}

function finish(): void {
  const winner = leader(game);
  addResult(mode(), winner);
  timer = window.setTimeout(() => {
    play(winner === 'draw' ? SOUNDS.draw : !friend && winner === 'pink' ? SOUNDS.lose : SOUNDS.win);
    showResult();
  }, OVER_MS);
}

function resultText(): string {
  const winner = leader(game);
  if (winner === 'draw') return texts.draw;
  if (friend) return texts.wins(playerName(winner));
  return winner === 'blue' ? texts.youWin : texts.computerWins;
}

function statusText(): string {
  if (isFinished(game)) return resultText();
  if (friend) return texts.turn(playerName(game.turn));
  return game.turn === 'blue' ? texts.yourTurn : texts.computerTurn;
}

function showResult(): void {
  const totals = loadTotals(mode());
  find('#result').textContent = resultText();
  find('#level').textContent = friend ? texts.labels.friend : texts.labels[level];
  for (const player of ['blue', 'pink'] as const) {
    find(`#final-${player}`).textContent = String(boxCount(game, player));
    find(`#total-${player}`).textContent = String(totals[player]);
  }
  find('#total-draw').textContent = String(totals.draw);
  overDialog.showModal();
}

function render(): void {
  const finished = isFinished(game);
  boxElements.forEach((element, box) => element.setAttribute('class', game.owners[box] ?? ''));
  lineElements.forEach((element, line) => {
    const last = game.last?.line === line ? `last ${game.last.player}` : '';
    element.setAttribute('class', game.lines[line] ? `drawn ${last}` : line === chosen ? `chosen ${game.turn}` : '');
  });
  boardElement.classList.toggle('waiting', !canPlay());

  const winner = leader(game);
  const highlighted = finished ? winner : game.turn;
  const status = find('#status');
  if (status.textContent !== statusText()) status.textContent = statusText();
  status.setAttribute('class', highlighted);
  for (const player of ['blue', 'pink'] as const) {
    for (const name of document.querySelectorAll(`.name-${player}`)) name.textContent = playerName(player);
    find(`#boxes-${player}`).textContent = String(boxCount(game, player));
    find(`#score .${player}`).classList.toggle('active', highlighted === player);
  }
}

function choose(line: number | undefined): void {
  if (line === chosen) return;
  chosen = line;
  render();
}

function stopChoosing(): void {
  pointer = undefined;
  choose(undefined);
}

/** The free line nearest to the finger; none when the finger has left the board. */
function lineAt(event: PointerEvent): number | undefined {
  const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(boardElement.getScreenCTM()!.inverse());
  const isOutside = (value: number, size: number): boolean => value < -MARGIN || value > size + MARGIN;
  if (isOutside(point.x, game.grid.columns) || isOutside(point.y, game.grid.rows)) return undefined;

  let nearest: number | undefined;
  let shortest = REACH;
  for (const line of freeLines(game.lines)) {
    const { x1, y1, x2, y2 } = game.grid.lines[line]!;
    const distance = Math.hypot(Math.max(x1 - point.x, 0, point.x - x2), Math.max(y1 - point.y, 0, point.y - y2));
    if (distance < shortest) {
      shortest = distance;
      nearest = line;
    }
  }
  return nearest;
}

// The line under the finger lights up; sliding chooses another one and letting go draws it.
boardElement.addEventListener('pointerdown', (event) => {
  if (pointer !== undefined || !canPlay() || event.button !== 0) return;
  pointer = event.pointerId;
  boardElement.setPointerCapture(pointer);
  choose(lineAt(event));
});
boardElement.addEventListener('pointermove', (event) => {
  if (event.pointerId === pointer) choose(lineAt(event));
});
boardElement.addEventListener('pointerup', (event) => {
  if (event.pointerId !== pointer) return;
  const line = lineAt(event);
  stopChoosing();
  if (line !== undefined) makeMove(line);
});
boardElement.addEventListener('pointercancel', (event) => {
  if (event.pointerId === pointer) stopChoosing();
});
boardElement.addEventListener('contextmenu', (event) => event.preventDefault());
// Keeps the focus ring for the keyboard: a tap on the board doesn't need the focus.
boardElement.addEventListener('mousedown', (event) => event.preventDefault());

const DIRECTIONS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** The nearest free line in a direction, preferably straight ahead. */
function nextLine(from: number, [right, down]: readonly [number, number]): number {
  const middle = (line: number): { x: number; y: number } => {
    const { x1, y1, x2, y2 } = game.grid.lines[line]!;
    return { x: (x1 + x2) / 2, y: (y1 + y2) / 2 };
  };
  const start = middle(from);
  let nearest = from;
  let shortest = Infinity;
  for (const line of freeLines(game.lines)) {
    const x = middle(line).x - start.x;
    const y = middle(line).y - start.y;
    const ahead = x * right + y * down;
    const aside = Math.abs(x * down) + Math.abs(y * right);
    if (ahead > 0 && ahead + 2 * aside < shortest) {
      shortest = ahead + 2 * aside;
      nearest = line;
    }
  }
  return nearest;
}

boardElement.addEventListener('keydown', (event) => {
  const direction = DIRECTIONS[event.key];
  const draws = event.key === 'Enter' || event.key === ' ';
  if (!direction && !draws) return;
  event.preventDefault();
  if (!canPlay() || pointer !== undefined) return;
  if (direction) choose(chosen === undefined ? firstChoice() : nextLine(chosen, direction));
  else if (chosen !== undefined && !event.repeat) makeMove(chosen);
});

/** The keys go on from the last line that was drawn. */
function firstChoice(): number {
  const free = freeLines(game.lines);
  const last = game.last?.line ?? 0;
  return free.find((line) => line >= last) ?? free[0]!;
}

function showOptions(): void {
  for (const input of document.querySelectorAll<HTMLInputElement>('.choices input')) {
    input.checked = [friend ? 'friend' : 'computer', level, size].includes(input.value);
  }
  levels.disabled = friend;
}

document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name === 'level') {
    level = readLevel(input.value);
    save(LEVEL_KEY, level);
  } else if (input.name === 'size') {
    size = readSize(input.value);
    save(SIZE_KEY, size);
    buildBoard();
  } else {
    friend = input.value === 'friend';
    save(OPPONENT_KEY, input.value);
  }
  showOptions();
  starter = 'blue';
  startGame();
});

// Also after the Escape key or the back gesture, because the board is full.
overDialog.addEventListener('close', () => {
  starter = otherPlayer(starter);
  startGame();
});

// Totals can't be brought back, so resetting takes a second tap. Closing the dialog cancels it.
function showReset(state: 'start' | 'confirm' | 'done'): void {
  resetButton.textContent = { start: texts.reset, confirm: texts.resetConfirm, done: texts.resetDone }[state];
  resetButton.classList.toggle('confirm', state === 'confirm');
  resetButton.disabled = state === 'done';
}

resetButton.addEventListener('click', (event) => {
  if (event.detail > 1) return; // An accidental double tap doesn't confirm.
  if (!resetButton.classList.contains('confirm')) {
    showReset('confirm');
    return;
  }
  resetTotals();
  showReset('done');
});
settingsDialog.addEventListener('close', () => showReset('start'));

muteButton.addEventListener('click', () => {
  setMuted(!isMuted());
  muteButton.ariaPressed = String(isMuted());
});

// Before the line is drawn, so that line can be heard too.
for (const type of ['pointerup', 'keydown']) document.addEventListener(type, unlockSound, { capture: true });

translatePage(language, texts.labels);
document.title = texts.labels.title;
muteButton.ariaPressed = String(isMuted());
showOptions();
showReset('start');
buildBoard();
startGame();
