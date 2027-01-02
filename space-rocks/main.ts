import { currentLanguage, translatePage } from '../shared/language.ts';
import { isMuted, play, setMuted, unlockSound } from '../shared/sound.ts';
import type { Note } from '../shared/sound.ts';
import { load, save } from '../shared/storage.ts';
import { Picture } from './draw.ts';
import { ROCKET } from './rocket.ts';
import { TEXTS } from './texts.ts';
import { World, themeOf } from './world.ts';
import type { GameEvent } from './world.ts';

const BEST_KEY = 'space-rocks.best';
/** Keeps a finger that is still aiming from starting the next game at once. */
const PANEL_DELAY_MS = 900;

const notes = (pitches: number[], gap: number, length: number, volume = 1): Note[] =>
  pitches.map((pitch, index) => ({ pitch, at: index * gap, length, volume }));

const ROCK_SOUNDS = { giant: [{ pitch: 300, at: 0, length: 0.9, volume: 2, noise: true }], large: notes([110, 80], 0.05, 0.25), medium: notes([160, 120], 0.05, 0.18), small: notes([240, 180], 0.04, 0.12) };
const SOUNDS: Record<Exclude<GameEvent['type'], 'rock'>, Note[]> = {
  // Soft, because it is heard all the time.
  shot: notes([700], 0, 0.05, 0.2),
  ufoShot: notes([300, 260], 0.05, 0.1, 0.6),
  ufo: notes([500, 400, 300, 200], 0.06, 0.15),
  booster: notes([523, 659, 784], 0.07, 0.15),
  chip: notes([900], 0, 0.04, 0.4),
  explosion: [{ pitch: 700, at: 0, length: 0.45, volume: 1.6, noise: true }],
  bombReady: notes([330, 440, 660], 0.08, 0.15, 0.7),
  bomb: notes([200, 150, 100, 70, 50], 0.07, 0.4),
  shieldLost: notes([600, 300], 0.08, 0.2),
  hit: notes([300, 200, 120], 0.1, 0.3),
  over: notes([392, 330, 262, 196], 0.18, 0.35),
  wave: notes([440, 587], 0.12, 0.18, 0.7),
};

const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const canvas = find<HTMLCanvasElement>('#space');
const panel = find('#panel');
const playButton = find<HTMLButtonElement>('#play');
const pauseButton = find<HTMLButtonElement>('#pause');
const muteButton = find<HTMLButtonElement>('#mute');
const bombButton = find<HTMLButtonElement>('#bomb');
const banner = find('#banner');

const language = currentLanguage();
const texts = TEXTS[language];
const picture = new Picture(canvas);
const keys = new Set<string>();

let world = new World();
let state: 'ready' | 'playing' | 'paused' | 'over' = 'ready';
let best = readBest();
let lastTime = 0;
let frame = 0;
let pointer: number | undefined;
let aim: number | undefined;
let shown = '';

function readBest(): number {
  const saved = Number(load(BEST_KEY));
  return Number.isSafeInteger(saved) && saved > 0 ? saved : 0;
}

/** Changes the explanation and makes the controls fit for a finger, or for a mouse and keyboard. */
function setTouch(touch: boolean): void {
  document.body.classList.toggle('touch', touch);
}

function resize(): void {
  picture.resize();
  world.resize(canvas.clientWidth, canvas.clientHeight);
  // Resizing wipes the canvas, so draw at once instead of in the next frame.
  picture.draw(world, 0);
}

function run(time: number): void {
  // After a hiccup the game goes on where it was, instead of jumping ahead.
  const seconds = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  if (state === 'playing') {
    const turn = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
    handle(world.step(seconds, { aim, turn, fire: pointer !== undefined || keys.has('Space') }));
  }
  picture.draw(world, seconds);
  frame = state === 'playing' || (state === 'over' && picture.isBusy) ? requestAnimationFrame(run) : 0;
}

function startRunning(): void {
  if (frame) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(run);
}

function handle(events: readonly GameEvent[]): void {
  for (const event of events) play(event.type === 'rock' ? ROCK_SOUNDS[event.size] : SOUNDS[event.type]);
  picture.show(events);
  if (events.some((event) => event.type === 'wave')) showBanner();
  if (world.isOver) finish();
  showStatus();
}

function showBanner(): void {
  const theme = texts.themes[themeOf(world.wave)];
  banner.textContent = texts.wave(world.wave) + (theme && `: ${theme}`);
  // Starts the animation again.
  banner.classList.remove('shown');
  void banner.offsetWidth;
  banner.classList.add('shown');
}

function startGame(): void {
  world = new World();
  world.resize(canvas.clientWidth, canvas.clientHeight);
  goOn();
}

