'use client';

import {
  ArrowDownToLine,
  ChevronLeft,
  Home,
  Layers,
  MessageCircle,
  Mic,
  MoreHorizontal,
  PenSquare,
  Phone,
  PhoneOff,
  Play,
  User,
  Video,
  Volume2,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import BrandLogo from '@/components/brand/BrandLogo';

export type PreviewTabId = 'chat' | 'call' | 'feed';

const STICKER_CDN_BASE =
  'https://s3.codeandcafe.com/cnc-blog/stickers/capybara';

export default function MobilePhonePreview({
  previewTab,
}: {
  previewTab: PreviewTabId;
}) {
  const { t } = useTranslation();

  if (previewTab === 'chat') {
    return (
      <div className="flex h-full flex-col justify-between p-3">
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
            <Phone className="mx-1 h-3.5 w-3.5 text-[var(--color-01)]" aria-hidden="true" />
            <span className="h-3 w-px bg-[var(--border-subtle)]" />
            <Video className="mx-1 h-3.5 w-3.5 text-[var(--color-01)]" aria-hidden="true" />
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm">
            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
          </span>
        </div>

        <div className="my-2 flex flex-1 flex-col justify-end gap-2.5 overflow-hidden px-0.5">
          <div className="max-w-[84%] self-start">
            <div className="rounded-2xl rounded-bl-md bg-[var(--surface-card)] px-3 py-2 text-[11.5px] leading-snug text-[var(--color-01)] shadow-sm">
              {t('mobileApp.previewChatSampleText')}
            </div>
          </div>

          <div className="flex flex-col items-end">
            <div className="relative">
              <img
                src={`${STICKER_CDN_BASE}/coffee.webp`}
                alt="Capybara Chill sticker"
                width={96}
                height={96}
                loading="lazy"
                className="h-24 w-24 object-contain drop-shadow-sm"
              />
              <span className="absolute -bottom-2 right-1 inline-flex items-center gap-1 rounded-full border-2 border-[var(--color-11)] bg-[var(--surface-card)] px-1.5 py-0.5 text-[10px] font-semibold shadow-sm">
                <span>🔥</span>
                <span>2</span>
              </span>
            </div>
          </div>

          <div className="mt-1 w-[78%] self-end overflow-hidden rounded-2xl bg-[#111827] shadow-sm">
            <div className="relative flex h-24 items-center justify-center bg-gradient-to-br from-[#1f2937] via-[#0f172a] to-[#1e1b4b]">
              <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[9px] font-semibold tracking-wide text-white backdrop-blur-sm">
                {t('mobileApp.previewChatVideoBadge')}
              </span>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#0f172a] shadow-md">
                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
              </span>
            </div>
          </div>

          <div className="flex items-end gap-1.5 self-start">
            <img
              src={`${STICKER_CDN_BASE}/hi.webp`}
              alt="Capybara Hi sticker"
              width={72}
              height={72}
              loading="lazy"
              className="h-[72px] w-[72px] object-contain drop-shadow-sm"
            />
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex flex-1 items-center rounded-full bg-[var(--surface-card)] px-3 py-2 text-[11px] text-[var(--color-05)] shadow-sm">
            {t('mobileApp.previewChatInputPlaceholder')}
          </div>
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <ArrowDownToLine className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
          </span>
        </div>
      </div>
    );
  }

  if (previewTab === 'call') {
    return (
      <div className="relative flex h-full flex-col justify-between bg-gradient-to-b from-[#0b1020] via-[#111827] to-[#090d16] p-3.5 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{t('mobileApp.previewCallBadge')}</span>
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-medium text-white/90 backdrop-blur-md">
            {t('mobileApp.previewCallFitLabel')}
          </span>
        </div>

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

          <div className="self-end">
            <div className="flex h-24 w-16 flex-col items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-b from-[#334155] to-[#1e293b] shadow-lg">
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-[10px] font-bold">
                YOU
              </span>
            </div>
          </div>
        </div>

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
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center rounded-full bg-[var(--surface-card)] px-3 py-1.5 shadow-sm">
          <BrandLogo variant="horizontal" size="sm" />
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-1 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
          <Layers className="h-3 w-3" aria-hidden="true" />
          <span>14 Themes</span>
        </span>
      </div>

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

      <div className="grid grid-cols-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5 shadow-md">
        <div className="flex flex-col items-center gap-0.5 text-[var(--brand-accent-ink)]">
          <Home className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[9px] font-semibold">
            {t('mobileApp.previewTabHome')}
          </span>
        </div>
        <div className="flex flex-col items-center gap-0.5 text-[var(--color-05)]">
          <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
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
  );
}
