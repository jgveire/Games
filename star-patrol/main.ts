import { setUpDialog } from '../shared/dialog.ts';
import { currentLanguage, translatePage } from '../shared/language.ts';
import '../shared/settings.ts';
import { isMuted, play, setMuted, unlockSound } from '../shared/sound.ts';
import type { Note } from '../shared/sound.ts';
import { Cockpit } from './cockpit.ts';
import { isMusicOn, playMusic, rewindMusic, setMusicOn } from './music.ts';
import { Picture } from './draw.ts';
import { LEVELS } from './levels.ts';
import type { PickupKind } from './levels.ts';
import { knowsHelp, loadDifficulty, loadResults, openLevel, saveDifficulty, saveKnowsHelp, saveResult } from './progress.ts';
import { getPreview, getScenery } from './scenery.ts';
import { createPickup, createShip } from './sprites.ts';
import { TEXTS } from './texts.ts';
import { LASER_SECONDS, MAX_POWER, MISSILE_SECONDS, WIDTH, World } from './world.ts';
import type { Difficulty, GameEvent } from './world.ts';

/** The ship moves a bit more than the finger, so the thumb can reach every corner. */
const DRAG_SPEED = 1.25;
/** Time for the explosions before the results appear. */
const LOST_DELAY_MS = 1300;
const WON_DELAY_MS = 2700;
const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];

const notes = (pitches: number[], gap: number, length: number, volume = 1): Note[] =>
  pitches.map((pitch, index) => ({ pitch, at: index * gap, length, volume }));
const boom = (pitch: number, length: number, volume: number, at = 0): Note => ({ pitch, at, length, volume, noise: true });

const BOOMS = {
  light: [boom(900, 0.25, 1)],
  medium: [boom(700, 0.4, 1.5)],
  ground: [boom(600, 0.4, 1.3)],
  tank: [boom(500, 0.7, 2.1), boom(1100, 0.25, 0.9)],
  heavy: [boom(450, 0.9, 2.5), boom(1200, 0.3, 1)],
  rock: [boom(520, 0.35, 1.5)],
};
const SOUNDS: Record<Exclude<GameEvent['type'], 'boom' | 'spark'>, Note[]> = {
  // Soft, because it is heard all the time.
  shot: notes([880], 0, 0.05, 0.12),
  charge: notes([196, 262, 349], 0.3, 0.32, 0.5),
  tankShot: [boom(480, 0.4, 1.7)],
  shell: [boom(380, 0.7, 2.6), boom(1500, 0.2, 1)],
  cannonDown: [0, 0.15, 0.3].map((at) => boom(600, 0.4, 2, at)).concat(boom(350, 1.3, 3.5, 0.4)),
  missile: [boom(1700, 0.3, 0.5)],
  // Long enough to become one sound while it is on.
  zap: [...notes([165], 0, 0.17, 0.5), boom(2600, 0.16, 0.16)],
  wave: [...notes([294], 0, 0.17, 0.3), ...notes([300], 0, 0.17, 0.3)],
  missileHit: [boom(800, 0.3, 1.1)],
  pickup: notes([523, 659, 784], 0.07, 0.15),
  shieldLost: notes([600, 300], 0.08, 0.2),
  hurt: [boom(700, 0.6, 2.5), ...notes([300, 200, 120], 0.1, 0.3)],
  warning: notes([440, 330, 440, 330, 440, 330], 0.32, 0.28),
  crack: [boom(3200, 0.25, 1.2), ...notes([1500, 1100], 0.05, 0.12, 0.4)],
  angry: [boom(350, 0.8, 2.5), ...notes([130, 98], 0.15, 0.4)],
  strike: [boom(500, 0.5, 2)],
  laser: [boom(1400, 1.2, 1), ...notes([196, 196, 196], 0.5, 0.6)],
  impact: [boom(420, 0.45, 2)],
  geyser: [boom(2400, 0.6, 1.3)],
  burst: [boom(3600, 0.2, 0.9), ...notes([1700, 1300], 0.04, 0.1, 0.3)],
  bossDown: [0, 0.2, 0.4, 0.6, 0.8].map((at) => boom(600, 0.4, 2, at)).concat(boom(350, 1.8, 4.5, 1)),
  lost: notes([392, 330, 262, 196], 0.18, 0.35),
  won: notes([523, 659, 784, 1047], 0.14, 0.3).map((note) => ({ ...note, at: note.at + 1.6 })),
};

