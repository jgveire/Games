// Plays the background music, just ahead of time, so a slow frame can't be heard.

import { getAudio, getNoise } from '../shared/sound.ts';
import { load, save } from '../shared/storage.ts';
import { SONGS, pitchOf } from './songs.ts';
import type { Song, SongName } from './songs.ts';

const KEY = 'star-patrol.music';
/** Low: on average softer than the smallest explosion, and far below the warning and the pick-ups. */
const VOLUME = 0.08;
const AHEAD_SECONDS = 0.25;
const CHECK_MS = 60;
const FADE_SECONDS = 0.6;
const STEPS = 16;

let isOn = load(KEY) !== 'off';
let playing: SongName | undefined;
let output: GainNode | undefined;
let timer = 0;
/** When the next step starts. */
let next = 0;
/** Where each song is, to go on there after a pause. */
let steps: Record<SongName, number> = { mission: 0, boss: 0 };

export const isMusicOn = (): boolean => isOn;

export function setMusicOn(value: boolean): void {
  isOn = value;
  save(KEY, value ? 'on' : 'off');
}

/** The next time both songs start at the beginning. */
export function rewindMusic(): void {
  steps = { mission: 0, boss: 0 };
}

/** Changes to this song, or to silence. May be called again and again. */
export function playMusic(name: SongName | undefined): void {
  const song = isOn ? name : undefined;
  if (song === playing) return;
  playing = song;
  fadeOut();
  clearInterval(timer);
  if (!song) return;
  timer = window.setInterval(plan, CHECK_MS);
  plan();
}

function fadeOut(): void {
  const old = output;
  output = undefined;
  if (!old) return;
  const now = old.context.currentTime;
  old.gain.setValueAtTime(old.gain.value, now);
  old.gain.linearRampToValueAtTime(0, now + FADE_SECONDS);
  setTimeout(() => old.disconnect(), FADE_SECONDS * 1000 + 100);
}

function plan(): void {
  const audio = getAudio();
  // Not yet allowed, or interrupted by a call.
  if (!audio || !playing) return;
  const song = SONGS[playing];
  if (!output) {
    output = new GainNode(audio, { gain: song.volume * VOLUME });
    output.connect(audio.destination);
    next = 0;
  }
  next = Math.max(next, audio.currentTime + 0.05);
  while (next < audio.currentTime + AHEAD_SECONDS) {
    playStep(audio, output, song, steps[playing]++, next);
    next += 60 / song.speed / 4;
  }
}

function playStep(audio: AudioContext, to: AudioNode, song: Song, step: number, at: number): void {
  const bar = Math.floor(step / STEPS) % song.chords.length;
  const place = step % STEPS;
  const length = 60 / song.speed / 4;
  const [bass, ...chord] = song.chords[bar]!.split(' ').map(pitchOf);
  const tone = (pitch: number, wave: OscillatorType, volume: number, seconds: number, brightness: number, attack = 0.008, detune = 0): void => {
    const source = new OscillatorNode(audio, { type: wave, frequency: pitch, detune });
    const gain = new GainNode(audio, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + attack);
    gain.gain.setValueAtTime(volume, at + Math.max(attack, seconds * 0.6));
    gain.gain.linearRampToValueAtTime(0, at + seconds + 0.06);
    source.connect(new BiquadFilterNode(audio, { frequency: brightness })).connect(gain).connect(to);
    source.start(at);
    source.stop(at + seconds + 0.08);
  };

  // Each note twice, a little out of tune, which sounds fuller.
  if (!place) for (const pitch of chord) for (const detune of [-6, 6]) tone(pitch, 'sawtooth', song.pad / 2, length * 15.5, 900, 0.25, detune);
  if (song.bass.steps[place] !== '.') tone(bass!, song.bass.wave, song.bass.volume, song.bass.length, 480);
  const which = song.broken.steps[place]!;
  if (which !== '.') tone(chord[Number(which) - 1]! * 2, song.broken.wave, song.broken.volume, length * 0.8, 3200);
  if (song.melody && place % 2 === 0) {
    const notes = song.melody.bars[bar]!.split(' ');
    const index = place / 2;
    if (notes[index] !== '-') {
      let count = 1;
      while (notes[index + count] === '-') count++;
      tone(pitchOf(notes[index]!), song.melody.wave, song.melody.volume, length * 2 * count * 0.92, 2400, 0.02);
    }
  }
  if (song.drums.kick[place] === 'x') playKick(audio, to, at);
  if (song.drums.snare[place] === 'x') playRattle(audio, to, at, 'bandpass', 1900, 0.17, 0.14);
  if (song.drums.hat[place] === 'x') playRattle(audio, to, at, 'highpass', 7500, 0.05, 0.04);
}

/** A low tone that falls quickly. */
function playKick(audio: AudioContext, to: AudioNode, at: number): void {
  const source = new OscillatorNode(audio);
  source.frequency.setValueAtTime(130, at);
  source.frequency.exponentialRampToValueAtTime(42, at + 0.11);
  const gain = new GainNode(audio);
  gain.gain.setValueAtTime(0.34, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
  source.connect(gain).connect(to);
  source.start(at);
  source.stop(at + 0.21);
}

function playRattle(audio: AudioContext, to: AudioNode, at: number, type: BiquadFilterType, frequency: number, volume: number, seconds: number): void {
  const source = new AudioBufferSourceNode(audio, { buffer: getNoise(audio) });
  const gain = new GainNode(audio);
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
  source.connect(new BiquadFilterNode(audio, { type, frequency })).connect(gain).connect(to);
  source.start(at, Math.random());
  source.stop(at + seconds + 0.02);
}
