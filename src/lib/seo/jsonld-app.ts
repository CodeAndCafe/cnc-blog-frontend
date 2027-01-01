import {
  formatApkSize,
  type IMobileAppRelease,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import { type JsonLdNode, normalizeSiteOrigin } from '@/lib/seo/jsonld';
import type { SeoLocale } from '@/lib/seo/site';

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
    publisher: { '@id': `${base}/#organization` },
  };
}
