import { Link, useNavigate } from '@tanstack/react-router';
import { Layers, Palette, Sparkles, UserRound } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';
import {
  getThemePresetMeta,
  isValidThemePreset,
  THEME_PRESETS,
  type ThemePresetCategory,
  type ThemePresetId,
} from '@/lib/theme-presets';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import { setProfileMeta, useDispatch } from '@/store/auth.store';

import { useTheme } from '@/providers/theme-provider';
import { getMyCvRequest, saveMyCvRequest } from '@/requests/cv';
import { isApiError } from '@/utils/error';

import { CvBlocksTab } from './CvBlocksTab';
import { CvIdentityTab } from './CvIdentityTab';
import { CvLivePreviewPane } from './CvLivePreviewPane';
import { CvStudioCommandBar } from './CvStudioCommandBar';
import { CvThemeTab } from './CvThemeTab';
import type { StatusBannerState, StudioTab, ViewMode } from './types';

import {
  createDefaultBlock,
  CV_TEMPLATES,
  type CvBlockType,
  type CvPreviewPolarity,
  type CvVisitorPolarity,
  type ICvBlock,
  type ICvProfile,
  type IPublicUserSummary,
  uid,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

export default function CvStudioPage() {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [, setCookie] = useCookies(['username']);
  const { preset: sitePreset, resolvedTheme } = useTheme();
  const themePresets = THEME_PRESETS;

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

  const [statusBanner, setStatusBanner] = useState<StatusBannerState | null>(
    null,
  );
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
    const preset = CV_TEMPLATES.find((tpl) => tpl.id === templateId);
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
      <CvStudioCommandBar
        username={user.username}
        publicPath={publicPath}
        fullPublicUrl={fullPublicUrl}
        isPublished={cv.isPublished}
        copiedUrl={copiedUrl}
        showTemplateMenu={showTemplateMenu}
        viewMode={viewMode}
        mobileViewMode={mobileViewMode}
        saving={saving}
        dirty={dirty}
        statusBanner={statusBanner}
        onCopyPublicUrl={() => void handleCopyPublicUrl()}
        onTogglePublished={() =>
          updateCv((prev) => ({
            ...prev,
            isPublished: !prev.isPublished,
          }))
        }
        onToggleTemplateMenu={() => setShowTemplateMenu((v) => !v)}
        onApplyTemplate={handleApplyTemplate}
        onChangeViewMode={setViewMode}
        onChangeMobileViewMode={setMobileViewMode}
        onSave={() => void handleSave()}
      />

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

          {activeTab === 'identity' && (
            <CvIdentityTab
              cv={cv}
              username={user.username}
              syncAccountProfile={syncAccountProfile}
              onChangeSyncAccountProfile={setSyncAccountProfile}
              updateCv={updateCv}
            />
          )}

          {activeTab === 'blocks' && (
            <CvBlocksTab
              blocks={cv.blocks}
              expandedBlockId={expandedBlockId}
              showAddPalette={showAddPalette}
              onToggleAddPalette={() => setShowAddPalette((v) => !v)}
              onToggleExpand={setExpandedBlockId}
              onAddBlock={handleAddBlock}
              onUpdateBlock={handleUpdateBlock}
              onMoveBlock={handleMoveBlock}
              onDuplicateBlock={handleDuplicateBlock}
              onDeleteBlock={handleDeleteBlock}
            />
          )}

          {activeTab === 'theme' && (
            <CvThemeTab
              cv={cv}
              sitePreset={sitePreset}
              themePresetsCount={themePresets.length}
              signaturePresets={signaturePresets}
              iconicPresets={iconicPresets}
              presetCategoryTab={presetCategoryTab}
              pinnedThemePreset={pinnedThemePreset}
              isSyncedTheme={isSyncedTheme}
              effectivePresetMeta={effectivePresetMeta}
              activeSitePresetName={activeSitePresetName}
              effectivePresetName={effectivePresetName}
              activeVisitorPolarity={activeVisitorPolarity}
              previewCardsDark={previewCardsDark}
              liveEffectiveSwatchAccent={liveEffectiveSwatchAccent}
              liveSiteSwatchAccent={liveSiteSwatchAccent}
              liveSiteSwatchCanvas={liveSiteSwatchCanvas}
              onChangePresetCategoryTab={setPresetCategoryTab}
              updateCv={updateCv}
            />
          )}
        </section>

        {/* Right Live Preview Pane (unmounted in editor-only view to avoid hidden-tree re-renders) */}
        {shouldMountPreview && (
          <CvLivePreviewPane
            user={user}
            cv={cv}
            deferredCv={deferredCv}
            posts={posts}
            viewMode={viewMode}
            mobileViewMode={mobileViewMode}
            fullPublicUrl={fullPublicUrl}
            effectivePresetName={effectivePresetName}
            liveEffectiveSwatchAccent={liveEffectiveSwatchAccent}
            previewPolarity={previewPolarity}
            onChangePreviewPolarity={setPreviewPolarity}
          />
        )}
      </div>
    </main>
  );
}
