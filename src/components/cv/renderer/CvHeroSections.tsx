'use client';

import React from 'react';

import { getInitials } from './chrome';
import { CvContactRow, CvSocialLinks } from './CvLayoutChrome';

import type {
  CvCoverStyle,
  CvLayoutPreset,
  ICvProfile,
  IPublicUserSummary,
} from '@/types/model/cv';

export function CvAppleHero({
  user,
  cv,
  displayName,
  avatarSrc,
  coverImgSrc,
  coverStyle,
}: {
  user: IPublicUserSummary;
  cv: ICvProfile;
  displayName: string;
  avatarSrc: string;
  coverImgSrc: string;
  coverStyle: CvCoverStyle;
}) {
  return (
    <section className="cv-apple-hero">
      {coverStyle !== 'minimal' && !coverImgSrc && (
        <div className="cv-apple-hero__mesh" aria-hidden="true" />
      )}

      <div className="cv-apple-hero__content">
        {coverImgSrc && (
          <div className="cv-apple-hero__banner">
            <img
              src={coverImgSrc}
              alt={`${displayName} cover banner`}
              loading="eager"
              decoding="async"
              fetchPriority="high"
            />
          </div>
        )}

        <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="cv-apple-avatar">
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="cv-accent-text text-2xl font-bold">
                {getInitials(displayName)}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="cv-neutral-chip max-w-full break-all">
                @{user.username}
              </span>
              {cv.availability && (
                <span className="cv-availability-pill">
                  <span className="cv-availability-dot" />
                  <span>{cv.availability}</span>
                </span>
              )}
            </div>
            <h1 className="cv-apple-name">{displayName}</h1>
            {cv.headline && <p className="cv-apple-headline">{cv.headline}</p>}
          </div>
        </div>

        {cv.tagline && <p className="cv-apple-tagline mt-5">{cv.tagline}</p>}

        {cv.bio && (
          <p className="cv-apple-bio mt-3 whitespace-pre-line">{cv.bio}</p>
        )}

        <CvContactRow cv={cv} isApple />
        <CvSocialLinks cv={cv} isApple />
      </div>
    </section>
  );
}

export function CvSplitRailHero({
  user,
  cv,
  displayName,
  avatarSrc,
  coverImgSrc,
  coverStyle,
  showCover,
  actionButtons,
}: {
  user: IPublicUserSummary;
  cv: ICvProfile;
  displayName: string;
  avatarSrc: string;
  coverImgSrc: string;
  coverStyle: CvCoverStyle;
  showCover: boolean;
  actionButtons: React.ReactNode;
}) {
  return (
    <aside className="cv-split-rail">
      <div className="cv-hero !mb-0">
        {showCover && (
          <div className={`cv-cover cv-cover--${coverStyle} !h-[120px]`}>
            {coverImgSrc && (
              <img
                src={coverImgSrc}
                alt={`${displayName} cover banner`}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                className="cv-cover__img"
              />
            )}
          </div>
        )}
        <div className="cv-hero-body !p-6">
          <div
            className={`cv-avatar-ring ${
              showCover ? 'cv-avatar-ring--pulled' : ''
            }`}
          >
            {avatarSrc ? (
              <img
                src={avatarSrc}
                alt={displayName}
                decoding="async"
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="cv-accent-text text-2xl font-bold">
                {getInitials(displayName)}
              </span>
            )}
          </div>
          <div className="mt-4 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-medium text-[var(--cv-ink-secondary)]">
                @{user.username}
              </span>
              {cv.availability && (
                <span className="cv-availability-pill">
                  <span className="cv-availability-dot" />
                  <span>{cv.availability}</span>
                </span>
              )}
            </div>
            <h1 className="break-words text-2xl font-bold tracking-[-0.025em] text-[var(--cv-ink)]">
              {displayName}
            </h1>
            {cv.headline && (
              <p className="cv-accent-text text-sm font-semibold">
                {cv.headline}
              </p>
            )}
            {cv.tagline && (
              <p className="text-xs leading-relaxed text-[var(--cv-ink-secondary)]">
                {cv.tagline}
              </p>
            )}
          </div>
          {cv.bio && (
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--cv-ink)] opacity-90">
              {cv.bio}
            </p>
          )}
          <CvContactRow cv={cv} />
          <CvSocialLinks cv={cv} />
          <div className="mt-5 border-t border-[var(--cv-hairline)] pt-4">
            {actionButtons}
          </div>
        </div>
      </div>
    </aside>
  );
}

export function CvClassicHero({
  user,
  cv,
  displayName,
  avatarSrc,
  coverImgSrc,
  coverStyle,
  layout,
  showCover,
  actionButtons,
}: {
  user: IPublicUserSummary;
  cv: ICvProfile;
  displayName: string;
  avatarSrc: string;
  coverImgSrc: string;
  coverStyle: CvCoverStyle;
  layout: CvLayoutPreset;
  showCover: boolean;
  actionButtons: React.ReactNode;
}) {
  return (
    <section
      className={`cv-hero ${layout === 'minimal' ? 'cv-hero--minimal' : ''}`}
    >
      {showCover && (
        <div className={`cv-cover cv-cover--${coverStyle}`}>
          {coverImgSrc && (
            <img
              src={coverImgSrc}
              alt={`${displayName} cover banner`}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="cv-cover__img"
            />
          )}
        </div>
      )}
      <div className="cv-hero-body">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-end">
            <div
              className={`cv-avatar-ring ${
                showCover ? 'cv-avatar-ring--pulled' : ''
              }`}
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={displayName}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="cv-accent-text text-2xl font-bold">
                  {getInitials(displayName)}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="cv-neutral-chip max-w-full break-all">
                  /{user.username}
                </span>
                {cv.availability && (
                  <span className="cv-availability-pill">
                    <span className="cv-availability-dot" />
                    <span>{cv.availability}</span>
                  </span>
                )}
              </div>
              <h1 className="break-words text-3xl font-bold tracking-[-0.03em] text-[var(--cv-ink)] md:text-4xl">
                {displayName}
              </h1>
              {cv.headline && (
                <p className="cv-accent-text break-words text-base font-semibold md:text-lg">
                  {cv.headline}
                </p>
              )}
            </div>
          </div>
          {actionButtons}
        </div>

        {cv.tagline && (
          <p className="mt-4 text-base italic text-[var(--cv-ink-secondary)]">
            {cv.tagline}
          </p>
        )}

        {cv.bio && (
          <p className="cv-measure mt-3 whitespace-pre-line text-sm leading-7 text-[var(--cv-ink)] opacity-90 md:text-base">
            {cv.bio}
          </p>
        )}

        <CvContactRow cv={cv} />
        <CvSocialLinks cv={cv} />
      </div>
    </section>
  );
}
