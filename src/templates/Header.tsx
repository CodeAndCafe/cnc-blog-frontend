'use client';

import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import React, {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useRef,
  useState,
} from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import { ensureLocaleLoaded } from '@/lib/i18n/loader';
import {
  clearProfileSyncRecord,
  hasFreshProfileSync,
  useAuthViewer,
  writeProfileSyncRecord,
} from '@/hooks/useAuthViewer';
import { LOCALE_OPTIONS, useLocale } from '@/hooks/useLocale';

import BrandLogo from '@/components/brand/BrandLogo';

import { login, logout, setProfileMeta, setUsername, useDispatch, useSelector } from '@/store/auth.store';

import * as httpCode from '@/constants/enum/httpStatus';
import { useChatTotalUnread } from '@/providers/ChatProvider';
import {
  useNotificationUnreadCount,
  useRequestNotificationRuntime,
} from '@/providers/NotificationProvider';
import { useTheme } from '@/providers/theme-provider';
import { ensureRoutesExtraStylesheetLoaded } from '@/styles/stylesheet-loader';
import type { HeaderMobileNavItem } from '@/templates/HeaderMobileDrawer';
import HeaderMoreMenu from '@/templates/HeaderMoreMenu';
import { isApiError } from '@/utils/error';
import { buildOptimizedImageUrl } from '@/utils/image-opt';
import { resolvePostCoverUrl } from '@/utils/post-ownership';
import { getAvatarInitials } from '@/utils/realtimeUi';
import { isUuidV7 } from '@/utils/uuid';

import type { IUserState } from '@/types/store';

function HeaderUserAvatar({
  avatarUrl,
  displayName,
}: {
  avatarUrl?: string | null;
  displayName: string;
}) {
  const [failed, setFailed] = useState(false);
  const rawUrl = resolvePostCoverUrl(avatarUrl || undefined);
  const src = rawUrl
    ? buildOptimizedImageUrl(rawUrl, 64, { quality: 75 })
    : '';
  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={displayName}
        width={20}
        height={20}
        loading="eager"
        decoding="sync"
        onError={() => setFailed(true)}
        className="h-5 w-5 shrink-0 rounded-full border border-foreground/20 object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/[0.08] text-[10px] font-bold text-[var(--ink-accent)]"
    >
      {getAvatarInitials(displayName)}
    </span>
  );
}

const loadNotificationBellModule = async () => {
  const [mod] = await Promise.all([
    import('@/components/notifications/NotificationBell'),
    ensureLocaleLoaded(),
    ensureRoutesExtraStylesheetLoaded(),
  ]);
  return mod;
};

const LazyNotificationBell = lazy(loadNotificationBellModule);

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
        className="cnc-lang-btn"
      >
        <svg className="h-3.5 w-3.5 shrink-0" aria-hidden="true">
          <use href="/s.svg#glb" />
        </svg>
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
      className="cnc-icon-btn"
    >
      <svg className="h-4 w-4" aria-hidden="true">
        <use href="/s.svg#pal" />
      </svg>
      <span aria-hidden="true" className="cnc-th-dot" />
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

