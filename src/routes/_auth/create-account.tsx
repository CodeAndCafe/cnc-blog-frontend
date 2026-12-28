import { createFileRoute, Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  MailCheck,
  RefreshCw,
  UserRound,
  UserRoundPlus,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useLocale } from '@/hooks/useLocale';
import { useResendCooldown } from '@/hooks/useResendCooldown';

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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import UploadImage from '@/components/uploadImage';

import { DATE_FORMAT } from '@/constants/date-format';
import {
  registerRequest,
  resendVerificationRequest,
} from '@/requests/auth/loginRequest';
import {
  extractApiError,
  isEmailNotVerifiedError,
  isValidEmailFormat,
  resolveUnmaskedEmail,
} from '@/utils/error';

import { ICreateAccountType, IGenderType } from '@/types/model/auth';

const RESERVED_USERNAMES = new Set([
  'login',
  'create-account',
  'forgot-password',
  'reset-password',
  'verify-email',
  'activate',
  'about',
  'new-post',
  'blogs',
  'cv-studio',
  'interviews',
  'messenger',
  'profile',
  'settings',
  'api',
  'auth',
  'brand',
  'icons',
  'images',
  'health',
  'me',
  '_next',
  'favicon.ico',
  'robots.txt',
  'sitemap.xml',
  'manifest.webmanifest',
  'manifest.json',
  'icon.png',
  'apple-icon.png',
  'opengraph-image',
  'twitter-image',
  'runtime-env.js',
]);

const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{2,32}$/;
const MIN_PASSWORD_LENGTH = 6;
const DEFAULT_EXPIRES_IN_HOURS = 24;

interface IPendingVerification {
  email: string;
  expiresInHours: number;
  alreadyRegisteredUnverified: boolean;
}

export const Route = createFileRoute('/_auth/create-account')({
  head: () => ({
    meta: [{ title: 'Create Account | Code & Cafe' }],
  }),
  component: CreateAccountPage,
});

