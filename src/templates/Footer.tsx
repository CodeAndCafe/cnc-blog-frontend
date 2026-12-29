'use client';

import { Link } from '@tanstack/react-router';

import { useTranslation } from '@/lib/i18n/engine';

import BrandLogo from '@/components/brand/BrandLogo';

export default function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="cnc-ftr">
      <div className="cnc-ftr-in">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <Link to="/" aria-label="Code & Cafe - Home" className="cnc-ftr-home">
            <BrandLogo variant="horizontal" size="sm" />
          </Link>
          <span aria-hidden="true" className="hidden text-[var(--border-subtle)] sm:inline">
            |
          </span>
          <span className="footer-item" suppressHydrationWarning>
            {t('footer.copyright')}
          </span>
        </div>
        <nav aria-label="Footer navigation" className="flex items-center gap-2 sm:gap-4">
          <Link to="/" className="cnc-ftr-a" suppressHydrationWarning>
            {t('footer.home')}
          </Link>
          <Link to="/about" className="cnc-ftr-a" suppressHydrationWarning>
            {t('footer.about')}
          </Link>
          <Link to="/app" className="cnc-ftr-a" suppressHydrationWarning>
            {t('footer.mobileApp')}
          </Link>
          <Link to="/mini-game" className="cnc-ftr-a" suppressHydrationWarning>
            {t('footer.miniGame')}
          </Link>
        </nav>
      </div>
    </footer>
  );
}
