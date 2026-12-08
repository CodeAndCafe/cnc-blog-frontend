import React, { useId } from 'react';

import { cn } from '@/lib/utils';

export type BrandLogoVariant = 'horizontal' | 'mark' | 'lockup' | 'monochrome';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  showTagline?: boolean;
  className?: string;
}

const BRACKET_LEFT_PATH = 'M 17.5 18 L 5.5 32 L 17.5 46';
const BRACKET_RIGHT_PATH = 'M 46.5 18 L 58.5 32 L 46.5 46';

const BEAN_LEFT_PATH =
  'M 36.7 14.37 C 30.92 13.65 26.45 20.47 23.49 29.07 C 20.53 37.67 19.85 45.79 24.85 48.79 C 24.73 42.51 26.72 36.74 30.77 31.58 C 34.82 26.41 36.81 20.65 36.7 14.37 Z';

const BEAN_RIGHT_PATH =
  'M 39.15 15.21 C 44.15 18.21 43.47 26.33 40.51 34.93 C 37.55 43.53 33.08 50.35 27.3 49.63 C 27.19 43.35 29.18 37.59 33.23 32.42 C 37.28 27.26 39.27 21.49 39.15 15.21 Z';

const MARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-14 w-14',
};

const HORIZONTAL_CONFIG: Record<
  BrandLogoSize,
  {
    wrapper: string;
    icon: string;
    wordmark: string;
    tagline: string;
  }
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
  {
    wrapper: string;
    icon: string;
    wordmark: string;
    tagline: string;
  }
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
  className?: string;
}

function BrandEmblemSvg({
  monochrome = false,
  decorative = false,
  className,
}: BrandEmblemSvgProps) {
  const uid = useId();
  const safeUid = uid.replace(/:/g, '');
  const bracketGradId = `cc-bracket-${safeUid}`;
  const beanGradId = `cc-bean-${safeUid}`;
  const beanShadeGradId = `cc-bean-shade-${safeUid}`;

  const bracketStroke = monochrome ? 'currentColor' : `url(#${bracketGradId})`;
  const beanFill = monochrome ? 'currentColor' : `url(#${beanGradId})`;
  const beanShadeFill = monochrome
    ? 'currentColor'
    : `url(#${beanShadeGradId})`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={cn('shrink-0', className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Code & Cafe'}
      aria-hidden={decorative ? true : undefined}
    >
      {!monochrome && (
        <defs>
          <linearGradient
            id={bracketGradId}
            x1="6.5"
            y1="18"
            x2="57.5"
            y2="46"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0%"
              stopColor="var(--brand-bracket-start, #0f172a)"
            />
            <stop
              offset="100%"
              stopColor="var(--brand-bracket-end, #334155)"
            />
          </linearGradient>
          <linearGradient
            id={beanGradId}
            x1="20"
            y1="14"
            x2="44"
            y2="50"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--brand-bean-start, #d98032)" />
            <stop offset="100%" stopColor="var(--brand-bean-end, #8f4212)" />
          </linearGradient>
          <linearGradient
            id={beanShadeGradId}
            x1="22"
            y1="14"
            x2="44"
            y2="50"
            gradientUnits="userSpaceOnUse"
          >
            <stop
              offset="0%"
              stopColor="var(--brand-bean-shade-start, #c46d22)"
            />
            <stop
              offset="100%"
              stopColor="var(--brand-bean-shade-end, #7b360d)"
            />
          </linearGradient>
        </defs>
      )}
      <path
        d={BRACKET_LEFT_PATH}
        stroke={bracketStroke}
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={BRACKET_RIGHT_PATH}
        stroke={bracketStroke}
        strokeWidth="5.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={BEAN_LEFT_PATH} fill={beanFill} />
      <path d={BEAN_RIGHT_PATH} fill={beanShadeFill} />
    </svg>
  );
}

export default function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  showTagline = false,
  className,
}: BrandLogoProps) {
  if (variant === 'mark') {
    return (
      <BrandEmblemSvg className={cn(MARK_SIZE_CLASSES[size], className)} />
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
        className={cn(
          'inline-flex flex-col items-center text-center text-[var(--color-01)]',
          cfg.wrapper,
          className,
        )}
      >
        <BrandEmblemSvg decorative className={cfg.icon} />
        <span className="flex flex-col items-center gap-1">
          <span
            className={cn(
              'font-sans font-bold tracking-tight text-current',
              cfg.wordmark,
            )}
          >
            Code{' '}
            <span className="font-semibold text-[var(--brand-amp,#c87328)]">
              &amp;
            </span>{' '}
            Cafe
          </span>
          {showTagline && (
            <span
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
      className={cn(
        'inline-flex items-center text-[var(--color-01)]',
        cfg.wrapper,
        className,
      )}
    >
      <BrandEmblemSvg decorative className={cfg.icon} />
      <span className="flex flex-col">
        <span
          className={cn(
            'whitespace-nowrap font-sans font-bold tracking-tight text-current',
            cfg.wordmark,
          )}
        >
          Code{' '}
          <span className="font-semibold text-[var(--brand-cafe-end,#d97706)]">
            &amp;
          </span>{' '}
          Cafe
        </span>
        {showTagline && (
          <span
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
