import {
  createFileRoute,
  Link,
  useNavigate,
  useRouter,
} from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  MailWarning,
  RefreshCw,
  UserRound,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import {
  getRuntimeApiUrl,
  getRuntimeSsoAccountUrl,
} from '@/lib/runtime-config';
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

import { login, setUsername } from '@/store/auth.store';

import {
  getProfileRequest,
  loginRequest,
  resendVerificationRequest,
} from '@/requests/auth/loginRequest';
import { extractApiError, isEmailNotVerifiedError } from '@/utils/error';

import { ISelect } from '@/types/common/components';
import { ILoginType } from '@/types/model/auth';

type LoginSearch = {
  error?: string;
  token?: string;
  userId?: string;
  redirect?: string;
  verified?: string | number;
};

interface IUnverifiedLoginNotice {
  identifier: string;
  maskedEmail?: string;
}

function normalizeVerifiedSearchParam(raw: unknown): 1 | undefined {
  if (raw === 1 || raw === true) {
    return 1;
  }
  if (typeof raw === 'string') {
    const trimmed = raw.trim().toLowerCase();
    return trimmed === '1' || trimmed === 'true' ? 1 : undefined;
  }
  return undefined;
}

export const Route = createFileRoute('/_auth/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    error: typeof search.error === 'string' ? search.error : undefined,
    token: typeof search.token === 'string' ? search.token : undefined,
    userId: typeof search.userId === 'string' ? search.userId : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
    verified: normalizeVerifiedSearchParam(search.verified),
  }),
  head: () => ({
    meta: [{ title: 'Sign In | Code & Cafe' }],
  }),
  component: LoginPage,
});

