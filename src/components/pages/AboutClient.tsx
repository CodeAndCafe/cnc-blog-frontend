'use client';

import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Cpu,
  FlaskConical,
  Github,
  Globe,
  Layers,
  Linkedin,
  Sparkles,
  UserCircle2,
} from 'lucide-react';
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
  type StackLayerId,
  type TeamMemberKey,
  getAboutCopy,
  normalizeAboutLocale,
} from '@/lib/about/team-data';
import { cn } from '@/lib/utils';

import ArchitectureExploded3D from '@/components/about/ArchitectureExploded3D';
import OutsourceBriefBuilder from '@/components/about/OutsourceBriefBuilder';
import { ScrollReveal3D } from '@/components/about/ScrollStage3D';
import SpatialHeroCanvas from '@/components/about/SpatialHeroCanvas';
import TechLabs from '@/components/about/TechLabs';

import { isValidUuid } from '@/utils/auth';

import type { IUserState } from '@/types/store';

interface AboutClientProps {
  initialLocale: AboutLocale;
  initialTeam: IAboutTeamPayload;
}

const LOCALE_OPTIONS: ReadonlyArray<{ code: AboutLocale; label: string }> = [
  { code: 'vi', label: 'VI' },
  { code: 'en', label: 'EN' },
  { code: 'ja', label: 'JA' },
];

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

