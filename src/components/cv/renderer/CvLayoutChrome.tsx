'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Check,
  Download,
  FileText,
  Globe,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Share2,
  Sparkles,
} from 'lucide-react';
import React from 'react';

import PostBlog from '@/components/post-blog';
import { Button } from '@/components/ui/button';

import { safeHref } from '@/utils/sanitizeCvHtml';

import type { CvChromeCopy } from './chrome';
import { CvBlockBody } from './CvBlockBody';

import type {
  CvLayoutPreset,
  ICvBlock,
  ICvProfile,
  IPublicUserSummary,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

export function CvContactRow({
  cv,
  isApple = false,
}: {
  cv: ICvProfile;
  isApple?: boolean;
}) {
  const websiteHref = safeHref(cv.website);
  const resumeHref = safeHref(cv.resumePdfUrl);
  if (
    !cv.location &&
    !cv.publicEmail &&
    !cv.phone &&
    !websiteHref &&
    !resumeHref
  ) {
    return null;
  }

  return (
    <div
      className={`${
        isApple ? 'mt-6 gap-x-5 gap-y-2.5' : 'mt-4 gap-x-4 gap-y-2'
      } flex flex-wrap items-center text-sm text-[var(--cv-ink-secondary)]`}
    >
      {cv.location && (
        <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
          <MapPin
            className={`${
              isApple ? 'text-[var(--cv-ink-tertiary)]' : 'cv-accent-text'
            } h-4 w-4 shrink-0`}
          />
          <span className="break-words">{cv.location}</span>
        </span>
      )}
      {cv.publicEmail && (
        <a
          href={`mailto:${cv.publicEmail}`}
          className="inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 py-1 transition-colors hover:text-[var(--cv-ink)] lg:min-h-0 lg:py-0"
        >
          <Mail
            className={`${
              isApple ? 'text-[var(--cv-ink-tertiary)]' : 'cv-accent-text'
            } h-4 w-4 shrink-0`}
          />
          <span className="break-all">{cv.publicEmail}</span>
        </a>
      )}
      {cv.phone && (
        <a
          href={`tel:${cv.phone}`}
          className="cv-tabular inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 py-1 transition-colors hover:text-[var(--cv-ink)] lg:min-h-0 lg:py-0"
        >
          <Phone
            className={`${
              isApple ? 'text-[var(--cv-ink-tertiary)]' : 'cv-accent-text'
            } h-4 w-4 shrink-0`}
          />
          <span className="break-words">{cv.phone}</span>
        </a>
      )}
      {websiteHref && (
        <a
          href={websiteHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 py-1 transition-colors hover:text-[var(--cv-ink)] lg:min-h-0 lg:py-0"
        >
          <Globe
            className={`${
              isApple ? 'text-[var(--cv-ink-tertiary)]' : 'cv-accent-text'
            } h-4 w-4 shrink-0`}
          />
          <span className="break-all">
            {cv.website.replace(/^https?:\/\//i, '')}
          </span>
        </a>
      )}
      {resumeHref && (
        <a
          href={resumeHref}
          target="_blank"
          rel="noopener noreferrer"
          className="cv-accent-text inline-flex min-h-[44px] min-w-0 max-w-full items-center gap-1.5 py-1 font-semibold hover:underline lg:min-h-0 lg:py-0"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>CV PDF</span>
        </a>
      )}
    </div>
  );
}

export function CvSocialLinks({
  cv,
  isApple = false,
}: {
  cv: ICvProfile;
  isApple?: boolean;
}) {
  if (!cv.socialLinks?.length) return null;
  return (
    <div className={`${isApple ? 'mt-5' : 'mt-4'} flex flex-wrap gap-2`}>
      {cv.socialLinks.map((social, idx) => {
        const href = safeHref(social.url);
        if (!href && !social.label) return null;
        const label = social.label || social.platform || 'Link';

        if (isApple) {
          return href ? (
            <a
              key={social.id || idx}
              href={href}
              target={href.startsWith('http') ? '_blank' : undefined}
              rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="cv-apple-link-pill"
            >
              <span>{label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[var(--cv-ink-secondary)]" />
            </a>
          ) : (
            <span key={social.id || idx} className="cv-neutral-chip">
              {label}
            </span>
          );
        }

        return href ? (
          <a
            key={social.id || idx}
            href={href}
            target={href.startsWith('http') ? '_blank' : undefined}
            rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
            className="inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-full border border-[var(--cv-hairline-strong)] px-3.5 py-2 text-xs font-medium text-[var(--cv-ink)] transition-colors hover:border-[var(--cv-accent-ink)] hover:text-[var(--cv-accent-ink)] lg:min-h-0 lg:px-3 lg:py-1"
          >
            <Link2 className="h-3.5 w-3.5" />
            <span>{label}</span>
          </a>
        ) : (
          <span key={social.id || idx} className="cv-neutral-chip">
            {label}
          </span>
        );
      })}
    </div>
  );
}

export function CvActionButtons({
  isPreview,
  isOwner,
  copied,
  copy,
  onCopyLink,
  onPrint,
}: {
  isPreview: boolean;
  isOwner: boolean;
  copied: boolean;
  copy: CvChromeCopy;
  onCopyLink: () => void;
  onPrint: () => void;
}) {
  if (isPreview) return null;
  return (
    <div className="cv-no-print flex flex-wrap items-center gap-2">
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCopyLink}
        className="min-h-[44px] gap-1.5 lg:min-h-[36px]"
      >
        {copied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[var(--color-08)]" />
            <span>{copy.copied}</span>
          </>
        ) : (
          <>
            <Share2 className="h-3.5 w-3.5" />
            <span>{copy.share}</span>
          </>
        )}
      </Button>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onPrint}
        className="min-h-[44px] gap-1.5 lg:min-h-[36px]"
      >
        <Printer className="h-3.5 w-3.5" />
        <span>{copy.print}</span>
      </Button>
      {isOwner && (
        <Button
          asChild
          size="sm"
          className="cv-accent-btn min-h-[44px] gap-1.5 border lg:min-h-[36px]"
        >
          <Link to="/cv-studio">
            <Pencil className="h-3.5 w-3.5" />
            <span>{copy.edit}</span>
          </Link>
        </Button>
      )}
    </div>
  );
}

export function CvAppleFloatBar({
  cv,
  visibleBlocks,
  postsCount,
  isPreview,
  isOwner,
  copied,
  copy,
  onSectionJump,
  onCopyLink,
  onPrint,
}: {
  cv: ICvProfile;
  visibleBlocks: ICvBlock[];
  postsCount: number;
  isPreview: boolean;
  isOwner: boolean;
  copied: boolean;
  copy: CvChromeCopy;
  onSectionJump: (
    e: React.MouseEvent<HTMLAnchorElement>,
    elementId: string,
  ) => void;
  onCopyLink: () => void;
  onPrint: () => void;
}) {
  const navItems = visibleBlocks
    .filter((b) => Boolean(b.title?.trim()))
    .map((b) => ({
      id: `cv-block-${b.id}`,
      label: b.title.trim(),
    }));

  if (cv.theme?.showPosts && postsCount > 0) {
    navItems.push({ id: 'cv-posts', label: copy.articles });
  }

  if (isPreview && navItems.length === 0) return null;

  return (
    <nav
      aria-label="CV Navigation"
      className={`cv-apple-floatbar cv-no-print ${
        isPreview ? 'cv-apple-floatbar--preview' : ''
      }`}
    >
      <div className="cv-apple-floatbar__nav">
        <a
          href="#cv-top"
          onClick={(e) => onSectionJump(e, 'cv-top')}
          className="cv-apple-floatbar__link"
        >
          {copy.overview}
        </a>
        {navItems.map((nav) => (
          <a
            key={nav.id}
            href={`#${nav.id}`}
            onClick={(e) => onSectionJump(e, nav.id)}
            className="cv-apple-floatbar__link"
          >
            {nav.label}
          </a>
        ))}
      </div>

      {!isPreview && (
        <div className="cv-apple-floatbar__actions">
          <button
            type="button"
            onClick={onCopyLink}
            aria-label={copied ? copy.copied : copy.share}
            title={copied ? copy.copied : copy.share}
            className="cv-apple-floatbar__btn"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-08)]" />
                <span className="hidden sm:inline">{copy.copied}</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">{copy.share}</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onPrint}
            aria-label={copy.print}
            title={copy.print}
            className="cv-apple-floatbar__btn"
          >
            <Printer className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">{copy.print}</span>
          </button>
          {isOwner && (
            <Link
              to="/cv-studio"
              aria-label={copy.edit}
              title={copy.edit}
              className="cv-apple-floatbar__btn cv-apple-floatbar__btn--primary"
            >
              <Pencil className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">{copy.edit}</span>
            </Link>
          )}
        </div>
      )}
    </nav>
  );
}

