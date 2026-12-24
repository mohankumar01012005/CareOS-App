/* global __dirname, test, expect */
const { readFileSync } = require('fs');
const { join } = require('path');

const symbols = require('../../node_modules/expo-symbols/build/android/symbols.json');
const { ICON_CODES } = require('../components/ui/icon-codes');

test('every icon has the code of the icon font we ship', () => {
  const source = readFileSync(join(__dirname, '../components/ui/Icon.tsx'), 'utf8');
  const used = [...source.matchAll(/android: '([a-z0-9_]+)'/g)].map((m) => m[1]);
  expect(used.length).toBeGreaterThan(50);
  for (const name of used) expect([name, ICON_CODES[name]]).toEqual([name, symbols[name]]);
});
