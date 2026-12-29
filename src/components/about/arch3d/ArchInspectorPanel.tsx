'use client';

import { Link } from '@tanstack/react-router';
import { ArrowUpRight } from 'lucide-react';
import React from 'react';

import type {
  IArchitectureLayer,
  ITeamMemberProfile,
  TeamMemberKey,
} from '@/lib/about/team-data';

import { LAYER_COLORS } from './constants';

export interface IArchInspectorPanelProps {
  selectedLayer: IArchitectureLayer;
  memberByKey: Record<TeamMemberKey, ITeamMemberProfile | undefined>;
  isDark: boolean;
  labels: {
    protocol: string;
    stack: string;
    decision: string;
    owners: string;
  };
}

export const ArchInspectorPanel = React.memo(function ArchInspectorPanel({
  selectedLayer,
  memberByKey,
  isDark,
  labels,
}: IArchInspectorPanelProps) {
  return (
    <aside className="about-arch3d__inspector" aria-live="polite">
      <div className="about-arch3d__inspector-head">
        <span
          className="about-arch3d__code-badge"
          style={
            {
              '--plate-accent': isDark
                ? LAYER_COLORS[selectedLayer.id]?.hexDark
                : LAYER_COLORS[selectedLayer.id]?.hexLight,
            } as React.CSSProperties
          }
        >
          {selectedLayer.code}
        </span>
        <span className="about-arch3d__protocol-pill" title={labels.protocol}>
          {selectedLayer.protocol}
        </span>
      </div>

      <h3 className="about-arch3d__inspector-title">{selectedLayer.title}</h3>
      <p className="about-arch3d__inspector-subtitle">
        {selectedLayer.subtitle}
      </p>

      <div className="about-arch3d__inspector-block">
        <span className="about-arch3d__block-label">{labels.stack}</span>
        <div className="about-arch3d__tags">
          {selectedLayer.stackTags.map((tag) => (
            <span key={tag} className="about-arch3d__tag">
              {tag}
            </span>
          ))}
        </div>
      </div>

      <div className="about-arch3d__inspector-block">
        <span className="about-arch3d__block-label">{labels.decision}</span>
        <p className="about-arch3d__decision">{selectedLayer.decision}</p>
      </div>

      <div className="about-arch3d__inspector-block">
        <span className="about-arch3d__block-label">{labels.owners}</span>
        <div className="about-arch3d__contributors">
          {selectedLayer.contributors.map((key) => {
            const prof = memberByKey[key];
            const accent = prof
              ? isDark
                ? prof.accentHexDark
                : prof.accentHexLight
              : '#6941c6';
            return (
              <span
                key={key}
                className="about-arch3d__contributor-chip"
                style={{ '--member-accent': accent } as React.CSSProperties}
              >
                <span className="about-hero3d__node-dot" aria-hidden="true" />
                <span>{prof?.shortName ?? key}</span>
              </span>
            );
          })}
        </div>
      </div>

      <Link
        to={
          selectedLayer.livePath as
            | '/'
            | '/cv-studio'
            | '/messenger'
            | '/interviews'
        }
        preload={false}
        className="about-arch3d__live-link"
      >
        <span>{selectedLayer.liveLabel}</span>
        <ArrowUpRight size={16} aria-hidden="true" />
      </Link>
    </aside>
  );
});
