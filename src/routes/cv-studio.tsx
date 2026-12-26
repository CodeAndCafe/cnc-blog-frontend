import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Layers,
  LayoutGrid,
  Lock,
  Monitor,
  Moon,
  Palette,
  PanelLeft,
  Pin,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  UserRound,
  Wand2,
} from 'lucide-react';
import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';
import quillSnowCss from 'react-quill/dist/quill.snow.css?url';
import { useDispatch } from 'react-redux';

import { requireAuthGuard } from '@/lib/auth-guard';
import {
  type ThemePresetCategory,
  type ThemePresetId,
  type ThemePresetMeta,
  getThemePresetMeta,
  isValidThemePreset,
} from '@/lib/theme-presets';

import CvBlockEditor, { InlineImageField } from '@/components/cv/CvBlockEditor';
import CvRenderer from '@/components/cv/CvRenderer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

import { setProfileMeta } from '@/store/auth.store';

import { useTheme } from '@/providers/theme-provider';
import { getMyCvRequest, saveMyCvRequest } from '@/requests/cv';
import cvCss from '@/styles/cv.css?url';
import routesExtraCss from '@/styles/routes-extra.css?url';
import tokensPresetsCss from '@/styles/tokens-presets.css?url';
import { isApiError } from '@/utils/error';

import {
  type CvBlockSpan,
  type CvBlockStyleVariant,
  type CvBlockType,
  type CvCoverStyle,
  type CvLayoutPreset,
  type CvPreviewPolarity,
  type CvVisitorPolarity,
  type ICvBlock,
  type ICvProfile,
  type IPublicUserSummary,
  createDefaultBlock,
  CV_ACCENT_PRESETS,
  CV_BLOCK_CATALOG,
  CV_TEMPLATES,
  resolveCvAccentMode,
  uid,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

type StudioTab = 'identity' | 'blocks' | 'theme';
type ViewMode = 'split' | 'editor' | 'preview';

const AVATAR_QUICK_SEEDS = ['cnc', 'builder', 'designer', 'rust', 'editorial'];

function CvThemeWireframePreview({
  item,
  isDark,
}: {
  item: ThemePresetMeta;
  isDark: boolean;
}) {
  const canvas = isDark ? item.swatches.canvasDark : item.swatches.canvasLight;
  const card = isDark ? item.swatches.cardDark : item.swatches.cardLight;
  const accent = isDark ? item.swatches.accentDark : item.swatches.accentLight;
  const amp = isDark ? item.swatches.brandAmpDark : item.swatches.brandAmpLight;
  const neutralLine = isDark
    ? 'rgba(255, 255, 255, 0.36)'
    : 'rgba(17, 17, 17, 0.32)';

  return (
    <span
      aria-hidden="true"
      className="relative flex h-12 w-full items-center justify-between overflow-hidden rounded-lg p-1.5"
      style={{
        backgroundColor: canvas,
        boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.22)',
      }}
    >
      <span
        className="flex h-full flex-1 flex-col justify-between rounded-md p-1.5"
        style={{ backgroundColor: card }}
      >
        <span className="flex items-center justify-between gap-1">
          <span className="flex items-center gap-1">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <span
              className="h-1.5 w-9 rounded-full"
              style={{ backgroundColor: neutralLine }}
            />
          </span>
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: amp }}
          />
        </span>
        <span className="flex items-center gap-1">
          <span
            className="h-1.5 w-12 rounded-full"
            style={{ backgroundColor: accent }}
          />
          <span
            className="h-1.5 w-5 rounded-full"
            style={{ backgroundColor: neutralLine }}
          />
        </span>
      </span>
    </span>
  );
}

