import type { ParseKeys } from 'i18next';

/** Every failed request becomes an ApiError so screens can handle errors one way. */
export class ApiError extends Error {
  /** HTTP status, or 0 for network failure / timeout. */
  readonly status: number;
  /** Backend `code` (e.g. INVALID_CREDENTIALS), or NETWORK_ERROR / TIMEOUT. */
  readonly code: string;
  /** Field-level validation errors from the backend, if any. */
  readonly fieldErrors?: { field: string; message: string }[];
  /** Extra details some errors carry (e.g. HAND_OVER_FIRST lists the families). */
  readonly data?: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: { field: string; message: string }[],
    data?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.data = data;
  }

  get isNetworkError() {
    return this.code === 'NETWORK_ERROR' || this.code === 'TIMEOUT';
  }
}

/** Codes that mean "your login is no longer valid". */
export const SESSION_ENDED_CODES = new Set([
  'REFRESH_TOKEN_REQUIRED',
  'REFRESH_TOKEN_INVALID',
  'REFRESH_TOKEN_NOT_FOUND',
  'REFRESH_TOKEN_EXPIRED',
  'TOKEN_REUSE_DETECTED',
  'USER_INACTIVE',
  'USER_NOT_FOUND',
  'ACCOUNT_INACTIVE',
  'AUTH_TOKEN_INVALID',
  'AUTH_TOKEN_MISSING',
  'SESSION_EXPIRED',
]);

/**
 * Turns any error into a translation key with a friendly, plain-language message.
 * Screens should show `t(getErrorMessageKey(error))` — never raw backend messages.
 * Feature sprints can add more specific codes here (e.g. INVALID_CREDENTIALS).
 */
const CODE_MESSAGES: Record<string, ParseKeys> = {
  INVALID_CREDENTIALS: 'errors.invalidCredentials',
  USER_ALREADY_EXISTS: 'errors.emailTaken',
  DUPLICATE_KEY: 'errors.emailTaken',
  ACCOUNT_INACTIVE: 'errors.accountInactive',
  USER_INACTIVE: 'errors.accountInactive',
  INVITATION_NOT_FOUND: 'errors.inviteNotFound',
  INVITATION_ALREADY_USED: 'errors.inviteUsed',
  INVITATION_REVOKED: 'errors.inviteRevoked',
  INVITATION_EXPIRED: 'errors.inviteExpired',
  INVITATION_EMAIL_MISMATCH: 'errors.inviteEmailMismatch',
  MEMBERSHIP_ALREADY_EXISTS: 'errors.alreadyMember',
  CIRCLE_NOT_ACTIVE: 'errors.circleNotActive',
  CIRCLE_NOT_FOUND: 'errors.circleNotFound',
  MEMBER_NOT_FOUND: 'errors.memberNotFound',
  MESSAGE_GONE: 'errors.messageGone',
  SHARED_ITEM_GONE: 'chat.share.gone',
  NOT_YOUR_MESSAGE: 'errors.notYourMessage',
  CANNOT_MODIFY_SELF: 'errors.cannotChangeSelf',
  CANNOT_MODIFY_MAIN_CARETAKER: 'errors.cannotChangeMain',
  CANNOT_BE_MAIN_CARETAKER: 'errors.cannotBeMain',
  PASSWORD_INCORRECT: 'errors.passwordIncorrect',
  DOSE_ALREADY_LOGGED: 'errors.doseAlreadyLogged',
  HAND_OVER_FIRST: 'account.handOverFirst',
  ACCOUNT_DELETE_FAILED: 'account.deleteFailed',
  FILE_TOO_LARGE: 'docs.tooBig',
  TOO_MANY_FILES: 'errors.tooManyFiles',
  FILE_NOT_FOUND: 'errors.fileGone',
  FILE_GONE: 'chat.files.gone',
  UNSUPPORTED_FILE_TYPE: 'errors.fileType',
  DANGEROUS_FILE_TYPE: 'errors.fileType',
  CORRUPTED_OR_DISGUISED_FILE: 'errors.fileType',
  STORAGE_NOT_CONFIGURED: 'errors.storageNotReady',
  RESET_CODE_INVALID: 'errors.resetCode',
  PHONE_CODE_INVALID: 'errors.resetCode',
  CALLS_NOT_CONFIGURED: 'calls.notReady',
  CALL_NOBODY: 'calls.nobody',
  CALL_OVER: 'calls.ended.over',
  CALL_NOT_FOUND: 'calls.ended.over',
  EDIT_CONFLICT: 'errors.editConflict',
  SOS_NOT_FOUND: 'errors.sosNotFound',
  VISIT_NOT_FOUND: 'visits.gone',
  TOO_MANY_QUESTIONS: 'visits.tooMany',
  WITH_PATIENT_ONLY: 'with.only',
  ROUTINE_NOT_FOUND: 'routine.gone',
  EXPENSE_NOT_FOUND: 'expenses.gone',
  PERSON_NOT_IN_FAMILY: 'expenses.notInFamily',
  VISIT_NOT_PLANNED: 'visits.notPlanned',
  DATE_IN_PAST: 'visits.pastDay',
  SAME_TIME: 'visits.sameTime',
  DOCTOR_NOT_MEMBER: 'visits.doctorNotMember',
  PHONE_CODE_LIMIT: 'errors.phoneCodeLimit',
  PHONE_SIGNUP_EXPIRED: 'errors.phoneSignupExpired',
  PHONE_IN_USE: 'errors.phoneInUse',
  SMS_NOT_CONFIGURED: 'errors.smsNotSent',
  SMS_SEND_FAILED: 'errors.smsNotSent',
  INVITATION_PHONE_MISMATCH: 'errors.invitePhoneMismatch',
  PHONE_LOGIN_REQUIRED: 'errors.invitePhoneMismatch',
  // These name the company: show them with socialErrorText().
  SOCIAL_LOGIN_EXPIRED: 'social.expired',
  USE_OTHER_LOGIN: 'social.useOther',
  GOOGLE_NOT_CONFIGURED: 'social.failed',
  GOOGLE_RETURN_NOT_ALLOWED: 'social.failed',
  GOOGLE_LOGIN_EXPIRED: 'social.expired',
  GOOGLE_EMAIL_IN_USE: 'social.emailInUse',
  GOOGLE_ACCOUNT_WRONG: 'social.wrongAccount',
  FACEBOOK_NOT_CONFIGURED: 'social.failed',
  FACEBOOK_RETURN_NOT_ALLOWED: 'social.failed',
  FACEBOOK_LOGIN_EXPIRED: 'social.expired',
  FACEBOOK_EMAIL_IN_USE: 'social.emailInUse',
  FACEBOOK_ACCOUNT_WRONG: 'social.wrongAccount',
  EMAIL_NOT_CONFIGURED: 'errors.emailNotSent',
  EMAIL_SEND_FAILED: 'errors.emailNotSent',
};

