import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SONGS, pitchOf } from './songs.ts';

test('knows the pitch of a note', () => {
  assert.equal(pitchOf('a4'), 440);
  assert.equal(pitchOf('a3'), 220);
  assert.equal(Math.round(pitchOf('c4')), 262);
  assert.equal(Math.round(pitchOf('a#4')), 466);
});

test('every bar of the songs is complete, with notes that exist', () => {
  for (const [name, { chords, bass, broken, melody, drums }] of Object.entries(SONGS)) {
    const isNote = (note: string): void => assert.match(note, /^([cdfga]#?|[eb])[1-6]$/, name);
    for (const chord of chords) {
      assert.equal(chord.split(' ').length, 4, name);
      chord.split(' ').forEach(isNote);
    }
    for (const steps of [bass.steps, broken.steps, ...Object.values(drums)]) assert.equal(steps.length, 16, name);
    assert.match(broken.steps, /^[123.]+$/);
    if (!melody) continue;
    assert.equal(melody.bars.length, chords.length, name);
    for (const bar of melody.bars) {
      assert.equal(bar.split(' ').length, 8, name);
      bar.split(' ').filter((note) => note !== '-').forEach(isNote);
    }
  }
});
