'use client';

import { ArrowUpRight, Code2, ExternalLink } from 'lucide-react';
import React from 'react';

import {
  resolveMediaUrl,
  safeHref,
  sanitizeCvHtml,
} from '@/utils/sanitizeCvHtml';

import { type CvChromeCopy, formatEducationMeta } from './chrome';

import type {
  CvBlockSpan,
  ICalloutData,
  ICustomCardsData,
  IEducationData,
  IExperienceData,
  IGalleryData,
  ILinksData,
  IMetricsData,
  IProjectsData,
  IRichCanvasData,
  ISkillsData,
} from '@/types/model/cv';

export function RichCanvasBlock({
  data,
  copy,
}: {
  data: Record<string, unknown>;
  copy: CvChromeCopy;
}) {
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

export function ExperienceBlock({ data }: { data: Record<string, unknown> }) {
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

export function ProjectsBlock({
  data,
  span,
  displayName,
}: {
  data: Record<string, unknown>;
  span: CvBlockSpan;
  displayName: string;
}) {
  const proj = data as Partial<IProjectsData>;
  const items = Array.isArray(proj.items) ? proj.items : [];
  if (!items.length) return null;

  return (
    <div
      className={`grid grid-cols-1 gap-5 ${
        items.length > 1 && span === 'full' ? 'md:grid-cols-2' : ''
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

export function SkillsBlock({ data }: { data: Record<string, unknown> }) {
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

export function EducationBlock({ data }: { data: Record<string, unknown> }) {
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
              <span className="cv-accent-text font-medium">{item.degree}</span>
              {metaChip && (
                <span className="cv-neutral-chip cv-tabular">{metaChip}</span>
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

export function MetricsBlock({
  data,
  span,
}: {
  data: Record<string, unknown>;
  span: CvBlockSpan;
}) {
  const metrics = data as Partial<IMetricsData>;
  const items = Array.isArray(metrics.items) ? metrics.items : [];
  if (!items.length) return null;

  return (
    <div
      className={`grid grid-cols-1 gap-4 ${
        span === 'half'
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
            {item.value || '-'}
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

export function GalleryBlock({
  data,
  span,
  copy,
  displayName,
}: {
  data: Record<string, unknown>;
  span: CvBlockSpan;
  copy: CvChromeCopy;
  displayName: string;
}) {
  const gallery = data as Partial<IGalleryData>;
  const items = Array.isArray(gallery.items) ? gallery.items : [];
  if (!items.length) return null;
  const cols =
    span === 'half'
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
                    item.caption || `${displayName} gallery image ${idx + 1}`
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

export function CalloutBlock({ data }: { data: Record<string, unknown> }) {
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
          rel={btnHref.startsWith('http') ? 'noopener noreferrer' : undefined}
          className="cv-accent-btn inline-flex min-h-[44px] max-w-full items-center justify-center gap-1.5 whitespace-normal rounded-full px-5 py-2.5 text-center text-sm font-semibold transition-opacity sm:shrink-0"
        >
          <span className="break-words">{callout.buttonLabel}</span>
          <ArrowUpRight className="h-4 w-4 shrink-0" />
        </a>
      )}
    </div>
  );
}

export function LinksBlock({ data }: { data: Record<string, unknown> }) {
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

export function CustomCardsBlock({
  data,
  span,
  copy,
}: {
  data: Record<string, unknown>;
  span: CvBlockSpan;
  copy: CvChromeCopy;
}) {
  const custom = data as Partial<ICustomCardsData>;
  const items = Array.isArray(custom.items) ? custom.items : [];
  if (!items.length) return null;
  const colClass =
    custom.columns === 1
      ? 'grid-cols-1'
      : span === 'half'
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
                  href.startsWith('http') ? 'noopener noreferrer' : undefined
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
