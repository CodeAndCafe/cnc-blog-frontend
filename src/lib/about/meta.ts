import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  ICvBlock,
  ICvEnvelopeResponse,
  ISkillsData,
  ITechStackData,
  TechStackTier,
} from '@/types/model/cv';

export type AboutLocale = 'vi' | 'en' | 'ja';

export type TeamMemberKey = 'phuoc' | 'nguyen' | 'hieu';

export const TEAM_USERNAMES: Record<TeamMemberKey, string> = {
  phuoc: 'thanhphuocho11',
  nguyen: 'nguyen123mitu',
  hieu: 'minhhieudn98',
};

export const TEAM_MEMBER_ORDER: readonly TeamMemberKey[] = [
  'phuoc',
  'nguyen',
  'hieu',
];

export interface ISanitizedMemberCv {
  username: string;
  fullName: string;
  headline: string;
  avatarUrl: string | null;
  bio: string | null;
  skills: string[];
  githubUrl: string | null;
  linkedinUrl: string | null;
  websiteUrl: string | null;
  cvUrl: string;
  hasPublicCv: boolean;
}

export interface IAboutTeamPayload {
  phuoc: ISanitizedMemberCv;
  nguyen: ISanitizedMemberCv;
  hieu: ISanitizedMemberCv;
}

export const ABOUT_METADATA: Record<
  AboutLocale,
  { title: string; description: string; keywords: string[] }
> = {
  vi: {
    title: 'Nhóm kỹ sư Code & Cafe - Go, .NET, React & Mobile',
    description:
      'Ba kỹ sư sáng lập Code & Cafe: Hồ Thanh Phước (UI/UX Frontend), Nguyễn Đắc Khôi Nguyên (Core & Backend Go) và Lương Minh Hiếu (Full-Stack & Tech Lead).',
    keywords: [
      'Code & Cafe',
      'nhóm kỹ sư phần mềm Việt Nam',
      'Hồ Thanh Phước',
      'Nguyễn Đắc Khôi Nguyên',
      'Lương Minh Hiếu',
      'Go 1.26',
      'lập trình .NET',
      'TanStack Start',
      'Tailwind CSS',
      'Valkey 9',
      'SeaweedFS S3',
      'LiveKit',
      'PostgreSQL 18',
      'ReactLynx',
      'UI/UX Frontend',
    ],
  },
  en: {
    title: 'Code & Cafe Engineering Team - Go, .NET & Full-Stack',
    description:
      'Meet the three engineers behind Code & Cafe: Ho Thanh Phuoc (UI/UX Frontend), Nguyen Dac Khoi Nguyen (Core & Backend Go), and Luong Minh Hieu (Full-Stack Lead).',
    keywords: [
      'Code & Cafe',
      'software engineering team Vietnam',
      'Ho Thanh Phuoc',
      'Nguyen Dac Khoi Nguyen',
      'Luong Minh Hieu',
      'Go 1.26',
      '.NET',
      'TanStack Start',
      'Tailwind CSS',
      'Valkey 9',
      'SeaweedFS S3',
      'LiveKit',
      'PostgreSQL 18',
      'ReactLynx',
      'WebGL2',
    ],
  },
  ja: {
    title: 'Code & Cafe 開発チーム - Go・.NET・フルスタック',
    description:
      'Code & Cafe を構築するエンジニア3名（Ho Thanh Phuoc、Nguyen Dac Khoi Nguyen、Luong Minh Hieu）と、Go 1.26・TanStack Start・Valkey 9 による5層アーキテクチャを紹介します。',
    keywords: [
      'Code & Cafe',
      'ベトナム開発チーム',
      'Ho Thanh Phuoc',
      'Nguyen Dac Khoi Nguyen',
      'Luong Minh Hieu',
      'Go 1.26',
      '.NET',
      'TanStack Start',
      'Tailwind CSS',
      'Valkey 9',
      'SeaweedFS S3',
      'LiveKit',
      'PostgreSQL 18',
      'ReactLynx',
      'WebGL2',
    ],
  },
};

export function normalizeAboutLocale(raw?: string | null): AboutLocale {
  if (!raw || typeof raw !== 'string') return 'vi';
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja' || base === 'vi') {
    return base;
  }
  return 'vi';
}

/* ============================================================================
 * Public CV Sanitization (strict PII stripping: no email, phone, address, docs)
 * ========================================================================== */

const STARTER_BIO_SIGNATURES = [
  'khởi tạo tự động từ tài khoản cnc blog',
  'mở cv studio để tự do sáng chế',
  'builder, writer & creator on cnc blog',
];

const PRIVATE_DOCUMENT_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?|zip|rar)(\?.*)?$/i;
const INLINE_EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const INLINE_MAILTO_RE = /mailto:[^\s)]+/gi;
const INLINE_TEL_RE = /tel:[^\s)]+/gi;
const INLINE_PHONE_RE =
  /(?:\(\+?\d{1,4}\)|\+\d{1,3}|(?<!\d)0\d{1,2})[\s.-]?\d{2,4}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g;

