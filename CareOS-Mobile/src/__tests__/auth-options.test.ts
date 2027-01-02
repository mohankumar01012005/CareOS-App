import { optionsFreshFor } from '@/features/auth/use-phone-login';

describe('what the server can do (calls, phone login...)', () => {
  it('is asked again at every start of the app, then every 10 minutes', () => {
    expect(optionsFreshFor(Date.now() - 60_000)).toBe(0); // saved before this start
    expect(optionsFreshFor(Date.now() + 1)).toBe(10 * 60 * 1000);
  });
});
