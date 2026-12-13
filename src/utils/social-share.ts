import { DEFAULT_SITE_URL } from '@/lib/seo/site';

export type ExternalSharePlatformId =
  | 'facebook'
  | 'x'
  | 'linkedin'
  | 'telegram'
  | 'threads'
  | 'reddit'
  | 'whatsapp'
  | 'email';

export interface ExternalSharePayload {
  url: string;
  title: string;
  description?: string;
}

export interface ExternalShareOption {
  id: ExternalSharePlatformId;
  label: string;
  href: string;
  isMailto?: boolean;
}

export function buildAbsoluteShareUrl(pathOrUrl: string): string {
  const trimmed = pathOrUrl.trim();
  if (!trimmed) {
    return DEFAULT_SITE_URL;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const normalizedPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  if (typeof window !== 'undefined' && window.location?.origin) {
    const origin = window.location.origin.replace(/\/+$/, '');
    if (/^https?:\/\//i.test(origin)) {
      return `${origin}${normalizedPath}`;
    }
  }
  return `${DEFAULT_SITE_URL}${normalizedPath}`;
}

export function buildPostShareUrl(slugOrId: string): string {
  const cleanRef = slugOrId.trim();
  if (!cleanRef) {
    return DEFAULT_SITE_URL;
  }
  return buildAbsoluteShareUrl(`/blogs/${encodeURIComponent(cleanRef)}`);
}

export function buildExternalShareOptions(
  payload: ExternalSharePayload,
): ExternalShareOption[] {
  const url = buildAbsoluteShareUrl(payload.url);
  const title = payload.title.trim() || 'Code & Cafe';
  const description = payload.description?.trim() || '';
  const summaryText = description ? `${title}\n${description}` : title;
  const textWithUrl = `${title}\n${url}`;
  const emailBody = description
    ? `${title}\n\n${description}\n\n${url}`
    : `${title}\n\n${url}`;

  return [
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`,
    },
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(summaryText)}`,
    },
    {
      id: 'threads',
      label: 'Threads',
      href: `https://www.threads.net/intent/post?text=${encodeURIComponent(textWithUrl)}`,
    },
    {
      id: 'reddit',
      label: 'Reddit',
      href: `https://www.reddit.com/submit?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://api.whatsapp.com/send?text=${encodeURIComponent(`${title} ${url}`)}`,
    },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(emailBody)}`,
      isMailto: true,
    },
  ];
}

export function openExternalShareTarget(option: ExternalShareOption): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (option.isMailto) {
    window.location.href = option.href;
    return;
  }

  const popupWidth = 620;
  const popupHeight = 640;
  const dualScreenLeft = window.screenLeft ?? window.screenX ?? 0;
  const dualScreenTop = window.screenTop ?? window.screenY ?? 0;
  const viewportWidth =
    window.innerWidth || document.documentElement.clientWidth || screen.width;
  const viewportHeight =
    window.innerHeight ||
    document.documentElement.clientHeight ||
    screen.height;
  const left = Math.max(0, dualScreenLeft + (viewportWidth - popupWidth) / 2);
  const top = Math.max(0, dualScreenTop + (viewportHeight - popupHeight) / 2);

  const popup = window.open(
    option.href,
    '_blank',
    `noopener,noreferrer,width=${popupWidth},height=${popupHeight},left=${Math.round(left)},top=${Math.round(top)}`,
  );

  if (!popup) {
    window.open(option.href, '_blank', 'noopener,noreferrer');
  }
}

export async function copyShareUrlToClipboard(url: string): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }
  const cleanUrl = buildAbsoluteShareUrl(url);
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(cleanUrl);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = cleanUrl;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function canUseNativeWebShare(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  );
}

export async function triggerNativeWebShare(
  payload: ExternalSharePayload,
): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (!canUseNativeWebShare()) {
    return 'unsupported';
  }
  const cleanUrl = buildAbsoluteShareUrl(payload.url);
  try {
    await navigator.share({
      title: payload.title.trim() || 'Code & Cafe',
      text: payload.description?.trim() || payload.title.trim(),
      url: cleanUrl,
    });
    return 'shared';
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'cancelled';
    }
    return 'unsupported';
  }
}
