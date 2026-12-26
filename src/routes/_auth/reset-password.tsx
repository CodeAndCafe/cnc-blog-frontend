import { createFileRoute, Link } from '@tanstack/react-router';
import { AlertCircle, ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/hooks/useLocale';

import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

import { resetPasswordRequest } from '@/requests/auth/loginRequest';
import { isApiError } from '@/utils/error';

type ResetPasswordSearch = {
  token?: string;
};

export const Route = createFileRoute('/_auth/reset-password')({
  validateSearch: (search: Record<string, unknown>): ResetPasswordSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
  }),
  head: () => ({
    meta: [{ title: 'Reset Password | Code & Cafe' }],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const { t } = useTranslation();
  const { currentLocale } = useLocale();
  const { token } = Route.useSearch();
  const trimmedToken = (token || '').trim();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage('');

    if (!trimmedToken) {
      setErrorMessage(t('pages.resetPassword.missingToken'));
      return;
    }
    if (password.length < 6) {
      setErrorMessage(t('pages.resetPassword.passwordTooShort'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage(t('pages.resetPassword.passwordMismatch'));
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPasswordRequest({
        token: trimmedToken,
        password,
        confirmPassword,
        locale: currentLocale,
      });
      setIsDone(true);
      setPassword('');
      setConfirmPassword('');
    } catch (error: unknown) {
      if (isApiError(error) && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(t('pages.resetPassword.invalidOrExpired'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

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
              {t('pages.resetPassword.title')}
            </h1>
            <p className="mt-1 text-center text-sm text-[var(--color-05)]">
              {t('pages.resetPassword.subtitle')}
            </p>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {isDone ? (
              <div
                role="status"
                className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-4 text-center"
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--brand-accent-ink)]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--color-01)]">
                    {t('pages.resetPassword.successTitle')}
                  </h2>
                  <p className="text-sm text-[var(--color-05)]">
                    {t('pages.resetPassword.successDesc')}
                  </p>
                </div>
                <Button asChild size="full">
                  <Link to="/login">{t('pages.resetPassword.goToLogin')}</Link>
                </Button>
              </div>
            ) : !trimmedToken ? (
              <div
                role="alert"
                className="space-y-4 rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center"
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--color-09)]">
                  <AlertCircle className="h-6 w-6" aria-hidden="true" />
                </div>
                <p className="text-sm text-[var(--color-01)]">
                  {t('pages.resetPassword.missingToken')}
                </p>
                <Button asChild variant="outline" size="full">
                  <Link to="/forgot-password">
                    {t('pages.resetPassword.requestNewLink')}
                  </Link>
                </Button>
              </div>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70"
                    aria-hidden="true"
                  />
                  <Input
                    id="new-password"
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    aria-label={t('pages.resetPassword.newPassword')}
                    placeholder={t('pages.resetPassword.newPassword')}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    className="pl-10"
                  />
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70"
                    aria-hidden="true"
                  />
                  <Input
                    id="confirm-new-password"
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={6}
                    aria-label={t('pages.resetPassword.confirmPassword')}
                    placeholder={t('pages.resetPassword.confirmPassword')}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isSubmitting}
                    className="pl-10"
                  />
                </div>
                {errorMessage && (
                  <p
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs font-medium text-[var(--color-09)]"
                  >
                    {errorMessage}
                  </p>
                )}
                <Button type="submit" size="full" disabled={isSubmitting}>
                  {isSubmitting
                    ? t('pages.resetPassword.submitting')
                    : t('pages.resetPassword.submitBtn')}
                </Button>
              </form>
            )}
          </CardContent>
          <CardFooter className="flex w-full justify-center px-4 pt-2 text-center sm:px-6">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-accent)] hover:underline"
            >
              {t('pages.forgotPassword.backToLogin')}
            </Link>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
