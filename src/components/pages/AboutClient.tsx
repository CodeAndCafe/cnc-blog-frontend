'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Cpu,
  FlaskConical,
  Globe,
  Layers,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import React, {
  lazy,
  startTransition,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  type AboutLocale,
  getAboutCopy,
  hasAboutCopyLoaded,
  type IAboutCopy,
  type IAboutTeamPayload,
  type ITeamMemberProfile,
  loadAboutCopy,
  normalizeAboutLocale,
  type StackLayerId,
  type TeamMemberKey,
} from '@/lib/about/team-data';
import { useTranslation } from '@/lib/i18n/engine';
import { cn } from '@/lib/utils';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import { scheduleAfterAboutScrollIdle } from '@/components/about/scroll-activity';
import { ScrollReveal3D } from '@/components/about/ScrollStage3D';
import SpatialHeroCanvas from '@/components/about/SpatialHeroCanvas';

import {
  applyImageFallbackOnError,
  buildAvatarImageProps,
} from '@/utils/image-opt';

const TechLabs = lazy(() => import('@/components/about/TechLabs'));
const ArchitectureExploded3D = lazy(
  () => import('@/components/about/ArchitectureExploded3D'),
);
const OutsourceBriefBuilder = lazy(
  () => import('@/components/about/OutsourceBriefBuilder'),
);

interface AboutClientProps {
  initialLocale: AboutLocale;
  initialTeam: IAboutTeamPayload;
}

const SECTION_IDS = ['stage', 'labs', 'architecture', 'team'] as const;
type SectionId = (typeof SECTION_IDS)[number];

const MEMBER_ACCENT_VAR: Record<TeamMemberKey, string> = {
  phuoc: 'var(--about-accent-phuoc)',
  nguyen: 'var(--about-accent-nguyen)',
  hieu: 'var(--about-accent-hieu)',
};

function getMemberInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const MemberAvatar = React.memo(function MemberAvatar({
  src,
  initials,
}: {
  src: string | null;
  initials: string;
}) {
  const avatarImage = useMemo(
    () => (src ? buildAvatarImageProps(src, 52) : null),
    [src],
  );
  const [imgStage, setImgStage] = useState<'optimized' | 'raw' | 'failed'>(
    'optimized',
  );
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setImgStage('optimized');
  }, [src]);

  useEffect(() => {
    const img = imgRef.current;
    if (
      img &&
      avatarImage?.isOptimized &&
      imgStage === 'optimized' &&
      img.complete &&
      img.naturalWidth === 0
    ) {
      setImgStage('raw');
    }
  }, [avatarImage?.isOptimized, imgStage]);

  const useOptimized =
    Boolean(avatarImage?.isOptimized) && imgStage === 'optimized';

  return (
    <div className="about-avatar" aria-hidden="true">
      {avatarImage && imgStage !== 'failed' ? (
        <img
          ref={imgRef}
          src={useOptimized ? avatarImage.src : avatarImage.fallbackSrc}
          srcSet={useOptimized ? avatarImage.srcSet : undefined}
          sizes={useOptimized ? avatarImage.sizes : undefined}
          alt=""
          width={52}
          height={52}
          loading="lazy"
          decoding="async"
          onError={(e) => {
            if (useOptimized) {
              applyImageFallbackOnError(
                e.currentTarget,
                avatarImage.fallbackSrc,
              );
              setImgStage('raw');
              return;
            }
            setImgStage('failed');
          }}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="about-avatar__initials">{initials}</span>
      )}
    </div>
  );
});

const DEFERRED_SCROLL_SETTLE_MS = 260;

const DeferredSection = React.memo(function DeferredSection({
  eager,
  minHeight,
  children,
}: {
  eager?: boolean;
  minHeight: number;
  children: React.ReactNode;
}) {
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [isNearViewport, setIsNearViewport] = useState(false);
  const shouldRender = Boolean(eager || isNearViewport);

  useEffect(() => {
    if (shouldRender) return;
    const el = anchorRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    let cancelIdleWait: (() => void) | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        cancelIdleWait = scheduleAfterAboutScrollIdle(() => {
          cancelIdleWait = null;
          startTransition(() => {
            setIsNearViewport(true);
          });
        }, DEFERRED_SCROLL_SETTLE_MS);
      },
      { rootMargin: '220px 0px', threshold: 0.01 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelIdleWait?.();
      cancelIdleWait = null;
    };
  }, [shouldRender]);

  const fallback = (
    <div
      aria-hidden="true"
      className="bg-[var(--about-surface-elevated)]/60 w-full rounded-2xl border border-[var(--about-hairline)]"
      style={{ minHeight }}
    />
  );

  return (
    <div ref={anchorRef} style={{ contain: 'layout style' }}>
      {shouldRender ? (
        <Suspense fallback={fallback}>{children}</Suspense>
      ) : (
        fallback
      )}
    </div>
  );
});

