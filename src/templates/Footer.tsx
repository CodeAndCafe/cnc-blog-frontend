import Link from 'next/link';

import BrandLogo from '@/components/brand/BrandLogo';

export default function Footer() {
  return (
    <footer className="mt-auto w-full border-t border-[var(--border-subtle)] bg-[var(--color-11)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-3 px-5 py-6 text-sm text-[var(--color-05)] sm:flex-row md:px-10 lg:px-12">
        <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
          <Link
            href="/"
            aria-label="Code & Cafe — Home"
            className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)]"
          >
            <BrandLogo variant="horizontal" size="sm" />
          </Link>
          <span
            aria-hidden="true"
            className="hidden text-[var(--border-subtle)] sm:inline"
          >
            |
          </span>
          <span className="footer-item">© 2026 Code &amp; Cafe</span>
        </div>
        <nav aria-label="Footer navigation" className="flex items-center gap-6">
          <Link
            href="/"
            className="transition-colors hover:text-[var(--color-01)]"
          >
            Home
          </Link>
          <Link
            href="/about"
            className="transition-colors hover:text-[var(--color-01)]"
          >
            About
          </Link>
        </nav>
      </div>
    </footer>
  );
}
