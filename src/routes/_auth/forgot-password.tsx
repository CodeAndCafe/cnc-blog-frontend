import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { getRuntimeSsoAccountUrl } from '@/lib/runtime-config';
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

import { forgotPasswordRequest } from '@/requests/auth/loginRequest';
import { isApiError } from '@/utils/error';

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({
    meta: [{ title: 'Forgot Password | Code & Cafe' }],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { t } = useTranslation();
  const { currentLocale } = useLocale();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');

  const ssoAccountUrl = getRuntimeSsoAccountUrl();

  const handleForgotPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes('@')) {
      setErrorMessage(t('pages.forgotPassword.invalidEmail'));
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    try {
      await forgotPasswordRequest({
        email: trimmed,
        locale: currentLocale,
      });
      setSentEmail(trimmed);
    } catch (error: unknown) {
      if (isApiError(error) && error.message) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(t('pages.forgotPassword.errorGeneric'));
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
              {t('pages.forgotPassword.title')}
            </h1>
            <p className="mt-1 text-center text-sm text-[var(--color-05)]">
              {t('pages.forgotPassword.subtitle')}
            </p>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {sentEmail ? (
              <div
                role="status"
                className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-4 text-center"
              >
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--brand-accent-ink)]">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="space-y-1.5">
                  <h2 className="text-base font-semibold text-[var(--color-01)]">
                    {t('pages.forgotPassword.sentTitle')}
                  </h2>
                  <p className="text-sm text-[var(--color-05)]">
                    {t('pages.forgotPassword.sentDesc', { email: sentEmail })}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="full"
                  onClick={() => {
                    setSentEmail(null);
                    setErrorMessage('');
                  }}
                >
                  {t('pages.forgotPassword.sendAnother')}
                </Button>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    aria-label={t('pages.forgotPassword.email')}
                    placeholder={t('pages.forgotPassword.emailPlaceholder')}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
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
                <div>
                  <Button type="submit" size="full" disabled={isSubmitting}>
                    {isSubmitting
                      ? t('pages.forgotPassword.sending')
                      : t('pages.forgotPassword.submitBtn')}
                  </Button>
                </div>
              </form>
            )}

            {ssoAccountUrl && (
              <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
                <p className="mb-3 text-center text-xs text-[var(--color-05)]">
                  {t('pages.forgotPassword.info')}
                </p>
                <Button
                  asChild
                  type="button"
                  variant="outline"
                  size="full"
                  className="gap-2"
                >
                  <a
                    href={ssoAccountUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('pages.forgotPassword.ssoBtn')}</span>
                  </a>
                </Button>
              </div>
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
