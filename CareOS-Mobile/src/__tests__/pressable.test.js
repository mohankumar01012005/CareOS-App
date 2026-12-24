/* global __dirname, test, expect */
const { readdirSync, readFileSync } = require('fs');
const { join } = require('path');

const root = join(__dirname, '..');

test('every screen uses our Pressable, so all buttons feel the same', () => {
  const plain = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => f.endsWith('.tsx') && !f.includes('__tests__'))
    .filter((f) => /import \{[^}]*\bPressable\b[^}]*\} from 'react-native'/.test(readFileSync(join(root, f), 'utf8')))
    .map((f) => f.replace(/\\/g, '/'))
    .sort();
  // The dark area behind a sheet must not move; our own Pressable is built on the plain one.
  expect(plain).toEqual(['components/ui/BottomSheet.tsx', 'components/ui/Pressable.tsx']);
});
