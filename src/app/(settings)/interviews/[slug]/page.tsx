'use client';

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
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import React, { useCallback, useEffect, useState } from 'react';
import { useCookies } from 'react-cookie';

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

export default function InterviewDetailPage() {
  const router = useRouter();
  const params = useParams<{ slug: string }>();
  const slug = Array.isArray(params?.slug)
    ? params.slug[0]
    : params?.slug || '';

  const [cookies, , removeCookie] = useCookies([
    'accessToken',
    'ssoToken',
    'isLoggedIn',
  ]);

  const [mounted, setMounted] = useState(false);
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

  const hasToken = Boolean(cookies.accessToken || cookies.ssoToken);

  const redirectToLogin = useCallback(() => {
    removeCookie('accessToken', { path: '/' });
    removeCookie('ssoToken', { path: '/' });
    removeCookie('isLoggedIn', { path: '/' });
    const target = slug ? `/interviews/${slug}` : '/interviews';
    router.replace(`/login?redirect=${encodeURIComponent(target)}`);
  }, [removeCookie, router, slug]);

  useEffect(() => {
    if (!mounted) return;
    if (!hasToken) {
      redirectToLogin();
    }
  }, [mounted, hasToken, redirectToLogin]);

  useEffect(() => {
    if (!toastText) return;
    const timer = setTimeout(() => setToastText(''), 2800);
    return () => clearTimeout(timer);
  }, [toastText]);

  const loadDetail = useCallback(async () => {
    if (!hasToken || !slug) return;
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
      setErrorMessage(
        msg || 'Không tìm thấy bài chia sẻ kinh nghiệm phỏng vấn này.',
      );
    } finally {
      setLoading(false);
    }
  }, [hasToken, slug, redirectToLogin]);

  useEffect(() => {
    if (mounted && hasToken && slug) {
      loadDetail();
    }
  }, [mounted, hasToken, slug, loadDetail]);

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
      setToastText(
        'Đã sao chép link chia sẻ! Người nhận cần đăng nhập để xem bài viết này.',
      );
      setTimeout(() => setCopiedShare(false), 2400);
    } catch {
      setToastText(`Link nội bộ: ${fullUrl}`);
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
      setToastText(msg || 'Không thể cập nhật lượt hữu ích.');
    } finally {
      setHelpfulBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!item || deleting) return;
    const confirmed = window.confirm(
      `Bạn có chắc muốn xoá bài chia sẻ phỏng vấn tại "${item.company} — ${item.role}"?`,
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteInterviewRequest(item.id);
      router.push('/interviews');
    } catch (error: unknown) {
      const msg = isApiError(error) ? error.message : '';
      if (isAuthFailureMessage(msg)) {
        redirectToLogin();
        return;
      }
      setToastText(msg || 'Không thể xoá bài chia sẻ.');
      setDeleting(false);
    }
  };

  if (!mounted || !hasToken || loading) {
    return (
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-5 py-10 md:px-10">
        <Skeleton className="h-8 w-56 rounded-lg" />
        <Skeleton className="h-52 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </main>
    );
  }

  if (errorMessage || !item) {
    return (
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-500">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold text-[var(--color-01)]">
          Không tìm thấy bài chia sẻ
        </h1>
        <p className="text-sm text-[var(--color-05)]">
          {errorMessage ||
            'Bài viết có thể đã bị xoá hoặc đường dẫn không hợp lệ.'}
        </p>
        <Button asChild variant="outline" className="gap-2">
          <Link href="/interviews">
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Kinh nghiệm Phỏng vấn</span>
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
    <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-5 py-8 md:px-10 md:py-10">
      {/* Toast Notification */}
      {toastText && (
        <div
          role="status"
          className="border-[var(--color-02)]/40 fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-xl border bg-[var(--color-11)] px-4 py-3 text-sm font-medium text-[var(--color-01)] shadow-xl"
        >
          <Check className="h-4 w-4 text-emerald-500" />
          <span>{toastText}</span>
        </div>
      )}

      {/* Top Navigation & Members-Only Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/interviews"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-05)] transition-colors hover:text-[var(--color-02)]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại danh sách kinh nghiệm</span>
        </Link>

        <span className="border-[var(--color-02)]/35 bg-[var(--color-02)]/10 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold text-[var(--color-02)]">
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Chỉ thành viên đăng nhập xem được</span>
        </span>
      </div>

      {/* Main Header Card */}
      <article className="flex flex-col gap-6">
        <header className="border-[var(--border-color-01)]/25 space-y-5 rounded-2xl border bg-[var(--color-11)] p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="bg-[var(--color-02)]/10 inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-sm font-semibold text-[var(--color-02)]">
                <Building2 className="h-4 w-4" />
                <span>{item.company}</span>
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
                {getOutcomeLabel(item.outcome)}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-medium ${getDifficultyBadgeClasses(item.difficulty)}`}
              >
                Độ khó: {getDifficultyLabel(item.difficulty)}
              </span>
            </div>
          </div>

          <h1 className="text-2xl font-bold leading-tight text-[var(--color-01)] md:text-3xl">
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
                  Thời điểm PV:{' '}
                  <time dateTime={toDateTimeAttr(item.interviewDate)}>
                    {item.interviewDate}
                  </time>
                </span>
              </span>
            )}
            {item.salaryRange && (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                <Wallet className="h-4 w-4" />
                <span>Mức lương: {item.salaryRange}</span>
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
                      Thành viên ẩn danh
                    </div>
                    <div className="text-xs text-[var(--color-05)]">
                      Danh tính được ẩn theo yêu cầu tác giả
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
                        href={`/${encodeURIComponent(item.author.username)}`}
                        className="text-xs text-[var(--color-02)] hover:underline"
                      >
                        Xem trang CV cá nhân (@{item.author.username})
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
                className={`gap-2 ${
                  item.hasMarkedHelpful
                    ? 'bg-[var(--color-02)]/10 border-[var(--color-02)] text-[var(--color-02)]'
                    : ''
                }`}
              >
                <ThumbsUp className="h-4 w-4" />
                <span>Hữu ích ({item.helpfulCount})</span>
              </Button>

              <Button
                type="button"
                onClick={handleCopyShareLink}
                className="hover:bg-[var(--color-02)]/90 gap-2 bg-[var(--color-02)] text-white"
              >
                {copiedShare ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                <span>
                  {copiedShare ? 'Đã sao chép link!' : 'Chia sẻ bài viết'}
                </span>
              </Button>

              {item.isOwner && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditOpen(true)}
                    className="gap-1.5"
                  >
                    <Pencil className="h-4 w-4" />
                    <span>Sửa</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={deleting}
                    onClick={handleDelete}
                    className="gap-1.5 border-rose-500/40 text-rose-600 hover:bg-rose-500/10 hover:text-rose-700 dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Xoá</span>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Rounds Summary */}
        {item.roundsSummary && (
          <section className="border-[var(--color-02)]/25 bg-[var(--color-02)]/[0.05] rounded-2xl border p-6">
            <h2 className="mb-2 flex items-center gap-2 text-base font-semibold text-[var(--color-01)]">
              <Layers className="h-4 w-4 text-[var(--color-02)]" />
              <span>Quy trình các vòng phỏng vấn</span>
            </h2>
            <p className="text-sm leading-relaxed text-[var(--color-01)] md:text-base">
              {item.roundsSummary}
            </p>
          </section>
        )}

        {/* Detailed Story */}
        {item.content && (
          <section className="border-[var(--border-color-01)]/20 space-y-3 rounded-2xl border bg-[var(--color-11)] p-6 md:p-8">
            <h2 className="text-lg font-semibold text-[var(--color-01)]">
              Trải nghiệm chi tiết
            </h2>
            {contentIsHtml ? (
              <div
                className="prose prose-sm dark:prose-invert md:prose-base max-w-none leading-relaxed text-[var(--color-01)]"
                dangerouslySetInnerHTML={{ __html: safeContentHtml }}
              />
            ) : (
              <div className="whitespace-pre-line text-sm leading-7 text-[var(--color-01)] md:text-base">
                {item.content}
              </div>
            )}
          </section>
        )}

        {/* Real Interview Questions & Hints */}
        {item.questions.length > 0 && (
          <section className="border-[var(--border-color-01)]/20 space-y-4 rounded-2xl border bg-[var(--color-11)] p-6 md:p-8">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[var(--color-01)]">
              <HelpCircle className="h-5 w-5 text-[var(--color-02)]" />
              <span>Câu hỏi phỏng vấn thực tế ({item.questions.length})</span>
            </h2>

            <div className="space-y-4">
              {item.questions.map((qa, index) => (
                <div
                  key={index}
                  className="border-[var(--border-color-01)]/20 bg-[var(--border-color-01)]/[0.02] space-y-2.5 rounded-xl border p-4"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-02)] text-xs font-bold text-white">
                      {index + 1}
                    </span>
                    <h3 className="text-sm font-semibold leading-relaxed text-[var(--color-01)] md:text-base">
                      {qa.question}
                    </h3>
                  </div>
                  {qa.answerHint && (
                    <div className="bg-[var(--color-02)]/[0.06] ml-9 rounded-lg border-l-2 border-[var(--color-02)] px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-05)]">
                      <span className="font-semibold text-[var(--color-01)]">
                        Gợi ý trả lời:{' '}
                      </span>
                      <span className="whitespace-pre-line">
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
          <section className="space-y-2 rounded-2xl border border-amber-500/30 bg-amber-500/[0.07] p-6">
            <h2 className="flex items-center gap-2 text-base font-semibold text-amber-800 dark:text-amber-300">
              <Lightbulb className="h-5 w-5" />
              <span>Lời khuyên & Kinh nghiệm ôn tập</span>
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-[var(--color-01)] md:text-base">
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
          setToastText('Đã lưu thay đổi bài chia sẻ kinh nghiệm phỏng vấn!');
        }}
      />
    </main>
  );
}
