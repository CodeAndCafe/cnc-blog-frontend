import type * as React from 'react';

import { SITE_DESCRIPTION, SITE_NAME, toAbsoluteUrl } from '@/lib/seo/site';

export type SeoMetaTag = React.JSX.IntrinsicElements['meta'];
export type SeoLinkTag = React.JSX.IntrinsicElements['link'];

export interface SeoImageInput {
  url: string;
  width?: number;
  height?: number;
  alt?: string;
}

export interface BuildSeoHeadOptions {
  title?: string;
  titleTemplate?: boolean;
  description?: string;
  canonical?: string;
  keywords?: string[];
  authors?: string[];
  noIndex?: boolean;
  robots?: string;
  referrer?: string;
  ogType?: 'website' | 'article' | 'profile';
  ogUrl?: string;
  ogLocale?: string;
  ogAlternateLocales?: string[];
  image?: SeoImageInput | string | null;
  article?: {
    publishedTime?: string;
    modifiedTime?: string;
    section?: string;
    authors?: string[];
    tags?: string[];
  };
  profile?: {
    username?: string;
  };
  extraMeta?: SeoMetaTag[];
  extraLinks?: SeoLinkTag[];
}

export interface SeoHeadResult {
  meta: SeoMetaTag[];
  links: SeoLinkTag[];
}

function formatSeoTitle(
  title?: string,
  useTemplate = true,
): string | undefined {
  const trimmed = (title || '').trim();
  if (!trimmed) {
    return undefined;
  }
  if (!useTemplate || trimmed.includes(SITE_NAME)) {
    return trimmed;
  }
  return `${trimmed} | ${SITE_NAME}`;
}

function normalizeImageInput(
  image?: SeoImageInput | string | null,
  fallbackAlt?: string,
): SeoImageInput | null {
  if (!image) {
    return null;
  }
  if (typeof image === 'string') {
    const trimmed = image.trim();
    if (!trimmed) {
      return null;
    }
    return {
      url: toAbsoluteUrl(trimmed),
      width: 1200,
      height: 630,
      alt: fallbackAlt,
    };
  }
  const url = (image.url || '').trim();
  if (!url) {
    return null;
  }
  return {
    url: toAbsoluteUrl(url),
    width: image.width,
    height: image.height,
    alt: image.alt || fallbackAlt,
  };
}

export function buildSeoHead(options: BuildSeoHeadOptions): SeoHeadResult {
  const meta: SeoMetaTag[] = [];
  const links: SeoLinkTag[] = [];

  const resolvedTitle = formatSeoTitle(
    options.title,
    options.titleTemplate ?? true,
  );
  const description = (options.description || '').trim();
  const canonicalUrl = options.canonical
    ? toAbsoluteUrl(options.canonical)
    : undefined;
  const ogUrl = options.ogUrl ? toAbsoluteUrl(options.ogUrl) : canonicalUrl;

  if (resolvedTitle) {
    meta.push({ title: resolvedTitle });
  }

  if (description) {
    meta.push({ name: 'description', content: description });
  }

  if (options.keywords && options.keywords.length > 0) {
    const normalizedKeywords = options.keywords
      .map((item) => item.trim())
      .filter(Boolean);
    if (normalizedKeywords.length > 0) {
      meta.push({ name: 'keywords', content: normalizedKeywords.join(', ') });
    }
  }

  if (options.authors && options.authors.length > 0) {
    const normalizedAuthors = options.authors
      .map((item) => item.trim())
      .filter(Boolean);
    if (normalizedAuthors.length > 0) {
      meta.push({ name: 'author', content: normalizedAuthors.join(', ') });
    }
  }

  if (options.noIndex) {
    meta.push({
      name: 'robots',
      content: options.robots || 'noindex, nofollow',
    });
  } else if (options.robots) {
    meta.push({ name: 'robots', content: options.robots });
  }

  if (options.referrer) {
    meta.push({ name: 'referrer', content: options.referrer });
  }

  if (canonicalUrl) {
    links.push({ rel: 'canonical', href: canonicalUrl });
  }

  const ogTitle = resolvedTitle;
  const ogDescription = description || (options.ogType ? SITE_DESCRIPTION : '');
  const resolvedImage = normalizeImageInput(
    options.image,
    ogTitle || SITE_NAME,
  );

  if (options.ogType) {
    meta.push({ property: 'og:type', content: options.ogType });
    meta.push({ property: 'og:site_name', content: SITE_NAME });
    if (ogUrl) {
      meta.push({ property: 'og:url', content: ogUrl });
    }
    if (ogTitle) {
      meta.push({ property: 'og:title', content: ogTitle });
    }
    if (ogDescription) {
      meta.push({ property: 'og:description', content: ogDescription });
    }
    if (options.ogLocale) {
      meta.push({ property: 'og:locale', content: options.ogLocale });
    }
    if (options.ogAlternateLocales && options.ogAlternateLocales.length > 0) {
      for (const altLocale of options.ogAlternateLocales) {
        if (altLocale.trim()) {
          meta.push({
            property: 'og:locale:alternate',
            content: altLocale.trim(),
          });
        }
      }
    }
    if (resolvedImage) {
      meta.push({ property: 'og:image', content: resolvedImage.url });
      if (resolvedImage.width) {
        meta.push({
          property: 'og:image:width',
          content: String(resolvedImage.width),
        });
      }
      if (resolvedImage.height) {
        meta.push({
          property: 'og:image:height',
          content: String(resolvedImage.height),
        });
      }
      if (resolvedImage.alt) {
        meta.push({ property: 'og:image:alt', content: resolvedImage.alt });
      }
    }

    if (options.ogType === 'article' && options.article) {
      if (options.article.publishedTime) {
        meta.push({
          property: 'article:published_time',
          content: options.article.publishedTime,
        });
      }
      if (options.article.modifiedTime) {
        meta.push({
          property: 'article:modified_time',
          content: options.article.modifiedTime,
        });
      }
      if (options.article.section) {
        meta.push({
          property: 'article:section',
          content: options.article.section,
        });
      }
      if (options.article.authors) {
        for (const author of options.article.authors) {
          if (author.trim()) {
            meta.push({ property: 'article:author', content: author.trim() });
          }
        }
      }
      if (options.article.tags && options.article.tags.length > 0) {
        const cleanTags = options.article.tags
          .map((tag) => tag.trim())
          .filter(Boolean);
        if (cleanTags.length > 0) {
          meta.push({ property: 'article:tag', content: cleanTags.join(', ') });
        }
      }
    }

    if (options.ogType === 'profile' && options.profile?.username) {
      meta.push({
        property: 'profile:username',
        content: options.profile.username,
      });
    }

    meta.push({ name: 'twitter:card', content: 'summary_large_image' });
    if (ogTitle) {
      meta.push({ name: 'twitter:title', content: ogTitle });
    }
    if (ogDescription) {
      meta.push({ name: 'twitter:description', content: ogDescription });
    }
    if (resolvedImage) {
      meta.push({ name: 'twitter:image', content: resolvedImage.url });
    }
  }

  if (options.extraMeta) {
    meta.push(...options.extraMeta);
  }

  if (options.extraLinks) {
    links.push(...options.extraLinks);
  }

  return { meta, links };
}
