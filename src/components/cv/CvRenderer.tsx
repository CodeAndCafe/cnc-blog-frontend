'use client';

import React, { useMemo, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { isValidThemePreset } from '@/lib/theme-presets';
import { normalizeAppLocale } from '@/hooks/useLocale';

import { useTheme } from '@/providers/theme-provider';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import { type CvChromeLocale,CV_CHROME_COPY } from './renderer/chrome';
import {
  CvAppleHero,
  CvClassicHero,
  CvSplitRailHero,
} from './renderer/CvHeroSections';
import {
  CvActionButtons,
  CvAppleFloatBar,
  CvBlocksSection,
  CvPostsSection,
} from './renderer/CvLayoutChrome';

import {
  type CvPreviewPolarity,
  type CvVisitorPolarity,
  type ICvProfile,
  type IPublicUserSummary,
  getContrastingAccentFg,
  resolveCvAccentMode,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

export { type CvChromeLocale, detectCvLocale } from './renderer/chrome';

interface CvRendererProps {
  user: IPublicUserSummary;
  cv: ICvProfile;
  posts?: IPostItem[];
  isOwner?: boolean;
  isPreview?: boolean;
  previewPolarity?: CvPreviewPolarity;
}

const CvRenderer = React.memo(function CvRenderer({
  user,
  cv,
  posts = [],
  isOwner = false,
  isPreview = false,
  previewPolarity,
}: CvRendererProps) {
  const { i18n } = useTranslation();
  const { preset: sitePreset } = useTheme();
  const [copied, setCopied] = useState(false);

  const locale: CvChromeLocale = normalizeAppLocale(
    i18n.resolvedLanguage || i18n.language,
  );
  const copy = CV_CHROME_COPY[locale];

  const visibleBlocks = useMemo(
    () => (cv.blocks || []).filter((b) => b.visible !== false),
    [cv.blocks],
  );

  const displayName =
    cv.fullName?.trim() || user.fullName?.trim() || user.username;
  const avatarSrc = resolveMediaUrl(cv.avatarUrl || user.avatarImageUrl);
  const coverImgSrc = resolveMediaUrl(cv.theme?.coverImageUrl);
  const layout = cv.theme?.layout || 'editorial';
  const coverStyle = cv.theme?.coverStyle || 'aurora';

  const pinnedPreset =
    cv.theme?.themePreset &&
    cv.theme.themePreset !== 'sync' &&
    isValidThemePreset(cv.theme.themePreset)
      ? cv.theme.themePreset
      : null;

  const savedPolarity: CvVisitorPolarity =
    cv.theme?.visitorPolarity === 'light' ||
    cv.theme?.visitorPolarity === 'dark'
      ? cv.theme.visitorPolarity
      : 'auto';

  const effectivePolarity: CvPreviewPolarity =
    previewPolarity && previewPolarity !== 'auto'
      ? previewPolarity
      : savedPolarity;

  const dataCvPreset =
    pinnedPreset ?? (effectivePolarity !== 'auto' ? sitePreset : undefined);

  const polarityClass =
    effectivePolarity === 'print'
      ? 'cv-polarity-light cv-polarity-print'
      : effectivePolarity === 'light'
        ? 'cv-polarity-light'
        : effectivePolarity === 'dark'
          ? 'cv-polarity-dark'
          : '';

  const effectiveAccentMode = resolveCvAccentMode(cv.theme);
  const rawAccentHex = (cv.theme?.accentColor || '').trim();
  const isValidCustomHex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(rawAccentHex);
  const isCustomAccent = effectiveAccentMode === 'custom' && isValidCustomHex;

  const canvasStyle: React.CSSProperties | undefined = isCustomAccent
    ? ({
        '--cv-accent': rawAccentHex,
        '--cv-accent-fg': getContrastingAccentFg(rawAccentHex),
      } as React.CSSProperties)
    : undefined;

  const handleCopyLink = async () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/${encodeURIComponent(user.username)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const handleSectionJump = (
    e: React.MouseEvent<HTMLAnchorElement>,
    elementId: string,
  ) => {
    e.preventDefault();
    if (typeof document === 'undefined') return;
    const target = document.getElementById(elementId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState(null, '', `#${elementId}`);
      }
      if (!target.hasAttribute('tabindex')) {
        target.setAttribute('tabindex', '-1');
      }
      target.focus({ preventScroll: true });
    }
  };

  const showCover =
    layout !== 'minimal' && (coverStyle !== 'minimal' || Boolean(coverImgSrc));

  const actionButtons = (
    <CvActionButtons
      isPreview={isPreview}
      isOwner={isOwner}
      copied={copied}
      copy={copy}
      onCopyLink={handleCopyLink}
      onPrint={handlePrint}
    />
  );

  const blocksSection = (
    <CvBlocksSection
      visibleBlocks={visibleBlocks}
      layout={layout}
      isOwner={isOwner}
      copy={copy}
      displayName={displayName}
    />
  );

  const postsSection = (
    <CvPostsSection
      cv={cv}
      user={user}
      posts={posts}
      layout={layout}
      isPreview={isPreview}
      copy={copy}
    />
  );

  return (
    <div
      id="cv-top"
      className={`cv-canvas ${polarityClass} focus:outline-none`.trim()}
      data-cv-theme-preset={dataCvPreset}
      data-cv-custom-accent={isCustomAccent ? 'true' : undefined}
      style={canvasStyle}
    >
      <div
        className={`cv-shell cv-shell--${layout} ${
          cv.theme?.compactMode ? 'cv-shell--compact' : ''
        }`}
      >
        {layout === 'apple' ? (
          <>
            <CvAppleHero
              user={user}
              cv={cv}
              displayName={displayName}
              avatarSrc={avatarSrc}
              coverImgSrc={coverImgSrc}
              coverStyle={coverStyle}
            />
            <CvAppleFloatBar
              cv={cv}
              visibleBlocks={visibleBlocks}
              postsCount={posts.length}
              isPreview={isPreview}
              isOwner={isOwner}
              copied={copied}
              copy={copy}
              onSectionJump={handleSectionJump}
              onCopyLink={handleCopyLink}
              onPrint={handlePrint}
            />
            {blocksSection}
            {postsSection}
          </>
        ) : layout === 'split' ? (
          <div className="cv-split-grid">
            <CvSplitRailHero
              user={user}
              cv={cv}
              displayName={displayName}
              avatarSrc={avatarSrc}
              coverImgSrc={coverImgSrc}
              coverStyle={coverStyle}
              showCover={showCover}
              actionButtons={actionButtons}
            />
            <div className="min-w-0">
              {blocksSection}
              {postsSection}
            </div>
          </div>
        ) : (
          <>
            <CvClassicHero
              user={user}
              cv={cv}
              displayName={displayName}
              avatarSrc={avatarSrc}
              coverImgSrc={coverImgSrc}
              coverStyle={coverStyle}
              layout={layout}
              showCover={showCover}
              actionButtons={actionButtons}
            />
            {blocksSection}
            {postsSection}
          </>
        )}
      </div>
    </div>
  );
});

export default CvRenderer;
