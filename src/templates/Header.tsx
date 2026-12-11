'use client';

import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import {
  BriefcaseBusiness,
  Menu,
  MessageCircle,
  Sparkles,
  UserCircle2,
  X,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';
import { createPortal } from 'react-dom';
import { useDispatch } from 'react-redux';

import BrandLogo from '@/components/brand/BrandLogo';
import { formatUnreadBadge } from '@/components/chat/chatHelpers';
import NotificationBell from '@/components/notifications/NotificationBell';
import ToggleMode from '@/components/toggle-mode';
import { Button } from '@/components/ui/button';

import { login, logout, setUsername } from '@/store/auth.store';

import { useChat } from '@/providers/ChatProvider';
import { useTheme } from '@/providers/theme-provider';
import { getProfileRequest } from '@/requests/auth/loginRequest';
import { logoutRequest } from '@/requests/auth/logoutRequest';
import { isValidUuid } from '@/utils/auth';
import { isApiError } from '@/utils/error';

type HeaderNavPath =
  | '/'
  | '/about'
  | '/new-post'
  | '/cv-studio'
  | '/interviews'
  | '/messenger';

interface HeaderNavItem {
  name: string;
  path: HeaderNavPath;
}

export default function Header() {
  const dispatch = useDispatch();
  const pathName = useLocation({ select: (location) => location.pathname });
  const navigate = useNavigate();
  const { totalUnread: chatUnreadCount } = useChat();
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
  const [activeLink, setActiveLink] = useState(pathName);

  const rawToken = cookies.accessToken || cookies.ssoToken;
  const authToken =
    typeof rawToken === 'string'
      ? rawToken.trim()
      : rawToken
        ? String(rawToken).trim()
        : '';
  const isAuthenticated = mounted && Boolean(authToken);
  const currentUsername = mounted
    ? (cookies.username as string | undefined)
    : undefined;
  const currentTheme = mounted && resolvedTheme === 'dark' ? 'dark' : 'light';

  const menuList: HeaderNavItem[] = [
    { name: 'About', path: '/about' },
    ...(isAuthenticated
      ? [
          { name: 'Newsletter', path: '/new-post' as const },
          { name: 'CV Studio', path: '/cv-studio' as const },
          { name: 'Kinh nghiệm PV', path: '/interviews' as const },
        ]
      : []),
  ];

  const menuMobileList: HeaderNavItem[] = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    ...(isAuthenticated
      ? [
          { name: 'Newsletter', path: '/new-post' as const },
          { name: 'CV Studio', path: '/cv-studio' as const },
          { name: 'Kinh nghiệm PV', path: '/interviews' as const },
          { name: 'Messenger', path: '/messenger' as const },
        ]
      : []),
  ];

  const isMessengerActive =
    activeLink === '/messenger' || activeLink.startsWith('/messenger/');
  const chatBadgeText = formatUnreadBadge(chatUnreadCount);

  const isNavItemActive = (itemPath: string) =>
    itemPath === '/interviews'
      ? activeLink === '/interviews' || activeLink.startsWith('/interviews/')
      : itemPath === '/messenger'
        ? isMessengerActive
        : activeLink === itemPath;

  const onToggle = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  const onLogout = async () => {
    try {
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
    setShowMenu(true);
  };

  const handleCloseMenu = () => {
    setShowMenu(false);
  };

  useEffect(() => {
    setMounted(true);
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
    const hasValidUserId = isValidUuid(
      cookies.userId !== undefined && cookies.userId !== null
        ? String(cookies.userId)
        : '',
    );

    const clearStaleSession = () => {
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
      if (cookies.isLoggedIn || (cookies.userId && !hasValidUserId)) {
        clearStaleSession();
      }
      return;
    }

    if (!cookies.username || !hasValidUserId) {
      getProfileRequest(token)
        .then((profile) => {
          const cookieOpts = { path: '/', maxAge: 30 * 24 * 60 * 60 };
          if (profile?.id && isValidUuid(profile.id)) {
            setCookie('userId', profile.id, cookieOpts);
            dispatch(login(profile.id));
          }
          if (profile?.username) {
            setCookie('username', profile.username, cookieOpts);
            dispatch(setUsername(profile.username));
          }
        })
        .catch(() => {
          clearStaleSession();
        });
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
    setActiveLink(pathName);
    setShowMenu(false);
  }, [pathName]);

  return (
    <>
      <header className="cv-no-print sticky top-0 z-40 w-full border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex h-[72px] w-full max-w-[1280px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-5 xl:px-12">
          <Link
            to="/"
            aria-label="Code & Cafe — Home"
            className="inline-flex shrink-0 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)]"
          >
            <BrandLogo variant="horizontal" size="md" />
          </Link>

          <div className="flex items-center gap-1.5 sm:gap-3 lg:min-w-0 lg:flex-1 lg:justify-end lg:gap-2 xl:gap-5">
            <nav
              aria-label="Primary navigation"
              className="hidden items-center lg:flex lg:gap-2 xl:gap-5"
            >
              {menuList.map((item: HeaderNavItem) => {
                const active = isNavItemActive(item.path);
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    aria-current={active ? 'page' : undefined}
                    className="group whitespace-nowrap px-1 py-1 text-[13px] text-[var(--color-01)] transition-colors hover:text-[var(--brand-accent-ink)] xl:px-2 xl:text-sm"
                  >
                    <span
                      className={`relative inline-flex items-center gap-1.5 before:absolute before:left-0 before:top-[4px] before:h-full before:w-0 before:border-b before:border-[var(--brand-accent-ink)] before:transition-all before:duration-300 before:content-[''] group-hover:before:w-full ${
                        active ? 'before:!w-full' : ''
                      }`}
                    >
                      {item.path === '/cv-studio' && (
                        <Sparkles
                          className="h-3.5 w-3.5 shrink-0 text-[var(--brand-accent-ink)]"
                          aria-hidden="true"
                        />
                      )}
                      {item.path === '/interviews' && (
                        <BriefcaseBusiness
                          className="h-3.5 w-3.5 shrink-0 text-[var(--brand-accent-ink)]"
                          aria-hidden="true"
                        />
                      )}
                      <span>{item.name}</span>
                    </span>
                  </Link>
                );
              })}
              {isAuthenticated && currentUsername && (
                <Link
                  to="/$username"
                  params={{ username: currentUsername }}
                  aria-current={
                    activeLink === `/${currentUsername}` ? 'page' : undefined
                  }
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium transition-colors xl:px-3 xl:py-1.5 xl:text-sm ${
                    activeLink === `/${currentUsername}`
                      ? 'border-[var(--brand-accent-ink)] bg-[#6941c6]/10 text-[var(--brand-accent-ink)] dark:bg-[#9e77ed]/15'
                      : 'border-[var(--border-subtle)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
                  }`}
                >
                  <UserCircle2
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="max-w-[84px] truncate xl:max-w-[140px]">
                    @{currentUsername}
                  </span>
                </Link>
              )}
            </nav>

            {isAuthenticated && (
              <Link
                to="/messenger"
                aria-current={isMessengerActive ? 'page' : undefined}
                aria-label={
                  chatUnreadCount > 0
                    ? `Messenger (${chatUnreadCount} tin chưa đọc)`
                    : 'Messenger'
                }
                title="Messenger"
                className={`relative inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-full border transition-colors ${
                  isMessengerActive
                    ? 'border-[var(--brand-accent-ink)] bg-[#6941c6]/10 text-[var(--brand-accent-ink)] dark:bg-[#9e77ed]/15'
                    : 'border-[var(--border-subtle)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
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
            )}
            {isAuthenticated && <NotificationBell />}

            <div className="hidden items-center lg:flex lg:gap-2 xl:gap-4">
              {isAuthenticated ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onLogout}
                  className="whitespace-nowrap px-2.5 xl:px-4"
                >
                  Log out
                </Button>
              ) : (
                <Button
                  variant="outline"
                  asChild
                  className="whitespace-nowrap px-2.5 xl:px-4"
                >
                  <Link to="/login">Log In</Link>
                </Button>
              )}
              <ToggleMode value={currentTheme} onChange={onToggle} />
            </div>

            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={showMenu}
              onClick={handleOpenMenu}
              className="inline-flex h-11 min-h-[44px] w-11 min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--color-01)] transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] dark:hover:bg-white/10 lg:hidden"
            >
              <Menu className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {mounted &&
        showMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation menu"
            className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col items-center overflow-y-auto bg-[var(--color-11)] px-6 py-16 lg:hidden"
          >
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={handleCloseMenu}
              className="absolute right-4 top-3.5 inline-flex h-11 min-h-[44px] w-11 min-w-[44px] items-center justify-center rounded-lg text-[var(--color-01)] transition-colors hover:bg-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] dark:hover:bg-white/10"
            >
              <X className="h-6 w-6" aria-hidden="true" />
            </button>

            <div className="my-auto flex w-full max-w-xs flex-col items-center gap-5">
              <Link
                to="/"
                onClick={handleCloseMenu}
                aria-label="Code & Cafe — Home"
                className="inline-flex min-h-[44px] items-center"
              >
                <BrandLogo variant="horizontal" size="md" />
              </Link>

              <nav
                aria-label="Mobile navigation"
                className="flex w-full flex-col items-center gap-2"
              >
                {menuMobileList.map((item: HeaderNavItem) => {
                  const active = isNavItemActive(item.path);
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={handleCloseMenu}
                      aria-current={active ? 'page' : undefined}
                      className="group inline-flex min-h-[44px] items-center px-3 text-lg font-medium text-[var(--color-12)] transition-colors hover:text-[var(--brand-accent-ink)]"
                    >
                      <span
                        className={`relative inline-flex items-center gap-2 before:absolute before:left-0 before:top-[4px] before:h-full before:w-0 before:border-b before:border-[var(--brand-accent-ink)] before:transition-all before:duration-300 before:content-[''] group-hover:before:w-full ${
                          active ? 'before:!w-full' : ''
                        }`}
                      >
                        {item.path === '/cv-studio' && (
                          <Sparkles
                            className="h-4 w-4 text-[var(--brand-accent-ink)]"
                            aria-hidden="true"
                          />
                        )}
                        {item.path === '/interviews' && (
                          <BriefcaseBusiness
                            className="h-4 w-4 text-[var(--brand-accent-ink)]"
                            aria-hidden="true"
                          />
                        )}
                        {item.path === '/messenger' && (
                          <MessageCircle
                            className="h-4 w-4 text-[var(--brand-accent-ink)]"
                            aria-hidden="true"
                          />
                        )}
                        <span>{item.name}</span>
                        {item.path === '/messenger' && chatUnreadCount > 0 && (
                          <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                            {chatBadgeText}
                          </span>
                        )}
                      </span>
                    </Link>
                  );
                })}
                {isAuthenticated && currentUsername && (
                  <Link
                    to="/$username"
                    params={{ username: currentUsername }}
                    onClick={handleCloseMenu}
                    className="mt-1 inline-flex min-h-[44px] max-w-full items-center justify-center overflow-hidden rounded-full border border-[var(--brand-accent-ink)] px-4 py-2 text-base font-medium text-[var(--brand-accent-ink)] transition-colors hover:bg-[#6941c6]/10 dark:hover:bg-[#9e77ed]/15"
                  >
                    <span className="max-w-full truncate">
                      My CV (@{currentUsername})
                    </span>
                  </Link>
                )}
              </nav>

              {isAuthenticated ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={onLogout}
                  className="min-h-[44px] px-6"
                >
                  Log out
                </Button>
              ) : (
                <Button variant="outline" asChild className="min-h-[44px] px-6">
                  <Link to="/login" onClick={handleCloseMenu}>
                    Log In
                  </Link>
                </Button>
              )}
              <ToggleMode value={currentTheme} onChange={onToggle} />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
