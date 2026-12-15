'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Award,
  BadgeCheck,
  Check,
  Cloud,
  Code2,
  Compass,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Languages,
  Layers,
  Link2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Printer,
  Share2,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isValidThemePreset } from '@/lib/theme-presets';
import { normalizeAppLocale } from '@/hooks/useLocale';

import PostBlog from '@/components/post-blog';
import { Button } from '@/components/ui/button';

import { useTheme } from '@/providers/theme-provider';
import {
  resolveMediaUrl,
  safeHref,
  sanitizeCvHtml,
} from '@/utils/sanitizeCvHtml';

import {
  type AppleBentoIcon,
  type CredentialKind,
  type CvPreviewPolarity,
  type CvVisitorPolarity,
  type IAppleBentoData,
  type ICalloutData,
  type ICredentialsBarData,
  type ICustomCardsData,
  type ICvBlock,
  type ICvProfile,
  type IEducationData,
  type IExperienceData,
  type IGalleryData,
  type IImpactSpotlightData,
  type ILinksData,
  type IMetricsData,
  type IProjectsData,
  type IPublicUserSummary,
  type IQuoteManifestoData,
  type IRichCanvasData,
  type ISkillsData,
  type ITechStackData,
  getContrastingAccentFg,
  resolveCvAccentMode,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

interface CvRendererProps {
  user: IPublicUserSummary;
  cv: ICvProfile;
  posts?: IPostItem[];
  isOwner?: boolean;
  isPreview?: boolean;
  previewPolarity?: CvPreviewPolarity;
}

export type CvChromeLocale = 'vi' | 'en' | 'ja';

const VIETNAMESE_DIACRITICS_RE =
  /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

export function detectCvLocale(cv: ICvProfile): CvChromeLocale {
  const parts: string[] = [
    cv.headline || '',
    cv.tagline || '',
    cv.bio || '',
    cv.availability || '',
    ...(cv.blocks || []).flatMap((b) => [b.title || '', b.subtitle || '']),
  ];
  const sample = parts.join(' ').trim();
  if (!sample) return 'vi';
  return VIETNAMESE_DIACRITICS_RE.test(sample) ? 'vi' : 'en';
}

interface CvChromeCopy {
  share: string;
  copied: string;
  print: string;
  edit: string;
  overview: string;
  articles: string;
  postsTitle: (username: string) => string;
  postsSubtitle: string;
  postsCount: (count: number) => string;
  emptyBlocksTitle: string;
  emptyBlocksOwner: string;
  emptyBlocksVisitor: string;
  emptyRich: string;
  noImage: string;
  explore: string;
  challenge: string;
  architecture: string;
  outcome: string;
  core: string;
  proficient: string;
  familiar: string;
  credentialKinds: Record<CredentialKind, string>;
}

const CV_CHROME_COPY: Record<CvChromeLocale, CvChromeCopy> = {
  en: {
    share: 'Share CV',
    copied: 'Copied URL',
    print: 'Print / PDF',
    edit: 'Edit CV',
    overview: 'Overview',
    articles: 'Articles',
    postsTitle: (username) => `Posts by @${username}`,
    postsSubtitle: 'Published articles on Code & Cafe',
    postsCount: (count) => `${count} ${count === 1 ? 'article' : 'articles'}`,
    emptyBlocksTitle: 'No visible sections yet',
    emptyBlocksOwner:
      'Open CV Studio to add Apple Bento, Case Studies, Experience, or custom blocks.',
    emptyBlocksVisitor: 'The owner is currently curating sections for this CV.',
    emptyRich: 'This free-form canvas block has no content yet.',
    noImage: 'No image',
    explore: 'Explore',
    challenge: 'Challenge',
    architecture: 'Architecture',
    outcome: 'Impact',
    core: 'Core',
    proficient: 'Proficient',
    familiar: 'Familiar',
    credentialKinds: {
      education: 'Education',
      language: 'Language',
      certification: 'Certification',
      award: 'Award',
    },
  },
  vi: {
    share: 'Chia sẻ CV',
    copied: 'Đã sao chép URL',
    print: 'In / Xuất PDF',
    edit: 'Sáng chế CV',
    overview: 'Tổng quan',
    articles: 'Bài viết',
    postsTitle: (username) => `Bài viết bởi @${username}`,
    postsSubtitle: 'Các bài viết đã xuất bản trên Code & Cafe',
    postsCount: (count) => `${count} bài viết`,
    emptyBlocksTitle: 'Chưa có khối nội dung nào được hiển thị',
    emptyBlocksOwner:
      'Mở CV Studio để thêm Kinh nghiệm, Dự án, Apple Bento hoặc Khối sáng chế tự do.',
    emptyBlocksVisitor:
      'Chủ sở hữu đang hoàn thiện các phần nội dung trên trang CV này.',
    emptyRich: 'Khối sáng chế tự do chưa có nội dung.',
    noImage: 'Chưa có ảnh',
    explore: 'Khám phá',
    challenge: 'Bài toán',
    architecture: 'Kiến trúc',
    outcome: 'Kết quả',
    core: 'Cốt lõi',
    proficient: 'Thành thạo',
    familiar: 'Quen thuộc',
    credentialKinds: {
      education: 'Học vấn',
      language: 'Ngôn ngữ',
      certification: 'Chứng chỉ',
      award: 'Giải thưởng',
    },
  },
  ja: {
    share: 'CVを共有',
    copied: 'URLをコピー済み',
    print: '印刷 / PDF保存',
    edit: 'CVを編集',
    overview: '概要',
    articles: '記事',
    postsTitle: (username) => `@${username} の記事`,
    postsSubtitle: 'Code & Cafe で公開された記事',
    postsCount: (count) => `${count} 件の記事`,
    emptyBlocksTitle: '表示できるセクションがまだありません',
    emptyBlocksOwner:
      'CV Studio を開いて Apple Bento、ケーススタディ、経歴、カスタムブロックを追加できます。',
    emptyBlocksVisitor: '現在オーナーがCVのセクションを準備中です。',
    emptyRich: 'この自由記述ブロックにはまだ内容がありません。',
    noImage: '画像なし',
    explore: '詳しく見る',
    challenge: '課題',
    architecture: 'アーキテクチャ',
    outcome: '成果',
    core: 'コア',
    proficient: '実務レベル',
    familiar: '経験あり',
    credentialKinds: {
      education: '学歴',
      language: '言語',
      certification: '資格',
      award: '受賞歴',
    },
  },
};

function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'CV';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function formatEducationMeta(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  if (/^gpa\b/i.test(trimmed)) return trimmed;
  if (/^\d+([.,]\d+)?(\s*\/\s*\d+([.,]\d+)?)?$/.test(trimmed)) {
    return `GPA: ${trimmed}`;
  }
  return trimmed;
}

function parseProficiencyLevel(
  raw?: number | string,
): { level: number; label?: string } | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw === 'number' && !Number.isNaN(raw)) {
    if (raw <= 0) return null;
    const normalized = raw > 5 ? Math.round((raw / 100) * 5) : Math.round(raw);
    return { level: Math.max(1, Math.min(5, normalized)) };
  }
  const str = String(raw).trim();
  if (!str) return null;
  const numMatch = str.match(/^(\d+(?:\.\d+)?)(?:\s*\/\s*(\d+))?$/);
  if (numMatch) {
    const val = Number(numMatch[1]);
    const max = numMatch[2] ? Number(numMatch[2]) : val > 5 ? 100 : 5;
    if (val <= 0 || max <= 0) return null;
    return {
      level: Math.max(1, Math.min(5, Math.round((val / max) * 5))),
    };
  }
  const lower = str.toLowerCase();
  if (
    lower.includes('native') ||
    lower.includes('bilingual') ||
    lower.includes('c2') ||
    lower.includes('bản ngữ')
  ) {
    return { level: 5, label: str };
  }
  if (
    lower.includes('fluent') ||
    lower.includes('advanced') ||
    lower.includes('c1') ||
    lower.includes('professional') ||
    lower.includes('thành thạo')
  ) {
    return { level: 4, label: str };
  }
  if (
    lower.includes('intermediate') ||
    lower.includes('b2') ||
    lower.includes('working') ||
    lower.includes('trung cấp')
  ) {
    return { level: 3, label: str };
  }
  if (lower.includes('conversational') || lower.includes('b1')) {
    return { level: 2, label: str };
  }
  return { level: 3, label: str };
}

