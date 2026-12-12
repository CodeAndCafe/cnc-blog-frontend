import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import {
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  Calendar,
  Check,
  Copy,
  EyeOff,
  HelpCircle,
  Layers,
  Lock,
  MapPin,
  Pencil,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  TrendingUp,
  UserCircle2,
  Wallet,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import { hasAuthSession, requireAuthGuard } from '@/lib/auth-guard';

import InterviewComposerModal from '@/components/interviews/InterviewComposerModal';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

import {
  deleteInterviewRequest,
  getInterviewsRequest,
  toggleInterviewHelpfulRequest,
} from '@/requests/interviews';
import { isApiError } from '@/utils/error';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import {
  type IInterviewItem,
  type IInterviewStats,
  type InterviewSortMode,
  getDifficultyBadgeClasses,
  getDifficultyLabel,
  getOutcomeBadgeClasses,
  getOutcomeLabel,
  INTERVIEW_DIFFICULTIES,
  INTERVIEW_OUTCOMES,
  isAuthFailureMessage,
} from '@/types/model/interview';

export const Route = createFileRoute('/interviews/')({
  beforeLoad: () => requireAuthGuard('/interviews'),
  head: () => ({
    meta: [
      { title: 'Interview Experiences | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
  }),
  component: InterviewsHubPage,
});

function stripHtmlForPreview(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function toDateTimeAttr(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}(-\d{2})?$/.test(trimmed)) {
    return trimmed;
  }
  const mmYyyy = /^(\d{1,2})\/(\d{4})$/.exec(trimmed);
  if (mmYyyy) {
    return `${mmYyyy[2]}-${mmYyyy[1].padStart(2, '0')}`;
  }
  const parsedMs = Date.parse(trimmed);
  if (!Number.isNaN(parsedMs)) {
    return new Date(parsedMs).toISOString();
  }
  return undefined;
}

function InterviewsHubPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [cookies, , removeCookie] = useCookies([
    'accessToken',
    'ssoToken',
    'refreshToken',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [interviews, setInterviews] = useState<IInterviewItem[]>([]);
  const [stats, setStats] = useState<IInterviewStats>({
    total: 0,
    companiesCount: 0,
    offerRate: 0,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  // Filters & sorting
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('all');
  const [outcomeFilter, setOutcomeFilter] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [sortMode, setSortMode] = useState<InterviewSortMode>('newest');

  // Composer modal state
  const [composerOpen, setComposerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<IInterviewItem | null>(null);

  // Action feedback states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [helpfulBusyId, setHelpfulBusyId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toastText, setToastText] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const hasClientToken = Boolean(
    cookies.accessToken || cookies.ssoToken || cookies.refreshToken,
  );

  const redirectToLogin = useCallback(() => {
    removeCookie('accessToken', { path: '/' });
    removeCookie('ssoToken', { path: '/' });
    removeCookie('isLoggedIn', { path: '/' });
    void navigate({
      to: '/login',
      search: { redirect: '/interviews' },
      replace: true,
    });
  }, [removeCookie, navigate]);

  useEffect(() => {
    if (!mounted) return;
    if (hasClientToken) {
      setSessionReady(true);
      return;
    }

    let cancelled = false;
    void hasAuthSession()
      .then((authenticated) => {
        if (cancelled) return;
        if (authenticated) {
          setSessionReady(true);
        } else {
          redirectToLogin();
        }
      })
      .catch(() => {
        if (!cancelled) {
          redirectToLogin();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mounted, hasClientToken, redirectToLogin]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 220);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const showToast = useCallback((msg: string) => {
    setToastText(msg);
  }, []);

  useEffect(() => {
    if (!toastText) return;
    const timer = setTimeout(() => setToastText(''), 2800);
    return () => clearTimeout(timer);
  }, [toastText]);

  const fetchInterviews = useCallback(async () => {
    if (!sessionReady) return;
    try {
      setLoading(true);
      setErrorMessage('');
      const data = await getInterviewsRequest({
        search: debouncedSearch,
        difficulty: difficultyFilter,
        outcome: outcomeFilter,
        tag: tagFilter || undefined,
        sort: sortMode,
      });
      setInterviews(data.interviews || []);
      setStats(
        data.stats || {
          total: 0,
          companiesCount: 0,
          offerRate: 0,
        },
      );
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      setErrorMessage(msg || t('pages.interviews.loadError'));
    } finally {
      setLoading(false);
    }
  }, [
    sessionReady,
    debouncedSearch,
    difficultyFilter,
    outcomeFilter,
    tagFilter,
    sortMode,
    redirectToLogin,
    t,
  ]);

  useEffect(() => {
    if (mounted && sessionReady) {
      void fetchInterviews();
    }
  }, [mounted, sessionReady, fetchInterviews]);

  const handleCopyLink = async (key: string, path: string, label: string) => {
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(fullUrl);
      } else {
        const temp = document.createElement('textarea');
        temp.value = fullUrl;
        temp.style.position = 'fixed';
        temp.style.opacity = '0';
        document.body.appendChild(temp);
        temp.select();
        document.execCommand('copy');
        document.body.removeChild(temp);
      }
      setCopiedKey(key);
      showToast(label);
      setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2200);
    } catch {
      showToast(t('pages.interviews.shareLinkFallback', { url: fullUrl }));
    }
  };

  const handleToggleHelpful = async (item: IInterviewItem) => {
    if (helpfulBusyId === item.id) return;
    try {
      setHelpfulBusyId(item.id);
      const result = await toggleInterviewHelpfulRequest(item.id);
      setInterviews((prev) =>
        prev.map((row) =>
          row.id === item.id
            ? {
                ...row,
                helpfulCount: result.helpfulCount,
                hasMarkedHelpful: result.hasMarkedHelpful,
              }
            : row,
        ),
      );
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      showToast(msg || t('pages.interviews.helpfulError'));
    } finally {
      setHelpfulBusyId(null);
    }
  };

  const handleDelete = async (item: IInterviewItem) => {
    if (deletingId === item.id) return;
    const confirmed = window.confirm(
      t('pages.interviews.deleteConfirm', {
        company: item.company,
        role: item.role,
      }),
    );
    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      await deleteInterviewRequest(item.id);
      showToast(t('pages.interviews.deleteSuccess'));
      void fetchInterviews();
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      showToast(msg || t('pages.interviews.deleteError'));
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaved = (saved: IInterviewItem, isEdit: boolean) => {
    showToast(
      isEdit
        ? t('pages.interviews.updatedToast', { company: saved.company })
        : t('pages.interviews.createdToast', { company: saved.company }),
    );
    void fetchInterviews();
  };

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        debouncedSearch ||
        difficultyFilter !== 'all' ||
        outcomeFilter !== 'all' ||
        tagFilter ||
        sortMode === 'mine',
      ),
    [debouncedSearch, difficultyFilter, outcomeFilter, tagFilter, sortMode],
  );

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setDifficultyFilter('all');
    setOutcomeFilter('all');
    setTagFilter('');
    setSortMode('newest');
  };

  if (!mounted || !sessionReady) {
    return (
      <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12 md:px-10 lg:px-12">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-64 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-6 px-4 py-6 sm:gap-8 sm:px-6 sm:py-8 md:px-10 md:py-10 lg:px-12">
      {/* Toast Notification */}
      {toastText && (
        <div
          role="status"
          className="border-[var(--color-02)]/40 fixed inset-x-4 bottom-24 z-50 flex items-center gap-2 rounded-xl border bg-[var(--color-11)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-md"
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-500" />
          <span className="min-w-0 break-words">{toastText}</span>
        </div>
      )}

      {/* Hero & Members-Only Header */}
      <section className="border-[var(--border-color-01)]/25 from-[var(--color-02)]/[0.08] to-[var(--color-06)]/[0.06] relative overflow-hidden rounded-2xl border bg-gradient-to-br via-[var(--color-11)] p-4 sm:p-6 md:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="border-[var(--color-02)]/35 bg-[var(--color-02)]/10 inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold text-[var(--color-02)]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>{t('pages.interviews.membersOnlyBadge')}</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
              {t('pages.interviews.title')}
            </h1>
            <p className="text-sm leading-relaxed text-[var(--color-05)] md:text-base">
              {t('pages.interviews.heroDesc')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              onClick={() =>
                handleCopyLink(
                  'hub-page',
                  '/interviews',
                  t('pages.interviews.copiedPageLinkToast'),
                )
              }
              className="min-h-[44px] gap-2"
            >
              {copiedKey === 'hub-page' ? (
                <Check className="h-4 w-4 shrink-0 text-emerald-500" />
              ) : (
                <Copy className="h-4 w-4 shrink-0" />
              )}
              <span>
                {copiedKey === 'hub-page'
                  ? t('pages.interviews.copiedPageLink')
                  : t('pages.interviews.copyPageLink')}
              </span>
            </Button>
            <Button
              onClick={() => {
                setEditingItem(null);
                setComposerOpen(true);
              }}
              className="hover:bg-[var(--color-02)]/90 min-h-[44px] gap-2 bg-[var(--color-02)] text-white"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>{t('pages.interviews.shareBtn')}</span>
            </Button>
          </div>
        </div>

        {/* Stats Strip */}
        <div className="border-[var(--border-color-01)]/15 mt-6 grid grid-cols-1 gap-3 border-t pt-6 sm:grid-cols-3">
          <div className="border-[var(--border-color-01)]/15 bg-[var(--color-11)]/80 flex items-center gap-3 rounded-xl border px-4 py-3">
            <div className="bg-[var(--color-02)]/15 flex h-10 w-10 items-center justify-center rounded-lg text-[var(--color-02)]">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-[var(--color-01)]">
                {stats.total}
              </div>
              <div className="text-xs text-[var(--color-05)]">
                {t('pages.interviews.statsTotal')}
              </div>
            </div>
          </div>

          <div className="border-[var(--border-color-01)]/15 bg-[var(--color-11)]/80 flex items-center gap-3 rounded-xl border px-4 py-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-[var(--color-01)]">
                {stats.companiesCount}
              </div>
              <div className="text-xs text-[var(--color-05)]">
                {t('pages.interviews.statsCompanies')}
              </div>
            </div>
          </div>

          <div className="border-[var(--border-color-01)]/15 bg-[var(--color-11)]/80 flex items-center gap-3 rounded-xl border px-4 py-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
              <TrendingUp className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xl font-bold text-[var(--color-01)]">
                {stats.offerRate}%
              </div>
              <div className="text-xs text-[var(--color-05)]">
                {t('pages.interviews.statsOfferRate')}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Search, Filter & Sort Controls */}
      <section className="border-[var(--border-color-01)]/20 flex flex-col gap-4 rounded-2xl border bg-[var(--color-11)] p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-12">
          <div className="relative sm:col-span-2 md:col-span-6">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-05)]" />
            <Input
              type="text"
              placeholder={t('pages.interviews.searchFullPlaceholder')}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="min-h-[44px] pl-10 text-base sm:text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label={t('pages.interviews.filterOutcomeAria')}
              value={outcomeFilter}
              onChange={(e) => setOutcomeFilter(e.target.value)}
              className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base text-[var(--color-01)] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <option value="all">{t('pages.interviews.allOutcomes')}</option>
              {INTERVIEW_OUTCOMES.map((item) => (
                <option key={item.value} value={item.value}>
                  {getOutcomeLabel(item.value, t)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label={t('pages.interviews.filterDifficultyAria')}
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="flex min-h-[44px] w-full rounded-md border border-input bg-background px-3 py-2 text-base text-[var(--color-01)] ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
            >
              <option value="all">
                {t('pages.interviews.allDifficulties')}
              </option>
              {INTERVIEW_DIFFICULTIES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t('pages.interviews.difficultyPrefix', {
                    label: getDifficultyLabel(item.value, t),
                  })}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="border-[var(--border-color-01)]/15 flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { value: 'newest', label: t('pages.interviews.sortNewest') },
                { value: 'helpful', label: t('pages.interviews.sortHelpful') },
                { value: 'mine', label: t('pages.interviews.sortMine') },
              ] as { value: InterviewSortMode; label: string }[]
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setSortMode(tab.value)}
                className={`inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-3.5 sm:py-1.5 ${
                  sortMode === tab.value
                    ? 'bg-[var(--color-02)] text-white'
                    : 'border-[var(--border-color-01)]/25 border text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {tagFilter && (
              <span className="border-[var(--color-02)]/40 bg-[var(--color-02)]/10 inline-flex min-h-[40px] items-center gap-1 rounded-full border pl-3 pr-1.5 text-xs font-medium text-[var(--color-02)] sm:min-h-0 sm:py-1">
                <span>#{tagFilter}</span>
                <button
                  type="button"
                  onClick={() => setTagFilter('')}
                  aria-label={t('pages.interviews.removeTagAria')}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:opacity-75"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex min-h-[44px] items-center px-2 text-xs font-medium text-[var(--color-02)] hover:underline sm:min-h-0 sm:px-0"
            >
              {t('pages.interviews.clearFilters')}
            </button>
          )}
        </div>
      </section>

      {/* Error State */}
      {errorMessage && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-sm text-rose-700 dark:text-rose-300">
          {errorMessage}
        </div>
      )}

      {/* List Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[1, 2, 3, 4].map((idx) => (
            <Skeleton key={idx} className="h-72 w-full rounded-2xl" />
          ))}
        </div>
      ) : interviews.length === 0 ? (
        <div className="border-[var(--border-color-01)]/35 flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 py-16 text-center">
          <div className="bg-[var(--color-02)]/10 flex h-14 w-14 items-center justify-center rounded-2xl text-[var(--color-02)]">
            <BriefcaseBusiness className="h-7 w-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-[var(--color-01)]">
              {t('pages.interviews.emptyTitle')}
            </h2>
            <p className="max-w-md text-sm text-[var(--color-05)]">
              {hasActiveFilters
                ? t('pages.interviews.emptyFilteredDesc')
                : t('pages.interviews.emptyInitialDesc')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {hasActiveFilters && (
              <Button variant="outline" onClick={resetFilters}>
                {t('pages.interviews.viewAllStories')}
              </Button>
            )}
            <Button
              onClick={() => {
                setEditingItem(null);
                setComposerOpen(true);
              }}
              className="hover:bg-[var(--color-02)]/90 gap-2 bg-[var(--color-02)] text-white"
            >
              <Plus className="h-4 w-4" />
              <span>{t('pages.interviews.shareNowBtn')}</span>
            </Button>
          </div>
        </div>
      ) : (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {interviews.map((item) => {
            const previewText = stripHtmlForPreview(item.content);
            const sharePath = `/interviews/${item.slug}`;
            const isCopied = copiedKey === item.id;
            const resolvedAvatar = resolveMediaUrl(item.author.avatarUrl);

            return (
              <article
                key={item.id}
                className="border-[var(--border-color-01)]/20 hover:border-[var(--color-02)]/50 flex min-w-0 flex-col justify-between gap-4 overflow-hidden rounded-2xl border bg-[var(--color-11)] p-4 transition-all duration-200 hover:shadow-lg sm:p-6"
              >
                <div className="min-w-0 space-y-4">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-[var(--color-02)]/10 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold text-[var(--color-02)]">
                        <Building2 className="h-3.5 w-3.5 shrink-0" />
                        <span className="break-words">{item.company}</span>
                      </span>
                      {item.level && (
                        <span className="border-[var(--border-color-01)]/20 rounded-lg border px-2.5 py-1 text-xs font-medium text-[var(--color-05)]">
                          {item.level}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getOutcomeBadgeClasses(item.outcome)}`}
                      >
                        {getOutcomeLabel(item.outcome, t)}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${getDifficultyBadgeClasses(item.difficulty)}`}
                      >
                        {getDifficultyLabel(item.difficulty, t)}
                      </span>
                    </div>
                  </div>

                  {/* Role Title & Meta */}
                  <div className="space-y-2">
                    <h2 className="break-words text-xl font-semibold leading-snug text-[var(--color-01)]">
                      <Link
                        to="/interviews/$slug"
                        params={{ slug: item.slug }}
                        className="block transition-colors hover:text-[var(--color-02)]"
                      >
                        {item.role}
                      </Link>
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--color-05)]">
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />
                          <span>{item.location}</span>
                        </span>
                      )}
                      {item.interviewDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5" />
                          <time dateTime={toDateTimeAttr(item.interviewDate)}>
                            {item.interviewDate}
                          </time>
                        </span>
                      )}
                      {item.salaryRange && (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-300">
                          <Wallet className="h-3.5 w-3.5" />
                          <span>{item.salaryRange}</span>
                        </span>
                      )}
                      {item.questions.length > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-[var(--color-02)]">
                          <HelpCircle className="h-3.5 w-3.5" />
                          <span>
                            {t('pages.interviews.questionsCount', {
                              count: item.questions.length,
                            })}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Rounds Preview */}
                  {item.roundsSummary && (
                    <div className="border-[var(--border-color-01)]/15 bg-[var(--border-color-01)]/[0.03] flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-01)]">
                      <Layers className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
                      <span className="line-clamp-2 min-w-0 break-words">
                        {item.roundsSummary}
                      </span>
                    </div>
                  )}

                  {/* Excerpt */}
                  {previewText && (
                    <p className="line-clamp-3 break-words text-sm leading-relaxed text-[var(--color-05)]">
                      {previewText}
                    </p>
                  )}

                  {/* Tags */}
                  {item.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {item.tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setTagFilter(tag)}
                          className="border-[var(--border-color-01)]/20 rounded-md border px-2 py-0.5 text-xs text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)]"
                        >
                          #{tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer: Author + Actions */}
                <div className="border-[var(--border-color-01)]/15 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
                  <div className="flex items-center gap-2 text-xs text-[var(--color-05)]">
                    {item.author.isAnonymous ? (
                      <>
                        <div className="bg-[var(--border-color-01)]/15 flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-05)]">
                          <EyeOff className="h-3.5 w-3.5" />
                        </div>
                        <span className="font-medium text-[var(--color-01)]">
                          {t('common.anonymous')}
                        </span>
                      </>
                    ) : (
                      <>
                        {resolvedAvatar ? (
                          <img
                            src={resolvedAvatar}
                            alt={
                              item.author.fullName ||
                              item.author.username ||
                              'Member avatar'
                            }
                            loading="lazy"
                            decoding="async"
                            className="border-[var(--border-color-01)]/20 h-7 w-7 rounded-full border object-cover"
                          />
                        ) : (
                          <UserCircle2 className="h-6 w-6 text-[var(--color-02)]" />
                        )}
                        <div className="leading-tight">
                          <div className="font-medium text-[var(--color-01)]">
                            {item.author.fullName || item.author.username}
                          </div>
                          {item.author.username && (
                            <Link
                              to="/$username"
                              params={{ username: item.author.username }}
                              className="text-[11px] text-[var(--color-02)] hover:underline"
                            >
                              @{item.author.username}
                            </Link>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 sm:gap-1.5">
                    <button
                      type="button"
                      disabled={helpfulBusyId === item.id}
                      onClick={() => handleToggleHelpful(item)}
                      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors sm:min-h-0 sm:px-2.5 sm:py-1.5 ${
                        item.hasMarkedHelpful
                          ? 'bg-[var(--color-02)]/15 border-[var(--color-02)] text-[var(--color-02)]'
                          : 'border-[var(--border-color-01)]/25 text-[var(--color-05)] hover:border-[var(--color-02)] hover:text-[var(--color-01)]'
                      }`}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {t('pages.interviews.helpfulCount', {
                          count: item.helpfulCount,
                        })}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyLink(
                          item.id,
                          sharePath,
                          t('pages.interviews.copiedShareToast', {
                            company: item.company,
                            role: item.role,
                          }),
                        )
                      }
                      className="border-[var(--border-color-01)]/25 inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] sm:min-h-0 sm:px-2.5 sm:py-1.5"
                      title={t('pages.interviews.shareTooltip')}
                    >
                      {isCopied ? (
                        <Check className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                      ) : (
                        <Share2 className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span>
                        {isCopied
                          ? t('pages.interviews.copiedShort')
                          : t('common.share')}
                      </span>
                    </button>

                    {item.isOwner && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingItem(item);
                            setComposerOpen(true);
                          }}
                          className="border-[var(--border-color-01)]/25 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border p-1.5 text-[var(--color-05)] transition-colors hover:border-[var(--color-02)] hover:text-[var(--color-02)] sm:min-h-[32px] sm:min-w-[32px]"
                          aria-label={t('pages.interviews.editAria')}
                          title={t('common.edit')}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item)}
                          className="border-[var(--border-color-01)]/25 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border p-1.5 text-[var(--color-05)] transition-colors hover:border-rose-500 hover:text-rose-500 sm:min-h-[32px] sm:min-w-[32px]"
                          aria-label={t('pages.interviews.deleteAria')}
                          title={t('common.delete')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    <Link
                      to="/interviews/$slug"
                      params={{ slug: item.slug }}
                      className="bg-[var(--color-02)]/10 inline-flex min-h-[44px] items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold text-[var(--color-02)] transition-colors hover:bg-[var(--color-02)] hover:text-white sm:min-h-0 sm:px-3 sm:py-1.5"
                    >
                      <span>{t('pages.interviews.readDetail')}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Privacy Footnote */}
      <aside className="flex items-center justify-center gap-2 pt-2 text-center text-xs text-[var(--color-05)]">
        <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
        <span>{t('pages.interviews.privacyFootnote')}</span>
      </aside>

      {/* Create / Edit Modal */}
      <InterviewComposerModal
        open={composerOpen}
        initialData={editingItem}
        onClose={() => {
          setComposerOpen(false);
          setEditingItem(null);
        }}
        onSaved={handleSaved}
      />
    </main>
  );
}
