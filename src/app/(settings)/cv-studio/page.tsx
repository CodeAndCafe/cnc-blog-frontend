'use client';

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
  Palette,
  PanelLeft,
  Plus,
  Save,
  Sparkles,
  Trash2,
  UserRound,
  Wand2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';

import '@/styles/cv.scss';

import CvBlockEditor, { InlineImageField } from '@/components/cv/CvBlockEditor';
import CvRenderer from '@/components/cv/CvRenderer';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';

import { getMyCvRequest, saveMyCvRequest } from '@/requests/cv';
import { isApiError } from '@/utils/error';

import {
  type CvBlockSpan,
  type CvBlockStyleVariant,
  type CvBlockType,
  type CvCoverStyle,
  type CvLayoutPreset,
  type ICvBlock,
  type ICvProfile,
  type IPublicUserSummary,
  createDefaultBlock,
  CV_ACCENT_PRESETS,
  CV_BLOCK_CATALOG,
  CV_TEMPLATES,
  uid,
} from '@/types/model/cv';
import type { IPostItem } from '@/types/model/posts';

type StudioTab = 'identity' | 'blocks' | 'theme';
type ViewMode = 'split' | 'editor' | 'preview';

const AVATAR_QUICK_SEEDS = ['cnc', 'builder', 'designer', 'rust', 'editorial'];

