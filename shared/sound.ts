// Short generated tones, so there are no sound files to download. Muting applies to all games.

import { load, save } from './storage.ts';

export interface Note {
  /** Pitch in hertz. */
  pitch: number;
  /** Start and length in seconds. */
  at: number;
  length: number;
  /** Compared to the other sounds: 1 unless given. */
  volume?: number;
}

const KEY = 'games.muted';
const VOLUME = 0.15;

let muted = load(KEY) === 'yes';
let context: AudioContext | undefined;

export const isMuted = (): boolean => muted;

export function setMuted(value: boolean): void {
  muted = value;
  save(KEY, value ? 'yes' : 'no');
}

/** Browsers only allow sound after a tap, so call this from a tap before the first sound. */
export function unlockSound(): void {
  if (muted || !('AudioContext' in window)) return;
  context ??= new AudioContext();
  // Also needed after the phone paused the sound, e.g. for a call.
  if (context.state !== 'running') context.resume().catch(() => { /* No sound; the game goes on. */ });
}

export function play(notes: readonly Note[]): void {
  if (muted || context?.state !== 'running') return;
  for (const { pitch, at, length, volume = 1 } of notes) {
    const start = context.currentTime + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'triangle';
    oscillator.frequency.value = pitch;
    // Fades in and out, because an abrupt start or stop clicks.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(VOLUME * volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start);
    oscillator.stop(start + length);
  }
}
