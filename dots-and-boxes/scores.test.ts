import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseTotals } from './scores.ts';

test('reads saved totals', () => {
  assert.deepEqual(parseTotals('{"blue":3,"pink":1,"draw":2}'), { blue: 3, pink: 1, draw: 2 });
});

test('totals start at 0 when nothing is saved or it is damaged', () => {
  for (const text of [null, '', '{', 'null', '5', '{"blue":"1","pink":-1,"draw":1.5}']) {
    assert.deepEqual(parseTotals(text), { blue: 0, pink: 0, draw: 0 });
  }
});
