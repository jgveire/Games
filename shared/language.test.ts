import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickLanguage } from './language.ts';

test('picks the first supported language', () => {
  assert.equal(pickLanguage(['nl-BE', 'en']), 'nl');
  assert.equal(pickLanguage(['de', 'EN-us', 'nl']), 'en');
  assert.equal(pickLanguage(['fr', 'de']), 'en');
  assert.equal(pickLanguage([]), 'en');
});