function CreateAccountPage() {
  const { t } = useTranslation();
  const { currentLocale } = useLocale();
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingVerification, setPendingVerification] =
    useState<IPendingVerification | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const { cooldownSeconds, isCoolingDown, startCooldown, resetCooldown } =
    useResendCooldown();

  const cloneCreateAccount: ICreateAccountType = {
    username: '',
    password: '',
    confirmPassword: '',
    fullName: '',
    email: '',
    dateOfBirth: '',
    avatarImageUrl: '',
  };

  const listGender = [
    { name: t('pages.register.genderMale'), value: 'Male' },
    { name: t('pages.register.genderFemale'), value: 'Female' },
    { name: t('pages.register.genderOther'), value: 'LGBT' },
  ];

  const [dataCreateAccount, setDataCreateAccount] =
    useState<ICreateAccountType>({ ...cloneCreateAccount });

  const handleChangeInput = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: string,
  ) => {
    setDataCreateAccount((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handleCloseDialog = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const showErrorDialog = (message: string) => {
    setDialogList({
      visible: true,
      message,
      title: t('errors.errorBadge'),
      submitBtn: t('common.close'),
    });
  };

  const handleUploadImage = async (file: string) => {
    setDataCreateAccount((prev) => ({ ...prev, avatarImageUrl: file }));
  };

  const handleCreateAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    const trimmedUsername = dataCreateAccount.username.trim();
    const trimmedEmail = dataCreateAccount.email.trim();
    const passwordValue = String(dataCreateAccount.password);
    const confirmPasswordValue = String(dataCreateAccount.confirmPassword);

    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      showErrorDialog(t('pages.register.invalidUsername'));
      return;
    }
    if (RESERVED_USERNAMES.has(trimmedUsername.toLowerCase())) {
      showErrorDialog(
        t('pages.register.reservedUsername', {
          username: trimmedUsername,
        }),
      );
      return;
    }
    if (!isValidEmailFormat(trimmedEmail)) {
      showErrorDialog(t('pages.register.invalidEmail'));
      return;
    }
    if (passwordValue.length < MIN_PASSWORD_LENGTH) {
      showErrorDialog(t('pages.register.passwordTooShort'));
      return;
    }
    if (passwordValue !== confirmPasswordValue) {
      showErrorDialog(t('pages.register.passwordMismatch'));
      return;
    }

    const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(trimmedUsername)}`;
    const payload = {
      username: trimmedUsername,
      password: passwordValue,
      confirmPassword: confirmPasswordValue,
      fullName: dataCreateAccount.fullName.trim(),
      email: trimmedEmail,
      dateOfBirth: dayjs(dataCreateAccount.dateOfBirth).format(
        DATE_FORMAT.SERVER_DATE,
      ),
      avatarImageUrl: dataCreateAccount.avatarImageUrl || fallbackAvatar,
      locale: currentLocale,
    };

    setIsSubmitting(true);
    try {
      const response = await registerRequest(payload);
      const resolvedEmail = resolveUnmaskedEmail(trimmedEmail, response?.email);
      const expiresInHours =
        typeof response?.expiresInHours === 'number' &&
        response.expiresInHours > 0
          ? response.expiresInHours
          : DEFAULT_EXPIRES_IN_HOURS;

      setPendingVerification({
        email: resolvedEmail,
        expiresInHours,
        alreadyRegisteredUnverified: false,
      });
      setResendFeedback(null);
      resetCooldown();
      setDataCreateAccount({ ...cloneCreateAccount });
    } catch (error: unknown) {
      const errorInfo = extractApiError(error);
      if (isEmailNotVerifiedError(error)) {
        setPendingVerification({
          email: resolveUnmaskedEmail(trimmedEmail, errorInfo.email),
          expiresInHours: DEFAULT_EXPIRES_IN_HOURS,
          alreadyRegisteredUnverified: true,
        });
        setResendFeedback(null);
        resetCooldown();
        return;
      }
      showErrorDialog(errorInfo.message || t('pages.register.registerFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendActivation = async () => {
    if (!pendingVerification || isResending || isCoolingDown) {
      return;
    }

    setIsResending(true);
    setResendFeedback(null);
    try {
      await resendVerificationRequest({
        email: pendingVerification.email,
        locale: currentLocale,
      });
      setResendFeedback({
        kind: 'success',
        text: t('pages.register.resendSuccess', {
          email: pendingVerification.email,
        }),
      });
      startCooldown();
    } catch (error: unknown) {
      const errorInfo = extractApiError(error);
      setResendFeedback({
        kind: 'error',
        text: errorInfo.message || t('pages.register.resendError'),
      });
    } finally {
      setIsResending(false);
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
          <CardHeader className="px-4 pb-4 sm:px-6">
            <h1 className="text-center text-xl font-bold leading-snug tracking-tight text-[var(--color-01)]">
              {pendingVerification
                ? t('pages.register.pendingTitle')
                : t('pages.register.title')}
            </h1>
            {pendingVerification && (
              <p className="mt-1 text-center text-sm text-[var(--color-05)]">
                {t('pages.register.pendingSubtitle')}
              </p>
            )}
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {pendingVerification ? (
              <div role="status" className="space-y-4 text-center">
                <div className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-5">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                    <MailCheck className="h-6 w-6" aria-hidden="true" />
                  </div>
                  <p className="break-all rounded-lg bg-[var(--surface-card)] px-3 py-2 text-sm font-semibold text-[var(--color-01)]">
                    {pendingVerification.email}
                  </p>
                  {pendingVerification.alreadyRegisteredUnverified && (
                    <p
                      role="alert"
                      className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:border-amber-400/35 dark:bg-amber-500/15 dark:text-amber-200"
                    >
                      {t('pages.register.pendingAlreadyExistsBadge')}
                    </p>
                  )}
                  <p className="text-sm text-[var(--color-01)]">
                    {t('pages.register.pendingDesc', {
                      hours: pendingVerification.expiresInHours,
                    })}
                  </p>
                  <p className="text-xs text-[var(--color-05)]">
                    {t('pages.register.pendingSpamHint')}
                  </p>
                </div>

                {resendFeedback && (
                  <div
                    role={resendFeedback.kind === 'error' ? 'alert' : 'status'}
                    className={
                      resendFeedback.kind === 'success'
                        ? 'flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-left text-xs font-medium text-emerald-700 dark:text-emerald-300'
                        : 'flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-left text-xs font-medium text-[var(--color-09)]'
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

                <div className="space-y-2.5">
                  <Button
                    type="button"
                    variant="outline"
                    size="full"
                    disabled={isResending || isCoolingDown}
                    onClick={handleResendActivation}
                  >
                    {isResending ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>{t('pages.register.resendingBtn')}</span>
                      </>
                    ) : isCoolingDown ? (
                      <>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {t('pages.register.resendCooldownBtn', {
                            seconds: cooldownSeconds,
                          })}
                        </span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span>{t('pages.register.resendBtn')}</span>
                      </>
                    )}
                  </Button>

                  <Button asChild size="full">
                    <Link to="/login">{t('pages.register.goToLogin')}</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleCreateAccount} className="space-y-4">
                <div className="relative">
                  <UploadImage
                    isAvatar
                    classCustom="h-[80px] w-[80px] rounded-[50%] mb-4 mx-auto"
                    onChange={handleUploadImage}
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="relative">
                    <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                    <Input
                      id="username"
                      name="username"
                      type="text"
                      required
                      disabled={isSubmitting}
                      placeholder={t('pages.register.usernamePlaceholder')}
                      autoComplete="username"
                      value={dataCreateAccount.username}
                      onChange={(e) => handleChangeInput(e, 'username')}
                      className="pl-10"
                    />
                  </div>
                  <p className="px-1 text-xs text-[var(--color-05)]">
                    {t('pages.register.cvHint', {
                      username: dataCreateAccount.username.trim() || 'username',
                    })}
                  </p>
                </div>
                <div className="relative">
                  <Users className="pointer-events-none absolute left-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 opacity-70" />
                  <Select disabled={isSubmitting}>
                    <SelectTrigger
                      aria-label={t('pages.register.genderPlaceholder')}
                      className="w-full pl-10"
                    >
                      <SelectValue
                        placeholder={t('pages.register.genderPlaceholder')}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {listGender.map((item: IGenderType, index) => (
                          <SelectItem key={index} value={item.value}>
                            {item.name}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </div>
                <div className="relative">
                  <UserRoundPlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                  <Input
                    id="fullName"
                    name="fullName"
                    type="text"
                    required
                    disabled={isSubmitting}
                    placeholder={t('pages.register.fullName')}
                    autoComplete="name"
                    value={dataCreateAccount.fullName}
                    onChange={(e) => handleChangeInput(e, 'fullName')}
                    className="pl-10"
                  />
                </div>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    disabled={isSubmitting}
                    placeholder={t('pages.register.email')}
                    autoComplete="email"
                    value={dataCreateAccount.email}
                    onChange={(e) => handleChangeInput(e, 'email')}
                    className="pl-10"
                  />
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="dateOfBirth"
                    className="block px-1 text-xs font-medium text-[var(--color-05)]"
                  >
                    {t('pages.register.dateOfBirth')}
                  </label>
                  <div className="relative">
                    <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                    <Input
                      id="dateOfBirth"
                      name="dateOfBirth"
                      type="date"
                      required
                      disabled={isSubmitting}
                      placeholder={t('pages.register.dateOfBirth')}
                      autoComplete="bday"
                      value={dataCreateAccount.dateOfBirth}
                      onChange={(e) => handleChangeInput(e, 'dateOfBirth')}
                      className="pl-10"
                    />
                  </div>
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                  <Input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    disabled={isSubmitting}
                    placeholder={t('pages.register.password')}
                    autoComplete="new-password"
                    value={dataCreateAccount.password}
                    onChange={(e) => handleChangeInput(e, 'password')}
                    className="pl-10"
                  />
                </div>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                  <Input
                    id="confirmPassword"
                    name="confirmPassword"
                    type="password"
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    disabled={isSubmitting}
                    placeholder={t('pages.register.confirmPassword')}
                    autoComplete="new-password"
                    value={dataCreateAccount.confirmPassword}
                    onChange={(e) => handleChangeInput(e, 'confirmPassword')}
                    className="pl-10"
                  />
                </div>
                <div className="pt-1">
                  <Button type="submit" size="full" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>{t('pages.register.submitting')}</span>
                      </>
                    ) : (
                      t('pages.register.submitBtn')
                    )}
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
          <CardFooter className="flex w-full justify-center px-4 pt-2 text-center sm:px-6">
            {pendingVerification ? (
              <button
                type="button"
                onClick={() => {
                  setPendingVerification(null);
                  setResendFeedback(null);
                  resetCooldown();
                }}
                className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--ink-accent)] hover:underline"
              >
                {t('pages.register.useAnotherEmail')}
              </button>
            ) : (
              <p className="flex flex-wrap items-center justify-center text-sm text-[var(--color-05)]">
                <span className="pr-1">{t('pages.register.hasAccount')}</span>
                <Link
                  to="/login"
                  className="inline-flex min-h-[44px] items-center font-medium text-[var(--ink-accent)] hover:underline"
                >
                  {t('pages.register.signIn')}
                </Link>
              </p>
            )}
          </CardFooter>
        </Card>
      </div>
      <BaseDialog
        dialogList={dialogList}
        onCancel={handleCloseDialog}
        onSubmit={handleCloseDialog}
      />
    </main>
  );
}