export default function CvStudioPage() {
  const router = useRouter();
  const [, setCookie] = useCookies(['username']);

  const [user, setUser] = useState<IPublicUserSummary | null>(null);
  const [cv, setCv] = useState<ICvProfile | null>(null);
  const [posts, setPosts] = useState<IPostItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [syncAccountProfile, setSyncAccountProfile] = useState(true);

  const [activeTab, setActiveTab] = useState<StudioTab>('blocks');
  const [viewMode, setViewMode] = useState<ViewMode>('split');
  const [expandedBlockId, setExpandedBlockId] = useState<string | null>(null);
  const [showTemplateMenu, setShowTemplateMenu] = useState(false);
  const [showAddPalette, setShowAddPalette] = useState(false);

  const [statusBanner, setStatusBanner] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [origin, setOrigin] = useState('');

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
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg =
          isApiError(err) && err.message
            ? err.message
            : 'Vui lòng đăng nhập để mở CV Studio.';
        setStatusBanner({ kind: 'error', text: msg });
        if (
          isApiError(err) &&
          (err.message?.toLowerCase().includes('authorized') ||
            err.message?.toLowerCase().includes('token'))
        ) {
          router.replace('/login?redirect=/cv-studio');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [router, setCookie]);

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
      setDirty(false);
      setStatusBanner({
        kind: 'success',
        text: `Đã lưu CV thành công! Trang công khai của bạn đang hoạt động tại /${res.user.username}`,
      });
    } catch (err: unknown) {
      const msg =
        isApiError(err) && err.message
          ? err.message
          : 'Không thể lưu CV. Vui lòng thử lại.';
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
        title: original.title ? `${original.title} (Bản sao)` : '',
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
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-6 py-8">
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
      <main className="mx-auto flex max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
        <Sparkles className="h-10 w-10 text-[var(--color-02)]" />
        <h1 className="text-2xl font-bold text-[var(--color-01)]">
          CV Studio yêu cầu đăng nhập
        </h1>
        <p className="text-sm text-[var(--color-05)]">
          {statusBanner?.text ||
            'Đăng nhập vào tài khoản CNC Blog để biến trang cá nhân của bạn thành CV trực tuyến.'}
        </p>
        <Link href="/login?redirect=/cv-studio">
          <Button>Đăng nhập ngay</Button>
        </Link>
      </main>
    );
  }

  const publicPath = `/${user.username}`;
  const fullPublicUrl = origin ? `${origin}${publicPath}` : publicPath;

  return (
    <main className="flex flex-1 flex-col">
      {/* Sticky Studio Command Bar */}
      <div className="border-[var(--border-color-01)]/20 bg-[var(--color-11)]/95 sticky top-[68px] z-20 border-b backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <div className="bg-[var(--color-02)]/15 flex h-8 w-8 items-center justify-center rounded-lg text-[var(--color-02)]">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-sm font-bold leading-tight text-[var(--color-01)] md:text-base">
                  CV Studio
                </h1>
                <div className="flex items-center gap-1.5 text-xs text-[var(--color-05)]">
                  <span className="max-w-[200px] truncate font-medium text-[var(--color-02)] sm:max-w-[300px]">
                    {fullPublicUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPublicUrl}
                    title="Sao chép đường dẫn CV"
                    className="hover:text-[var(--color-01)]"
                  >
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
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
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                cv.isPublished
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-400'
              }`}
            >
              {cv.isPublished ? (
                <>
                  <Globe className="h-3.5 w-3.5" />
                  <span>Công khai tại {publicPath}</span>
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span>Đang ẩn (Riêng tư)</span>
                </>
              )}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Template Picker */}
            <div className="relative">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTemplateMenu((v) => !v)}
                className="gap-1.5"
              >
                <Wand2 className="h-3.5 w-3.5" />
                <span>Mẫu CV</span>
              </Button>
              {showTemplateMenu && (
                <div className="border-[var(--border-color-01)]/25 absolute right-0 mt-2 w-80 rounded-xl border bg-[var(--color-11)] p-2 shadow-2xl">
                  <div className="px-2.5 py-1.5 text-xs font-semibold text-[var(--color-05)]">
                    Chọn mẫu khởi tạo nhanh
                  </div>
                  {CV_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => handleApplyTemplate(tpl.id)}
                      className="hover:bg-[var(--color-01)]/5 w-full rounded-lg px-2.5 py-2 text-left transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--color-01)]">
                          {tpl.name}
                        </span>
                        {tpl.id === 'apple-keynote' && (
                          <span className="rounded-full bg-[#0071e3]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0071e3] dark:text-[#60a5fa]">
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

            {/* View mode toggle */}
            <div className="border-[var(--border-color-01)]/25 hidden items-center rounded-lg border p-0.5 md:flex">
              {(
                [
                  { id: 'editor', icon: PanelLeft, label: 'Soạn' },
                  { id: 'split', icon: Columns2, label: 'Song song' },
                  { id: 'preview', icon: Eye, label: 'Xem trước' },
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
                        ? 'bg-[var(--color-02)] text-white'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <Link href={publicPath} target="_blank">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Xem {publicPath}</span>
              </Button>
            </Link>

            <Button
              type="button"
              size="sm"
              disabled={saving}
              onClick={handleSave}
              className="hover:bg-[var(--color-02)]/90 gap-1.5 bg-[var(--color-02)] text-white"
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saving ? 'Đang lưu...' : dirty ? 'Lưu CV *' : 'Lưu CV'}
              </span>
            </Button>
          </div>
        </div>
      </div>

      {/* Status notification */}
      {statusBanner && (
        <div
          className={`border-b px-4 py-2.5 text-center text-sm ${
            statusBanner.kind === 'success'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300'
          }`}
        >
          <span>{statusBanner.text}</span>
          {statusBanner.kind === 'success' && (
            <Link href={publicPath} className="ml-2 font-semibold underline">
              Mở trang CV ngay ↗
            </Link>
          )}
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="mx-auto grid w-full max-w-[1520px] flex-1 grid-cols-1 gap-6 px-4 py-6 md:px-6 lg:grid-cols-12">
        {/* Left Editor Panel */}
        {viewMode !== 'preview' && (
          <section
            className={`space-y-5 ${
              viewMode === 'editor'
                ? 'mx-auto w-full max-w-4xl lg:col-span-12'
                : 'lg:col-span-5'
            }`}
          >
            {/* 3 Studio Tabs */}
            <div className="border-[var(--border-color-01)]/20 bg-[var(--color-01)]/[0.03] grid grid-cols-3 gap-1.5 rounded-xl border p-1">
              {(
                [
                  { id: 'identity', label: 'Hồ sơ', icon: UserRound },
                  {
                    id: 'blocks',
                    label: `Khối (${cv.blocks.length})`,
                    icon: Layers,
                  },
                  { id: 'theme', label: 'Giao diện', icon: Palette },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition-all sm:text-sm ${
                      active
                        ? 'bg-[var(--color-11)] text-[var(--color-02)] shadow-sm'
                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: IDENTITY & CONTACT */}
            {activeTab === 'identity' && (
              <div className="border-[var(--border-color-01)]/20 space-y-5 rounded-2xl border p-5">
                <div className="space-y-3">
                  <h2 className="text-base font-bold text-[var(--color-01)]">
                    Thông tin cá nhân & Danh tính
                  </h2>
                  <InlineImageField
                    label="Ảnh đại diện (Avatar)"
                    value={cv.avatarUrl}
                    onChange={(url) =>
                      updateCv((prev) => ({ ...prev, avatarUrl: url }))
                    }
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-[var(--color-05)]">
                      Chọn nhanh avatar:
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
                          className="border-[var(--border-color-01)]/25 rounded-full border px-2.5 py-0.5 text-xs capitalize text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-02)]"
                        >
                          {seed}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--color-05)]">
                        Họ và tên hiển thị
                      </label>
                      <Input
                        value={cv.fullName}
                        onChange={(e) =>
                          updateCv((prev) => ({
                            ...prev,
                            fullName: e.target.value,
                          }))
                        }
                        placeholder="Nguyễn Văn A"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-[var(--color-05)]">
                        Trạng thái sẵn sàng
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
                      Chức danh / Headline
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
                      Câu châm ngôn / Tagline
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
                      Giới thiệu ngắn (Bio)
                    </label>
                    <Textarea
                      value={cv.bio}
                      onChange={(e) =>
                        updateCv((prev) => ({ ...prev, bio: e.target.value }))
                      }
                      rows={4}
                      placeholder="Giới thiệu bản thân, thế mạnh và mục tiêu nghề nghiệp..."
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 pt-1 text-xs text-[var(--color-05)]">
                    <input
                      type="checkbox"
                      checked={syncAccountProfile}
                      onChange={(e) => setSyncAccountProfile(e.target.checked)}
                    />
                    <span>
                      Đồng bộ Họ tên & Avatar về hồ sơ tài khoản chính khi lưu
                    </span>
                  </label>
                </div>

                <div className="border-[var(--border-color-01)]/15 space-y-3 border-t pt-4">
                  <h3 className="text-sm font-bold text-[var(--color-01)]">
                    Thông tin liên hệ công khai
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
                      placeholder="Địa điểm (VD: Hà Nội, Việt Nam)"
                    />
                    <Input
                      value={cv.publicEmail}
                      onChange={(e) =>
                        updateCv((prev) => ({
                          ...prev,
                          publicEmail: e.target.value,
                        }))
                      }
                      placeholder="Email công khai"
                    />
                    <Input
                      value={cv.phone}
                      onChange={(e) =>
                        updateCv((prev) => ({ ...prev, phone: e.target.value }))
                      }
                      placeholder="Số điện thoại"
                    />
                    <Input
                      value={cv.website}
                      onChange={(e) =>
                        updateCv((prev) => ({
                          ...prev,
                          website: e.target.value,
                        }))
                      }
                      placeholder="Website cá nhân (https://...)"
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
                    placeholder="Link tải file PDF CV ngoài (tuỳ chọn — trang CV đã có nút In/Xuất PDF sẵn)"
                  />
                </div>

                {/* Social Links */}
                <div className="border-[var(--border-color-01)]/15 space-y-3 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[var(--color-01)]">
                      Mạng xã hội & Hồ sơ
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
                      <span>Thêm link</span>
                    </Button>
                  </div>
                  <div className="space-y-2">
                    {cv.socialLinks.map((social, idx) => (
                      <div
                        key={social.id || idx}
                        className="flex items-center gap-2"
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
                          className="h-9 w-36 text-sm"
                        />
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
                          className="h-9 flex-1 text-sm"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateCv((prev) => ({
                              ...prev,
                              socialLinks: prev.socialLinks.filter(
                                (_, i) => i !== idx,
                              ),
                            }))
                          }
                          className="p-1.5 text-[var(--color-05)] hover:text-red-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: CREATIVE BLOCKS CANVAS */}
            {activeTab === 'blocks' && (
              <div className="space-y-4">
                <div className="border-[var(--border-color-01)]/20 rounded-2xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-[var(--color-01)]">
                        Các khối nội dung trên CV
                      </h2>
                      <p className="text-xs text-[var(--color-05)]">
                        Thêm, kéo thứ tự, chia cột Full/Half hoặc kết hợp nhiều
                        khối tự do theo ý muốn.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setShowAddPalette((v) => !v)}
                      className="hover:bg-[var(--color-02)]/90 gap-1.5 bg-[var(--color-02)] text-white"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Thêm khối sáng chế</span>
                    </Button>
                  </div>

                  {showAddPalette && (
                    <div className="border-[var(--border-color-01)]/15 mt-4 grid grid-cols-1 gap-2 border-t pt-4 sm:grid-cols-2">
                      {CV_BLOCK_CATALOG.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => handleAddBlock(item.type)}
                          className="border-[var(--border-color-01)]/20 hover:bg-[var(--color-02)]/5 rounded-xl border p-3 text-left transition-all hover:border-[var(--color-02)]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--color-01)]">
                              {item.label}
                            </span>
                            {item.badge && (
                              <span className="shrink-0 rounded-full bg-[#0071e3]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0071e3] dark:text-[#60a5fa]">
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
                            ? 'border-[var(--color-02)]/60 bg-[var(--color-11)]'
                            : 'border-[var(--border-color-01)]/20 bg-[var(--color-11)]/70'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedBlockId(isExpanded ? null : block.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-[var(--color-05)]" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-semibold text-[var(--color-01)]">
                                  {block.title ||
                                    catalogEntry?.label ||
                                    block.type}
                                </span>
                                <span className="bg-[var(--color-01)]/5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase text-[var(--color-05)]">
                                  {block.span === 'half' ? '1/2' : 'Full'}
                                </span>
                              </div>
                              <div className="truncate text-xs text-[var(--color-05)]">
                                {catalogEntry?.label || block.type}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveBlock(idx, -1)}
                              title="Đưa lên trên"
                              className="hover:bg-[var(--color-01)]/5 rounded p-1.5 text-[var(--color-05)] hover:text-[var(--color-01)] disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === cv.blocks.length - 1}
                              onClick={() => handleMoveBlock(idx, 1)}
                              title="Đưa xuống dưới"
                              className="hover:bg-[var(--color-01)]/5 rounded p-1.5 text-[var(--color-05)] hover:text-[var(--color-01)] disabled:opacity-30"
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
                              title={block.visible ? 'Ẩn khối' : 'Hiện khối'}
                              className="hover:bg-[var(--color-01)]/5 rounded p-1.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
                            >
                              {block.visible ? (
                                <Eye className="h-3.5 w-3.5" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5 text-amber-500" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicateBlock(idx)}
                              title="Nhân bản khối"
                              className="hover:bg-[var(--color-01)]/5 rounded p-1.5 text-[var(--color-05)] hover:text-[var(--color-01)]"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteBlock(block.id)}
                              title="Xoá khối"
                              className="rounded p-1.5 text-[var(--color-05)] hover:bg-red-500/10 hover:text-red-500"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-[var(--border-color-01)]/15 space-y-4 border-t p-4">
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <div className="space-y-1">
                                <label className="text-xs font-medium text-[var(--color-05)]">
                                  Tiêu đề khối
                                </label>
                                <Input
                                  value={block.title}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      title: e.target.value,
                                    })
                                  }
                                  placeholder="Tiêu đề hiển thị"
                                  className="h-9 text-sm"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-xs font-medium text-[var(--color-05)]">
                                  Phụ đề ngắn
                                </label>
                                <Input
                                  value={block.subtitle}
                                  onChange={(e) =>
                                    handleUpdateBlock(block.id, {
                                      subtitle: e.target.value,
                                    })
                                  }
                                  placeholder="Mô tả phụ (tuỳ chọn)"
                                  className="h-9 text-sm"
                                />
                              </div>
                            </div>

                            {/* Span & Style controls */}
                            <div className="bg-[var(--color-01)]/[0.03] flex flex-wrap items-center gap-4 rounded-lg px-3 py-2 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="font-medium text-[var(--color-05)]">
                                  Độ rộng:
                                </span>
                                {(
                                  [
                                    { id: 'full', label: 'Toàn hàng' },
                                    { id: 'half', label: 'Nửa cột' },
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
                                    className={`rounded px-2 py-0.5 font-medium ${
                                      block.span === opt.id
                                        ? 'bg-[var(--color-02)] text-white'
                                        : 'text-[var(--color-05)] hover:text-[var(--color-01)]'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                ))}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium text-[var(--color-05)]">
                                  Kiểu khung:
                                </span>
                                {(
                                  [
                                    { id: 'card', label: 'Thẻ nổi' },
                                    { id: 'bordered', label: 'Viền mảnh' },
                                    { id: 'accent', label: 'Nhấn màu' },
                                    { id: 'default', label: 'Đường kẻ' },
                                    { id: 'minimal', label: 'Tối giản' },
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
                                    className={`rounded px-2 py-0.5 font-medium ${
                                      block.styleVariant === opt.id
                                        ? 'bg-[var(--color-02)] text-white'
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
              <div className="border-[var(--border-color-01)]/20 space-y-6 rounded-2xl border p-5">
                <div className="space-y-3">
                  <h2 className="flex items-center gap-2 text-base font-bold text-[var(--color-01)]">
                    <LayoutGrid className="h-4 w-4 text-[var(--color-02)]" />
                    <span>Bố cục trang CV</span>
                  </h2>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: 'apple',
                          title: 'Apple Showcase',
                          desc: 'Keynote Hero, thanh Liquid Glass nổi, chữ SF Pro & tương phản chuẩn Apple HIG',
                          badge: 'Apple HIG',
                        },
                        {
                          id: 'editorial',
                          title: 'Editorial',
                          desc: 'Tạp chí tinh gọn, đồng điệu với CNC Blog',
                        },
                        {
                          id: 'split',
                          title: 'Split Sidebar',
                          desc: 'Cột hồ sơ cố định bên trái + canvas bên phải',
                        },
                        {
                          id: 'bento',
                          title: 'Bento Grid',
                          desc: 'Lưới thẻ mô-đun Full/Half hiện đại',
                        },
                        {
                          id: 'minimal',
                          title: 'Minimal Print',
                          desc: 'CV cổ điển tối giản, tối ưu in A4 PDF',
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
                        className={`rounded-xl border p-3.5 text-left transition-all ${
                          opt.id === 'apple' ? 'sm:col-span-2' : ''
                        } ${
                          cv.theme.layout === opt.id
                            ? 'bg-[var(--color-02)]/10 border-[var(--color-02)]'
                            : 'border-[var(--border-color-01)]/25 hover:border-[var(--color-02)]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[var(--color-01)]">
                            {opt.title}
                          </span>
                          {opt.badge && (
                            <span className="rounded-full bg-[#0071e3]/15 px-2 py-0.5 text-[10px] font-semibold text-[#0071e3] dark:text-[#60a5fa]">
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
                <div className="border-[var(--border-color-01)]/15 space-y-3 border-t pt-4">
                  <h3 className="text-sm font-bold text-[var(--color-01)]">
                    Phong cách ảnh bìa (Cover)
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {(
                      [
                        { id: 'apple_mesh', label: 'Apple Keynote Glow' },
                        { id: 'aurora', label: 'Aurora Glow' },
                        { id: 'grid', label: 'Blueprint Grid' },
                        { id: 'editorial', label: 'Editorial Bar' },
                        { id: 'minimal', label: 'Không cover' },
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
                        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                          cv.theme.coverStyle === opt.id
                            ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                            : 'border-[var(--border-color-01)]/25 text-[var(--color-05)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <InlineImageField
                    label="Hoặc tải ảnh bìa tuỳ chỉnh riêng (Cover Image)"
                    value={cv.theme.coverImageUrl}
                    onChange={(url) =>
                      updateCv((prev) => ({
                        ...prev,
                        theme: { ...prev.theme, coverImageUrl: url },
                      }))
                    }
                  />
                </div>

                {/* Accent Color */}
                <div className="border-[var(--border-color-01)]/15 space-y-3 border-t pt-4">
                  <h3 className="text-sm font-bold text-[var(--color-01)]">
                    Màu nhấn thương hiệu cá nhân (Accent Color)
                  </h3>
                  <div className="flex flex-wrap items-center gap-2.5">
                    {CV_ACCENT_PRESETS.map((preset) => (
                      <button
                        key={preset.hex}
                        type="button"
                        onClick={() =>
                          updateCv((prev) => ({
                            ...prev,
                            theme: { ...prev.theme, accentColor: preset.hex },
                          }))
                        }
                        title={preset.name}
                        className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-all ${
                          cv.theme.accentColor.toLowerCase() === preset.hex
                            ? 'border-[var(--color-01)] shadow-sm'
                            : 'border-[var(--border-color-01)]/25'
                        }`}
                      >
                        <span
                          className="h-3.5 w-3.5 rounded-full"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.name}</span>
                      </button>
                    ))}
                    <label className="border-[var(--border-color-01)]/25 inline-flex cursor-pointer items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium">
                      <input
                        type="color"
                        value={cv.theme.accentColor}
                        onChange={(e) =>
                          updateCv((prev) => ({
                            ...prev,
                            theme: {
                              ...prev.theme,
                              accentColor: e.target.value,
                            },
                          }))
                        }
                        className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>Tuỳ chọn ({cv.theme.accentColor})</span>
                    </label>
                  </div>
                </div>

                {/* Display switches */}
                <div className="border-[var(--border-color-01)]/15 space-y-3 border-t pt-4">
                  <label className="border-[var(--border-color-01)]/20 flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5">
                    <div>
                      <div className="text-sm font-semibold text-[var(--color-01)]">
                        Hiển thị bài viết CNC Blog của tôi trên CV
                      </div>
                      <div className="text-xs text-[var(--color-05)]">
                        Tự động gắn các bài viết bạn đã xuất bản vào cuối trang
                        CV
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

                  <label className="border-[var(--border-color-01)]/20 flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5">
                    <div>
                      <div className="text-sm font-semibold text-[var(--color-01)]">
                        Chế độ thu gọn (Compact Mode)
                      </div>
                      <div className="text-xs text-[var(--color-05)]">
                        Giảm khoảng trống lề để hiển thị nhiều nội dung hơn trên
                        một màn hình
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
        )}

        {/* Right Live Preview Pane */}
        {viewMode !== 'editor' && (
          <section
            className={`${
              viewMode === 'preview' ? 'lg:col-span-12' : 'lg:col-span-7'
            }`}
          >
            <div className="border-[var(--border-color-01)]/25 overflow-hidden rounded-2xl border bg-[var(--color-11)] shadow-sm">
              <div className="border-[var(--border-color-01)]/15 bg-[var(--color-01)]/[0.03] flex items-center justify-between border-b px-4 py-2.5 text-xs text-[var(--color-05)]">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                  <span className="ml-2 font-medium text-[var(--color-01)]">
                    Live Preview — {fullPublicUrl}
                  </span>
                </div>
                <span className="bg-[var(--color-02)]/15 rounded-full px-2.5 py-0.5 text-[11px] font-semibold text-[var(--color-02)]">
                  {cv.theme.layout === 'apple'
                    ? 'Apple Showcase'
                    : cv.theme.layout}
                </span>
              </div>
              <div className="max-h-[calc(100vh-175px)] overflow-y-auto">
                <CvRenderer user={user} cv={cv} posts={posts} isPreview />
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
