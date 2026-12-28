import { createFileRoute, Link } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  MailWarning,
  RefreshCw,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/hooks/useLocale';
import { useResendCooldown } from '@/hooks/useResendCooldown';

import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

import {
  resendVerificationRequest,
  verifyEmailRequest,
} from '@/requests/auth/loginRequest';
import {
  extractApiError,
  isInvalidOrExpiredVerificationTokenError,
  isValidEmailFormat,
} from '@/utils/error';

type VerifyEmailSearch = {
  token?: string;
};

type VerifyStatus = 'missing' | 'verifying' | 'verified' | 'error';

interface IVerifiedAccount {
  username: string;
  email: string;
}

export const Route = createFileRoute('/_auth/verify-email')({
  validateSearch: (search: Record<string, unknown>): VerifyEmailSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  head: () => ({
    meta: [{ title: 'Verify Email | Code & Cafe' }],
  }),
  component: VerifyEmailPage,
});

function VerifyEmailPage() {
  const { t } = useTranslation();
  const { currentLocale } = useLocale();
  const { token } = Route.useSearch();
  const trimmedToken = (token || '').trim();

  const [status, setStatus] = useState<VerifyStatus>(() =>
    trimmedToken ? 'verifying' : 'missing',
  );
  const [verifiedAccount, setVerifiedAccount] =
    useState<IVerifiedAccount | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const [resendEmail, setResendEmail] = useState('');
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const { cooldownSeconds, isCoolingDown, startCooldown } = useResendCooldown();

  const attemptedTokenRef = useRef<string | null>(null);
  const localeRef = useRef(currentLocale);
  localeRef.current = currentLocale;

  useEffect(() => {
    if (!trimmedToken) {
      attemptedTokenRef.current = null;
      setStatus('missing');
      setErrorMessage('');
      setVerifiedAccount(null);
      return;
    }

    if (attemptedTokenRef.current === trimmedToken) {
      return;
    }
    attemptedTokenRef.current = trimmedToken;
    setStatus('verifying');
    setErrorMessage('');
    setVerifiedAccount(null);

    verifyEmailRequest(trimmedToken, localeRef.current)
      .then((res) => {
        if (attemptedTokenRef.current !== trimmedToken) {
          return;
        }
        setVerifiedAccount({
          username: (res?.username || '').trim(),
          email: (res?.email || '').trim(),
        });
        setStatus('verified');
      })
      .catch((error: unknown) => {
        if (attemptedTokenRef.current !== trimmedToken) {
          return;
        }
        const info = extractApiError(error);
        if (isInvalidOrExpiredVerificationTokenError(error)) {
          setErrorMessage('');
        } else {
          setErrorMessage(info.message || '');
        }
        setStatus('error');
      });
  }, [trimmedToken]);

  const handleResend = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedEmail = resendEmail.trim();
    if (!isValidEmailFormat(trimmedEmail)) {
      setResendFeedback({
        kind: 'error',
        text: t('pages.verifyEmail.invalidEmail'),
      });
      return;
    }

    setIsResending(true);
    setResendFeedback(null);
    try {
      await resendVerificationRequest({
        email: trimmedEmail,
        locale: currentLocale,
      });
      setResendFeedback({
        kind: 'success',
        text: t('pages.verifyEmail.resendSent', { email: trimmedEmail }),
      });
      startCooldown();
    } catch (error: unknown) {
      const info = extractApiError(error);
      setResendFeedback({
        kind: 'error',
        text: info.message || t('pages.verifyEmail.resendError'),
      });
    } finally {
      setIsResending(false);
    }
  };

  const renderResendForm = () => (
    <form onSubmit={handleResend} className="space-y-3 pt-1 text-left">
      <label
        htmlFor="verify-resend-email"
        className="block text-xs font-medium text-[var(--color-05)]"
      >
        {t('pages.verifyEmail.resendFormLabel')}
      </label>
      <div className="relative">
        <Mail
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70"
          aria-hidden="true"
        />
        <Input
          id="verify-resend-email"
          name="email"
          type="email"
          required
          aria-label={t('pages.verifyEmail.resendFormLabel')}
          placeholder={t('pages.verifyEmail.emailPlaceholder')}
          autoComplete="email"
          value={resendEmail}
          onChange={(e) => setResendEmail(e.target.value)}
          disabled={isResending}
          className="pl-10"
        />
      </div>
      {resendFeedback && (
        <div
          role={resendFeedback.kind === 'error' ? 'alert' : 'status'}
          className={
            resendFeedback.kind === 'success'
              ? 'flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300'
              : 'flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-[var(--color-09)]'
          }
        >
          {resendFeedback.kind === 'success' ? (
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{resendFeedback.text}</span>
        </div>
      )}
      <Button type="submit" size="full" disabled={isResending || isCoolingDown}>
        {isResending ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{t('pages.verifyEmail.resendSubmitting')}</span>
          </>
        ) : isCoolingDown ? (
          <>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>
              {t('pages.verifyEmail.resendCooldownBtn', {
                seconds: cooldownSeconds,
              })}
            </span>
          </>
        ) : (
          <>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{t('pages.verifyEmail.resendSubmitBtn')}</span>
          </>
        )}
      </Button>
    </form>
  );

  return (
    <main className="flex flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto w-full max-w-sm">
        <Link
          to="/"
          className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:mb-6"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('pages.register.backToSite')}</span>
        </Link>
        <div className="flex flex-col items-center">
          <Link
            to="/"
            aria-label="Code & Cafe - Home"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
          >
            <BrandLogo variant="lockup" size="md" />
          </Link>
          <p className="mt-1 text-center text-xs font-medium tracking-wide text-[var(--color-05)] sm:text-sm">
            Brewing Ideas. Building Futures.
          </p>
        </div>
      </div>

      <div className="mx-auto mt-6 w-full max-w-sm sm:mt-8">
        <Card className="shadow-2xl backdrop-blur-md">
          <CardHeader className="px-4 pb-3 sm:px-6">
            <h1 className="text-center text-xl font-bold leading-snug tracking-tight text-[var(--color-01)]">
              {t('pages.verifyEmail.title')}
            </h1>
            <p className="mt-1 text-center text-sm text-[var(--color-05)]">
              {t('pages.verifyEmail.subtitle')}
            </p>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {status === 'verifying' && (
              <div
                role="status"
                aria-live="polite"
                className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-5 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--brand-accent-ink)] shadow-sm">
                  <Loader2
                    className="h-6 w-6 animate-spin"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--color-01)]">
                    {t('pages.verifyEmail.verifyingTitle')}
                  </h2>
                  <p className="text-sm text-[var(--color-05)]">
                    {t('pages.verifyEmail.verifyingDesc')}
                  </p>
                </div>
              </div>
            )}

            {status === 'verified' && (
              <div
                role="status"
                className="space-y-4 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-center"
              >
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--color-01)]">
                    {t('pages.verifyEmail.successTitle')}
                  </h2>
                  <p className="text-sm text-[var(--color-05)]">
                    {verifiedAccount?.username
                      ? t('pages.verifyEmail.successWelcomeUser', {
                          username: verifiedAccount.username,
                        })
                      : t('pages.verifyEmail.successWelcomeGeneric')}
                  </p>
                  {verifiedAccount?.email && (
                    <p className="break-all text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      {verifiedAccount.email}
                    </p>
                  )}
                </div>
                <Button asChild size="full">
                  <Link to="/login" search={{ verified: 1 }}>
                    {t('pages.verifyEmail.goToLogin')}
                  </Link>
                </Button>
              </div>
            )}

            {status === 'missing' && (
              <div className="space-y-4">
                <div
                  role="alert"
                  className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-center dark:border-amber-400/35 dark:bg-amber-500/15"
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                    <MailWarning className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-[var(--color-01)]">
                      {t('pages.verifyEmail.missingTokenTitle')}
                    </h2>
                    <p className="text-sm text-[var(--color-05)]">
                      {t('pages.verifyEmail.missingTokenDesc')}
                    </p>
                  </div>
                </div>
                {renderResendForm()}
              </div>
            )}

            {status === 'error' && (
              <div className="space-y-4">
                <div
                  role="alert"
                  className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center"
                >
                  <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--color-09)]">
                    <AlertCircle className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-[var(--color-01)]">
                      {t('pages.verifyEmail.expiredTitle')}
                    </h2>
                    <p className="text-sm text-[var(--color-05)]">
                      {errorMessage || t('pages.verifyEmail.invalidOrExpired')}
                    </p>
                  </div>
                </div>
                {renderResendForm()}
              </div>
            )}
          </CardContent>
          <CardFooter className="flex w-full justify-center px-4 pt-2 text-center sm:px-6">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-accent)] hover:underline"
            >
              {t('pages.verifyEmail.backToLogin')}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
