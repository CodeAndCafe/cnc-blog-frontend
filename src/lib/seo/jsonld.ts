import {
  countPlainWords,
  detectContentLanguage,
  estimateReadingMinutes,
  extractPostKeywords,
} from '@/lib/seo/keywords';
import {
  type SeoLocale,
  DEFAULT_SITE_URL,
  isReservedUsername,
  resolveAbsoluteMediaUrl,
  SITE_DESCRIPTION,
  SITE_METADATA_BY_LOCALE,
  SITE_NAME,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import { POST_LOCALE_META, resolveLocalizedPost } from '@/utils/post-i18n';

import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

export type JsonLdNode = Record<string, unknown>;

export function normalizeSiteOrigin(siteUrl: string): string {
  const trimmed = (siteUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return DEFAULT_SITE_URL;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    // Fall back to default canonical origin
  }
  return DEFAULT_SITE_URL;
}

export function toSafeHttpUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) {
    return undefined;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return undefined;
  }
  return undefined;
}

/**
 * Build root `@graph` JSON-LD combining `Organization` and `WebSite` for Code & Cafe.
 */
export function buildWebSiteOrganizationJsonLd(
  siteUrl: string,
  locale: SeoLocale = 'vi',
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const logoUrl = `${base}/brand/logo-mark-512.png`;
  const localeMeta =
    SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${base}/#organization`,
        name: SITE_NAME,
        alternateName: 'CNC Blog',
        url: `${base}/`,
        description: localeMeta.description,
        knowsAbout: [
          'Rust',
          '.NET',
          'C#',
          'Backend Architecture',
          'PostgreSQL',
          'TypeScript',
          'React',
          'Distributed Systems',
        ],
        logo: {
          '@type': 'ImageObject',
          '@id': `${base}/#logo`,
          url: logoUrl,
          contentUrl: logoUrl,
          width: 512,
          height: 512,
          caption: SITE_NAME,
        },
        image: {
          '@id': `${base}/#logo`,
        },
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: `${base}/`,
        name: SITE_NAME,
        alternateName: localeMeta.title,
        description: localeMeta.description,
        inLanguage: ['vi-VN', 'en-US', 'ja-JP'],
        publisher: {
          '@id': `${base}/#organization`,
        },
      },
    ],
  };
}

/**
 * Build Schema.org `CollectionPage` + `ItemList` JSON-LD for the homepage article feed.
 */
export function buildHomeCollectionJsonLd(
  posts: IPostItem[],
  siteUrl: string,
  page = 1,
  locale: SeoLocale = 'vi',
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const localeMeta =
    SITE_METADATA_BY_LOCALE[locale] || SITE_METADATA_BY_LOCALE.vi;
  const pageUrl = page > 1 ? `${base}/?page=${page}` : `${base}/`;
  const validPosts = (posts || []).filter((p) => Boolean(p?.slug?.trim()));

  return {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    '@id': `${pageUrl}#collection`,
    url: pageUrl,
    name:
      page > 1
        ? `${localeMeta.title} (${localeMeta.pageLabel(page)})`
        : localeMeta.title,
    description: localeMeta.description,
    inLanguage: localeMeta.ogLocale.replace('_', '-'),
    isPartOf: {
      '@id': `${base}/#website`,
    },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: validPosts.length,
      itemListElement: validPosts.map((post, index) => {
        const slug = (post.slug || '').trim();
        const postUrl = `${base}/blogs/${encodeURIComponent(slug)}`;
        const localized = resolveLocalizedPost(post, locale);
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: postUrl,
          name: localized.title,
        };
      }),
    },
  };
}

export interface IBlogPostingJsonLdMetrics {
  seoDescription?: string;
  wordCount?: number;
  readingMinutes?: number;
}

/**
 * Build Schema.org `BlogPosting` JSON-LD for a blog post detail page.
 */
export function buildBlogPostingJsonLd(
  post: IPostItemDetail,
  siteUrl: string,
  locale?: SeoLocale,
  metrics?: IBlogPostingJsonLdMetrics,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const slugSegment = encodeURIComponent(post.slug || post.id);
  const postUrl = `${base}/blogs/${slugSegment}`;
  const postWithDates = post as IPostItemDetail & { updatedAt?: string };

  const localized = resolveLocalizedPost(post, locale);
  const plainContent = localized.content ? stripHtml(localized.content) : '';
  const description =
    metrics?.seoDescription ||
    truncateDescription(
      stripHtml(localized.description) || plainContent || SITE_DESCRIPTION,
      200,
    );
  const imageUrl =
    resolveAbsoluteMediaUrl(post.image) || `${base}/brand/og-default.png`;
  const wordCount =
    typeof metrics?.wordCount === 'number' && metrics.wordCount > 0
      ? metrics.wordCount
      : countPlainWords(plainContent);
  const readingMinutes =
    typeof metrics?.readingMinutes === 'number' && metrics.readingMinutes > 0
      ? metrics.readingMinutes
      : estimateReadingMinutes(plainContent);
  const inLanguage =
    post.translations || post.defaultLocale
      ? POST_LOCALE_META[localized.resolvedLocale].bcp47
      : detectContentLanguage(`${localized.title} ${description}`);

  const categories = Array.isArray(post.categories)
    ? post.categories.map((cat) => cat.trim()).filter(Boolean)
    : [];
  const enrichedKeywords = extractPostKeywords(
    {
      title: localized.title,
      description: localized.description,
      categories: post.categories,
    },
    12,
  );

  let author: JsonLdNode;
  if (post.authorProfile) {
    const authorName =
      post.authorProfile.fullName?.trim() ||
      post.authorProfile.username?.trim() ||
      post.author?.trim() ||
      SITE_NAME;
    const authorUsername = post.authorProfile.username?.trim() || '';
    const authorAvatar = resolveAbsoluteMediaUrl(post.authorProfile.avatarUrl);

    author = {
      '@type': 'Person',
      name: authorName,
      ...(authorUsername && !isReservedUsername(authorUsername)
        ? { url: `${base}/${encodeURIComponent(authorUsername)}` }
        : {}),
      ...(authorAvatar ? { image: authorAvatar } : {}),
    };
  } else if (post.author?.trim()) {
    author = {
      '@type': 'Person',
      name: post.author.trim(),
    };
  } else {
    author = {
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: SITE_NAME,
    };
  }

  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': `${postUrl}#article`,
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': postUrl,
    },
    url: postUrl,
    headline: localized.title,
    description,
    image: [imageUrl],
    ...(post.createdAt ? { datePublished: post.createdAt } : {}),
    ...(postWithDates.updatedAt || post.createdAt
      ? { dateModified: postWithDates.updatedAt || post.createdAt }
      : {}),
    author,
    publisher: {
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: SITE_NAME,
      logo: {
        '@type': 'ImageObject',
        url: `${base}/brand/logo-mark-512.png`,
        width: 512,
        height: 512,
      },
    },
    isPartOf: {
      '@id': `${base}/#website`,
    },
    inLanguage,
    ...(categories.length > 0
      ? {
          articleSection: categories[0],
          about: categories.map((cat) => ({ '@type': 'Thing', name: cat })),
        }
      : {}),
    ...(enrichedKeywords.length > 0 ? { keywords: enrichedKeywords } : {}),
    ...(wordCount > 0
      ? { wordCount, timeRequired: `PT${readingMinutes}M` }
      : {}),
  };
}

/**
 * Build Schema.org `BreadcrumbList` JSON-LD for hierarchical navigation trails.
 */
export function buildBreadcrumbJsonLd(
  items: Array<{ name: string; url: string }>,
): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
