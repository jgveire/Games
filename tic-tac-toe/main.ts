import { currentLanguage, translatePage } from '../shared/language.ts';
import '../shared/settings.ts';
import { isMuted, play, setMuted, unlockSound } from '../shared/sound.ts';
import type { Note } from '../shared/sound.ts';
import { load, save } from '../shared/storage.ts';
import { chooseMove, emptyBoard, freeCells, otherPlayer, winningLine } from './rules.ts';
import type { Board, Level, Player } from './rules.ts';
import { addResult, loadScore, resetScores } from './scores.ts';
import type { Mode } from './scores.ts';
import { TEXTS } from './texts.ts';

const THINKING_MS = 600;
const OPPONENT_KEY = 'tic-tac-toe.opponent';
const LEVEL_KEY = 'tic-tac-toe.level';

const SHAPES: Record<Player, string> = {
  x: '<path pathLength="1" d="M10 10 90 90"/><path pathLength="1" d="M90 10 10 90"/>',
  o: '<path pathLength="1" d="M50 8a42 42 0 1 1-.01 0"/>',
};

const SOUNDS = {
  x: [{ pitch: 520, at: 0, length: 0.12 }],
  o: [{ pitch: 390, at: 0, length: 0.12 }],
  win: [523, 659, 784, 1047].map((pitch, index) => ({ pitch, at: 0.15 + index * 0.11, length: 0.25 })),
  lose: [392, 330, 262].map((pitch, index) => ({ pitch, at: 0.15 + index * 0.16, length: 0.3 })),
  draw: [440, 440].map((pitch, index) => ({ pitch, at: 0.15 + index * 0.16, length: 0.2 })),
} satisfies Record<string, Note[]>;

const find = <T extends Element>(selector: string): T => document.querySelector<T>(selector)!;
const boardElement = find<HTMLElement>('#board');
const strike = find<SVGElement>('#strike');
const levels = find<HTMLFieldSetElement>('#levels');
const nextButton = find<HTMLButtonElement>('#next');
const resetButton = find<HTMLButtonElement>('#reset');
const muteButton = find<HTMLButtonElement>('#mute');

const language = currentLanguage();
const texts = TEXTS[language];

// Against the computer, you are always X.
let friend = load(OPPONENT_KEY) === 'friend';
let level = readLevel(load(LEVEL_KEY));
let board: Board = emptyBoard();
let starter: Player = 'x';
let turn: Player = starter;
let thinking: number | undefined;

function readLevel(text: string | null): Level {
  return text === 'easy' || text === 'hard' ? text : 'medium';
}

const mode = (): Mode => (friend ? 'friend' : level);
const isFinished = (): boolean => Boolean(winningLine(board)) || !freeCells(board).length;
const isComputerTurn = (): boolean => !friend && turn === 'o' && !isFinished();

const cells = Array.from({ length: 9 }, (_, index) => {
  const cell = document.createElement('button');
  cell.type = 'button';
  cell.addEventListener('click', () => {
    if (!board[index] && !isFinished() && !isComputerTurn()) makeMove(index);
  });
  return cell;
});
strike.before(...cells);

function startRound(): void {
  clearTimeout(thinking);
  board = emptyBoard();
  turn = starter;
  render();
  letComputerPlay();
}

function letComputerPlay(): void {
  if (!isComputerTurn()) return;
  thinking = window.setTimeout(() => makeMove(chooseMove(board, 'o', level)), THINKING_MS);
}

function makeMove(cell: number): void {
  board = board.with(cell, turn);
  play(SOUNDS[turn]);
  if (isFinished()) {
    const result = winningLine(board) ? turn : 'draw';
    addResult(mode(), result);
    if (result === 'draw') play(SOUNDS.draw);
    else play(!friend && result === 'o' ? SOUNDS.lose : SOUNDS.win);
  } else {
    turn = otherPlayer(turn);
  }
  render();
  letComputerPlay();
}