const DeferredNotificationBell = React.memo(function DeferredNotificationBell({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const unreadCount = useNotificationUnreadCount();
  const requestNotificationRuntime = useRequestNotificationRuntime();
  const [activated, setActivated] = useState(false);
  const pendingOpenRef = useRef(false);
  const hostRef = useRef<HTMLSpanElement | null>(null);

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

  const badgeText = formatUnreadCount(unreadCount);

  const fallbackButton = (
    <div className="relative">
      <button
        type="button"
        aria-label={
          unreadCount > 0
            ? t('notifications.bellUnreadAria', {
                count: unreadCount,
                defaultValue: `Notifications (${unreadCount} unread)`,
              })
            : t('notifications.bellAria', {
                defaultValue: 'Notifications',
              })
        }
        aria-expanded={false}
        aria-haspopup="true"
        onMouseEnter={() => {
          requestNotificationRuntime();
          void loadNotificationBellModule();
        }}
        onFocus={() => {
          requestNotificationRuntime();
          void loadNotificationBellModule();
        }}
        onClick={() => {
          requestNotificationRuntime();
          pendingOpenRef.current = true;
          setActivated(true);
        }}
        className={
          compact
            ? 'relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--color-01)] transition-colors hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]'
            : 'relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] transition-colors hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]'
        }
      >
        <svg
          className={compact ? 'h-4 w-4' : 'h-[18px] w-[18px]'}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {unreadCount > 0 && (
          <span
            className={`absolute inline-flex items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--surface-card)] ${
              compact
                ? '-right-0.5 -top-0.5 min-h-[16px] min-w-[16px]'
                : '-right-1 -top-1 min-h-[18px] min-w-[18px]'
            }`}
          >
            {badgeText}
          </span>
        )}
      </button>
    </div>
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
        <LazyNotificationBell compact={compact} />
      </Suspense>
    </span>
  );
});

const Header = React.memo(function Header() {
  const { t } = useTranslation();
  const viewer = useAuthViewer();
  const dispatch = useDispatch();
  const reduxUser = useSelector((state: IUserState) => state.user);
  const hydratedTokenRef = useRef<string | null>(null);
  const pathName = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const chatUnreadCount = useChatTotalUnread();
  const { setTheme, resolvedTheme } = useTheme();
  const [cookies, setCookie, removeCookie] = useCookies([
    'userId',
    'userRole',
    'isLoggedIn',
    'username',
  ]);
  const [showMenu, setShowMenu] = useState(false);

  const mounted = viewer.mounted;
  const authToken = viewer.token;
  const isAuthenticated = viewer.isAuthenticated;
  const currentUsername = viewer.username || undefined;
  const isDark = mounted && resolvedTheme === 'dark';

  const menuList: HeaderMobileNavItem[] = [
    { name: t('header.about'), path: '/about' },
    { name: t('header.mobileApp'), path: '/app' },
    { name: t('header.miniGame'), path: '/mini-game' },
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
    { name: t('header.miniGame'), path: '/mini-game' },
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
        : itemPath === '/mini-game'
          ? pathName === '/mini-game' || pathName.startsWith('/mini-game/')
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
      clearProfileSyncRecord();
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
      clearProfileSyncRecord();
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

    const cookieUserIdStr = hasValidV7UserId ? String(cookies.userId).trim() : '';
    const cookieUsernameStr =
      typeof cookies.username === 'string' ? cookies.username.trim() : '';
    const hasIdentityCookies = Boolean(hasValidV7UserId && cookieUsernameStr);

    if (
      hasIdentityCookies &&
      hasFreshProfileSync(cookieUserIdStr, cookieUsernameStr, token)
    ) {
      hydratedTokenRef.current = token;
      return;
    }

    if (
      !hasIdentityCookies ||
      hydratedTokenRef.current !== token
    ) {
      let cancelled = false;
      let idleId: number | null = null;
      let timerId: ReturnType<typeof setTimeout> | null = null;
      hydratedTokenRef.current = token;

      const runProfileSync = () => {
        if (cancelled) return;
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
                if (profile.id && isUuidV7(profile.id) && profile.username) {
                  writeProfileSyncRecord(profile.id, profile.username, token);
                }
              }
            });
          })
          .catch((error: unknown) => {
            if (cancelled) return;
            if (isUnauthorizedError(error)) {
              clearStaleSession();
            }
          });
      };

      if (!hasIdentityCookies || typeof window === 'undefined') {
        runProfileSync();
      } else {
        // Identity cookies are already valid; defer optional avatar/name sync past first paint
        const win = window as Window & {
          requestIdleCallback?: (
            cb: IdleRequestCallback,
            opts?: IdleRequestOptions,
          ) => number;
          cancelIdleCallback?: (id: number) => void;
        };
        if (typeof win.requestIdleCallback === 'function') {
          idleId = win.requestIdleCallback(runProfileSync, { timeout: 2500 });
        } else {
          timerId = setTimeout(runProfileSync, 1500);
        }
      }

      return () => {
        cancelled = true;
        if (idleId !== null && typeof window !== 'undefined') {
          (
            window as Window & { cancelIdleCallback?: (id: number) => void }
          ).cancelIdleCallback?.(idleId);
        }
        if (timerId !== null) clearTimeout(timerId);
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

  const overflowDesktopMenuList: HeaderMobileNavItem[] = isAuthenticated
    ? [
        { name: t('header.newsletter'), path: '/new-post' as const },
        { name: t('header.cvStudio'), path: '/cv-studio' as const },
        { name: t('header.interviews'), path: '/interviews' as const },
      ]
    : [];

  const isProfileActive =
    Boolean(currentUsername) && pathName === `/${currentUsername}`;

  return (
    <>
      <header className="cv-no-print cnc-hdr">
        <div className="cnc-hdr-in">
          {/* Left: Brand */}
          <Link
            to="/"
            aria-label="Code & Cafe - Home"
            className="cnc-brand-a"
          >
            <BrandLogo variant="horizontal" size="md" />
          </Link>

          {/* Center: Clean, Uniform Navigation Pills (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden min-w-0 flex-1 items-center justify-center gap-0.5 lg:flex xl:gap-1"
          >
            {menuList.map((item) => {
              const active = isNavItemActive(item.path);
              const collapseBelowXl =
                item.path === '/new-post' ||
                item.path === '/cv-studio' ||
                item.path === '/interviews';
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={`cnc-nav-pill ${active ? 'cnc-nav-pill-active' : 'cnc-nav-pill-idle'} ${
                    collapseBelowXl ? 'cnc-nav-pill-xl' : ''
                  }`}
                >
                  {item.path === '/mini-game' && (
                    <svg
                      className="mr-1.5 inline-block h-3.5 w-3.5 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="18" height="18" rx="3" />
                      <circle cx="8.5" cy="8.5" r="1" fill="currentColor" />
                      <circle cx="15.5" cy="8.5" r="1" fill="currentColor" />
                      <circle cx="12" cy="12" r="1" fill="currentColor" />
                      <circle cx="8.5" cy="15.5" r="1" fill="currentColor" />
                      <circle cx="15.5" cy="15.5" r="1" fill="currentColor" />
                    </svg>
                  )}
                  {item.name}
                </Link>
              );
            })}
            <HeaderMoreMenu
              label={t('header.more', { defaultValue: 'More' })}
              items={overflowDesktopMenuList}
              isNavItemActive={isNavItemActive}
            />
          </nav>

          {/* Right: Desktop Unified h-11 Rounded-Full Capsules */}
          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            {/* Utility Capsule: Chat, Notifications, Quick Mode, Theme Palette */}
            <div className="cnc-pill-cap">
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
                    className={`relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                      isMessengerActive
                        ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                        : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)]'
                    }`}
                  >
                    <svg className="h-4 w-4" aria-hidden="true">
                      <use href="/s.svg#mc" />
                    </svg>
                    {chatUnreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 inline-flex min-h-[16px] min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--surface-card)]">
                        {chatBadgeText}
                      </span>
                    )}
                  </Link>
                  <DeferredNotificationBell compact />
                  <span
                    aria-hidden="true"
                    className="mx-0.5 h-4 w-px bg-[var(--border-subtle)]"
                  />
                </>
              )}

              <DeferredLanguageSwitcher />
              <span aria-hidden="true" className="cnc-sep" />

              <button
                type="button"
                aria-label={
                  isDark ? t('header.switchToLight') : t('header.switchToDark')
                }
                title={isDark ? t('header.lightMode') : t('header.darkMode')}
                onClick={onToggleThemeMode}
                suppressHydrationWarning
                className="cnc-icon-btn"
              >
                <svg
                  className="hidden h-4 w-4 text-[var(--brand-amp)] dark:block"
                  aria-hidden="true"
                >
                  <use href="/s.svg#sun" />
                </svg>
                <svg
                  className="block h-4 w-4 text-[var(--brand-accent-ink)] dark:hidden"
                  aria-hidden="true"
                >
                  <use href="/s.svg#mn" />
                </svg>
              </button>

              <DeferredThemeSwitcher />
            </div>

            {/* Account Capsule */}
            {isAuthenticated ? (
              <div className="inline-flex h-11 items-center gap-0.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-sm">
                {currentUsername && (
                  <>
                    <Link
                      to="/$username"
                      params={{ username: currentUsername }}
                      aria-current={isProfileActive ? 'page' : undefined}
                      className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                        isProfileActive
                          ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                          : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)]'
                      }`}
                    >
                      <HeaderUserAvatar
                        avatarUrl={reduxUser.avatarImageUrl}
                        displayName={
                          reduxUser.fullName || currentUsername || 'U'
                        }
                      />
                      <span className="max-w-[78px] truncate xl:max-w-[112px] 2xl:max-w-[140px]">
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
                  className="cnc-logout-btn"
                >
                  <svg
                    className="h-3.5 w-3.5 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" x2="9" y1="12" y2="12" />
                  </svg>
                  <span className="cnc-logout-label" suppressHydrationWarning>
                    {t('header.logout')}
                  </span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="cnc-login-btn"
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
                  <svg className="h-[18px] w-[18px]" aria-hidden="true">
                    <use href="/s.svg#mc" />
                  </svg>
                  {chatUnreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--color-11)]">
                      {chatBadgeText}
                    </span>
                  )}
                </Link>
                <DeferredNotificationBell />
              </>
            )}

            <button
              type="button"
              aria-label={t('header.openMenu')}
              aria-expanded={showMenu}
              onClick={handleOpenMenu}
              className="cnc-mob-btn"
            >
              <svg className="h-5 w-5" aria-hidden="true">
                <use href="/s.svg#mnu" />
              </svg>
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
