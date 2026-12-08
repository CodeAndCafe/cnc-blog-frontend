'use client';

import {
  ArrowUpRight,
  Check,
  Copy,
  Layers,
  MessageCircle,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  type AboutLocale,
  type MarketId,
  type ProjectCategoryId,
  type SquadSetupId,
  type TimelineId,
  ABOUT_COPY,
  generateOutsourceBrief,
  TEAM_USERNAMES,
} from '@/lib/about/team-data';
import { getRuntimeAppUrl } from '@/lib/runtime-config';
import { DEFAULT_SITE_URL } from '@/lib/seo/site';

interface OutsourceBriefBuilderProps {
  locale: AboutLocale;
  category: ProjectCategoryId;
  onCategoryChange: (next: ProjectCategoryId) => void;
  isAuthenticated: boolean;
}

const CATEGORY_ORDER: ProjectCategoryId[] = [
  'enterprise_erp',
  'document_ai',
  'cloud_modernization',
  'product_mvp',
];

const SQUAD_ORDER: SquadSetupId[] = ['full_trio', 'duo_pod', 'lead_advisory'];

const TIMELINE_ORDER: TimelineId[] = [
  'sprint_2_4w',
  'release_1_3m',
  'long_term',
];

const MARKET_ORDER: MarketId[] = ['vn', 'jp', 'us_global'];

function defaultMarketForLocale(locale: AboutLocale): MarketId {
  if (locale === 'ja') return 'jp';
  if (locale === 'en') return 'us_global';
  return 'vn';
}

function legacyCopyText(text: string): boolean {
  const prevFocused =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', 'true');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  area.style.top = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.focus({ preventScroll: true });
  area.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  } finally {
    document.body.removeChild(area);
    prevFocused?.focus({ preventScroll: true });
  }
  return ok;
}

