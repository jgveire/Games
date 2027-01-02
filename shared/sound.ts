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
  /** A rumble instead of a tone, for explosions; the pitch says how bright it is. */
  noise?: boolean;
}

const KEY = 'games.muted';
const VOLUME = 0.15;

let muted = load(KEY) === 'yes';
let context: AudioContext | undefined;
let noiseBuffer: AudioBuffer | undefined;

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

/** For music, which has to be planned ahead. Undefined while muted or not yet allowed. */
export const getAudio = (): AudioContext | undefined => (muted || context?.state !== 'running' ? undefined : context);

/** Two seconds of it. */
export function getNoise(context: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    noiseBuffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  }
  return noiseBuffer;
}

interface Sound { source: AudioScheduledSourceNode; output: AudioNode }

function createNoise(context: AudioContext, pitch: number): Sound {
  const source = new AudioBufferSourceNode(context, { buffer: getNoise(context), loop: true });
  return { source, output: source.connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: pitch })) };
}

function createTone(context: AudioContext, pitch: number): Sound {
  const source = new OscillatorNode(context, { type: 'triangle', frequency: pitch });
  return { source, output: source };
}

export function play(notes: readonly Note[]): void {
  if (muted || context?.state !== 'running') return;
  for (const { pitch, at, length, volume = 1, noise } of notes) {
    const start = context.currentTime + at;
    const { source, output } = (noise ? createNoise : createTone)(context, pitch);
    const gain = context.createGain();
    // Fades in and out, because an abrupt start or stop clicks.
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(VOLUME * volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    output.connect(gain).connect(context.destination);
    source.start(start);
    source.stop(start + length);
  }
}
