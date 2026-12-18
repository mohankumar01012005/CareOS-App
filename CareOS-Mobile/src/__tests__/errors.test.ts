import { ApiError, getErrorMessageKey } from '@/api/errors';

const err = (status: number, code: string, fieldErrors?: { field: string; message: string }[]) =>
  new ApiError(status, code, 'x', fieldErrors);

describe('friendly error messages', () => {
  it('known server codes get their own message', () => {
    expect(getErrorMessageKey(err(409, 'DOSE_ALREADY_LOGGED'))).toBe('errors.doseAlreadyLogged');
    expect(getErrorMessageKey(err(400, 'PASSWORD_INCORRECT'))).toBe('errors.passwordIncorrect');
    expect(getErrorMessageKey(err(409, 'HAND_OVER_FIRST'))).toBe('account.handOverFirst');
  });

  it('no internet and slow internet', () => {
    expect(getErrorMessageKey(err(0, 'NETWORK_ERROR'))).toBe('errors.network');
    expect(getErrorMessageKey(err(0, 'TIMEOUT'))).toBe('errors.timeout');
  });

  it('by status when there is no known code', () => {
    expect(getErrorMessageKey(err(401, 'SOMETHING'))).toBe('errors.sessionExpired');
    expect(getErrorMessageKey(err(403, 'SOMETHING'))).toBe('errors.forbidden');
    expect(getErrorMessageKey(err(404, 'SOMETHING'))).toBe('errors.notFound');
    expect(getErrorMessageKey(err(413, 'SOMETHING'))).toBe('docs.tooBig');
    expect(getErrorMessageKey(err(500, 'SOMETHING'))).toBe('errors.server');
    expect(getErrorMessageKey(err(400, 'VALIDATION_ERROR'))).toBe('errors.validation');
  });

  it('anything that is not a server error gets the general message', () => {
    expect(getErrorMessageKey(new Error('boom'))).toBe('errors.generic');
    expect(getErrorMessageKey(undefined)).toBe('errors.generic');
  });
});
