'use client';

import React, { useEffect, useMemo, useState } from 'react';

import type {
  AboutLocale,
  IAboutCopy,
  IAboutTeamPayload,
  ITeamMemberProfile,
  TeamMemberKey,
} from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

import { HieuLiveStackProbeLab } from './labs/HieuLiveStackProbeLab';
import { NguyenTokioLab } from './labs/NguyenTokioLab';
import { PhuocSpringGlassLab } from './labs/PhuocSpringGlassLab';

export interface ITechLabsProps {
  locale: AboutLocale;
  activeLab: TeamMemberKey;
  onSelectLab: (key: TeamMemberKey) => void;
  members: ITeamMemberProfile[];
  teamCv: IAboutTeamPayload;
  copy: IAboutCopy['labs'];
}

/* ============================================================================
 * Main Equal 3-Tab Engineering Playground Container
 * ========================================================================== */

const TechLabs = React.memo(function TechLabs({
  activeLab,
  onSelectLab,
  members,
  teamCv,
  copy,
}: ITechLabsProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const sync = () =>
      setIsDark(document.documentElement.classList.contains('dark'));
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  const activeMember = useMemo(
    () => members.find((m) => m.key === activeLab) ?? members[0],
    [members, activeLab],
  );

  const activeAccent = activeMember
    ? isDark
      ? activeMember.accentHexDark
      : activeMember.accentHexLight
    : '#6941c6';

  return (
    <div
      className="about-labs"
      style={{ '--lab-accent': activeAccent } as React.CSSProperties}
    >
      {/* Strictly Equal 3-Member Tab Switcher */}
      <div className="about-labs__tabs" role="tablist" aria-label={copy.title}>
        {members.map((member) => {
          const isActive = member.key === activeLab;
          const accent = isDark ? member.accentHexDark : member.accentHexLight;
          return (
            <button
              key={member.key}
              type="button"
              role="tab"
              id={`about-lab-tab-${member.key}`}
              aria-selected={isActive}
              aria-controls={`about-lab-panel-${member.key}`}
              style={{ '--lab-accent': accent } as React.CSSProperties}
              className={cn('about-labs__tab', isActive && 'is-active')}
              onClick={() => onSelectLab(member.key)}
            >
              <span className="about-labs__tab-dot" aria-hidden="true" />
              <span className="about-labs__tab-meta">
                <span className="about-labs__tab-owner">
                  {member.shortName} · {member.roleBadge}
                </span>
                <span className="about-labs__tab-title">
                  {copy.tabLabels[member.key]}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Engineering Lab Panel */}
      <div
        id={`about-lab-panel-${activeLab}`}
        role="tabpanel"
        aria-labelledby={`about-lab-tab-${activeLab}`}
        className="about-labs__panel"
      >
        <div className="about-labs__panel-head">
          <h3>{copy[activeLab].title}</h3>
          <p>{copy[activeLab].subtitle}</p>
        </div>

        {activeLab === 'phuoc' && (
          <PhuocSpringGlassLab copy={copy.phuoc} isDarkTheme={isDark} />
        )}
        {activeLab === 'nguyen' && (
          <NguyenTokioLab copy={copy.nguyen} isDarkTheme={isDark} />
        )}
        {activeLab === 'hieu' && (
          <HieuLiveStackProbeLab copy={copy.hieu} teamCv={teamCv} />
        )}
      </div>
    </div>
  );
});

export default TechLabs;
