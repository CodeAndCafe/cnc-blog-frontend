import {
  type JsonLdNode,
  normalizeSiteOrigin,
  toSafeHttpUrl,
} from '@/lib/seo/jsonld';
import { extractCvSkillsForSeo } from '@/lib/seo/keywords';
import {
  resolveAbsoluteMediaUrl,
  stripHtml,
  truncateDescription,
} from '@/lib/seo/site';

import type { ICvEnvelopeResponse } from '@/types/model/cv';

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
  const knowsAbout = extractCvSkillsForSeo(cvData, 25);

  return {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    '@id': `${profileUrl}#profilepage`,
    url: profileUrl,
    name: `${fullName} (@${username})`,
    ...(description ? { description } : {}),
    ...(cvData.user.createdAt ? { dateCreated: cvData.user.createdAt } : {}),
    ...(cvData.updatedAt ? { dateModified: cvData.updatedAt } : {}),
    isPartOf: { '@id': `${base}/#website` },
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
