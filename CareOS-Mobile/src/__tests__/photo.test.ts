import { photoUri } from '@/utils/photo';

describe('profile photo address', () => {
  it('adds the server to our own photos', () => {
    expect(photoUri('/api/photos/abc')).toMatch(/^https?:\/\/[^/]+\/api\/photos\/abc$/);
  });
  it('ignores empty and strange addresses, so the initials are shown', () => {
    expect([null, undefined, '', 'file:///etc/hosts', 'http://x.y/a.jpg'].map(photoUri)).toEqual([null, null, null, null, null]);
    expect(photoUri('https://x.y/a.jpg')).toBe('https://x.y/a.jpg');
  });
});
