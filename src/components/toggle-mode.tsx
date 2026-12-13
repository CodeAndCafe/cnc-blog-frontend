'use client';

import { Moon, Sun } from 'lucide-react';
import React, { useId } from 'react';

import { ToggleType } from '@/types/common/components';

export default function ToggleMode({ value, onChange = () => {} }: ToggleType) {
  const switchId = useId();
  const isDark = value === 'dark';

  return (
    <button
      id={switchId}
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={onChange}
      className="relative inline-flex h-10 w-[84px] shrink-0 cursor-pointer items-center justify-between rounded-full border border-[var(--border-subtle)] bg-[var(--color-12)] px-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)]"
    >
      <span className="sr-only">
        {isDark ? 'Dark mode enabled' : 'Light mode enabled'}
      </span>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-1.5 top-[5px] h-7 w-7 rounded-full bg-[var(--color-11)] shadow-sm transition-transform duration-200 ease-out ${
          isDark ? 'translate-x-[42px]' : 'translate-x-0'
        }`}
      />
      <Sun
        className={`relative z-10 h-4 w-4 transition-colors ${
          isDark
            ? 'text-[var(--brand-amp)] opacity-75'
            : 'text-[var(--brand-amp)]'
        }`}
        aria-hidden="true"
      />
      <Moon
        className={`relative z-10 h-4 w-4 transition-colors ${
          isDark
            ? 'text-[var(--brand-accent-ink)]'
            : 'text-[var(--color-05)] opacity-60'
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
