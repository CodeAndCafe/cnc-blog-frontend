'use client';

import {
  ArrowDownToLine,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  Copy,
  ExternalLink,
  Globe2,
  Home,
  KeyRound,
  Layers,
  MessageCircle,
  MessageSquareMore,
  Mic,
  MoreHorizontal,
  Palette,
  PenSquare,
  Phone,
  PhoneOff,
  Play,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  User,
  Video,
  Volume2,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  type IMobileAppRelease,
  type MobileAppLocale,
  formatApkSize,
} from '@/lib/mobile-app/release';
import { normalizeSeoLocale } from '@/lib/seo/site';

import BrandLogo from '@/components/brand/BrandLogo';

export interface MobileAppClientProps {
  initialLocale: MobileAppLocale;
  release: IMobileAppRelease;
}

type PreviewTabId = 'chat' | 'call' | 'feed';

const STICKER_CDN_BASE =
  'https://s3.codeandcafe.com/cnc-blog/stickers/capybara';

function truncateDigest(digest: string): string {
  if (digest.length <= 24) return digest;
  return `${digest.slice(0, 14)}...${digest.slice(-12)}`;
}

export default function MobileAppClient({
  initialLocale,
  release,
}: MobileAppClientProps) {
  const { t, i18n } = useTranslation();
  const activeLocale = normalizeSeoLocale(
    i18n.resolvedLanguage || i18n.language || initialLocale,
  );
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('chat');
  const [copiedKey, setCopiedKey] = useState<'link' | 'sha256' | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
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
  const currentChangelog =
    release.changelog[activeLocale] || release.changelog.vi;
  const previousReleaseItems = t('mobileApp.previousReleaseItems', {
    returnObjects: true,
  });
  const previousItemsList = Array.isArray(previousReleaseItems)
    ? previousReleaseItems.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  const features = [
    {
      id: 'liquid-glass',
      icon: Palette,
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
      icon: Video,
      title: t('mobileApp.features.livekitCallTitle'),
      desc: t('mobileApp.features.livekitCallDesc'),
    },
    {
      id: 'chat-bubbles',
      icon: MessageSquareMore,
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
      icon: Globe2,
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
      {/* Subtle ambient glow matched to the active website theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-60"
        style={{
          background:
            'radial-gradient(62% 72% at 22% 0%, var(--surface-accent-soft) 0%, transparent 72%), radial-gradient(48% 60% at 84% 12%, var(--surface-accent-soft) 0%, transparent 75%)',
        }}
      />

      {/* HERO SECTION */}
      <section className="relative mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left: Product intro & download CTA */}
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--brand-accent-ink)] shadow-sm">
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('mobileApp.badge')}</span>
              <span
                aria-hidden="true"
                className="text-[var(--color-05)] opacity-60"
              >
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

            {/* Primary Download & Quick Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={release.downloadUrl}
                download={release.fileName}
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-md transition-[opacity,transform] hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--color-11)] active:scale-[0.98]"
              >
                <ArrowDownToLine
                  className="h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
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
                    <Check
                      className="h-4 w-4 shrink-0 text-[var(--color-08)]"
                      aria-hidden="true"
                    />
                    <span className="text-[var(--color-08)]">
                      {t('mobileApp.copied')}
                    </span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t('mobileApp.copyLinkCta')}</span>
                  </>
                )}
              </button>
            </div>

            {/* Verified release spec pills */}
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-[var(--shadow-card)]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-05)]">
                  {t('mobileApp.specVersion')}
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--color-01)]">
                  v{release.versionName}{' '}
                  <span className="text-xs font-normal text-[var(--color-05)]">
                    ({t('mobileApp.buildLabel', { code: release.versionCode })})
                  </span>
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-[var(--shadow-card)]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-05)]">
                  {t('mobileApp.specSize')}
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--color-01)]">
                  {sizeLabel}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-[var(--shadow-card)]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-05)]">
                  {t('mobileApp.specAndroid')}
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--color-01)]">
                  {release.minAndroid}
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 shadow-[var(--shadow-card)]">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-05)]">
                  {t('mobileApp.specUpdated')}
                </p>
                <p className="mt-1 text-sm font-bold text-[var(--color-01)]">
                  {release.releaseDate}
                </p>
              </div>
            </div>
          </div>

          {/* Right: Interactive Mobile Phone Preview */}
          <div className="flex flex-col items-center lg:col-span-5">
            {/* Screen Switcher Tabs */}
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

            {/* Phone Mockup Device Frame */}
            <div className="relative w-full max-w-[324px] rounded-[42px] border-[7px] border-[#1c1f26] bg-[#111318] p-2.5 shadow-[0_26px_70px_rgba(0,0,0,0.28)]">
              {/* Top speaker pill */}
              <div
                aria-hidden="true"
                className="mx-auto mb-2 h-4 w-24 rounded-full bg-black/85"
              />

              {/* Inner screen surface synced to website theme */}
              <div className="relative flex h-[520px] flex-col overflow-hidden rounded-[30px] border border-white/10 bg-[var(--color-11)] text-[var(--color-01)]">
                {previewTab === 'chat' && (
                  <div className="flex h-full flex-col justify-between p-3">
                    {/* Liquid Glass Chat Header */}
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm">
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-full bg-[var(--surface-card)] px-2.5 py-1 shadow-sm">
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1e293b] text-[10px] font-bold text-white">
                          CS
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[11px] font-bold leading-tight text-[var(--color-01)]">
                            {t('mobileApp.previewChatGroup')}
                          </p>
                          <p className="truncate text-[9.5px] leading-tight text-[var(--color-05)]">
                            {t('mobileApp.previewChatMembers')}
                          </p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center rounded-full bg-[var(--surface-card)] px-1.5 py-1 shadow-sm">
                        <Phone
                          className="mx-1 h-3.5 w-3.5 text-[var(--color-01)]"
                          aria-hidden="true"
                        />
                        <span className="h-3 w-px bg-[var(--border-subtle)]" />
                        <Video
                          className="mx-1 h-3.5 w-3.5 text-[var(--color-01)]"
                          aria-hidden="true"
                        />
                      </div>
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm">
                        <MoreHorizontal
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                      </span>
                    </div>

                    {/* Messages thread with real Capybara Stickers + overlapping reaction + video card */}
                    <div className="my-2 flex flex-1 flex-col justify-end gap-2.5 overflow-hidden px-0.5">
                      {/* Incoming text bubble */}
                      <div className="max-w-[84%] self-start">
                        <div className="rounded-2xl rounded-bl-md bg-[var(--surface-card)] px-3 py-2 text-[11.5px] leading-snug text-[var(--color-01)] shadow-sm">
                          {t('mobileApp.previewChatSampleText')}
                        </div>
                      </div>

                      {/* Outgoing Capybara Coffee Sticker with overlapping reaction */}
                      <div className="flex flex-col items-end">
                        <div className="relative">
                          <img
                            src={`${STICKER_CDN_BASE}/coffee.webp`}
                            alt="Capybara Chill sticker"
                            width={96}
                            height={96}
                            loading="eager"
                            className="h-24 w-24 object-contain drop-shadow-sm"
                          />
                          <span className="absolute -bottom-2 right-1 inline-flex items-center gap-1 rounded-full border-2 border-[var(--color-11)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-semibold shadow-sm">
                            <span>🔥</span>
                            <span>2</span>
                          </span>
                        </div>
                      </div>

                      {/* Sleek video card preview */}
                      <div className="mt-1 w-[78%] self-end overflow-hidden rounded-2xl bg-[#111827] shadow-sm">
                        <div className="relative flex h-24 items-center justify-center bg-gradient-to-br from-[#1f2937] via-[#0f172a] to-[#1e1b4b]">
                          <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-white backdrop-blur-sm">
                            {t('mobileApp.previewChatVideoBadge')}
                          </span>
                          <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0f172a] shadow-md">
                            <Play
                              className="ml-0.5 h-4 w-4 fill-current"
                              aria-hidden="true"
                            />
                          </span>
                        </div>
                      </div>

                      {/* Incoming Capybara Hi Sticker */}
                      <div className="flex items-end gap-1.5 self-start">
                        <img
                          src={`${STICKER_CDN_BASE}/hi.webp`}
                          alt="Capybara Hi sticker"
                          width={72}
                          height={72}
                          loading="eager"
                          className="h-[72px] w-[72px] object-contain drop-shadow-sm"
                        />
                      </div>
                    </div>

                    {/* Floating Composer */}
                    <div className="flex items-center gap-1.5">
                      <div className="flex flex-1 items-center rounded-full bg-[var(--surface-card)] px-3 py-2 text-[11px] text-[var(--color-05)] shadow-sm">
                        {t('mobileApp.previewChatInputPlaceholder')}
                      </div>
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                        <ArrowDownToLine
                          className="h-3.5 w-3.5 rotate-180"
                          aria-hidden="true"
                        />
                      </span>
                    </div>
                  </div>
                )}

                {previewTab === 'call' && (
                  <div className="relative flex h-full flex-col justify-between bg-gradient-to-b from-[#0b1020] via-[#111827] to-[#090d16] p-3.5 text-white">
                    {/* Top call HUD */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        <span>{t('mobileApp.previewCallBadge')}</span>
                      </span>
                      <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-md">
                        {t('mobileApp.previewCallFitLabel')}
                      </span>
                    </div>

                    {/* Center remote stage (Fit-to-frame aspect showcase) */}
                    <div className="relative my-auto flex flex-col items-center justify-center gap-3 py-4">
                      <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-[#1e293b] via-[#0f172a] to-[#312e81] shadow-lg">
                        <div className="flex flex-col items-center gap-2">
                          <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white/15 text-lg font-bold tracking-wide text-white ring-2 ring-white/25">
                            HM
                          </span>
                          <p className="text-xs font-semibold text-white">
                            {t('mobileApp.previewCallPeer')}
                          </p>
                          <span className="font-mono rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-emerald-300">
                            {t('mobileApp.previewCallDuration')}
                          </span>
                        </div>
                      </div>

                      {/* Local PiP matching mobile portrait aspect */}
                      <div className="self-end">
                        <div className="flex h-24 w-16 flex-col items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-b from-[#334155] to-[#1e293b] shadow-lg">
                          <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold">
                            YOU
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Liquid Glass Call Control Bar */}
                    <div className="flex items-center justify-center gap-3 rounded-full bg-white/10 px-3 py-2.5 backdrop-blur-md">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                        <Video className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-500 text-white shadow-md">
                        <PhoneOff className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                )}

                {previewTab === 'feed' && (
                  <div className="flex h-full flex-col justify-between p-3">
                    {/* Top floating glass brand pill */}
                    <div className="flex items-center justify-between">
                      <div className="inline-flex items-center rounded-full bg-[var(--surface-card)] px-3 py-1.5 shadow-sm">
                        <BrandLogo variant="horizontal" size="sm" />
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                        <Layers className="h-3 w-3" aria-hidden="true" />
                        <span>14 Themes</span>
                      </span>
                    </div>

                    {/* Feed cards synced with live active theme */}
                    <div className="my-3 flex flex-1 flex-col gap-2.5 overflow-hidden">
                      <p className="px-1 text-xs font-bold text-[var(--color-01)]">
                        {t('mobileApp.previewFeedHeading')}
                      </p>

                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 shadow-sm">
                        <div className="mb-2 flex items-center gap-1.5">
                          <span className="rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[9.5px] font-semibold text-[var(--brand-accent-ink)]">
                            Rust
                          </span>
                          <span className="rounded-full bg-[var(--surface-media-placeholder)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--color-05)]">
                            Benchmark
                          </span>
                        </div>
                        <p className="text-xs font-bold leading-snug text-[var(--color-01)]">
                          {t('mobileApp.previewFeedPost1Title')}
                        </p>
                        <p className="mt-1.5 text-[10px] text-[var(--color-05)]">
                          {t('mobileApp.previewFeedPost1Meta')}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 shadow-sm">
                        <div className="mb-2 flex items-center gap-1.5">
                          <span className="rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[9.5px] font-semibold text-[var(--brand-accent-ink)]">
                            LiveKit
                          </span>
                          <span className="rounded-full bg-[var(--surface-media-placeholder)] px-2 py-0.5 text-[9.5px] font-medium text-[var(--color-05)]">
                            SeaweedFS
                          </span>
                        </div>
                        <p className="text-xs font-bold leading-snug text-[var(--color-01)]">
                          {t('mobileApp.previewFeedPost2Title')}
                        </p>
                        <p className="mt-1.5 text-[10px] text-[var(--color-05)]">
                          {t('mobileApp.previewFeedPost2Meta')}
                        </p>
                      </div>
                    </div>

                    {/* Floating Liquid Glass Bottom Tab Bar */}
                    <div className="grid grid-cols-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5 shadow-md">
                      <div className="flex flex-col items-center gap-0.5 text-[var(--brand-accent-ink)]">
                        <Home className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="text-[9px] font-semibold">
                          {t('mobileApp.previewTabHome')}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 text-[var(--color-05)]">
                        <MessageCircle
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                        <span className="text-[9px] font-medium">
                          {t('mobileApp.previewTabMessages')}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 text-[var(--color-05)]">
                        <PenSquare className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="text-[9px] font-medium">
                          {t('mobileApp.previewTabWrite')}
                        </span>
                      </div>
                      <div className="flex flex-col items-center gap-0.5 text-[var(--color-05)]">
                        <User className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="text-[9px] font-medium">
                          {t('mobileApp.previewTabAccount')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* QR CODE & INTEGRITY VERIFICATION SECTION */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-accent-ink)]">
            {t('mobileApp.qrSectionEyebrow')}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-01)] sm:text-3xl">
            {t('mobileApp.qrSectionTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)] sm:text-base">
            {t('mobileApp.qrSectionSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* QR Card */}
          <div className="flex flex-col items-center justify-between gap-5 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center shadow-[var(--shadow-card)] sm:flex-row sm:text-left lg:col-span-5">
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
                  <ArrowDownToLine
                    className="h-3 w-3 shrink-0"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </div>

          {/* Checksum & Signing Verification Card */}
          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--color-01)]">
                <ShieldCheck
                  className="h-5 w-5 text-[var(--color-08)]"
                  aria-hidden="true"
                />
                <span>{t('mobileApp.verifyCardTitle')}</span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--surface-accent-soft)] px-3 py-1 text-xs font-semibold text-[var(--brand-accent-ink)]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('mobileApp.verifiedBadge')}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--color-11)] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.packageIdLabel')}
                </p>
                <p className="font-mono mt-0.5 text-xs font-semibold text-[var(--color-01)]">
                  {release.packageId}
                </p>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--color-11)] px-3.5 py-2.5">
                <p className="text-[11px] font-medium text-[var(--color-05)]">
                  {t('mobileApp.specSignature')}
                </p>
                <p className="font-mono mt-0.5 text-xs font-semibold text-[var(--color-01)]">
                  APK {signingLabel} · API {release.minSdk}-{release.targetSdk}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--color-11)] px-3.5 py-2.5">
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
                      <Check className="h-3 w-3" aria-hidden="true" />
                      <span>{t('mobileApp.copied')}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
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
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* FEATURES BENTO GRID */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-accent-ink)]">
            {t('mobileApp.featuresEyebrow')}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-01)] sm:text-3xl">
            {t('mobileApp.featuresTitle')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-05)] sm:text-base">
            {t('mobileApp.featuresSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.id}
                className="flex flex-col gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-card-hover)]"
              >
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-bold text-[var(--color-01)]">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-[var(--color-05)]">
                  {feature.desc}
                </p>
              </article>
            );
          })}
        </div>
      </section>

      {/* RELEASE NOTES / CHANGELOG */}
      <section className="mx-auto w-full max-w-[1200px] px-4 py-12 sm:px-6 lg:px-10">
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-accent-ink)]">
            {t('mobileApp.changelogEyebrow')}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-01)] sm:text-3xl">
            {t('mobileApp.changelogTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Latest Release */}
          <div className="border-[var(--brand-accent-ink)]/30 rounded-3xl border bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] lg:col-span-7">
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
              <time
                dateTime={release.releaseDate}
                className="text-xs font-medium text-[var(--color-05)]"
              >
                {release.releaseDate}
              </time>
            </div>
            <ul className="mt-4 space-y-2.5">
              {currentChangelog.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--color-01)]"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-accent-ink)]"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Previous Release */}
          <div className="rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)] lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <span className="text-base font-bold text-[var(--color-01)]">
                {t('mobileApp.previousReleaseVersion')}
              </span>
              <time
                dateTime={t('mobileApp.previousReleaseDate')}
                className="text-xs font-medium text-[var(--color-05)]"
              >
                {t('mobileApp.previousReleaseDate')}
              </time>
            </div>
            <ul className="mt-4 space-y-2.5">
              {previousItemsList.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--color-05)]"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--color-05)]"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* INSTALLATION GUIDE */}
      <section
        id="install-guide"
        className="mx-auto w-full max-w-[1200px] scroll-mt-24 px-4 pb-20 pt-12 sm:px-6 lg:px-10"
      >
        <div className="mb-8 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-accent-ink)]">
            {t('mobileApp.installEyebrow')}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight text-[var(--color-01)] sm:text-3xl">
            {t('mobileApp.installTitle')}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {installSteps.map((item) => (
            <div
              key={item.step}
              className="flex flex-col gap-3 rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-card)]"
            >
              <span className="font-mono inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-accent-soft)] text-xs font-bold text-[var(--brand-accent-ink)]">
                {item.step}
              </span>
              <h3 className="text-base font-bold text-[var(--color-01)]">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-[var(--color-05)]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
            <h3 className="text-sm font-bold text-[var(--color-01)]">
              {t('mobileApp.upgradeNoteTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-05)]">
              {t('mobileApp.upgradeNoteDesc', {
                version: release.versionName,
              })}
            </p>
          </div>
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5">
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
