'use client';

import React, { useId } from 'react';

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

const BRACKET_LEFT_PATH = 'M 17.5 18 L 5.5 32 L 17.5 46';
const BRACKET_RIGHT_PATH = 'M 46.5 18 L 58.5 32 L 46.5 46';

const BEAN_LEFT_PATH =
  'M 36.7 14.37 C 30.92 13.65 26.45 20.47 23.49 29.07 C 20.53 37.67 19.85 45.79 24.85 48.79 C 24.73 42.51 26.72 36.74 30.77 31.58 C 34.82 26.41 36.81 20.65 36.7 14.37 Z';

const BEAN_RIGHT_PATH =
  'M 39.15 15.21 C 44.15 18.21 43.47 26.33 40.51 34.93 C 37.55 43.53 33.08 50.35 27.3 49.63 C 27.19 43.35 29.18 37.59 33.23 32.42 C 37.28 27.26 39.27 21.49 39.15 15.21 Z';

const BEAN_SNOW_CAP_PATH =
  'M 27.9 18.0 C 28.4 15.1 30.3 13.1 32.5 12.6 C 33.4 11.1 35.6 10.6 37.2 11.7 C 38.7 11.4 40.6 12.2 41.3 13.8 C 42.3 14.8 42.6 16.5 42.1 17.7 C 41.2 18.4 39.8 18.2 38.8 17.0 C 37.9 18.2 36.4 18.6 35.2 17.4 C 34.1 16.6 32.8 16.8 31.7 17.9 C 30.6 18.9 28.8 18.9 27.9 18.0 Z';

const BEAN_SNOW_HIGHLIGHT_PATH =
  'M 30.2 14.5 C 31.4 13.4 32.7 13.1 33.4 12.4 C 34.4 11.6 35.9 11.6 37.0 12.3 C 38.2 12.2 39.6 12.8 40.3 13.9';

const LEFT_BRACKET_SNOW_PATH =
  'M 13.9 17.2 C 14.2 15.1 15.8 14.0 17.5 14.2 C 18.9 14.3 20.1 15.2 20.3 16.6 C 19.6 17.4 18.4 17.2 17.4 16.7 C 16.3 17.4 14.8 17.8 13.9 17.2 Z';

const RIGHT_BRACKET_SNOW_PATH =
  'M 43.7 16.6 C 43.9 15.2 45.1 14.3 46.5 14.2 C 48.2 14.0 49.8 15.1 50.1 17.2 C 49.2 17.8 47.7 17.4 46.6 16.7 C 45.6 17.2 44.4 17.4 43.7 16.6 Z';

const FROST_GLINT_LEFT_PATH =
  'M 24.8 9.2 L 25.35 10.85 L 27.0 11.4 L 25.35 11.95 L 24.8 13.6 L 24.25 11.95 L 22.6 11.4 L 24.25 10.85 Z';

const FROST_GLINT_RIGHT_PATH =
  'M 44.0 8.3 L 44.42 9.58 L 45.7 10.0 L 44.42 10.42 L 44.0 11.7 L 43.58 10.42 L 42.3 10.0 L 43.58 9.58 Z';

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
  showWinterSnow?: boolean;
  className?: string;
}

