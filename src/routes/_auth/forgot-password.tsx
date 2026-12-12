import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, Mail } from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import BaseDialog from '@/components/base/BaseDialog';
import BrandLogo from '@/components/brand/BrandLogo';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({
    meta: [{ title: 'Forgot Password | Code & Cafe' }],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'Submit',
  });

  const handleForgotPassword = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
  };

  const handleSubmit = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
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
        <div className="flex justify-center">
          <Link
            to="/"
            aria-label="Code & Cafe — Home"
            className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
          >
            <BrandLogo variant="lockup" size="md" showTagline />
          </Link>
        </div>
      </div>
      <div className="mx-auto mt-6 w-full max-w-sm sm:mt-8">
        <Card className="shadow-2xl backdrop-blur-md">
          <CardHeader className="px-4 pb-4 sm:px-6">
            <h1 className="text-center text-xl font-bold leading-snug tracking-tight text-[var(--color-01)]">
              {t('pages.forgotPassword.title')}
            </h1>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <form onSubmit={handleForgotPassword} className="space-y-5">
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                <Input
                  id="email"
                  name="email"
                  type="email"
                  required
                  placeholder={t('pages.forgotPassword.emailPlaceholder')}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
              <div>
                <Button type="submit" size="full">
                  {t('pages.forgotPassword.submitBtn')}
                </Button>
              </div>
            </form>
          </CardContent>
          <CardFooter className="flex w-full justify-center px-4 pt-2 text-center sm:px-6">
            <Link
              to="/login"
              className="inline-flex min-h-[44px] items-center text-sm font-medium text-primary hover:underline"
            >
              {t('pages.forgotPassword.backToLogin')}
            </Link>
          </CardFooter>
        </Card>
      </div>
      <BaseDialog dialogList={dialogList} onSubmit={handleSubmit} />
    </main>
  );
}