function statusText(): string {
  const name = turn.toUpperCase();
  if (winningLine(board)) {
    if (friend) return texts.wins(name);
    return turn === 'x' ? texts.youWin : texts.computerWins;
  }
  if (isFinished()) return texts.draw;
  if (friend) return texts.turn(name);
  return turn === 'x' ? texts.yourTurn : texts.computerTurn;
}

function render(): void {
  const line = winningLine(board);
  const finished = isFinished();

  cells.forEach((cell, index) => {
    const player = board[index];
    // Only draws a new X or O, so the others don't repeat their animation.
    if (cell.dataset.player !== (player ?? '')) {
      cell.dataset.player = player ?? '';
      cell.innerHTML = player ? `<svg viewBox="0 0 100 100" aria-hidden="true">${SHAPES[player]}</svg>` : '';
    }
    cell.className = `cell ${player ?? ''} ${line?.includes(index) ? 'winning' : ''}`;
    cell.ariaDisabled = String(Boolean(player) || finished || isComputerTurn());
    cell.ariaLabel = texts.cell(Math.floor(index / 3) + 1, (index % 3) + 1, player?.toUpperCase() ?? texts.empty);
  });

  boardElement.classList.toggle('finished', Boolean(line));
  strike.toggleAttribute('hidden', !line);
  if (line) drawStrike(line[0], line[2]);

  const status = find<HTMLElement>('#status');
  status.textContent = statusText();
  status.className = finished && !line ? '' : turn;
  nextButton.disabled = !finished;

  find('#level').textContent = friend ? '' : texts.labels[level];
  const score = loadScore(mode());
  find('#name-x').textContent = friend ? 'X' : texts.you;
  find('#name-o').textContent = friend ? 'O' : texts.labels.computer;
  find('#score-x').textContent = String(score.x);
  find('#score-o').textContent = String(score.o);
  find('#score-draw').textContent = String(score.draw);
}

/** Draws the line through the winning cells, a little past the middle of the outer two. */
function drawStrike(from: number, to: number): void {
  const middle = (cell: number) => ({ x: (cell % 3) * 100 + 50, y: Math.floor(cell / 3) * 100 + 50 });
  const start = middle(from);
  const end = middle(to);
  const extraX = Math.sign(end.x - start.x) * 35;
  const extraY = Math.sign(end.y - start.y) * 35;
  const line = find<SVGLineElement>('#strike line');
  line.setAttribute('x1', String(start.x - extraX));
  line.setAttribute('y1', String(start.y - extraY));
  line.setAttribute('x2', String(end.x + extraX));
  line.setAttribute('y2', String(end.y + extraY));
}

function showOptions(): void {
  for (const input of document.querySelectorAll<HTMLInputElement>('.choices input')) {
    input.checked = input.value === (input.name === 'level' ? level : friend ? 'friend' : 'computer');
  }
  levels.disabled = friend;
}

document.addEventListener('change', (event) => {
  const input = event.target as HTMLInputElement;
  if (input.name === 'level') {
    level = readLevel(input.value);
    save(LEVEL_KEY, level);
  } else {
    friend = input.value === 'friend';
    save(OPPONENT_KEY, input.value);
  }
  showOptions();
  starter = 'x';
  startRound();
});

nextButton.addEventListener('click', () => {
  starter = otherPlayer(starter);
  startRound();
});

// Scores can't be brought back, so resetting takes a second tap. Closing the dialog cancels it.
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
  resetScores();
  showReset('done');
  render();
});
find('#settings').addEventListener('close', () => showReset('start'));

muteButton.addEventListener('click', () => {
  setMuted(!isMuted());
  muteButton.ariaPressed = String(isMuted());
});

// Before the click that makes the move, so that move can be heard too.
for (const type of ['pointerup', 'keydown']) document.addEventListener(type, unlockSound);

translatePage(language, texts.labels);
document.title = texts.labels.title;
muteButton.ariaPressed = String(isMuted());
showOptions();
showReset('start');
startRound();
