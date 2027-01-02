// The background music, as notes that music.ts plays.

/** A chord or a pattern has the same place in each bar; a bar has 16 steps. */
export interface Song {
  /** Beats per minute; a beat has 4 steps. */
  speed: number;
  /** Makes all songs equally loud. */
  volume: number;
  /** For each bar: the bass note, and the three notes of the chord. */
  chords: readonly string[];
  /** Long, soft chords in the background. */
  pad: number;
  bass: { steps: string; wave: OscillatorType; length: number; volume: number };
  /** The notes of the chord one by one; the numbers say which. An octave higher. */
  broken: { steps: string; wave: OscillatorType; volume: number };
  /** For each bar 8 notes of two steps; "-" keeps the note on. */
  melody?: { bars: readonly string[]; wave: OscillatorType; volume: number };
  drums: { kick: string; snare: string; hat: string };
}
export type SongName = 'mission' | 'boss';

export const SONGS: Record<SongName, Song> = {
  mission: {
    speed: 116,
    volume: 1.35,
    chords: ['d3 a3 d4 f4', 'd3 a3 d4 f4', 'a#2 a#3 d4 f4', 'a#2 a#3 d4 f4', 'f2 a3 c4 f4', 'f2 a3 c4 f4', 'c3 g3 c4 e4', 'a2 a3 c#4 e4'],
    pad: 0.03,
    bass: { steps: '1...1.1.1...1.1.', wave: 'triangle', length: 0.14, volume: 0.17 },
    broken: { steps: '1.23.1.23.1.232.', wave: 'square', volume: 0.032 },
    drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' },
  },
  boss: {
    speed: 152,
    volume: 0.98,
    chords: ['d2 d3 f3 a3', 'd2 d3 f3 a3', 'd#2 d#3 g3 a#3', 'd2 d3 f3 a3', 'a#1 d3 f3 a#3', 'a#1 d3 f3 a#3', 'g1 d3 g3 a#3', 'a1 c#3 e3 a3'],
    pad: 0.03,
    bass: { steps: '1.11.11.1.11.11.', wave: 'sawtooth', length: 0.1, volume: 0.24 },
    broken: { steps: '1232123212321232', wave: 'square', volume: 0.03 },
    melody: {
      bars: ['d5 - - - - - c5 -', 'a4 - - - - - - -', 'd#5 - - - - - d5 -', 'a4 - - - - - - -', 'f5 - - - e5 - d5 -', 'a#4 - - - d5 - - -', 'g5 - - - f5 - d5 -', 'e5 - - - c#5 - - -'],
      wave: 'sawtooth', volume: 0.04,
    },
    drums: { kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'xxx.xxx.xxx.xxx.' },
  },
};

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];

/** The pitch in hertz of a note such as "c#4"; "a4" is 440. */
export const pitchOf = (note: string): number =>
  440 * 2 ** ((NAMES.indexOf(note.slice(0, -1)) + Number(note.slice(-1)) * 12 - 57) / 12);
