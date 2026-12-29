'use client';

import { Link } from '@tanstack/react-router';
import React, { useEffect, useRef, useState } from 'react';

import type { HeaderMobileNavItem } from '@/templates/HeaderMobileDrawer';

export interface HeaderMoreMenuProps {
  label: string;
  items: HeaderMobileNavItem[];
  isNavItemActive: (path: string) => boolean;
}

const HeaderMoreMenu = React.memo(function HeaderMoreMenu({
  label,
  items,
  isNavItemActive,
}: HeaderMoreMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const hasActiveChild = items.some((item) => isNavItemActive(item.path));

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="cnc-nav-more-lg relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`cnc-nav-pill gap-1 ${
          hasActiveChild || open ? 'cnc-nav-pill-active' : 'cnc-nav-pill-idle'
        }`}
      >
        <span>{label}</span>
        <svg
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          role="menu"
          aria-label={label}
          style={{ boxShadow: 'var(--shadow-popover)' }}
          className="absolute right-0 top-[calc(100%+8px)] z-50 min-w-[184px] rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] p-1.5 backdrop-blur-md"
        >
          {items.map((item) => {
            const active = isNavItemActive(item.path);
            return (
              <Link
                key={item.path}
                to={item.path}
                role="menuitem"
                aria-current={active ? 'page' : undefined}
                onClick={() => setOpen(false)}
                className={`flex min-h-[40px] w-full items-center whitespace-nowrap rounded-xl px-3 text-[13.5px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                    : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)]'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
});

export default HeaderMoreMenu;
