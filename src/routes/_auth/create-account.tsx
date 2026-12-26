import { createFileRoute, Link } from '@tanstack/react-router';
import dayjs from 'dayjs';
import {
  ArrowLeft,
  Calendar,
  Lock,
  Mail,
  UserRound,
  UserRoundPlus,
  Users,
} from 'lucide-react';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

import axios from '@/lib/axios';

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

import { API_URL } from '@/constants/api-config';
import { DATE_FORMAT } from '@/constants/date-format';
import { isApiError } from '@/utils/error';

import { ICreateAccountType, IGenderType } from '@/types/model/auth';

const RESERVED_USERNAMES = new Set([
  'login',
  'create-account',
  'forgot-password',
  'reset-password',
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

export const Route = createFileRoute('/_auth/create-account')({
  head: () => ({
    meta: [{ title: 'Create Account | Code & Cafe' }],
  }),
  component: CreateAccountPage,
});

function CreateAccountPage() {
  const { t } = useTranslation();
  const [dialogList, setDialogList] = useState({
    visible: false,
    message: '',
    title: '',
    submitBtn: 'OK',
  });

  const cloneCreateAccount = {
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

  const handleSubmit = () => {
    setDialogList((prev) => ({
      ...prev,
      visible: false,
    }));
  };

  const handleUploadImage = async (file: string) => {
    setDataCreateAccount((prev) => ({ ...prev, avatarImageUrl: file }));
  };

  const handleCreateAccount = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedUsername = dataCreateAccount.username.trim();
    if (!USERNAME_PATTERN.test(trimmedUsername)) {
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message: t('pages.register.invalidUsername'),
        title: t('errors.errorBadge'),
        submitBtn: 'OK',
      }));
      return;
    }
    if (RESERVED_USERNAMES.has(trimmedUsername.toLowerCase())) {
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message: t('pages.register.reservedUsername', {
          username: trimmedUsername,
        }),
        title: t('errors.errorBadge'),
        submitBtn: 'OK',
      }));
      return;
    }
    if (dataCreateAccount.password !== dataCreateAccount.confirmPassword) {
      setDialogList((prev) => ({
        ...prev,
        visible: true,
        message: t('pages.register.passwordMismatch'),
        title: t('errors.errorBadge'),
        submitBtn: 'OK',
      }));
      return;
    }

    const fallbackAvatar = `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(trimmedUsername)}`;
    const payload = {
      username: trimmedUsername,
      password: dataCreateAccount.password,
      confirmPassword: dataCreateAccount.confirmPassword,
      fullName: dataCreateAccount.fullName.trim(),
      email: dataCreateAccount.email.trim(),
      dateOfBirth: dayjs(dataCreateAccount.dateOfBirth).format(
        DATE_FORMAT.SERVER_DATE,
      ),
      avatarImageUrl: dataCreateAccount.avatarImageUrl || fallbackAvatar,
    };
    try {
      await axios.post(API_URL.CREATE_USER, payload);
      window.location.href = '/login';
      setDataCreateAccount({
        username: '',
        password: '',
        confirmPassword: '',
        fullName: '',
        email: '',
        dateOfBirth: '',
        avatarImageUrl: '',
      });
    } catch (error: unknown) {
      let message = 'Unable to create account. Please check your details.';
      if (isApiError(error) && error.message) {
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
              {t('pages.register.title')}
            </h1>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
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
                <Select>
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
                  placeholder={t('pages.register.confirmPassword')}
                  autoComplete="new-password"
                  value={dataCreateAccount.confirmPassword}
                  onChange={(e) => handleChangeInput(e, 'confirmPassword')}
                  className="pl-10"
                />
              </div>
              <div className="pt-1">
                <Button type="submit" size="full">
                  {t('pages.register.submitBtn')}
                </Button>
              </div>
            </form>
          </CardContent>
          <CardFooter className="flex w-full justify-center px-4 pt-2 text-center sm:px-6">
            <p className="flex flex-wrap items-center justify-center text-sm text-[var(--color-05)]">
              <span className="pr-1">{t('pages.register.hasAccount')}</span>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center font-medium text-[var(--ink-accent)] hover:underline"
              >
                {t('pages.register.signIn')}
              </Link>
            </p>
          </CardFooter>
        </Card>
      </div>
      <BaseDialog dialogList={dialogList} onSubmit={handleSubmit} />
    </main>
  );
}