const find = <T extends HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
const canvas = find<HTMLCanvasElement>('#field');
const panel = find('#panel');
const goButton = find<HTMLButtonElement>('#go');
const allLevelsButton = find<HTMLButtonElement>('#all-levels');
const pauseButton = find<HTMLButtonElement>('#pause');
const backLink = find<HTMLAnchorElement>('header a');
const helpButton = find<HTMLButtonElement>('#open-help');
const helpDialog = find<HTMLDialogElement>('#help');
const settingsButton = find<HTMLButtonElement>('#open-settings');
const message = find('#message');
const bossBar = find('#boss');
const difficultyChoices = find('#difficulty');
const musicChoices = find<HTMLFieldSetElement>('#music');

const language = currentLanguage();
const texts = TEXTS[language];
const picture = new Picture(canvas);
const cockpit = new Cockpit(texts, picture);
const keys = new Set<string>();

let difficulty = loadDifficulty();
let world = new World({ level: 0, difficulty });
let state: 'levels' | 'loading' | 'briefing' | 'playing' | 'paused' | 'ending' | 'lost' | 'won' = 'loading';
let lastTime = 0;
let frame = 0;
/** Counts the levels that were started, to notice that another one was started while loading. */
let starts = 0;
let pointer: number | undefined;
let pointerX = 0;
let pointerY = 0;
let dragX = 0;
let dragY = 0;
let shown = '';
let shownLives = -1;
let shownWeapon = '';
let messageTimer = 0;


function setTouch(touch: boolean): void {
  document.body.classList.toggle('touch', touch);
}

function resize(): void {
  picture.resize();
  world.resize(canvas.clientWidth, canvas.clientHeight);
  // Resizing wipes the canvas, so draw at once instead of in the next frame.
  picture.draw(world, 0);
  fitTitle();
  cockpit.layout();
  showCockpit();
}

// ---- Running ----

function run(time: number): void {
  // After a hiccup the game goes on where it was, instead of jumping ahead.
  const seconds = Math.min((time - lastTime) / 1000, 0.05);
  lastTime = time;
  if ((state === 'playing' || state === 'ending') && seconds > 0) {
    const pressed = (key: string): number => Number(keys.has(key));
    handle(world.step(seconds, {
      dragX, dragY,
      moveX: pressed('ArrowRight') - pressed('ArrowLeft'),
      moveY: pressed('ArrowDown') - pressed('ArrowUp'),
      fire: pointer !== undefined || keys.has('Space'),
    }));
    dragX = 0;
    dragY = 0;
  }
  picture.draw(world, seconds);
  showMusic();
  const goesOn = state === 'playing' || state === 'ending' || (state === 'lost' && picture.isBusy);
  frame = goesOn ? requestAnimationFrame(run) : 0;
}

/** Only while flying, and another song from the warning for the boss on. */
function showMusic(): void {
  playMusic(state !== 'playing' ? undefined : world.state === 'flying' ? 'mission' : 'boss');
}

function startRunning(): void {
  if (frame) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(run);
}

function handle(events: readonly GameEvent[]): void {
  for (const event of events) {
    if (event.type === 'boom') play(BOOMS[event.kind]);
    else if (event.type !== 'spark') play(SOUNDS[event.type]);
    if (event.type === 'warning') showMessage(texts.warning, 3, true);
    else if (event.type === 'lost' || event.type === 'won') finish(event.type);
  }
  picture.show(events, world);
  showStatus();
}

function startLevel(level: number, { power, hasDrones, hasBriefing = true }: { power?: number; hasDrones?: boolean; hasBriefing?: boolean } = {}): void {
  state = 'loading';
  const start = ++starts;
  showMusic();
  rewindMusic();
  panel.hidden = true;
  showMessage(texts.labels.loading);
  showStatus();
  // The browser has to show the message before the landscape is made.
  requestAnimationFrame(() => setTimeout(async () => {
    const { theme } = LEVELS[level]!;
    const scenery = await getScenery(theme);
    // The player went back while it was loading.
    if (state !== 'loading' || start !== starts) return;
    world = new World({ level, difficulty, ...(power && { power }), ...(hasDrones && { hasDrones }) });
    world.resize(canvas.clientWidth, canvas.clientHeight);
    picture.prepare(theme, scenery);
    if (hasBriefing) {
      // The level is ready behind it.
      picture.draw(world, 0);
      message.hidden = true;
      state = 'briefing';
      showPanel();
      return;
    }
    showMessage(`${texts.level(level + 1)}\n${texts.themes[theme]}`, 2);
    goOn();
    // The player may have left while it was loading.
    if (document.hidden) pause();
  }));
}

