import Link from 'next/link';

export default function Footer() {
  return (
    <footer className="mt-auto w-full border-t border-[var(--border-color-01)]/25 bg-[var(--color-11)]">
      <div className="mx-auto flex w-full max-w-[1280px] flex-col items-center justify-between gap-3 px-5 py-6 text-sm text-[var(--color-05)] sm:flex-row md:px-10 lg:px-12">
        <span className="footer-item">© 2026 Cnc Blog</span>
        <nav className="flex items-center gap-6">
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
          <Link
            href="/new-post"
            className="transition-colors hover:text-[var(--color-01)]"
          >
            Newsletter
          </Link>
        </nav>
      </div>
    </footer>
  );
}
