'use client';

import {
  ArrowUpRight,
  Check,
  Code2,
  Download,
  ExternalLink,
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
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { useDispatch } from 'react-redux';

import '@/styles/cv.scss';

import PostBlog from '@/components/post-blog';
import { Button } from '@/components/ui/button';

import { updatePostId } from '@/store/auth.store';

import {
  resolveMediaUrl,
  safeHref,
  sanitizeCvHtml,
} from '@/utils/sanitizeCvHtml';

import type {
  ICalloutData,
  ICustomCardsData,
  ICvBlock,
  ICvProfile,
  IEducationData,
  IExperienceData,
  IGalleryData,
  ILinksData,
  IMetricsData,
  IProjectsData,
  IPublicUserSummary,
  IRichCanvasData,
  ISkillsData,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

interface CvRendererProps {
  user: IPublicUserSummary;
  cv: ICvProfile;
  posts?: IPostItem[];
  isOwner?: boolean;
  isPreview?: boolean;
}

function getInitials(name?: string): string {
  const cleaned = (name || '').trim();
  if (!cleaned) return 'CV';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

function CvBlockBody({ block }: { block: ICvBlock }) {
  const data = (block.data || {}) as Record<string, unknown>;

  switch (block.type) {
    case 'rich_canvas': {
      const rich = data as Partial<IRichCanvasData>;
      const cleanHtml = sanitizeCvHtml(rich.html || '');
      if (!cleanHtml.trim()) {
        return (
          <p className="text-sm italic text-[var(--color-05)]">
            Khối sáng chế tự do chưa có nội dung.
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
                    <h4 className="text-lg font-semibold text-[var(--color-01)]">
                      {item.role || 'Role'}
                    </h4>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-[var(--color-05)]">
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
                    <span className="rounded-full border border-[var(--border-color-01)]/25 px-3 py-0.5 text-xs font-medium text-[var(--color-05)]">
                      {item.period}
                    </span>
                  )}
                </div>
                {item.description && (
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--color-05)]">
                    {item.description}
                  </p>
                )}
                {Array.isArray(item.highlights) &&
                  item.highlights.filter(Boolean).length > 0 && (
                    <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm text-[var(--color-01)]/90">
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
                className="group flex flex-col overflow-hidden rounded-xl border border-[var(--border-color-01)]/20 bg-[var(--color-11)] transition-all hover:border-[var(--cv-accent)]/50"
              >
                {imgSrc && (
                  <div className="aspect-[16/9] w-full overflow-hidden border-b border-[var(--border-color-01)]/15">
                    <img
                      src={imgSrc}
                      alt={item.name || 'Project cover'}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </div>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-semibold text-[var(--color-01)]">
                          {item.name || 'Untitled Project'}
                        </h4>
                        {item.featured && (
                          <span className="cv-accent-badge rounded-full px-2 py-0.5 text-[11px] font-medium">
                            Featured
                          </span>
                        )}
                      </div>
                      {(item.role || item.period) && (
                        <p className="mt-0.5 text-xs text-[var(--color-05)]">
                          {[item.role, item.period].filter(Boolean).join(' • ')}
                        </p>
                      )}
                    </div>
                  </div>
                  {item.description && (
                    <p className="mt-2.5 flex-1 text-sm leading-relaxed text-[var(--color-05)]">
                      {item.description}
                    </p>
                  )}
                  {techStack.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-1.5">
                      {techStack.map((tech, tIdx) => (
                        <span
                          key={tIdx}
                          className="rounded-md bg-[var(--color-01)]/5 px-2.5 py-0.5 text-xs font-medium text-[var(--color-01)]/85"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                  )}
                  {(liveHref || repoHref) && (
                    <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-[var(--border-color-01)]/15 pt-3 text-xs font-medium">
                      {liveHref && (
                        <a
                          href={liveHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="cv-accent-text inline-flex items-center gap-1 hover:underline"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          <span>Live Demo</span>
                        </a>
                      )}
                      {repoHref && (
                        <a
                          href={repoHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[var(--color-05)] hover:text-[var(--color-01)] hover:underline"
                        >
                          <Code2 className="h-3.5 w-3.5" />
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
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--color-05)]">
                    {group.category}
                  </h4>
                )}
                {displayMode === 'bars' ? (
                  <div className="space-y-3">
                    {entries.map((entry, sIdx) => {
                      const pct = Math.max(
                        5,
                        Math.min(100, Number(entry.level) || 80),
                      );
                      return (
                        <div key={sIdx} className="space-y-1">
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-[var(--color-01)]">
                              {entry.name}
                            </span>
                            <span className="text-xs text-[var(--color-05)]">
                              {pct}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-01)]/10">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: 'var(--cv-accent)',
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
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          displayMode === 'groups'
                            ? 'border border-[var(--border-color-01)]/25 bg-[var(--color-11)] text-[var(--color-01)]'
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
        <div className="space-y-5">
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-lg border border-[var(--border-color-01)]/15 bg-[var(--color-11)]/70 p-4"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h4 className="font-semibold text-[var(--color-01)]">
                  {item.school || 'Institution'}
                </h4>
                {item.period && (
                  <span className="text-xs text-[var(--color-05)]">
                    {item.period}
                  </span>
                )}
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                <span className="cv-accent-text font-medium">{item.degree}</span>
                {item.gpa && (
                  <span className="rounded bg-[var(--color-01)]/5 px-2 py-0.5 text-xs text-[var(--color-05)]">
                    GPA: {item.gpa}
                  </span>
                )}
              </div>
              {item.description && (
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)]">
                  {item.description}
                </p>
              )}
            </div>
          ))}
        </div>
      );
    }

    case 'metrics': {
      const metrics = data as Partial<IMetricsData>;
      const items = Array.isArray(metrics.items) ? metrics.items : [];
      if (!items.length) return null;
      return (
        <div
          className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${
            items.length >= 3 && block.span === 'full' ? 'md:grid-cols-3' : ''
          }`}
        >
          {items.map((item, idx) => (
            <div
              key={item.id || idx}
              className="rounded-xl border border-[var(--border-color-01)]/15 bg-[var(--color-11)]/80 p-4"
            >
              <div className="cv-accent-text text-3xl font-bold tracking-tight md:text-4xl">
                {item.value || '—'}
              </div>
              <div className="mt-1 text-sm font-semibold text-[var(--color-01)]">
                {item.label}
              </div>
              {item.detail && (
                <div className="mt-0.5 text-xs text-[var(--color-05)]">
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
      const cols = gallery.columns === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2';
      return (
        <div className={`grid grid-cols-1 gap-4 ${cols}`}>
          {items.map((item, idx) => {
            const imgSrc = resolveMediaUrl(item.imageUrl);
            const href = safeHref(item.linkUrl);
            const card = (
              <figure className="group overflow-hidden rounded-xl border border-[var(--border-color-01)]/20 bg-[var(--color-11)]">
                {imgSrc ? (
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <img
                      src={imgSrc}
                      alt={item.caption || 'Gallery image'}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[4/3] w-full items-center justify-center bg-[var(--color-01)]/5 text-xs text-[var(--color-05)]">
                    Chưa có ảnh
                  </div>
                )}
                {item.caption && (
                  <figcaption className="px-3.5 py-2.5 text-xs text-[var(--color-05)]">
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
                <span className="text-2xl" aria-hidden="true">
                  {callout.emoji}
                </span>
              )}
              {callout.heading && (
                <h4 className="text-lg font-bold text-[var(--color-01)] md:text-xl">
                  {callout.heading}
                </h4>
              )}
            </div>
            {callout.text && (
              <p className="max-w-2xl text-sm leading-relaxed text-[var(--color-05)]">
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
              className="cv-accent-btn inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2.5 text-sm font-medium transition-opacity"
            >
              <span>{callout.buttonLabel}</span>
              <ArrowUpRight className="h-4 w-4" />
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
              <div className="group flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color-01)]/20 bg-[var(--color-11)] px-4 py-3 transition-all hover:border-[var(--cv-accent)]/60">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-[var(--color-01)]">
                      {item.title || 'Untitled Link'}
                    </span>
                    {item.badge && (
                      <span className="cv-accent-badge rounded-full px-2 py-0.5 text-[11px] font-medium">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  {item.subtitle && (
                    <p className="mt-0.5 truncate text-xs text-[var(--color-05)]">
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
                rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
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
                className="flex flex-col rounded-xl border border-[var(--border-color-01)]/20 bg-[var(--color-11)] p-4"
              >
                {item.badge && (
                  <span className="cv-accent-badge mb-2 w-fit rounded-full px-2.5 py-0.5 text-[11px] font-medium">
                    {item.badge}
                  </span>
                )}
                <h4 className="font-semibold text-[var(--color-01)]">
                  {item.title || 'Custom Card'}
                </h4>
                {item.subtitle && (
                  <p className="mt-0.5 text-xs text-[var(--color-05)]">
                    {item.subtitle}
                  </p>
                )}
                {item.body && (
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-[var(--color-05)]">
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
                    className="cv-accent-text mt-3 inline-flex items-center gap-1 text-xs font-medium hover:underline"
                  >
                    <span>{item.linkText || 'Khám phá'}</span>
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

export default function CvRenderer({
  user,
  cv,
  posts = [],
  isOwner = false,
  isPreview = false,
}: CvRendererProps) {
  const router = useRouter();
  const dispatch = useDispatch();
  const [copied, setCopied] = useState(false);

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
  const accentColor = cv.theme?.accentColor || '#6941c6';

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

  const handleBlogClick = (post: IPostItem) => {
    dispatch(
      updatePostId({
        id: post.id,
        name: post.title,
      }),
    );
    router.push(`/blogs/${encodeURIComponent(post.title)}`);
  };

  const renderContactRow = () => {
    const websiteHref = safeHref(cv.website);
    const resumeHref = safeHref(cv.resumePdfUrl);

    return (
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[var(--color-05)]">
        {cv.location && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="cv-accent-text h-4 w-4 shrink-0" />
            <span>{cv.location}</span>
          </span>
        )}
        {cv.publicEmail && (
          <a
            href={`mailto:${cv.publicEmail}`}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-01)]"
          >
            <Mail className="cv-accent-text h-4 w-4 shrink-0" />
            <span>{cv.publicEmail}</span>
          </a>
        )}
        {cv.phone && (
          <a
            href={`tel:${cv.phone}`}
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-01)]"
          >
            <Phone className="cv-accent-text h-4 w-4 shrink-0" />
            <span>{cv.phone}</span>
          </a>
        )}
        {websiteHref && (
          <a
            href={websiteHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 transition-colors hover:text-[var(--color-01)]"
          >
            <Globe className="cv-accent-text h-4 w-4 shrink-0" />
            <span>{cv.website.replace(/^https?:\/\//i, '')}</span>
          </a>
        )}
        {resumeHref && (
          <a
            href={resumeHref}
            target="_blank"
            rel="noopener noreferrer"
            className="cv-accent-text inline-flex items-center gap-1.5 font-medium hover:underline"
          >
            <Download className="h-4 w-4 shrink-0" />
            <span>CV PDF</span>
          </a>
        )}
      </div>
    );
  };

  const renderSocialLinks = () => {
    if (!cv.socialLinks?.length) return null;
    return (
      <div className="mt-4 flex flex-wrap gap-2">
        {cv.socialLinks.map((social, idx) => {
          const href = safeHref(social.url);
          if (!href && !social.label) return null;
          const label = social.label || social.platform || 'Link';
          return href ? (
            <a
              key={social.id || idx}
              href={href}
              target={href.startsWith('http') ? '_blank' : undefined}
              rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color-01)]/25 px-3 py-1 text-xs font-medium text-[var(--color-01)] transition-colors hover:border-[var(--cv-accent)] hover:text-[var(--cv-accent)]"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>{label}</span>
            </a>
          ) : (
            <span
              key={social.id || idx}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color-01)]/25 px-3 py-1 text-xs font-medium text-[var(--color-05)]"
            >
              <span>{label}</span>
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
          className="gap-1.5"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-500" />
              <span>Đã sao chép URL</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              <span>Chia sẻ CV</span>
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handlePrint}
          className="gap-1.5"
        >
          <Printer className="h-3.5 w-3.5" />
          <span>In / Xuất PDF</span>
        </Button>
        {isOwner && (
          <Link href="/cv-studio">
            <Button
              type="button"
              size="sm"
              className="cv-accent-btn gap-1.5 border"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Sáng chế CV</span>
            </Button>
          </Link>
        )}
      </div>
    );
  };

  const renderBlocksSection = () => {
    if (!visibleBlocks.length) {
      return (
        <div className="rounded-xl border border-dashed border-[var(--border-color-01)]/30 p-10 text-center">
          <Sparkles className="cv-accent-text mx-auto mb-3 h-7 w-7" />
          <p className="text-base font-medium text-[var(--color-01)]">
            Chưa có khối nội dung nào được hiển thị
          </p>
          <p className="mt-1 text-sm text-[var(--color-05)]">
            {isOwner
              ? 'Mở CV Studio để thêm Kinh nghiệm, Dự án, Kỹ năng hoặc Khối sáng chế tự do.'
              : 'Chủ sở hữu đang hoàn thiện các phần nội dung trên trang CV này.'}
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
              className={`cv-block ${spanClass} ${variantClass}`}
            >
              {(block.title || block.subtitle) && (
                <header className="mb-4">
                  {block.title && (
                    <h3 className="text-xl font-bold tracking-tight text-[var(--color-01)]">
                      {block.title}
                    </h3>
                  )}
                  {block.subtitle && (
                    <p className="mt-0.5 text-sm text-[var(--color-05)]">
                      {block.subtitle}
                    </p>
                  )}
                </header>
              )}
              <CvBlockBody block={block} />
            </section>
          );
        })}
      </div>
    );
  };

  const renderPostsSection = () => {
    if (!cv.theme?.showPosts || !posts.length) return null;
    return (
      <section className="mt-10 border-t border-[var(--border-color-01)]/20 pt-8">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h3 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-[var(--color-01)]">
              <FileText className="cv-accent-text h-5 w-5" />
              <span>Bài viết bởi @{user.username}</span>
            </h3>
            <p className="mt-1 text-sm text-[var(--color-05)]">
              Các bài viết đã xuất bản trên CNC Blog
            </p>
          </div>
          <span className="rounded-full border border-[var(--border-color-01)]/25 px-3 py-1 text-xs font-medium text-[var(--color-05)]">
            {posts.length} bài viết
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
              onClick={() => handleBlogClick(post)}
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
      className="cv-canvas"
      style={{ '--cv-accent': accentColor } as React.CSSProperties}
    >
      <div
        className={`cv-shell cv-shell--${layout} ${
          cv.theme?.compactMode ? 'cv-shell--compact' : ''
        }`}
      >
        {layout === 'split' ? (
          <div className="cv-split-grid">
            <aside className="cv-split-rail">
              <div className="cv-hero !mb-0">
                {showCover && (
                  <div className={`cv-cover cv-cover--${coverStyle} !h-[120px]`}>
                    {coverImgSrc && (
                      <img
                        src={coverImgSrc}
                        alt="CV Cover"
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
                      <span className="text-xs font-medium text-[var(--color-05)]">
                        @{user.username}
                      </span>
                      {cv.availability && (
                        <span className="cv-availability-pill">
                          <span className="cv-availability-dot" />
                          <span>{cv.availability}</span>
                        </span>
                      )}
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-[var(--color-01)]">
                      {displayName}
                    </h1>
                    {cv.headline && (
                      <p className="cv-accent-text text-sm font-semibold">
                        {cv.headline}
                      </p>
                    )}
                    {cv.tagline && (
                      <p className="text-xs leading-relaxed text-[var(--color-05)]">
                        {cv.tagline}
                      </p>
                    )}
                  </div>
                  {cv.bio && (
                    <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-[var(--color-01)]/85">
                      {cv.bio}
                    </p>
                  )}
                  {renderContactRow()}
                  {renderSocialLinks()}
                  <div className="mt-5 border-t border-[var(--border-color-01)]/15 pt-4">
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
                      alt="CV Cover"
                      className="cv-cover__img"
                    />
                  )}
                </div>
              )}
              <div className="cv-hero-body">
                <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
                    <div
                      className={`cv-avatar-ring ${
                        showCover ? 'cv-avatar-ring--pulled' : ''
                      }`}
                    >
                      {avatarSrc ? (
                        <img
                          src={avatarSrc}
                          alt={displayName}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="cv-accent-text text-2xl font-bold">
                          {getInitials(displayName)}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="rounded-full border border-[var(--border-color-01)]/25 px-2.5 py-0.5 text-xs font-medium text-[var(--color-05)]">
                          /{user.username}
                        </span>
                        {cv.availability && (
                          <span className="cv-availability-pill">
                            <span className="cv-availability-dot" />
                            <span>{cv.availability}</span>
                          </span>
                        )}
                      </div>
                      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
                        {displayName}
                      </h1>
                      {cv.headline && (
                        <p className="cv-accent-text text-base font-semibold md:text-lg">
                          {cv.headline}
                        </p>
                      )}
                    </div>
                  </div>
                  {renderActionButtons()}
                </div>

                {cv.tagline && (
                  <p className="mt-4 text-base italic text-[var(--color-05)]">
                    {cv.tagline}
                  </p>
                )}

                {cv.bio && (
                  <p className="mt-3 max-w-3xl whitespace-pre-line text-sm leading-7 text-[var(--color-01)]/90 md:text-base">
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
}
