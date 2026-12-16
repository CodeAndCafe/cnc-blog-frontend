import {
  type AboutLocale,
  type IAboutTeamPayload,
  type TeamMemberKey,
  ABOUT_METADATA,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
import {
  type IMobileAppRelease,
  formatApkSize,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import {
  countPlainWords,
  detectContentLanguage,
  estimateReadingMinutes,
  extractCvSkillsForSeo,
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

import type { ICvEnvelopeResponse } from '@/types/model/cv';
import type { IPostItem, IPostItemDetail } from '@/types/model/posts';

export type JsonLdNode = Record<string, unknown>;

function normalizeSiteOrigin(siteUrl: string): string {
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

function toSafeHttpUrl(raw?: string | null): string | undefined {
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
        const coverUrl = resolveAbsoluteMediaUrl(post.image);
        const localized = resolveLocalizedPost(post, locale);
        const localizedDesc = truncateDescription(
          stripHtml(localized.description),
          160,
        );
        return {
          '@type': 'ListItem',
          position: index + 1,
          url: postUrl,
          name: localized.title,
          ...(localizedDesc ? { description: localizedDesc } : {}),
          ...(coverUrl ? { image: coverUrl } : {}),
        };
      }),
    },
  };
}

/**
 * Build Schema.org `BlogPosting` JSON-LD for a blog post detail page.
 */
export function buildBlogPostingJsonLd(
  post: IPostItemDetail,
  siteUrl: string,
  locale?: SeoLocale,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const slugSegment = encodeURIComponent(post.slug || post.id);
  const postUrl = `${base}/blogs/${slugSegment}`;
  const postWithDates = post as IPostItemDetail & { updatedAt?: string };

  const localized = resolveLocalizedPost(post, locale);
  const plainContent = stripHtml(localized.content);
  const description = truncateDescription(
    stripHtml(localized.description) || plainContent || SITE_DESCRIPTION,
    200,
  );
  const imageUrl =
    resolveAbsoluteMediaUrl(post.image) || `${base}/brand/og-default.png`;
  const wordCount = countPlainWords(plainContent);
  const readingMinutes = estimateReadingMinutes(plainContent);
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

function extractCvSkills(cvData: ICvEnvelopeResponse): string[] {
  return extractCvSkillsForSeo(cvData, 25);
}

/**
 * Build Schema.org `ProfilePage` + `Person` JSON-LD for a public developer CV page (`/<username>`).
 */
export function buildProfilePageJsonLd(
  cvData: ICvEnvelopeResponse,
  siteUrl: string,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const username = cvData.user.username.trim();
  const profileUrl = `${base}/${encodeURIComponent(username)}`;

  const fullName =
    cvData.cv.fullName?.trim() || cvData.user.fullName?.trim() || username;
  const headline = cvData.cv.headline?.trim() || '';
  const description = truncateDescription(
    stripHtml(cvData.cv.bio) || stripHtml(cvData.cv.tagline) || headline,
    200,
  );
  const avatarUrl = resolveAbsoluteMediaUrl(
    cvData.cv.avatarUrl || cvData.user.avatarImageUrl,
  );

  const sameAsSet = new Set<string>();
  const websiteUrl = toSafeHttpUrl(cvData.cv.website);
  if (websiteUrl) {
    sameAsSet.add(websiteUrl);
  }
  if (Array.isArray(cvData.cv.socialLinks)) {
    for (const link of cvData.cv.socialLinks) {
      const safeUrl = toSafeHttpUrl(link?.url);
      if (safeUrl) {
        sameAsSet.add(safeUrl);
      }
    }
  }
  const sameAs = Array.from(sameAsSet);
  const knowsAbout = extractCvSkills(cvData);

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${profileUrl}#profilepage`,
    url: profileUrl,
    name: `${fullName} (@${username})`,
    ...(description ? { description } : {}),
    ...(cvData.user.createdAt ? { dateCreated: cvData.user.createdAt } : {}),
    ...(cvData.updatedAt ? { dateModified: cvData.updatedAt } : {}),
    isPartOf: {
      '@id': `${base}/#website`,
    },
    mainEntity: {
      '@type': 'Person',
      '@id': `${profileUrl}#person`,
      name: fullName,
      alternateName: `@${username}`,
      identifier: username,
      url: profileUrl,
      ...(headline ? { jobTitle: headline } : {}),
      ...(description ? { description } : {}),
      ...(avatarUrl ? { image: avatarUrl } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
      ...(knowsAbout.length > 0 ? { knowsAbout } : {}),
    },
  };
}

const ABOUT_JSONLD_LANGUAGE: Record<AboutLocale, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
};