export function CvBlocksSection({
  visibleBlocks,
  layout,
  isOwner,
  copy,
  displayName,
}: {
  visibleBlocks: ICvBlock[];
  layout: CvLayoutPreset;
  isOwner: boolean;
  copy: CvChromeCopy;
  displayName: string;
}) {
  if (!visibleBlocks.length) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--cv-hairline-strong)] p-10 text-center">
        <Sparkles className="cv-accent-text mx-auto mb-3 h-7 w-7" />
        <p className="text-base font-semibold text-[var(--cv-ink)]">
          {copy.emptyBlocksTitle}
        </p>
        <p className="mt-1 text-sm text-[var(--cv-ink-secondary)]">
          {isOwner ? copy.emptyBlocksOwner : copy.emptyBlocksVisitor}
        </p>
      </div>
    );
  }

  return (
    <div className="cv-blocks-grid">
      {visibleBlocks.map((block) => {
        const spanClass =
          layout === 'minimal'
            ? 'cv-block--full'
            : block.span === 'half'
              ? 'cv-block--half'
              : 'cv-block--full';
        const variantClass =
          layout === 'minimal'
            ? 'cv-block--default'
            : `cv-block--${block.styleVariant || 'card'}`;

        return (
          <section
            key={block.id}
            id={`cv-block-${block.id}`}
            className={`cv-block ${spanClass} ${variantClass} focus:outline-none`}
          >
            {(block.title || block.subtitle) && (
              <header className={layout === 'apple' ? 'mb-6' : 'mb-4'}>
                {block.title && (
                  <h2 className="cv-block-title">{block.title}</h2>
                )}
                {block.subtitle && (
                  <p className="cv-block-subtitle">{block.subtitle}</p>
                )}
              </header>
            )}
            <CvBlockBody block={block} copy={copy} displayName={displayName} />
          </section>
        );
      })}
    </div>
  );
}

