'use client';

import React from 'react';

import { cn } from '@/lib/utils';

export type BrandLogoVariant = 'horizontal' | 'mark' | 'lockup' | 'monochrome';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  showTagline?: boolean;
  winterSnow?: boolean;
  className?: string;
}

const MARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-14 w-14',
};

const HORIZONTAL_CONFIG: Record<
  BrandLogoSize,
  { wrapper: string; icon: string; wordmark: string; tagline: string }
> = {
  sm: {
    wrapper: 'gap-2',
    icon: 'h-7 w-7',
    wordmark: 'text-base leading-none',
    tagline: 'text-[11px] leading-tight',
  },
  md: {
    wrapper: 'gap-2 sm:gap-2.5',
    icon: 'h-8 w-8 sm:h-9 sm:w-9',
    wordmark: 'text-lg leading-none sm:text-xl xl:text-[22px]',
    tagline: 'text-xs leading-tight',
  },
  lg: {
    wrapper: 'gap-3',
    icon: 'h-11 w-11',
    wordmark: 'text-2xl leading-none md:text-3xl',
    tagline: 'text-sm leading-tight',
  },
};

const LOCKUP_CONFIG: Record<
  BrandLogoSize,
  { wrapper: string; icon: string; wordmark: string; tagline: string }
> = {
  sm: {
    wrapper: 'gap-2',
    icon: 'h-10 w-10',
    wordmark: 'text-xl leading-tight',
    tagline: 'text-xs',
  },
  md: {
    wrapper: 'gap-2.5',
    icon: 'h-14 w-14',
    wordmark: 'text-2xl leading-tight sm:text-3xl',
    tagline: 'text-xs sm:text-sm',
  },
  lg: {
    wrapper: 'gap-3',
    icon: 'h-16 w-16',
    wordmark: 'text-3xl leading-tight sm:text-4xl',
    tagline: 'text-sm',
  },
};

interface BrandEmblemSvgProps {
  monochrome?: boolean;
  decorative?: boolean;
  showWinterSnow?: boolean;
  className?: string;
}

function BrandEmblemSvg({
  monochrome = false,
  decorative = false,
  showWinterSnow = false,
  className,
}: BrandEmblemSvgProps) {
  if (!monochrome) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={cn('shrink-0', className)}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : 'Code & Cafe'}
        aria-hidden={decorative ? true : undefined}
      >
        <use href="#cc-mk" />
        {showWinterSnow && (
          <use href="#cc-mk-s" data-brand-snow="emblem" aria-hidden="true" />
        )}
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={cn('shrink-0', className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Code & Cafe'}
      aria-hidden={decorative ? true : undefined}
    >
      <path
        d="M17.5 18 5.5 32l12 14m29-28 12 14-12 14"
        stroke="currentColor"
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36.7 14.4c-5.8-.7-10.3 6.1-13.2 14.7-3 8.6-3.6 16.7 1.4 19.7-.1-6.3 1.8-12 5.9-17.2 4-5.2 6-10.9 5.9-17.2Z"
        fill="currentColor"
      />
      <path
        d="M39.2 15.2c5 3 4.3 11.1 1.3 19.7-3 8.6-7.4 15.4-13.2 14.7-.1-6.3 1.9-12 5.9-17.2 4.1-5.1 6.1-10.9 6-17.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

function BrandWordmarkText({
  showWinterSnow,
  className,
}: {
  showWinterSnow: boolean;
  className: string;
}) {
  return (
    <span className={className}>
      <span className="cnc-bw">
        Code
        {showWinterSnow && (
          <span
            aria-hidden="true"
            data-brand-snow="wordmark-code"
            className="cnc-snow-cap cnc-snow-cap-code"
          />
        )}
      </span>{' '}
      <span className="cnc-ba">&amp;</span>{' '}
      <span className="cnc-bw">
        Cafe
        {showWinterSnow && (
          <span
            aria-hidden="true"
            data-brand-snow="wordmark-cafe"
            className="cnc-snow-cap cnc-snow-cap-cafe"
          />
        )}
      </span>
    </span>
  );
}

export default function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  showTagline = false,
  winterSnow,
  className,
}: BrandLogoProps) {
  const renderWinterSnow = variant !== 'monochrome' && winterSnow !== false;
  const forceWinterSnow = winterSnow === true ? '1' : undefined;

  if (variant === 'mark') {
    return (
      <span data-brand-snow-force={forceWinterSnow} className="inline-flex shrink-0">
        <BrandEmblemSvg
          showWinterSnow={renderWinterSnow}
          className={cn(MARK_SIZE_CLASSES[size], className)}
        />
      </span>
    );
  }

  if (variant === 'monochrome') {
    return (
      <BrandEmblemSvg
        monochrome
        className={cn(MARK_SIZE_CLASSES[size], className)}
      />
    );
  }

  if (variant === 'lockup') {
    const cfg = LOCKUP_CONFIG[size];
    return (
      <span
        data-brand-snow-force={forceWinterSnow}
        className={cn(
          'inline-flex flex-col items-center text-center text-[var(--color-01)]',
          cfg.wrapper,
          className,
        )}
      >
        <BrandEmblemSvg
          decorative
          showWinterSnow={renderWinterSnow}
          className={cfg.icon}
        />
        <span className="flex flex-col items-center gap-1">
          <BrandWordmarkText
            showWinterSnow={renderWinterSnow}
            className={cn(
              'font-sans font-bold tracking-tight text-current',
              cfg.wordmark,
            )}
          />
          {showTagline && (
            <span
              aria-hidden="true"
              className={cn(
                'font-medium tracking-wide text-[var(--color-05)]',
                cfg.tagline,
              )}
            >
              Brewing Ideas. Building Futures.
            </span>
          )}
        </span>
      </span>
    );
  }

  const cfg = HORIZONTAL_CONFIG[size];
  return (
    <span
      data-brand-snow-force={forceWinterSnow}
      className={cn(
        'inline-flex items-center text-[var(--color-01)]',
        cfg.wrapper,
        className,
      )}
    >
      <BrandEmblemSvg
        decorative
        showWinterSnow={renderWinterSnow}
        className={cfg.icon}
      />
      <span className="flex flex-col">
        <BrandWordmarkText
          showWinterSnow={renderWinterSnow}
          className={cn(
            'whitespace-nowrap font-sans font-bold tracking-tight text-current',
            cfg.wordmark,
          )}
        />
        {showTagline && (
          <span
            aria-hidden="true"
            className={cn(
              'mt-0.5 whitespace-nowrap font-medium text-[var(--color-05)]',
              cfg.tagline,
            )}
          >
            Brewing Ideas. Building Futures.
          </span>
        )}
      </span>
    </span>
  );
}