const ABOUT_JSONLD_ROLES: Record<AboutLocale, Record<TeamMemberKey, string>> = {
  vi: {
    phuoc: 'Kỹ sư UI/UX & Frontend',
    nguyen: 'Kỹ sư Core & Backend',
    hieu: 'Kỹ sư Full-Stack & Tech Lead',
  },
  en: {
    phuoc: 'UI/UX & Frontend Engineer',
    nguyen: 'Core & Backend Systems Engineer',
    hieu: 'Full-Stack Engineer & Tech Lead',
  },
  ja: {
    phuoc: 'UI/UX・フロントエンドエンジニア',
    nguyen: 'コア・バックエンドシステムエンジニア',
    hieu: 'フルスタックエンジニア・テックリード',
  },
};

const ABOUT_JSONLD_MEMBERS: Array<{
  key: TeamMemberKey;
  name: string;
  alternateName: string;
}> = [
  {
    key: 'phuoc',
    name: 'Ho Thanh Phuoc',
    alternateName: 'Hồ Thanh Phước',
  },
  {
    key: 'nguyen',
    name: 'Nguyen Dac Khoi Nguyen',
    alternateName: 'Nguyễn Đắc Khôi Nguyên',
  },
  {
    key: 'hieu',
    name: 'Luong Minh Hieu',
    alternateName: 'Lương Minh Hiếu',
  },
];

/**
 * Build Schema.org `AboutPage` JSON-LD for `/about` featuring the Code & Cafe 3-engineer team.
 */
export function buildAboutPageJsonLd(
  siteUrl: string,
  locale: AboutLocale = 'en',
  team?: IAboutTeamPayload,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const aboutUrl = `${base}/about`;
  const meta = ABOUT_METADATA[locale] || ABOUT_METADATA.en;
  const roles = ABOUT_JSONLD_ROLES[locale] || ABOUT_JSONLD_ROLES.en;

  const members: JsonLdNode[] = ABOUT_JSONLD_MEMBERS.map((entry) => {
    const cv = team?.[entry.key];
    const username = cv?.username || TEAM_USERNAMES[entry.key];
    const avatarUrl = resolveAbsoluteMediaUrl(cv?.avatarUrl);
    const sameAs = [cv?.githubUrl, cv?.linkedinUrl, cv?.websiteUrl].filter(
      (url): url is string => Boolean(url),
    );
    const knowsAbout = Array.isArray(cv?.skills) ? cv.skills.slice(0, 12) : [];

    return {
      '@type': 'Person',
      name: entry.name,
      alternateName: entry.alternateName,
      jobTitle: roles[entry.key],
      url: `${base}/${encodeURIComponent(username)}`,
      ...(avatarUrl ? { image: avatarUrl } : {}),
      ...(sameAs.length > 0 ? { sameAs } : {}),
      ...(knowsAbout.length > 0 ? { knowsAbout } : {}),
    };
  });

  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    '@id': `${aboutUrl}#aboutpage`,
    url: aboutUrl,
    inLanguage: ABOUT_JSONLD_LANGUAGE[locale] || 'en-US',
    name: `${meta.title} | ${SITE_NAME}`,
    description: meta.description,
    isPartOf: {
      '@id': `${base}/#website`,
    },
    about: {
      '@id': `${base}/#organization`,
    },
    mainEntity: {
      '@type': 'Organization',
      '@id': `${base}/#organization`,
      name: SITE_NAME,
      url: `${base}/`,
      description: meta.description,
      member: members,
    },
  };
}

/**
 * Build Schema.org `SoftwareApplication` JSON-LD for `/app` Android APK release page.
 */
export function buildMobileAppJsonLd(
  siteUrl: string,
  locale: SeoLocale,
  release: IMobileAppRelease,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const appUrl = `${base}/app`;
  const meta = MOBILE_APP_SEO_META[locale] || MOBILE_APP_SEO_META.vi;
  const changelog = release.changelog[locale] || release.changelog.vi;

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${appUrl}#android-app`,
    name: `${release.appName} Mobile`,
    alternateName: 'Code & Cafe Android',
    url: appUrl,
    downloadUrl: release.downloadUrl,
    installUrl: appUrl,
    applicationCategory: 'CommunicationApplication',
    operatingSystem: `${release.minAndroid} (API ${release.minSdk}-${release.targetSdk})`,
    softwareVersion: release.versionName,
    fileSize: formatApkSize(release.sizeBytes),
    datePublished: release.releaseDate,
    dateModified: release.releaseDate,
    inLanguage: ['vi-VN', 'en-US', 'ja-JP'],
    description: meta.description,
    releaseNotes: changelog.join(' '),
    image: `${base}/brand/logo-mark-512.png`,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
    },
    publisher: {
      '@id': `${base}/#organization`,
    },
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
