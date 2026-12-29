import {
  type AboutLocale,
  type IAboutTeamPayload,
  type TeamMemberKey,
  ABOUT_METADATA,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
import { type JsonLdNode, normalizeSiteOrigin } from '@/lib/seo/jsonld';
import { resolveAbsoluteMediaUrl, SITE_NAME } from '@/lib/seo/site';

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
  { key: 'phuoc', name: 'Ho Thanh Phuoc', alternateName: 'Hồ Thanh Phước' },
  {
    key: 'nguyen',
    name: 'Nguyen Dac Khoi Nguyen',
    alternateName: 'Nguyễn Đắc Khôi Nguyên',
  },
  { key: 'hieu', name: 'Luong Minh Hieu', alternateName: 'Lương Minh Hiếu' },
];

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
    isPartOf: { '@id': `${base}/#website` },
    about: { '@id': `${base}/#organization` },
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