function goOn(): void {
  state = 'playing';
  stopAiming();
  keys.clear();
  panel.hidden = true;
  // Otherwise the space bar would press the button again.
  (document.activeElement as HTMLElement | null)?.blur();
  showStatus();
  startRunning();
}

function pause(): void {
  if (state !== 'playing') return;
  state = 'paused';
  showStatus();
  showPanel();
}

function finish(): void {
  state = 'over';
  const isBest = world.score > best;
  if (isBest) {
    best = world.score;
    save(BEST_KEY, String(best));
  }
  setTimeout(() => showPanel(isBest), PANEL_DELAY_MS);
}

function showPanel(isBest = false): void {
  find('#panel-title').textContent = { ready: texts.labels.title, playing: '', paused: texts.paused, over: texts.over }[state];
  find('#new-best').textContent = texts.newBest;
  find('#new-best').hidden = !isBest;
  find('#results').hidden = state === 'ready' && !best;
  find('#final-score').textContent = String(world.score);
  find('#best').textContent = String(best);
  find('#help').hidden = state === 'over';
  find('#quit').hidden = state !== 'over';
  playButton.textContent = { ready: texts.start, playing: '', paused: texts.resume, over: texts.again }[state];
  panel.hidden = false;
  playButton.focus({ preventScroll: true });
}

function showStatus(): void {
  // The page only changes when something did, not in every frame.
  const now = [world.score, world.wave, world.lives, world.charge, state].join();
  if (now === shown) return;
  shown = now;
  find('#score').textContent = String(world.score);
  find('#wave').textContent = world.wave ? texts.wave(world.wave) : '';
  const lives = find('#lives');
  lives.ariaLabel = texts.lives(world.lives);
  lives.innerHTML = `<svg class="icon" viewBox="126 68 260 324"><path d="${ROCKET.hull}"/></svg>`.repeat(world.lives);
  bombButton.style.setProperty('--charge', String(world.charge));
  bombButton.disabled = !world.hasBomb || state !== 'playing';
  pauseButton.disabled = state !== 'playing';
}

function dropBomb(): void {
  if (state === 'playing') handle(world.useBomb());
}

// The ship points at the mouse, but away from a finger, because that would cover the target.
function aimFrom(event: PointerEvent): void {
  const side = event.pointerType === 'mouse' ? 1 : -1;
  const x = (event.clientX - canvas.clientWidth / 2) * side;
  const y = (event.clientY - canvas.clientHeight / 2) * side;
  if (Math.hypot(x, y) > 8) aim = Math.atan2(y, x);
}

function stopAiming(): void {
  pointer = undefined;
  aim = undefined;
}

canvas.addEventListener('pointerdown', (event) => {
  if (pointer !== undefined || event.button !== 0) return;
  setTouch(event.pointerType !== 'mouse');
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
  aimFrom(event);
});
canvas.addEventListener('pointermove', (event) => {
  // A mouse also aims without a button pressed.
  if (event.pointerId === pointer || (event.pointerType === 'mouse' && pointer === undefined)) aimFrom(event);
});
for (const type of ['pointerup', 'pointercancel'] as const) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId !== pointer) return;
    if (event.pointerType === 'mouse') pointer = undefined;
    else stopAiming();
  });
}
canvas.addEventListener('contextmenu', (event) => event.preventDefault());
// Not pointerdown: that doesn't come for a second button while the first is held.
canvas.addEventListener('mousedown', (event) => {
  if (event.button === 2) dropBomb();
});

document.addEventListener('keydown', (event) => {
  if (state !== 'playing' || event.ctrlKey || event.altKey || event.metaKey) return;
  if (['ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
    setTouch(false);
    // The keyboard takes over from the mouse until that moves again.
    if (event.code !== 'Space') aim = undefined;
    keys.add(event.code);
  } else if (event.code === 'KeyB' && !event.repeat) {
    dropBomb();
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    pause();
  }
});
document.addEventListener('keyup', (event) => keys.delete(event.code));

playButton.addEventListener('click', () => (state === 'paused' ? goOn() : startGame()));
pauseButton.addEventListener('click', pause);
bombButton.addEventListener('click', () => {
  dropBomb();
  bombButton.blur();
});
muteButton.addEventListener('click', () => {
  setMuted(!isMuted());
  muteButton.ariaPressed = String(isMuted());
  muteButton.blur();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('blur', pause);
// Not the window's resize event: that can come before the page has its new size, or not at all while starting.
new ResizeObserver(resize).observe(canvas);
// Before the click that starts the game, so its first sounds can be heard too.
for (const type of ['pointerup', 'keydown']) document.addEventListener(type, unlockSound);

translatePage(language, texts.labels);
document.title = texts.labels.title;
muteButton.ariaPressed = String(isMuted());
setTouch(matchMedia('(pointer: coarse)').matches);
resize();
showStatus();
showPanel();