function MemberAvatar({
  src,
  initials,
}: {
  src: string | null;
  initials: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div className="about-avatar" aria-hidden="true">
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
    'accessToken',
    'ssoToken',
    'locale',
  ]);

  const [mounted, setMounted] = useState(false);
  const [locale, setLocale] = useState<AboutLocale>(initialLocale);
  const [activeSection, setActiveSection] = useState<SectionId>('stage');
  const [selectedHeroMember, setSelectedHeroMember] =
    useState<TeamMemberKey | null>(null);
  const [activeLab, setActiveLab] = useState<TeamMemberKey>('phuoc');
  const [selectedLayerId, setSelectedLayerId] =
    useState<StackLayerId>('clients');

  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const stageSectionRef = useRef<HTMLElement | null>(null);
  const heroScrollProgressRef = useRef<number>(0);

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

  // Passive scroll progress bar + hero 3D scroll waypoint ref (zero React setState)
  useEffect(() => {
    let rafId = 0;

    const syncScroll = () => {
      rafId = 0;
      const docEl = document.documentElement;
      const maxScroll = Math.max(1, docEl.scrollHeight - window.innerHeight);
      const pageProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${pageProgress.toFixed(4)})`;
      }

      const stageEl = stageSectionRef.current;
      if (stageEl) {
        const rect = stageEl.getBoundingClientRect();
        const travel = Math.max(240, rect.height * 0.85);
        const raw = Math.min(1, Math.max(0, -rect.top / travel));
        heroScrollProgressRef.current = raw;
      }
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(syncScroll);
      }
    };

    syncScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  // Track active section for floating glass dock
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
          setActiveSection(bestId);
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

  const scrollToSection = useCallback((id: SectionId) => {
    const target = document.getElementById(id);
    if (!target) return;
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;
    target.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'start',
    });
    setActiveSection(id);
  }, []);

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

  const copy = useMemo(() => getAboutCopy(locale), [locale]);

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

  const navItems: ReadonlyArray<{ id: SectionId; label: string }> = [
    { id: 'stage', label: copy.nav.items.stage },
    { id: 'labs', label: copy.nav.items.labs },
    { id: 'architecture', label: copy.nav.items.architecture },
    { id: 'team', label: copy.nav.items.team },
  ];

  return (
    <main
      className={cn(
        'about-canvas',
        isAuthenticated && 'about-canvas--authenticated',
      )}
    >
      {/* Floating Liquid Glass Section Dock */}
      <div className="about-glass-dock-wrap">
        <div className="about-glass-dock">
          <div
            ref={progressBarRef}
            aria-hidden="true"
            className="about-glass-dock__progress"
          />

          <nav
            className="about-glass-dock__nav"
            aria-label={copy.nav.ariaLabel}
          >
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={active ? 'location' : undefined}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.id);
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

          <div className="about-glass-dock__tools">
            {isAuthenticated &&
              (resolvedUsername ? (
                <Link
                  to="/$username"
                  params={{ username: resolvedUsername }}
                  className="about-glass-dock__member-link"
                >
                  <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.nav.memberLinks.myCv}</span>
                </Link>
              ) : (
                <Link to="/cv-studio" className="about-glass-dock__member-link">
                  <UserCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{copy.nav.memberLinks.cvStudio}</span>
                </Link>
              ))}

            <button
              type="button"
              onClick={handleCycleLocale}
              className="about-glass-dock__lang-cycle"
              aria-label={copy.nav.localeGroupAriaLabel}
            >
              <Globe className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{locale.toUpperCase()}</span>
            </button>

            <div
              className="about-glass-dock__lang-group"
              role="group"
              aria-label={copy.nav.localeGroupAriaLabel}
            >
              {LOCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  aria-pressed={locale === opt.code}
                  onClick={() => handleLocaleChange(opt.code)}
                  className={cn(
                    'about-glass-dock__lang-btn',
                    locale === opt.code && 'about-glass-dock__lang-btn--active',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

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
                onClick={() => scrollToSection('labs')}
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

          <TechLabs
            locale={locale}
            activeLab={activeLab}
            onSelectLab={setActiveLab}
            members={copy.team.members}
            teamCv={initialTeam}
            copy={copy.labs}
          />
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

          <ArchitectureExploded3D
            locale={locale}
            layers={copy.architecture.layers}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            members={copy.team.members}
            copy={copy.architecture}
          />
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

          <div className="about-team-grid">
            {copy.team.members.map((member, index) => {
              const liveCv = initialTeam[member.key];
              const isHighlighted = selectedHeroMember === member.key;
              const skills =
                liveCv?.skills && liveCv.skills.length >= 3
                  ? liveCv.skills.slice(0, 6)
                  : member.skills.slice(0, 6);

              return (
                <ScrollReveal3D
                  key={member.key}
                  depth="subtle"
                  delayIndex={index}
                >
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
                        <h3 className="about-member-card__name">
                          {member.fullName}
                        </h3>
                        <span className="about-member-card__handle">
                          @{member.username}
                        </span>
                      </div>
                    </div>

                    <span className="about-member-card__role-badge">
                      {member.roleBadge}
                    </span>

                    <p className="about-member-card__summary">
                      {member.summary}
                    </p>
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
                        <span>{copy.team.openCvLabel}</span>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => handleJumpToLab(member.key)}
                        className="about-btn about-btn--secondary"
                      >
                        <FlaskConical className="h-4 w-4" aria-hidden="true" />
                        <span>{copy.team.openLabLabel}</span>
                      </button>

                      {liveCv?.githubUrl && (
                        <a
                          href={liveCv.githubUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.fullName} ${copy.team.githubLabel}`}
                          title={copy.team.githubLabel}
                          className="about-member-card__social"
                        >
                          <Github className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}

                      {liveCv?.linkedinUrl && (
                        <a
                          href={liveCv.linkedinUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.fullName} ${copy.team.linkedinLabel}`}
                          title={copy.team.linkedinLabel}
                          className="about-member-card__social"
                        >
                          <Linkedin className="h-4 w-4" aria-hidden="true" />
                        </a>
                      )}

                      {liveCv?.websiteUrl && (
                        <a
                          href={liveCv.websiteUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`${member.fullName} ${copy.team.websiteLabel}`}
                          title={copy.team.websiteLabel}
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

          <ScrollReveal3D depth="subtle">
            <OutsourceBriefBuilder
              locale={locale}
              members={copy.team.members}
              isAuthenticated={isAuthenticated}
            />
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
