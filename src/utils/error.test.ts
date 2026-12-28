import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { extractRouteLocaleSlice } from '@/lib/i18n/core-extract';
import { isReservedUsername } from '@/lib/seo/site';

import {
  EMAIL_NOT_VERIFIED_CODE,
  extractApiError,
  INVALID_OR_EXPIRED_VERIFICATION_TOKEN_CODE,
  isApiError,
  isEmailNotVerifiedError,
  isInvalidOrExpiredVerificationTokenError,
  isValidEmailFormat,
  resolveUnmaskedEmail,
} from '@/utils/error';

describe('auth error extraction and verification helpers', () => {
  it('validates API error objects with isApiError', () => {
    assert.equal(isApiError({ status: 400, message: 'Bad request' }), true);
    assert.equal(isApiError({ message: '' }), true);
    assert.equal(isApiError(null), false);
    assert.equal(isApiError('oops'), false);
    assert.equal(isApiError({ status: 500 }), false);
  });

  it('extracts structured metadata from interceptor-unwrapped 403 and 409 errors', () => {
    const loginUnverified = {
      status: 403,
      code: EMAIL_NOT_VERIFIED_CODE,
      requiresVerification: true,
      email: 'h***@example.com',
      message: 'Account email has not been verified yet.',
    };

    assert.deepEqual(extractApiError(loginUnverified), loginUnverified);
    assert.equal(isEmailNotVerifiedError(loginUnverified), true);

    const registerDuplicateUnverified = {
      status: 409,
      code: EMAIL_NOT_VERIFIED_CODE,
      requiresVerification: true,
      email: 'newuser@example.com',
      message: 'This email is already registered and awaiting activation.',
    };

    assert.deepEqual(
      extractApiError(registerDuplicateUnverified),
      registerDuplicateUnverified,
    );
    assert.equal(isEmailNotVerifiedError(registerDuplicateUnverified), true);
  });

  it('extracts metadata from raw AxiosError objects without leaking Axios transport codes', () => {
    const rawAxiosUnverified = {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 403',
      response: {
        status: 403,
        data: {
          code: EMAIL_NOT_VERIFIED_CODE,
          requiresVerification: true,
          email: 'a***@codeandcafe.com',
          message: 'Please activate your email before signing in.',
        },
      },
    };

    assert.deepEqual(extractApiError(rawAxiosUnverified), {
      status: 403,
      code: EMAIL_NOT_VERIFIED_CODE,
      requiresVerification: true,
      email: 'a***@codeandcafe.com',
      message: 'Please activate your email before signing in.',
    });
    assert.equal(isEmailNotVerifiedError(rawAxiosUnverified), true);

    const rawAxiosInvalidCredentials = {
      isAxiosError: true,
      code: 'ERR_BAD_REQUEST',
      message: 'Request failed with status code 401',
      response: {
        status: 401,
        data: {
          message: 'Invalid username or password',
        },
      },
    };

    const parsedInvalid = extractApiError(rawAxiosInvalidCredentials);
    assert.equal(parsedInvalid.status, 401);
    assert.equal(parsedInvalid.code, undefined);
    assert.equal(parsedInvalid.message, 'Invalid username or password');
    assert.equal(isEmailNotVerifiedError(rawAxiosInvalidCredentials), false);
  });

  it('distinguishes expired verification tokens from EMAIL_NOT_VERIFIED errors', () => {
    const expiredError = {
      status: 400,
      code: INVALID_OR_EXPIRED_VERIFICATION_TOKEN_CODE,
      message: 'Verification token is invalid or has expired.',
    };

    const parsed = extractApiError(expiredError);
    assert.equal(parsed.status, 400);
    assert.equal(parsed.code, INVALID_OR_EXPIRED_VERIFICATION_TOKEN_CODE);
    assert.equal(isEmailNotVerifiedError(expiredError), false);
    assert.equal(isInvalidOrExpiredVerificationTokenError(expiredError), true);
    assert.equal(
      isInvalidOrExpiredVerificationTokenError({
        status: 429,
        message: 'Too many requests',
      }),
      false,
    );
  });

  it('validates email format and reserved activation route usernames', () => {
    assert.equal(isValidEmailFormat('dev@codeandcafe.com'), true);
    assert.equal(isValidEmailFormat('  user.name+tag@sub.domain.jp '), true);
    assert.equal(isValidEmailFormat('not-an-email'), false);
    assert.equal(isValidEmailFormat('missing@tld'), false);
    assert.equal(isValidEmailFormat('has space@example.com'), false);

    assert.equal(isReservedUsername('verify-email'), true);
    assert.equal(isReservedUsername('VERIFY-EMAIL'), true);
    assert.equal(isReservedUsername('activate'), true);
    assert.equal(isReservedUsername('Activate'), true);
    assert.equal(isReservedUsername('minhhieu'), false);
  });

  it('preserves raw submitted email instead of masked 409 API email for resend requests', () => {
    assert.equal(
      resolveUnmaskedEmail('pending@codeandcafe.com', 'p***@codeandcafe.com'),
      'pending@codeandcafe.com',
    );
    assert.equal(
      resolveUnmaskedEmail('USER@CodeAndCafe.com', 'user@codeandcafe.com'),
      'user@codeandcafe.com',
    );
    assert.equal(
      resolveUnmaskedEmail('  dev@example.com  ', undefined),
      'dev@example.com',
    );
  });

  it('includes verifyEmail i18n slice on /verify-email and keeps trilingual keys synced without dashes', () => {
    const localesDir = path.resolve(process.cwd(), 'src/locales');
    const vi = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'vi.json'), 'utf8'),
    ) as Record<string, unknown>;
    const en = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'en.json'), 'utf8'),
    ) as Record<string, unknown>;
    const ja = JSON.parse(
      fs.readFileSync(path.join(localesDir, 'ja.json'), 'utf8'),
    ) as Record<string, unknown>;

    const slice = extractRouteLocaleSlice(vi, '/verify-email') as {
      pages?: Record<string, unknown>;
    };
    assert.ok(slice.pages?.verifyEmail);
    assert.ok(slice.pages?.login);
    assert.ok(slice.pages?.register);

    const getPages = (doc: Record<string, unknown>) =>
      doc.pages as Record<string, Record<string, string>>;

    for (const section of ['login', 'register', 'verifyEmail'] as const) {
      const viKeys = Object.keys(getPages(vi)[section]).sort();
      const enKeys = Object.keys(getPages(en)[section]).sort();
      const jaKeys = Object.keys(getPages(ja)[section]).sort();
      assert.deepEqual(enKeys, viKeys, `en ${section} keys must match vi`);
      assert.deepEqual(jaKeys, viKeys, `ja ${section} keys must match vi`);

      for (const [langName, doc] of [
        ['vi', vi],
        ['en', en],
        ['ja', ja],
      ] as const) {
        for (const [key, val] of Object.entries(getPages(doc)[section])) {
          assert.equal(
            /[\u2013\u2014]/.test(val),
            false,
            `Unexpected en/em dash in ${langName}.pages.${section}.${key}`,
          );
        }
      }
    }
  });
});
