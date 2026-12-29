'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Check,
  Copy,
  Layers,
  ListChecks,
  MessageCircle,
  Users,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  type AboutLocale,
  type BriefSquadId,
  type BriefTimelineId,
  type BriefTrackId,
  type IAboutCopy,
  type ITeamMemberProfile,
  type TeamMemberKey,
  generateProjectBrief,
  getAboutCopy,
  TEAM_USERNAMES,
} from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

export interface IOutsourceBriefBuilderProps {
  locale: AboutLocale;
  members: ITeamMemberProfile[];
  isAuthenticated: boolean;
  briefCopy?: IAboutCopy['brief'];
}

const TRACK_ORDER: readonly BriefTrackId[] = [
  'web_product',
  'realtime_platform',
  'mobile_app',
  'arch_review',
];

const TIMELINE_ORDER: readonly BriefTimelineId[] = [
  'sprint_2w',
  'mvp_4_6w',
  'ongoing',
];

const SQUAD_ORDER: readonly BriefSquadId[] = [
  'full_trio',
  'ui_fullstack',
  'core_fullstack',
];

const MEMBER_ACCENT_VAR: Record<TeamMemberKey, string> = {
  phuoc: 'var(--about-accent-phuoc)',
  nguyen: 'var(--about-accent-nguyen)',
  hieu: 'var(--about-accent-hieu)',
};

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
  members,
  isAuthenticated,
  briefCopy,
}: IOutsourceBriefBuilderProps) {
  const copy = briefCopy ?? getAboutCopy(locale).brief;

  const [track, setTrack] = useState<BriefTrackId>('web_product');
  const [timeline, setTimeline] = useState<BriefTimelineId>('mvp_4_6w');
  const [squad, setSquad] = useState<BriefSquadId>('full_trio');
  const [note, setNote] = useState('');
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'failed'>(
    'idle',
  );
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const trimmedNote = note.trim();

  const generated = useMemo(
    () => generateProjectBrief(locale, track, timeline, squad, note),
    [locale, track, timeline, squad, note],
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
    <div className="about-brief-wrap">
      <div className="about-brief-block-head">
        <span className="about-kicker">{copy.kicker}</span>
        <h3 className="about-brief-title">{copy.title}</h3>
        <p className="about-brief-subtitle">{copy.subtitle}</p>
      </div>

      <div className="about-brief-grid">
        {/* Left: Compact Scope Configurator */}
        <div className="about-brief-card">
          <fieldset className="about-brief-fieldset">
            <legend className="about-brief-legend">{copy.trackLabel}</legend>
            <div className="about-option-grid">
              {TRACK_ORDER.map((id) => {
                const item = copy.tracks[id];
                const active = track === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setTrack(id)}
                    className={cn(
                      'about-option-tile',
                      active && 'about-option-tile--active',
                    )}
                  >
                    <span className="about-option-tile__title">
                      {item.label}
                    </span>
                    <span className="about-option-tile__hint">{item.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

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
                    className={cn(
                      'about-choice-pill',
                      active && 'about-choice-pill--active',
                    )}
                  >
                    {copy.timelines[id]}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="about-brief-fieldset">
            <legend className="about-brief-legend">{copy.squadLabel}</legend>
            <div className="about-option-grid">
              {SQUAD_ORDER.map((id) => {
                const item = copy.squads[id];
                const active = squad === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSquad(id)}
                    className={cn(
                      'about-option-tile',
                      active && 'about-option-tile--active',
                    )}
                  >
                    <span className="about-option-tile__title">
                      {item.label}
                    </span>
                    <span className="about-option-tile__hint">{item.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="about-brief-fieldset">
            <label htmlFor="about-brief-note" className="about-brief-legend">
              {copy.noteLabel}
            </label>
            <textarea
              id="about-brief-note"
              rows={2}
              maxLength={400}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={copy.notePlaceholder}
              className="about-brief-textarea"
            />
          </div>
        </div>

        {/* Right: Live Technical Scope Preview */}
        <div className="about-brief-card" aria-live="polite">
          <div>
            <span className="about-brief-legend">{copy.previewTitle}</span>
            <div className="about-brief-meta mt-2">
              <span className="about-spec-chip">{generated.trackLabel}</span>
              <span className="about-spec-chip">{generated.timelineLabel}</span>
              <span className="about-spec-chip">{generated.squadLabel}</span>
            </div>
          </div>

          <div className="about-brief-fieldset">
            <span className="about-brief-legend inline-flex items-center gap-1.5">
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.stackLabel}</span>
            </span>
            <div className="about-brief-meta">
              {generated.stack.map((tech) => (
                <span key={tech} className="about-spec-chip">
                  {tech}
                </span>
              ))}
            </div>
          </div>

          <div className="about-brief-fieldset">
            <span className="about-brief-legend inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.allocationLabel}</span>
            </span>
            <div className="about-allocation-list">
              {generated.allocations.map((item) => (
                <div
                  key={item.memberKey}
                  className="about-allocation-item"
                  style={
                    {
                      '--member-accent': MEMBER_ACCENT_VAR[item.memberKey],
                    } as React.CSSProperties
                  }
                >
                  <div className="about-allocation-item__top">
                    <Link
                      to="/$username"
                      params={{ username: TEAM_USERNAMES[item.memberKey] }}
                      className="about-allocation-item__name"
                    >
                      {item.name}
                    </Link>
                    <span className="about-allocation-item__role">
                      {item.role}
                    </span>
                  </div>
                  <p className="about-allocation-item__focus">{item.focus}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="about-brief-fieldset">
            <span className="about-brief-legend inline-flex items-center gap-1.5">
              <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copy.phasesLabel}</span>
            </span>
            <ol className="about-phase-list">
              {generated.phases.map((phase) => (
                <li key={phase} className="about-phase-item">
                  {phase}
                </li>
              ))}
            </ol>
          </div>

          {trimmedNote && (
            <p className="about-brief-note-preview">{trimmedNote}</p>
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
                {copyStatus === 'copied' ? copy.copiedCta : copy.copyCta}
              </span>
            </button>

            {isAuthenticated ? (
              <Link to="/messenger" className="about-btn about-btn--secondary">
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{copy.messengerCta}</span>
              </Link>
            ) : (
              <Link
                to="/login"
                search={{ redirect: '/messenger' }}
                className="about-btn about-btn--secondary"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                <span>{copy.signInMessengerCta}</span>
              </Link>
            )}
          </div>

          {copyStatus === 'failed' && (
            <p role="status" className="about-brief-feedback">
              {copy.copyFailedCta}
            </p>
          )}

          {/* Equal links to ALL 3 public CVs (zero single-member bias) */}
          <div className="about-brief-fieldset">
            <span className="about-brief-legend">{copy.cvLinksHeading}</span>
            <div className="about-brief-cvs">
              {members.map((member) => (
                <Link
                  key={member.key}
                  to="/$username"
                  params={{
                    username: member.username || TEAM_USERNAMES[member.key],
                  }}
                  className="about-brief-cv-link"
                  style={
                    {
                      '--member-accent': MEMBER_ACCENT_VAR[member.key],
                    } as React.CSSProperties
                  }
                >
                  <span>{member.fullName}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </div>

          <p className="m-0 text-xs leading-relaxed text-[var(--about-ink-tertiary)]">
            {copy.privacyNote}
          </p>
        </div>
      </div>
    </div>
  );
}
