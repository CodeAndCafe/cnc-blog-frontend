import {
  type SeoLocale,
  DEFAULT_SITE_URL,
  SITE_METADATA_BY_LOCALE,
  SITE_NAME,
} from '@/lib/seo/site';

import { resolveLocalizedPost } from '@/utils/post-i18n';

import type { IPostItem } from '@/types/model/posts';

function normalizeBaseOrigin(siteUrl: string): string {
  let base = (siteUrl || '').trim().replace(/\/+$/, '') || DEFAULT_SITE_URL;
  try {
    const parsed = new URL(base);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      base = DEFAULT_SITE_URL;
    }
  } catch {
    base = DEFAULT_SITE_URL;
  }
  return base;
}

export function buildWebSiteOrganizationJsonLd(
  siteUrl: string,
  locale: SeoLocale = 'vi',
): Record<string, unknown> {
  const base = normalizeBaseOrigin(siteUrl);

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
          width: 512,
          height: 512,
        },
        image: { '@id': `${base}/#logo` },
      },
      {
        '@type': 'WebSite',
        '@id': `${base}/#website`,
        url: `${base}/`,
        name: SITE_NAME,
        alternateName: localeMeta.title,
        description: localeMeta.description,
        inLanguage: ['vi-VN', 'en-US', 'ja-JP'],
        publisher: { '@id': `${base}/#organization` },
      },
    ],
  };
}

export function buildHomeCollectionJsonLd(
  posts: IPostItem[],
  siteUrl: string,
  page = 1,
  locale: SeoLocale = 'vi',
): Record<string, unknown> {
  const base = normalizeBaseOrigin(siteUrl);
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
    inLanguage: localeMeta.ogLocale.replace('_', '-'),
    isPartOf: { '@id': `${base}/#website` },
    mainEntity: {
      '@type': 'ItemList',
      numberOfItems: validPosts.length,
      itemListElement: validPosts.map((post, index) => {
        const slug = (post.slug || '').trim();
        const localized = resolveLocalizedPost(post, locale);
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: `${base}/blogs/${encodeURIComponent(slug)}`,
          name: localized.title,
        };
      }),
    },
  };
}
