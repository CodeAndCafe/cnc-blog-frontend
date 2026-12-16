'use client';

import { Link } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';

import BrandLogo from '@/components/brand/BrandLogo';

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-auto w-full border-t border-[var(--border-subtle)] bg-[var(--color-11)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-3 px-4 pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-6 text-sm text-[var(--color-05)] sm:flex-row sm:px-6 sm:pb-[calc(1.5rem+env(safe-area-inset-bottom))] lg:px-12">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <Link
            to="/"
            aria-label="Code & Cafe — Home"
            className="inline-flex min-h-[44px] items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
          >
            <BrandLogo variant="horizontal" size="sm" />
          </Link>
          <span
            aria-hidden="true"
            className="hidden text-[var(--border-subtle)] sm:inline"
          >
            |
          </span>
          <span className="footer-item" suppressHydrationWarning>
            {t('footer.copyright')}
          </span>
        </div>
        <nav
          aria-label="Footer navigation"
          className="flex items-center gap-2 sm:gap-4"
        >
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center px-2 transition-colors hover:text-[var(--color-01)]"
            suppressHydrationWarning
          >
            {t('footer.home')}
          </Link>
          <Link
            to="/about"
            className="inline-flex min-h-[44px] items-center px-2 transition-colors hover:text-[var(--color-01)]"
            suppressHydrationWarning
          >
            {t('footer.about')}
          </Link>
          <Link
            to="/app"
            className="inline-flex min-h-[44px] items-center px-2 transition-colors hover:text-[var(--color-01)]"
            suppressHydrationWarning
          >
            {t('footer.mobileApp')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
