import { ApiError, getErrorMessageKey } from '@/api/errors';
import { getAuthOptions } from '@/api/phone.api';
import { indianMobile, showMobile } from '@/features/auth/schemas';

const mockRequest = jest.fn();
jest.mock('@/api/client', () => ({ ...jest.requireActual('@/api/client'), apiRequest: (...args: unknown[]) => mockRequest(...args) }));

describe('phone number for login', () => {
  it.each(['9876543210', '98765 43210', '98765-43210', '09876543210', '919876543210', '+91 98765 43210', '(+91) 9876543210'])(
    'accepts %s',
    (typed) => expect(indianMobile(typed)).toBe('+919876543210'),
  );

  it.each(['', '12345', '5876543210', '98765432101', '+12025550123', 'abcdefghij', '+9198765'])('refuses "%s"', (typed) =>
    expect(indianMobile(typed)).toBeNull(),
  );

  it('is shown in the usual way', () => {
    expect(showMobile('+919876543210')).toBe('98765 43210');
    expect(indianMobile(showMobile('+919876543210'))).toBe('+919876543210');
  });
});

describe('is phone login offered?', () => {
  it('as the server says', async () => {
    mockRequest.mockResolvedValueOnce({ phoneLogin: true });
    expect(await getAuthOptions()).toEqual({ phoneLogin: true });
  });

  it('not on an older server', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(404, 'ROUTE_NOT_FOUND', 'x'));
    expect(await getAuthOptions()).toEqual({ phoneLogin: false });
  });

  it('unknown without internet', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(0, 'NETWORK_ERROR', 'x'));
    await expect(getAuthOptions()).rejects.toThrow();
  });
});

it.each([
  ['PHONE_CODE_INVALID', 400, 'errors.resetCode'],
  ['PHONE_CODE_LIMIT', 429, 'errors.phoneCodeLimit'],
  // A 401 that does not mean "log in again".
  ['PHONE_SIGNUP_EXPIRED', 401, 'errors.phoneSignupExpired'],
  ['PHONE_IN_USE', 409, 'errors.phoneInUse'],
  ['SMS_SEND_FAILED', 503, 'errors.smsNotSent'],
  ['INVITATION_PHONE_MISMATCH', 403, 'errors.invitePhoneMismatch'],
])('%s has its own message', (code, status, key) => {
  expect(getErrorMessageKey(new ApiError(status, code, 'x'))).toBe(key);
});
