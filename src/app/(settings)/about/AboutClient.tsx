'use client';

import {
  ArrowDown,
  ArrowUpRight,
  Award,
  CheckCircle2,
  Code2,
  Cpu,
  ExternalLink,
  Globe,
  GraduationCap,
  Languages,
  Layers,
  MapPin,
  Shield,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
import Link from 'next/link';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import { useSelector } from 'react-redux';

import '@/styles/about.scss';

import {
  type AboutLocale,
  type IAboutTeamPayload,
  type ISanitizedMemberProfile,
  type ProjectCategoryId,
  ABOUT_COPY,
  localizeTechGroups,
  normalizeAboutLocale,
  TEAM_USERNAMES,
} from '@/lib/about/team-data';

import OutsourceBriefBuilder from '@/components/about/OutsourceBriefBuilder';
import { ScrollReveal3D, TiltCard3D } from '@/components/about/ScrollStage3D';
import SpatialHeroCanvas from '@/components/about/SpatialHeroCanvas';
import { Button } from '@/components/ui/button';

import { isValidUuid } from '@/utils/auth';

import type { IUserState } from '@/types/store';

interface AboutClientProps {
  initialLocale: AboutLocale;
  initialTeam: IAboutTeamPayload;
}

const LOCALE_OPTIONS: Array<{ code: AboutLocale; label: string }> = [
  { code: 'vi', label: 'VI' },
  { code: 'en', label: 'EN' },
  { code: 'ja', label: 'JA' },
];

const SECTION_IDS = [
  'overview',
  'tech-lead',
  'squad',
  'case-studies',
  'services',
  'outsource-brief',
] as const;

type SectionId = (typeof SECTION_IDS)[number];

const HERO_STICKY_OFFSET = 152;
const LAYER_PROGRESS: readonly [number, number, number] = [0, 0.5, 1];
const DESKTOP_BEAT_SCROLL_PROGRESS: readonly [number, number, number] = [
  0.2, 0.54, 1,
];
const COMPACT_LAYER_PROGRESS: readonly [number, number, number] = [
  0.08, 0.5, 1,
];

function computeHeroRunwayTravel(
  heroEl: HTMLElement,
  stageEl: HTMLElement | null,
): number {
  const heroHeight = heroEl.getBoundingClientRect().height;
  const stageHeight = stageEl
    ? stageEl.getBoundingClientRect().height
    : Math.min(window.innerHeight - HERO_STICKY_OFFSET, 680);
  return Math.max(1, heroHeight - stageHeight);
}

function MemberAvatar({
  src,
  initials,
  size = 'md',
  isLead = false,
}: {
  src?: string;
  initials: string;
  size?: 'md' | 'lg';
  isLead?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeClass =
    size === 'lg' ? 'about-avatar about-avatar--lg' : 'about-avatar';

  return (
    <div
      className={`${sizeClass} ${isLead ? 'about-avatar--lead' : ''}`}
      aria-hidden="true"
    >
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="about-avatar__initials">{initials}</span>
      )}
    </div>
  );
}