export const Route = createFileRoute('/cv-studio')({
  beforeLoad: () => requireAuthGuard('/cv-studio'),
  head: () => ({
    meta: [
      { title: 'CV Studio | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
    links: [
      { rel: 'stylesheet', href: routesExtraCss },
      { rel: 'stylesheet', href: tokensPresetsCss },
      { rel: 'stylesheet', href: quillSnowCss },
      { rel: 'stylesheet', href: cvCss },
    ],
  }),
  component: CvStudioPage,
});

function CvStudioPage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [, setCookie] = useCookies(['username']);
  const {
    preset: sitePreset,
    presets: themePresets,
    resolvedTheme,
  } = useTheme();

  const [user, setUser] = useState<IPublicUserSummary | null>(null);
  const [cv, setCv] = useState<ICvProfile | null>(null);
  const deferredCv = useDeferredValue(cv);
  const [posts, setPosts] = useState<IPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [syncAccountProfile, setSyncAccountProfile] = useState(true);

  const [activeTab, setActiveTab] = useState<StudioTab>('blocks');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [mobileViewMode, setMobileViewMode] = useState<'editor' | 'preview'>(
    'editor',
  );
  const [isDesktopViewport, setIsDesktopViewport] = useState(true);
  const [previewPolarity, setPreviewPolarity] =
    useState<CvPreviewPolarity>('auto');
  const [presetCategoryTab, setPresetCategoryTab] =
    useState<ThemePresetCategory>('signature');
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showAddPalette, setShowAddPalette] = useState(false);

  const signaturePresets = useMemo(
    () => themePresets.filter((item) => item.category === 'signature'),
    [themePresets],
  );
  const iconicPresets = useMemo(
    () => themePresets.filter((item) => item.category === 'iconic'),
    [themePresets],
  );

  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => setIsDesktopViewport(mq.matches);
    syncViewport();
    mq.addEventListener?.('change', syncViewport);
    return () => mq.removeEventListener?.('change', syncViewport);
  }, []);

  const shouldMountPreview = isDesktopViewport
    ? viewMode !== 'editor'
    : mobileViewMode === 'preview';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getMyCvRequest()
      .then((res) => {
        if (cancelled) return;
        setUser(res.user);
        setCv(res.cv);
        setPosts(res.posts || []);
        if (res.user?.username) {
          setCookie('username', res.user.username, {
            path: '/',
            maxAge: 30 * 24 * 60 * 60,
          });
        }
        if (res.cv?.blocks?.length) {
          setExpandedBlockId(res.cv.blocks[0].id);
        }
        if (
          res.cv?.theme?.themePreset &&
          res.cv.theme.themePreset !== 'sync' &&
          isValidThemePreset(res.cv.theme.themePreset)
        ) {
          setPresetCategoryTab(
            getThemePresetMeta(res.cv.theme.themePreset).category,
          );
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          isApiError(err) && err.message
            ? err.message
            : t('pages.cv.loginRequiredDesc');
        setStatusBanner({ kind: 'error', text: msg });
        if (
          isApiError(err) &&
          (err.message?.toLowerCase().includes('authorized') ||
            err.message?.toLowerCase().includes('token'))
        ) {
          void navigate({
            to: '/login',
            search: { redirect: '/cv-studio' },
            replace: true,
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [navigate, setCookie, t]);

  const updateCv = (updater: (prev: ICvProfile) => ICvProfile) => {
    setCv((prev) => (prev ? updater(prev) : prev));
    setDirty(true);
    setStatusBanner(null);
  };

  const handleSave = async () => {
    if (!cv || saving) return;
    setSaving(true);
    setStatusBanner(null);
    try {
      const res = await saveMyCvRequest({
        ...cv,
        syncAccountProfile,
      });
      setUser(res.user);
      setCv(res.cv);
      setPosts(res.posts || []);
      if (res?.user) {
        dispatch(
          setProfileMeta({
            username: res.user.username ?? null,
            fullName: res.user.fullName ?? null,
            avatarImageUrl: res.user.avatarImageUrl ?? null,
          }),
        );
      }
      setDirty(false);
      setStatusBanner({
        kind: 'success',
        text: t('pages.cv.saveSuccess', { username: res.user.username }),
      });
    } catch (err: unknown) {
      const msg =
        isApiError(err) && err.message ? err.message : t('pages.cv.saveError');
      setStatusBanner({ kind: 'error', text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyPublicUrl = async () => {
    if (!user?.username || typeof window === 'undefined') return;
    const url = `${window.location.origin}/${encodeURIComponent(user.username)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
    }
  };

  const handleApplyTemplate = (templateId: string) => {
    const preset = CV_TEMPLATES.find((t) => t.id === templateId);
    if (!preset) return;
    updateCv((prev) => {
      const built = preset.build(prev);
      if (built.blocks.length) {
        setExpandedBlockId(built.blocks[0].id);
      }
      return built;
    });
    setShowTemplateMenu(false);
    setActiveTab('blocks');
  };

  const handleAddBlock = (type: CvBlockType) => {
    const created = createDefaultBlock(type);
    updateCv((prev) => ({
      ...prev,
      blocks: [...prev.blocks, created],
    }));
    setExpandedBlockId(created.id);
    setShowAddPalette(false);
  };

  const handleUpdateBlock = (blockId: string, patch: Partial<ICvBlock>) => {
    updateCv((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, ...patch } : b,
      ),
    }));
  };

  const handleMoveBlock = (index: number, direction: -1 | 1) => {
    updateCv((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.blocks.length) return prev;
      const next = [...prev.blocks];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, blocks: next };
    });
  };

  const handleDuplicateBlock = (index: number) => {
    updateCv((prev) => {
      const original = prev.blocks[index];
      if (!original) return prev;
      const clone: ICvBlock = {
        ...JSON.parse(JSON.stringify(original)),
        id: uid(original.type),
        title: original.title
          ? `${original.title} ${t('pages.cv.copySuffix')}`
          : '',
      };
      const next = [...prev.blocks];
      next.splice(index + 1, 0, clone);
      setExpandedBlockId(clone.id);
      return { ...prev, blocks: next };
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    updateCv((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
    if (expandedBlockId === blockId) {
      setExpandedBlockId(null);
    }
  };

  if (loading) {
    return (
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <div className="space-y-4">
          <Skeleton className="h-14 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Skeleton className="h-[620px] rounded-xl lg:col-span-5" />
            <Skeleton className="h-[620px] rounded-xl lg:col-span-7" />
          </div>
        </div>
      </main>
    );
  }

  if (!cv || !user) {
    return (
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-4 py-14 text-center sm:px-6 sm:py-20">
        <Sparkles className="h-10 w-10 text-[var(--color-02)]" />
        <h1 className="text-2xl font-bold text-[var(--color-01)]">
          {t('pages.cv.loginRequiredTitle')}
        </h1>
        <p className="text-sm text-[var(--color-05)]">
          {statusBanner?.text || t('pages.cv.loginRequiredDesc')}
        </p>
        <Link to="/login" search={{ redirect: '/cv-studio' }}>
          <Button>{t('pages.cv.loginNow')}</Button>
        </Link>
      </main>
    );
  }

  const publicPath = `/${user.username}`;
  const fullPublicUrl = origin ? `${origin}${publicPath}` : publicPath;

  const pinnedThemePreset: ThemePresetId | null =
    cv.theme.themePreset &&
    cv.theme.themePreset !== 'sync' &&
    isValidThemePreset(cv.theme.themePreset)
      ? cv.theme.themePreset
      : null;
  const isSyncedTheme = pinnedThemePreset === null;
  const effectiveThemePresetId: ThemePresetId = pinnedThemePreset ?? sitePreset;
  const effectivePresetMeta = getThemePresetMeta(effectiveThemePresetId);
  const sitePresetMeta = getThemePresetMeta(sitePreset);

  const activeSitePresetName = t(`theme.presets.${sitePresetMeta.id}.name`, {
    defaultValue: sitePresetMeta.name,
  });
  const effectivePresetName = t(
    `theme.presets.${effectivePresetMeta.id}.name`,
    {
      defaultValue: effectivePresetMeta.name,
    },
  );

  const effectiveAccentMode = resolveCvAccentMode(cv.theme);
  const activeVisitorPolarity: CvVisitorPolarity =
    cv.theme.visitorPolarity === 'light' || cv.theme.visitorPolarity === 'dark'
      ? cv.theme.visitorPolarity
      : 'auto';

  const siteIsDark = resolvedTheme === 'dark';
  const previewCardsDark =
    previewPolarity === 'dark'
      ? true
      : previewPolarity === 'light' || previewPolarity === 'print'
        ? false
        : activeVisitorPolarity === 'dark'
          ? true
          : activeVisitorPolarity === 'light'
            ? false
            : siteIsDark;

  const displayedPresets =
    presetCategoryTab === 'iconic' ? iconicPresets : signaturePresets;

  const liveEffectiveSwatchAccent = previewCardsDark
    ? effectivePresetMeta.swatches.accentDark
    : effectivePresetMeta.swatches.accentLight;
  const liveSiteSwatchAccent = siteIsDark
    ? sitePresetMeta.swatches.accentDark
    : sitePresetMeta.swatches.accentLight;
  const liveSiteSwatchCanvas = siteIsDark
    ? sitePresetMeta.swatches.canvasDark
    : sitePresetMeta.swatches.canvasLight;

  return (
    <main className="flex flex-1 flex-col">
      {/* Sticky Studio Command Bar (non-sticky on < 768px so mobile keeps vertical space) */}
      <div className="relative z-20 border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md md:sticky md:top-[73px] lg:top-[73px]">
        <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
            <div className="flex min-w-0 max-w-full items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm font-bold leading-tight text-[var(--color-01)] md:text-base">
                  CV Studio
                </h1>
                <div className="flex min-w-0 items-center gap-1 text-xs text-[var(--color-05)]">
                  <span className="max-w-[180px] truncate font-medium text-[var(--brand-accent-ink)] sm:max-w-[300px]">
                    {fullPublicUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPublicUrl}
                    aria-label={t('pages.cv.copyUrl')}
                    title={t('pages.cv.copyUrl')}
                    className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded hover:text-[var(--color-01)] sm:min-h-0 sm:min-w-0 sm:p-1"
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-[var(--color-08)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Publish toggle */}
            <button
              type="button"
              onClick={() =>
                updateCv((prev) => ({
                  ...prev,
                  isPublished: !prev.isPublished,
                }))
              }
              className={`inline-flex min-h-[40px] max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors sm:min-h-0 ${
                cv.isPublished
                  ? 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--color-08)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface-card)] text-[var(--color-07)]'
              }`}
            >
              {cv.isPublished ? (
                <>
                  <Globe className="h-3.5 w-3.5 shrink-0" />
                  <span className="max-w-full truncate">
                    {t('pages.cv.publicAt', { path: publicPath })}
                  </span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    {t('pages.cv.privateHidden')}
                  </span>
                </>
              )}
            </button>
          </div>

          <div className="flex max-w-full flex-wrap items-center gap-2">
            {/* Template Picker */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTemplateMenu((v) => !v)}
                className="min-h-[40px] gap-1.5 sm:min-h-[36px]"
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                <span>{t('pages.cv.templatesBtn')}</span>
              </Button>
              {showTemplateMenu && (
                <div className="absolute left-0 z-30 mt-2 max-h-[70dvh] w-[min(20rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-glass-popover)] p-2 shadow-2xl backdrop-blur-xl sm:left-auto sm:right-0">
                  <div className="px-2.5 py-1.5 text-xs font-semibold text-[var(--color-05)]">
                    {t('pages.cv.templatesHeading')}
                  </div>
                  {CV_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="min-h-[44px] w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-[var(--surface-media-placeholder)]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-01)]">
                          {tpl.name}
                        </span>
                        {tpl.id === 'apple-keynote' && (
                          <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                            Apple HIG
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--color-05)]">
                        {tpl.description}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Desktop view mode toggle (>= 1024px) */}
            <div className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5 lg:flex">
              {(
                [
                  {
                    id: 'editor',
                    icon: PanelLeft,
                    label: t('pages.cv.modeEditor'),
                  },
                  {
                    id: 'split',
                    icon: Columns2,
                    label: t('pages.cv.modeSplit'),
                  },
                  {
                    id: 'preview',
                    icon: Eye,
                    label: t('pages.cv.modePreview'),
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      viewMode === m.id
                        ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <Link
              to="/$username"
              params={{ username: user.username }}
              target="_blank"
              className="max-w-full"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-[40px] max-w-full gap-1.5 sm:min-h-[36px]"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                <span className="max-w-[150px] truncate sm:max-w-[200px]">
                  {t('pages.cv.viewPath', { path: publicPath })}
                </span>
              </Button>
            </Link>

            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSave}
              className="min-h-[40px] gap-1.5 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:opacity-90 sm:min-h-[36px]"
            >
              <Save className="h-3.5 w-3.5 shrink-0" />
              <span>
                {saving
                  ? t('pages.cv.saving')
                  : dirty
                    ? t('pages.cv.saveCvDirty')
                    : t('pages.cv.saveCv')}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Status notification */}
      {statusBanner && (
        <div
          className={`border-b border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 text-center text-sm ${
            statusBanner.kind === 'success'
              ? 'text-[var(--color-08)]'
              : 'text-[var(--color-09)]'
          }`}
        >
          <span className="break-words">{statusBanner.text}</span>
          {statusBanner.kind === 'success' && (
            <Link
              to="/$username"
              params={{ username: user.username }}
              className="ml-2 font-semibold text-[var(--brand-accent-ink)] underline"
            >
              {t('pages.cv.openPublicNow')} ↗
            </Link>
          )}
        </div>
      )}

      {/* Mobile & Tablet (< 1024px) 2-option Segmented Switcher */}
      <div className="mx-auto w-full max-w-[1520px] px-4 pt-4 md:px-6 lg:hidden">
        <div
          role="group"
          aria-label={t('pages.cv.studioViewAria')}
          className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-media-placeholder)] p-1"
        >
          {(
            [
              {
                id: 'editor',
                icon: PanelLeft,
                label: t('pages.cv.modeEditorFull'),
              },
              { id: 'preview', icon: Eye, label: t('pages.cv.modePreview') },
            ] as const
          ).map((mode) => {
            const Icon = mode.icon;
            const active = mobileViewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMobileViewMode(mode.id)}
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm'
                    : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="mx-auto grid w-full max-w-[1520px] flex-1 grid-cols-1 gap-6 px-4 py-4 md:px-6 md:py-6 lg:grid-cols-12">
        {/* Left Editor Panel */}
        <section
          className={`min-w-0 space-y-5 ${
            mobileViewMode === 'preview' ? 'hidden' : 'block'
          } ${
            viewMode === 'preview'
              ? 'lg:hidden'
              : viewMode === 'editor'
                ? 'lg:col-span-12 lg:mx-auto lg:block lg:w-full lg:max-w-4xl'
                : 'lg:col-span-5 lg:block'
          }`}
        >
          {/* 3 Studio Tabs */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-media-placeholder)] p-1">
            {(
              [
                {
                  id: 'identity',
                  label: t('pages.cv.tabProfile'),
                  icon: UserRound,
                },
                {
                  id: 'blocks',
                  label: t('pages.cv.tabBlocks', { count: cv.blocks.length }),
                  icon: Layers,
                },
                { id: 'theme', label: t('pages.cv.tabTheme'), icon: Palette },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg px-2 py-2.5 text-xs font-semibold transition-colors sm:min-h-[38px] sm:py-2 sm:text-sm ${
                    active
                      ? 'bg-[var(--surface-card)] text-[var(--brand-accent-ink)] shadow-sm'
                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* TAB 1: IDENTITY & CONTACT */}
          {activeTab === 'identity' && (
            <div className="space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
              <div className="space-y-3">
                <h2 className="text-base font-bold text-[var(--color-01)]">
                  {t('pages.cv.identityHeading')}
                </h2>
                <InlineImageField
                  label={t('pages.cv.avatarLabel')}
                  value={cv.avatarUrl}
                  onChange={(url) =>
                    updateCv((prev) => ({ ...prev, avatarUrl: url }))
                  }
                />
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs text-[var(--color-05)]">
                    {t('pages.cv.quickAvatar')}
                  </span>
                  {AVATAR_QUICK_SEEDS.map((seed) => {
                    const presetUrl = `https://api.dicebear.com/7.x/avataaars/svg?seed=${seed}-${user.username}`;
                    return (
                      <button
                        key={seed}
                        type="button"
                        onClick={() =>
                          updateCv((prev) => ({
                            ...prev,
                            avatarUrl: presetUrl,
                          }))
                        }
                        className="rounded-full border border-[var(--border-subtle)] px-2.5 py-0.5 text-xs capitalize text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--brand-accent-ink)]"
                      >
                        {seed}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--color-05)]">
                      {t('pages.cv.displayNameLabel')}
                    </label>
                    <Input
                      value={cv.fullName}
                      onChange={(e) =>
                        updateCv((prev) => ({
                          ...prev,
                          fullName: e.target.value,
                        }))
                      }
                      placeholder={t('pages.register.fullNamePlaceholder')}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-[var(--color-05)]">
                      {t('pages.cv.availabilityLabel')}
                    </label>
                    <Input
                      value={cv.availability}
                      onChange={(e) =>
                        updateCv((prev) => ({
                          ...prev,
                          availability: e.target.value,
                        }))
                      }
                      placeholder="Open to opportunities"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--color-05)]">
                    {t('pages.cv.headlineLabel')}
                  </label>
                  <Input
                    value={cv.headline}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        headline: e.target.value,
                      }))
                    }
                    placeholder="Full-Stack Rust & TypeScript Engineer"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--color-05)]">
                    {t('pages.cv.taglineLabel')}
                  </label>
                  <Input
                    value={cv.tagline}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        tagline: e.target.value,
                      }))
                    }
                    placeholder="Building fast systems and clean interfaces."
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-[var(--color-05)]">
                    {t('pages.cv.bioLabel')}
                  </label>
                  <Textarea
                    value={cv.bio}
                    onChange={(e) =>
                      updateCv((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    rows={4}
                    placeholder={t('pages.cv.bioPlaceholder')}
                  />
                </div>

                <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[var(--color-05)]">
                  <input
                    type="checkbox"
                    checked={syncAccountProfile}
                    onChange={(e) => setSyncAccountProfile(e.target.checked)}
                  />
                  <span>{t('pages.cv.syncAccountLabel')}</span>
                </label>
              </div>

              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-sm font-bold text-[var(--color-01)]">
                  {t('pages.cv.contactHeading')}
                </h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Input
                    value={cv.location}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        location: e.target.value,
                      }))
                    }
                    placeholder={t('pages.cv.locationPlaceholder')}
                  />
                  <Input
                    value={cv.publicEmail}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        publicEmail: e.target.value,
                      }))
                    }
                    placeholder={t('pages.cv.publicEmailPlaceholder')}
                  />
                  <Input
                    value={cv.phone}
                    onChange={(e) =>
                      updateCv((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder={t('pages.cv.phonePlaceholder')}
                  />
                  <Input
                    value={cv.website}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        website: e.target.value,
                      }))
                    }
                    placeholder={t('pages.cv.websitePlaceholder')}
                  />
                </div>
                <Input
                  value={cv.resumePdfUrl}
                  onChange={(e) =>
                    updateCv((prev) => ({
                      ...prev,
                      resumePdfUrl: e.target.value,
                    }))
                  }
                  placeholder={t('pages.cv.resumePdfPlaceholder')}
                />
              </div>

              {/* Social Links */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--color-01)]">
                    {t('pages.cv.socialHeading')}
                  </h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateCv((prev) => ({
                        ...prev,
                        socialLinks: [
                          ...prev.socialLinks,
                          {
                            id: uid('soc'),
                            platform: 'GitHub',
                            label: 'GitHub',
                            url: 'https://github.com/',
                          },
                        ],
                      }))
                    }
                    className="h-8 gap-1 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{t('pages.cv.addLink')}</span>
                  </Button>
                </div>
                <div className="space-y-2.5">
                  {cv.socialLinks.map((social, idx) => (
                    <div
                      key={social.id || idx}
                      className="flex flex-col gap-2 rounded-lg border border-[var(--border-subtle)] p-2.5 sm:flex-row sm:items-center sm:border-0 sm:p-0"
                    >
                      <Input
                        value={social.label}
                        onChange={(e) =>
                          updateCv((prev) => ({
                            ...prev,
                            socialLinks: prev.socialLinks.map((s, i) =>
                              i === idx
                                ? {
                                    ...s,
                                    label: e.target.value,
                                    platform: e.target.value,
                                  }
                                : s,
                            ),
                          }))
                        }
                        placeholder="GitHub / LinkedIn"
                        className="h-9 w-full text-sm sm:w-36 sm:shrink-0"
                      />
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <Input
                          value={social.url}
                          onChange={(e) =>
                            updateCv((prev) => ({
                              ...prev,
                              socialLinks: prev.socialLinks.map((s, i) =>
                                i === idx ? { ...s, url: e.target.value } : s,
                              ),
                            }))
                          }
                          placeholder="https://..."
                          className="h-9 min-w-0 flex-1 text-sm"
                        />
                        <button
                          type="button"
                          aria-label={t('pages.cv.removeSocialAria')}
                          title={t('common.delete')}
                          onClick={() =>
                            updateCv((prev) => ({
                              ...prev,
                              socialLinks: prev.socialLinks.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-md text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CREATIVE BLOCKS CANVAS */}
          {activeTab === 'blocks' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[var(--color-01)]">
                      {t('pages.cv.blocksHeading')}
                    </h2>
                    <p className="text-xs text-[var(--color-05)]">
                      {t('pages.cv.blocksDesc')}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setShowAddPalette((v) => !v)}
                    className="gap-1.5 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:opacity-90"
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t('pages.cv.addBlockBtn')}</span>
                  </Button>
                </div>

                {showAddPalette && (
                  <div className="mt-4 grid grid-cols-1 gap-2 border-t border-[var(--border-subtle)] pt-4 sm:grid-cols-2">
                    {CV_BLOCK_CATALOG.map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => handleAddBlock(item.type)}
                        className="rounded-xl border border-[var(--border-subtle)] p-3 text-left transition-colors hover:border-[var(--color-02)] hover:bg-[var(--surface-accent-soft)]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--color-01)]">
                            {item.label}
                          </span>
                          {item.badge && (
                            <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--color-05)]">
                          {item.shortDesc}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Block Accordion Stack */}
              <div className="space-y-3">
                {cv.blocks.map((block, idx) => {
                  const isExpanded = expandedBlockId === block.id;
                  const catalogEntry = CV_BLOCK_CATALOG.find(
                    (c) => c.type === block.type,
                  );

                  return (
                    <div
                      key={block.id}
                      className={`rounded-2xl border transition-colors ${
                        isExpanded
                          ? 'border-[var(--color-02)] bg-[var(--surface-card)]'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
                      }`}
                    >
                      <div className="flex flex-col gap-2 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-4">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedBlockId(isExpanded ? null : block.id)
                          }
                          className="flex min-h-[40px] w-full min-w-0 flex-1 items-center gap-2.5 text-left sm:min-h-0 sm:w-auto"
                        >
                          {isExpanded ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--brand-accent-ink)]" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-05)]" />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate text-sm font-semibold text-[var(--color-01)]">
                                {block.title ||
                                  catalogEntry?.label ||
                                  block.type}
                              </span>
                              <span className="shrink-0 rounded bg-[var(--surface-media-placeholder)] px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--color-05)]">
                                {block.span === 'half' ? '1/2' : 'Full'}
                              </span>
                            </div>
                            <div className="truncate text-xs text-[var(--color-05)]">
                              {catalogEntry?.label || block.type}
                            </div>
                          </div>
                        </button>

                        <div className="flex shrink-0 items-center justify-end gap-1 border-t border-[var(--border-subtle)] pt-2 sm:border-t-0 sm:pt-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveBlock(idx, -1)}
                            aria-label={t('pages.cv.moveUpAria')}
                            title={t('pages.cv.moveUpAria')}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] disabled:opacity-30 sm:min-h-[32px] sm:min-w-[32px]"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === cv.blocks.length - 1}
                            onClick={() => handleMoveBlock(idx, 1)}
                            aria-label={t('pages.cv.moveDownAria')}
                            title={t('pages.cv.moveDownAria')}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] disabled:opacity-30 sm:min-h-[32px] sm:min-w-[32px]"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateBlock(block.id, {
                                visible: !block.visible,
                              })
                            }
                            aria-label={
                              block.visible
                                ? t('pages.cv.hideBlockAria')
                                : t('pages.cv.showBlockAria')
                            }
                            title={
                              block.visible
                                ? t('pages.cv.hideBlockAria')
                                : t('pages.cv.showBlockAria')
                            }
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] sm:min-h-[32px] sm:min-w-[32px]"
                          >
                            {block.visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5 text-[var(--color-07)]" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDuplicateBlock(idx)}
                            aria-label={t('pages.cv.duplicateBlockAria')}
                            title={t('pages.cv.duplicateBlockAria')}
                            className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-[var(--surface-media-placeholder)] hover:text-[var(--color-01)] sm:min-h-[32px] sm:min-w-[32px]"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteBlock(block.id)}
                            aria-label={t('pages.cv.deleteBlockAria')}
                            title={t('pages.cv.deleteBlockAria')}
                            className="ml-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded text-[var(--color-05)] hover:bg-red-500/10 hover:text-[var(--color-09)] sm:min-h-[32px] sm:min-w-[32px]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="space-y-4 border-t border-[var(--border-subtle)] p-3.5 sm:p-4">
                          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-[var(--color-05)]">
                                {t('pages.cv.blockTitleLabel')}
                              </label>
                              <Input
                                value={block.title}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    title: e.target.value,
                                  })
                                }
                                placeholder={t(
                                  'pages.cv.blockTitlePlaceholder',
                                )}
                                className="h-9 text-sm"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-xs font-medium text-[var(--color-05)]">
                                {t('pages.cv.blockSubtitleLabel')}
                              </label>
                              <Input
                                value={block.subtitle}
                                onChange={(e) =>
                                  handleUpdateBlock(block.id, {
                                    subtitle: e.target.value,
                                  })
                                }
                                placeholder={t(
                                  'pages.cv.blockSubtitlePlaceholder',
                                )}
                                className="h-9 text-sm"
                              />
                            </div>
                          </div>

                          {/* Span & Style controls */}
                          <div className="flex flex-wrap items-center gap-4 rounded-lg bg-[var(--surface-media-placeholder)] px-3 py-2 text-xs">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-[var(--color-05)]">
                                {t('pages.cv.widthLabel')}
                              </span>
                              {(
                                [
                                  {
                                    id: 'full',
                                    label: t('pages.cv.widthFull'),
                                  },
                                  {
                                    id: 'half',
                                    label: t('pages.cv.widthHalf'),
                                  },
                                ] as Array<{
                                  id: CvBlockSpan;
                                  label: string;
                                }>
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      span: opt.id,
                                    })
                                  }
                                  className={`inline-flex min-h-[36px] items-center rounded px-2.5 py-1.5 font-medium sm:min-h-0 sm:px-2 sm:py-0.5 ${
                                    block.span === opt.id
                                      ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-medium text-[var(--color-05)]">
                                {t('pages.cv.styleLabel')}
                              </span>
                              {(
                                [
                                  {
                                    id: 'card',
                                    label: t('pages.cv.styleCard'),
                                  },
                                  {
                                    id: 'bordered',
                                    label: t('pages.cv.styleBordered'),
                                  },
                                  {
                                    id: 'accent',
                                    label: t('pages.cv.styleAccent'),
                                  },
                                  {
                                    id: 'default',
                                    label: t('pages.cv.styleDefault'),
                                  },
                                  {
                                    id: 'minimal',
                                    label: t('pages.cv.styleMinimal'),
                                  },
                                ] as Array<{
                                  id: CvBlockStyleVariant;
                                  label: string;
                                }>
                              ).map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() =>
                                    handleUpdateBlock(block.id, {
                                      styleVariant: opt.id,
                                    })
                                  }
                                  className={`inline-flex min-h-[36px] items-center rounded px-2.5 py-1.5 font-medium sm:min-h-0 sm:px-2 sm:py-0.5 ${
                                    block.styleVariant === opt.id
                                      ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))]'
                                      : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <CvBlockEditor
                            block={block}
                            onChangeData={(nextData) =>
                              handleUpdateBlock(block.id, { data: nextData })
                            }
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: LAYOUT & THEME */}
          {activeTab === 'theme' && (
            <div className="space-y-6 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5">
              {/* Theme Source: Sync with Website vs Pin Custom Preset */}
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-01)]">
                    <Palette className="h-4 w-4 text-[var(--brand-accent-ink)]" />
                    <span>{t('pages.cv.themeModeHeading')}</span>
                  </h2>
                  <span className="rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
                    {themePresets.length}
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label={t('pages.cv.themeModeHeading')}
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={isSyncedTheme}
                    onClick={() =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          themePreset: 'sync',
                          accentMode:
                            prev.theme.accentMode === 'custom'
                              ? 'custom'
                              : 'preset',
                        },
                      }))
                    }
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      isSyncedTheme
                        ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {t('pages.cv.themeModeSync')}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!isSyncedTheme}
                    onClick={() => {
                      const targetPreset = pinnedThemePreset ?? sitePreset;
                      setPresetCategoryTab(
                        getThemePresetMeta(targetPreset).category,
                      );
                      updateCv((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          themePreset: targetPreset,
                          accentMode:
                            prev.theme.accentMode === 'custom'
                              ? 'custom'
                              : 'preset',
                        },
                      }));
                    }}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      !isSyncedTheme
                        ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">
                      {t('pages.cv.themeModePin')}
                    </span>
                  </button>
                </div>

                {isSyncedTheme ? (
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-accent-soft)] p-3.5">
                    <div className="flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full"
                        style={{
                          backgroundColor: liveSiteSwatchCanvas,
                          boxShadow: 'inset 0 0 0 1px rgba(128, 128, 128, 0.3)',
                        }}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: liveSiteSwatchAccent }}
                        />
                      </span>
                      <span className="text-xs font-semibold text-[var(--color-01)]">
                        {t('pages.cv.themeSyncStatus', {
                          name: activeSitePresetName,
                        })}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-05)]">
                      {t('pages.cv.themeSyncHint')}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[var(--color-05)]">
                        {t('pages.cv.themePresetHeading')}
                      </span>
                      <span className="truncate rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
                        {effectivePresetName}
                      </span>
                    </div>

                    {/* 2-Tab Category Switcher: Signature (6) | Iconic Dev (8) */}
                    <div
                      role="tablist"
                      aria-label={t('pages.cv.themePresetHeading')}
                      className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
                    >
                      {(
                        [
                          {
                            id: 'signature' as const,
                            label: t('theme.categories.signature'),
                            count: signaturePresets.length,
                          },
                          {
                            id: 'iconic' as const,
                            label: t('theme.categories.iconic'),
                            count: iconicPresets.length,
                          },
                        ] as const
                      ).map((cat) => {
                        const active = presetCategoryTab === cat.id;
                        return (
                          <button
                            key={cat.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setPresetCategoryTab(cat.id)}
                            className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                                : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                            }`}
                          >
                            <span className="truncate">{cat.label}</span>
                            <span className="rounded-full bg-[var(--surface-media-placeholder)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-05)]">
                              {cat.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* 2-Column Visual Wireframe Micro-Card Grid */}
                    <div
                      role="radiogroup"
                      aria-label={t('pages.cv.themePresetHeading')}
                      className="grid grid-cols-2 gap-2.5"
                    >
                      {displayedPresets.map((item) => {
                        const active = pinnedThemePreset === item.id;
                        const accent = previewCardsDark
                          ? item.swatches.accentDark
                          : item.swatches.accentLight;
                        const accentFg = previewCardsDark
                          ? item.swatches.accentFgDark
                          : item.swatches.accentFgLight;
                        const presetName = t(`theme.presets.${item.id}.name`, {
                          defaultValue: item.name,
                        });
                        const presetTagline = t(
                          `theme.presets.${item.id}.tagline`,
                          {
                            defaultValue: item.taglineVi,
                          },
                        );

                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() =>
                              updateCv((prev) => ({
                                ...prev,
                                theme: {
                                  ...prev.theme,
                                  themePreset: item.id,
                                  accentMode:
                                    prev.theme.accentMode === 'custom'
                                      ? 'custom'
                                      : 'preset',
                                },
                              }))
                            }
                            className={`group relative flex flex-col gap-2 rounded-xl border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-accent-ink)] ${
                              active
                                ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] shadow-sm'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <CvThemeWireframePreview
                              item={item}
                              isDark={previewCardsDark}
                            />
                            <div className="flex items-start justify-between gap-1 px-0.5">
                              <div className="min-w-0">
                                <div className="truncate text-xs font-semibold text-[var(--color-01)]">
                                  {presetName}
                                </div>
                                <div className="mt-0.5 line-clamp-1 text-[11px] text-[var(--color-05)]">
                                  {presetTagline}
                                </div>
                              </div>
                              {active && (
                                <span
                                  aria-hidden="true"
                                  className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                                  style={{
                                    backgroundColor: accent,
                                    color: accentFg,
                                  }}
                                >
                                  <Check className="h-2.5 w-2.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Accent Mode: Preset Accent vs Custom Accent Override */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--color-01)]">
                    {t('pages.cv.accentHeading')}
                  </h3>
                  {effectiveAccentMode === 'custom' && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCv((prev) => ({
                          ...prev,
                          theme: {
                            ...prev.theme,
                            accentMode: 'preset',
                          },
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-accent-ink)] transition-colors hover:border-[var(--color-02)]"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>{t('pages.cv.accentResetBtn')}</span>
                    </button>
                  )}
                </div>

                <div
                  role="radiogroup"
                  aria-label={t('pages.cv.accentHeading')}
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={effectiveAccentMode === 'preset'}
                    onClick={() =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          accentMode: 'preset',
                        },
                      }))
                    }
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      effectiveAccentMode === 'preset'
                        ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: liveEffectiveSwatchAccent }}
                    />
                    <span className="truncate">
                      {t('pages.cv.accentModePreset')}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={effectiveAccentMode === 'custom'}
                    onClick={() =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          accentMode: 'custom',
                          accentColor:
                            prev.theme.accentColor ||
                            effectivePresetMeta.swatches.accentLight,
                        },
                      }))
                    }
                    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      effectiveAccentMode === 'custom'
                        ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <span className="truncate">
                      {t('pages.cv.accentModeCustom')}
                    </span>
                  </button>
                </div>

                {effectiveAccentMode === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {CV_ACCENT_PRESETS.map((presetOpt) => (
                      <button
                        key={presetOpt.hex}
                        type="button"
                        onClick={() =>
                          updateCv((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              accentMode: 'custom',
                              accentColor: presetOpt.hex,
                            },
                          }))
                        }
                        title={presetOpt.name}
                        className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                          (cv.theme.accentColor || '').toLowerCase() ===
                          presetOpt.hex
                            ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] text-[var(--color-01)] shadow-sm'
                            : 'border-[var(--border-subtle)] text-[var(--color-05)] hover:border-[var(--border-strong)] hover:text-[var(--color-01)]'
                        }`}
                      >
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{
                            backgroundColor: presetOpt.hex,
                            boxShadow:
                              'inset 0 0 0 1px rgba(128, 128, 128, 0.25)',
                          }}
                        />
                        <span>{presetOpt.name}</span>
                      </button>
                    ))}
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-xs font-medium text-[var(--color-01)]">
                      <input
                        type="color"
                        value={cv.theme.accentColor || '#0071e3'}
                        onChange={(e) =>
                          updateCv((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              accentMode: 'custom',
                              accentColor: e.target.value,
                            },
                          }))
                        }
                        className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>
                        {t('pages.cv.accentCustom', {
                          hex: cv.theme.accentColor || '#0071e3',
                        })}
                      </span>
                    </label>
                  </div>
                )}
              </div>

              {/* Visitor Light / Dark Polarity */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-sm font-bold text-[var(--color-01)]">
                  {t('pages.cv.visitorPolarityHeading')}
                </h3>
                <div
                  role="radiogroup"
                  aria-label={t('pages.cv.visitorPolarityHeading')}
                  className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--surface-media-placeholder)] p-1"
                >
                  {(
                    [
                      {
                        value: 'auto' as const,
                        label: t('pages.cv.polarityAuto'),
                        Icon: Monitor,
                      },
                      {
                        value: 'light' as const,
                        label: t('pages.cv.polarityLight'),
                        Icon: Sun,
                      },
                      {
                        value: 'dark' as const,
                        label: t('pages.cv.polarityDark'),
                        Icon: Moon,
                      },
                    ] as const
                  ).map(({ value, label, Icon }) => {
                    const active = activeVisitorPolarity === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() =>
                          updateCv((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, visitorPolarity: value },
                          }))
                        }
                        className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-[var(--surface-card)] text-[var(--color-01)] shadow-sm'
                            : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout Presets */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="flex items-center gap-2 text-sm font-bold text-[var(--color-01)]">
                  <LayoutGrid className="h-4 w-4 text-[var(--brand-accent-ink)]" />
                  <span>{t('pages.cv.layoutHeading')}</span>
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        id: 'apple',
                        title: 'Apple Showcase',
                        desc: t('pages.cv.layoutAppleDesc'),
                        badge: 'Apple HIG',
                      },
                      {
                        id: 'editorial',
                        title: 'Editorial',
                        desc: t('pages.cv.layoutEditorialDesc'),
                      },
                      {
                        id: 'split',
                        title: 'Split Sidebar',
                        desc: t('pages.cv.layoutSplitDesc'),
                      },
                      {
                        id: 'bento',
                        title: 'Bento Grid',
                        desc: t('pages.cv.layoutBentoDesc'),
                      },
                      {
                        id: 'minimal',
                        title: 'Minimal Print',
                        desc: t('pages.cv.layoutMinimalDesc'),
                      },
                    ] as Array<{
                      id: CvLayoutPreset;
                      title: string;
                      desc: string;
                      badge?: string;
                    }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateCv((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, layout: opt.id },
                        }))
                      }
                      className={`rounded-xl border p-3.5 text-left transition-colors ${
                        opt.id === 'apple' ? 'sm:col-span-2' : ''
                      } ${
                        cv.theme.layout === opt.id
                          ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)]'
                          : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[var(--color-01)]">
                          {opt.title}
                        </span>
                        {opt.badge && (
                          <span className="rounded-full bg-[var(--surface-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-accent-ink)]">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--color-05)]">
                        {opt.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Cover Banner Style */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <h3 className="text-sm font-bold text-[var(--color-01)]">
                  {t('pages.cv.coverHeading')}
                </h3>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      { id: 'apple_mesh', label: 'Apple Keynote Glow' },
                      { id: 'aurora', label: 'Aurora Glow' },
                      { id: 'grid', label: 'Blueprint Grid' },
                      { id: 'editorial', label: 'Editorial Bar' },
                      { id: 'minimal', label: t('pages.cv.coverMinimal') },
                    ] as Array<{ id: CvCoverStyle; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        updateCv((prev) => ({
                          ...prev,
                          theme: { ...prev.theme, coverStyle: opt.id },
                        }))
                      }
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        cv.theme.coverStyle === opt.id
                          ? 'border-[var(--color-02)] bg-[var(--surface-accent-soft)] text-[var(--brand-accent-ink)]'
                          : 'border-[var(--border-subtle)] text-[var(--color-05)] hover:border-[var(--border-strong)] hover:text-[var(--color-01)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <InlineImageField
                  label={t('pages.cv.coverImageLabel')}
                  value={cv.theme.coverImageUrl}
                  onChange={(url) =>
                    updateCv((prev) => ({
                      ...prev,
                      theme: { ...prev.theme, coverImageUrl: url },
                    }))
                  }
                />
              </div>

              {/* Display switches */}
              <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
                  <div>
                    <div className="text-sm font-semibold text-[var(--color-01)]">
                      {t('pages.cv.showPostsTitle')}
                    </div>
                    <div className="text-xs text-[var(--color-05)]">
                      {t('pages.cv.showPostsDesc')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cv.theme.showPosts}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, showPosts: e.target.checked },
                      }))
                    }
                    className="h-4 w-4"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] p-3.5">
                  <div>
                    <div className="text-sm font-semibold text-[var(--color-01)]">
                      {t('pages.cv.compactModeTitle')}
                    </div>
                    <div className="text-xs text-[var(--color-05)]">
                      {t('pages.cv.compactModeDesc')}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={cv.theme.compactMode}
                    onChange={(e) =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: {
                          ...prev.theme,
                          compactMode: e.target.checked,
                        },
                      }))
                    }
                    className="h-4 w-4"
                  />
                </label>
              </div>
            </div>
          )}
        </section>

        {/* Right Live Preview Pane (unmounted in editor-only view to avoid hidden-tree re-renders) */}
        {shouldMountPreview && (
          <section
            className={`min-w-0 ${
              mobileViewMode === 'editor' ? 'hidden' : 'block'
            } ${
              viewMode === 'editor'
                ? 'lg:hidden'
                : viewMode === 'preview'
                  ? 'lg:col-span-12 lg:block'
                  : 'lg:col-span-7 lg:block'
            }`}
          >
            <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--surface-media-placeholder)] px-3.5 py-2.5 text-xs text-[var(--color-05)] sm:px-4">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-400/80" />
                  <span className="ml-1 truncate font-medium text-[var(--color-01)]">
                    {t('pages.cv.livePreviewLabel')} - {fullPublicUrl}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Active CV Theme Badge */}
                  <span className="inline-flex max-w-[180px] items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-01)]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: liveEffectiveSwatchAccent }}
                    />
                    <span className="truncate">{effectivePresetName}</span>
                  </span>

                  {/* Active Layout Badge */}
                  <span className="shrink-0 rounded-full bg-[var(--surface-accent-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-accent-ink)]">
                    {cv.theme.layout === 'apple'
                      ? 'Apple Showcase'
                      : cv.theme.layout}
                  </span>

                  {/* Preview Polarity Switcher: Auto | Light | Dark | Print */}
                  <div
                    role="radiogroup"
                    aria-label={t('pages.cv.previewThemeLabel')}
                    className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-0.5"
                  >
                    {(
                      [
                        {
                          value: 'auto' as const,
                          label: t('pages.cv.polarityAuto'),
                          Icon: Monitor,
                        },
                        {
                          value: 'light' as const,
                          label: t('pages.cv.polarityLight'),
                          Icon: Sun,
                        },
                        {
                          value: 'dark' as const,
                          label: t('pages.cv.polarityDark'),
                          Icon: Moon,
                        },
                        {
                          value: 'print' as const,
                          label: t('pages.cv.polarityPrint'),
                          Icon: Printer,
                        },
                      ] as const
                    ).map(({ value, label, Icon }) => {
                      const active = previewPolarity === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          title={label}
                          onClick={() => setPreviewPolarity(value)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] shadow-sm'
                              : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                          }`}
                        >
                          <Icon className="h-3 w-3 shrink-0" />
                          <span className="hidden sm:inline">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
              <div className="lg:max-h-[calc(100dvh-175px)] lg:overflow-y-auto">
                <CvRenderer
                  user={user}
                  cv={deferredCv ?? cv}
                  posts={posts}
                  isPreview
                  previewPolarity={previewPolarity}
                />
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
