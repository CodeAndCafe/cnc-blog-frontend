'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import {
  getNewYearFallbackCopy,
  NEW_YEAR_PARTICLES,
  type NewYearCelebrationSession,
  type NewYearCopy,
  type NewYearLifecycleController,
  type NewYearLocale,
  type NewYearStage,
  type NewYearVisualStage,
  normalizeNewYearLocale,
  startNewYearCelebrationLifecycle,
  type YearDigitTransition,
  type YearTransition,
} from '@/lib/new-year-celebration';

import BrandLogo from '@/components/brand/BrandLogo';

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
  /** Stage the picture is frozen at while exiting. Defaults to `stage`. */
  visualStage?: NewYearVisualStage;
  reducedMotion: boolean;
  manualExit?: boolean;
  copy: NewYearCopy;
  onDismiss: () => void;
}

const VISUAL_STAGE_ORDER: Record<NewYearVisualStage, number> = {
  enter: 0,
  sweep: 1,
  roll: 2,
  celebrate: 3,
};

/**
 * The zero of the year: a total eclipse that is also an espresso cup seen from
 * above. Drawn at cap height so it still reads as a digit.
 */
function EclipseZero() {
  return (
    <div className="cnc-ny-slot cnc-ny-slot--eclipse">
      <span className="cnc-ny-corona" />
      <span className="cnc-ny-cup" />
      <span className="cnc-ny-orbit" />
      <span className="cnc-ny-diamond">
        <span className="cnc-ny-streak" />
        <span className="cnc-ny-glint" />
      </span>
    </div>
  );
}

interface DigitSlotProps {
  item: YearDigitTransition;
  changeOrder: number;
  turned: boolean;
}

/**
 * A date window that holds exactly one digit at any time. The old digit has
 * already slid out when the new one is mounted, so they never appear together.
 */
function DigitSlot({ item, changeOrder, turned }: DigitSlotProps) {
  const digit = turned ? item.newDigit : item.oldDigit;
  const style = {
    '--ny-digit-index': String(item.index),
    '--ny-change-order': String(changeOrder),
  } as React.CSSProperties;

  return (
    <div
      className="cnc-ny-slot"
      style={style}
      data-ny-digit-index={String(item.index)}
      data-ny-changed={item.changed ? 'true' : 'false'}
    >
      <span
        key={digit}
        className={
          item.changed && turned
            ? 'cnc-ny-digit cnc-ny-digit--new'
            : 'cnc-ny-digit'
        }
      >
        {digit}
      </span>
    </div>
  );
}

export function NewYearCelebrationView({
  transition,
  stage,
  visualStage = stage === 'exit' ? 'celebrate' : stage,
  reducedMotion,
  manualExit = false,
  copy,
  onDismiss,
}: NewYearCelebrationViewProps) {
  const rank = VISUAL_STAGE_ORDER[visualStage];
  const hasSwept = !reducedMotion && rank >= VISUAL_STAGE_ORDER.sweep;
  const hasRolled = !reducedMotion && rank >= VISUAL_STAGE_ORDER.roll;
  const hasCelebrated = rank >= VISUAL_STAGE_ORDER.celebrate;
  // Reduced motion jumps from `enter` straight to `celebrate`.
  const yearTurned = rank >= VISUAL_STAGE_ORDER.roll;

  const eclipseIndex = transition.digits.findIndex(
    (item) => !item.changed && item.newDigit === '0',
  );
  const changedIndices = transition.digits
    .filter((item) => item.changed)
    .map((item) => item.index);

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
      <div className="cnc-ny-backdrop" aria-hidden="true" />
      <div className="cnc-ny-dawn" aria-hidden="true" />
      <div className="cnc-ny-grain" aria-hidden="true" />

      <div className="cnc-ny-dust" aria-hidden="true">
        {NEW_YEAR_PARTICLES.map((mote) => (
          <span
            key={mote.id}
            className="cnc-ny-mote"
            style={
              {
                left: `${mote.x}%`,
                top: `${mote.y}%`,
                width: mote.size,
                height: mote.size,
                '--ny-drift-x': `${mote.driftX}px`,
                '--ny-drift-y': `${mote.driftY}px`,
                '--ny-delay': `${mote.delayMs}ms`,
                '--ny-dur': `${mote.durationMs}ms`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="cnc-ny-bar">
        <span className="cnc-ny-brand" aria-hidden="true">
          <BrandLogo size="sm" winterSnow={false} />
        </span>
        <button
          type="button"
          className="cnc-ny-skip-btn"
          onClick={onDismiss}
          aria-label={copy.skipAria}
          data-testid="new-year-skip-button"
        >
          {copy.skip}
        </button>
      </div>

      <div className="cnc-ny-stage">
        {/* One line at a time: farewell leaves the DOM before welcome enters. */}
        <div className="cnc-ny-status" data-testid="new-year-status">
          {!yearTurned && (
            <span key="farewell" className="cnc-ny-line cnc-ny-line--farewell">
              {copy.farewell}
            </span>
          )}
          {hasCelebrated && (
            <span key="welcome" className="cnc-ny-line cnc-ny-line--welcome">
              {copy.welcomeBadge}
            </span>
          )}
        </div>

        <div className="cnc-ny-year" aria-hidden="true">
          {transition.digits.map((item) =>
            item.index === eclipseIndex ? (
              <EclipseZero key={item.index} />
            ) : (
              <DigitSlot
                key={item.index}
                item={item}
                changeOrder={Math.max(0, changedIndices.indexOf(item.index))}
                turned={yearTurned}
              />
            ),
          )}
        </div>

        <div
          className="cnc-ny-greeting-block"
          aria-live="polite"
          data-testid="new-year-greeting"
        >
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
      // A stopped controller can no longer close the overlay it opened
      setSession(null);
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
      visualStage={session.visualStage}
      reducedMotion={session.reducedMotion}
      manualExit={session.manualExit}
      copy={copy}
      onDismiss={handleDismiss}
    />
  );
}