export default function AboutClient({
  initialLocale,
  initialTeam,
}: AboutClientProps) {
  const { i18n } = useTranslation();
  const userId = useSelector((state: IUserState) => state.user.userId);
  const storeUsername = useSelector((state: IUserState) => state.user.username);
  const [cookies, setCookie] = useCookies([
    'userId',
    'username',
    'isLoggedIn',
    'accessToken',
    'ssoToken',
    'locale',
  ]);

  const [mounted, setMounted] = useState(false);
  const [locale, setLocale] = useState<AboutLocale>(initialLocale);
  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [activeLayer, setActiveLayer] = useState<number>(0);
  const [briefCategory, setBriefCategory] =
    useState<ProjectCategoryId>('enterprise_erp');
  const [selectedExpIdx, setSelectedExpIdx] = useState(0);

  const pageRef = useRef<HTMLElement | null>(null);
  const heroRunwayRef = useRef<HTMLDivElement | null>(null);
  const stage3dRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const heroScrollRef = useRef<number>(0);
  const activeLayerRef = useRef<number>(0);
  const pointerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const reducedMotionRef = useRef<boolean>(false);
  const programmaticScrollRef = useRef<{
    targetScrollY: number;
    targetLayer: number;
    expiresAt: number;
  } | null>(null);
  const expTabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setMounted(true);
  }, []);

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

  const handleLocaleChange = useCallback(
    (next: AboutLocale) => {
      setLocale(next);
      setCookie('locale', next, { path: '/', maxAge: 365 * 24 * 60 * 60 });
      if (i18n.language !== next) {
        void i18n.changeLanguage(next);
      }
      if (typeof document !== 'undefined') {
        document.documentElement.lang = next;
      }
    },
    [i18n, setCookie],
  );

  const handleCycleLocale = useCallback(() => {
    const idx = LOCALE_OPTIONS.findIndex((o) => o.code === locale);
    const next = LOCALE_OPTIONS[(idx + 1) % LOCALE_OPTIONS.length].code;
    handleLocaleChange(next);
  }, [locale, handleLocaleChange]);

  // Hardware-accelerated scroll choreography for Hero 3D runway & top progress hairline
  useEffect(() => {
    let raf = 0;
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = motionMq.matches;

    const syncScroll = () => {
      raf = 0;
      reducedMotionRef.current = motionMq.matches;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pageProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${pageProgress.toFixed(4)})`;
      }

      const heroEl = heroRunwayRef.current;
      const stageEl = stage3dRef.current;
      if (heroEl && stageEl) {
        if (reducedMotionRef.current) {
          programmaticScrollRef.current = null;
          const staticP = LAYER_PROGRESS[activeLayerRef.current] ?? 0;
          heroScrollRef.current = staticP;
          stageEl.style.setProperty('--hero-p', staticP.toFixed(4));
          return;
        }

        if (!window.matchMedia('(min-width: 1024px)').matches) {
          programmaticScrollRef.current = null;
          const compactP =
            COMPACT_LAYER_PROGRESS[activeLayerRef.current] ??
            COMPACT_LAYER_PROGRESS[0];
          heroScrollRef.current = compactP;
          stageEl.style.setProperty('--hero-p', compactP.toFixed(4));
          return;
        }

        const rect = heroEl.getBoundingClientRect();
        const travel = computeHeroRunwayTravel(heroEl, stageEl);
        const raw = (HERO_STICKY_OFFSET - rect.top) / travel;
        const heroP = Math.min(1, Math.max(0, raw));
        heroScrollRef.current = heroP;
        stageEl.style.setProperty('--hero-p', heroP.toFixed(4));

        const progScroll = programmaticScrollRef.current;
        if (progScroll) {
          const arrived =
            Math.abs(window.scrollY - progScroll.targetScrollY) <= 4 ||
            performance.now() >= progScroll.expiresAt;
          if (arrived) {
            programmaticScrollRef.current = null;
          } else {
            if (progScroll.targetLayer !== activeLayerRef.current) {
              activeLayerRef.current = progScroll.targetLayer;
              setActiveLayer(progScroll.targetLayer);
            }
            return;
          }
        }

        const nextLayer = heroP < 0.34 ? 0 : heroP < 0.68 ? 1 : 2;
        if (nextLayer !== activeLayerRef.current) {
          activeLayerRef.current = nextLayer;
          setActiveLayer(nextLayer);
        }
      }
    };

    const onScroll = () => {
      if (!raf) {
        raf = window.requestAnimationFrame(syncScroll);
      }
    };

    const onUserScrollIntent = () => {
      programmaticScrollRef.current = null;
    };

    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
      if (e.matches) {
        programmaticScrollRef.current = null;
      }
      onScroll();
    };

    syncScroll();
    motionMq.addEventListener?.('change', onMotionChange);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    window.addEventListener('wheel', onUserScrollIntent, { passive: true });
    window.addEventListener('touchstart', onUserScrollIntent, {
      passive: true,
    });

    return () => {
      motionMq.removeEventListener?.('change', onMotionChange);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      window.removeEventListener('wheel', onUserScrollIntent);
      window.removeEventListener('touchstart', onUserScrollIntent);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Track active section in floating Liquid Glass dock
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = SECTION_IDS.map((id) =>
      document.getElementById(id),
    ).filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const intersectingMap = new Map<SectionId, IntersectionObserverEntry>();

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.id as SectionId;
          if (entry.isIntersecting) {
            intersectingMap.set(id, entry);
          } else {
            intersectingMap.delete(id);
          }
        }

        if (intersectingMap.size === 0) return;

        const vh = window.innerHeight || 800;
        const bandTop = vh * 0.22;
        const bandBottom = vh * 0.45;

        const ranked = Array.from(intersectingMap.entries())
          .map(([id, entry]) => {
            const rect = entry.target.getBoundingClientRect();
            const liveVisibleHeight = Math.max(
              0,
              Math.min(rect.bottom, bandBottom) - Math.max(rect.top, bandTop),
            );
            return {
              id,
              visibleHeight:
                liveVisibleHeight > 0
                  ? liveVisibleHeight
                  : entry.intersectionRect.height,
              distanceToBandTop: Math.abs(rect.top - bandTop),
            };
          })
          .sort((a, b) => {
            const heightDiff = b.visibleHeight - a.visibleHeight;
            if (Math.abs(heightDiff) > 12) {
              return heightDiff;
            }
            return a.distanceToBandTop - b.distanceToBandTop;
          });

        if (ranked[0]?.id) {
          setActiveSection(ranked[0].id);
        }
      },
      {
        rootMargin: '-22% 0px -55% 0px',
        threshold: [0, 0.05, 0.25],
      },
    );

    elements.forEach((el) => obs.observe(el));
    return () => {
      intersectingMap.clear();
      obs.disconnect();
    };
  }, []);

  const handleHeroPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || reducedMotionRef.current) return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    pointerRef.current = { x: nx, y: ny };
    stage3dRef.current?.style.setProperty('--px', nx.toFixed(3));
    stage3dRef.current?.style.setProperty('--py', ny.toFixed(3));
  };

  const handleHeroPointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
    stage3dRef.current?.style.setProperty('--px', '0');
    stage3dRef.current?.style.setProperty('--py', '0');
  };

  const selectHeroLayer = useCallback((index: number) => {
    const clampedIndex = Math.max(
      0,
      Math.min(LAYER_PROGRESS.length - 1, index),
    );
    const heroEl = heroRunwayRef.current;
    const stageEl = stage3dRef.current;
    const isReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reducedMotionRef.current = isReducedMotion;
    const isDesktop =
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px)').matches;

    activeLayerRef.current = clampedIndex;
    setActiveLayer(clampedIndex);

    if (isReducedMotion) {
      programmaticScrollRef.current = null;
      const staticP = LAYER_PROGRESS[clampedIndex];
      heroScrollRef.current = staticP;
      stageEl?.style.setProperty('--hero-p', staticP.toFixed(4));
      return;
    }

    if (!isDesktop || !heroEl) {
      programmaticScrollRef.current = null;
      const compactP = COMPACT_LAYER_PROGRESS[clampedIndex];
      heroScrollRef.current = compactP;
      stageEl?.style.setProperty('--hero-p', compactP.toFixed(4));
      return;
    }

    const targetP = DESKTOP_BEAT_SCROLL_PROGRESS[clampedIndex];
    const rect = heroEl.getBoundingClientRect();
    const heroDocTop = window.scrollY + rect.top;
    const travel = computeHeroRunwayTravel(heroEl, stageEl);
    const maxScroll = Math.max(
      0,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    const targetScrollY = Math.min(
      maxScroll,
      Math.max(
        0,
        Math.round(heroDocTop - HERO_STICKY_OFFSET + targetP * travel),
      ),
    );

    if (Math.abs(window.scrollY - targetScrollY) <= 2) {
      programmaticScrollRef.current = null;
      heroScrollRef.current = targetP;
      stageEl?.style.setProperty('--hero-p', targetP.toFixed(4));
      return;
    }

    programmaticScrollRef.current = {
      targetScrollY,
      targetLayer: clampedIndex,
      expiresAt: performance.now() + 900,
    };
    window.scrollTo({ top: targetScrollY, behavior: 'smooth' });
  }, []);

  const handleScrollCueClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      const isDesktop = window.matchMedia('(min-width: 1024px)').matches;
      const isReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      reducedMotionRef.current = isReducedMotion;

      if (isDesktop && !isReducedMotion && heroRunwayRef.current) {
        event.preventDefault();
        selectHeroLayer(1);
        return;
      }

      const target = isDesktop
        ? document.getElementById('hero-scroll-beats') ||
          document.getElementById('hero-3d-stage')
        : document.getElementById('hero-3d-stage');
      if (!target) return;
      event.preventDefault();
      target.scrollIntoView({
        behavior: isReducedMotion ? 'auto' : 'smooth',
        block: isDesktop ? 'center' : 'start',
      });
    },
    [selectHeroLayer],
  );

  const handleSelectService = (categoryId: ProjectCategoryId) => {
    setBriefCategory(categoryId);
    const el = document.getElementById('outsource-brief');
    if (el) {
      const isReducedMotion = window.matchMedia(
        '(prefers-reduced-motion: reduce)',
      ).matches;
      el.scrollIntoView({
        behavior: isReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  const copy = ABOUT_COPY[locale];

  const handleExpTabKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, currentIdx: number) => {
      const total = copy.leadSection.experiences.length;
      if (total <= 1) return;

      let nextIdx: number | null = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
        nextIdx = (currentIdx + 1) % total;
      } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        nextIdx = (currentIdx - 1 + total) % total;
      } else if (event.key === 'Home') {
        nextIdx = 0;
      } else if (event.key === 'End') {
        nextIdx = total - 1;
      }

      if (nextIdx === null) return;
      event.preventDefault();
      setSelectedExpIdx(nextIdx);
      expTabRefs.current[nextIdx]?.focus();
    },
    [copy.leadSection.experiences.length],
  );

  const hasAuthSession =
    mounted && Boolean(cookies.accessToken || cookies.ssoToken);
  const rawUserId = hasAuthSession ? cookies.userId || userId : null;
  const resolvedUserId =
    rawUserId !== null &&
    rawUserId !== undefined &&
    isValidUuid(String(rawUserId))
      ? String(rawUserId)
      : null;
  const resolvedUsername =
    hasAuthSession && resolvedUserId
      ? (cookies.username as string | undefined) || storeUsername || undefined
      : undefined;
  const isAuthenticated = hasAuthSession;

  const memberMap: Record<
    'lead' | 'phuoc' | 'nguyen',
    ISanitizedMemberProfile | null
  > = useMemo(
    () => ({
      lead: initialTeam.lead,
      phuoc: initialTeam.phuoc,
      nguyen: initialTeam.nguyen,
    }),
    [initialTeam],
  );

  // Merge live Lead CV tech stack if available from API, localized for VI/EN/JA
  const rawLeadTechGroups =
    initialTeam.lead && initialTeam.lead.techStackGroups.length >= 3
      ? initialTeam.lead.techStackGroups
      : copy.leadSection.techGroups;
  const leadTechGroups = useMemo(
    () => localizeTechGroups(rawLeadTechGroups, locale),
    [rawLeadTechGroups, locale],
  );

  const leadQuote = initialTeam.lead?.quote?.quote
    ? {
        quote: initialTeam.lead.quote.quote,
        author: initialTeam.lead.quote.author || copy.leadSection.quoteAuthor,
        role:
          locale === 'en' && initialTeam.lead.quote.role
            ? initialTeam.lead.quote.role
            : copy.leadSection.quoteRole,
      }
    : {
        quote: copy.leadSection.quoteText,
        author: copy.leadSection.quoteAuthor,
        role: copy.leadSection.quoteRole,
      };

  const featuredBlogSlug = initialTeam.lead?.featuredPost?.slug;

  const navItems: Array<{ id: SectionId; label: string }> = [
    { id: 'overview', label: copy.nav.overview },
    { id: 'tech-lead', label: copy.nav.lead },
    { id: 'squad', label: copy.nav.squad },
    { id: 'case-studies', label: copy.nav.work },
    { id: 'services', label: copy.nav.services },
    { id: 'outsource-brief', label: copy.nav.brief },
  ];

  const activeExperience =
    copy.leadSection.experiences[selectedExpIdx] ||
    copy.leadSection.experiences[0];

  const pillarIcons = [Cpu, Layers, Globe, Shield];

  return (
    <main
      ref={pageRef}
      className={`about-canvas ${isAuthenticated ? 'about-canvas--authenticated' : ''}`}
    >
      {/* Functional Layer ONLY: Apple HIG Liquid Glass Floating Section Dock */}
      <div className="about-glass-dock-wrap">
        <div className="about-glass-dock">
          <div
            ref={progressBarRef}
            aria-hidden="true"
            className="about-glass-dock__progress"
          />
          <nav
            aria-label={copy.nav.ariaLabel}
            className="about-glass-dock__nav"
          >
            {navItems.map((item) => {
              const isCurrent = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isCurrent ? 'location' : undefined}
                  className={`about-glass-dock__link ${isCurrent ? 'about-glass-dock__link--active' : ''}`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          <div className="about-glass-dock__actions">
            <button
              type="button"
              onClick={handleCycleLocale}
              aria-label={copy.nav.localeCycleAriaLabel}
              className="about-locale-cycle"
            >
              {locale.toUpperCase()}
            </button>

            <div
              className="about-locale-switch"
              role="group"
              aria-label={copy.nav.localeGroupAriaLabel}
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  aria-pressed={locale === opt.code}
                  onClick={() => handleLocaleChange(opt.code)}
                  className={`about-locale-switch__btn ${locale === opt.code ? 'about-locale-switch__btn--active' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <a
              href="#outsource-brief"
              aria-label={copy.nav.primaryCta}
              className="about-glass-dock__cta"
            >
              <span className="about-glass-dock__cta-label">
                {copy.nav.primaryCta}
              </span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>

      {/* =====================================================================
          CHAPTER 1: 3D SPATIAL SCROLL HERO RUNWAY
         ===================================================================== */}
      <section id="overview" className="about-hero-section">
        <div className="about-hero-mesh" aria-hidden="true" />
        <div className="about-shell">
          <div ref={heroRunwayRef} className="about-hero-grid">
            {/* Hero Copy + Scroll-Choreographed 3-Layer Engineering Beats */}
            <div className="about-hero-copy-col">
              <div className="about-hero-copy">
                <div className="about-status-pill">
                  <span className="about-status-dot" aria-hidden="true" />
                  <span>{copy.hero.statusBadge}</span>
                </div>

                <h1 className="about-hero-title">
                  <span className="block">{copy.hero.headlineLine1}</span>
                  <span className="about-hero-title__accent block">
                    {copy.hero.headlineAccent}
                  </span>
                  <span className="block">{copy.hero.headlineLine2}</span>
                </h1>

                <p className="about-hero-subtitle">{copy.hero.subtitle}</p>

                <div className="about-hero-ctas">
                  <a
                    href="#outsource-brief"
                    className="about-btn about-btn--primary about-btn--lg"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>{copy.hero.ctaPrimary}</span>
                  </a>
                  <Link
                    href={`/${TEAM_USERNAMES.lead}`}
                    className="about-btn about-btn--secondary about-btn--lg"
                  >
                    <span>{copy.hero.ctaSecondary}</span>
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </div>

                <a
                  href="#hero-3d-stage"
                  onClick={handleScrollCueClick}
                  className="about-scroll-cue"
                >
                  <ArrowDown className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.hero.scrollHint}</span>
                </a>
              </div>

              {/* Desktop Scroll-Linked Story Beats (drives pinned 3D stage on right) */}
              <div
                id="hero-scroll-beats"
                role="group"
                className="about-scroll-beats"
                aria-label={copy.hero.scrollDepthLabel}
              >
                {copy.hero.stageLayers.map((layer, index) => {
                  const isFocused = activeLayer === index;
                  return (
                    <button
                      key={layer.index}
                      type="button"
                      aria-pressed={isFocused}
                      onClick={() => selectHeroLayer(index)}
                      className={`about-scroll-beat ${isFocused ? 'about-scroll-beat--active' : ''}`}
                    >
                      <div className="about-scroll-beat__top">
                        <span className="about-scroll-beat__idx about-tabular">
                          {layer.index} / 03
                        </span>
                        <span className="about-scroll-beat__owner">
                          {layer.owner}
                        </span>
                      </div>
                      <div className="about-scroll-beat__title">
                        {layer.name}
                      </div>
                      <p className="about-scroll-beat__desc">{layer.beat}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sticky Interactive 3D Spatial Architecture Stage */}
            <div id="hero-3d-stage" className="about-stage3d-sticky">
              <div
                ref={stage3dRef}
                onPointerMove={handleHeroPointerMove}
                onPointerLeave={handleHeroPointerLeave}
                className="about-stage3d"
              >
                <div className="about-stage3d__header">
                  <span className="about-stage3d__badge">
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.hero.stageBadge}</span>
                  </span>
                  <span className="about-stage3d__coords about-tabular">
                    {copy.hero.scrollDepthLabel} · 0{activeLayer + 1}/03
                  </span>
                </div>

                <div className="about-stage3d__canvas-wrap">
                  <SpatialHeroCanvas
                    scrollProgressRef={heroScrollRef}
                    pointerRef={pointerRef}
                    activeLayerRef={activeLayerRef}
                    activeLayer={activeLayer}
                    beaconLabels={copy.hero.canvasBeacons}
                    className="about-stage3d__canvas"
                  />
                </div>

                {/* Mobile & Tablet (< 1024px) Interactive Layer Selector */}
                <div className="about-stage3d__mobile-controls">
                  <div
                    className="about-stage3d__switcher"
                    role="group"
                    aria-label={copy.hero.scrollDepthLabel}
                  >
                    {copy.hero.stageLayers.map((layer, index) => {
                      const isFocused = activeLayer === index;
                      return (
                        <button
                          key={layer.index}
                          type="button"
                          aria-pressed={isFocused}
                          aria-label={`${layer.index} / 03 — ${layer.name}`}
                          onClick={() => selectHeroLayer(index)}
                          className={`about-stage3d__switch-btn ${isFocused ? 'about-stage3d__switch-btn--active' : ''}`}
                        >
                          <span className="about-tabular">
                            {layer.index} / 03
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {copy.hero.stageLayers[activeLayer] && (
                    <p
                      className="about-stage3d__mobile-beat"
                      aria-live="polite"
                    >
                      {copy.hero.stageLayers[activeLayer].beat}
                    </p>
                  )}
                </div>

                {/* Scroll-scrubbed CSS 3D Isometric Layers */}
                <div className="about-stack3d-viewport">
                  <div
                    className="about-stack3d"
                    role="group"
                    aria-label={copy.hero.stackAriaLabel}
                  >
                    {copy.hero.stageLayers.map((layer, index) => {
                      const isFocused = activeLayer === index;
                      return (
                        <button
                          key={layer.index}
                          type="button"
                          aria-pressed={isFocused}
                          onClick={() => selectHeroLayer(index)}
                          className={`about-layer3d about-layer3d--${index + 1} ${isFocused ? 'about-layer3d--active' : ''}`}
                        >
                          <span className="about-layer3d__top">
                            <span className="about-layer3d__index">
                              {layer.index}
                            </span>
                            <span className="about-layer3d__owner">
                              {layer.owner}
                            </span>
                          </span>
                          <span className="about-layer3d__name">
                            {layer.name}
                          </span>
                          <span className="about-layer3d__tech">
                            {layer.tech}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Credibility Telemetry Strip */}
          <ScrollReveal3D depth="subtle" className="about-stats-strip">
            {copy.hero.stats.map((stat) => (
              <div key={stat.label} className="about-stat-card">
                <div className="about-stat-card__value about-tabular">
                  {stat.value}
                </div>
                <div className="about-stat-card__label">{stat.label}</div>
                <p className="about-stat-card__detail">{stat.detail}</p>
              </div>
            ))}
          </ScrollReveal3D>
        </div>
      </section>

      {/* =====================================================================
          CHAPTER 2: TECHNICAL LEAD SPOTLIGHT — LƯƠNG MINH HIẾU
         ===================================================================== */}
      <section id="tech-lead" className="about-section">
        <div className="about-shell">
          <ScrollReveal3D depth="medium">
            <div className="about-section-head">
              <span className="about-eyebrow-pill about-eyebrow-pill--accent">
                <Award className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.leadSection.eyebrow}</span>
              </span>
              <h2 className="about-section-title">{copy.leadSection.title}</h2>
              <p className="about-section-subtitle">
                {copy.leadSection.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          {/* Lead Identity & Credentials Banner */}
          <ScrollReveal3D depth="medium">
            <TiltCard3D maxTilt={3.5} className="about-lead-dossier">
              <div className="about-lead-dossier__main">
                <MemberAvatar
                  src={memberMap.lead?.avatarUrl}
                  initials="LH"
                  size="lg"
                  isLead
                />
                <div className="about-lead-dossier__info">
                  <div className="about-lead-dossier__badges">
                    <span className="about-role-badge about-role-badge--lead">
                      {copy.leadSection.badge}
                    </span>
                    <span className="about-meta-chip">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.leadSection.locationLabel}</span>
                    </span>
                  </div>
                  <h3 className="about-lead-dossier__name">
                    {locale === 'vi' ? 'Lương Minh Hiếu' : 'Luong Minh Hieu'}{' '}
                    <span className="about-lead-dossier__handle">
                      @{TEAM_USERNAMES.lead}
                    </span>
                  </h3>
                  <div className="about-lead-dossier__creds">
                    <div className="about-cred-inline">
                      <GraduationCap
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>
                        <strong>{copy.leadSection.degreeTitle}</strong> ·{' '}
                        {copy.leadSection.degreeOrg}
                      </span>
                    </div>
                    <div className="about-cred-inline">
                      <Languages
                        className="h-4 w-4 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{copy.leadSection.languagesLabel}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="about-lead-dossier__actions">
                <Link
                  href={`/${TEAM_USERNAMES.lead}`}
                  className="about-btn about-btn--primary"
                >
                  <span>{copy.leadSection.viewCvCta}</span>
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                {memberMap.lead?.githubUrl && (
                  <a
                    href={memberMap.lead.githubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="about-btn about-btn--secondary"
                  >
                    <span>GitHub</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
                {memberMap.lead?.linkedinUrl && (
                  <a
                    href={memberMap.lead.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="about-btn about-btn--secondary"
                  >
                    <span>LinkedIn</span>
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                )}
              </div>
            </TiltCard3D>
          </ScrollReveal3D>

          {/* Apple Bento 12-Col Grid from Lead CV Highlights */}
          <ScrollReveal3D depth="medium" className="about-bento-grid">
            {copy.leadSection.pillars.map((pillar, idx) => {
              const Icon = pillarIcons[idx % pillarIcons.length];
              return (
                <article
                  key={pillar.title}
                  className={`about-bento-tile about-bento-tile--${pillar.size} about-bento-tile--${pillar.tone}`}
                >
                  <div className="about-bento-tile__top">
                    <span className="about-bento-tile__icon">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="about-bento-tile__badge">
                      {pillar.badge}
                    </span>
                  </div>
                  <div className="about-bento-tile__eyebrow">
                    {pillar.eyebrow}
                  </div>
                  <div className="about-bento-tile__metric about-tabular">
                    {pillar.metric}
                  </div>
                  <h3 className="about-bento-tile__title">{pillar.title}</h3>
                  <p className="about-bento-tile__desc">{pillar.description}</p>
                </article>
              );
            })}
          </ScrollReveal3D>

          {/* Interactive Career Track Selector */}
          <ScrollReveal3D depth="medium" className="about-subsection">
            <div className="about-subsection-head">
              <h3 className="about-subsection-title">
                {copy.leadSection.timelineHeading}
              </h3>
              <p className="about-subsection-sub">
                {copy.leadSection.timelineSubheading}
              </p>
            </div>

            <div className="about-exp-shell">
              <div
                className="about-exp-tabs"
                role="tablist"
                aria-label={copy.leadSection.timelineHeading}
              >
                {copy.leadSection.experiences.map((exp, idx) => {
                  const active = idx === selectedExpIdx;
                  return (
                    <button
                      key={exp.id}
                      ref={(el) => {
                        expTabRefs.current[idx] = el;
                      }}
                      id={`about-exp-tab-${exp.id}`}
                      type="button"
                      role="tab"
                      tabIndex={active ? 0 : -1}
                      aria-selected={active}
                      aria-controls={`about-exp-panel-${exp.id}`}
                      onClick={() => setSelectedExpIdx(idx)}
                      onKeyDown={(event) => handleExpTabKeyDown(event, idx)}
                      className={`about-exp-tab ${active ? 'about-exp-tab--active' : ''}`}
                    >
                      <span className="about-exp-tab__company">
                        {exp.company}
                      </span>
                      <span className="about-exp-tab__period about-tabular">
                        {exp.period}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeExperience && (
                <div
                  id={`about-exp-panel-${activeExperience.id}`}
                  role="tabpanel"
                  aria-labelledby={`about-exp-tab-${activeExperience.id}`}
                  className="about-surface-card about-surface-card--elevated about-exp-panel"
                >
                  <div className="about-exp-panel__header">
                    <div>
                      <h4 className="about-exp-panel__role">
                        {activeExperience.role} ·{' '}
                        <span className="about-exp-panel__company">
                          {activeExperience.company}
                        </span>
                      </h4>
                      <p className="about-exp-panel__meta">
                        {activeExperience.period} · {activeExperience.location}
                      </p>
                    </div>
                  </div>
                  <p className="about-exp-panel__desc">
                    {activeExperience.description}
                  </p>
                  <ul className="about-exp-highlights">
                    {activeExperience.highlights.map((bullet) => (
                      <li key={bullet} className="about-exp-highlights__item">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--about-accent-cafe)]"
                          aria-hidden="true"
                        />
                        <span>{bullet}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </ScrollReveal3D>

          {/* 6-Domain Production Spec Matrix */}
          <ScrollReveal3D depth="medium" className="about-subsection">
            <div className="about-subsection-head">
              <h3 className="about-subsection-title">
                {copy.leadSection.specHeading}
              </h3>
              <p className="about-subsection-sub">
                {copy.leadSection.specSubheading}
              </p>
            </div>

            <div className="about-spec-grid">
              {leadTechGroups.map((group) => (
                <div
                  key={group.id}
                  className="about-surface-card about-spec-card"
                >
                  <h4 className="about-spec-card__title">{group.category}</h4>
                  {group.summary && (
                    <p className="about-spec-card__summary">{group.summary}</p>
                  )}
                  <ul className="about-spec-list">
                    {group.items.map((item) => (
                      <li key={item.name} className="about-spec-row">
                        <span className="about-spec-row__name">
                          {item.name}
                          {item.note && (
                            <span className="about-spec-row__note">
                              {' '}
                              · {item.note}
                            </span>
                          )}
                        </span>
                        <span
                          className={`about-tier-badge about-tier-badge--${item.tier}`}
                        >
                          {copy.leadSection.tierLabels[item.tier]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </ScrollReveal3D>

          {/* Engineering Manifesto Quote */}
          <ScrollReveal3D depth="subtle" className="about-quote-band">
            <span className="about-quote-band__eyebrow">
              {copy.leadSection.quoteEyebrow}
            </span>
            <blockquote className="about-quote-band__text">
              &ldquo;{leadQuote.quote}&rdquo;
            </blockquote>
            <div className="about-quote-band__cite">
              <strong>{leadQuote.author}</strong> — {leadQuote.role}
            </div>
          </ScrollReveal3D>
        </div>
      </section>

      {/* =====================================================================
          CHAPTER 3: THE 3-ENGINEER SQUAD (HIẾU · PHƯỚC · NGUYÊN)
         ===================================================================== */}
      <section id="squad" className="about-section about-section--tinted">
        <div className="about-shell">
          <ScrollReveal3D depth="medium">
            <div className="about-section-head">
              <span className="about-eyebrow-pill">
                <span>{copy.squadSection.eyebrow}</span>
              </span>
              <h2 className="about-section-title">{copy.squadSection.title}</h2>
              <p className="about-section-subtitle">
                {copy.squadSection.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          <div className="about-squad-grid">
            {copy.squadSection.members.map((member, idx) => {
              const live = memberMap[member.key];
              const useLiveCustom = Boolean(
                live?.isCustomized && !member.isLead,
              );
              const displayedHeadline =
                useLiveCustom && live?.headline
                  ? live.headline
                  : member.roleTitle;
              const displayedBio =
                useLiveCustom && live?.bio ? live.bio : member.summary;
              const displayedSkills =
                live?.isCustomized && live.skills.length > 0
                  ? live.skills.slice(0, 6)
                  : member.defaultSkills;

              return (
                <ScrollReveal3D
                  key={member.username}
                  depth="deep"
                  delayIndex={idx}
                >
                  <TiltCard3D
                    maxTilt={5.5}
                    className={`about-member-card ${member.isLead ? 'about-member-card--lead' : ''}`}
                  >
                    <div className="about-member-card__head">
                      <MemberAvatar
                        src={live?.avatarUrl}
                        initials={member.initials}
                        isLead={member.isLead}
                      />
                      <div className="min-w-0 flex-1">
                        <span
                          className={`about-role-badge ${member.isLead ? 'about-role-badge--lead' : ''}`}
                        >
                          {member.badge}
                        </span>
                        <h3 className="about-member-card__name">
                          {member.displayName}
                        </h3>
                        <p className="about-member-card__handle">
                          @{member.username}
                        </p>
                      </div>
                    </div>

                    <p className="about-member-card__role">
                      {displayedHeadline}
                    </p>
                    <p className="about-member-card__bio">{displayedBio}</p>

                    <ul className="about-member-strengths">
                      {member.strengths.map((str) => (
                        <li key={str} className="about-member-strengths__item">
                          <CheckCircle2
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--about-accent-code)]"
                            aria-hidden="true"
                          />
                          <span>{str}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="about-tag-wrap about-member-card__skills">
                      {displayedSkills.map((skill) => (
                        <span key={skill} className="about-spec-chip">
                          {skill}
                        </span>
                      ))}
                    </div>

                    <div className="about-member-card__footer">
                      <span className="about-member-card__sync">
                        {live?.isCustomized
                          ? copy.squadSection.liveCvSyncedBadge
                          : copy.squadSection.squadBuiltBadge}
                      </span>
                      <Link
                        href={`/${encodeURIComponent(member.username)}`}
                        className="about-member-card__link"
                      >
                        <span>{copy.squadSection.viewProfile}</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </TiltCard3D>
                </ScrollReveal3D>
              );
            })}
          </div>

          {/* 3-Step Pod Workflow */}
          <ScrollReveal3D depth="medium" className="about-subsection">
            <h3 className="about-subsection-title">
              {copy.squadSection.workflowHeading}
            </h3>
            <div className="about-workflow-grid">
              {copy.squadSection.workflowSteps.map((step) => (
                <div
                  key={step.step}
                  className="about-surface-card about-workflow-card"
                >
                  <div className="about-workflow-card__top">
                    <span className="about-workflow-card__step about-tabular">
                      {step.step}
                    </span>
                    <span className="about-workflow-card__owner">
                      {step.owner}
                    </span>
                  </div>
                  <h4 className="about-workflow-card__title">{step.title}</h4>
                  <p className="about-workflow-card__detail">{step.detail}</p>
                </div>
              ))}
            </div>
          </ScrollReveal3D>
        </div>
      </section>

      {/* =====================================================================
          CHAPTER 4: BATTLE-TESTED CASE STUDIES (3D DEPTH SHOWCASE)
         ===================================================================== */}
      <section id="case-studies" className="about-section">
        <div className="about-shell">
          <ScrollReveal3D depth="medium">
            <div className="about-section-head">
              <span className="about-eyebrow-pill">
                <span>{copy.workSection.eyebrow}</span>
              </span>
              <h2 className="about-section-title">{copy.workSection.title}</h2>
              <p className="about-section-subtitle">
                {copy.workSection.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          <div className="about-cases-stack">
            {copy.workSection.caseStudies.map((cs, idx) => {
              const articleHref =
                cs.id === 'cs-cnc' && featuredBlogSlug
                  ? `/blogs/${encodeURIComponent(featuredBlogSlug)}`
                  : cs.liveHref;
              return (
                <ScrollReveal3D key={cs.id} depth="deep" delayIndex={idx % 2}>
                  <article className="about-surface-card about-surface-card--elevated about-case-card">
                    <div className="about-case-card__header">
                      <div>
                        <span className="about-case-card__eyebrow">
                          {cs.eyebrow}
                        </span>
                        <h3 className="about-case-card__title">{cs.title}</h3>
                        <p className="about-case-card__subtitle">
                          {cs.subtitle}
                        </p>
                      </div>
                      <div className="about-case-card__meta">
                        <span className="about-meta-chip about-tabular">
                          {cs.period}
                        </span>
                        <span className="about-case-card__role">{cs.role}</span>
                      </div>
                    </div>

                    <div className="about-case-metrics">
                      {cs.metrics.map((metric) => (
                        <div key={metric.label} className="about-case-metric">
                          <span className="about-case-metric__val about-tabular">
                            {metric.value}
                          </span>
                          <span className="about-case-metric__label">
                            {metric.label}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="about-case-columns">
                      <div className="about-case-col">
                        <div className="about-case-col__label">
                          {copy.workSection.challengeLabel}
                        </div>
                        <p className="about-case-col__body">{cs.challenge}</p>
                      </div>
                      <div className="about-case-col">
                        <div className="about-case-col__label">
                          {copy.workSection.architectureLabel}
                        </div>
                        <p className="about-case-col__body">
                          {cs.architecture}
                        </p>
                      </div>
                      <div className="about-case-col about-case-col--outcome">
                        <div className="about-case-col__label">
                          {copy.workSection.outcomeLabel}
                        </div>
                        <p className="about-case-col__body">{cs.outcome}</p>
                      </div>
                    </div>

                    <div className="about-case-card__footer">
                      <div className="about-tag-wrap">
                        {cs.techStack.map((tech) => (
                          <span key={tech} className="about-spec-chip">
                            {tech}
                          </span>
                        ))}
                      </div>
                      {articleHref && (
                        <Link
                          href={articleHref}
                          className="about-member-card__link shrink-0"
                        >
                          <span>
                            {cs.liveLabel || copy.workSection.readArticleLabel}
                          </span>
                          <ArrowUpRight
                            className="h-4 w-4"
                            aria-hidden="true"
                          />
                        </Link>
                      )}
                    </div>
                  </article>
                </ScrollReveal3D>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          CHAPTER 5: OUTSOURCE SERVICES & ENGAGEMENT MODELS
         ===================================================================== */}
      <section id="services" className="about-section about-section--tinted">
        <div className="about-shell">
          <ScrollReveal3D depth="medium">
            <div className="about-section-head">
              <span className="about-eyebrow-pill about-eyebrow-pill--accent">
                <span>{copy.servicesSection.eyebrow}</span>
              </span>
              <h2 className="about-section-title">
                {copy.servicesSection.title}
              </h2>
              <p className="about-section-subtitle">
                {copy.servicesSection.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          <div className="about-services-grid">
            {copy.servicesSection.services.map((service, idx) => (
              <ScrollReveal3D
                key={service.id}
                depth="medium"
                delayIndex={idx % 2}
              >
                <TiltCard3D maxTilt={4} className="about-service-card">
                  <span className="about-role-badge">{service.tag}</span>
                  <h3 className="about-service-card__title">{service.title}</h3>
                  <p className="about-service-card__pitch">{service.pitch}</p>
                  <ul className="about-member-strengths">
                    {service.deliverables.map((item) => (
                      <li key={item} className="about-member-strengths__item">
                        <CheckCircle2
                          className="mt-0.5 h-4 w-4 shrink-0 text-[var(--about-accent-cafe)]"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="about-service-card__bottom">
                    <div className="about-tag-wrap">
                      {service.stack.map((tech) => (
                        <span key={tech} className="about-spec-chip">
                          {tech}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectService(service.id)}
                      className="about-service-card__action"
                    >
                      <span>{copy.servicesSection.selectForBrief}</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </TiltCard3D>
              </ScrollReveal3D>
            ))}
          </div>

          <ScrollReveal3D depth="medium" className="about-subsection">
            <h3 className="about-subsection-title">
              {copy.servicesSection.modelsHeading}
            </h3>
            <div className="about-models-grid">
              {copy.servicesSection.models.map((model) => (
                <div
                  key={model.id}
                  className="about-surface-card about-model-card"
                >
                  <span className="about-model-card__tag">{model.tag}</span>
                  <h4 className="about-model-card__name">{model.name}</h4>
                  <p className="about-model-card__fit">{model.fitFor}</p>
                  <ul className="about-member-strengths">
                    {model.highlights.map((hl) => (
                      <li key={hl} className="about-member-strengths__item">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--about-signal-green)]"
                          aria-hidden="true"
                        />
                        <span>{hl}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </ScrollReveal3D>
        </div>
      </section>

      {/* =====================================================================
          CHAPTER 6: GENERATIVE INTERACTIVE OUTSOURCE BRIEF BUILDER
         ===================================================================== */}
      <section id="outsource-brief" className="about-section">
        <div className="about-shell">
          <ScrollReveal3D depth="medium">
            <div className="about-section-head">
              <span className="about-eyebrow-pill about-eyebrow-pill--accent">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{copy.briefSection.eyebrow}</span>
              </span>
              <h2 className="about-section-title">{copy.briefSection.title}</h2>
              <p className="about-section-subtitle">
                {copy.briefSection.subtitle}
              </p>
            </div>
          </ScrollReveal3D>

          <ScrollReveal3D depth="medium">
            <OutsourceBriefBuilder
              locale={locale}
              category={briefCategory}
              onCategoryChange={setBriefCategory}
              isAuthenticated={isAuthenticated}
            />
          </ScrollReveal3D>

          {/* Compact Signed-In Convenience Card (Preserved Existing Feature) */}
          {isAuthenticated && resolvedUserId && (
            <div className="about-member-strip">
              <div className="about-member-strip__info">
                <h3 className="about-member-strip__title">
                  {copy.memberBar.title}
                </h3>
                <div className="about-member-strip__meta">
                  <span>
                    {copy.memberBar.userIdLabel}:{' '}
                    <code className="about-member-strip__code">
                      {resolvedUserId}
                    </code>
                  </span>
                  {resolvedUsername && (
                    <span>
                      {copy.memberBar.publicCvLabel}:{' '}
                      <Link
                        href={`/${encodeURIComponent(resolvedUsername)}`}
                        className="font-medium text-[var(--about-accent-code)] hover:underline"
                      >
                        /{resolvedUsername}
                      </Link>
                    </span>
                  )}
                </div>
              </div>
              <div className="about-member-strip__actions">
                <Button
                  asChild
                  size="sm"
                  className="min-h-[44px] gap-1.5 md:min-h-[36px]"
                >
                  <Link href="/cv-studio">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{copy.memberBar.cvStudioCta}</span>
                  </Link>
                </Button>
                {resolvedUsername && (
                  <Button
                    asChild
                    size="sm"
                    variant="outline"
                    className="min-h-[44px] gap-1.5 md:min-h-[36px]"
                  >
                    <Link href={`/${encodeURIComponent(resolvedUsername)}`}>
                      <UserCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{copy.memberBar.myCvCta}</span>
                    </Link>
                  </Button>
                )}
                <Button
                  asChild
                  size="sm"
                  variant="ghost"
                  className="min-h-[44px] md:min-h-[36px]"
                >
                  <Link href="/">{copy.memberBar.backBlogCta}</Link>
                </Button>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
