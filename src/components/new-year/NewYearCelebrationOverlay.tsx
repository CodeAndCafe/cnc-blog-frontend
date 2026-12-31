'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  type NewYearCelebrationSession,
  type NewYearCopy,
  type NewYearLifecycleController,
  type NewYearLocale,
  type NewYearStage,
  type YearTransition,
  buildReelSequence,
  getNewYearFallbackCopy,
  NEW_YEAR_PARTICLES,
  normalizeNewYearLocale,
  startNewYearCelebrationLifecycle,
} from '@/lib/new-year-celebration';

export interface NewYearCelebrationOverlayProps {
  now?: Date;
  forcePreviewYear?: number;
  search?: string;
  locale?: NewYearLocale;
  reducedMotion?: boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
}

export interface NewYearCelebrationViewProps {
  transition: YearTransition;
  stage: NewYearStage;
  reducedMotion: boolean;
  manualExit?: boolean;
  copy: NewYearCopy;
  onDismiss: () => void;
}

const STAGE_ORDER: Record<NewYearStage, number> = {
  enter: 0,
  sweep: 1,
  roll: 2,
  celebrate: 3,
  exit: 4,
};

export function NewYearCelebrationView({
  transition,
  stage,
  reducedMotion,
  manualExit = false,
  copy,
  onDismiss,
}: NewYearCelebrationViewProps) {
  const stageRank = STAGE_ORDER[stage];
  const hasSwept = !reducedMotion && stageRank >= STAGE_ORDER.sweep;
  const hasRolled = !reducedMotion && stageRank >= STAGE_ORDER.roll;
  const hasCelebrated = stageRank >= STAGE_ORDER.celebrate;

  const changedIndices = useMemo(
    () =>
      transition.digits
        .filter((item) => item.changed)
        .map((item) => item.index),
    [transition.digits],
  );

  const firstChangedIndex =
    changedIndices.length > 0
      ? changedIndices[0]
      : Math.max(0, transition.digits.length - 1);
  const changedCount = Math.max(1, changedIndices.length);

  const digitsRowStyle = {
    '--ny-digit-count': String(transition.digits.length),
    '--ny-first-changed': String(firstChangedIndex),
    '--ny-changed-count': String(changedCount),
  } as React.CSSProperties;

  let changeOrderCounter = 0;

  return (
    <div
      className="cnc-ny-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={copy.ariaLabel}
      data-testid="new-year-celebration-overlay"
      data-ny-stage={stage}
      data-ny-swept={hasSwept ? '1' : '0'}
      data-ny-rolled={hasRolled ? '1' : '0'}
      data-ny-celebrated={hasCelebrated ? '1' : '0'}
      data-ny-reduced-motion={reducedMotion ? '1' : '0'}
      data-ny-manual-exit={manualExit ? '1' : '0'}
      data-ny-old-year={String(transition.oldYear)}
      data-ny-new-year={String(transition.newYear)}
    >
      <div className="cnc-ny-ambient" aria-hidden="true">
        <span className="cnc-ny-orb cnc-ny-orb--gold" />
        <span className="cnc-ny-orb cnc-ny-orb--crimson" />
        <span className="cnc-ny-orb cnc-ny-orb--emerald" />
      </div>

      <button
        type="button"
        className="cnc-ny-skip-btn"
        onClick={onDismiss}
        aria-label={copy.skipAria}
        data-testid="new-year-skip-button"
      >
        {copy.skip}
      </button>

      <div className="cnc-ny-stage">
        <div className="cnc-ny-pill-wrap">
          <span
            className="cnc-ny-pill cnc-ny-pill--farewell"
            data-testid="new-year-farewell-pill"
          >
            {copy.farewell}
          </span>
          <span
            className="cnc-ny-pill cnc-ny-pill--welcome"
            aria-hidden={!hasCelebrated}
          >
            {copy.welcomeBadge}
          </span>
        </div>

        <div className="cnc-ny-year-arena">
          <span
            className="cnc-ny-shockwave cnc-ny-shockwave--primary"
            aria-hidden="true"
          />
          <span
            className="cnc-ny-shockwave cnc-ny-shockwave--secondary"
            aria-hidden="true"
          />

          <div className="cnc-ny-confetti-layer" aria-hidden="true">
            {NEW_YEAR_PARTICLES.map((particle) => {
              const particleStyle = {
                '--ny-p-tx': `${particle.tx}px`,
                '--ny-p-ty': `${particle.ty}px`,
                '--ny-p-rot': `${particle.rot}deg`,
                '--ny-p-delay': `${particle.delayMs}ms`,
                '--ny-p-dur': `${particle.durationMs}ms`,
                '--ny-p-scale': String(particle.scale),
              } as React.CSSProperties;

              return (
                <span
                  key={particle.id}
                  className={`cnc-ny-particle cnc-ny-particle--${particle.kind} cnc-ny-particle--${particle.tone}`}
                  style={particleStyle}
                />
              );
            })}
          </div>

          <div
            className="cnc-ny-digits-row"
            style={digitsRowStyle}
            aria-hidden="true"
          >
            <span className="cnc-ny-sweep-blade" />
            <div className="cnc-ny-sheen-layer">
              <span className="cnc-ny-sheen-bar" />
            </div>

            {transition.digits.map((digitItem) => {
              const changeOrder = digitItem.changed ? changeOrderCounter : 0;
              if (digitItem.changed) {
                changeOrderCounter += 1;
              }
              const reelDigits = digitItem.changed
                ? buildReelSequence(
                    digitItem.oldDigit,
                    digitItem.newDigit,
                    1 + (changeOrder % 2),
                  )
                : [digitItem.newDigit];
              const reelEndPercent =
                reelDigits.length > 1
                  ? `-${(((reelDigits.length - 1) / reelDigits.length) * 100).toFixed(4)}%`
                  : '0%';

              const cardStyle = {
                '--ny-digit-index': String(digitItem.index),
                '--ny-change-order': String(changeOrder),
              } as React.CSSProperties;

              const trackStyle = {
                '--ny-reel-end': reelEndPercent,
              } as React.CSSProperties;

              return (
                <div
                  key={digitItem.index}
                  className="cnc-ny-digit-card"
                  style={cardStyle}
                  data-ny-digit-index={String(digitItem.index)}
                  data-ny-changed={digitItem.changed ? 'true' : 'false'}
                  data-ny-old-digit={digitItem.oldDigit}
                  data-ny-new-digit={digitItem.newDigit}
                >
                  {digitItem.changed ? (
                    <>
                      <div className="cnc-ny-old-layer">
                        <span className="cnc-ny-old-trail">
                          <span className="cnc-ny-glyph">
                            {digitItem.oldDigit}
                          </span>
                        </span>
                        <span className="cnc-ny-old-face">
                          <span className="cnc-ny-glyph">
                            {digitItem.oldDigit}
                          </span>
                        </span>
                      </div>

                      <div className="cnc-ny-reel-viewport">
                        <div className="cnc-ny-reel-drum">
                          <div className="cnc-ny-reel-track" style={trackStyle}>
                            {reelDigits.map((value, stepIdx) => (
                              <span key={stepIdx} className="cnc-ny-glyph">
                                {value}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>

                      {reducedMotion && (
                        <span className="cnc-ny-reduced-new-face">
                          <span className="cnc-ny-glyph">
                            {digitItem.newDigit}
                          </span>
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="cnc-ny-glyph">{digitItem.newDigit}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="cnc-ny-greeting-block"
          aria-live="polite"
          data-testid="new-year-greeting"
        >
          <span className="cnc-ny-divider" aria-hidden="true" />
          <h2 className="cnc-ny-title">{copy.greeting}</h2>
          <p className="cnc-ny-subtitle">{copy.subtitle}</p>
        </div>
      </div>
    </div>
  );
}

export default function NewYearCelebrationOverlay({
  now,
  forcePreviewYear,
  search,
  locale: localeOverride,
  reducedMotion,
  storage,
}: NewYearCelebrationOverlayProps) {
  const { t, i18n } = useTranslation();
  // Always start null so SSR and first client hydration pass match 100%.
  const [session, setSession] = useState<NewYearCelebrationSession | null>(
    null,
  );
  const controllerRef = useRef<NewYearLifecycleController | null>(null);

  useEffect(() => {
    const controller = startNewYearCelebrationLifecycle({
      now,
      forcePreviewYear,
      search,
      reducedMotion,
      storage,
      onStateChange: setSession,
    });
    controllerRef.current = controller;

    return () => {
      controller.cleanup();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [forcePreviewYear, now, reducedMotion, search, storage]);

  const handleDismiss = useCallback(() => {
    controllerRef.current?.dismiss();
  }, []);

  const resolvedLocale = normalizeNewYearLocale(
    localeOverride ?? i18n.resolvedLanguage ?? i18n.language,
  );

  const copy = useMemo<NewYearCopy | null>(() => {
    if (!session) {
      return null;
    }
    const fallback = getNewYearFallbackCopy(resolvedLocale, session.transition);
    if (localeOverride) {
      return fallback;
    }
    const params = {
      oldYear: session.transition.oldYear,
      newYear: session.transition.newYear,
    };
    return {
      ariaLabel: t('common.newYearCelebration.ariaLabel', {
        ...params,
        defaultValue: fallback.ariaLabel,
      }),
      farewell: t('common.newYearCelebration.farewell', {
        ...params,
        defaultValue: fallback.farewell,
      }),
      welcomeBadge: t('common.newYearCelebration.welcomeBadge', {
        ...params,
        defaultValue: fallback.welcomeBadge,
      }),
      greeting: t('common.newYearCelebration.greeting', {
        ...params,
        defaultValue: fallback.greeting,
      }),
      subtitle: t('common.newYearCelebration.subtitle', {
        ...params,
        defaultValue: fallback.subtitle,
      }),
      skip: t('common.newYearCelebration.skip', {
        ...params,
        defaultValue: fallback.skip,
      }),
      skipAria: t('common.newYearCelebration.skipAria', {
        ...params,
        defaultValue: fallback.skipAria,
      }),
    };
  }, [localeOverride, resolvedLocale, session, t]);

  if (!session || !copy) {
    return null;
  }

  return (
    <NewYearCelebrationView
      transition={session.transition}
      stage={session.stage}
      reducedMotion={session.reducedMotion}
      manualExit={session.manualExit}
      copy={copy}
      onDismiss={handleDismiss}
    />
  );
}