function goOn(): void {
  state = 'playing';
  letGo();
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
  showPanel();
}

function finish(result: 'lost' | 'won'): void {
  state = 'ending';
  const finished = world;
  const { level, score, stars } = finished;
  const isBest = result === 'won' && saveResult(difficulty, level, { score, stars });
  setTimeout(() => {
    // The player may have gone back already.
    if (state !== 'ending' || world !== finished) return;
    state = result;
    showPanel(isBest);
  }, result === 'won' ? WON_DELAY_MS : LOST_DELAY_MS);
}

// ---- Panels ----

function showLevels(): void {
  state = 'levels';
  letGo();
  clearTimeout(messageTimer);
  message.hidden = true;
  showPanel();
}

const starsHtml = (stars: number): string => [1, 2, 3].map((star) => `<span class="star${star <= stars ? ' on' : ''}">★</span>`).join('');

function showPanel(isBest = false): void {
  showMusic();
  const isLevels = state === 'levels';
  const isEnd = state === 'won' || state === 'lost';
  const isBriefing = state === 'briefing';
  const hasNext = world.level + 1 < LEVELS.length;
  const { theme, boss } = world.plan;
  panel.classList.toggle('briefing', isBriefing);
  const target = find('#target');
  target.hidden = !isBriefing;
  target.querySelector('canvas')?.remove();
  if (isBriefing) {
    target.prepend(picture.createBossPicture(world));
    target.querySelector('figcaption')!.textContent = texts.target(texts.bosses[boss]);
  }
  const isEnding = state === 'won' && !hasNext;
  find('#story').hidden = !isBriefing && !isEnding;
  find('#story p').textContent = isEnding ? texts.ending : texts.briefings[theme];
  find('#title').textContent = isBriefing ? texts.mission(world.level + 1, texts.themes[theme]) : state === 'paused' ? texts.paused : state === 'won' ? (hasNext ? texts.won : texts.wonAll) : state === 'lost' ? texts.lost : texts.labels.title;
  const stars = find('#stars');
  stars.hidden = state !== 'won';
  stars.innerHTML = starsHtml(world.stars);
  stars.ariaLabel = texts.stars(world.stars);
  find('#new-best').textContent = texts.newBest;
  find('#new-best').hidden = !isBest;
  find('#results').hidden = !isEnd;
  find('#final-score').textContent = String(world.score);
  find('#best').textContent = String(loadResults(difficulty)[world.level]!.score);
  find('#levels').hidden = !isLevels;
  goButton.hidden = isLevels || (state === 'won' && !hasNext);
  goButton.textContent = isBriefing ? texts.start : state === 'paused' ? texts.resume : state === 'won' ? texts.next : texts.again;
  allLevelsButton.hidden = isLevels;
  allLevelsButton.textContent = isEnding ? texts.close : texts.labels.levels;
  find('#quit').hidden = !isLevels;
  find('#content').hidden = state === 'paused';
  if (isLevels) updateLevels();
  showStatus();
  panel.hidden = false;
  fitTitle();
  find('#content').scrollTop = 0;
  if (!isLevels) (goButton.hidden ? allLevelsButton : goButton).focus({ preventScroll: true });
}

/** Makes a long title smaller so it stays on one line, unless it would get too small to read well. */
function fitTitle(): void {
  if (panel.hidden) return;
  const title = find('#title');
  title.style.fontSize = '';
  title.style.whiteSpace = 'nowrap';
  const { fontSize, paddingLeft } = getComputedStyle(title);
  const text = document.createRange();
  text.selectNodeContents(title);
  const space = title.clientWidth - 2 * parseFloat(paddingLeft);
  const { width } = text.getBoundingClientRect();
  title.style.whiteSpace = '';
  if (width > space) title.style.fontSize = `max(0.9rem, ${(parseFloat(fontSize) * space) / width - 0.1}px)`;
}

/** A button with a small picture of the landscape. */
async function createLevel(level: number): Promise<void> {
  const { theme } = LEVELS[level]!;
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = '<strong></strong><span></span><small></small>';
  button.prepend(await getPreview(theme, WIDTH * 0.75));
  button.querySelector('strong')!.textContent = `${level + 1}. ${texts.themes[theme]}`;
  button.addEventListener('click', () => startLevel(level));
  find('#levels').append(button);
}

