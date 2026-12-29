'use client';

import { Link } from '@tanstack/react-router';
import { ArrowUpRight, FileText } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';

import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type { ISharedPostPreview } from '@/types/model/chat';

export interface SharedPostCardProps {
  post: ISharedPostPreview;
  isOwnMessage?: boolean;
  compact?: boolean;
}

export default function SharedPostCard({
  post,
  isOwnMessage = false,
  compact = false,
}: SharedPostCardProps) {
  const { t } = useTranslation();
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedImage = resolveMediaUrl(post?.image);
  const blogId = post.slug || post.id;

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedImage]);

  const categories = Array.isArray(post.categories)
    ? post.categories.filter(Boolean).slice(0, compact ? 2 : 3)
    : [];

  return (
    <Link
      to="/blogs/$blogId"
      params={{ blogId }}
      onClick={(e) => e.stopPropagation()}
      className={`group block overflow-hidden rounded-xl border text-left transition-colors ${
        isOwnMessage
          ? 'border-white/25 bg-[var(--color-11)] text-[var(--color-01)] shadow-sm hover:border-[var(--color-02)]'
          : 'border-foreground/20 bg-[var(--color-11)] text-[var(--color-01)] shadow-sm hover:border-[var(--color-02)]'
      } ${compact ? 'w-full max-w-[260px]' : 'w-full max-w-[280px] sm:max-w-[320px]'}`}
    >
      <div className="flex items-center gap-1.5 border-b border-foreground/15 bg-primary/10 px-3 py-1.5 text-[11px] font-semibold text-[var(--color-02)]">
        <FileText className="h-3.5 w-3.5 shrink-0" />
        <span>{t('chat.sharedPostBadge')}</span>
      </div>

      {resolvedImage && !imgFailed && (
        <div
          className={`w-full overflow-hidden bg-foreground/10 ${
            compact ? 'h-28' : 'h-36'
          }`}
        >
          <img
            src={resolvedImage}
            alt={post.title || t('chat.sharedPostBadge')}
            width={compact ? 260 : 320}
            height={compact ? 112 : 144}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
      )}

      <div className="space-y-1.5 p-3">
        <h4
          className={`line-clamp-2 break-words font-semibold leading-snug text-[var(--color-01)] group-hover:text-[var(--color-02)] ${
            compact ? 'text-[13px]' : 'text-sm'
          }`}
        >
          {post.title}
        </h4>

        {post.description && (
          <p className="line-clamp-2 break-words text-xs leading-relaxed text-[var(--color-05)]">
            {post.description}
          </p>
        )}

        {(post.authorFullName || post.authorUsername) && (
          <div className="flex flex-wrap items-center gap-1 break-words text-[11px] text-[var(--color-05)]">
            {post.authorFullName && (
              <span className="break-words font-medium text-[var(--color-01)]">
                {post.authorFullName}
              </span>
            )}
            {post.authorUsername && (
              <span className="break-words">@{post.authorUsername}</span>
            )}
          </div>
        )}

        {categories.length > 0 && (
          <div className="flex flex-wrap gap-1 pt-0.5">
            {categories.map((cat, idx) => (
              <span
                key={`${cat}-${idx}`}
                className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-[var(--color-02)]"
              >
                {cat}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-1 pt-1 text-xs font-semibold text-[var(--color-02)]">
          <span>{t('chat.readPost')}</span>
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </div>
      </div>
    </Link>
  );
}
