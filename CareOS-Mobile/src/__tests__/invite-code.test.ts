import { extractInviteToken } from '@/api/invitations.api';

const token = 'a1b2c3d4'.repeat(8);

describe('Join with invite: reading the link or code people paste', () => {
  it.each([
    ['the code alone', token],
    ['the website link', `https://careos-web-seven.vercel.app/invite/${token}`],
    ['the app link', `careosmobile://invite/${token}`],
    ['with spaces or a new line around it', `  ${token}\n`],
    ['a whole WhatsApp message', `Asha invited you to CareOS. Open: https://careos-web-seven.vercel.app/invite/${token} (valid 48 hours)`],
  ])('finds the code in %s', (_what, text) => {
    expect(extractInviteToken(text)).toBe(token);
  });

  it('accepts capital letters (some keyboards add them) and gives the code in small letters', () => {
    expect(extractInviteToken(token.toUpperCase())).toBe(token);
  });

  it.each([
    ['empty', ''],
    ['a word', 'hello'],
    ['a code that is cut short', token.slice(0, 40)],
    ['a link without a code', 'https://careos-web-seven.vercel.app/invite/'],
    ['letters that cannot be in a code', 'z'.repeat(64)],
  ])('refuses %s', (_what, text) => {
    expect(extractInviteToken(text)).toBeNull();
  });
});
