import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseScore } from './scores.ts';

const zero = { x: 0, o: 0, draw: 0 };

test('reads a saved score', () => {
  assert.deepEqual(parseScore('{"x":3,"o":1,"draw":2}'), { x: 3, o: 1, draw: 2 });
});

test('starts at 0 when nothing is saved or it is damaged', () => {
  for (const text of [null, '', '{', 'null', '5', '{"x":"1","o":-1,"draw":1.5}']) {
    assert.deepEqual(parseScore(text), zero);
  }
});