export default function OutsourceBriefBuilder({
  locale,
  category,
  onCategoryChange,
  isAuthenticated,
}: OutsourceBriefBuilderProps) {
  const copy = ABOUT_COPY[locale].briefSection;
  const [squad, setSquad] = useState<SquadSetupId>('full_trio');
  const [timeline, setTimeline] = useState<TimelineId>('release_1_3m');
  const [market, setMarket] = useState<MarketId>(() =>
    defaultMarketForLocale(locale),
  );
  const [marketTouched, setMarketTouched] = useState(false);
  const [note, setNote] = useState('');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!marketTouched) {
      setMarket(defaultMarketForLocale(locale));
    }
  }, [locale, marketTouched]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const briefOrigin = useMemo(() => getRuntimeAppUrl() || DEFAULT_SITE_URL, []);

  const trimmedNote = note.trim();

  const generated = useMemo(
    () =>
      generateOutsourceBrief(
        {
          category,
          squad,
          timeline,
          market,
          note,
        },
        locale,
        briefOrigin,
      ),
    [category, squad, timeline, market, note, locale, briefOrigin],
  );

  const handleCopy = async () => {
    let succeeded = false;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(generated.copyText);
        succeeded = true;
      } catch {
        succeeded = legacyCopyText(generated.copyText);
      }
    } else {
      succeeded = legacyCopyText(generated.copyText);
    }

    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    setCopyStatus(succeeded ? 'copied' : 'failed');
    copyTimerRef.current = window.setTimeout(() => {
      setCopyStatus('idle');
      copyTimerRef.current = null;
    }, 2800);
  };

  return (
    <div className="about-brief-grid">
      {/* Left: Interactive Configurator Controls */}
      <div className="about-surface-card about-brief-controls">
        <fieldset className="about-brief-fieldset">
          <legend className="about-brief-legend">{copy.categoryLabel}</legend>
          <div className="about-option-grid about-option-grid--2">
            {CATEGORY_ORDER.map((id) => {
              const item = copy.categories[id];
              const active = category === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryChange(id)}
                  className={`about-option-tile ${active ? 'about-option-tile--active' : ''}`}
                >
                  <span className="about-option-tile__title">{item.label}</span>
                  <span className="about-option-tile__hint">{item.hint}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="about-brief-fieldset">
          <legend className="about-brief-legend">{copy.squadLabel}</legend>
          <div className="about-option-stack">
            {SQUAD_ORDER.map((id) => {
              const item = copy.squads[id];
              const active = squad === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSquad(id)}
                  className={`about-option-row ${active ? 'about-option-row--active' : ''}`}
                >
                  <span className="about-option-row__main">
                    <span className="about-option-row__title">
                      {item.label}
                    </span>
                    <span className="about-option-row__hint">{item.hint}</span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={`about-option-check ${active ? 'about-option-check--active' : ''}`}
                  >
                    {active && <Check className="h-3.5 w-3.5" />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <div className="about-brief-split">
          <fieldset className="about-brief-fieldset">
            <legend className="about-brief-legend">{copy.timelineLabel}</legend>
            <div className="about-pill-group">
              {TIMELINE_ORDER.map((id) => {
                const active = timeline === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTimeline(id)}
                    className={`about-choice-pill ${active ? 'about-choice-pill--active' : ''}`}
                  >
                    {copy.timelines[id]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="about-brief-fieldset">
            <legend className="about-brief-legend">{copy.marketLabel}</legend>
            <div className="about-pill-group">
              {MARKET_ORDER.map((id) => {
                const active = market === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setMarketTouched(true);
                      setMarket(id);
                    }}
                    className={`about-choice-pill ${active ? 'about-choice-pill--active' : ''}`}
                  >
                    {copy.markets[id]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="about-brief-fieldset">
          <label htmlFor="about-brief-note" className="about-brief-legend">
            {copy.noteLabel}
          </label>
          <textarea
            id="about-brief-note"
            rows={3}
            maxLength={500}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={copy.notePlaceholder}
            className="about-brief-textarea"
          />
        </div>
      </div>

      {/* Right: Live Generated Blueprint */}
      <div className="about-surface-card about-surface-card--elevated about-brief-output">
        <div className="about-brief-output__head" aria-live="polite">
          <span className="about-eyebrow-pill about-eyebrow-pill--accent">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{copy.blueprintTitle}</span>
          </span>
          <h3 className="about-brief-output__title">{generated.title}</h3>
          <p className="about-brief-output__summary">{generated.summary}</p>
        </div>

        <div className="about-brief-block">
          <div className="about-brief-block__label">
            <Layers className="h-4 w-4" aria-hidden="true" />
            <span>{copy.stackHeading}</span>
          </div>
          <div className="about-tag-wrap">
            {generated.recommendedStack.map((tech) => (
              <span key={tech} className="about-spec-chip">
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div className="about-brief-block">
          <div className="about-brief-block__label">
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>{copy.allocationHeading}</span>
          </div>
          <div className="about-allocation-list">
            {generated.allocations.map((member) => (
              <div key={member.username} className="about-allocation-item">
                <div className="about-allocation-item__top">
                  <Link
                    href={`/${encodeURIComponent(member.username)}`}
                    className="about-allocation-item__name"
                  >
                    {member.name}
                  </Link>
                  <span className="about-allocation-item__role">
                    {member.role}
                  </span>
                </div>
                <p className="about-allocation-item__focus">{member.focus}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="about-brief-block">
          <div className="about-brief-block__label">
            <span>{copy.roadmapHeading}</span>
          </div>
          <ol className="about-roadmap-list">
            {generated.milestones.map((item) => (
              <li key={item.phase} className="about-roadmap-item">
                <strong className="about-roadmap-item__phase">
                  {item.phase}
                </strong>
                <span className="about-roadmap-item__detail">
                  {item.deliverable}
                </span>
              </li>
            ))}
          </ol>
        </div>

        {trimmedNote && (
          <div className="about-brief-block">
            <div className="about-brief-block__label">
              <span>{copy.noteHeading}</span>
            </div>
            <p className="about-brief-note-preview">{trimmedNote}</p>
          </div>
        )}

        <div className="about-brief-actions">
          <button
            type="button"
            onClick={handleCopy}
            className="about-btn about-btn--primary"
          >
            {copyStatus === 'copied' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Copy className="h-4 w-4" aria-hidden="true" />
            )}
            <span>
              {copyStatus === 'copied' ? copy.copiedBrief : copy.copyBrief}
            </span>
          </button>

          <Link
            href={`/${TEAM_USERNAMES.lead}`}
            className="about-btn about-btn--secondary"
          >
            <span>{copy.contactLeadCta}</span>
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <Link
            href={
              isAuthenticated ? '/messenger' : '/login?redirect=%2Fmessenger'
            }
            className="about-btn about-btn--ghost"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>
              {isAuthenticated
                ? copy.openMessengerCta
                : copy.signInMessengerCta}
            </span>
          </Link>
        </div>

        {copyStatus === 'failed' && (
          <p role="status" className="about-brief-feedback">
            {copy.copyFailed}
          </p>
        )}

        <p className="about-brief-privacy">{copy.privacyNote}</p>
      </div>
    </div>
  );
}