/** Backend field name (last part of e.g. "careRecipient.emergencyContact.phone") → which box to check. */
const FIELD_MESSAGES: Record<string, ParseKeys> = {
  name: 'errors.field.name',
  fullName: 'errors.field.name',
  amount: 'expenses.amountError',
  doctorName: 'errors.field.name',
  date: 'errors.field.date',
  email: 'errors.field.email',
  password: 'errors.field.password',
  phone: 'errors.field.phone',
  dateOfBirth: 'errors.field.age',
  title: 'errors.field.title',
  content: 'errors.field.text',
  dueDate: 'errors.field.date',
  startDate: 'errors.field.date',
  endDate: 'errors.field.date',
  issueDate: 'errors.field.date',
  expiryDate: 'errors.field.date',
  scheduledDate: 'errors.field.date',
  time: 'errors.field.time',
  dueTime: 'errors.field.time',
  scheduledTime: 'errors.field.time',
  dosage: 'errors.field.dose',
  doseQuantity: 'errors.field.dose',
  quantity: 'errors.field.quantity',
  currentQuantity: 'errors.field.quantity',
  quantityTaken: 'errors.field.quantity',
  systolic: 'errors.field.reading',
  diastolic: 'errors.field.reading',
  sugarLevel: 'errors.field.reading',
  spO2: 'errors.field.reading',
  temperature: 'errors.field.reading',
  weight: 'errors.field.reading',
  bpm: 'errors.field.reading',
};

function fieldMessageKey(error: ApiError): ParseKeys | undefined {
  const field = error.fieldErrors?.[0]?.field;
  if (!field) return undefined;
  const last = field.split('.').pop()?.replace(/\[\d+\]$/, '') ?? '';
  return FIELD_MESSAGES[last];
}

export function getErrorMessageKey(error: unknown): ParseKeys {
  if (!(error instanceof ApiError)) return 'errors.generic';
  // Specific codes first: e.g. a wrong password is also a 401 but is not "session expired".
  const specific = CODE_MESSAGES[error.code];
  if (specific) return specific;
  if (error.code === 'TIMEOUT') return 'errors.timeout';
  if (error.code === 'NETWORK_ERROR') return 'errors.network';
  if (SESSION_ENDED_CODES.has(error.code) || error.status === 401) return 'errors.sessionExpired';
  if (error.status === 403) return 'errors.forbidden';
  if (error.status === 404) return 'errors.notFound';
  // The hosting itself refuses very large uploads, without a backend code.
  if (error.status === 413) return 'docs.tooBig';
  if (error.code === 'VALIDATION_ERROR' || error.status === 400 || error.status === 422) {
    return fieldMessageKey(error) ?? 'errors.validation';
  }
  if (error.status >= 500) return 'errors.server';
  return 'errors.generic';
}
