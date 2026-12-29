'use client';

import { Check, Globe } from 'lucide-react';
import React, {
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import { useTranslation } from '@/lib/i18n/engine';
import { type AppLocale, LOCALE_OPTIONS, useLocale } from '@/hooks/useLocale';

const POPOVER_WIDTH = 176;
const POPOVER_VIEWPORT_PADDING = 12;
const POPOVER_OFFSET_Y = 10;

interface PopoverCoords {
  top: number;
  left: number;
}

export interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguagePickerInline() {
  const { t } = useTranslation();
  const { currentLocale, changeLanguage } = useLocale();

  return (
    <div className="w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-sm">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--color-05)]">
        {t('common.language.label')}
      </p>
      <div
        role="radiogroup"
        aria-label={t('common.language.switchAria')}
        className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
      >
        {LOCALE_OPTIONS.map((opt) => {
          const active = currentLocale === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => changeLanguage(opt.code)}
              className={`inline-flex min-h-[36px] items-center justify-center rounded-lg px-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                active
                  ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                  : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
              }`}
            >
              {opt.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LanguageSwitcher = React.memo(function LanguageSwitcher({
  compact = false,
}: LanguageSwitcherProps) {
  const { t } = useTranslation();
  const { currentLocale, changeLanguage } = useLocale();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PopoverCoords | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const rafIdRef = useRef<number | null>(null);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
    });
  }, []);

  const activeOption =
    LOCALE_OPTIONS.find((item) => item.code === currentLocale) ??
    LOCALE_OPTIONS[0];

  const updateCoords = useCallback(() => {
    if (typeof window === 'undefined' || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const maxLeft = Math.max(
      POPOVER_VIEWPORT_PADDING,
      vw - POPOVER_VIEWPORT_PADDING - POPOVER_WIDTH,
    );
    const left = Math.round(
      Math.min(
        Math.max(POPOVER_VIEWPORT_PADDING, rect.right - POPOVER_WIDTH),
        maxLeft,
      ),
    );
    const top = Math.round(
      Math.max(POPOVER_VIEWPORT_PADDING, rect.bottom + POPOVER_OFFSET_Y),
    );
    setCoords((prev) =>
      prev && prev.top === top && prev.left === left ? prev : { top, left },
    );
  }, []);

  useEffect(() => {
    if (!open) return;

    const scheduleUpdateCoords = () => {
      if (rafIdRef.current !== null) return;
      rafIdRef.current = window.requestAnimationFrame(() => {
        rafIdRef.current = null;
        updateCoords();
      });
    };

    updateCoords();
    window.addEventListener('resize', scheduleUpdateCoords, { passive: true });
    window.addEventListener('scroll', scheduleUpdateCoords, {
      passive: true,
      capture: true,
    });

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (
        target &&
        !triggerRef.current?.contains(target) &&
        !panelRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener('resize', scheduleUpdateCoords);
      window.removeEventListener('scroll', scheduleUpdateCoords, {
        capture: true,
      });
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, updateCoords]);

  const handleSelect = (code: AppLocale) => {
    changeLanguage(code);
    setOpen(false);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${activeOption.shortLabel} - ${t('common.language.switchAria')} (${activeOption.nativeLabel})`}
        title={`${t('common.language.label')}: ${activeOption.nativeLabel}`}
        onClick={() => setOpen((prev) => !prev)}
        className={
          compact
            ? `inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-2 text-[11px] font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                open
                  ? 'bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--brand-accent-ink)]'
              }`
            : `inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                open
                  ? 'border-[var(--brand-accent-ink)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-01)] hover:border-[var(--brand-accent-ink)] hover:text-[var(--brand-accent-ink)]'
              }`
        }
      >
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span suppressHydrationWarning>{activeOption.shortLabel}</span>
      </button>

      {mounted &&
        open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            role="menu"
            aria-label={t('common.language.switchAria')}
            style={{
              top: `${coords.top}px`,
              left: `${coords.left}px`,
              width: `${POPOVER_WIDTH}px`,
              boxShadow: 'var(--shadow-popover)',
            }}
            className="fixed z-50 overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] p-1.5 backdrop-blur-md"
          >
            {LOCALE_OPTIONS.map((opt) => {
              const active = currentLocale === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => handleSelect(opt.code)}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                    active
                      ? 'bg-[var(--surface-accent-soft)] font-semibold text-[var(--brand-accent-ink)]'
                      : 'text-[var(--color-01)] hover:bg-[var(--surface-media-placeholder)]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span className="w-6 text-[11px] font-bold tracking-wider opacity-75">
                      {opt.shortLabel}
                    </span>
                    <span>{opt.nativeLabel}</span>
                  </span>
                  {active && (
                    <Check
                      className="h-3.5 w-3.5 shrink-0 text-[var(--brand-accent-ink)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
});

export default LanguageSwitcher;
