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

const CUP_COMPOUND_PATH =
  'M 11.7 25.8 L 41.3 25.8 Q 44.5 25.8 44.5 29 L 44.5 36 C 44.5 47.2 37.3 53.8 26.5 53.8 C 15.7 53.8 8.5 47.2 8.5 36 L 8.5 29 Q 8.5 25.8 11.7 25.8 Z M 14.74 38.6 L 19.74 33.8 A 1.38 1.38 0 0 1 21.66 35.8 L 17.69 39.6 L 21.66 43.4 A 1.38 1.38 0 0 1 19.74 45.4 L 14.74 40.6 A 1.38 1.38 0 0 1 14.74 38.6 Z M 30.04 33.97 L 25.44 46.17 A 1.32 1.32 0 0 1 22.96 45.23 L 27.56 33.03 A 1.32 1.32 0 0 1 30.04 33.97 Z M 38.26 40.6 L 33.26 45.4 A 1.38 1.38 0 0 1 31.34 43.4 L 35.31 39.6 L 31.34 35.8 A 1.38 1.38 0 0 1 33.26 33.8 L 38.26 38.6 A 1.38 1.38 0 0 1 38.26 40.6 Z';

const HANDLE_PATH =
  'M 43.3 29 L 47.7 29 C 52.3 29 55.5 32.1 55.5 36.6 C 55.5 41.1 52.3 44.2 47.5 44.2 L 40.7 44.2 L 42.1 40.3 L 47.3 40.3 C 49.8 40.3 51.5 38.8 51.5 36.6 C 51.5 34.4 49.8 32.9 47.3 32.9 L 43.3 32.9 Z';

const BEAN_LEFT_PATH =
  'M 23.21 5.21 C 20.93 6.1 20.29 9.52 21.68 12.95 C 23.06 16.38 25.9 18.4 28.16 17.45 C 27.92 13.17 22.85 9.73 23.21 5.21 Z';

const BEAN_RIGHT_PATH =
  'M 29.79 16.79 C 32.07 15.9 32.71 12.48 31.32 9.05 C 29.94 5.62 27.1 3.6 24.84 4.55 C 25.08 8.83 30.15 12.27 29.79 16.79 Z';

const AROMA_LEFT_PATH = 'M 16.3 22.8 C 14 19.7 18.3 17.1 16.1 13.6';
const AROMA_RIGHT_PATH = 'M 36.7 22.8 C 34.4 19.7 38.7 17.1 36.5 13.6';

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
  const codeGradId = `cc-code-${safeUid}`;
  const cafeGradId = `cc-cafe-${safeUid}`;

  const codeFill = monochrome ? 'currentColor' : `url(#${codeGradId})`;
  const cafeFill = monochrome ? 'currentColor' : `url(#${cafeGradId})`;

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
            id={codeGradId}
            x1="8.5"
            y1="26"
            x2="55.5"
            y2="59"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--brand-code-start, #6941c6)" />
            <stop offset="100%" stopColor="var(--brand-code-end, #3538cd)" />
          </linearGradient>
          <linearGradient
            id={cafeGradId}
            x1="15"
            y1="23"
            x2="38"
            y2="4.5"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="var(--brand-cafe-start, #c4320a)" />
            <stop offset="100%" stopColor="var(--brand-cafe-end, #d97706)" />
          </linearGradient>
        </defs>
      )}
      <g>
        <path
          d={AROMA_LEFT_PATH}
          fill="none"
          stroke={cafeFill}
          strokeWidth="2.7"
          strokeLinecap="round"
        />
        <path
          d={AROMA_RIGHT_PATH}
          fill="none"
          stroke={cafeFill}
          strokeWidth="2.7"
          strokeLinecap="round"
        />
        <path d={BEAN_LEFT_PATH} fill={cafeFill} />
        <path d={BEAN_RIGHT_PATH} fill={cafeFill} />
      </g>
      <g>
        <path d={HANDLE_PATH} fill={codeFill} />
        <path d={CUP_COMPOUND_PATH} fill={codeFill} fillRule="evenodd" />
        <rect
          x="12.5"
          y="56.6"
          width="28"
          height="3.4"
          rx="1.7"
          fill={codeFill}
        />
      </g>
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
            <span className="font-semibold text-[var(--brand-cafe-end,#d97706)]">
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
