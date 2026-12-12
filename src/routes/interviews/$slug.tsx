import {
  createFileRoute,
  Link,
  useNavigate,
  useParams,
} from '@tanstack/react-router';
import {
  ArrowLeft,
  Building2,
  Calendar,
  Check,
  EyeOff,
  HelpCircle,
  Layers,
  Lightbulb,
  Lock,
  MapPin,
  Pencil,
  Share2,
  ShieldCheck,
  ThumbsUp,
  Trash2,
  UserCircle2,
  Wallet,
} from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';
import { useTranslation } from 'react-i18next';

import { hasAuthSession, requireAuthGuard } from '@/lib/auth-guard';

import InterviewComposerModal from '@/components/interviews/InterviewComposerModal';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

import {
  deleteInterviewRequest,
  getInterviewDetailRequest,
  toggleInterviewHelpfulRequest,
} from '@/requests/interviews';
import { isApiError } from '@/utils/error';
import { resolveMediaUrl, sanitizeCvHtml } from '@/utils/sanitizeCvHtml';

import {
  type IInterviewItem,
  getDifficultyBadgeClasses,
  getDifficultyLabel,
  getOutcomeBadgeClasses,
  getOutcomeLabel,
  isAuthFailureMessage,
} from '@/types/model/interview';

export const Route = createFileRoute('/interviews/$slug')({
  beforeLoad: ({ params }) => requireAuthGuard(`/interviews/${params.slug}`),
  head: () => ({
    meta: [
      { title: 'Interview Experience | Code & Cafe' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
    ],
  }),
  component: InterviewDetailPage,
});

function hasHtmlTags(value: string): boolean {
  return /<[a-z][\s\S]*>/i.test(value);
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

function InterviewDetailPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const params = useParams({ from: '/interviews/$slug' });
  const slug = params.slug || '';

  const [cookies, , removeCookie] = useCookies([
    'accessToken',
    'ssoToken',
    'refreshToken',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);
  const [item, setItem] = useState<IInterviewItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [helpfulBusy, setHelpfulBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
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
    const target = slug ? `/interviews/${slug}` : '/interviews';
    void navigate({
      to: '/login',
      search: { redirect: target },
      replace: true,
    });
  }, [removeCookie, navigate, slug]);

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
    if (!toastText) return;
    const timer = setTimeout(() => setToastText(''), 2800);
    return () => clearTimeout(timer);
  }, [toastText]);

  const loadDetail = useCallback(async () => {
    if (!sessionReady || !slug) return;
    try {
      setLoading(true);
      setErrorMessage('');
      const data = await getInterviewDetailRequest(slug);
      setItem(data);
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      setErrorMessage(msg || t('pages.interviews.notFoundDesc'));
    } finally {
      setLoading(false);
    }
  }, [sessionReady, slug, redirectToLogin, t]);

  useEffect(() => {
    if (mounted && sessionReady && slug) {
      void loadDetail();
    }
  }, [mounted, sessionReady, slug, loadDetail]);

  const handleCopyShareLink = async () => {
    const sharePath = item ? `/interviews/${item.slug}` : `/interviews/${slug}`;
    const fullUrl =
      typeof window !== 'undefined'
        ? `${window.location.origin}${sharePath}`
        : sharePath;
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
      setCopiedShare(true);
      setToastText(t('pages.interviews.copiedDetailToast'));
      setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setToastText(t('pages.interviews.shareLinkFallback', { url: fullUrl }));
    }
  };

  const handleToggleHelpful = async () => {
    if (!item || helpfulBusy) return;
    try {
      setHelpfulBusy(true);
      const res = await toggleInterviewHelpfulRequest(item.id);
      setItem((prev) =>
        prev
          ? {
              ...prev,
              helpfulCount: res.helpfulCount,
              hasMarkedHelpful: res.hasMarkedHelpful,
            }
          : prev,
      );
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      setToastText(msg || t('pages.interviews.helpfulError'));
    } finally {
      setHelpfulBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!item || deleting) return;
    const confirmed = window.confirm(
      t('pages.interviews.deleteConfirm', {
        company: item.company,
        role: item.role,
      }),
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteInterviewRequest(item.id);
      void navigate({ to: '/interviews' });
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      setToastText(msg || t('pages.interviews.deleteError'));
      setDeleting(false);
    }
  };

  if (!mounted || !sessionReady || loading) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 md:px-10 md:py-10">
        <Skeleton className="h-8 w-56 rounded-lg" />
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </main>
    );
  }

  if (errorMessage || !item) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-5 px-4 py-12 text-center sm:px-6 sm:py-16">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--color-01)]">
          {t('pages.interviews.notFoundTitle')}
        </h1>
        <p className="break-words text-sm text-[var(--color-05)]">
          {errorMessage || t('pages.interviews.notFoundDesc')}
        </p>
        <Button asChild variant="outline" className="min-h-[44px] gap-2">
          <Link to="/interviews">
            <ArrowLeft className="h-4 w-4 shrink-0" />
            <span>{t('pages.interviews.backToList')}</span>
          </Link>
        </Button>
      </main>
    );
  }

  const resolvedAvatar = resolveMediaUrl(item.author.avatarUrl);
  const contentIsHtml = hasHtmlTags(item.content);
  const safeContentHtml = contentIsHtml
    ? sanitizeCvHtml(item.content)
        .replace(/<h1(\b[^>]*)>/gi, '<h2$1>')
        .replace(/<\/h1>/gi, '</h2>')
    : '';

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 md:px-10 md:py-10">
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

      {/* Top Navigation & Members-Only Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/interviews"
          className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-02)] sm:min-h-0"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>{t('pages.interviews.backToList')}</span>
        </Link>

        <span className="border-[var(--color-02)]/35 bg-[var(--color-02)]/10 inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold text-[var(--color-02)]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
          <span>{t('pages.interviews.membersOnlyShort')}</span>
        </span>
      </div>

      {/* Main Header Card */}
      <article className="flex min-w-0 flex-col gap-6">
        <header className="border-[var(--border-color-01)]/25 min-w-0 space-y-5 overflow-hidden rounded-2xl border bg-[var(--color-11)] p-4 sm:p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[var(--color-02)]/10 inline-flex max-w-full items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-semibold text-[var(--color-02)]">
                <Building2 className="h-4 w-4 shrink-0" />
                <span className="break-words">{item.company}</span>
              </span>
              {item.level && (
                <span className="border-[var(--border-color-01)]/25 rounded-lg border px-3 py-1 text-xs font-medium text-[var(--color-05)]">
                  {item.level}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${getOutcomeBadgeClasses(item.outcome)}`}
              >
                {getOutcomeLabel(item.outcome, t)}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${getDifficultyBadgeClasses(item.difficulty)}`}
              >
                {t('pages.interviews.difficultyPrefix', {
                  label: getDifficultyLabel(item.difficulty, t),
                })}
              </span>
            </div>
          </div>

          <h1 className="break-words text-2xl font-bold leading-tight text-[var(--color-01)] md:text-3xl">
            {item.role}
          </h1>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[var(--color-05)]">
            {item.location && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4" />
                <span>{item.location}</span>
              </span>
            )}
            {item.interviewDate && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                <span>
                  {t('pages.interviews.interviewDateLabel')}{' '}
                  <time dateTime={toDateTimeAttr(item.interviewDate)}>
                    {item.interviewDate}
                  </time>
                </span>
              </span>
            )}
            {item.salaryRange && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <Wallet className="h-4 w-4" />
                <span>
                  {t('pages.interviews.salaryLabel', {
                    range: item.salaryRange,
                  })}
                </span>
              </span>
            )}
          </div>

          {/* Author + Share & Action Bar */}
          <div className="border-[var(--border-color-01)]/15 flex flex-wrap items-center justify-between gap-4 border-t pt-5">
            <div className="flex items-center gap-3">
              {item.author.isAnonymous ? (
                <>
                  <div className="bg-[var(--border-color-01)]/15 flex h-10 w-10 items-center justify-center rounded-full text-[var(--color-05)]">
                    <EyeOff className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[var(--color-01)]">
                      {t('common.anonymous')}
                    </div>
                    <div className="text-xs text-[var(--color-05)]">
                      {t('pages.interviews.anonymousHint')}
                    </div>
                  </div>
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
                      className="border-[var(--border-color-01)]/25 h-10 w-10 rounded-full border object-cover"
                    />
                  ) : (
                    <UserCircle2 className="h-9 w-9 text-[var(--color-02)]" />
                  )}
                  <div>
                    <div className="text-sm font-semibold text-[var(--color-01)]">
                      {item.author.fullName || item.author.username}
                    </div>
                    {item.author.username && (
                      <Link
                        to="/$username"
                        params={{ username: item.author.username }}
                        className="text-xs text-[var(--color-02)] hover:underline"
                      >
                        {t('pages.interviews.viewAuthorCv', {
                          username: item.author.username,
                        })}
                      </Link>
                    )}
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={helpfulBusy}
                onClick={handleToggleHelpful}
                className={`min-h-[44px] gap-2 sm:min-h-[40px] ${
                  item.hasMarkedHelpful
                    ? 'bg-[var(--color-02)]/10 border-[var(--color-02)] text-[var(--color-02)]'
                    : ''
                }`}
              >
                <ThumbsUp className="h-4 w-4 shrink-0" />
                <span>
                  {t('pages.interviews.helpfulCount', {
                    count: item.helpfulCount,
                  })}
                </span>
              </Button>

              <Button
                type="button"
                onClick={handleCopyShareLink}
                className="hover:bg-[var(--color-02)]/90 min-h-[44px] gap-2 bg-[var(--color-02)] text-white sm:min-h-[40px]"
              >
                {copiedShare ? (
                  <Check className="h-4 w-4 shrink-0" />
                ) : (
                  <Share2 className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {copiedShare
                    ? t('pages.interviews.copiedLinkBtn')
                    : t('pages.interviews.sharePostBtn')}
                </span>
              </Button>

              {item.isOwner && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditOpen(true)}
                    className="min-h-[44px] gap-1.5 sm:min-h-[40px]"
                  >
                    <Pencil className="h-4 w-4 shrink-0" />
                    <span>{t('common.edit')}</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="min-h-[44px] gap-1.5 border-rose-500/40 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400 sm:min-h-[40px]"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>{t('common.delete')}</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Rounds Summary */}
        {item.roundsSummary && (
          <section className="border-[var(--color-02)]/25 bg-[var(--color-02)]/[0.05] min-w-0 overflow-hidden rounded-2xl border p-4 sm:p-6">
            <h2 className="mb-2 flex items-center gap-2 text-base font-semibold text-[var(--color-01)]">
              <Layers className="h-4 w-4 shrink-0 text-[var(--color-02)]" />
              <span>{t('pages.interviews.processTitle')}</span>
            </h2>
            <p className="break-words text-sm leading-relaxed text-[var(--color-01)] md:text-base">
              {item.roundsSummary}
            </p>
          </section>
        )}

        {/* Detailed Story */}
        {item.content && (
          <section className="border-[var(--border-color-01)]/20 min-w-0 space-y-3 overflow-hidden rounded-2xl border bg-[var(--color-11)] p-4 sm:p-6 md:p-8">
            <h2 className="text-lg font-semibold text-[var(--color-01)]">
              {t('pages.interviews.experienceTitle')}
            </h2>
            {contentIsHtml ? (
              <div
                className="max-w-none space-y-3 break-words text-sm leading-7 text-[var(--color-01)] md:text-base [&_a]:break-all [&_a]:text-[var(--color-02)] [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-[var(--color-02)] [&_blockquote]:pl-4 [&_blockquote]:italic [&_code]:break-words [&_h2]:mt-5 [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:mt-4 [&_h3]:text-base [&_h3]:font-semibold [&_img]:h-auto [&_img]:max-w-full [&_img]:rounded-xl [&_ol]:list-decimal [&_ol]:pl-5 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:bg-slate-950 [&_pre]:p-3.5 [&_pre]:text-slate-100 [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_ul]:list-disc [&_ul]:pl-5"
                dangerouslySetInnerHTML={{ __html: safeContentHtml }}
              />
            ) : (
              <div className="whitespace-pre-line break-words text-sm leading-7 text-[var(--color-01)] md:text-base">
                {item.content}
              </div>
            )}
          </section>
        )}

        {/* Real Interview Questions & Hints */}
        {item.questions.length > 0 && (
          <section className="border-[var(--border-color-01)]/20 min-w-0 space-y-4 overflow-hidden rounded-2xl border bg-[var(--color-11)] p-4 sm:p-6 md:p-8">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-01)]">
              <HelpCircle className="h-5 w-5 shrink-0 text-[var(--color-02)]" />
              <span>
                {t('pages.interviews.questionsSectionTitle', {
                  count: item.questions.length,
                })}
              </span>
            </h2>

            <div className="space-y-4">
              {item.questions.map((qa, index) => (
                <div
                  key={index}
                  className="border-[var(--border-color-01)]/20 bg-[var(--border-color-01)]/[0.02] min-w-0 space-y-2.5 overflow-hidden rounded-xl border p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <h3 className="min-w-0 flex-1 break-words text-sm font-semibold leading-relaxed text-[var(--color-01)] md:text-base">
                      {qa.question}
                    </h3>
                  </div>
                  {qa.answerHint && (
                    <div className="bg-[var(--color-02)]/[0.06] ml-0 break-words rounded-lg border-l-2 border-[var(--color-02)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-05)] sm:ml-9">
                      <span className="font-semibold text-[var(--color-01)]">
                        {t('pages.interviews.answerHintLabel')}{' '}
                      </span>
                      <span className="whitespace-pre-line break-words">
                        {qa.answerHint}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tips Callout */}
        {item.tips && (
          <section className="min-w-0 space-y-2 overflow-hidden rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-4 sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-amber-800 dark:text-amber-300">
              <Lightbulb className="h-5 w-5 shrink-0" />
              <span>{t('pages.interviews.tipsTitle')}</span>
            </h2>
            <p className="whitespace-pre-line break-words text-sm leading-relaxed text-[var(--color-01)] md:text-base">
              {item.tips}
            </p>
          </section>
        )}

        {/* Tags */}
        {item.tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {item.tags.map((tag) => (
              <span
                key={tag}
                className="border-[var(--border-color-01)]/25 rounded-full border px-3 py-1 text-xs font-medium text-[var(--color-05)]"
              >
                #{tag}
              </span>
            ))}
          </div>
        )}
      </article>

      {/* Edit Modal */}
      <InterviewComposerModal
        open={editOpen}
        initialData={item}
        onClose={() => setEditOpen(false)}
        onSaved={(updated) => {
          setItem(updated);
          setToastText(t('pages.interviews.savedChangesToast'));
        }}
      />
    </main>
  );
}
