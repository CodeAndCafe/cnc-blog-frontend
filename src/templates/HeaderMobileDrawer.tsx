'use client';

import { Link } from '@tanstack/react-router';
import {
  BriefcaseBusiness,
  LogOut,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import BrandLogo from '@/components/brand/BrandLogo';
import { ChatUserAvatar } from '@/components/chat/ChatAvatar';
import EclipseThemeToggle from '@/components/eclipse/EclipseThemeToggle';
import { LanguagePickerInline } from '@/components/language-switcher';
import { ThemePresetPickerInline } from '@/components/theme-switcher';
import { Button } from '@/components/ui/button';

import { useTheme } from '@/providers/theme-provider';

export type HeaderMobileNavPath =
  | '/'
  | '/about'
  | '/app'
  | '/new-post'
  | '/cv-studio'
  | '/interviews'
  | '/messenger';

export interface HeaderMobileNavItem {
  name: string;
  path: HeaderMobileNavPath;
}

export interface HeaderMobileDrawerProps {
  menuMobileList: HeaderMobileNavItem[];
  isNavItemActive: (path: string) => boolean;
  chatUnreadCount: number;
  chatBadgeText: string;
  isAuthenticated: boolean;
  currentUsername?: string;
  fullName?: string | null;
  avatarImageUrl?: string | null;
  onClose: () => void;
  onLogout: () => Promise<void>;
}

export default function HeaderMobileDrawer({
  menuMobileList,
  isNavItemActive,
  chatUnreadCount,
  chatBadgeText,
  isAuthenticated,
  currentUsername,
  fullName,
  avatarImageUrl,
  onClose,
  onLogout,
}: HeaderMobileDrawerProps) {
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useAccessibleDialog({
    open: true,
    containerRef: dialogRef,
    onClose,
    lockScroll: true,
  });

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation menu"
      className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col items-center overflow-y-auto bg-[var(--color-11)] px-6 py-16 outline-none lg:hidden"
    >
      <button
        type="button"
        aria-label={t('header.closeMenu')}
        onClick={onClose}
        className="absolute right-4 top-3 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] transition-colors hover:border-[var(--brand-accent-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
      >
        <X className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="my-auto flex w-full max-w-xs flex-col items-center gap-5">
        <Link
          to="/"
          onClick={onClose}
          aria-label="Code & Cafe - Home"
          className="inline-flex min-h-[44px] items-center"
        >
          <BrandLogo variant="horizontal" size="md" />
        </Link>

        <nav
          aria-label="Mobile navigation"
          className="flex w-full flex-col items-center gap-1.5"
        >
          {menuMobileList.map((item) => {
            const active = isNavItemActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 text-base font-medium transition-colors ${
                  active
                    ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                    : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)]'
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
              </Link>
            );
          })}
          {isAuthenticated && currentUsername && (
            <Link
              to="/$username"
              params={{ username: currentUsername }}
              onClick={onClose}
              className="mt-1 inline-flex min-h-[44px] w-full items-center justify-center gap-2 overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2 text-sm font-medium text-[var(--color-01)] transition-colors hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]"
            >
              <ChatUserAvatar
                user={{
                  username: currentUsername || '',
                  fullName: fullName || currentUsername || '',
                  avatarUrl: avatarImageUrl || '',
                }}
                fallbackName={fullName || currentUsername || 'U'}
                size="xs"
                className="h-6 w-6 text-[10px]"
              />
              <span className="truncate">
                {t('header.myCv', { username: currentUsername })}
              </span>
            </Link>
          )}
        </nav>

        {isAuthenticated ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => void onLogout()}
            className="min-h-[44px] w-full rounded-full px-6"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t('header.logout')}</span>
          </Button>
        ) : (
          <Button
            asChild
            className="min-h-[44px] w-full rounded-full bg-[var(--color-03)] px-6 text-[hsl(var(--primary-foreground))] transition-opacity hover:bg-[var(--color-03)] hover:opacity-90"
          >
            <Link to="/login" onClick={onClose}>
              {t('header.login')}
            </Link>
          </Button>
        )}

        <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-2.5 shadow-sm">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-05)]">
              {t('theme.appearance')}
            </p>
            <p
              className="truncate text-xs font-semibold text-[var(--color-01)]"
              suppressHydrationWarning
            >
              {isDark ? t('header.darkMode') : t('header.lightMode')}
            </p>
          </div>
          <EclipseThemeToggle
            size="md"
            ariaLabel={
              isDark ? t('header.switchToLight') : t('header.switchToDark')
            }
            title={isDark ? t('header.lightMode') : t('header.darkMode')}
          />
        </div>

        <LanguagePickerInline />
        <ThemePresetPickerInline />
      </div>
    </div>,
    document.body,
  );
}