function renderAppleBentoIcon(icon?: AppleBentoIcon) {
  const cls = 'h-5 w-5';
  switch (icon) {
    case 'cpu':
      return <Cpu className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'shield':
      return <Shield className={cls} />;
    case 'globe':
      return <Globe className={cls} />;
    case 'code':
      return <Code2 className={cls} />;
    case 'cloud':
      return <Cloud className={cls} />;
    case 'award':
      return <Award className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'compass':
      return <Compass className={cls} />;
    case 'sparkles':
    default:
      return <Sparkles className={cls} />;
  }
}

function renderCredentialIcon(kind?: CredentialKind) {
  const cls = 'h-4 w-4';
  switch (kind) {
    case 'language':
      return <Languages className={cls} />;
    case 'certification':
      return <BadgeCheck className={cls} />;
    case 'award':
      return <Trophy className={cls} />;
    case 'education':
    default:
      return <GraduationCap className={cls} />;
  }
}

function CvBlockBody({
  block,
  copy,
  displayName,
}: {
  block: ICvBlock;
  copy: CvChromeCopy;
  displayName: string;
}) {
  const data = (block.data || {}) as Record<string, unknown>;

  switch (block.type) {
    case 'apple_bento': {
      const bento = data as Partial<IAppleBentoData>;
      const items = Array.isArray(bento.items) ? bento.items : [];
      if (!items.length) return null;

      return (
        <div className="cv-bento-grid">
          {items.map((item, idx) => {
            const size =
              item.size === 'wide' || item.size === 'square'
                ? item.size
                : 'third';
            const tone =
              item.tone === 'accent' || item.tone === 'elevated'
                ? item.tone
                : 'surface';
            const isAccent = tone === 'accent';

            return (
              <article
                key={item.id || idx}
                className={`cv-bento-tile cv-bento-tile--${size} cv-bento-tile--${tone}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`cv-bento-icon ${
                      isAccent ? 'cv-bento-icon--accent' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {renderAppleBentoIcon(item.icon)}
                  </div>
                  {item.badge && (
                    <span
                      className={
                        isAccent
                          ? 'cv-accent-badge rounded-full px-2.5 py-0.5 text-[11px] font-semibold'
                          : 'cv-neutral-chip text-[11px]'
                      }
                    >
                      {item.badge}
                    </span>
                  )}
                </div>

                <div className="space-y-2">
                  {item.eyebrow && (
                    <div
                      className={`cv-bento-eyebrow ${
                        isAccent ? 'cv-accent-text' : ''
                      }`}
                    >
                      {item.eyebrow}
                    </div>
                  )}
                  {item.metric && (
                    <div
                      className={`cv-bento-metric ${
                        isAccent ? 'cv-bento-metric--accent' : ''
                      }`}
                    >
                      {item.metric}
                    </div>
                  )}
                  {item.title && (
                    <h3 className="cv-bento-title">{item.title}</h3>
                  )}
                  {item.description && (
                    <p className="cv-bento-desc">{item.description}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      );
    }

    case 'impact_spotlight': {
      const spotlight = data as Partial<IImpactSpotlightData>;
      const items = Array.isArray(spotlight.items) ? spotlight.items : [];
      if (!items.length) return null;

      return (
        <div className="space-y-6">
          {items.map((item, idx) => {
            const metrics = Array.isArray(item.metrics)
              ? item.metrics.filter((m) => m && (m.value || m.label))
              : [];
            const techStack = Array.isArray(item.techStack)
              ? item.techStack.filter(Boolean)
              : [];
            const liveHref = safeHref(item.liveUrl);
            const repoHref = safeHref(item.repoUrl);
            const pillars = [
              { num: '01', label: copy.challenge, text: item.challenge },
              { num: '02', label: copy.architecture, text: item.architecture },
              { num: '03', label: copy.outcome, text: item.outcome },
            ].filter((p) => Boolean(p.text?.trim()));

            return (
              <article key={item.id || idx} className="cv-spotlight-card">
                <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
                  <div className="space-y-1.5">
                    {item.eyebrow && (
                      <div className="cv-accent-text text-xs font-semibold uppercase tracking-[0.07em]">
                        {item.eyebrow}
                      </div>
                    )}
                    <h3 className="break-words text-xl font-bold tracking-[-0.025em] text-[var(--cv-ink)] md:text-2xl">
                      {item.title || 'Flagship Case Study'}
                    </h3>
                    {item.subtitle && (
                      <p className="cv-measure text-sm leading-relaxed text-[var(--cv-ink-secondary)] md:text-[15px]">
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  {(item.role || item.period) && (
                    <div className="flex shrink-0 flex-wrap items-center gap-2 md:flex-col md:items-end">
                      {item.period && (
                        <span className="cv-neutral-chip cv-tabular">
                          {item.period}
                        </span>
                      )}
                      {item.role && (
                        <span className="text-xs font-medium text-[var(--cv-ink-secondary)]">
                          {item.role}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {metrics.length > 0 && (
                  <div className="cv-spotlight-kpis">
                    {metrics.map((m, mIdx) => (
                      <div key={mIdx}>
                        <div className="cv-spotlight-kpi-val">
                          {m.value || '—'}
                        </div>
                        {m.label && (
                          <div className="cv-spotlight-kpi-label">
                            {m.label}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {pillars.length > 0 && (
                  <div className="cv-spotlight-trio">
                    {pillars.map((pillar) => (
                      <div key={pillar.num} className="cv-spotlight-pillar">
                        <div className="cv-spotlight-pillar__kicker">
                          {pillar.num} · {pillar.label}
                        </div>
                        <p className="text-sm leading-relaxed text-[var(--cv-ink)]">
                          {pillar.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {(techStack.length > 0 || liveHref || repoHref) && (
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--cv-hairline)] pt-4">
                    <div className="flex flex-wrap gap-1.5">
                      {techStack.map((tech, tIdx) => (
                        <span key={tIdx} className="cv-tech-pill">
                          {tech}
                        </span>
                      ))}
                    </div>
                    {(liveHref || repoHref) && (
                      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold sm:gap-4">
                        {liveHref && (
                          <a
                            href={liveHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cv-accent-text inline-flex min-h-[44px] items-center gap-1.5 py-1 hover:underline lg:min-h-0 lg:py-0"
                          >
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            <span>Live Demo</span>
                          </a>
                        )}
                        {repoHref && (
                          <a
                            href={repoHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 py-1 text-[var(--cv-ink-secondary)] transition-colors hover:text-[var(--cv-ink)] hover:underline lg:min-h-0 lg:py-0"
                          >
                            <Code2 className="h-3.5 w-3.5 shrink-0" />
                            <span>Source Code</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      );
    }

    case 'tech_stack': {
      const stack = data as Partial<ITechStackData>;
      const columns = stack.columns === 2 ? 2 : 3;
      const groups = Array.isArray(stack.groups) ? stack.groups : [];
      if (!groups.length) return null;

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--cv-ink-secondary)]">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--cv-ink)]">
              <span className="cv-spec-dot" aria-hidden="true" />
              <span>{copy.core}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full bg-[var(--cv-ink-secondary)]"
                aria-hidden="true"
              />
              <span>{copy.proficient}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-1.5 w-1.5 rounded-full border border-[var(--cv-ink-secondary)]"
                aria-hidden="true"
              />
              <span>{copy.familiar}</span>
            </span>
          </div>

          <div className={`cv-specs-grid cv-specs-grid--cols-${columns}`}>
            {groups.map((group, gIdx) => {
              const items = Array.isArray(group.items) ? group.items : [];
              return (
                <div key={group.id || gIdx} className="cv-specs-group">
                  <div>
                    {group.category && (
                      <h3 className="text-base font-semibold tracking-[-0.015em] text-[var(--cv-ink)]">
                        {group.category}
                      </h3>
                    )}
                    {group.summary && (
                      <p className="mt-1 text-xs leading-relaxed text-[var(--cv-ink-secondary)]">
                        {group.summary}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {items.map((item, sIdx) => {
                      const tier =
                        item.tier === 'core' || item.tier === 'familiar'
                          ? item.tier
                          : 'proficient';
                      return (
                        <span
                          key={sIdx}
                          className={`cv-spec-chip cv-spec-chip--${tier}`}
                          title={item.note || undefined}
                        >
                          {tier === 'core' && (
                            <span className="cv-spec-dot" aria-hidden="true" />
                          )}
                          <span>{item.name}</span>
                          {item.note && (
                            <span className="cv-tabular text-[11px] font-normal text-[var(--cv-ink-secondary)]">
                              · {item.note}
                            </span>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    case 'quote_manifesto': {
      const manifesto = data as Partial<IQuoteManifestoData>;
      if (!manifesto.quote?.trim()) return null;
      const align = manifesto.align === 'left' ? 'left' : 'center';

      return (
        <figure className={`cv-manifesto cv-manifesto--${align}`}>
          {manifesto.eyebrow && (
            <div className="cv-accent-text text-xs font-semibold uppercase tracking-[0.08em]">
              {manifesto.eyebrow}
            </div>
          )}
          <blockquote className="cv-manifesto__quote">
            “{manifesto.quote.replace(/^[“”"']+|[“”"']+$/g, '')}”
          </blockquote>
          <span className="cv-manifesto__rule" aria-hidden="true" />
          {(manifesto.author || manifesto.role) && (
            <figcaption className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              {manifesto.author && (
                <span className="font-semibold text-[var(--cv-ink)]">
                  {manifesto.author}
                </span>
              )}
              {manifesto.author && manifesto.role && (
                <span className="text-[var(--cv-ink-tertiary)]">·</span>
              )}
              {manifesto.role && (
                <span className="text-[var(--cv-ink-secondary)]">
                  {manifesto.role}
                </span>
              )}
            </figcaption>
          )}
        </figure>
      );
    }

    case 'credentials_bar': {
      const creds = data as Partial<ICredentialsBarData>;
      const items = Array.isArray(creds.items) ? creds.items : [];
      if (!items.length) return null;

      const gridMod =
        block.span === 'full' && items.length >= 3 && items.length !== 4
          ? 'cv-credentials-grid--three'
          : 'cv-credentials-grid--wide';

      return (
        <div className={`cv-credentials-grid ${gridMod}`}>
          {items.map((item, idx) => {
            const kind: CredentialKind =
              item.kind === 'language' ||
              item.kind === 'certification' ||
              item.kind === 'award'
                ? item.kind
                : 'education';
            const parsedProf = parseProficiencyLevel(item.proficiency);

            return (
              <div key={item.id || idx} className="cv-credential-card">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="cv-credential-icon" aria-hidden="true">
                        {renderCredentialIcon(kind)}
                      </span>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--cv-ink-secondary)]">
                        {copy.credentialKinds[kind]}
                      </span>
                    </div>
                    {item.period && (
                      <span className="cv-tabular text-xs font-medium text-[var(--cv-ink-secondary)]">
                        {item.period}
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-base font-semibold tracking-[-0.015em] text-[var(--cv-ink)]">
                      {item.title || 'Credential'}
                    </h3>
                    {item.organization && (
                      <p className="cv-accent-text mt-0.5 text-sm font-medium">
                        {item.organization}
                      </p>
                    )}
                  </div>

                  {item.detail && (
                    <p className="text-xs leading-relaxed text-[var(--cv-ink-secondary)]">
                      {item.detail}
                    </p>
                  )}
                </div>

                {parsedProf && (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-[var(--cv-hairline)] pt-3">
                    <div
                      className="cv-proficiency-meter"
                      role="meter"
                      aria-valuenow={parsedProf.level}
                      aria-valuemin={1}
                      aria-valuemax={5}
                      aria-label={`${item.title || copy.credentialKinds[kind]} ${parsedProf.level}/5`}
                    >
                      {[1, 2, 3, 4, 5].map((step) => (
                        <span
                          key={step}
                          className={`cv-proficiency-seg ${
                            step <= parsedProf.level
                              ? 'cv-proficiency-seg--filled'
                              : ''
                          }`}
                        />
                      ))}
                    </div>
                    <span className="cv-tabular text-xs font-medium text-[var(--cv-ink-secondary)]">
                      {parsedProf.label || `${parsedProf.level}/5`}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    case 'rich_canvas': {
      const rich = data as Partial<IRichCanvasData>;
      const cleanHtml = sanitizeCvHtml(rich.html || '')
        .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
        .replace(/<\/h1>/gi, '</h2>');
      if (!cleanHtml.trim()) {
        return (
          <p className="text-sm italic text-[var(--cv-ink-secondary)]">
            {copy.emptyRich}
          </p>
        );
      }
      return (
        <div
          className="cv-rich-html"
          dangerouslySetInnerHTML={{ __html: cleanHtml }}
        />
      );
    }

    case 'experience': {
      const exp = data as Partial<IExperienceData>;
      const items = Array.isArray(exp.items) ? exp.items : [];
      if (!items.length) return null;
      return (
        <div className="cv-timeline space-y-7">
          {items.map((item, idx) => {
            const href = safeHref(item.link);
            return (
              <div key={item.id || idx} className="relative">
                <span className="cv-timeline-dot" aria-hidden="true" />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--cv-ink)]">
                      {item.role || 'Role'}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-[var(--cv-ink-secondary)]">
                      {href ? (
                        <a
                          href={href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cv-accent-text inline-flex items-center gap-1 font-medium hover:underline"
                        >
                          <span>{item.company}</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </a>
                      ) : (
                        <span className="cv-accent-text font-medium">
                          {item.company}
                        </span>
                      )}
                      {item.location && (
                        <>
                          <span>•</span>
                          <span>{item.location}</span>
                        </>
                      )}
                    </div>
                  </div>
                  {item.period && (
                    <span className="cv-neutral-chip cv-tabular">
                      {item.period}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="cv-measure mt-2.5 text-sm leading-relaxed text-[var(--cv-ink-secondary)]">
                    {item.description}
                  </p>
                )}
                {Array.isArray(item.highlights) &&
                  item.highlights.filter(Boolean).length > 0 && (
                    <ul className="cv-measure mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[var(--cv-ink)]">
                      {item.highlights.filter(Boolean).map((bullet, bIdx) => (
                        <li key={bIdx}>{bullet}</li>
                      ))}
                    </ul>
                  )}
              </div>
            );
          })}
        </div>
      );
    }

    case 'projects': {
      const proj = data as Partial<IProjectsData>;
      const items = Array.isArray(proj.items) ? proj.items : [];
      if (!items.length) return null;
      return (
        <div
          className={`grid grid-cols-1 gap-5 ${
            items.length > 1 && block.span === 'full' ? 'md:grid-cols-2' : ''
          }`}
        >
          {items.map((item, idx) => {
            const imgSrc = resolveMediaUrl(item.imageUrl);
            const liveHref = safeHref(item.liveUrl);
            const repoHref = safeHref(item.repoUrl);
            const techStack = Array.isArray(item.techStack)
              ? item.techStack.filter(Boolean)
              : [];

            return (
              <div
                key={item.id || idx}
                className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)] transition-colors hover:border-[var(--cv-hairline-strong)]"
              >
                {imgSrc && (
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--cv-hairline)]">
                    <img
                      src={imgSrc}
                      alt={
                        item.name
                          ? `${item.name} project preview`
                          : `${displayName} project cover`
                      }
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--cv-ink)]">
                          {item.name || 'Untitled Project'}
                        </h3>
                        {item.featured && (
                          <span className="cv-accent-badge rounded-full px-2 py-0.5 text-[11px] font-medium">
                            Featured
                          </span>
                        )}
                      </div>
                      {(item.role || item.period) && (
                        <p className="cv-tabular mt-0.5 text-xs text-[var(--cv-ink-secondary)]">
                          {[item.role, item.period].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>
                  {item.description && (
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[var(--cv-ink-secondary)]">
                      {item.description}
                    </p>
                  )}
                  {techStack.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {techStack.map((tech, tIdx) => (
                        <span key={tIdx} className="cv-tech-pill">
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                  {(liveHref || repoHref) && (
                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--cv-hairline)] pt-3 text-xs font-semibold sm:gap-4">
                      {liveHref && (
                        <a
                          href={liveHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cv-accent-text inline-flex min-h-[44px] items-center gap-1.5 py-1 hover:underline lg:min-h-0 lg:py-0"
                        >
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      {repoHref && (
                        <a
                          href={repoHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[44px] items-center gap-1.5 py-1 text-[var(--cv-ink-secondary)] hover:text-[var(--cv-ink)] hover:underline lg:min-h-0 lg:py-0"
                        >
                          <Code2 className="h-3.5 w-3.5 shrink-0" />
                          <span>Source Code</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    case 'skills': {
      const skills = data as Partial<ISkillsData>;
      const displayMode = skills.displayMode || 'tags';
      const groups = Array.isArray(skills.groups) ? skills.groups : [];
      if (!groups.length) return null;

      return (
        <div className="space-y-5">
          {groups.map((group, gIdx) => {
            const entries = Array.isArray(group.items) ? group.items : [];
            return (
              <div key={group.id || gIdx} className="space-y-2.5">
                {group.category && (
                  <h3 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--cv-ink-secondary)]">
                    {group.category}
                  </h3>
                )}
                {displayMode === 'bars' ? (
                  <div className="space-y-3">
                    {entries.map((entry, sIdx) => {
                      const pct = Math.max(
                        5,
                        Math.min(100, Number(entry.level) || 80),
                      );
                      return (
                        <div key={sIdx} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-[var(--cv-ink)]">
                              {entry.name}
                            </span>
                            <span className="cv-tabular text-xs text-[var(--cv-ink-secondary)]">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cv-hairline-strong)]">
                            <div
                              className="h-full rounded-full transition-colors duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: 'var(--cv-accent-ink)',
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {entries.map((entry, sIdx) => (
                      <span
                        key={sIdx}
                        className={`cv-tabular rounded-full px-3 py-1 text-xs font-medium ${
                          displayMode === 'groups'
                            ? 'border border-[var(--cv-hairline-strong)] bg-[var(--cv-surface-elevated)] text-[var(--cv-ink)]'
                            : 'cv-accent-badge'
                        }`}
                      >
                        {entry.name}
                        {displayMode === 'groups' && entry.level
                          ? ` · ${entry.level}%`
                          : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    case 'education': {
      const edu = data as Partial<IEducationData>;
      const items = Array.isArray(edu.items) ? edu.items : [];
      if (!items.length) return null;
      return (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const metaChip = formatEducationMeta(item.gpa);
            return (
              <div
                key={item.id || idx}
                className="rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)] p-4 md:p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-semibold tracking-[-0.015em] text-[var(--cv-ink)]">
                    {item.school || 'Institution'}
                  </h3>
                  {item.period && (
                    <span className="cv-tabular text-xs font-medium text-[var(--cv-ink-secondary)]">
                      {item.period}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm">
                  <span className="cv-accent-text font-medium">
                    {item.degree}
                  </span>
                  {metaChip && (
                    <span className="cv-neutral-chip cv-tabular">
                      {metaChip}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="cv-measure mt-2 text-sm leading-relaxed text-[var(--cv-ink-secondary)]">
                    {item.description}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    case 'metrics': {
      const metrics = data as Partial<IMetricsData>;
      const items = Array.isArray(metrics.items) ? metrics.items : [];
      if (!items.length) return null;
      return (
        <div
          className={`grid grid-cols-1 gap-4 ${
            block.span === 'half'
              ? 'sm:grid-cols-2 md:grid-cols-1 xl:grid-cols-2'
              : items.length >= 3
                ? 'sm:grid-cols-2 md:grid-cols-3'
                : 'sm:grid-cols-2'
          }`}
        >
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)] p-5"
            >
              <div className="cv-accent-text cv-tabular text-3xl font-bold tracking-[-0.035em] md:text-4xl">
                {item.value || '—'}
              </div>
              <div className="mt-1.5 text-sm font-semibold text-[var(--cv-ink)]">
                {item.label}
              </div>
              {item.detail && (
                <div className="mt-0.5 text-xs text-[var(--cv-ink-secondary)]">
                  {item.detail}
                </div>
              )}
            </div>
          ))}
        </div>
      );
    }

    case 'gallery': {
      const gallery = data as Partial<IGalleryData>;
      const items = Array.isArray(gallery.items) ? gallery.items : [];
      if (!items.length) return null;
      const cols =
        block.span === 'half'
          ? 'lg:grid-cols-2'
          : gallery.columns === 3
            ? 'md:grid-cols-3'
            : 'md:grid-cols-2';
      return (
        <div className={`grid grid-cols-1 gap-4 ${cols}`}>
          {items.map((item, idx) => {
            const imgSrc = resolveMediaUrl(item.imageUrl);
            const href = safeHref(item.linkUrl);
            const card = (
              <figure className="group overflow-hidden rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)]">
                {imgSrc ? (
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={imgSrc}
                      alt={
                        item.caption ||
                        `${displayName} gallery image ${idx + 1}`
                      }
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--cv-surface)] text-xs text-[var(--cv-ink-secondary)]">
                    {copy.noImage}
                  </div>
                )}
                {item.caption && (
                  <figcaption className="px-4 py-3 text-xs text-[var(--cv-ink-secondary)]">
                    {item.caption}
                  </figcaption>
                )}
              </figure>
            );
            return href ? (
              <a
                key={item.id || idx}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                {card}
              </a>
            ) : (
              <div key={item.id || idx}>{card}</div>
            );
          })}
        </div>
      );
    }

    case 'callout': {
      const callout = data as Partial<ICalloutData>;
      const btnHref = safeHref(callout.buttonUrl);
      return (
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              {callout.emoji && (
                <span className="text-xl" aria-hidden="true">
                  {callout.emoji}
                </span>
              )}
              {callout.heading && (
                <h3 className="text-lg font-bold tracking-[-0.02em] text-[var(--cv-ink)] md:text-xl">
                  {callout.heading}
                </h3>
              )}
            </div>
            {callout.text && (
              <p className="cv-measure text-sm leading-relaxed text-[var(--cv-ink-secondary)]">
                {callout.text}
              </p>
            )}
          </div>
          {callout.buttonLabel && btnHref && (
            <a
              href={btnHref}
              target={btnHref.startsWith('http') ? '_blank' : undefined}
              rel={
                btnHref.startsWith('http') ? 'noopener noreferrer' : undefined
              }
              className="cv-accent-btn inline-flex min-h-[44px] max-w-full items-center justify-center gap-1.5 whitespace-normal rounded-full px-5 py-2.5 text-center text-sm font-semibold transition-opacity sm:shrink-0"
            >
              <span className="break-words">{callout.buttonLabel}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0" />
            </a>
          )}
        </div>
      );
    }

    case 'links': {
      const links = data as Partial<ILinksData>;
      const items = Array.isArray(links.items) ? links.items : [];
      if (!items.length) return null;
      return (
        <div className="space-y-2.5">
          {items.map((item, idx) => {
            const href = safeHref(item.url);
            const content = (
              <div className="group flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)] px-4 py-3.5 transition-colors hover:border-[var(--cv-hairline-strong)]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-[var(--cv-ink)]">
                      {item.title || 'Untitled Link'}
                    </span>
                    {item.badge && (
                      <span className="cv-accent-badge shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="mt-0.5 truncate text-xs text-[var(--cv-ink-secondary)]">
                      {item.subtitle}
                    </p>
                  )}
                </div>
                <ArrowUpRight className="cv-accent-text h-4 w-4 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </div>
            );
            return href ? (
              <a
                key={item.id || idx}
                href={href}
                target={href.startsWith('http') ? '_blank' : undefined}
                rel={
                  href.startsWith('http') ? 'noopener noreferrer' : undefined
                }
                className="block"
              >
                {content}
              </a>
            ) : (
              <div key={item.id || idx}>{content}</div>
            );
          })}
        </div>
      );
    }

    case 'custom_cards': {
      const custom = data as Partial<ICustomCardsData>;
      const items = Array.isArray(custom.items) ? custom.items : [];
      if (!items.length) return null;
      const colClass =
        custom.columns === 1
          ? 'grid-cols-1'
          : block.span === 'half'
            ? 'grid-cols-1 xl:grid-cols-2'
            : custom.columns === 2
              ? 'grid-cols-1 md:grid-cols-2'
              : 'grid-cols-1 md:grid-cols-3';
      return (
        <div className={`grid gap-4 ${colClass}`}>
          {items.map((item, idx) => {
            const href = safeHref(item.linkUrl);
            return (
              <div
                key={item.id || idx}
                className="flex flex-col rounded-2xl border border-[var(--cv-hairline)] bg-[var(--cv-surface-elevated)] p-5"
              >
                {item.badge && (
                  <span className="cv-accent-badge mb-2.5 w-fit rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                    {item.badge}
                  </span>
                )}
                <h3 className="font-semibold tracking-[-0.015em] text-[var(--cv-ink)]">
                  {item.title || 'Custom Card'}
                </h3>
                {item.subtitle && (
                  <p className="mt-0.5 text-xs text-[var(--cv-ink-secondary)]">
                    {item.subtitle}
                  </p>
                )}
                {item.body && (
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[var(--cv-ink-secondary)]">
                    {item.body}
                  </p>
                )}
                {href && (
                  <a
                    href={href}
                    target={href.startsWith('http') ? '_blank' : undefined}
                    rel={
                      href.startsWith('http')
                        ? 'noopener noreferrer'
                        : undefined
                    }
                    className="cv-accent-text mt-3.5 inline-flex min-h-[44px] items-center gap-1 py-1 text-xs font-semibold hover:underline lg:min-h-0 lg:py-0"
                  >
                    <span>{item.linkText || copy.explore}</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      );
    }

    default:
      return null;
  }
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

  const renderContactRow = (isApple = false) => {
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
  };

  const renderSocialLinks = (isApple = false) => {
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
                rel={
                  href.startsWith('http') ? 'noopener noreferrer' : undefined
                }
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
  };

  const renderActionButtons = () => {
    if (isPreview) return null;
    return (
      <div className="cv-no-print flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleCopyLink}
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
          onClick={handlePrint}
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
  };

  const renderAppleFloatBar = () => {
    const navItems = visibleBlocks
      .filter((b) => Boolean(b.title?.trim()))
      .map((b) => ({
        id: `cv-block-${b.id}`,
        label: b.title.trim(),
      }));

    if (cv.theme?.showPosts && posts.length > 0) {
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
            onClick={(e) => handleSectionJump(e, 'cv-top')}
            className="cv-apple-floatbar__link"
          >
            {copy.overview}
          </a>
          {navItems.map((nav) => (
            <a
              key={nav.id}
              href={`#${nav.id}`}
              onClick={(e) => handleSectionJump(e, nav.id)}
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
              onClick={handleCopyLink}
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
              onClick={handlePrint}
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
  };

  const renderBlocksSection = () => {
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
              <CvBlockBody
                block={block}
                copy={copy}
                displayName={displayName}
              />
            </section>
          );
        })}
      </div>
    );
  };

  const renderPostsSection = () => {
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
  };

  const showCover =
    layout !== 'minimal' && (coverStyle !== 'minimal' || Boolean(coverImgSrc));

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
                    {cv.headline && (
                      <p className="cv-apple-headline">{cv.headline}</p>
                    )}
                  </div>
                </div>

                {cv.tagline && (
                  <p className="cv-apple-tagline mt-5">{cv.tagline}</p>
                )}

                {cv.bio && (
                  <p className="cv-apple-bio mt-3 whitespace-pre-line">
                    {cv.bio}
                  </p>
                )}

                {renderContactRow(true)}
                {renderSocialLinks(true)}
              </div>
            </section>

            {renderAppleFloatBar()}
            {renderBlocksSection()}
            {renderPostsSection()}
          </>
        ) : layout === 'split' ? (
          <div className="cv-split-grid">
            <aside className="cv-split-rail">
              <div className="cv-hero !mb-0">
                {showCover && (
                  <div
                    className={`cv-cover cv-cover--${coverStyle} !h-[120px]`}
                  >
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
                  {renderContactRow()}
                  {renderSocialLinks()}
                  <div className="mt-5 border-t border-[var(--cv-hairline)] pt-4">
                    {renderActionButtons()}
                  </div>
                </div>
              </div>
            </aside>
            <div className="min-w-0">
              {renderBlocksSection()}
              {renderPostsSection()}
            </div>
          </div>
        ) : (
          <>
            <section
              className={`cv-hero ${
                layout === 'minimal' ? 'cv-hero--minimal' : ''
              }`}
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
                  {renderActionButtons()}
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

                {renderContactRow()}
                {renderSocialLinks()}
              </div>
            </section>

            {renderBlocksSection()}
            {renderPostsSection()}
          </>
        )}
      </div>
    </div>
  );
});

export default CvRenderer;
