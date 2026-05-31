'use client';

import { Lock, UserRound, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useMemo, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useDispatch } from 'react-redux';

import '@/styles/components/login-form.scss';

import { useLocale } from '@/hooks/useLocale';

import BaseDialog from '@/components/base/BaseDialog';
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

import { login } from '@/store/auth.store';

import { loginRequest } from '@/requests/auth/loginRequest';
import { isApiError } from '@/utils/error';

import { ISelect } from '@/types/common/components';
import { ILoginType } from '@/types/model/auth';

// Backend API URL - can be overridden by env var
const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

export default function LoginPage() {
  const dispatch = useDispatch();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [cookies, setCookie] = useCookies(['userId', 'userRole', 'locale']);
  const { t, i18n } = useTranslation();
  const { changeLanguage, currentLocale } = useLocale();

  // Check for SSO error from URL
  const ssoError = searchParams.get('error');
  const ssoToken = searchParams.get('token');
  const ssoUserId = searchParams.get('userId');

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
  const [isSSOLoading, setIsSSOLoading] = useState(false);

  const [language, setLanguage] = useState(cookies.locale || 'en');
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
      // Store SSO token and userId
      setCookie('userId', ssoUserId, { path: '/' });
      setCookie('ssoToken', ssoToken, { path: '/' });
      dispatch(login(ssoUserId));

      // Clean URL and redirect
      router.replace('/');
    }
  }, [ssoToken, ssoUserId, dispatch, router, setCookie]);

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
      // Clean URL parameter
      router.replace('/login');
    }
  }, [ssoError, t, router]);

  const handleChangeInput = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: string,
  ) => {
    setDataLogin((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const onChangeLanguage = (value: string) => {
    setLanguage(value);
    changeLanguage(value);
  };

  const handleSubmit = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const payload = {
      username: dataLogin.username,
      password: dataLogin.password,
    };
    try {
      const response = await loginRequest(payload);
      const userId = response.userId;
      const userRole = response.userRole;

      setCookie('userId', userId, { path: '/' });
      setCookie('userRole', userRole, { path: '/' });

      window.location.href = '/';
      setDataLogin({
        username: '',
        password: '',
      });

      dispatch(login(userId));
    } catch (error: unknown) {
      let message = '';
      if (isApiError(error)) {
        message = error.message;
      }
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message,
        title: 'Error',
        submitBtn: 'Submit',
      }));
    }
  };

  // Handle SSO login
  const handleSSOLogin = () => {
    setIsSSOLoading(true);
    // Redirect to backend OAuth endpoint
    window.location.href = `${API_URL}/auth/authentik`;
  };

  return (
    <div className="flex h-screen flex-1 flex-col justify-center px-6 py-12 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-sm">
        <h1 className="text-center text-4xl font-bold text-[var(--color-01)]">
          CNC BLOG
        </h1>
      </div>

      <div className="mt-10 sm:mx-auto sm:w-full sm:max-w-sm">
        <Card className="shadow-2xl backdrop-blur-md">
          <CardHeader>
            <h2 className="text-center text-xl font-bold leading-9 tracking-tight text-[var(--color-01)]">
              {t('pages.login.title')}
            </h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-6">
              <div className="relative">
                <UserRound className="absolute inset-y-2 left-2" />
                <Input
                  id="username"
                  name="username"
                  type="text"
                  required
                  placeholder={t('pages.login.user_name')}
                  autoComplete="username"
                  value={dataLogin.username}
                  onChange={(e) => handleChangeInput(e, 'username')}
                  className="pl-10"
                />
              </div>
              <div className="relative">
                <Lock className="absolute inset-y-2 left-2" />
                <Input
                  id="password"
                  name="password"
                  type="password"
                  required
                  placeholder={t('pages.login.password')}
                  autoComplete="current-password"
                  value={dataLogin.password}
                  onChange={(e) => handleChangeInput(e, 'password')}
                  className="pl-10"
                />
              </div>
              <div>
                <Button type="submit" size="full">
                  {t('pages.login.submitBtn')}
                </Button>
              </div>
            </form>

            {/* SSO Login Section */}
            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-300" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="bg-white px-2 text-gray-500 dark:bg-gray-900">
                    {t('pages.login.or_continue_with')}
                  </span>
                </div>
              </div>
              <div className="mt-6">
                <Button
                  type="button"
                  variant="outline"
                  size="full"
                  onClick={handleSSOLogin}
                  disabled={isSSOLoading}
                  className="flex items-center justify-center gap-2 border-2 border-[var(--color-01)] hover:bg-[var(--color-01)]/10"
                >
                  <KeyRound className="h-4 w-4" />
                  {isSSOLoading ? 'Redirecting...' : t('pages.login.sso_login')}
                </Button>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-center gap-4">
              <div className="mb-2 whitespace-nowrap text-sm text-[var(--color-01)]">
                {t('pages.login.language')}
              </div>
              <Select value={language} onValueChange={onChangeLanguage}>
                <SelectTrigger className="w-full">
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
          <CardFooter>
            <div>
              <Link
                href={{ pathname: '/forgot-password' }}
                className="mt-10 text-center text-sm text-[var(--color-01)] hover:underline"
              >
                {t('pages.login.forgot_password')}
              </Link>
              <p className="dark:text-dark-6 text-sm text-gray-500">
                <span className="pr-0.5">{t('pages.login.no_account')}</span>
                <Link
                  href={{ pathname: '/create-account' }}
                  className="text-primary hover:underline"
                >
                  {t('pages.login.sign_up')}
                </Link>
              </p>
            </div>
          </CardFooter>
        </Card>
      </div>
      <BaseDialog dialogList={dialogList} onSubmit={handleSubmit} />
    </div>
  );
}
