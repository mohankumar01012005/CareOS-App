import type { EmergencyInfo } from '@/api/emergency-card.api';
import { firstOnes, medicineLine, qrPath, walletHtml, wrap } from '@/features/emergency-card/card';
import { getPermissions, ROLES } from '@/constants/roles';
import { isAffected } from '@/features/live/changes';

const URL = 'https://careos-web-seven.vercel.app/e/AbCdEfGhIjKlMnOpQrStUv';
const info: EmergencyInfo = {
  name: 'Ramesh <b>Kumar</b>',
  photo: null,
  age: 74,
  gender: 'male',
  bloodGroup: 'B+',
  allergies: ['Penicillin'],
  conditions: ['Diabetes'],
  contacts: [{ name: 'Asha', relationship: 'Daughter', role: null, phone: '9876543210' }],
  medicines: Array.from({ length: 12 }, (_, i) => ({ name: `Medicine${i}`, dosage: '5mg', frequency: 'once_daily', slots: ['morning'] })),
  documents: [],
};

it('only the patient makes, renews and turns off the card', () => {
  expect(ROLES.filter((role) => getPermissions(role).changeEmergencyCard)).toEqual(['CARE_RECEIVER']);
});

it('the code has the white edge scanners need', () => {
  const { path, size } = qrPath(URL);
  const starts = [...path.matchAll(/M(\d+) (\d+)h(\d+)/g)].map((m) => m.slice(1).map(Number));
  expect(Math.min(...starts.map(([x]) => x))).toBe(4);
  expect(Math.max(...starts.map(([x, , w]) => x + w))).toBe(size - 4);
});

it('a medicine that does not fit is never left out without a word', () => {
  expect(firstOnes([1, 2, 3], 3)).toEqual({ shown: [1, 2, 3], more: 0 });
  expect(firstOnes([1, 2, 3, 4], 3)).toEqual({ shown: [1, 2], more: 2 });
  expect(walletHtml(info, URL, '2026-12-30')).toContain('+ 4 more: scan the code');
});

it('the wallet card has everything, and names cannot break it', () => {
  const html = walletHtml(info, URL, '2026-12-30');
  for (const text of ['B+', 'Allergies: Penicillin', '9876543210', 'Asha (Daughter)', 'Diabetes', 'Medicine0 5mg (morning)', '&lt;b&gt;Kumar']) expect(html).toContain(text);
  expect(html).not.toContain('<b>Kumar');
});

it('words for the picture', () => {
  expect(medicineLine({ name: 'Metformin', dosage: '500mg', frequency: 'weekly', slots: ['morning', 'night'] })).toBe('Metformin 500mg (morning, night, once a week)');
  expect(wrap('Ramesh Kumar Venkataraman', 15, 2)).toEqual(['Ramesh Kumar', 'Venkataraman']);
  expect(wrap('one two three four', 7, 2)).toEqual(['one two', 'three…']);
  expect(wrap('abcdefghij', 4, 3)).toEqual(['abcd', 'efgh', 'ij']);
});

it('loads again when medicines, papers or details change', () => {
  const key = ['emergency-card', 'c1'];
  for (const section of ['circle', 'medications', 'documents'] as const) expect(isAffected(key, 'c1', [section])).toBe(true);
  expect(isAffected(key, 'c1', ['tasks'])).toBe(false);
  expect(isAffected(key, 'c2', ['documents'])).toBe(false);
});
