'use client';

import {
  Award,
  BadgeCheck,
  Cloud,
  Code2,
  Compass,
  Cpu,
  ExternalLink,
  Globe,
  GraduationCap,
  Languages,
  Layers,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import React from 'react';

import { safeHref } from '@/utils/sanitizeCvHtml';

import { type CvChromeCopy, parseProficiencyLevel } from './chrome';

import type {
  AppleBentoIcon,
  CredentialKind,
  CvBlockSpan,
  IAppleBentoData,
  ICredentialsBarData,
  IImpactSpotlightData,
  IQuoteManifestoData,
  ITechStackData,
} from '@/types/model/cv';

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

export function AppleBentoBlock({ data }: { data: Record<string, unknown> }) {
  const bento = data as Partial<IAppleBentoData>;
  const items = Array.isArray(bento.items) ? bento.items : [];
  if (!items.length) return null;

  return (
    <div className="cv-bento-grid">
      {items.map((item, idx) => {
        const size =
          item.size === 'wide' || item.size === 'square' ? item.size : 'third';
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
              {item.title && <h3 className="cv-bento-title">{item.title}</h3>}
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

export function ImpactSpotlightBlock({
  data,
  copy,
}: {
  data: Record<string, unknown>;
  copy: CvChromeCopy;
}) {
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
                    <div className="cv-spotlight-kpi-val">{m.value || '-'}</div>
                    {m.label && (
                      <div className="cv-spotlight-kpi-label">{m.label}</div>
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

export function TechStackBlock({
  data,
  copy,
}: {
  data: Record<string, unknown>;
  copy: CvChromeCopy;
}) {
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

export function QuoteManifestoBlock({
  data,
}: {
  data: Record<string, unknown>;
}) {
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

export function CredentialsBarBlock({
  data,
  span,
  copy,
}: {
  data: Record<string, unknown>;
  span: CvBlockSpan;
  copy: CvChromeCopy;
}) {
  const creds = data as Partial<ICredentialsBarData>;
  const items = Array.isArray(creds.items) ? creds.items : [];
  if (!items.length) return null;

  const gridMod =
    span === 'full' && items.length >= 3 && items.length !== 4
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