interface AboutGlassDockProps {
  dockWrapRef: React.MutableRefObject<HTMLDivElement | null>;
  progressBarRef: React.MutableRefObject<HTMLDivElement | null>;
  navItems: ReadonlyArray<{ id: SectionId; label: string }>;
  navAriaLabel: string;
  onScrollToSection: (id: SectionId) => void;
  setActiveSectionRef: React.MutableRefObject<((id: SectionId) => void) | null>;
  isAuthenticated: boolean;
  resolvedUsername?: string;
  memberLinks: IAboutCopy['nav']['memberLinks'];
}

const AboutGlassDock = React.memo(function AboutGlassDock({
  dockWrapRef,
  progressBarRef,
  navItems,
  navAriaLabel,
  onScrollToSection,
  setActiveSectionRef,
  isAuthenticated,
  resolvedUsername,
  memberLinks,
}: AboutGlassDockProps) {
  const [activeSection, setActiveSection] = useState<SectionId>('stage');

  useEffect(() => {
    setActiveSectionRef.current = setActiveSection;
    return () => {
      setActiveSectionRef.current = null;
    };
  }, [setActiveSectionRef]);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = SECTION_IDS.map((id) =>
      document.getElementById(id),
    ).filter((el): el is HTMLElement => Boolean(el));
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: SectionId | null = null;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = entry.target.id as SectionId;
          }
        }
        if (bestId) {
          startTransition(() => {
            setActiveSection((prev) => (prev === bestId ? prev : bestId));
          });
        }
      },
      {
        rootMargin: '-22% 0px -48% 0px',
        threshold: [0.1, 0.35, 0.6],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={dockWrapRef}
      className="about-glass-dock-wrap"
      data-visible="false"
      style={{ willChange: 'transform, opacity' }}
    >
      <div className="about-glass-dock">
        <div
          ref={progressBarRef}
          aria-hidden="true"
          className="about-glass-dock__progress"
          style={{ willChange: 'transform' }}
        />

        <nav className="about-glass-dock__nav" aria-label={navAriaLabel}>
          {navItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                aria-current={active ? 'location' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onScrollToSection(item.id);
                }}
                className={cn(
                  'about-glass-dock__link',
                  active && 'about-glass-dock__link--active',
                )}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {isAuthenticated && (
          <div className="about-glass-dock__tools">
            {resolvedUsername ? (
              <Link
                to="/$username"
                params={{ username: resolvedUsername }}
                className="about-glass-dock__member-link"
              >
                <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{memberLinks.myCv}</span>
              </Link>
            ) : (
              <Link to="/cv-studio" className="about-glass-dock__member-link">
                <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>{memberLinks.cvStudio}</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
});

const AboutTeamGrid = React.memo(function AboutTeamGrid({
  members,
  initialTeam,
  selectedHeroMember,
  teamCopy,
  onJumpToLab,
}: {
  members: ITeamMemberProfile[];
  initialTeam: IAboutTeamPayload;
  selectedHeroMember: TeamMemberKey | null;
  teamCopy: IAboutCopy['team'];
  onJumpToLab: (key: TeamMemberKey) => void;
}) {
  return (
    <div className="about-team-grid">
      {members.map((member, index) => {
        const liveCv = initialTeam[member.key];
        const isHighlighted = selectedHeroMember === member.key;
        const skills =
          liveCv?.skills && liveCv.skills.length >= 3
            ? liveCv.skills.slice(0, 6)
            : member.skills.slice(0, 6);

        return (
          <ScrollReveal3D key={member.key} depth="subtle" delayIndex={index}>
            <article
              className={cn(
                'about-member-card',
                isHighlighted && 'is-highlighted',
              )}
              style={
                {
                  '--member-accent': MEMBER_ACCENT_VAR[member.key],
                } as React.CSSProperties
              }
            >
              <div className="about-member-card__head">
                <MemberAvatar
                  src={liveCv?.avatarUrl ?? null}
                  initials={getMemberInitials(member.fullName)}
                />
                <div className="about-member-card__identity">
                  <h3 className="about-member-card__name">{member.fullName}</h3>
                  <span className="about-member-card__handle">
                    @{member.username}
                  </span>
                </div>
              </div>

              <span className="about-member-card__role-badge">
                {member.roleBadge}
              </span>

              <p className="about-member-card__summary">{member.summary}</p>
              <p className="about-member-card__focus">
                {member.codeAndCafeFocus}
              </p>

              <div className="about-member-card__skills">
                {skills.map((skill) => (
                  <span key={skill} className="about-member-card__skill">
                    {skill}
                  </span>
                ))}
              </div>

              <div className="about-member-card__footer">
                <Link
                  to="/$username"
                  params={{ username: member.username }}
                  className="about-btn about-btn--primary"
                >
                  <span>{teamCopy.openCvLabel}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>

                <button
                  type="button"
                  onClick={() => onJumpToLab(member.key)}
                  className="about-btn about-btn--secondary"
                >
                  <FlaskConical className="h-4 w-4" aria-hidden="true" />
                  <span>{teamCopy.openLabLabel}</span>
                </button>

                {liveCv?.githubUrl && (
                  <a
                    href={liveCv.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.fullName} ${teamCopy.githubLabel}`}
                    title={teamCopy.githubLabel}
                    className="about-member-card__social"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
                      <path d="M9 18c-4.51 2-5-2-7-2" />
                    </svg>
                  </a>
                )}

                {liveCv?.linkedinUrl && (
                  <a
                    href={liveCv.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.fullName} ${teamCopy.linkedinLabel}`}
                    title={teamCopy.linkedinLabel}
                    className="about-member-card__social"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
                      <rect width="4" height="12" x="2" y="9" />
                      <circle cx="4" cy="4" r="2" />
                    </svg>
                  </a>
                )}

                {liveCv?.websiteUrl && (
                  <a
                    href={liveCv.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${member.fullName} ${teamCopy.websiteLabel}`}
                    title={teamCopy.websiteLabel}
                    className="about-member-card__social"
                  >
                    <Globe className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          </ScrollReveal3D>
        );
      })}
    </div>
  );
});

export default function AboutClient({
  initialLocale,
  initialTeam,
}: AboutClientProps) {
  const { i18n } = useTranslation();
  const viewer = useAuthViewer();

  const [locale, setLocale] = useState<AboutLocale>(() =>
    normalizeAboutLocale(
      i18n.resolvedLanguage || i18n.language || initialLocale,
    ),
  );
  const [selectedHeroMember, setSelectedHeroMember] =
    useState<TeamMemberKey | null>(null);
  const [activeLab, setActiveLab] = useState<TeamMemberKey>('phuoc');
  const [selectedLayerId, setSelectedLayerId] =
    useState<StackLayerId>('clients');
  const [eagerSections, setEagerSections] = useState<{
    labs: boolean;
    architecture: boolean;
    team: boolean;
  }>({ labs: false, architecture: false, team: false });

  const dockWrapRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const stageSectionRef = useRef<HTMLElement | null>(null);
  const heroScrollProgressRef = useRef<number>(0);
  const setActiveSectionRef = useRef<((id: SectionId) => void) | null>(null);

  useEffect(() => {
    const syncExternalLang = (lng?: string) => {
      if (!lng) return;
      const normalized = normalizeAboutLocale(lng);
      setLocale((prev) => (prev === normalized ? prev : normalized));
    };
    i18n.on('languageChanged', syncExternalLang);
    return () => {
      i18n.off('languageChanged', syncExternalLang);
    };
  }, [i18n]);

  // Passive scroll progress bar + hero 3D scroll waypoint ref (zero React setState, zero forced layout reads during scroll)
  useEffect(() => {
    let rafId = 0;
    let lastProgressTransform = '';
    let lastDockVisible = '';
    let cachedMaxScroll = 1;
    let cachedStageTop = 0;
    let cachedStageTravel = 480;

    const measureScrollMetrics = () => {
      const docEl = document.documentElement;
      cachedMaxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const stageEl = stageSectionRef.current;
      if (stageEl) {
        const rect = stageEl.getBoundingClientRect();
        cachedStageTop = rect.top + window.scrollY;
        cachedStageTravel = Math.max(240, rect.height * 0.85);
      }
    };

    const syncScroll = () => {
      rafId = 0;
      const scrollY = window.scrollY;
      const pageProgress = Math.min(1, Math.max(0, scrollY / cachedMaxScroll));
      const heroOffset = scrollY - cachedStageTop;
      heroScrollProgressRef.current = Math.min(
        1,
        Math.max(0, heroOffset / cachedStageTravel),
      );

      const nextDockVisible = scrollY > 120 ? 'true' : 'false';
      if (dockWrapRef.current && lastDockVisible !== nextDockVisible) {
        lastDockVisible = nextDockVisible;
        dockWrapRef.current.dataset.visible = nextDockVisible;
      }

      const nextTransform = `scaleX(${pageProgress.toFixed(4)})`;
      if (progressBarRef.current && lastProgressTransform !== nextTransform) {
        lastProgressTransform = nextTransform;
        progressBarRef.current.style.transform = nextTransform;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncScroll);
      }
    };

    const onResize = () => {
      measureScrollMetrics();
      onScroll();
    };

    measureScrollMetrics();
    syncScroll();
    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(measureScrollMetrics)
        : null;
    if (document.body) {
      resizeObs?.observe(document.body);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      resizeObs?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const scrollToSection = useCallback((id: SectionId) => {
    if (id !== 'stage') {
      startTransition(() => {
        setEagerSections((prev) => (prev[id] ? prev : { ...prev, [id]: true }));
      });
    }
    const target = document.getElementById(id);
    if (!target) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
    setActiveSectionRef.current?.(id);
  }, []);

  const handleJumpToLabsSection = useCallback(() => {
    scrollToSection('labs');
  }, [scrollToSection]);

  const handleJumpToLab = useCallback(
    (key: TeamMemberKey) => {
      setSelectedHeroMember(key);
      setActiveLab(key);
      scrollToSection('labs');
    },
    [scrollToSection],
  );

  const handleJumpToArchitecture = useCallback(() => {
    scrollToSection('architecture');
  }, [scrollToSection]);

  const [copy, setCopy] = useState<IAboutCopy>(() => getAboutCopy(locale));

  useEffect(() => {
    let cancelled = false;
    if (hasAboutCopyLoaded(locale)) {
      const next = getAboutCopy(locale);
      setCopy((prev) => (prev === next ? prev : next));
      return;
    }
    void loadAboutCopy(locale).then((loaded) => {
      if (!cancelled) {
        startTransition(() => {
          setCopy(loaded);
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [locale]);

  const isAuthenticated = viewer.isAuthenticated;
  const resolvedUserId = isAuthenticated ? viewer.userId : null;
  const resolvedUsername =
    isAuthenticated && viewer.username ? viewer.username : undefined;

  const navItems = useMemo<ReadonlyArray<{ id: SectionId; label: string }>>(
    () => [
      { id: 'stage', label: copy.nav.items.stage },
      { id: 'labs', label: copy.nav.items.labs },
      { id: 'architecture', label: copy.nav.items.architecture },
      { id: 'team', label: copy.nav.items.team },
    ],
    [
      copy.nav.items.architecture,
      copy.nav.items.labs,
      copy.nav.items.stage,
      copy.nav.items.team,
    ],
  );

  return (
    <main
      className={cn(
        'about-canvas',
        isAuthenticated && 'about-canvas--authenticated',
      )}
    >
      {/* Compact Floating Bottom Section Dock (appears smoothly on scroll, never covers top header or 3D canvas) */}
      <AboutGlassDock
        dockWrapRef={dockWrapRef}
        progressBarRef={progressBarRef}
        navItems={navItems}
        navAriaLabel={copy.nav.ariaLabel}
        onScrollToSection={scrollToSection}
        setActiveSectionRef={setActiveSectionRef}
        isAuthenticated={isAuthenticated}
        resolvedUsername={resolvedUsername}
        memberLinks={copy.nav.memberLinks}
      />

      {/* Section 1: Compact Intro + Commanding WebGL2 3D Stage */}
      <section
        id="stage"
        ref={stageSectionRef}
        className="about-section about-section--stage"
      >
        <div className="about-shell">
          <div className="about-hero-intro">
            <div className="about-hero-intro__copy">
              <span className="about-kicker">
                <span className="about-kicker__dots" aria-hidden="true">
                  <span style={{ background: 'var(--about-accent-phuoc)' }} />
                  <span style={{ background: 'var(--about-accent-nguyen)' }} />
                  <span style={{ background: 'var(--about-accent-hieu)' }} />
                </span>
                <span>{copy.hero.kicker}</span>
              </span>
              <h1 className="about-hero-intro__title">{copy.hero.title}</h1>
              <p className="about-hero-intro__subtitle">{copy.hero.subtitle}</p>
            </div>

            <div className="about-hero-intro__actions">
              <button
                type="button"
                onClick={handleJumpToLabsSection}
                className="about-btn about-btn--primary"
              >
                <FlaskConical className="h-4 w-4" aria-hidden="true" />
                <span>{copy.hero.primaryCta}</span>
              </button>
              <button
                type="button"
                onClick={handleJumpToArchitecture}
                className="about-btn about-btn--secondary"
              >
                <Layers className="h-4 w-4" aria-hidden="true" />
                <span>{copy.hero.secondaryCta}</span>
              </button>
            </div>
          </div>

          <SpatialHeroCanvas
            locale={locale}
            scrollProgressRef={heroScrollProgressRef}
            selectedMember={selectedHeroMember}
            onSelectMember={setSelectedHeroMember}
            onJumpToLab={handleJumpToLab}
            onJumpToArchitecture={handleJumpToArchitecture}
            members={copy.team.members}
          />
        </div>
      </section>

      {/* Section 2: Equal 3-Member Interactive Tech Labs */}
      <section id="labs" className="about-section about-section--tinted">
        <div className="about-shell">
          <ScrollReveal3D depth="subtle">
            <div className="about-section-head">
              <span className="about-kicker">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.labs.kicker}</span>
              </span>
              <h2 className="about-section-title">{copy.labs.title}</h2>
              <p className="about-section-subtitle">{copy.labs.subtitle}</p>
            </div>
          </ScrollReveal3D>

          <DeferredSection eager={eagerSections.labs} minHeight={520}>
            <TechLabs
              locale={locale}
              activeLab={activeLab}
              onSelectLab={setActiveLab}
              members={copy.team.members}
              teamCv={initialTeam}
              copy={copy.labs}
            />
          </DeferredSection>
        </div>
      </section>

      {/* Section 3: Code & Cafe 5-Layer Exploded 3D Architecture */}
      <section id="architecture" className="about-section">
        <div className="about-shell">
          <ScrollReveal3D depth="subtle">
            <div className="about-section-head">
              <span className="about-kicker">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.architecture.kicker}</span>
              </span>
              <h2 className="about-section-title">{copy.architecture.title}</h2>
              <p className="about-section-subtitle">
                {copy.architecture.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          <DeferredSection eager={eagerSections.architecture} minHeight={520}>
            <ArchitectureExploded3D
              locale={locale}
              layers={copy.architecture.layers}
              selectedLayerId={selectedLayerId}
              onSelectLayer={setSelectedLayerId}
              members={copy.team.members}
              copy={copy.architecture}
            />
          </DeferredSection>
        </div>
      </section>

      {/* Section 4: 3 Strictly Equal Engineer Cards + Compact Scope Builder */}
      <section
        id="team"
        className="about-section about-section--tinted about-section--team"
      >
        <div className="about-shell">
          <ScrollReveal3D depth="subtle">
            <div className="about-section-head">
              <span className="about-kicker">{copy.team.kicker}</span>
              <h2 className="about-section-title">{copy.team.title}</h2>
              <p className="about-section-subtitle">{copy.team.subtitle}</p>
            </div>
          </ScrollReveal3D>

          <AboutTeamGrid
            members={copy.team.members}
            initialTeam={initialTeam}
            selectedHeroMember={selectedHeroMember}
            teamCopy={copy.team}
            onJumpToLab={handleJumpToLab}
          />

          <ScrollReveal3D depth="subtle">
            <DeferredSection eager={eagerSections.team} minHeight={360}>
              <OutsourceBriefBuilder
                locale={locale}
                members={copy.team.members}
                isAuthenticated={isAuthenticated}
                briefCopy={copy.brief}
              />
            </DeferredSection>
          </ScrollReveal3D>

          {isAuthenticated && resolvedUserId && (
            <div className="about-member-strip">
              <div className="about-member-strip__info">
                <h3 className="about-member-strip__title">
                  {resolvedUsername ? `@${resolvedUsername}` : 'Code & Cafe'}
                </h3>
                <div className="about-member-strip__meta">
                  <code className="about-member-strip__code">
                    {resolvedUserId}
                  </code>
                </div>
              </div>

              <div className="about-member-strip__actions">
                <Link to="/cv-studio" className="about-btn about-btn--primary">
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.nav.memberLinks.cvStudio}</span>
                </Link>
                {resolvedUsername && (
                  <Link
                    to="/$username"
                    params={{ username: resolvedUsername }}
                    className="about-btn about-btn--secondary"
                  >
                    <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.nav.memberLinks.myCv}</span>
                  </Link>
                )}
                <Link to="/" className="about-btn about-btn--ghost">
                  {copy.nav.memberLinks.backBlog}
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
