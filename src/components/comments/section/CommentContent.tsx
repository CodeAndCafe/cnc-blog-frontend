import { Link } from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';

import { getAvatarInitials } from '@/utils/realtimeUi';
import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type { ICommentAuthor } from '@/types/model/comment';

/**
 * Pure-React mention renderer: turns `@username` tokens into clickable `<Link>` pills
 * aligned with backend `extract_mentioned_usernames` (up to 40 chars of `[A-Za-z0-9_.-]`,
 * trailing `.` trimmed outside the link, start-of-string or non-word boundary before `@`)
 * without ever using `dangerouslySetInnerHTML`.
 */
export function renderCommentContentWithMentions(
  content: string,
): React.ReactNode[] {
  if (!content) return [];

  const nodes: React.ReactNode[] = [];
  const regex = /@([A-Za-z0-9_.-]{1,40})/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = regex.exec(content);
  let keyCounter = 0;

  while (match !== null) {
    const matchStart = match.index;
    const rawUsername = match[1] || '';
    const validBoundary =
      matchStart === 0 || !/[A-Za-z0-9_]/.test(content[matchStart - 1]);

    if (!validBoundary) {
      match = regex.exec(content);
      continue;
    }

    const cleanUsername = rawUsername.replace(/\.+$/, '');
    const trailingDots = rawUsername.slice(cleanUsername.length);

    if (!cleanUsername) {
      match = regex.exec(content);
      continue;
    }

    const textBefore = content.slice(lastIndex, matchStart);
    if (textBefore) {
      nodes.push(
        <React.Fragment key={`txt-${keyCounter++}`}>
          {textBefore}
        </React.Fragment>,
      );
    }

    nodes.push(
      <Link
        key={`mention-${keyCounter++}`}
        to="/$username"
        params={{ username: cleanUsername }}
        className="inline break-all rounded-md bg-primary/[0.12] px-1.5 py-0.5 font-semibold text-[var(--color-02)] transition-colors hover:bg-primary/20 hover:underline"
      >
        @{cleanUsername}
      </Link>,
    );

    if (trailingDots) {
      nodes.push(
        <React.Fragment key={`dots-${keyCounter++}`}>
          {trailingDots}
        </React.Fragment>,
      );
    }

    lastIndex = matchStart + match[0].length;
    match = regex.exec(content);
  }

  if (lastIndex < content.length) {
    nodes.push(
      <React.Fragment key={`tail-${keyCounter++}`}>
        {content.slice(lastIndex)}
      </React.Fragment>,
    );
  }

  return nodes;
}

export function CommentAvatar({
  author,
  size = 'md',
}: {
  author: Pick<ICommentAuthor, 'username' | 'fullName' | 'avatarUrl'>;
  size?: 'sm' | 'md';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolvedUrl = resolveMediaUrl(author.avatarUrl);
  const displayName = author.fullName || author.username || 'User';
  const initials = getAvatarInitials(displayName);
  const sizeClass = size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs';

  useEffect(() => {
    setImgFailed(false);
  }, [resolvedUrl]);

  const avatarContent =
    resolvedUrl && !imgFailed ? (
      <img
        src={resolvedUrl}
        alt={displayName}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} shrink-0 rounded-full border border-foreground/20 object-cover`}
      />
    ) : (
      <span
        aria-hidden="true"
        className={`${sizeClass} inline-flex shrink-0 items-center justify-center rounded-full border border-primary/25 bg-primary/15 font-bold text-[var(--color-02)]`}
      >
        {initials}
      </span>
    );

  if (author.username) {
    return (
      <Link
        to="/$username"
        params={{ username: author.username }}
        title={`Xem trang cá nhân của ${displayName}`}
        className="shrink-0 transition-opacity hover:opacity-85"
      >
        {avatarContent}
      </Link>
    );
  }

  return <div className="shrink-0">{avatarContent}</div>;
}
