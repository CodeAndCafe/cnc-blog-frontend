import { IErrorResponse } from '@/types/error';

export const EMAIL_NOT_VERIFIED_CODE = 'EMAIL_NOT_VERIFIED';
export const INVALID_OR_EXPIRED_VERIFICATION_TOKEN_CODE =
  'INVALID_OR_EXPIRED_VERIFICATION_TOKEN';

const BASIC_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmailFormat = (value: string): boolean => {
  return BASIC_EMAIL_PATTERN.test(value.trim());
};

export const isApiError = (err: unknown): err is IErrorResponse => {
  if (typeof err !== 'object' || err === null || !('message' in err)) {
    return false;
  }
  return typeof (err as IErrorResponse).message === 'string';
};

export function extractApiError(err: unknown): Partial<IErrorResponse> {
  if (!err || typeof err !== 'object') {
    return {};
  }

  const raw = err as {
    status?: unknown;
    statusCode?: unknown;
    code?: unknown;
    message?: unknown;
    requiresVerification?: unknown;
    email?: unknown;
    response?: {
      status?: unknown;
      data?: Record<string, unknown>;
    };
  };

  const hasAxiosResponse = Boolean(raw.response);
  const responseData =
    raw.response?.data &&
    typeof raw.response.data === 'object' &&
    !Array.isArray(raw.response.data)
      ? raw.response.data
      : undefined;

  const rawStatus =
    responseData?.status ??
    raw.response?.status ??
    raw.status ??
    raw.statusCode;
  const parsedStatus =
    typeof rawStatus === 'number' ? rawStatus : Number(rawStatus);
  const status =
    Number.isFinite(parsedStatus) && parsedStatus > 0
      ? parsedStatus
      : undefined;

  const codeCandidate = hasAxiosResponse ? responseData?.code : raw.code;
  const code =
    typeof codeCandidate === 'string' && codeCandidate.trim()
      ? codeCandidate.trim()
      : undefined;

  const messageCandidate =
    typeof responseData?.message === 'string' && responseData.message.trim()
      ? responseData.message
      : !hasAxiosResponse
        ? raw.message
        : undefined;
  const message =
    typeof messageCandidate === 'string' && messageCandidate.trim()
      ? messageCandidate.trim()
      : undefined;

  const requiresVerificationCandidate = hasAxiosResponse
    ? responseData?.requiresVerification
    : raw.requiresVerification;
  const requiresVerification =
    typeof requiresVerificationCandidate === 'boolean'
      ? requiresVerificationCandidate
      : undefined;

  const emailCandidate = hasAxiosResponse ? responseData?.email : raw.email;
  const email =
    typeof emailCandidate === 'string' && emailCandidate.trim()
      ? emailCandidate.trim()
      : undefined;

  return {
    ...(status !== undefined ? { status } : {}),
    ...(code !== undefined ? { code } : {}),
    ...(message !== undefined ? { message } : {}),
    ...(requiresVerification !== undefined ? { requiresVerification } : {}),
    ...(email !== undefined ? { email } : {}),
  };
}

export function isEmailNotVerifiedError(err: unknown): boolean {
  const info = extractApiError(err);
  return (
    info.code === EMAIL_NOT_VERIFIED_CODE || info.requiresVerification === true
  );
}

export function isInvalidOrExpiredVerificationTokenError(
  err: unknown,
): boolean {
  return (
    extractApiError(err).code === INVALID_OR_EXPIRED_VERIFICATION_TOKEN_CODE
  );
}

/**
 * Prefer a canonical unmasked email returned by the API (e.g. 201 lowercase),
 * but never overwrite a valid submitted email with a masked value like `u***@example.com`
 * (such as from 409 EMAIL_NOT_VERIFIED) so resend requests always send the real address.
 */
export function resolveUnmaskedEmail(
  submittedEmail: string,
  apiEmail?: string,
): string {
  const cleanSubmitted = submittedEmail.trim();
  const cleanApi = (apiEmail || '').trim();
  if (cleanApi && !cleanApi.includes('*') && isValidEmailFormat(cleanApi)) {
    return cleanApi;
  }
  return cleanSubmitted || cleanApi;
}