export function CvPostsSection({
  cv,
  user,
  posts,
  layout,
  isPreview,
  copy,
}: {
  cv: ICvProfile;
  user: IPublicUserSummary;
  posts: IPostItem[];
  layout: CvLayoutPreset;
  isPreview: boolean;
  copy: CvChromeCopy;
}) {
  if (!cv.theme?.showPosts || !posts.length) return null;
  return (
    <section
      id="cv-posts"
      className="mt-12 scroll-mt-36 border-t border-[var(--cv-hairline)] pt-10 focus:outline-none"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 break-words text-2xl font-bold tracking-[-0.025em] text-[var(--cv-ink)]">
            <FileText className="cv-accent-text h-5 w-5 shrink-0" />
            <span className="min-w-0 break-words">
              {copy.postsTitle(user.username)}
            </span>
          </h2>
          <p className="mt-1 text-sm text-[var(--cv-ink-secondary)]">
            {copy.postsSubtitle}
          </p>
        </div>
        <span className="cv-neutral-chip cv-tabular">
          {copy.postsCount(posts.length)}
        </span>
      </div>
      <div
        className={`cv-posts-grid grid grid-cols-1 gap-6 md:grid-cols-2 ${
          layout === 'split' ? '' : 'lg:grid-cols-3'
        }`}
      >
        {posts.map((post, idx) => (
          <PostBlog
            key={post.id ?? `${post.title}-${idx}`}
            postItems={post}
            showEditAction={!isPreview}
          />
        ))}
      </div>
    </section>
  );
}