function BrandEmblemSvg({
  monochrome = false,
  decorative = false,
  showWinterSnow = false,
  className,
}: BrandEmblemSvgProps) {
  const uid = useId();
  const safeUid = uid.replace(/:/g, '');
  const bracketGradId = `cc-bracket-${safeUid}`;
  const beanGradId = `cc-bean-${safeUid}`;
  const beanShadeGradId = `cc-bean-shade-${safeUid}`;
  const snowCapGradId = `cc-snow-cap-${safeUid}`;
  const snowTuftGradId = `cc-snow-tuft-${safeUid}`;

  const bracketStroke = monochrome ? 'currentColor' : `url(#${bracketGradId})`;
  const beanFill = monochrome ? 'currentColor' : `url(#${beanGradId})`;
  const beanShadeFill = monochrome
    ? 'currentColor'
    : `url(#${beanShadeGradId})`;

  const renderSnow = !monochrome && showWinterSnow;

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
            <stop offset="0%" stopColor="var(--brand-bracket-start, #0f172a)" />
            <stop offset="100%" stopColor="var(--brand-bracket-end, #334155)" />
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
          {renderSnow && (
            <>
              <linearGradient
                id={snowCapGradId}
                x1="35"
                y1="10.5"
                x2="35"
                y2="19.2"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="58%" stopColor="#eef6ff" />
                <stop offset="100%" stopColor="#bddaf8" />
              </linearGradient>
              <linearGradient
                id={snowTuftGradId}
                x1="17"
                y1="14"
                x2="17"
                y2="18"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="60%" stopColor="#eff7ff" />
                <stop offset="100%" stopColor="#c7e0fb" />
              </linearGradient>
            </>
          )}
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
      {renderSnow && (
        <g aria-hidden="true" data-brand-snow="emblem">
          <path
            d={LEFT_BRACKET_SNOW_PATH}
            transform="translate(0 0.75)"
            fill="rgba(28, 56, 92, 0.16)"
          />
          <path
            d={LEFT_BRACKET_SNOW_PATH}
            fill={`url(#${snowTuftGradId})`}
            stroke="rgba(104, 148, 200, 0.8)"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d={RIGHT_BRACKET_SNOW_PATH}
            transform="translate(0 0.75)"
            fill="rgba(28, 56, 92, 0.2)"
          />
          <path
            d={RIGHT_BRACKET_SNOW_PATH}
            fill={`url(#${snowTuftGradId})`}
            stroke="rgba(104, 148, 200, 0.8)"
            strokeWidth="0.95"
            strokeLinejoin="round"
          />
          <path
            d={BEAN_SNOW_CAP_PATH}
            transform="translate(0 1.1)"
            fill="rgba(28, 56, 92, 0.26)"
          />
          <path
            d={BEAN_SNOW_CAP_PATH}
            fill={`url(#${snowCapGradId})`}
            stroke="rgba(104, 148, 200, 0.82)"
            strokeWidth="1.05"
            strokeLinejoin="round"
          />
          <path
            d={BEAN_SNOW_HIGHLIGHT_PATH}
            stroke="#ffffff"
            strokeWidth="1.15"
            strokeLinecap="round"
            opacity="0.95"
          />
          <path
            d={FROST_GLINT_LEFT_PATH}
            fill="#ffffff"
            stroke="rgba(148, 178, 214, 0.55)"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
          <path
            d={FROST_GLINT_RIGHT_PATH}
            fill="#ffffff"
            stroke="rgba(148, 178, 214, 0.55)"
            strokeWidth="0.45"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}

interface WordmarkSnowCapProps {
  word: 'code' | 'cafe';
}

function WordmarkSnowCap({ word }: WordmarkSnowCapProps) {
  const uid = useId();
  const safeUid = uid.replace(/:/g, '');
  const gradId = `cc-word-snow-${word}-${safeUid}`;

  if (word === 'code') {
    return (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 120 20"
        fill="none"
        aria-hidden="true"
        data-brand-snow="wordmark-code"
        className="pointer-events-none absolute -top-[0.11em] left-0 h-[0.4em] w-full select-none overflow-visible"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="0"
            y1="4"
            x2="0"
            y2="18"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="58%" stopColor="#eef6ff" />
            <stop offset="100%" stopColor="#bddaf8" />
          </linearGradient>
        </defs>
        <g>
          <path
            d="M 5.5 14.4 C 6.4 9.5 11.4 6.2 17.5 6.4 C 21.8 6.5 25.0 7.6 27.6 9.0 C 30.8 10.6 32.8 12.2 32.5 14.6 C 31.8 16.0 30.3 16.0 29.0 14.7 C 27.4 17.5 24.5 17.5 23.1 14.5 C 19.6 13.7 15.8 13.8 12.5 15.1 C 10.4 16.1 6.8 16.1 5.5 14.4 Z"
            transform="translate(0 1.1)"
            fill="rgba(30, 58, 95, 0.22)"
          />
          <path
            d="M 5.5 14.4 C 6.4 9.5 11.4 6.2 17.5 6.4 C 21.8 6.5 25.0 7.6 27.6 9.0 C 30.8 10.6 32.8 12.2 32.5 14.6 C 31.8 16.0 30.3 16.0 29.0 14.7 C 27.4 17.5 24.5 17.5 23.1 14.5 C 19.6 13.7 15.8 13.8 12.5 15.1 C 10.4 16.1 6.8 16.1 5.5 14.4 Z"
            fill={`url(#${gradId})`}
            stroke="rgba(104, 148, 200, 0.84)"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
          <path
            d="M 9.8 10.2 C 12.6 8.2 16.5 7.9 20.6 8.6 C 23.4 9.0 26.0 9.9 27.8 11.1"
            stroke="#ffffff"
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.92"
          />
          <path
            d="M 80.5 13.8 C 81.2 9.4 84.3 7.6 87.6 7.8 C 90.4 8.0 92.6 9.8 93.0 13.6 C 91.6 15.0 89.2 14.4 87.3 13.6 C 85.4 14.6 82.0 15.1 80.5 13.8 Z"
            transform="translate(0 1.0)"
            fill="rgba(30, 58, 95, 0.2)"
          />
          <path
            d="M 80.5 13.8 C 81.2 9.4 84.3 7.6 87.6 7.8 C 90.4 8.0 92.6 9.8 93.0 13.6 C 91.6 15.0 89.2 14.4 87.3 13.6 C 85.4 14.6 82.0 15.1 80.5 13.8 Z"
            fill={`url(#${gradId})`}
            stroke="rgba(104, 148, 200, 0.82)"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M 83.2 10.2 C 85.0 9.2 87.6 9.2 89.6 10.1"
            stroke="#ffffff"
            strokeWidth="1.05"
            strokeLinecap="round"
            opacity="0.9"
          />
        </g>
      </svg>
    );
  }

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 108 20"
      fill="none"
      aria-hidden="true"
      data-brand-snow="wordmark-cafe"
      className="pointer-events-none absolute -top-[0.11em] left-0 h-[0.4em] w-full select-none overflow-visible"
    >
      <defs>
        <linearGradient
          id={gradId}
          x1="0"
          y1="4"
          x2="0"
          y2="18"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#eef6ff" />
          <stop offset="100%" stopColor="#bddaf8" />
        </linearGradient>
      </defs>
      <g>
        <path
          d="M 5.8 14.2 C 7.0 9.4 12.2 6.8 18.2 6.6 C 23.0 6.5 27.6 8.1 30.8 10.6 C 32.6 12.0 33.4 13.6 32.6 15.0 C 31.3 16.0 29.4 15.3 27.9 14.3 C 24.4 13.6 20.4 13.9 17.6 15.1 C 15.8 17.5 13.0 17.5 11.7 15.0 C 9.4 15.8 6.8 15.6 5.8 14.2 Z"
          transform="translate(0 1.1)"
          fill="rgba(30, 58, 95, 0.22)"
        />
        <path
          d="M 5.8 14.2 C 7.0 9.4 12.2 6.8 18.2 6.6 C 23.0 6.5 27.6 8.1 30.8 10.6 C 32.6 12.0 33.4 13.6 32.6 15.0 C 31.3 16.0 29.4 15.3 27.9 14.3 C 24.4 13.6 20.4 13.9 17.6 15.1 C 15.8 17.5 13.0 17.5 11.7 15.0 C 9.4 15.8 6.8 15.6 5.8 14.2 Z"
          fill={`url(#${gradId})`}
          stroke="rgba(104, 148, 200, 0.84)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        <path
          d="M 10.4 10.0 C 13.4 8.2 17.8 7.8 22.0 8.6 C 25.0 9.1 27.6 10.2 29.2 11.5"
          stroke="#ffffff"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.92"
        />
        <path
          d="M 67.0 13.8 C 67.9 9.2 71.8 6.8 76.2 7.0 C 79.6 7.2 82.6 9.2 83.2 12.8 C 83.2 14.5 82.0 16.5 80.6 16.3 C 79.2 16.1 78.6 14.6 77.8 13.6 C 75.2 13.2 72.2 13.7 70.2 14.8 C 68.6 15.4 67.2 14.9 67.0 13.8 Z"
          transform="translate(0 1.0)"
          fill="rgba(30, 58, 95, 0.2)"
        />
        <path
          d="M 67.0 13.8 C 67.9 9.2 71.8 6.8 76.2 7.0 C 79.6 7.2 82.6 9.2 83.2 12.8 C 83.2 14.5 82.0 16.5 80.6 16.3 C 79.2 16.1 78.6 14.6 77.8 13.6 C 75.2 13.2 72.2 13.7 70.2 14.8 C 68.6 15.4 67.2 14.9 67.0 13.8 Z"
          fill={`url(#${gradId})`}
          stroke="rgba(104, 148, 200, 0.82)"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M 70.4 10.0 C 72.6 8.8 75.8 8.7 78.4 9.9"
          stroke="#ffffff"
          strokeWidth="1.05"
          strokeLinecap="round"
          opacity="0.9"
        />
      </g>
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
      <span className="relative inline-block leading-none">
        Code
        {showWinterSnow && <WordmarkSnowCap word="code" />}
      </span>{' '}
      <span className="font-semibold text-[var(--brand-amp,#a85218)]">
        &amp;
      </span>{' '}
      <span className="relative inline-block leading-none">
        Cafe
        {showWinterSnow && <WordmarkSnowCap word="cafe" />}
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
  // Always emit compact snow SVG markup unless explicitly disabled or monochrome;
  // visibility is controlled on frame 1 by `:root[data-winter-snow="1"]` CSS
  // (set synchronously in #cnc-theme-init) so there is zero hydration pop-in.
  const renderWinterSnow = variant !== 'monochrome' && winterSnow !== false;
  const forceWinterSnow = winterSnow === true ? '1' : undefined;

  if (variant === 'mark') {
    return (
      <span
        data-brand-snow-force={forceWinterSnow}
        className="inline-flex shrink-0"
      >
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