function LoginPage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const router = useRouter();
  const {
    error: ssoError,
    token: ssoToken,
    userId: ssoUserId,
    redirect: redirectParam,
    verified: verifiedParam,
  } = Route.useSearch();

  const [, setCookie] = useCookies([
    'userId',
    'userRole',
    'ssoToken',
    'accessToken',
    'isLoggedIn',
    'username',
  ]);
  const { t } = useTranslation();
  const { currentLocale: language, changeLanguage } = useLocale();

  const safeRedirectPath =
    redirectParam &&
    redirectParam.startsWith('/') &&
    !redirectParam.startsWith('//')
      ? redirectParam
      : '/';

  const isAccountVerified =
    verifiedParam === 1 || verifiedParam === '1' || verifiedParam === 'true';

  const [dataLogin, setDataLogin] = useState<ILoginType>({
    username: '',
    password: '',
  });
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'Submit',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSSOLoading, setIsSSOLoading] = useState(false);
  const [unverifiedNotice, setUnverifiedNotice] =
    useState<IUnverifiedLoginNotice | null>(null);
  const [isResendingActivation, setIsResendingActivation] = useState(false);
  const [resendFeedback, setResendFeedback] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const { cooldownSeconds, isCoolingDown, startCooldown, resetCooldown } =
    useResendCooldown();

  const languageList = useMemo(
    () => [
      { name: t('common.language.en'), value: 'en' },
      { name: t('common.language.vi'), value: 'vi' },
      { name: t('common.language.ja'), value: 'ja' },
    ],
    [t],
  );

  const selectedStatus = languageList.find((item) => item.value === language);

  // Handle SSO callback
  useEffect(() => {
    if (ssoToken && ssoUserId) {
      const cookieOpts = { path: '/', maxAge: 30 * 24 * 60 * 60 };
      setCookie('userId', ssoUserId, cookieOpts);
      setCookie('ssoToken', ssoToken, cookieOpts);
      setCookie('accessToken', ssoToken, cookieOpts);
      setCookie('isLoggedIn', true, cookieOpts);
      dispatch(login(ssoUserId));

      getProfileRequest(ssoToken)
        .then((profile) => {
          if (profile?.username) {
            setCookie('username', profile.username, cookieOpts);
            dispatch(setUsername(profile.username));
          }
        })
        .catch(() => {})
        .finally(() => {
          void router.navigate({ href: safeRedirectPath, replace: true });
        });
    }
  }, [ssoToken, ssoUserId, dispatch, router, setCookie, safeRedirectPath]);

  // Show SSO error if present
  useEffect(() => {
    if (ssoError === 'auth_failed') {
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message: t('pages.login.sso_error'),
        title: 'Authentication Error',
        submitBtn: 'OK',
      }));
      void navigate({ to: '/login', search: {}, replace: true });
    }
  }, [ssoError, t, navigate]);

  const handleChangeInput = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: string,
  ) => {
    setDataLogin((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const onChangeLanguage = (value: string) => {
    changeLanguage(value);
  };

  const handleCloseDialog = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    const payload = {
      username: dataLogin.username.trim(),
      password: dataLogin.password,
    };

    setIsSubmitting(true);
    setResendFeedback(null);
    try {
      const response = await loginRequest(payload);
      const userId = response.userId;
      const userRole = response.userRole;
      const token = response.token;
      const cookieOpts = { path: '/', maxAge: 30 * 24 * 60 * 60 };

      let canonicalUsername = payload.username;
      if (token) {
        setCookie('accessToken', token, cookieOpts);
        try {
          const profile = await getProfileRequest(token);
          if (profile?.username) {
            canonicalUsername = profile.username;
          }
        } catch {
          // Fallback to submitted username if profile fetch fails
        }
      }

      setCookie('userId', userId, cookieOpts);
      if (userRole) {
        setCookie('userRole', userRole, cookieOpts);
      }
      setCookie('username', canonicalUsername, cookieOpts);
      setCookie('isLoggedIn', true, cookieOpts);

      dispatch(login(userId));
      dispatch(setUsername(canonicalUsername));
      setUnverifiedNotice(null);
      resetCooldown();
      setDataLogin({
        username: '',
        password: '',
      });
      window.location.href = safeRedirectPath;
    } catch (error: unknown) {
      const errorInfo = extractApiError(error);
      if (
        (errorInfo.status === 403 || errorInfo.status === undefined) &&
        isEmailNotVerifiedError(error)
      ) {
        setUnverifiedNotice({
          identifier: payload.username,
          maskedEmail: errorInfo.email,
        });
        setResendFeedback(null);
        return;
      }

      setUnverifiedNotice(null);
      const message = errorInfo.message || t('pages.login.login_failed');
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message,
        title: t('errors.errorBadge'),
        submitBtn: t('common.close'),
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendActivation = async () => {
    if (!unverifiedNotice || isResendingActivation || isCoolingDown) {
      return;
    }

    const identifier = dataLogin.username.trim() || unverifiedNotice.identifier;
    if (!identifier) {
      return;
    }

    setIsResendingActivation(true);
    setResendFeedback(null);
    try {
      await resendVerificationRequest({
        identifier,
        locale: language,
      });
      setResendFeedback({
        kind: 'success',
        text: t('pages.login.resendActivationSent'),
      });
      startCooldown();
    } catch (error: unknown) {
      const errorInfo = extractApiError(error);
      setResendFeedback({
        kind: 'error',
        text: errorInfo.message || t('pages.login.resendActivationError'),
      });
    } finally {
      setIsResendingActivation(false);
    }
  };

  const handleSSOLogin = () => {
    setIsSSOLoading(true);
    const apiBaseUrl = getRuntimeApiUrl();
    window.location.href = `${apiBaseUrl}/auth/rauthy`;
  };

  const ssoAccountUrl = getRuntimeSsoAccountUrl();

  return (
    <main className="flex flex-1 flex-col justify-center px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mx-auto w-full max-w-sm">
        <Link
          to="/"
          className="mb-4 inline-flex min-h-[44px] items-center gap-2 text-sm text-[var(--color-05)] transition-colors hover:text-[var(--color-01)] sm:mb-6"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span suppressHydrationWarning>{t('pages.register.backToSite')}</span>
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
              {t('pages.login.title')}
            </h1>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            {isAccountVerified && !unverifiedNotice && (
              <div
                role="status"
                className="mb-5 flex items-start gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3.5 text-left"
              >
                <CheckCircle2
                  className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="text-sm font-semibold text-emerald-800 dark:text-emerald-200">
                    {t('pages.login.verifiedBannerTitle')}
                  </p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300">
                    {t('pages.login.verifiedBannerDesc')}
                  </p>
                </div>
              </div>
            )}

            {unverifiedNotice && (
              <div
                role="alert"
                className="mb-5 space-y-3 rounded-xl border border-amber-500/45 bg-amber-500/10 p-4 text-left dark:border-amber-400/35 dark:bg-amber-500/15"
              >
                <div className="flex items-start gap-2.5">
                  <MailWarning
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">
                      {t('pages.login.unverifiedTitle')}
                    </p>
                    <p className="text-xs leading-relaxed text-amber-800 dark:text-amber-200">
                      {t('pages.login.unverifiedDesc')}
                    </p>
                    {unverifiedNotice.maskedEmail && (
                      <p className="break-all pt-0.5 text-xs font-semibold text-amber-950 dark:text-amber-100">
                        {t('pages.login.unverifiedEmailHint', {
                          email: unverifiedNotice.maskedEmail,
                        })}
                      </p>
                    )}
                  </div>
                </div>

                {resendFeedback && (
                  <div
                    role={resendFeedback.kind === 'error' ? 'alert' : 'status'}
                    className={
                      resendFeedback.kind === 'success'
                        ? 'flex items-start gap-2 rounded-lg border border-emerald-500/35 bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-800 dark:text-emerald-200'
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

                <Button
                  type="button"
                  variant="outline"
                  size="full"
                  disabled={isResendingActivation || isCoolingDown}
                  onClick={handleResendActivation}
                  className="border-amber-600/40 bg-[var(--surface-card)] text-amber-900 hover:bg-amber-500/15 hover:text-amber-950 dark:border-amber-400/40 dark:text-amber-100 dark:hover:bg-amber-400/20"
                >
                  {isResendingActivation ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>{t('pages.login.resendingActivation')}</span>
                    </>
                  ) : isCoolingDown ? (
                    <>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>
                        {t('pages.login.resendCooldown', {
                          seconds: cooldownSeconds,
                        })}
                      </span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="h-4 w-4" aria-hidden="true" />
                      <span>{t('pages.login.resendActivationBtn')}</span>
                    </>
                  )}
                </Button>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-5">
              <div className="relative">
                <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                <Input
                  id="username"
                  name="username"
                  type="text"
                  required
                  disabled={isSubmitting}
                  placeholder={t('pages.login.user_name')}
                  autoComplete="username"
                  value={dataLogin.username}
                  onChange={(e) => handleChangeInput(e, 'username')}
                  className="pl-10"
                />
              </div>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-70" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  disabled={isSubmitting}
                  placeholder={t('pages.login.password')}
                  autoComplete="current-password"
                  value={dataLogin.password}
                  onChange={(e) => handleChangeInput(e, 'password')}
                  className="pl-10"
                />
              </div>
              <div>
                <Button type="submit" size="full" disabled={isSubmitting}>
                  {isSubmitting ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      <span>{t('pages.login.submitting')}</span>
                    </>
                  ) : (
                    t('pages.login.submitBtn')
                  )}
                </Button>
              </div>
            </form>

            {/* SSO Login Section */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300 dark:border-gray-700" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-card px-2 text-[var(--color-05)]">
                    {t('pages.login.or_continue_with')}
                  </span>
                </div>
              </div>
              <div className="mt-5">
                <Button
                  type="button"
                  variant="outline"
                  size="full"
                  onClick={handleSSOLogin}
                  disabled={isSSOLoading}
                  className="flex items-center justify-center gap-2 border-2 border-[var(--color-01)] hover:bg-black/5 dark:hover:bg-white/10"
                >
                  <KeyRound className="h-4 w-4" />
                  {isSSOLoading
                    ? t('pages.login.redirecting')
                    : t('pages.login.sso_login')}
                </Button>
                {ssoAccountUrl && (
                  <div className="mt-2 text-center">
                    <a
                      href={ssoAccountUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center text-xs text-[var(--color-05)] underline-offset-4 hover:text-[var(--color-01)] hover:underline"
                    >
                      {t('pages.login.sso_account_portal')}
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <div className="whitespace-nowrap text-sm text-[var(--color-01)]">
                {t('pages.login.language')}
              </div>
              <Select value={language} onValueChange={onChangeLanguage}>
                <SelectTrigger
                  aria-label={t('pages.login.language')}
                  className="w-full min-w-0"
                >
                  <SelectValue>
                    {selectedStatus && (
                      <div className="flex items-center gap-2">
                        <span>{selectedStatus.name}</span>
                      </div>
                    )}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {languageList.map((item: ISelect, index) => (
                      <SelectItem key={index} value={item.value}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
          <CardFooter className="flex w-full flex-col items-center gap-1 px-4 pt-2 text-center sm:px-6">
            <Link
              to="/forgot-password"
              className="inline-flex min-h-[44px] items-center text-sm text-[var(--color-01)] hover:underline"
            >
              {t('pages.login.forgot_password')}
            </Link>
            <p className="flex flex-wrap items-center justify-center text-sm text-[var(--color-05)]">
              <span className="pr-1">{t('pages.login.no_account')}</span>
              <Link
                to="/create-account"
                className="inline-flex min-h-[44px] items-center font-medium text-[var(--ink-accent)] hover:underline"
              >
                {t('pages.login.sign_up')}
              </Link>
            </p>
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
