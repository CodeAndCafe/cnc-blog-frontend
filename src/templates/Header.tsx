'use client';
import {
  BriefcaseBusiness,
  MessageCircle,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import React, { useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useDispatch } from 'react-redux';

import { formatUnreadBadge } from '@/components/chat/chatHelpers';
import NotificationBell from '@/components/notifications/NotificationBell';
import ToggleMode from '@/components/toggle-mode';
import { Button } from '@/components/ui/button';

import { login, logout, setUsername } from '@/store/auth.store';

import { useChat } from '@/providers/ChatProvider';
import { getProfileRequest } from '@/requests/auth/loginRequest';
import { logoutRequest } from '@/requests/auth/logoutRequest';
import { isValidUuid } from '@/utils/auth';
import { isApiError } from '@/utils/error';

import { IPathType } from '@/types/layout';

export default function Header() {
  const dispatch = useDispatch();
  const pathName = usePathname();
  const router = useRouter();
  const { totalUnread: chatUnreadCount } = useChat();
  const { setTheme, resolvedTheme } = useTheme();
  const [mode, setMode] = useState(resolvedTheme || 'light');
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

  const isAuthenticated =
    mounted &&
    Boolean(cookies.isLoggedIn || cookies.accessToken || cookies.ssoToken);
  const currentUsername = mounted
    ? (cookies.username as string | undefined)
    : undefined;

  const menuList: IPathType[] = [
    { name: 'About', path: '/about' },
    { name: 'Newsletter', path: '/new-post' },
    { name: 'CV Studio', path: '/cv-studio' },
    ...(isAuthenticated
      ? [{ name: 'Kinh nghiệm PV', path: '/interviews' }]
      : []),
  ];

  const menuMobileList: IPathType[] = [
    { name: 'Home', path: '/' },
    { name: 'About', path: '/about' },
    { name: 'Newsletter', path: '/new-post' },
    { name: 'CV Studio', path: '/cv-studio' },
    ...(isAuthenticated
      ? [
          { name: 'Kinh nghiệm PV', path: '/interviews' },
          { name: 'Messenger', path: '/messenger' },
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
    setMode((prevMode) => (prevMode === 'light' ? 'dark' : 'light'));
  };

  const onLogin = () => {
    router.push('/login');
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
      router.push('/login');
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
    if (!mounted) return;
    const token = cookies.accessToken || cookies.ssoToken;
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
      if (cookies.userId && !hasValidUserId) {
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
    cookies.accessToken,
    cookies.ssoToken,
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

  useEffect(() => {
    setTheme(mode);
  }, [mode, setTheme]);

  return (
    <header className="cv-no-print sticky top-0 z-30 w-full border-b border-[var(--border-color-01)]/20 bg-[var(--color-11)]/95 backdrop-blur-sm">
      <div className="mx-auto flex w-full max-w-[1280px] items-center justify-between px-5 py-4 md:px-10 lg:px-12">
        <div
          className="cursor-pointer text-2xl font-semibold tracking-tight md:text-3xl"
          onClick={() => router.push('/')}
        >
          Cnc Blog
        </div>
        <div className="flex items-center gap-3 md:flex-1 md:justify-end md:gap-5">
          <div className="hidden items-center gap-5 md:flex">
            {menuList.map((item: IPathType, index: number) => (
              <div
                key={index}
                className="group cursor-pointer px-2 py-1 text-[var(--color-01)]"
                onClick={() => router.push(item.path)}
              >
                <div
                  className={`relative inline-flex items-center gap-1.5 before:absolute before:left-0 before:top-[4px] before:h-full before:w-0 before:border-b before:border-[var(--color-01)] before:transition-all before:duration-500 before:content-[''] group-hover:before:w-full ${isNavItemActive(item.path) ? 'before:!w-full' : ''} `}
                >
                  {item.path === '/cv-studio' && (
                    <Sparkles className="h-3.5 w-3.5 text-[var(--color-02)]" />
                  )}
                  {item.path === '/interviews' && (
                    <BriefcaseBusiness className="h-3.5 w-3.5 text-[var(--color-02)]" />
                  )}
                  <span>{item.name}</span>
                </div>
              </div>
            ))}
            {isAuthenticated && currentUsername && (
              <button
                type="button"
                onClick={() =>
                  router.push(`/${encodeURIComponent(currentUsername)}`)
                }
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                  activeLink === `/${currentUsername}`
                    ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
                    : 'border-[var(--border-color-01)]/30 text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
                }`}
              >
                <UserCircle2 className="h-4 w-4" />
                <span>@{currentUsername}</span>
              </button>
            )}
          </div>
          {isAuthenticated && (
            <button
              type="button"
              onClick={() => router.push('/messenger')}
              aria-label={
                chatUnreadCount > 0
                  ? `Messenger (${chatUnreadCount} tin chưa đọc)`
                  : 'Messenger'
              }
              title="Messenger"
              className={`relative inline-flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
                isMessengerActive
                  ? 'border-[var(--color-02)] bg-[var(--color-02)]/15 text-[var(--color-02)]'
                  : 'border-[var(--border-color-01)]/30 text-[var(--color-01)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]'
              }`}
            >
              <MessageCircle className="h-[18px] w-[18px]" />
              {chatUnreadCount > 0 && (
                <span className="absolute -right-1 -top-1 inline-flex min-h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-none text-white shadow-sm ring-2 ring-[var(--color-11)]">
                  {chatBadgeText}
                </span>
              )}
            </button>
          )}
          {isAuthenticated && <NotificationBell />}
          <div className="hidden items-center gap-5 md:flex">
            {isAuthenticated ? (
              <Button variant="outline" onClick={onLogout}>
                Log out
              </Button>
            ) : (
              <Button variant="outline" onClick={onLogin}>
                Log In
              </Button>
            )}
            <ToggleMode value={mode} onChange={onToggle} />
          </div>
          {/* menu nav */}
          <img
            className="cursor-pointer brightness-[--brightness-03] md:hidden"
            src="/images/icon/menu-nav.svg"
            alt="Open menu"
            onClick={handleOpenMenu}
          />
        </div>
      </div>
      {showMenu && (
        <div className="fixed inset-0 z-50 flex h-screen w-screen flex-col items-center justify-center gap-[30px] bg-[var(--color-11)] transition-all duration-100 ease-linear md:hidden">
          <img
            className="absolute right-6 top-6 cursor-pointer brightness-[--brightness-03]"
            src="/images/icon/close.svg"
            alt="Close menu"
            onClick={handleCloseMenu}
          />
          <div
            className="cursor-pointer text-3xl text-[var(--color-12)]"
            onClick={() => router.push('/')}
          >
            Cnc Blog
          </div>
          {menuMobileList.map((item: IPathType, index: number) => (
            <div
              key={index}
              className="group cursor-pointer text-lg font-normal text-[var(--color-12)]"
              onClick={() => router.push(item.path)}
            >
              <div
                className={`relative inline-flex items-center gap-2 before:absolute before:left-0 before:top-[4px] before:h-full before:w-0 before:border-b before:border-[var(--color-01)] before:transition-all before:duration-500 before:content-[''] group-hover:before:w-full ${isNavItemActive(item.path) ? 'before:!w-full' : ''} `}
              >
                {item.path === '/interviews' && (
                  <BriefcaseBusiness className="h-4 w-4 text-[var(--color-02)]" />
                )}
                {item.path === '/messenger' && (
                  <MessageCircle className="h-4 w-4 text-[var(--color-02)]" />
                )}
                <span>{item.name}</span>
                {item.path === '/messenger' && chatUnreadCount > 0 && (
                  <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[11px] font-bold leading-none text-white">
                    {chatBadgeText}
                  </span>
                )}
              </div>
            </div>
          ))}
          {isAuthenticated && currentUsername && (
            <div
              className="cursor-pointer rounded-full border border-[var(--color-02)] px-4 py-1.5 text-base font-medium text-[var(--color-02)]"
              onClick={() => router.push(`/${encodeURIComponent(currentUsername)}`)}
            >
              My CV (@{currentUsername})
            </div>
          )}
          {isAuthenticated ? (
            <Button variant="outline" onClick={onLogout}>
              Log out
            </Button>
          ) : (
            <Button variant="outline" onClick={onLogin}>
              Log In
            </Button>
          )}
          <ToggleMode value={mode} onChange={onToggle} />
        </div>
      )}
      {/* menu nav */}
    </header>
  );
}
