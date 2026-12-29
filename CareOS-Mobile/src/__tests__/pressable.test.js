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
  expect(plain).toEqual(['components/chat/ContactPopup.tsx', 'components/navigation/ProfileMenu.tsx', 'components/ui/BottomSheet.tsx', 'components/ui/ConfirmDialog.tsx', 'components/ui/Pressable.tsx']);
});

test('every Log out in the app asks first, with the same popup', () => {
  const src = require('path').join(__dirname, '..');
  const files = require('fs').readdirSync(src, { recursive: true }).map((f) => f.replace(/\\/g, '/'));
  const callers = files.filter((f) => /\.tsx?$/.test(f) && !f.startsWith('__tests__') && /signOut\(\)/.test(require('fs').readFileSync(require('path').join(src, f), 'utf8')));
  expect(callers).toEqual(['components/auth/LogoutDialog.tsx']);
});

test('deleting never asks with the grey Android box', () => {
  const grey = readdirSync(root, { recursive: true, encoding: 'utf8' })
    .filter((f) => /\.tsx?$/.test(f) && !f.includes('__tests__'))
    .filter((f) => /style: 'destructive'/.test(readFileSync(join(root, f), 'utf8')));
  expect(grey).toEqual([]);
});
