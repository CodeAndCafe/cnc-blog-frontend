'use client';

import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import {
  Bell,
  Globe,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  Palette,
  Sun,
} from 'lucide-react';
import React, {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';

import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import { useInitialAuth } from '@/hooks/useAuthViewer';
import { LOCALE_OPTIONS, useLocale } from '@/hooks/useLocale';

import BrandLogo from '@/components/brand/BrandLogo';
import { ChatUserAvatar } from '@/components/chat/ChatAvatar';

import { login, logout, setProfileMeta, setUsername } from '@/store/auth.store';

import * as httpCode from '@/constants/enum/httpStatus';
import { useChatMeta } from '@/providers/ChatProvider';
import { useTheme } from '@/providers/theme-provider';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';
import type { HeaderMobileNavItem } from '@/templates/HeaderMobileDrawer';
import { isApiError } from '@/utils/error';
import { decodeJwtUser } from '@/utils/post-ownership';
import { isUuidV7 } from '@/utils/uuid';

import type { IUserState } from '@/types/store';

const LazyNotificationBell = lazy(async () => {
  const [mod] = await Promise.all([
    import('@/components/notifications/NotificationBell'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
});

const loadLanguageSwitcherModule = async () => {
  const [mod] = await Promise.all([
    import('@/components/language-switcher'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
};

const LazyLanguageSwitcher = lazy(loadLanguageSwitcherModule);

const loadThemeSwitcherModule = async () => {
  const [mod] = await Promise.all([
    import('@/components/theme-switcher'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
};

const LazyThemeSwitcher = lazy(loadThemeSwitcherModule);

const loadMobileDrawerModule = async () => {
  const [mod] = await Promise.all([
    import('@/templates/HeaderMobileDrawer'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
};

const LazyHeaderMobileDrawer = lazy(loadMobileDrawerModule);

function formatUnreadCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '';
  return count > 99 ? '99+' : String(count);
}

function isUnauthorizedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as {
    status?: unknown;
    statusCode?: unknown;
    response?: { status?: unknown };
  };
  const raw =
    candidate.status ?? candidate.statusCode ?? candidate.response?.status;
  const statusNum = typeof raw === 'number' ? raw : Number(raw);
  return statusNum === httpCode.UNAUTHENTICATED;
}

const DeferredLanguageSwitcher = React.memo(
  function DeferredLanguageSwitcher() {
    const { t } = useTranslation();
    const { currentLocale } = useLocale();
    const [activated, setActivated] = useState(false);
    const pendingOpenRef = useRef(false);
    const hostRef = useRef<HTMLSpanElement | null>(null);

    const activeOption =
      LOCALE_OPTIONS.find((item) => item.code === currentLocale) ??
      LOCALE_OPTIONS[0];

    const triggerAutoOpen = () => {
      if (!pendingOpenRef.current || !hostRef.current) return;
      const btn = hostRef.current.querySelector('button');
      if (btn && btn.getAttribute('aria-expanded') === 'false') {
        pendingOpenRef.current = false;
        btn.click();
      }
    };

    useEffect(() => {
      if (!activated || !pendingOpenRef.current) return;
      const rafId = window.requestAnimationFrame(triggerAutoOpen);
      return () => window.cancelAnimationFrame(rafId);
    }, [activated]);

    const fallbackButton = (
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={false}
        aria-label={`${activeOption.shortLabel} - ${t('common.language.switchAria')} (${activeOption.nativeLabel})`}
        title={`${t('common.language.label')}: ${activeOption.nativeLabel}`}
        onMouseEnter={() => {
          void loadLanguageSwitcherModule();
        }}
        onFocus={() => {
          void loadLanguageSwitcherModule();
        }}
        onClick={() => {
          pendingOpenRef.current = true;
          setActivated(true);
        }}
        className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold tracking-wide text-[var(--color-01)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
      >
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span suppressHydrationWarning>{activeOption.shortLabel}</span>
      </button>
    );

    if (!activated) {
      return fallbackButton;
    }

    return (
      <span
        ref={(node) => {
          hostRef.current = node;
          if (node && pendingOpenRef.current) {
            window.requestAnimationFrame(triggerAutoOpen);
          }
        }}
        className="inline-flex"
      >
        <Suspense fallback={fallbackButton}>
          <LazyLanguageSwitcher compact />
        </Suspense>
      </span>
    );
  },
);

const DeferredThemeSwitcher = React.memo(function DeferredThemeSwitcher() {
  const { t } = useTranslation();
  const { preset } = useTheme();
  const [activated, setActivated] = useState(false);
  const pendingOpenRef = useRef(false);
  const hostRef = useRef<HTMLSpanElement | null>(null);

  const activePresetName = t(`theme.presets.${preset}.name`, {
    defaultValue: preset,
  });

  const triggerAutoOpen = () => {
    if (!pendingOpenRef.current || !hostRef.current) return;
    const btn = hostRef.current.querySelector('button');
    if (btn && btn.getAttribute('aria-expanded') === 'false') {
      pendingOpenRef.current = false;
      btn.click();
    }
  };

  useEffect(() => {
    if (!activated || !pendingOpenRef.current) return;
    const rafId = window.requestAnimationFrame(triggerAutoOpen);
    return () => window.cancelAnimationFrame(rafId);
  }, [activated]);

  const fallbackButton = (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={false}
      aria-label={t('theme.triggerAria', { name: activePresetName })}
      title={t('theme.triggerTitle', { name: activePresetName })}
      onMouseEnter={() => {
        void loadThemeSwitcherModule();
      }}
      onFocus={() => {
        void loadThemeSwitcherModule();
      }}
      onClick={() => {
        pendingOpenRef.current = true;
        setActivated(true);
      }}
      className="relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-01)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
    >
      <Palette className="h-4 w-4" aria-hidden="true" />
      <span
        aria-hidden="true"
        className="absolute bottom-0.5 right-0.5 h-2 w-2 rounded-full bg-[var(--color-02)] ring-[1.5px] ring-[var(--color-11)]"
      />
    </button>
  );

  if (!activated) {
    return fallbackButton;
  }

  return (
    <span
      ref={(node) => {
        hostRef.current = node;
        if (node && pendingOpenRef.current) {
          window.requestAnimationFrame(triggerAutoOpen);
        }
      }}
      className="inline-flex"
    >
      <Suspense fallback={fallbackButton}>
        <LazyThemeSwitcher compact />
      </Suspense>
    </span>
  );
});

const NotificationBellFallback = React.memo(function NotificationBellFallback({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={t('notifications.bellAria', {
          defaultValue: 'Notifications',
        })}
        aria-expanded={false}
        aria-haspopup="true"
        className={
          compact
            ? 'relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-01)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]'
            : 'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] transition-colors hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]'
        }
      >
        <Bell
          className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
          aria-hidden="true"
        />
      </button>
    </div>
  );
});

const Header = React.memo(function Header() {
  const { t } = useTranslation();
  const initialAuth = useInitialAuth();
  const dispatch = useDispatch();
  const reduxUser = useSelector((state: IUserState) => state.user);
  const hydratedTokenRef = useRef<string | null>(null);
  const pathName = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const { totalUnread: chatUnreadCount } = useChatMeta();
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [cookies, setCookie, removeCookie] = useCookies([
    'userId',
    'userRole',
    'isLoggedIn',
    'accessToken',
    'ssoToken',
    'refreshToken',
    'username',
  ]);
  const [showMenu, setShowMenu] = useState(false);
  const [isDesktop, setIsDesktop] = useState(true);

  const rawToken = cookies.accessToken || cookies.ssoToken;
  const authToken =
    typeof rawToken === 'string'
      ? rawToken.trim()
      : rawToken
        ? String(rawToken).trim()
        : '';
  const isAuthenticated = mounted
    ? Boolean(authToken)
    : initialAuth.isAuthenticated;
  const currentUsername = mounted
    ? (cookies.username as string | undefined)?.trim() ||
      decodeJwtUser(authToken)?.username ||
      undefined
    : initialAuth.username || undefined;
  const isDark = mounted && resolvedTheme === 'dark';

  const menuList: HeaderMobileNavItem[] = [
    { name: t('header.about'), path: '/about' },
    { name: t('header.mobileApp'), path: '/app' },
    ...(isAuthenticated
      ? [
          { name: t('header.newsletter'), path: '/new-post' as const },
          { name: t('header.cvStudio'), path: '/cv-studio' as const },
          { name: t('header.interviews'), path: '/interviews' as const },
        ]
      : []),
  ];

  const menuMobileList: HeaderMobileNavItem[] = [
    { name: t('header.home'), path: '/' },
    { name: t('header.about'), path: '/about' },
    { name: t('header.mobileApp'), path: '/app' },
    ...(isAuthenticated
      ? [
          { name: t('header.newsletter'), path: '/new-post' as const },
          { name: t('header.cvStudio'), path: '/cv-studio' as const },
          { name: t('header.interviews'), path: '/interviews' as const },
          { name: t('header.messenger'), path: '/messenger' as const },
        ]
      : []),
  ];

  const isMessengerActive =
    pathName === '/messenger' || pathName.startsWith('/messenger/');
  const chatBadgeText = formatUnreadCount(chatUnreadCount);

  const isNavItemActive = (itemPath: string) =>
    itemPath === '/interviews'
      ? pathName === '/interviews' || pathName.startsWith('/interviews/')
      : itemPath === '/messenger'
        ? isMessengerActive
        : pathName === itemPath;

  const onToggleThemeMode = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const onLogout = async () => {
    try {
      const { logoutRequest } = await import('@/requests/auth/logoutRequest');
      await logoutRequest();
    } catch (error: unknown) {
      let message;
      if (isApiError(error)) {
        message = error.message;
      }
      console.log('Logout error:', message);
    } finally {
      removeCookie('accessToken', { path: '/' });
      removeCookie('ssoToken', { path: '/' });
      removeCookie('refreshToken', { path: '/' });
      removeCookie('userId', { path: '/' });
      removeCookie('userRole', { path: '/' });
      removeCookie('username', { path: '/' });
      removeCookie('isLoggedIn', { path: '/' });
      dispatch(logout());
      setShowMenu(false);
      void navigate({ to: '/login' });
    }
  };

  const handleOpenMenu = () => {
    void loadMobileDrawerModule();
    setShowMenu(true);
  };

  const handleCloseMenu = () => {
    setShowMenu(false);
  };

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      startTransition(() => {
        setMounted(true);
      });
      return;
    }
    const mq = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => {
      startTransition(() => {
        setIsDesktop(mq.matches);
      });
    };
    startTransition(() => {
      setMounted(true);
      setIsDesktop(mq.matches);
    });
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncViewport);
      return () => mq.removeEventListener('change', syncViewport);
    }
    mq.addListener(syncViewport);
    return () => mq.removeListener(syncViewport);
  }, []);

  useEffect(() => {
    if (!showMenu || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowMenu(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showMenu]);

  useEffect(() => {
    if (!mounted) return;
    const token = authToken;
    const hasValidV7UserId = isUuidV7(
      cookies.userId !== undefined && cookies.userId !== null
        ? String(cookies.userId)
        : '',
    );

    const clearStaleSession = () => {
      hydratedTokenRef.current = null;
      removeCookie('accessToken', { path: '/' });
      removeCookie('ssoToken', { path: '/' });
      removeCookie('refreshToken', { path: '/' });
      removeCookie('userId', { path: '/' });
      removeCookie('userRole', { path: '/' });
      removeCookie('username', { path: '/' });
      removeCookie('isLoggedIn', { path: '/' });
      dispatch(logout());
    };

    if (!token) {
      hydratedTokenRef.current = null;
      if (cookies.isLoggedIn || (cookies.userId && !hasValidV7UserId)) {
        clearStaleSession();
      }
      return;
    }

    if (
      !cookies.username ||
      !hasValidV7UserId ||
      hydratedTokenRef.current !== token
    ) {
      let cancelled = false;
      hydratedTokenRef.current = token;
      void import('@/requests/auth/loginRequest')
        .then(({ getProfileRequest }) => getProfileRequest())
        .then((profile) => {
          if (cancelled) return;
          const cookieOpts = { path: '/', maxAge: 30 * 24 * 60 * 60 };
          startTransition(() => {
            if (profile?.id && isUuidV7(profile.id)) {
              setCookie('userId', profile.id, cookieOpts);
              dispatch(login(profile.id));
            }
            if (profile?.username) {
              setCookie('username', profile.username, cookieOpts);
              dispatch(setUsername(profile.username));
            }
            if (profile) {
              dispatch(
                setProfileMeta({
                  username: profile.username ?? null,
                  fullName: profile.fullName ?? null,
                  avatarImageUrl: profile.avatarImageUrl ?? null,
                }),
              );
            }
          });
        })
        .catch((error: unknown) => {
          if (cancelled) return;
          if (isUnauthorizedError(error)) {
            clearStaleSession();
          }
        });
      return () => {
        cancelled = true;
      };
    }
  }, [
    mounted,
    authToken,
    cookies.isLoggedIn,
    cookies.username,
    cookies.userId,
    setCookie,
    removeCookie,
    dispatch,
  ]);

  useEffect(() => {
    setShowMenu(false);
  }, [pathName]);

  const isProfileActive =
    Boolean(currentUsername) && pathName === `/${currentUsername}`;

  return (
    <>
      <header className="cv-no-print sticky top-0 z-40 w-full shrink-0 transform-gpu border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 xl:px-12">
          {/* Left: Brand */}
          <Link
            to="/"
            aria-label="Code & Cafe - Home"
            className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)]"
          >
            <BrandLogo variant="horizontal" size="md" />
          </Link>

          {/* Center: Clean, Uniform Navigation Pills (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden min-w-0 items-center gap-1 lg:flex"
          >
            {menuList.map((item) => {
              const active = isNavItemActive(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex h-9 items-center whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                    active
                      ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                      : 'text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)]'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}
          </nav>

          {/* Right: Desktop Unified h-9 Rounded-Full Capsules */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {/* Utility Capsule: Chat, Notifications, Quick Mode, Theme Palette */}
            <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-1 shadow-sm">
              {isAuthenticated && (
                <>
                  <Link
                    to="/messenger"
                    aria-current={isMessengerActive ? 'page' : undefined}
                    aria-label={
                      chatUnreadCount > 0
                        ? t('header.messengerUnread', {
                            count: chatUnreadCount,
                          })
                        : t('header.messenger')
                    }
                    title={t('header.messenger')}
                    className={`relative inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                      isMessengerActive
                        ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                        : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)]'
                    }`}
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    {chatUnreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--surface-card)]">
                        {chatBadgeText}
                      </span>
                    )}
                  </Link>
                  {mounted && isDesktop ? (
                    <Suspense fallback={<NotificationBellFallback compact />}>
                      <LazyNotificationBell compact />
                    </Suspense>
                  ) : (
                    <NotificationBellFallback compact />
                  )}
                  <span
                    aria-hidden="true"
                    className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]"
                  />
                </>
              )}

              <DeferredLanguageSwitcher />
              <span
                aria-hidden="true"
                className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]"
              />

              <button
                type="button"
                aria-label={
                  isDark ? t('header.switchToLight') : t('header.switchToDark')
                }
                title={isDark ? t('header.lightMode') : t('header.darkMode')}
                onClick={onToggleThemeMode}
                suppressHydrationWarning
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--color-01)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
              >
                <Sun
                  className="hidden h-4 w-4 text-[var(--brand-amp)] dark:block"
                  aria-hidden="true"
                />
                <Moon
                  className="block h-4 w-4 text-[var(--brand-accent-ink)] dark:hidden"
                  aria-hidden="true"
                />
              </button>

              <DeferredThemeSwitcher />
            </div>

            {/* Account Capsule */}
            {isAuthenticated ? (
              <div className="inline-flex h-9 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-sm">
                {currentUsername && (
                  <>
                    <Link
                      to="/$username"
                      params={{ username: currentUsername }}
                      aria-current={isProfileActive ? 'page' : undefined}
                      className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                        isProfileActive
                          ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                          : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)]'
                      }`}
                    >
                      <ChatUserAvatar
                        user={{
                          username: currentUsername || '',
                          fullName: reduxUser.fullName || currentUsername || '',
                          avatarUrl: reduxUser.avatarImageUrl || '',
                        }}
                        fallbackName={
                          reduxUser.fullName || currentUsername || 'U'
                        }
                        size="xs"
                        priority
                        className="h-5 w-5 text-[10px]"
                      />
                      <span className="max-w-[116px] truncate xl:max-w-[140px]">
                        @{currentUsername}
                      </span>
                    </Link>
                    <span
                      aria-hidden="true"
                      className="h-4 w-px bg-[var(--border-subtle)]"
                    />
                  </>
                )}

                <button
                  type="button"
                  onClick={onLogout}
                  aria-label={t('header.logout')}
                  title={t('header.logout')}
                  className="inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-xs font-medium text-[var(--color-05)] transition-colors hover:bg-rose-500/10 hover:text-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                >
                  <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="hidden xl:inline" suppressHydrationWarning>
                    {t('header.logout')}
                  </span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full bg-[var(--color-03)] px-4 text-[13px] font-semibold text-[hsl(var(--primary-foreground))] shadow-sm transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)]"
                suppressHydrationWarning
              >
                {t('header.login')}
              </Link>
            )}
          </div>

          {/* Right: Mobile Controls (< lg) */}
          <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
            {isAuthenticated && (
              <>
                <Link
                  to="/messenger"
                  aria-current={isMessengerActive ? 'page' : undefined}
                  aria-label={
                    chatUnreadCount > 0
                      ? t('header.messengerUnread', { count: chatUnreadCount })
                      : t('header.messenger')
                  }
                  title={t('header.messenger')}
                  className={`relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                    isMessengerActive
                      ? 'border-[var(--brand-accent-ink)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
                  }`}
                >
                  <MessageCircle
                    className="h-[18px] w-[18px]"
                    aria-hidden="true"
                  />
                  {chatUnreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--color-11)]">
                      {chatBadgeText}
                    </span>
                  )}
                </Link>
                {mounted && !isDesktop ? (
                  <Suspense fallback={<NotificationBellFallback />}>
                    <LazyNotificationBell />
                  </Suspense>
                ) : (
                  <NotificationBellFallback />
                )}
              </>
            )}

            <button
              type="button"
              aria-label={t('header.openMenu')}
              aria-expanded={showMenu}
              onClick={handleOpenMenu}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] transition-colors hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {mounted && showMenu && (
        <Suspense fallback={null}>
          <LazyHeaderMobileDrawer
            menuMobileList={menuMobileList}
            isNavItemActive={isNavItemActive}
            chatUnreadCount={chatUnreadCount}
            chatBadgeText={chatBadgeText}
            isAuthenticated={isAuthenticated}
            currentUsername={currentUsername}
            fullName={reduxUser.fullName}
            avatarImageUrl={reduxUser.avatarImageUrl}
            onClose={handleCloseMenu}
            onLogout={onLogout}
          />
        </Suspense>
      )}
    </>
  );
});

export default Header;
