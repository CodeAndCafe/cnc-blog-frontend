import { useNavigate } from '@tanstack/react-router';
import { BriefcaseBusiness, Check, Lock, Plus } from 'lucide-react';
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { hasAuthSession } from '@/lib/auth-guard';
import { useCookies } from '@/lib/cookies';
import { useTranslation } from '@/lib/i18n/engine';

import InterviewComposerModal from '@/components/interviews/InterviewComposerModal';
import ExternalShareModal from '@/components/share/ExternalShareModal';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import {
  deleteInterviewRequest,
  getInterviewsRequest,
  toggleInterviewHelpfulRequest,
} from '@/requests/interviews';
import { isApiError } from '@/utils/error';

import { InterviewCardsGrid } from './InterviewCard';
import { InterviewsFilterBar } from './InterviewsFilterBar';
import { InterviewsHeroSection } from './InterviewsHeroSection';

import {
  type IInterviewItem,
  type IInterviewStats,
  type InterviewSortMode,
  isAuthFailureMessage,
} from '@/types/model/interview';

export default function InterviewsIndexPage() {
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
  const deferredSearchInput = useDeferredValue(searchInput);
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
  const [shareItem, setShareItem] = useState<IInterviewItem | null>(null);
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

  const handleToggleHelpful = useCallback(
    async (item: IInterviewItem) => {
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
    },
    [helpfulBusyId, redirectToLogin, showToast, t],
  );

  const handleDelete = useCallback(
    async (item: IInterviewItem) => {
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
    },
    [deletingId, fetchInterviews, redirectToLogin, showToast, t],
  );

  const handleEditItem = useCallback((item: IInterviewItem) => {
    setEditingItem(item);
    setComposerOpen(true);
  }, []);

  const visibleInterviews = useMemo(() => {
    const query = deferredSearchInput.trim().toLowerCase();
    if (!query || query === debouncedSearch.trim().toLowerCase()) {
      return interviews;
    }
    return interviews.filter((item) => {
      if (item.company.toLowerCase().includes(query)) return true;
      if (item.role.toLowerCase().includes(query)) return true;
      if (item.location?.toLowerCase().includes(query)) return true;
      if (item.level?.toLowerCase().includes(query)) return true;
      if (item.roundsSummary?.toLowerCase().includes(query)) return true;
      if (item.tips?.toLowerCase().includes(query)) return true;
      if (item.tags.some((tag) => tag.toLowerCase().includes(query))) {
        return true;
      }
      return false;
    });
  }, [interviews, deferredSearchInput, debouncedSearch]);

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
          className="fixed inset-x-4 bottom-24 z-50 flex items-center gap-2 rounded-xl border border-primary/40 bg-[var(--color-11)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:max-w-md"
        >
          <Check className="h-4 w-4 shrink-0 text-emerald-500" />
          <span className="min-w-0 break-words">{toastText}</span>
        </div>
      )}

      {/* Hero & Members-Only Header */}
      <InterviewsHeroSection
        stats={stats}
        copiedKey={copiedKey}
        onCopyPageLink={() =>
          void handleCopyLink(
            'hub-page',
            '/interviews',
            t('pages.interviews.copiedPageLinkToast'),
          )
        }
        onOpenComposer={() => {
          setEditingItem(null);
          setComposerOpen(true);
        }}
      />

      {/* Search, Filter & Sort Controls */}
      <InterviewsFilterBar
        searchInput={searchInput}
        outcomeFilter={outcomeFilter}
        difficultyFilter={difficultyFilter}
        sortMode={sortMode}
        tagFilter={tagFilter}
        hasActiveFilters={hasActiveFilters}
        onSearchChange={setSearchInput}
        onOutcomeChange={setOutcomeFilter}
        onDifficultyChange={setDifficultyFilter}
        onSortChange={setSortMode}
        onClearTag={() => setTagFilter('')}
        onResetFilters={resetFilters}
      />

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
        <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-foreground/35 px-6 py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-[var(--color-02)]">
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
              className="gap-2 bg-[var(--color-02)] text-[hsl(var(--primary-foreground))] hover:bg-primary/90"
            >
              <Plus className="h-4 w-4" />
              <span>{t('pages.interviews.shareNowBtn')}</span>
            </Button>
          </div>
        </div>
      ) : (
        <InterviewCardsGrid
          items={visibleInterviews}
          helpfulBusyId={helpfulBusyId}
          deletingId={deletingId}
          onSelectTag={setTagFilter}
          onToggleHelpful={handleToggleHelpful}
          onShare={setShareItem}
          onEdit={handleEditItem}
          onDelete={handleDelete}
        />
      )}

      {/* Privacy Footnote */}
      <aside className="flex items-center justify-center gap-2 pt-2 text-center text-xs text-[var(--color-05)]">
        <Lock className="h-3.5 w-3.5 shrink-0 text-[var(--color-02)]" />
        <span>{t('pages.interviews.privacyFootnote')}</span>
      </aside>

      {/* Create / Edit Modal */}
      {composerOpen && (
        <InterviewComposerModal
          open={composerOpen}
          initialData={editingItem}
          onClose={() => {
            setComposerOpen(false);
            setEditingItem(null);
          }}
          onSaved={handleSaved}
        />
      )}

      {/* External Share Modal */}
      {shareItem && (
        <ExternalShareModal
          open
          onClose={() => setShareItem(null)}
          url={`/interviews/${shareItem.slug}`}
          title={`${shareItem.company} - ${shareItem.role}`}
          description={shareItem.roundsSummary || shareItem.tips || undefined}
        />
      )}
    </main>
  );
}