function stripPersonalContacts(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(INLINE_MAILTO_RE, '')
    .replace(INLINE_TEL_RE, '')
    .replace(INLINE_EMAIL_RE, '')
    .replace(INLINE_PHONE_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function looksLikeStarterCopy(text?: string | null): boolean {
  if (!text) return true;
  const normalized = text.trim().toLowerCase();
  if (!normalized) return true;
  return STARTER_BIO_SIGNATURES.some((sig) => normalized.includes(sig));
}

function isSafeSocialUrl(
  raw: string | null | undefined,
  allowedDomains: readonly string[],
): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return null;
  if (PRIVATE_DOCUMENT_EXT_RE.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const matched = allowedDomains.some(
      (domain) => host === domain || host.endsWith(`.${domain}`),
    );
    return matched ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function isSafeWebsiteUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return null;
  if (PRIVATE_DOCUMENT_EXT_RE.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      !host ||
      host === 'localhost' ||
      host.endsWith('.local') ||
      /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)
    ) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

function isSafeAvatarUrl(raw?: string | null): string | null {
  const resolved = resolveMediaUrl(raw);
  if (!resolved) return null;

  if (/^https?:\/\//i.test(resolved)) {
    try {
      const parsed = new URL(resolved);
      const host = parsed.hostname.toLowerCase();
      if (host === 'dicebear.com' || host.endsWith('.dicebear.com')) {
        return null;
      }
    } catch {
      return null;
    }
  }

  return resolved;
}

function extractSkillNames(blocks: ICvBlock[]): string[] {
  const buckets: string[][] = [];

  for (const block of blocks) {
    if (!block?.visible || !block.data) continue;
    if (block.type === 'tech_stack') {
      const data = block.data as Partial<ITechStackData>;
      if (Array.isArray(data.groups)) {
        for (const group of data.groups) {
          if (!Array.isArray(group?.items)) continue;
          const ordered = [...group.items].sort((a, b) => {
            const rank = (tier?: TechStackTier) =>
              tier === 'core' ? 0 : tier === 'proficient' ? 1 : 2;
            return rank(a?.tier) - rank(b?.tier);
          });
          const names = ordered
            .map((item) =>
              typeof item?.name === 'string' ? item.name.trim() : '',
            )
            .filter(Boolean);
          if (names.length > 0) buckets.push(names);
        }
      }
    } else if (block.type === 'skills') {
      const data = block.data as Partial<ISkillsData>;
      if (Array.isArray(data.groups)) {
        for (const group of data.groups) {
          if (!Array.isArray(group?.items)) continue;
          const names = group.items
            .map((item) =>
              typeof item?.name === 'string' ? item.name.trim() : '',
            )
            .filter(Boolean);
          if (names.length > 0) buckets.push(names);
        }
      }
    }
  }

  const skills = new Set<string>();
  const maxDepth = buckets.reduce((max, arr) => Math.max(max, arr.length), 0);
  for (let depth = 0; depth < maxDepth && skills.size < 12; depth += 1) {
    for (const bucket of buckets) {
      const candidate = bucket[depth];
      if (candidate) {
        skills.add(candidate);
        if (skills.size >= 12) break;
      }
    }
  }

  return Array.from(skills);
}

function isCvEnvelope(raw: unknown): raw is ICvEnvelopeResponse {
  if (!raw || typeof raw !== 'object') return false;
  const record = raw as Record<string, unknown>;
  return (
    Boolean(record.cv) &&
    typeof record.cv === 'object' &&
    Boolean(record.user) &&
    typeof record.user === 'object'
  );
}

/**
 * Sanitize a public CV envelope for `/about`.
 * Strictly strips email, phone, street address, and downloadable personal files.
 */
export function sanitizeCvForAbout(
  username: string,
  rawCv: unknown,
  fallbackName: string,
): ISanitizedMemberCv {
  const safeUsername = (username || '').trim();
  const fallback: ISanitizedMemberCv = {
    username: safeUsername,
    fullName: fallbackName,
    headline: '',
    avatarUrl: null,
    bio: null,
    skills: [],
    githubUrl: null,
    linkedinUrl: null,
    websiteUrl: null,
    cvUrl: `/${safeUsername}`,
    hasPublicCv: false,
  };

  if (!isCvEnvelope(rawCv)) {
    return fallback;
  }

  if (rawCv.cv.isPublished === false) {
    return fallback;
  }

  const resolvedUsername = rawCv.user.username?.trim() || safeUsername;
  const isCustomized = Boolean(rawCv.isCustomized);
  const blocks = Array.isArray(rawCv.cv.blocks)
    ? rawCv.cv.blocks.filter((b) => Boolean(b?.visible))
    : [];

  let githubUrl: string | null = null;
  let linkedinUrl: string | null = null;

  if (Array.isArray(rawCv.cv.socialLinks)) {
    for (const link of rawCv.cv.socialLinks) {
      if (!githubUrl) {
        githubUrl = isSafeSocialUrl(link?.url, ['github.com']);
      }
      if (!linkedinUrl) {
        linkedinUrl = isSafeSocialUrl(link?.url, ['linkedin.com']);
      }
    }
  }

  const websiteUrl = isSafeWebsiteUrl(rawCv.cv.website);
  const rawHeadline = stripPersonalContacts(rawCv.cv.headline);
  const rawBio = stripPersonalContacts(rawCv.cv.bio);
  const resolvedName =
    stripPersonalContacts(rawCv.cv.fullName) ||
    stripPersonalContacts(rawCv.user.fullName) ||
    fallbackName;

  return {
    username: resolvedUsername,
    fullName: resolvedName,
    headline:
      isCustomized && !looksLikeStarterCopy(rawHeadline) ? rawHeadline : '',
    avatarUrl: isSafeAvatarUrl(rawCv.cv.avatarUrl || rawCv.user.avatarImageUrl),
    bio: isCustomized && !looksLikeStarterCopy(rawBio) ? rawBio : null,
    skills: isCustomized ? extractSkillNames(blocks) : [],
    githubUrl,
    linkedinUrl,
    websiteUrl,
    cvUrl: `/${resolvedUsername}`,
    hasPublicCv: true,
  };
}