/** Gets or paints everything in steps, so the loading screen can show how far it is. */
async function load(): Promise<void> {
  const loading = find('#loading');
  const progress = find('#progress');
  find('#loading-ship').append(createShip(MAX_POWER, 4).image);
  for (const kind of ['missiles', 'laser', 'wave'] as const) find(`#${kind}`).prepend(createPickup(kind, 3).image);
  const steps = [
    ...LEVELS.map((_, level) => () => createLevel(level)),
    showPickups,
    async () => {
      const { theme } = LEVELS[openLevel()]!;
      picture.prepare(theme, await getScenery(theme));
    },
  ];
  for (const [done, step] of steps.entries()) {
    const part = (done + 1) / (steps.length + 1);
    progress.ariaValueNow = String(Math.round(part * 100));
    (progress.firstElementChild as HTMLElement).style.transform = `scaleX(${part})`;
    // The browser has to show it before the next step starts.
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
    await step();
  }
  resize();
  const isFirstTime = !knowsHelp();
  if (isFirstTime) {
    // Only the explanation; the levels appear when it closes.
    state = 'levels';
    showStatus();
  } else {
    showLevels();
  }
  await loading.animate({ opacity: [1, 0] }, { duration: 250, fill: 'forwards' }).finished;
  loading.hidden = true;
  if (isFirstTime) openHelp();
}

/** The explanation shows the pick-ups as they look in the game. */
function showPickups(): void {
  document.querySelectorAll<HTMLElement>('[data-pickup]').forEach((item) => {
    const { image } = createPickup(item.dataset.pickup as PickupKind, 4);
    image.ariaHidden = 'true';
    item.prepend(image);
  });
}

function updateLevels(): void {
  const results = loadResults(difficulty);
  document.querySelectorAll<HTMLButtonElement>('#levels button').forEach((button, level) => {
    const { score, stars } = results[level]!;
    button.disabled = level > openLevel();
    button.title = button.disabled ? texts.locked : '';
    button.querySelector('span')!.innerHTML = starsHtml(stars);
    button.querySelector('small')!.textContent = score ? String(score) : '–';
    button.ariaLabel = [`${texts.level(level + 1)}, ${texts.themes[LEVELS[level]!.theme]}`,
      button.disabled ? texts.locked : `${texts.stars(stars)}, ${texts.labels.best} ${score}`].join('. ');
  });
}

function showMessage(text: string, seconds = 0, isWarning = false): void {
  clearTimeout(messageTimer);
  message.textContent = text;
  message.classList.toggle('warning', isWarning);
  message.hidden = false;
  if (seconds) messageTimer = window.setTimeout(() => (message.hidden = true), seconds * 1000);
}

/** One white ship for each life, in the shape of the ship without any extra firepower. */
function showLives(): void {
  if (world.lives === shownLives) return;
  shownLives = world.lives;
  const lives = find('#lives');
  lives.ariaLabel = texts.lives(world.lives);
  lives.replaceChildren(...Array.from({ length: world.lives }, () => createShip(1, 1.5).white));
}

/** How long the missiles or a laser last, as a bar that gets shorter. */
function showWeapon(): void {
  const times = { missiles: world.missileTime / MISSILE_SECONDS, laser: 0, wave: 0 };
  times[world.laserKind] = world.laserTime / LASER_SECONDS;
  const now = Object.values(times).map((part) => part.toFixed(3)).join();
  if (now === shownWeapon) return;
  shownWeapon = now;
  for (const [kind, part] of Object.entries(times)) {
    const weapon = find(`#${kind}`);
    weapon.hidden = !part;
    weapon.classList.toggle('ending', part <= 0.2);
    weapon.querySelector('i')!.style.transform = `scaleX(${part})`;
  }
}

/** While loading it stays as it was. */
function showCockpit(): void {
  if (state !== 'loading') cockpit.show(state === 'levels' ? undefined : world, difficulty);
}

function showStatus(): void {
  showWeapon();
  // The page only changes when something did, not in every frame.
  const { boss } = world;
  const now = [world.score, world.lives, world.power, world.hasShield, boss?.health, state].join();
  if (now === shown) return;
  shown = now;
  showCockpit();
  const isFlying = state === 'playing' || state === 'ending' || state === 'paused';
  find('#score').textContent = isFlying ? String(world.score) : '';
  find('#controls').hidden = !isFlying;
  showLives();
  const power = find('#power');
  power.ariaLabel = texts.firepower(world.power);
  power.innerHTML = Array.from({ length: MAX_POWER }, (_, step) => `<i${step < world.power ? ' class="on"' : ''}></i>`).join('');
  bossBar.hidden = !boss || !isFlying;
  if (boss) (bossBar.firstElementChild as HTMLElement).style.transform = `scaleX(${Math.max(0, boss.health / boss.maxHealth)})`;
  // While flying there is no time to read, so then the pause button has its place.
  helpButton.hidden = state !== 'levels';
  pauseButton.hidden = !isFlying || state === 'paused';
  pauseButton.disabled = state !== 'playing';
  settingsButton.hidden = state !== 'levels';
  backLink.ariaLabel = state === 'levels' ? texts.labels.back : texts.labels.levels;
}

