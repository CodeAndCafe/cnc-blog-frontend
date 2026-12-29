'use client';

import {
  type LucideIcon,
  BookOpen,
  KeyRound,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import mobileAppVi from 'virtual:i18n-mobile-app-vi';

function SpriteIcon({ id, className }: { id: string; className: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href={`/s.svg#${id}`} />
    </svg>
  );
}

import { useTranslation } from '@/lib/i18n/engine';
import { registerRouteResourceBundle } from '@/lib/i18n/loader';
import {
  type IMobileAppRelease,
  type MobileAppLocale,
  FALLBACK_MOBILE_RELEASE,
  formatApkSize,
} from '@/lib/mobile-app/release';
import { normalizeSeoLocale } from '@/lib/seo/site';

import MobilePhonePreview, {
  type PreviewTabId,
} from '@/components/pages/MobilePhonePreview';

let mobileAppViRegistered = false;

export function ensureMobileAppViResources(): void {
  if (typeof window === 'undefined' || mobileAppViRegistered) {
    return;
  }
  mobileAppViRegistered = true;
  registerRouteResourceBundle('vi', { mobileApp: mobileAppVi });
}

// Register immediately at module evaluation time so hydration sees the full
// Vietnamese mobileApp bundle BEFORE React renders (even before initI18n runs).
ensureMobileAppViResources();

export interface MobileAppClientProps {
  initialLocale: MobileAppLocale;
  release: IMobileAppRelease;
}

function truncateDigest(digest: string): string {
  if (digest.length <= 24) return digest;
  return `${digest.slice(0, 14)}...${digest.slice(-12)}`;
}

export default function MobileAppClient({
  initialLocale,
  release,
}: MobileAppClientProps) {
  ensureMobileAppViResources();
  const { t, i18n } = useTranslation();
  const activeLocale = normalizeSeoLocale(
    i18n.resolvedLanguage || i18n.language || initialLocale,
  );
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('chat');
  const [mounted, setMounted] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'link' | 'sha256' | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(
    async (kind: 'link' | 'sha256', value: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = value;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        setCopiedKey(kind);
        if (copyTimerRef.current !== null) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedKey(null);
          copyTimerRef.current = null;
        }, 2200);
      } catch {
        // Ignore clipboard denial gracefully
      }
    },
    [],
  );

  const sizeLabel = formatApkSize(release.sizeBytes);
  const signingLabel = release.signingSchemes.join(' / ');
  const rawChangelog = release.changelog[activeLocale];
  const currentChangelog =
    rawChangelog && rawChangelog.length > 0
      ? rawChangelog
      : FALLBACK_MOBILE_RELEASE.changelog[activeLocale] ||
        (release.changelog.vi?.length
          ? release.changelog.vi
          : FALLBACK_MOBILE_RELEASE.changelog.vi);
  const previousReleaseItems = t('mobileApp.previousReleaseItems', {
    returnObjects: true,
  });
  const previousItemsList = Array.isArray(previousReleaseItems)
    ? previousReleaseItems.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  const features: Array<{
    id: string;
    spriteId?: string;
    icon?: LucideIcon;
    title: string;
    desc: string;
  }> = [
    {
      id: 'liquid-glass',
      spriteId: 'pal',
      title: t('mobileApp.features.liquidGlassTitle'),
      desc: t('mobileApp.features.liquidGlassDesc'),
    },
    {
      id: 'chat-stickers',
      icon: Sparkles,
      title: t('mobileApp.features.chatStickersTitle'),
      desc: t('mobileApp.features.chatStickersDesc'),
    },
    {
      id: 'livekit-call',
      spriteId: 'vd',
      title: t('mobileApp.features.livekitCallTitle'),
      desc: t('mobileApp.features.livekitCallDesc'),
    },
    {
      id: 'chat-bubbles',
      spriteId: 'mc',
      title: t('mobileApp.features.chatBubblesTitle'),
      desc: t('mobileApp.features.chatBubblesDesc'),
    },
    {
      id: 'cnc-sso',
      icon: KeyRound,
      title: t('mobileApp.features.cncSsoTitle'),
      desc: t('mobileApp.features.cncSsoDesc'),
    },
    {
      id: 'multilingual',
      spriteId: 'glb',
      title: t('mobileApp.features.multilingualTitle'),
      desc: t('mobileApp.features.multilingualDesc'),
    },
  ];

  const installSteps = [
    {
      step: '01',
      title: t('mobileApp.installSteps.step1Title', {
        version: release.versionName,
      }),
      desc: t('mobileApp.installSteps.step1Desc'),
    },
    {
      step: '02',
      title: t('mobileApp.installSteps.step2Title'),
      desc: t('mobileApp.installSteps.step2Desc'),
    },
    {
      step: '03',
      title: t('mobileApp.installSteps.step3Title'),
      desc: t('mobileApp.installSteps.step3Desc'),
    },
  ];

  return (
    <main className="relative flex-1 overflow-x-clip bg-[var(--color-11)] text-[var(--color-01)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-60"
        style={{
          background:
            'radial-gradient(62% 72% at 22% 0%, var(--surface-accent-soft) 0%, transparent 72%), radial-gradient(48% 60% at 84% 12%, var(--surface-accent-soft) 0%, transparent 75%)',
        }}
      />

      <section className="relative mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-accent-ink)] shadow-sm">
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('mobileApp.badge')}</span>
              <span aria-hidden="true" className="text-[var(--color-05)] opacity-60">
                ·
              </span>
              <span className="font-mono text-[11px] text-[var(--color-01)]">
                v{release.versionName}
              </span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-extrabold tracking-tight text-[var(--color-01)] sm:text-5xl lg:text-[54px] lg:leading-[1.08]">
                {t('mobileApp.title')}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[var(--color-05)] sm:text-lg">
                {t('mobileApp.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={release.downloadUrl}
                download={release.fileName}
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-md transition-[opacity,transform] hover:opacity-95 active:scale-[0.98]"
              >
                <SpriteIcon id="dl" className="h-4 w-4 shrink-0" />
                <span>
                  {t('mobileApp.downloadCta', { version: release.versionName })}
                </span>
                <span className="rounded-full bg-black/25 px-2 py-0.5 text-[11px] font-medium text-white">
                  {sizeLabel}
                </span>
              </a>

              <a
                href="#install-guide"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-5 py-3 text-sm font-semibold text-[var(--color-01)] transition-colors hover:bg-[var(--surface-accent-soft)] hover:text-[var(--brand-accent-ink)]"
              >
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('mobileApp.installGuideCta')}</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopy('link', release.latestUrl)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-transparent px-4 py-3 text-sm font-medium text-[var(--color-05)] transition-colors hover:border-[var(--brand-accent-ink)] hover:text-[var(--color-01)]"
              >
                {copiedKey === 'link' ? (
                  <>
                    <SpriteIcon id="ck" className="h-4 w-4 shrink-0 text-[var(--color-08)]" />
                    <span className="text-[var(--color-08)]">{t('mobileApp.copied')}</span>
                  </>
                ) : (
                  <>
                    <SpriteIcon id="cp" className="h-4 w-4 shrink-0" />
                    <span>{t('mobileApp.copyLinkCta')}</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specVersion')}</p>
                <p className="ma-sv">
                  v{release.versionName}{' '}
                  <span className="text-xs font-normal text-[var(--color-05)]">
                    ({t('mobileApp.buildLabel', { code: release.versionCode })})
                  </span>
                </p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specSize')}</p>
                <p className="ma-sv">{sizeLabel}</p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specAndroid')}</p>
                <p className="ma-sv">{release.minAndroid}</p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specUpdated')}</p>
                <p className="ma-sv">{release.releaseDate}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center lg:col-span-5">
            <div
              role="tablist"
              aria-label={t('mobileApp.previewTitle')}
              className="mb-4 inline-flex max-w-full items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-sm"
            >
              {(
                [
                  { id: 'chat', label: t('mobileApp.previewTabChat') },
                  { id: 'call', label: t('mobileApp.previewTabCall') },
                  { id: 'feed', label: t('mobileApp.previewTabFeed') },
                ] as const
              ).map((tab) => {
                const active = previewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPreviewTab(tab.id)}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-semibold transition-colors sm:px-3.5 sm:text-xs ${
                      active
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full max-w-[324px] rounded-[42px] border-[7px] border-[#1c1f26] bg-[#111318] p-2.5 shadow-[0_26px_70px_rgba(0,0,0,0.28)]">
              <div aria-hidden="true" className="mx-auto mb-2 h-4 w-24 rounded-full bg-black/85" />
              <div className="relative flex h-[520px] flex-col overflow-hidden rounded-[30px] border border-white/10 bg-[var(--color-11)] text-[var(--color-01)]">
                {mounted ? (
                  <MobilePhonePreview previewTab={previewTab} />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--color-05)]">
                    <Smartphone className="h-8 w-8 text-[var(--brand-accent-ink)] opacity-80" aria-hidden="true" />
                    <p className="font-semibold text-[var(--color-01)]">Code &amp; Cafe Mobile</p>
                    <p>v{release.versionName}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.qrSectionEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.qrSectionTitle')}</h2>
          <p className="ma-sub">{t('mobileApp.qrSectionSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="ma-card flex flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left lg:col-span-5">
            <div className="shrink-0 rounded-2xl border border-black/10 bg-white p-3 shadow-sm">
              <img
                src="/brand/app-apk-qr.svg"
                alt={t('mobileApp.qrAlt')}
                width={156}
                height={156}
                className="block h-[156px] w-[156px]"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-[var(--brand-accent-ink)] sm:justify-start">
                <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('mobileApp.qrCardTitle')}</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--color-05)]">
                {t('mobileApp.qrCardDesc')}
              </p>
              <div className="pt-1">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.directLinkLabel')}
                </p>
                <a
                  href={release.latestUrl}
                  download={release.fileName}
                  className="font-mono mt-0.5 inline-flex max-w-full items-center gap-1 break-all text-[11px] font-medium text-[var(--brand-accent-ink)] underline-offset-2 hover:underline"
                >
                  <span>codeandcafe-latest.apk</span>
                  <SpriteIcon id="dl" className="h-3 w-3 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          <div className="ma-card flex flex-col justify-between gap-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--color-01)]">
                <ShieldCheck className="h-5 w-5 text-[var(--color-08)]" aria-hidden="true" />
                <span>{t('mobileApp.verifyCardTitle')}</span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-accent-ink)]">
                <SpriteIcon id="cc" className="h-3.5 w-3.5" />
                <span>{t('mobileApp.verifiedBadge')}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="ma-box">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.packageIdLabel')}
                </p>
                <p className="font-mono mt-0.5 text-xs font-semibold text-[var(--color-01)]">
                  {release.packageId}
                </p>
              </div>
              <div className="ma-box">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.specSignature')}
                </p>
                <p className="font-mono mt-0.5 text-xs font-semibold text-[var(--color-01)]">
                  APK {signingLabel} · API {release.minSdk}-{release.targetSdk}
                </p>
              </div>
            </div>

            <div className="ma-box">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.sha256Label')} ({release.fileName})
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopy('sha256', release.sha256)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)] transition-colors hover:bg-[var(--surface-accent-soft)]"
                >
                  {copiedKey === 'sha256' ? (
                    <>
                      <SpriteIcon id="ck" className="h-3 w-3" />
                      <span>{t('mobileApp.copied')}</span>
                    </>
                  ) : (
                    <>
                      <SpriteIcon id="cp" className="h-3 w-3" />
                      <span>{t('mobileApp.copySha256')}</span>
                    </>
                  )}
                </button>
              </div>
              <code className="font-mono mt-1 block break-all text-[11.5px] leading-relaxed text-[var(--color-01)]">
                {release.sha256}
              </code>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-05)]">
              <span>
                {t('mobileApp.signerLabel')}:{' '}
                <code className="font-mono text-[11px] text-[var(--color-01)]">
                  {truncateDigest(release.signerSha256)}
                </code>
              </span>
              <a
                href={release.manifestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[var(--brand-accent-ink)] hover:underline"
              >
                <span>{t('mobileApp.viewManifest')}</span>
                <SpriteIcon id="ex" className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.featuresEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.featuresTitle')}</h2>
          <p className="ma-sub">{t('mobileApp.featuresSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.id} className="ma-card flex flex-col gap-3">
                <span className="ma-icon">
                  {feature.spriteId ? (
                    <SpriteIcon id={feature.spriteId} className="h-5 w-5" />
                  ) : Icon ? (
                    <Icon className="h-5 w-5" aria-hidden={true} />
                  ) : null}
                </span>
                <h3 className="ma-fh">{feature.title}</h3>
                <p className="ma-fp">{feature.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.changelogEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.changelogTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="ma-card lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-lg font-extrabold text-[var(--color-01)]">
                  v{release.versionName}
                </span>
                <span className="rounded-full bg-primary px-2.5 py-0.5 text-[11px] font-semibold text-primary-foreground">
                  {t('mobileApp.latestTag')}
                </span>
                <span className="font-mono rounded-full bg-[var(--surface-media-placeholder)] px-2.5 py-0.5 text-[11px] text-[var(--color-05)]">
                  {t('mobileApp.buildLabel', { code: release.versionCode })}
                </span>
              </div>
              <time dateTime={release.releaseDate} className="text-xs font-medium text-[var(--color-05)]">
                {release.releaseDate}
              </time>
            </div>
            <ul className="mt-4 space-y-2.5">
              {currentChangelog.map((item, idx) => (
                <li key={idx} className="ma-li text-[var(--color-01)]">
                  <SpriteIcon id="cc" className="ma-ic-cc" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="ma-card lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <span className="text-base font-bold text-[var(--color-01)]">
                {t('mobileApp.previousReleaseVersion')}
              </span>
              <time dateTime={t('mobileApp.previousReleaseDate')} className="text-xs font-medium text-[var(--color-05)]">
                {t('mobileApp.previousReleaseDate')}
              </time>
            </div>
            <ul className="mt-4 space-y-2.5">
              {previousItemsList.map((item, idx) => (
                <li key={idx} className="ma-li text-[var(--color-05)]">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-05)]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="install-guide" className="ma-sec scroll-mt-24 pb-20">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.installEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.installTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {installSteps.map((item) => (
            <div key={item.step} className="ma-card flex flex-col gap-3">
              <span className="font-mono inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-accent-soft)] text-xs font-bold text-[var(--brand-accent-ink)]">
                {item.step}
              </span>
              <h3 className="ma-fh">{item.title}</h3>
              <p className="ma-fp">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="ma-card-sm p-5">
            <h3 className="text-sm font-bold text-[var(--color-01)]">
              {t('mobileApp.upgradeNoteTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-05)]">
              {t('mobileApp.upgradeNoteDesc', { version: release.versionName })}
            </p>
          </div>
          <div className="ma-card-sm p-5">
            <h3 className="text-sm font-bold text-[var(--color-01)]">
              {t('mobileApp.iosNoteTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-05)]">
              {t('mobileApp.iosNoteDesc')}
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