// ---- Controls ----

function letGo(): void {
  pointer = undefined;
  dragX = 0;
  dragY = 0;
}

canvas.addEventListener('pointerdown', (event) => {
  if (pointer !== undefined || state !== 'playing') return;
  if (event.pointerType !== 'mouse') setTouch(true);
  pointer = event.pointerId;
  pointerX = event.clientX;
  pointerY = event.clientY;
  canvas.setPointerCapture(pointer);
});
canvas.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointer) return;
  const units = (WIDTH / canvas.clientWidth) * DRAG_SPEED;
  dragX += (event.clientX - pointerX) * units;
  dragY += (event.clientY - pointerY) * units;
  pointerX = event.clientX;
  pointerY = event.clientY;
});
for (const type of ['pointerup', 'pointercancel'] as const) {
  canvas.addEventListener(type, (event) => {
    if (event.pointerId === pointer) pointer = undefined;
  });
}
// Otherwise letting go presses the button of a dialog that opened under the finger.
canvas.addEventListener('touchend', (event) => event.preventDefault());
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('keydown', (event) => {
  if (state !== 'playing' || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Space' || ARROWS.includes(event.code)) {
    event.preventDefault();
    setTouch(false);
    keys.add(event.code);
  } else if (event.code === 'KeyP' || event.code === 'Escape') {
    pause();
  }
});
document.addEventListener('keyup', (event) => keys.delete(event.code));

goButton.addEventListener('click', () => {
  if (state === 'paused' || state === 'briefing') goOn();
  // Keeps the firepower and the drones when flying on.
  else if (state === 'won') startLevel(world.level + 1, { power: world.power, hasDrones: world.drones.length > 0 });
  else startLevel(world.level, { hasBriefing: false });
});
const openHelp = setUpDialog(helpDialog, helpButton);
helpDialog.addEventListener('close', () => {
  saveKnowsHelp();
  if (state === 'levels' && panel.hidden) showLevels();
});
allLevelsButton.addEventListener('click', showLevels);
// In a mission it goes to the levels, and from there to the menu.
backLink.addEventListener('click', (event) => {
  if (state === 'levels' || !find('#loading').hidden) return;
  event.preventDefault();
  showLevels();
});
pauseButton.addEventListener('click', pause);
find('#sound').addEventListener('change', (event) => {
  setMuted((event.target as HTMLInputElement).value === 'off');
  unlockSound();
  play(SOUNDS.pickup);
  musicChoices.disabled = isMuted();
});
musicChoices.addEventListener('change', (event) => setMusicOn((event.target as HTMLInputElement).value === 'on'));
difficultyChoices.addEventListener('change', (event) => {
  difficulty = (event.target as HTMLInputElement).value as Difficulty;
  saveDifficulty(difficulty);
  updateLevels();
  showCockpit();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});
window.addEventListener('blur', pause);
// Not the window's resize event: that can come before the page has its new size, or not at all while starting.
const sizes = new ResizeObserver(resize);
sizes.observe(canvas);
// The field keeps its size when only the sides get wider. With the border, because the padding changes when the cockpit opens.
sizes.observe(find('#left'), { box: 'border-box' });
// Before the click that starts the game, so its first sounds can be heard too.
for (const type of ['pointerup', 'keydown']) document.addEventListener(type, unlockSound);

translatePage(language, texts.labels);
document.title = texts.labels.title;
find<HTMLInputElement>(`#difficulty [value=${difficulty}]`).checked = true;
find<HTMLInputElement>(`#sound [value=${isMuted() ? 'off' : 'on'}]`).checked = true;
find<HTMLInputElement>(`#music [value=${isMusicOn() ? 'on' : 'off'}]`).checked = true;
// Without sound there is no music either.
musicChoices.disabled = isMuted();
setTouch(matchMedia('(pointer: coarse)').matches);
void load();
