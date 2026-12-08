import { DEFAULT_SITE_URL } from '@/lib/seo/site';

import { resolveMediaUrl } from '@/utils/sanitizeCvHtml';

import type {
  IAppleBentoData,
  ICredentialsBarData,
  ICvBlock,
  ICvEnvelopeResponse,
  IExperienceData,
  IImpactSpotlightData,
  IProjectsData,
  IQuoteManifestoData,
  ISkillsData,
  ITechStackData,
  TechStackTier,
} from '@/types/model/cv';

export type AboutLocale = 'vi' | 'en' | 'ja';

export const TEAM_USERNAMES = {
  lead: 'minhhieudn98',
  phuoc: 'thanhphuocho11',
  nguyen: 'nguyen123mitu',
} as const;

export type TeamMemberKey = keyof typeof TEAM_USERNAMES;

export interface ISanitizedExperience {
  id: string;
  role: string;
  company: string;
  period: string;
  location: string;
  description: string;
  highlights: string[];
}

export interface ISanitizedSpotlight {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  role: string;
  period: string;
  challenge: string;
  architecture: string;
  outcome: string;
  metrics: Array<{ label: string; value: string }>;
  techStack: string[];
}

export interface ISanitizedTechGroup {
  id: string;
  category: string;
  summary: string;
  items: Array<{ name: string; tier: TechStackTier; note?: string }>;
}

export interface ISanitizedFeaturedPost {
  title: string;
  slug: string;
  description: string;
  categories: string[];
}

export interface ISanitizedMemberProfile {
  username: string;
  fullName: string;
  headline: string;
  bio: string;
  location: string;
  availability: string;
  avatarUrl: string;
  isCustomized: boolean;
  githubUrl?: string;
  linkedinUrl?: string;
  skills: string[];
  experiences: ISanitizedExperience[];
  spotlights: ISanitizedSpotlight[];
  techStackGroups: ISanitizedTechGroup[];
  featuredPost?: ISanitizedFeaturedPost;
  quote?: {
    quote: string;
    author: string;
    role: string;
  };
}

export interface IAboutTeamPayload {
  lead: ISanitizedMemberProfile | null;
  phuoc: ISanitizedMemberProfile | null;
  nguyen: ISanitizedMemberProfile | null;
}

const STARTER_BIO_SIGNATURES = [
  'khởi tạo tự động từ tài khoản cnc blog',
  'mở cv studio để tự do sáng chế',
  'builder, writer & creator on cnc blog',
];

const PRIVATE_DOCUMENT_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?|zip|rar)(\?.*)?$/i;
const INLINE_EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const INLINE_MAILTO_RE = /mailto:[^\s)]+/gi;
const INLINE_PHONE_RE =
  /(?:\(\+?\d{1,4}\)|\+\d{1,3}|(?<!\d)0\d{1,2})[\s.-]?\d{2,4}[\s.-]?\d{3}[\s.-]?\d{3,4}\b/g;

function stripPersonalContacts(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(INLINE_MAILTO_RE, '')
    .replace(INLINE_EMAIL_RE, '')
    .replace(INLINE_PHONE_RE, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function isSafePublicProfileUrl(raw?: string | null): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || !/^https:\/\//i.test(trimmed)) return undefined;
  if (PRIVATE_DOCUMENT_EXT_RE.test(trimmed)) return undefined;

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isAllowedHost =
      host === 'github.com' ||
      host.endsWith('.github.com') ||
      host === 'linkedin.com' ||
      host.endsWith('.linkedin.com');
    return isAllowedHost ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function isSafeImageUrl(raw?: string | null): string {
  const resolved = resolveMediaUrl(raw);
  if (!resolved) return '';

  if (/^https?:\/\//i.test(resolved)) {
    try {
      const parsed = new URL(resolved);
      const host = parsed.hostname.toLowerCase();
      // Reject auto-generated starter cartoon avatars so uncustomized profiles
      // render crisp architectural monograms until a real photo is uploaded.
      if (host === 'dicebear.com' || host.endsWith('.dicebear.com')) {
        return '';
      }
    } catch {
      return '';
    }
  }

  return resolved;
}

function looksLikeStarterCopy(text?: string | null): boolean {
  if (!text) return true;
  const normalized = text.trim().toLowerCase();
  if (!normalized) return true;
  return STARTER_BIO_SIGNATURES.some((sig) => normalized.includes(sig));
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

  // Round-robin across skill groups so top-6 slices span full-stack domains
  const skills = new Set<string>();
  const maxDepth = buckets.reduce((max, arr) => Math.max(max, arr.length), 0);
  for (let depth = 0; depth < maxDepth && skills.size < 18; depth += 1) {
    for (const bucket of buckets) {
      const candidate = bucket[depth];
      if (candidate) {
        skills.add(candidate);
        if (skills.size >= 18) break;
      }
    }
  }

  return Array.from(skills);
}

/**
 * Sanitize a public CV envelope for `/about`.
 * Strictly omits personal contact details (email, phone, downloadable personal CV files)
 * so private contact information stays managed solely on individual CV pages / DB.
 */
export function sanitizeCvForAbout(
  envelope: ICvEnvelopeResponse | null | undefined,
  fallbackUsername: string,
): ISanitizedMemberProfile | null {
  if (!envelope || !envelope.cv || !envelope.user) {
    return null;
  }

  if (envelope.cv.isPublished === false) {
    return null;
  }

  const username = envelope.user.username?.trim() || fallbackUsername;
  const isCustomized = Boolean(envelope.isCustomized);
  const blocks = Array.isArray(envelope.cv.blocks)
    ? envelope.cv.blocks.filter((b) => Boolean(b?.visible))
    : [];

  let githubUrl: string | undefined;
  let linkedinUrl: string | undefined;
  if (Array.isArray(envelope.cv.socialLinks)) {
    for (const link of envelope.cv.socialLinks) {
      const safe = isSafePublicProfileUrl(link?.url);
      if (!safe) continue;
      if (!githubUrl && safe.toLowerCase().includes('github.com')) {
        githubUrl = safe;
      } else if (!linkedinUrl && safe.toLowerCase().includes('linkedin.com')) {
        linkedinUrl = safe;
      }
    }
  }

  const experiences: ISanitizedExperience[] = [];
  const spotlights: ISanitizedSpotlight[] = [];
  const techStackGroups: ISanitizedTechGroup[] = [];
  let quote: ISanitizedMemberProfile['quote'];

  for (const block of blocks) {
    if (!block.data) continue;

    if (block.type === 'experience') {
      const data = block.data as Partial<IExperienceData>;
      if (Array.isArray(data.items)) {
        for (const item of data.items) {
          if (!item?.role && !item?.company) continue;
          experiences.push({
            id: item.id || `${item.company}-${item.period}`,
            role: item.role?.trim() || '',
            company: item.company?.trim() || '',
            period: item.period?.trim() || '',
            location: item.location?.trim() || '',
            description: item.description?.trim() || '',
            highlights: Array.isArray(item.highlights)
              ? item.highlights
                  .map((h) => (typeof h === 'string' ? h.trim() : ''))
                  .filter(Boolean)
              : [],
          });
        }
      }
    } else if (block.type === 'impact_spotlight') {
      const data = block.data as Partial<IImpactSpotlightData>;
      if (Array.isArray(data.items)) {
        for (const item of data.items) {
          if (!item?.title) continue;
          spotlights.push({
            id: item.id || item.title,
            eyebrow: item.eyebrow?.trim() || '',
            title: item.title.trim(),
            subtitle: item.subtitle?.trim() || '',
            role: item.role?.trim() || '',
            period: item.period?.trim() || '',
            challenge: item.challenge?.trim() || '',
            architecture: item.architecture?.trim() || '',
            outcome: item.outcome?.trim() || '',
            metrics: Array.isArray(item.metrics)
              ? item.metrics
                  .filter((m) => m?.label && m?.value)
                  .map((m) => ({
                    label: String(m.label).trim(),
                    value: String(m.value).trim(),
                  }))
              : [],
            techStack: Array.isArray(item.techStack)
              ? item.techStack
                  .map((t) => (typeof t === 'string' ? t.trim() : ''))
                  .filter(Boolean)
              : [],
          });
        }
      }
    } else if (block.type === 'tech_stack') {
      const data = block.data as Partial<ITechStackData>;
      if (Array.isArray(data.groups)) {
        for (const group of data.groups) {
          if (!group?.category || !Array.isArray(group.items)) continue;
          techStackGroups.push({
            id: group.id || group.category,
            category: group.category.trim(),
            summary: group.summary?.trim() || '',
            items: group.items
              .filter((it) => typeof it?.name === 'string' && it.name.trim())
              .map((it) => ({
                name: it.name.trim(),
                tier: it.tier || 'proficient',
                ...(it.note?.trim() ? { note: it.note.trim() } : {}),
              })),
          });
        }
      }
    } else if (block.type === 'quote_manifesto' && !quote) {
      const data = block.data as Partial<IQuoteManifestoData>;
      if (data.quote?.trim()) {
        quote = {
          quote: data.quote.trim(),
          author: data.author?.trim() || '',
          role: data.role?.trim() || '',
        };
      }
    }
  }

  // Keep Apple Bento & Projects typed imports referenced cleanly for future hydration
  void (null as IAppleBentoData | IProjectsData | ICredentialsBarData | null);

  let featuredPost: ISanitizedFeaturedPost | undefined;
  if (Array.isArray(envelope.posts) && envelope.posts.length > 0) {
    const first = envelope.posts.find((p) => p?.slug && p?.title);
    if (first && first.slug) {
      featuredPost = {
        title: first.title.trim(),
        slug: first.slug.trim(),
        description: first.description?.trim() || '',
        categories: Array.isArray(first.categories)
          ? first.categories.filter(Boolean).slice(0, 5)
          : [],
      };
    }
  }

  const rawHeadline = stripPersonalContacts(envelope.cv.headline);
  const rawBio = stripPersonalContacts(envelope.cv.bio);

  return {
    username,
    fullName:
      envelope.cv.fullName?.trim() ||
      envelope.user.fullName?.trim() ||
      username,
    headline:
      isCustomized && !looksLikeStarterCopy(rawHeadline) ? rawHeadline : '',
    bio: isCustomized && !looksLikeStarterCopy(rawBio) ? rawBio : '',
    location: stripPersonalContacts(envelope.cv.location),
    availability: stripPersonalContacts(envelope.cv.availability),
    avatarUrl: isSafeImageUrl(
      envelope.cv.avatarUrl || envelope.user.avatarImageUrl,
    ),
    isCustomized,
    ...(githubUrl ? { githubUrl } : {}),
    ...(linkedinUrl ? { linkedinUrl } : {}),
    skills: isCustomized ? extractSkillNames(blocks) : [],
    experiences: isCustomized ? experiences : [],
    spotlights: isCustomized ? spotlights : [],
    techStackGroups: isCustomized ? techStackGroups : [],
    ...(featuredPost ? { featuredPost } : {}),
    ...(quote
      ? {
          quote: {
            quote: stripPersonalContacts(quote.quote),
            author: stripPersonalContacts(quote.author),
            role: stripPersonalContacts(quote.role),
          },
        }
      : {}),
  };
}

export function normalizeAboutLocale(raw?: string | null): AboutLocale {
  if (!raw || typeof raw !== 'string') return 'vi';
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja' || base === 'vi') {
    return base;
  }
  return 'vi';
}

export const ABOUT_METADATA: Record<
  AboutLocale,
  { title: string; description: string }
> = {
  vi: {
    title: 'Nhóm Code & Cafe — Đội ngũ Outsource 3 Kỹ sư',
    description:
      'Giới thiệu nhóm lập trình Code & Cafe gồm Lương Minh Hiếu (Technical Lead, 6+ năm .NET/React/Python/Azure), Hồ Thanh Phước và Nguyễn Đắc Khôi Nguyên — nhận outsource dự án Enterprise Web, Document AI và Cloud Modernization trực tiếp không qua trung gian.',
  },
  en: {
    title: 'Code & Cafe Squad — Direct 3-Engineer Outsourcing Team',
    description:
      'Meet the 3-developer Code & Cafe outsourcing squad: Luong Minh Hieu (Technical Lead, 6+ yrs .NET/React/Python/Azure), Ho Thanh Phuoc, and Nguyen Dac Khoi Nguyen — shipping Enterprise Web, Document AI, and Azure Cloud directly from Da Nang.',
  },
  ja: {
    title: 'Code & Cafe 開発チーム — エンジニア3名直結の受託・オフショア開発',
    description:
      '米国顧客・日本オンショア実績6年以上のテックリード Luong Minh Hieu を中心に、Ho Thanh Phuoc・Nguyen Dac Khoi Nguyen の3名で業務Web・Document AI・クラウド刷新を直接受託します。',
  },
};

const TECH_CATEGORY_I18N: Record<
  string,
  Record<AboutLocale, { category: string; summary: string }>
> = {
  languages: {
    vi: {
      category: 'Ngôn ngữ lập trình',
      summary: 'Hệ ngôn ngữ lõi cho backend doanh nghiệp, web & tự động hóa',
    },
    en: {
      category: 'Languages',
      summary: 'Primary enterprise backend, web, and automation stack',
    },
    ja: {
      category: '開発言語',
      summary: '業務バックエンド・Web・自動化を支える主力言語',
    },
  },
  'backend & apis': {
    vi: {
      category: 'Backend & APIs',
      summary: 'Dịch vụ REST tải cao, xử lý bất đồng bộ & tích hợp hệ thống',
    },
    en: {
      category: 'Backend & APIs',
      summary: 'High-throughput REST services, async workers & integrations',
    },
    ja: {
      category: 'バックエンド & API',
      summary: '高負荷REST API・非同期ワーカー・外部システム連携',
    },
  },
  'frontend & forms': {
    vi: {
      category: 'Frontend & Form nghiệp vụ',
      summary:
        'Giao diện dữ liệu kiểm soát revision & đồ thị quy trình tương tác',
    },
    en: {
      category: 'Frontend & Forms',
      summary: 'Revision-aware business UIs and interactive graph workflows',
    },
    ja: {
      category: 'フロントエンド & 業務フォーム',
      summary: '競合制御付き業務フォームおよびインタラクティブ図表UI',
    },
  },
  'databases & storage': {
    vi: {
      category: 'Cơ sở dữ liệu & Lưu trữ',
      summary: 'Thiết kế quan hệ, tối ưu Stored Procedure & tìm kiếm trigram',
    },
    en: {
      category: 'Databases & Storage',
      summary: 'Relational modeling, stored procedure tuning & trigram search',
    },
    ja: {
      category: 'データベース & ストレージ',
      summary: 'RDB設計・ストアド最適化・トライグラム類似検索',
    },
  },
  'cloud & devops': {
    vi: {
      category: 'Cloud & DevOps',
      summary: 'Hiện đại hóa Azure, pipeline dữ liệu & đóng gói Docker CI/CD',
    },
    en: {
      category: 'Cloud & DevOps',
      summary: 'Azure modernization, data pipelines & containerized CI/CD',
    },
    ja: {
      category: 'クラウド & DevOps',
      summary: 'Azure移行・データパイプライン・Docker / CI/CD構築',
    },
  },
  'practices & applied ai': {
    vi: {
      category: 'Quy trình & AI ứng dụng',
      summary: 'Bàn giao xuyên biên giới, luồng dev AI & ML chạy CPU nhẹ',
    },
    en: {
      category: 'Practices & Applied AI',
      summary: 'Cross-border delivery, AI-assisted dev & zero-GPU ML',
    },
    ja: {
      category: '開発プラクティス & 応用AI',
      summary: 'クロスボーダー開発・AI支援ワークフロー・省コストCPU推論',
    },
  },
};

export function localizeTechGroups(
  groups: ISanitizedTechGroup[],
  locale: AboutLocale,
): ISanitizedTechGroup[] {
  return groups.map((group) => {
    const key = group.category.trim().toLowerCase();
    const mapped = TECH_CATEGORY_I18N[key]?.[locale];
    if (!mapped) return group;
    return {
      ...group,
      category: mapped.category,
      summary: mapped.summary,
    };
  });
}

/* ============================================================================
 * Outsource Brief Builder Domain Model & Deterministic Generator
 * ========================================================================== */

export type ProjectCategoryId =
  'enterprise_erp' | 'document_ai' | 'cloud_modernization' | 'product_mvp';

export type SquadSetupId = 'lead_advisory' | 'duo_pod' | 'full_trio';

export type TimelineId = 'sprint_2_4w' | 'release_1_3m' | 'long_term';

export type MarketId = 'vn' | 'jp' | 'us_global';

export interface IBriefConfig {
  category: ProjectCategoryId;
  squad: SquadSetupId;
  timeline: TimelineId;
  market: MarketId;
  note: string;
}

export interface IGeneratedBrief {
  title: string;
  summary: string;
  recommendedStack: string[];
  allocations: Array<{
    name: string;
    username: string;
    role: string;
    focus: string;
  }>;
  milestones: Array<{
    phase: string;
    deliverable: string;
  }>;
  copyText: string;
}

export interface ILeadPillar {
  eyebrow: string;
  title: string;
  metric: string;
  badge: string;
  description: string;
  size: 'wide' | 'square';
  tone: 'accent' | 'elevated' | 'surface';
}

export interface ICaseStudyItem {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  period: string;
  role: string;
  challenge: string;
  architecture: string;
  outcome: string;
  metrics: Array<{ value: string; label: string }>;
  techStack: string[];
  liveHref?: string;
  liveLabel?: string;
}

export interface IOutsourceService {
  id: ProjectCategoryId;
  tag: string;
  title: string;
  pitch: string;
  deliverables: string[];
  stack: string[];
}

export interface IEngagementModel {
  id: string;
  name: string;
  tag: string;
  fitFor: string;
  highlights: string[];
}

export interface ITeamMemberCardCopy {
  key: TeamMemberKey;
  displayName: string;
  username: string;
  initials: string;
  badge: string;
  roleTitle: string;
  summary: string;
  strengths: string[];
  defaultSkills: string[];
  isLead?: boolean;
}

export interface IAboutCopy {
  nav: {
    overview: string;
    lead: string;
    squad: string;
    work: string;
    services: string;
    brief: string;
    primaryCta: string;
    ariaLabel: string;
    localeGroupAriaLabel: string;
    localeCycleAriaLabel: string;
  };
  hero: {
    statusBadge: string;
    headlineLine1: string;
    headlineAccent: string;
    headlineLine2: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    scrollHint: string;
    stageBadge: string;
    scrollDepthLabel: string;
    stackAriaLabel: string;
    canvasBeacons: [string, string, string];
    stageLayers: Array<{
      index: string;
      name: string;
      tech: string;
      owner: string;
      beat: string;
    }>;
    stats: Array<{ value: string; label: string; detail: string }>;
  };
  leadSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    badge: string;
    locationLabel: string;
    degreeTitle: string;
    degreeOrg: string;
    languagesLabel: string;
    viewCvCta: string;
    pillars: ILeadPillar[];
    timelineHeading: string;
    timelineSubheading: string;
    experiences: ISanitizedExperience[];
    specHeading: string;
    specSubheading: string;
    tierLabels: Record<TechStackTier, string>;
    techGroups: ISanitizedTechGroup[];
    quoteEyebrow: string;
    quoteText: string;
    quoteAuthor: string;
    quoteRole: string;
  };
  squadSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    viewProfile: string;
    liveCvSyncedBadge: string;
    squadBuiltBadge: string;
    members: ITeamMemberCardCopy[];
    workflowHeading: string;
    workflowSteps: Array<{
      step: string;
      title: string;
      detail: string;
      owner: string;
    }>;
  };
  workSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    challengeLabel: string;
    architectureLabel: string;
    outcomeLabel: string;
    readArticleLabel: string;
    caseStudies: ICaseStudyItem[];
  };
  servicesSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    selectForBrief: string;
    services: IOutsourceService[];
    modelsHeading: string;
    models: IEngagementModel[];
  };
  briefSection: {
    eyebrow: string;
    title: string;
    subtitle: string;
    categoryLabel: string;
    squadLabel: string;
    timelineLabel: string;
    marketLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    categories: Record<ProjectCategoryId, { label: string; hint: string }>;
    squads: Record<SquadSetupId, { label: string; hint: string }>;
    timelines: Record<TimelineId, string>;
    markets: Record<MarketId, string>;
    blueprintTitle: string;
    stackHeading: string;
    allocationHeading: string;
    roadmapHeading: string;
    noteHeading: string;
    copyBrief: string;
    copiedBrief: string;
    copyFailed: string;
    contactLeadCta: string;
    openMessengerCta: string;
    signInMessengerCta: string;
    privacyNote: string;
  };
  memberBar: {
    title: string;
    userIdLabel: string;
    publicCvLabel: string;
    cvStudioCta: string;
    myCvCta: string;
    backBlogCta: string;
  };
}

const LEAD_FALLBACK_TECH_GROUPS: ISanitizedTechGroup[] = [
  {
    id: 'ts-languages',
    category: 'Languages',
    summary: 'Primary enterprise backend, web, and automation stack',
    items: [
      { name: 'C#', tier: 'core', note: '6+ yrs' },
      { name: 'TypeScript', tier: 'core', note: 'React / Next' },
      { name: 'JavaScript', tier: 'core', note: 'ESNext' },
      { name: 'Python', tier: 'proficient', note: 'FastAPI / ML' },
      { name: 'Rust', tier: 'proficient', note: 'Axum / CNC' },
    ],
  },
  {
    id: 'ts-backend',
    category: 'Backend & APIs',
    summary: 'High-throughput REST services, async workers & integrations',
    items: [
      { name: '.NET Core / .NET 8 & 10', tier: 'core', note: 'MVC / Web API' },
      { name: 'Entity Framework Core', tier: 'core', note: 'ORM' },
      { name: 'FastAPI & Flask', tier: 'proficient', note: 'Python APIs' },
      {
        name: 'RabbitMQ & OpenSearch',
        tier: 'proficient',
        note: 'Async / Search',
      },
    ],
  },
  {
    id: 'ts-frontend',
    category: 'Frontend & Forms',
    summary: 'Revision-aware business UIs and interactive graph workflows',
    items: [
      { name: 'React & Next.js', tier: 'core', note: 'App Router' },
      { name: 'JSON Schema / RJSF', tier: 'core', note: '3-Way Merge' },
      { name: 'DevExtreme & React Flow', tier: 'proficient', note: 'Data UI' },
      {
        name: 'Vue.js / Angular / Xamarin',
        tier: 'familiar',
        note: 'Legacy & Mobile',
      },
    ],
  },
  {
    id: 'ts-databases',
    category: 'Databases & Storage',
    summary: 'Relational modeling, stored procedure tuning & trigram search',
    items: [
      { name: 'SQL Server', tier: 'core', note: 'Stored Procs' },
      { name: 'PostgreSQL & pg_trgm', tier: 'core', note: 'JSONB / Search' },
      { name: 'MySQL', tier: 'proficient' },
      { name: 'Redis', tier: 'proficient', note: 'Caching' },
    ],
  },
  {
    id: 'ts-cloud',
    category: 'Cloud & DevOps',
    summary: 'Azure modernization, data pipelines & containerized CI/CD',
    items: [
      { name: 'Microsoft Azure', tier: 'core', note: 'AWS -> Azure' },
      { name: 'Azure Functions', tier: 'core', note: 'Isolated Worker' },
      { name: 'Azure Data Factory', tier: 'proficient', note: 'ETL Pipelines' },
      { name: 'Docker & AKS', tier: 'proficient', note: 'GitLab CI / ADO' },
    ],
  },
  {
    id: 'ts-practices',
    category: 'Practices & Applied AI',
    summary: 'Cross-border delivery, AI-assisted dev & zero-GPU ML',
    items: [
      { name: 'Agile / Scrum / Kanban', tier: 'core', note: 'Direct Clients' },
      { name: 'AI-Assisted Workflows', tier: 'core', note: 'Copilot / Spec' },
      {
        name: 'GitHub / GitLab / Azure Repos',
        tier: 'core',
        note: 'Code Review',
      },
      {
        name: 'Applied ML (NumPy / AUC)',
        tier: 'proficient',
        note: 'Risk Scoring',
      },
    ],
  },
];

export const ABOUT_COPY: Record<AboutLocale, IAboutCopy> = {
  vi: {
    nav: {
      overview: 'Tổng quan',
      lead: 'Tech Lead',
      squad: 'Đội ngũ 3 Dev',
      work: 'Thực chiến',
      services: 'Gói Outsource',
      brief: 'Tạo Brief',
      primaryCta: 'Đặt bài toán',
      ariaLabel: 'Điều hướng trang giới thiệu nhóm Code & Cafe',
      localeGroupAriaLabel: 'Chọn ngôn ngữ hiển thị',
      localeCycleAriaLabel: 'Chuyển ngôn ngữ hiển thị (hiện tại: VI)',
    },
    hero: {
      statusBadge: 'Đà Nẵng (GMT+7) · Nhận dự án Outsource trực tiếp',
      headlineLine1: '3 chàng lập trình.',
      headlineAccent: '0 tầng trung gian.',
      headlineLine2: 'Ship thẳng production.',
      subtitle:
        'Code & Cafe là nhóm 3 anh em kỹ sư chuyên nhận outsource phần mềm: Lương Minh Hiếu (Tech Lead, 6+ năm làm hệ thống doanh nghiệp Mỹ & Nhật), Hồ Thanh Phước và Nguyễn Đắc Khôi Nguyên. Bạn trao đổi thẳng với người vẽ kiến trúc và người gõ từng dòng code.',
      ctaPrimary: 'Lên Brief dự án ngay',
      ctaSecondary: 'Xem CV Tech Lead (@minhhieudn98)',
      scrollHint: 'Cuộn để mở kiến trúc 3 tầng 3D',
      stageBadge: 'Trio Engineering Rig · 3D Live',
      scrollDepthLabel: 'Tầng 3D đang bung',
      stackAriaLabel: 'Kiến trúc kỹ thuật 3 tầng của nhóm',
      canvasBeacons: ['Hiếu · Lead', 'Phước · Core', 'Nguyên · UI'],
      stageLayers: [
        {
          index: '01',
          name: 'Interface & Interactive Forms',
          tech: 'React · Next.js · TypeScript · RJSF · React Flow',
          owner: 'Khôi Nguyên · Minh Hiếu',
          beat: 'Giao diện nghiệp vụ phản hồi tức thì, form dữ liệu nhiều tầng và tối ưu trải nghiệm đa thiết bị.',
        },
        {
          index: '02',
          name: 'Enterprise API & Document AI Core',
          tech: '.NET 8/10 · Python FastAPI · Rust Axum · 3-Way Merge',
          owner: 'Minh Hiếu (Lead) · Thanh Phước',
          beat: 'Tầng lõi API phân quyền chặt, gộp dữ liệu 3 chiều không mất sửa tay và xử lý AI có dẫn chứng nguồn.',
        },
        {
          index: '03',
          name: 'Data, Cloud & Zero-Downtime Delivery',
          tech: 'SQL Server · PostgreSQL · Azure AKS · Docker · CI/CD',
          owner: 'Full Squad · Code & Cafe',
          beat: 'CSDL tối ưu truy vấn, đóng gói Docker tái lập 100% và triển khai CI/CD lên Azure/VPS ổn định.',
        },
      ],
      stats: [
        {
          value: '3 Dev',
          label: '100% viết code',
          detail: 'Không sale rườm rà, không đẩy junior làm thay',
        },
        {
          value: '6+ Năm',
          label: 'Kinh nghiệm Lead',
          detail: '.NET, React/Next.js, Python, SQL & Azure',
        },
        {
          value: '8 Hệ thống',
          label: 'Enterprise đã ship',
          detail: 'Document AI, LegalTech, Y tế Mỹ, BĐS Mỹ, Bảo hiểm Nhật',
        },
        {
          value: 'US · JP · VN',
          label: 'Bàn giao xuyên múi giờ',
          detail: 'Chốt yêu cầu & hỗ trợ live trực tiếp bằng tiếng Anh',
        },
      ],
    },
    leadSection: {
      eyebrow: 'Đầu tàu kỹ thuật · CV thực chiến',
      title: 'Lương Minh Hiếu — Technical Lead',
      subtitle:
        'Dự án outsource dễ trượt tiến độ nhất ở khâu kiến trúc và kiểm soát chất lượng. Minh Hiếu đứng mũi chịu sào từ bước phân tích nghiệp vụ, chốt thiết kế CSDL/API, viết các module lõi khó nhất cho đến review từng pull request của nhóm.',
      badge: 'Technical Lead · Full-Stack Architect',
      locationLabel: 'Đà Nẵng, Việt Nam (GMT+7)',
      degreeTitle: 'Cử nhân Kỹ thuật Phần mềm (2016 – 2020)',
      degreeOrg: 'Đại học Duy Tân · Đà Nẵng',
      languagesLabel:
        'Tiếng Việt (Bản ngữ) · Tiếng Anh (Làm việc trực tiếp khách Mỹ & Onshore Nhật)',
      viewCvCta: 'Mở trọn bộ CV của Hiếu (/minhhieudn98)',
      pillars: [
        {
          eyebrow: 'Năng lực lõi',
          title: 'Kiến trúc Enterprise Full-Stack',
          metric: '6+ năm',
          badge: 'Core Craft',
          description:
            'Xây dựng và hiện đại hóa ứng dụng nghiệp vụ chạy hằng ngày với .NET 8/10, Python/FastAPI, React/TypeScript, SQL Server và PostgreSQL.',
          size: 'wide',
          tone: 'accent',
        },
        {
          eyebrow: 'Thực chiến sản phẩm',
          title: 'Hệ thống Enterprise đã bàn giao',
          metric: '8',
          badge: 'Production',
          description:
            'Từ Document AI, quản trị Sở hữu trí tuệ (IPMS) tới Y tế Mỹ, Công chứng BĐS Mỹ và Bảo hiểm Nhật.',
          size: 'square',
          tone: 'elevated',
        },
        {
          eyebrow: 'Làm việc trực tiếp',
          title: 'Khách hàng Mỹ & Onshore Nhật',
          metric: 'US · JP',
          badge: 'GMT+7',
          description:
            'Tự làm rõ nghiệp vụ, họp kỹ thuật, phối hợp release và xử lý sự cố production không cần thông dịch trung gian.',
          size: 'square',
          tone: 'surface',
        },
        {
          eyebrow: 'Bài toán khó gần nhất',
          title: 'Form Revision-Aware & Document AI Grounding',
          metric: '3-Way Merge',
          badge: 'H-DP & IPMS',
          description:
            'Thiết kế form JSON Schema/RJSF đối chiếu source-span, gộp 3 chiều bảo toàn 100% sửa tay khi AI trích xuất bất đồng bộ, kèm chấm điểm rủi ro bằng CPU NumPy.',
          size: 'wide',
          tone: 'elevated',
        },
      ],
      timelineHeading: 'Lộ trình kinh nghiệm của Tech Lead',
      timelineSubheading:
        'Dữ liệu tổng hợp trực tiếp từ hồ sơ CV của Lương Minh Hiếu qua Hypertek, FPT Software và Ugotechs.',
      experiences: [
        {
          id: 'exp-hypertek',
          role: 'Full-stack Software Engineer',
          company: 'Hypertek',
          period: '04/2026 – Hiện tại',
          location: 'Đà Nẵng, Việt Nam',
          description:
            'Phát triển hai hệ thống doanh nghiệp mũi nhọn H-DP (Số hóa & Lưu trữ Tài liệu AI) và IPMS (Quản trị Sở hữu Trí tuệ) trên .NET 10, Python/FastAPI và React/Next.js.',
          highlights: [
            'H-DP: Xây dựng form JSON Schema/RJSF có map bằng chứng nguồn (source-span) nối thẳng API trích xuất .NET 10.',
            'H-DP: Thiết kế cơ chế 3-Way Merge (local, server cũ, dữ liệu AI mới) kèm kiểm tra expected-revision để giữ nguyên 100% chỉnh sửa thủ công và audit log.',
            'IPMS: Xây dựng module FastAPI + Next.js + đồ thị React Flow, luồng import Excel kiểm tra trước khi chạy và gợi ý rủi ro 5 tín hiệu bằng CPU NumPy + rule fallback.',
          ],
        },
        {
          id: 'exp-fpt',
          role: 'Software Engineer',
          company: 'FPT Software',
          period: '04/2021 – 06/2026',
          location: 'Đà Nẵng · Khách hàng Mỹ & Nhật',
          description:
            'Hơn 5 năm làm trực tiếp các hệ thống bảo hiểm Nhật, y tế Mỹ, công chứng bất động sản Mỹ và microservices B2B.',
          highlights: [
            'Bảo hiểm Nhật (03/2026 – 06/2026): Phân tích nghiệp vụ Microsoft Access cũ, chuyển đổi lên .NET MVC & tối ưu SQL Server cùng team onshore Nhật.',
            'Y tế Mỹ (09/2025 – 02/2026): Dựng pipeline Azure Data Factory, nâng cấp Azure Functions lên isolated worker và lịch chiến dịch .NET Core + Angular.',
            'Công chứng BĐS Mỹ (03/2022 – 09/2025): 3.5 năm làm REST API .NET 8/.NET Framework MVC, Vue.js/DevExtreme, tối ưu stored procedures SQL Server và hỗ trợ chuyển dịch AWS sang Azure.',
            'B2B Microservices (04/2021 – 01/2022): Thiết kế CSDL SQL Server, dịch vụ Python/Flask và tích hợp PayPal REST APIs.',
          ],
        },
        {
          id: 'exp-ugotechs',
          role: 'Software Engineer',
          company: 'Ugotechs',
          period: '06/2020 – 03/2021',
          location: 'Đà Nẵng, Việt Nam',
          description:
            'Phát triển hệ thống web quản lý chi nhánh nội bộ và ứng dụng di động thông báo y tế cộng đồng.',
          highlights: [
            'Quản lý chi nhánh & tổ chức: Phân tích yêu cầu với khách, thiết kế SQL Server và xây dựng web C# .NET Framework MVC.',
            'Ứng dụng thông báo COVID-19: Thiết kế màn hình, logic Xamarin.Android (.NET Framework 4.8), viết unit test và xử lý lỗi thực tế.',
          ],
        },
      ],
      specHeading: 'Ma trận công nghệ chuẩn Production',
      specSubheading:
        'Những công nghệ Tech Lead và nhóm dùng hằng ngày trên hệ thống thật, phân rõ mức độ làm chủ.',
      tierLabels: {
        core: 'Cốt lõi',
        proficient: 'Thành thạo',
        familiar: 'Thực chiến',
      },
      techGroups: LEAD_FALLBACK_TECH_GROUPS,
      quoteEyebrow: 'Kỷ luật kỹ thuật của nhóm',
      quoteText:
        'Clean code is not written by following a set of rules. Professionalism and craftsmanship come from values that drive disciplines.',
      quoteAuthor: 'Robert C. Martin',
      quoteRole: 'Trích từ trang CV của Lương Minh Hiếu',
    },
    squadSection: {
      eyebrow: 'Bộ ba Code & Cafe',
      title: 'Ba chàng kỹ sư, một nhịp ship gọn gàng',
      subtitle:
        'Đủ gọn để không tốn chi phí quản lý cồng kềnh, đủ dày để chia song song Backend, Frontend, Database và Deploy. Ai cũng có trang CV công khai ngay trên nền tảng này để bạn kiểm chứng.',
      viewProfile: 'Mở trang CV',
      liveCvSyncedBadge: 'Đồng bộ từ CV thật',
      squadBuiltBadge: 'Thành viên Code & Cafe',
      members: [
        {
          key: 'lead',
          displayName: 'Lương Minh Hiếu',
          username: TEAM_USERNAMES.lead,
          initials: 'LH',
          badge: 'Technical Lead · Founder',
          roleTitle: 'Kiến trúc hệ thống, Enterprise Backend, AI & Bàn giao',
          summary:
            '6+ năm full-stack .NET, Python/FastAPI, React/Next.js và Azure. Trực tiếp nắm bài toán nghiệp vụ với khách hàng, thiết kế kiến trúc CSDL/API, giải các nút thắt kỹ thuật khó và bảo chứng chất lượng trước khi go-live.',
          strengths: [
            'Thiết kế kiến trúc .NET 8/10, FastAPI, Rust & SQL/PostgreSQL',
            'Form nghiệp vụ phức tạp (RJSF 3-Way Merge) & Document AI',
            'Giao tiếp trực tiếp khách Mỹ & đội Onshore Nhật',
          ],
          defaultSkills: [
            'C# / .NET 10',
            'React & Next.js',
            'Python FastAPI',
            'SQL Server / PostgreSQL',
            'Azure & Docker',
            'Rust Axum',
          ],
          isLead: true,
        },
        {
          key: 'phuoc',
          displayName: 'Hồ Thanh Phước',
          username: TEAM_USERNAMES.phuoc,
          initials: 'TP',
          badge: 'Core Software Engineer',
          roleTitle: 'Xây dựng nghiệp vụ lõi, API & System Design',
          summary:
            'Mảnh ghép giữ nhịp triển khai bền bỉ cho phần lõi kỹ thuật. Phối hợp sát cùng Tech Lead dựng API sạch, mô hình hóa luồng dữ liệu, tối ưu logic nghiệp vụ và đảm bảo codebase dễ bảo trì về sau.',
          strengths: [
            'Triển khai backend, dịch vụ API và xử lý luồng dữ liệu rõ ràng',
            'Cấu trúc module TypeScript & tư duy thiết kế hệ thống gọn',
            'Review chéo, kiểm thử hồi quy và giữ tiến độ sprint chắc tay',
          ],
          defaultSkills: [
            'TypeScript',
            'Backend & APIs',
            'System Design',
            'Rust',
            'Clean Architecture',
          ],
        },
        {
          key: 'nguyen',
          displayName: 'Nguyễn Đắc Khôi Nguyên',
          username: TEAM_USERNAMES.nguyen,
          initials: 'KN',
          badge: 'Product & Full-Stack Engineer',
          roleTitle: 'Giao diện sản phẩm, tích hợp Full-Stack & Đóng gói',
          summary:
            'Mảnh ghép biến bản vẽ kỹ thuật thành sản phẩm mượt tay người dùng cuối. Tập trung phát triển giao diện web hiện đại, kết nối API realtime, kiểm soát trải nghiệm đa thiết bị và tăng tốc bàn giao tính năng.',
          strengths: [
            'Hoàn thiện UI/UX web responsive, thao tác nhanh và dễ dùng',
            'Tích hợp full-stack TypeScript giữa frontend và hệ thống API',
            'Đồng hành sửa lỗi nhanh, đánh bóng chi tiết trước ngày bàn giao',
          ],
          defaultSkills: [
            'TypeScript',
            'Full-Stack Web',
            'System Design',
            'Product UI',
            'API Integration',
          ],
        },
      ],
      workflowHeading: 'Cách 3 anh em nhận và chạy một dự án outsource',
      workflowSteps: [
        {
          step: '01',
          title: 'Ngồi nghe bài toán & chốt spec rõ ràng',
          detail:
            'Tech Lead Lương Minh Hiếu làm việc thẳng với bạn để bóc tách nghiệp vụ, vẽ sơ đồ dữ liệu, chia milestone và chốt ngân sách không mập mờ.',
          owner: 'Minh Hiếu (Lead)',
        },
        {
          step: '02',
          title: 'Chia 3 mũi code song song, demo mỗi tuần',
          detail:
            'Kiến trúc lõi, API và giao diện chạy song song. Cuối mỗi tuần đều có bản dựng chạy thật trên môi trường staging để bạn bấm thử và góp ý ngay.',
          owner: 'Hiếu · Phước · Nguyên',
        },
        {
          step: '03',
          title: 'Kiểm thử hồi quy & bàn giao trọn gói',
          detail:
            'Bàn giao đầy đủ mã nguồn sạch trên Git, Dockerfile chạy tái lập được, tài liệu triển khai và hỗ trợ ổn định sau ngày go-live.',
          owner: 'Full Squad Handover',
        },
      ],
    },
    workSection: {
      eyebrow: 'Bằng chứng thực tế',
      title: 'Những hệ thống thật đứng sau lời chào hàng',
      subtitle:
        'Không dựng mockup để làm màu. Dưới đây là các hệ thống production mà Tech Lead đã trực tiếp xây dựng cùng nền tảng Code & Cafe đang chạy ngay dưới tay bạn.',
      challengeLabel: 'Bài toán',
      architectureLabel: 'Kiến trúc xử lý',
      outcomeLabel: 'Kết quả',
      readArticleLabel: 'Đọc bài ghi chép kiến trúc',
      caseStudies: [
        {
          id: 'cs-hdp',
          eyebrow: 'Flagship · Document AI & Archive',
          title: 'H-DP — Nền tảng Số hóa & Lưu trữ Tài liệu Thông minh',
          subtitle:
            'Tiếp nhận hồ sơ, trích xuất metadata bằng AI, hậu kiểm dữ liệu theo bằng chứng nguồn và kho lưu trữ tìm kiếm tốc độ cao.',
          period: '08/2026 – Hiện tại',
          role: 'Lead Engineer Track · Hypertek',
          challenge:
            'Các pipeline AI chạy bất đồng bộ thường ghi đè mất dữ liệu mà nhân viên vận hành đã sửa tay hoặc xóa nhầm trường đã rà soát.',
          architecture:
            'Form React JSON Schema/RJSF map thẳng vùng văn bản nguồn (source-span), thuật toán 3-Way Merge kèm kiểm tra expected-revision trên API .NET 10, Python/FastAPI, RabbitMQ và OpenSearch.',
          outcome:
            'Bảo toàn 100% thao tác chỉnh sửa thủ công khi trích xuất lại bất đồng bộ, đi kèm bộ test hồi quy tự động và môi trường Docker tái lập.',
          metrics: [
            { value: '3-Way', label: 'Merge Engine' },
            { value: '.NET 10', label: 'API Core' },
            { value: '100%', label: 'Giữ sửa tay' },
          ],
          techStack: [
            'C#',
            '.NET 10',
            'React',
            'TypeScript',
            'Python FastAPI',
            'PostgreSQL',
            'RabbitMQ',
            'OpenSearch',
            'Docker',
          ],
        },
        {
          id: 'cs-ipms',
          eyebrow: 'Flagship · LegalTech & Applied ML',
          title: 'IPMS — Hệ thống Quản trị Sở hữu Trí tuệ & Cảnh báo Rủi ro',
          subtitle:
            'Quản trị tài sản trí tuệ, phân quyền sâu theo module, sơ đồ quan hệ React Flow và chấm điểm rủi ro thương hiệu không cần GPU.',
          period: '04/2026 – 07/2026',
          role: 'Software Engineer · Hypertek',
          challenge:
            'Đội pháp chế cần nhập dữ liệu Excel số lượng lớn nhưng không được làm hỏng dữ liệu thật, đồng thời cần chấm điểm rủi ro giải thích được mà không tốn chi phí máy chủ GPU.',
          architecture:
            'FastAPI + Next.js với job kiểm tra toàn bộ file Excel trước khi ghi, tìm kiếm tương đồng pg_trgm, mô hình 5 tín hiệu chạy NumPy trên CPU kèm luật dự phòng xác định và lịch sử đánh giá append-only.',
          outcome:
            'Chạy ổn định trên pod CPU AKS tiêu chuẩn, không có điểm chết đơn lẻ ở mô hình ML và giữ trọn vết kiểm toán pháp lý.',
          metrics: [
            { value: '5 Tín hiệu', label: 'Chấm điểm rủi ro' },
            { value: 'CPU NumPy', label: 'Không cần GPU' },
            { value: 'Append-Only', label: 'Vết kiểm toán' },
          ],
          techStack: [
            'Python',
            'FastAPI',
            'NumPy',
            'Next.js',
            'React Flow',
            'PostgreSQL',
            'AKS',
            'GitLab CI',
          ],
        },
        {
          id: 'cs-us-jp',
          eyebrow: '5+ Năm · Cross-Border US & Japan',
          title: 'Hệ thống Công chứng BĐS Mỹ, Y tế Mỹ & Bảo hiểm Nhật',
          subtitle:
            'Chuỗi dự án chuyển đổi số và hiện đại hóa hạ tầng đám mây dài hơi tại FPT Software cho khách hàng doanh nghiệp Mỹ & Nhật.',
          period: '04/2021 – 06/2026',
          role: 'Full-stack Engineer · FPT Software',
          challenge:
            'Hệ thống nghiệp vụ lưu lượng cao và di sản Microsoft Access cần hiện đại hóa sang kiến trúc web/cloud nhưng không được đứt quãng vận hành.',
          architecture:
            'Xây REST API .NET 8 / .NET MVC, tối ưu stored procedures SQL Server, chuyển Azure Functions sang isolated worker, dựng Azure Data Factory và chuyển dịch hạ tầng AWS sang Azure.',
          outcome:
            'Vận hành bền bỉ suốt 3.5 năm ở mảng công chứng BĐS Mỹ, rút ngắn thời gian đồng bộ dữ liệu y tế và bàn giao mượt với đội onshore Nhật.',
          metrics: [
            { value: '3.5 Năm', label: 'US Real Estate' },
            { value: 'AWS → Azure', label: 'Cloud Migration' },
            { value: 'US · JP', label: 'Direct Delivery' },
          ],
          techStack: [
            '.NET 8',
            '.NET MVC',
            'SQL Server',
            'Azure Data Factory',
            'Azure Functions',
            'Vue.js',
            'Angular',
          ],
        },
        {
          id: 'cs-cnc',
          eyebrow: 'Live Production · Chính website này',
          title: 'Code & Cafe — Blog Kỹ thuật, Chat Realtime & CV Studio',
          subtitle:
            'Sản phẩm nhà trồng để bạn kiểm chứng thẳng chất lượng code, tốc độ tải trang và kỷ luật bảo mật của nhóm ngay trong trình duyệt.',
          period: '2026 – Đang chạy thật',
          role: 'Code & Cafe Engineering Squad',
          challenge:
            'Cần một nền tảng đủ nhanh trên VPS cấu hình vừa, hỗ trợ đọc bài chuẩn SEO, dựng CV tùy biến JSONB, cập nhật chat/bình luận/thông báo realtime qua SSE và đăng nhập an toàn.',
          architecture:
            'Backend thuần Rust + Axum, Frontend Next.js 14 App Router nhúng trực tiếp cấu hình runtime lúc SSR vào window.__CNC_RUNTIME_CONFIG__ (không file script chặn render), Server-Sent Events (SSE) cho chat/bình luận/thông báo, PostgreSQL 18 (UUID v4 + JSONB) mạng nội bộ kín và Rauthy OIDC + PKCE S256.',
          outcome:
            'Gọn nhẹ bộ nhớ, tách 5 lớp phòng vệ bảo mật ngay từ đầu (non-root container, parameterized SQL, HTML sanitizer, strict CORS, fail-fast secrets).',
          metrics: [
            { value: 'Rust Axum', label: 'Single Binary API' },
            { value: '5 Lớp', label: 'Hàng rào bảo mật' },
            { value: 'OIDC PKCE', label: 'Rauthy SSO' },
          ],
          techStack: [
            'Rust',
            'Axum',
            'Next.js 14',
            'TypeScript',
            'PostgreSQL 18',
            'Rauthy SSO',
            'Docker',
            'SSE',
          ],
        },
      ],
    },
    servicesSection: {
      eyebrow: 'Thực đơn Outsource',
      title: 'Nhóm tôi nhận làm những bài toán nào?',
      subtitle:
        'Chúng tôi không nhận dàn trải mọi thứ trên đời. Nhóm chỉ nhận đúng 4 mảng mà bộ ba đã có kinh nghiệm làm ra sản phẩm chạy thật.',
      selectForBrief: 'Chọn gói này vào Brief',
      services: [
        {
          id: 'enterprise_erp',
          tag: 'Thế mạnh #1 của Lead',
          title: 'Web Doanh nghiệp, ERP & Cổng nghiệp vụ',
          pitch:
            'Hệ thống quản trị nội bộ, form dữ liệu phức tạp nhiều tầng phê duyệt, nhập/xuất Excel hàng loạt có báo lỗi từng dòng và phân quyền chặt.',
          deliverables: [
            'Kiến trúc API .NET 8/10 hoặc FastAPI kèm phân quyền theo module',
            'Giao diện React/Next.js thao tác nhanh, lọc & xử lý bảng lớn mượt',
            'CSDL SQL Server / PostgreSQL tối ưu truy vấn và nhật ký kiểm toán',
          ],
          stack: ['.NET 10', 'React / Next.js', 'SQL Server', 'PostgreSQL'],
        },
        {
          id: 'document_ai',
          tag: 'AI ứng dụng thực tế',
          title: 'Số hóa Tài liệu, Document AI & Tự động hóa',
          pitch:
            'Trích xuất dữ liệu từ hồ sơ PDF/ảnh có đối chiếu bằng chứng nguồn, màn hình hậu kiểm không mất công sửa tay và chấm điểm rủi ro tiết kiệm hạ tầng.',
          deliverables: [
            'Pipeline Python/FastAPI trích xuất có gắn tọa độ bằng chứng (source-span)',
            'Giao diện hậu kiểm RJSF với thuật toán gộp 3 chiều bảo toàn dữ liệu',
            'Hàng đợi bất đồng bộ RabbitMQ, tìm kiếm OpenSearch & báo cáo tự động',
          ],
          stack: [
            'Python FastAPI',
            '.NET 10',
            'RJSF 3-Way Merge',
            'OpenSearch',
          ],
        },
        {
          id: 'cloud_modernization',
          tag: 'Nâng cấp & Giải cứu',
          title: 'Hiện đại hóa Hệ thống cũ & Cloud Azure/Docker',
          pitch:
            'Đưa ứng dụng cũ (Microsoft Access, .NET Framework, web chậm/nghẽn SQL) lên kiến trúc hiện đại, chuyển đổi cloud và tự động hóa CI/CD.',
          deliverables: [
            'Phân tích nghiệp vụ hệ thống cũ, giữ nguyên logic quan trọng khi migrate',
            'Tối ưu SQL Server Stored Procedures, nâng cấp Azure Functions / Data Factory',
            'Đóng gói Docker, pipeline CI/CD và tài liệu vận hành gọn gàng',
          ],
          stack: ['Azure', 'Azure Functions', 'Data Factory', 'Docker / AKS'],
        },
        {
          id: 'product_mvp',
          tag: 'Full Squad 3 Dev',
          title: 'Đóng gói Product / SaaS MVP từ con số 0',
          pitch:
            'Thuê trọn bộ 3 kỹ sư Hiếu · Phước · Nguyên dựng nhanh bản sản phẩm hoàn chỉnh trong 4–8 tuần để gọi vốn hoặc ra mắt khách hàng thật.',
          deliverables: [
            'Web App chuẩn SEO, giao diện sắc nét cả Light/Dark và di động',
            'Backend API nhanh gọn (Rust Axum / .NET / Node-TS), Auth/SSO bảo mật',
            'Triển khai hoàn chỉnh lên VPS/Cloud với monitoring và bàn giao 100% source',
          ],
          stack: ['Next.js 14', 'TypeScript', 'Rust / .NET', 'PostgreSQL'],
        },
      ],
      modelsHeading: 'Hình thức hợp tác linh hoạt',
      models: [
        {
          id: 'fixed-sprint',
          name: 'Fixed-Scope Sprint',
          tag: 'Rõ ngân sách · Rõ ngày bàn giao',
          fitFor:
            'Phù hợp khi bạn đã có bài toán cụ thể, cần ra bản chạy thật trong 3–8 tuần.',
          highlights: [
            'Chốt phạm vi, bản vẽ màn hình & tiêu chí nghiệm thu trước khi code',
            'Thanh toán theo từng milestone đã demo chạy thật',
            'Bàn giao 100% mã nguồn Git + Docker + bảo hành lỗi sau go-live',
          ],
        },
        {
          id: 'dedicated-pod',
          name: 'Dedicated 3-Dev Pod',
          tag: 'Phổ biến cho sản phẩm dài hơi',
          fitFor:
            'Phù hợp cho startup hoặc doanh nghiệp cần 1 đội kỹ thuật cắm chốt làm liên tục.',
          highlights: [
            'Tech Lead giữ kiến trúc + 2 kỹ sư đẩy tiến độ tính năng hằng tuần',
            'Họp trực tiếp trên Slack/Teams/Discord, cập nhật minh bạch từng PR',
            'Tiết kiệm thời gian tuyển dụng, vận hành mượt ngay tuần đầu tiên',
          ],
        },
        {
          id: 'lead-audit',
          name: 'Architecture & Rescue Audit',
          tag: 'Gọn trong 1–2 tuần',
          fitFor:
            'Phù hợp khi hệ thống hiện tại đang chậm, lỗi vặt hoặc khó mở rộng thêm tính năng.',
          highlights: [
            'Tech Lead rà soát codebase, nút thắt SQL/API và lỗ hổng bảo mật',
            'Trả báo cáo ưu tiên khắc phục kèm bản vá cho các điểm nóng nhất',
            'Có thể chuyển tiếp sang đội 3 người thực thi nếu bạn muốn nâng cấp trọn gói',
          ],
        },
      ],
    },
    briefSection: {
      eyebrow: 'Bàn đặt bài toán tương tác',
      title: 'Tự lắp Brief dự án trong 30 giây',
      subtitle:
        'Chọn nhu cầu bên trái, hệ thống tự dựng bản đề xuất công nghệ, phân công 3 anh em và lộ trình mẫu bên phải. Chép một chạm rồi gửi thẳng cho Tech Lead.',
      categoryLabel: '1. Loại dự án bạn đang cần',
      squadLabel: '2. Đội hình mong muốn',
      timelineLabel: '3. Nhịp triển khai',
      marketLabel: '4. Múi giờ & ngôn ngữ làm việc',
      noteLabel: '5. Ghi chú thêm về bài toán của bạn (tùy chọn)',
      notePlaceholder:
        'Ví dụ: Cần làm portal nội bộ quản lý đơn hàng cho 80 nhân sự, import Excel và phân quyền 3 cấp...',
      categories: {
        enterprise_erp: {
          label: 'Web Doanh nghiệp / ERP',
          hint: '.NET / FastAPI · Form & phân quyền',
        },
        document_ai: {
          label: 'Document AI & Số hóa',
          hint: 'Trích xuất AI · 3-Way Merge',
        },
        cloud_modernization: {
          label: 'Nâng cấp Legacy / Cloud',
          hint: 'Migrate .NET · Azure · SQL Tuning',
        },
        product_mvp: {
          label: 'Product / SaaS MVP',
          hint: 'Next.js · Rust/.NET · Ra mắt nhanh',
        },
      },
      squads: {
        lead_advisory: {
          label: 'Tech Lead Audit / Kiến trúc',
          hint: 'Lương Minh Hiếu trực tiếp cố vấn & mở khóa nút thắt',
        },
        duo_pod: {
          label: 'Lead + 1 Kỹ sư (2 người)',
          hint: 'Gọn nhẹ cho sprint tập trung hoặc nâng cấp module',
        },
        full_trio: {
          label: 'Full Squad 3 Dev (Khuyên dùng)',
          hint: 'Hiếu · Phước · Nguyên chạy song song trọn quy trình',
        },
      },
      timelines: {
        sprint_2_4w: 'Sprint nhanh 2–4 tuần',
        release_1_3m: 'Bản phát hành 1–3 tháng',
        long_term: 'Đồng hành dài hạn (Retainer)',
      },
      markets: {
        vn: 'Việt Nam (GMT+7 · Tiếng Việt)',
        jp: 'Nhật Bản (JST · Phối hợp Onshore)',
        us_global: 'Mỹ / Quốc tế (EN · Overlap giờ họp)',
      },
      blueprintTitle: 'Đề xuất triển khai tức thì',
      stackHeading: 'Công nghệ đề xuất',
      allocationHeading: 'Phân công đội hình',
      roadmapHeading: 'Lộ trình bàn giao mẫu',
      noteHeading: 'Ghi chú bài toán',
      copyBrief: 'Sao chép Brief gửi nhóm',
      copiedBrief: 'Đã sao chép Brief!',
      copyFailed:
        'Trình duyệt chặn tự động chép — hãy mở CV Lead để gửi trực tiếp.',
      contactLeadCta: 'Mở CV & Liên hệ Lead (@minhhieudn98)',
      openMessengerCta: 'Nhắn thẳng qua Messenger',
      signInMessengerCta: 'Đăng nhập để nhắn Messenger',
      privacyNote:
        'Thông tin liên hệ trực tiếp của Tech Lead được quản lý tập trung trên trang CV cá nhân /minhhieudn98 để luôn cập nhật và bảo mật.',
    },
    memberBar: {
      title: 'Tài khoản của bạn trên Code & Cafe',
      userIdLabel: 'User ID',
      publicCvLabel: 'Trang CV công khai',
      cvStudioCta: 'Mở CV Studio',
      myCvCta: 'Xem CV của tôi',
      backBlogCta: 'Về trang bài viết',
    },
  },
  en: {
    nav: {
      overview: 'Overview',
      lead: 'Tech Lead',
      squad: 'The 3 Devs',
      work: 'Case Studies',
      services: 'Services',
      brief: 'Scope Brief',
      primaryCta: 'Book the Squad',
      ariaLabel: 'Code & Cafe team page navigation',
      localeGroupAriaLabel: 'Select display language',
      localeCycleAriaLabel: 'Switch display language (current: EN)',
    },
    hero: {
      statusBadge: 'Da Nang (GMT+7) · Available for Direct Outsourcing',
      headlineLine1: 'Three engineers.',
      headlineAccent: 'Zero agency layers.',
      headlineLine2: 'Straight to production.',
      subtitle:
        'Code & Cafe is a focused 3-developer engineering squad: Luong Minh Hieu (Technical Lead, 6+ yrs building enterprise systems for US & Japan), Ho Thanh Phuoc, and Nguyen Dac Khoi Nguyen. Talk directly to the people designing your architecture and shipping every commit.',
      ctaPrimary: 'Build a Project Brief',
      ctaSecondary: 'Inspect Lead CV (@minhhieudn98)',
      scrollHint: 'Scroll to expand our 3-layer stack in 3D',
      stageBadge: 'Trio Engineering Rig · 3D Live',
      scrollDepthLabel: '3D Layer Focus',
      stackAriaLabel: '3-layer engineering architecture',
      canvasBeacons: ['Hieu · Lead', 'Phuoc · Core', 'Nguyen · UI'],
      stageLayers: [
        {
          index: '01',
          name: 'Interface & Interactive Forms',
          tech: 'React · Next.js · TypeScript · RJSF · React Flow',
          owner: 'Khoi Nguyen · Minh Hieu',
          beat: 'High-clarity web interfaces, complex revision-aware forms, and fast responsive workflows.',
        },
        {
          index: '02',
          name: 'Enterprise API & Document AI Core',
          tech: '.NET 8/10 · Python FastAPI · Rust Axum · 3-Way Merge',
          owner: 'Minh Hieu (Lead) · Thanh Phuoc',
          beat: 'Strict RBAC business APIs, 3-way merge concurrency safety, and source-grounded Document AI.',
        },
        {
          index: '03',
          name: 'Data, Cloud & Zero-Downtime Delivery',
          tech: 'SQL Server · PostgreSQL · Azure AKS · Docker · CI/CD',
          owner: 'Full Squad · Code & Cafe',
          beat: 'Tuned SQL/PostgreSQL data models, reproducible Docker images, and Azure/VPS CI/CD pipelines.',
        },
      ],
      stats: [
        {
          value: '3 Devs',
          label: '100% hands-on code',
          detail: 'No account-manager telephone game, no bait-and-switch',
        },
        {
          value: '6+ Yrs',
          label: 'Lead experience',
          detail: '.NET, React/Next.js, Python, SQL & Microsoft Azure',
        },
        {
          value: '8 Systems',
          label: 'Enterprise shipped',
          detail:
            'Document AI, LegalTech, US Healthcare & Real Estate, JP Insurance',
        },
        {
          value: 'US · JP · VN',
          label: 'Cross-border delivery',
          detail: 'Direct English requirement discovery & onshore coordination',
        },
      ],
    },
    leadSection: {
      eyebrow: 'Technical Leadership · Verified CV Track',
      title: 'Luong Minh Hieu — Technical Lead',
      subtitle:
        'Outsourced software rarely fails from a lack of typists — it fails from weak architecture. Hieu personally owns discovery, schema & API design, complex core modules, and every pull request shipped by the squad.',
      badge: 'Technical Lead · Full-Stack Architect',
      locationLabel: 'Da Nang, Vietnam (GMT+7)',
      degreeTitle: 'Bachelor of Software Engineering (2016 – 2020)',
      degreeOrg: 'Duy Tan University · Da Nang, Vietnam',
      languagesLabel:
        'Vietnamese (Native) · English (Direct US Clients & Japanese Onshore Teams)',
      viewCvCta: 'Open Full Interactive CV (/minhhieudn98)',
      pillars: [
        {
          eyebrow: 'Core Craft',
          title: 'Enterprise Full-Stack Engineering',
          metric: '6+ yrs',
          badge: 'Lead Track',
          description:
            'Architecting .NET 8/10, Python/FastAPI, React/TypeScript, SQL Server, and PostgreSQL applications built for daily business-critical workloads.',
          size: 'wide',
          tone: 'accent',
        },
        {
          eyebrow: 'Portfolio',
          title: 'Enterprise Systems Shipped',
          metric: '8',
          badge: 'Production',
          description:
            'Document AI, LegalTech IPMS, US Healthcare, Japanese Insurance modernization, US Real Estate & B2B.',
          size: 'square',
          tone: 'elevated',
        },
        {
          eyebrow: 'Global Delivery',
          title: 'Direct Cross-Border Teams',
          metric: 'US · JP',
          badge: 'GMT+7',
          description:
            'Direct requirement discovery, architecture reviews, release coordination, and live production support with US and Japanese teams.',
          size: 'square',
          tone: 'surface',
        },
        {
          eyebrow: 'Recent Architecture',
          title: 'Revision-Aware Forms & Source-Grounded AI',
          metric: '3-Way Merge',
          badge: 'H-DP & IPMS',
          description:
            'JSON Schema/RJSF forms with expected-revision concurrency guards, source-span extraction review, and zero-GPU CPU NumPy scoring with deterministic fallbacks.',
          size: 'wide',
          tone: 'elevated',
        },
      ],
      timelineHeading: 'Technical Lead Career Timeline',
      timelineSubheading:
        'Distilled directly from Luong Minh Hieu’s verified engineering track across Hypertek, FPT Software, and Ugotechs.',
      experiences: [
        {
          id: 'exp-hypertek',
          role: 'Full-stack Software Engineer',
          company: 'Hypertek',
          period: 'Apr 2026 – Present',
          location: 'Da Nang, Vietnam',
          description:
            'Building enterprise web platforms including H-DP (Document Digitization & Digital Archive) and IPMS (Intellectual Property Management System) with .NET 10, Python/FastAPI, and React/Next.js.',
          highlights: [
            'H-DP: Built JSON Schema/RJSF React forms with source-span evidence mapping wired to .NET 10 extraction APIs.',
            'H-DP: Engineered a three-way merge (local, prior-server, incoming) with expected-revision payloads preserving 100% of manual edits across async re-extraction.',
            'IPMS: Delivered FastAPI + Next.js modules, React Flow graphs, validation-before-execution Excel imports, and 5-signal CPU NumPy risk advice with deterministic rule fallback.',
          ],
        },
        {
          id: 'exp-fpt',
          role: 'Software Engineer',
          company: 'FPT Software',
          period: 'Apr 2021 – Jun 2026',
          location: 'Da Nang · US & Japan Clients',
          description:
            '5+ years delivering across Japanese insurance modernization, US healthcare outreach, US real-estate notarization, and B2B microservices.',
          highlights: [
            'Legacy Insurance Modernization (Japan): Migrated Microsoft Access business logic to .NET MVC, optimized SQL Server, and coordinated releases directly with Japanese onshore teams.',
            'US Healthcare Patient-Outreach: Built Azure Data Factory pipelines, migrated Azure Functions to isolated worker, and shipped .NET Core + Angular scheduling.',
            'US Real-Estate Notarization (3.5 yrs): Built high-volume .NET 8 / MVC REST APIs, Vue.js/DevExtreme UIs, SQL stored-procedure optimizations, and AWS-to-Azure cloud migration.',
            'B2B Microservices: Designed SQL Server schemas, Python/Flask services, and PayPal REST API integrations.',
          ],
        },
        {
          id: 'exp-ugotechs',
          role: 'Software Engineer',
          company: 'Ugotechs',
          period: 'Jun 2020 – Mar 2021',
          location: 'Da Nang, Vietnam',
          description:
            'Full-stack web and Android mobile engineering for internal organization management and public health notification apps.',
          highlights: [
            'Branch & Organization Management: Client requirement analysis, SQL Server design, and C# .NET Framework MVC delivery.',
            'COVID-19 Notification App: Designed Xamarin.Android (.NET Framework 4.8) screens, unit tests, and production troubleshooting.',
          ],
        },
      ],
      specHeading: 'Production Tech Specifications',
      specSubheading:
        'Battle-tested technologies our Lead and squad ship with every day.',
      tierLabels: {
        core: 'Core',
        proficient: 'Proficient',
        familiar: 'Familiar',
      },
      techGroups: LEAD_FALLBACK_TECH_GROUPS,
      quoteEyebrow: 'Engineering Philosophy',
      quoteText:
        'Clean code is not written by following a set of rules. Professionalism and craftsmanship come from values that drive disciplines.',
      quoteAuthor: 'Robert C. Martin',
      quoteRole: 'From Luong Minh Hieu’s CV Manifesto',
    },
    squadSection: {
      eyebrow: 'The Code & Cafe Trio',
      title: 'Three developers built to ship as one unit',
      subtitle:
        'Lean enough to skip agency overhead, complete enough to run backend, frontend, database, and DevOps in parallel. Every member has a live public CV right on this platform.',
      viewProfile: 'View Public CV',
      liveCvSyncedBadge: 'Synced from Live CV',
      squadBuiltBadge: 'Code & Cafe Engineer',
      members: [
        {
          key: 'lead',
          displayName: 'Luong Minh Hieu',
          username: TEAM_USERNAMES.lead,
          initials: 'LH',
          badge: 'Technical Lead · Founder',
          roleTitle: 'Systems Architecture, Enterprise Backend, AI & Delivery',
          summary:
            '6+ years full-stack across .NET, Python/FastAPI, React/Next.js, and Azure. Leads client discovery, core architecture, complex data workflows, and production quality sign-off.',
          strengths: [
            'Enterprise .NET 8/10, FastAPI, Rust & SQL/PostgreSQL design',
            'Revision-aware RJSF forms (3-Way Merge) & Document AI pipelines',
            'Direct communication with US clients & Japanese onshore teams',
          ],
          defaultSkills: [
            'C# / .NET 10',
            'React & Next.js',
            'Python FastAPI',
            'SQL Server / PostgreSQL',
            'Azure & Docker',
            'Rust Axum',
          ],
          isLead: true,
        },
        {
          key: 'phuoc',
          displayName: 'Ho Thanh Phuoc',
          username: TEAM_USERNAMES.phuoc,
          initials: 'TP',
          badge: 'Core Software Engineer',
          roleTitle: 'Core Engineering, APIs & System Design',
          summary:
            'Drives dependable execution across core application modules. Partners closely with the Lead on clean backend services, data flow design, and maintainable TypeScript/systems code.',
          strengths: [
            'Clean backend business logic and resilient API delivery',
            'Structured TypeScript modules and pragmatic system design',
            'Cross-reviews, regression discipline, and steady sprint cadence',
          ],
          defaultSkills: [
            'TypeScript',
            'Backend & APIs',
            'System Design',
            'Rust',
            'Clean Architecture',
          ],
        },
        {
          key: 'nguyen',
          displayName: 'Nguyen Dac Khoi Nguyen',
          username: TEAM_USERNAMES.nguyen,
          initials: 'KN',
          badge: 'Product & Full-Stack Engineer',
          roleTitle: 'Product Interfaces, Full-Stack Integration & Shipping',
          summary:
            'Turns architecture specs into responsive, user-ready interfaces. Focuses on modern web product flows, end-to-end API integration, and rapid polish before every milestone handoff.',
          strengths: [
            'Responsive web UI/UX craft across desktop and mobile',
            'End-to-end TypeScript integration between UI and backend APIs',
            'Fast defect turnaround and release readiness verification',
          ],
          defaultSkills: [
            'TypeScript',
            'Full-Stack Web',
            'System Design',
            'Product UI',
            'API Integration',
          ],
        },
      ],
      workflowHeading: 'How our 3-engineer pod delivers your project',
      workflowSteps: [
        {
          step: '01',
          title: 'Direct discovery & concrete technical spec',
          detail:
            'Tech Lead Luong Minh Hieu works directly with you to clarify scope, data models, milestones, and transparent pricing.',
          owner: 'Minh Hieu (Lead)',
        },
        {
          step: '02',
          title: 'Parallel 3-track build with weekly live demos',
          detail:
            'Core APIs, UI workflows, and infrastructure advance in parallel — with working staging builds every week for real feedback.',
          owner: 'Hieu · Phuoc · Nguyen',
        },
        {
          step: '03',
          title: 'Regression testing & reproducible handover',
          detail:
            'Clean Git history, reproducible Docker/CI-CD deployment, documentation, and post-launch stabilization.',
          owner: 'Full Squad Handover',
        },
      ],
    },
    workSection: {
      eyebrow: 'Verified Track Record',
      title: 'Production systems behind the pitch',
      subtitle:
        'Real shipped engineering — from Lead’s enterprise case studies to the live Code & Cafe platform you are browsing right now.',
      challengeLabel: 'Challenge',
      architectureLabel: 'Architecture',
      outcomeLabel: 'Impact',
      readArticleLabel: 'Read Architecture Post',
      caseStudies: [
        {
          id: 'cs-hdp',
          eyebrow: 'Flagship · Document AI & Archive',
          title: 'H-DP — Document Digitization & Digital Archive Platform',
          subtitle:
            'End-to-end document intake, source-grounded AI extraction, operator quality review, and searchable archive.',
          period: 'Aug 2026 – Present',
          role: 'Full-stack Engineer · Hypertek',
          challenge:
            'Async AI extraction pipelines overwrote manual operator edits and cleared reviewed fields on complex business documents.',
          architecture:
            'JSON Schema/RJSF React forms with source-span evidence mapping, 3-way merge (local, prior-server, incoming), expected-revision payloads, .NET 10 APIs, Python FastAPI, RabbitMQ, and OpenSearch.',
          outcome:
            'Preserved 100% of reviewed manual edits during async re-extraction, verified with automated regression tests and reproducible Docker demos.',
          metrics: [
            { value: '3-Way', label: 'Merge Engine' },
            { value: '.NET 10', label: 'Modular API' },
            { value: '100%', label: 'Edit Preservation' },
          ],
          techStack: [
            'C#',
            '.NET 10',
            'React',
            'TypeScript',
            'Python FastAPI',
            'PostgreSQL',
            'RabbitMQ',
            'OpenSearch',
            'Docker',
          ],
        },
        {
          id: 'cs-ipms',
          eyebrow: 'Flagship · LegalTech & Applied ML',
          title: 'IPMS — Intellectual Property Management System',
          subtitle:
            'Enterprise IP governance with permission-enforced workflows, React Flow relationship graphs, and zero-GPU risk advice.',
          period: 'Apr 2026 – Jul 2026',
          role: 'Software Engineer · Hypertek',
          challenge:
            'Legal teams needed safe bulk Excel imports, strict workflow permissions, and explainable risk scoring without expensive GPU nodes.',
          architecture:
            'FastAPI + Next.js with validation-before-execution Excel import jobs, pg_trgm brand matching, 5-signal CPU NumPy logistic inference with deterministic rule fallback, and append-only audit history.',
          outcome:
            'Shipped auditable IP workflows and resilient risk recommendations on standard CPU AKS pods with zero single-point model failure.',
          metrics: [
            { value: '5 Signals', label: 'Weighted Risk' },
            { value: 'CPU NumPy', label: 'Zero-GPU ML' },
            { value: 'Append-Only', label: 'Audit Trail' },
          ],
          techStack: [
            'Python',
            'FastAPI',
            'NumPy',
            'Next.js',
            'React Flow',
            'PostgreSQL',
            'AKS',
            'GitLab CI',
          ],
        },
        {
          id: 'cs-us-jp',
          eyebrow: '5+ Years · US & Japan Enterprise',
          title: 'US Real Estate Notarization, US Healthcare & JP Insurance',
          subtitle:
            'Long-running enterprise modernization and cloud migration engagements at FPT Software.',
          period: 'Apr 2021 – Jun 2026',
          role: 'Software Engineer · FPT Software',
          challenge:
            'High-volume notarization workflows and legacy Microsoft Access insurance tools required cloud modernization with zero business disruption.',
          architecture:
            '.NET 8 & MVC REST APIs, SQL Server stored-procedure tuning, Azure Data Factory sync pipelines, isolated-worker Azure Functions, and AWS-to-Azure migration.',
          outcome:
            'Supported 3.5 years of high-volume US real-estate transactions, modernized healthcare outreach, and delivered cleanly alongside Japanese onshore teams.',
          metrics: [
            { value: '3.5 Yrs', label: 'US Real Estate' },
            { value: 'AWS → Azure', label: 'Cloud Migration' },
            { value: 'US · JP', label: 'Direct Delivery' },
          ],
          techStack: [
            '.NET 8',
            '.NET MVC',
            'SQL Server',
            'Azure Data Factory',
            'Azure Functions',
            'Vue.js',
            'Angular',
          ],
        },
        {
          id: 'cs-cnc',
          eyebrow: 'Live Proof · This Website',
          title: 'Code & Cafe — Technical Blog, Realtime Chat & CV Studio',
          subtitle:
            'Our own live production platform — inspect our architecture, speed, SEO, and security craftsmanship firsthand.',
          period: '2026 – Live',
          role: 'Code & Cafe Squad',
          challenge:
            'Run SSR SEO publishing, JSONB customizable CVs, real-time SSE chat/comments/notifications, and SSO smoothly on a lean VPS budget.',
          architecture:
            'Pure Rust Axum API, Next.js 14 App Router with inline SSR runtime config injection (window.__CNC_RUNTIME_CONFIG__, zero render-blocking env script), Server-Sent Events (SSE) for real-time chat/comments/notifications, internal PostgreSQL 18 (UUID v4 + JSONB), and Rauthy OIDC + PKCE S256.',
          outcome:
            'Low memory footprint and 5 built-in production defense layers (non-root containers, parameterized SQL, multi-pass HTML sanitization, strict CORS, fail-fast secrets).',
          metrics: [
            { value: 'Rust Axum', label: 'Single Binary' },
            { value: '5 Layers', label: 'Security Hardened' },
            { value: 'OIDC PKCE', label: 'Rauthy SSO' },
          ],
          techStack: [
            'Rust',
            'Axum',
            'Next.js 14',
            'TypeScript',
            'PostgreSQL 18',
            'Rauthy SSO',
            'Docker',
            'SSE',
          ],
        },
      ],
    },
    servicesSection: {
      eyebrow: 'Outsourcing Menu',
      title: 'Four engineering engagements we do best',
      subtitle:
        'We do not pitch everything under the sun. We take on the four problem spaces where our Lead and squad already have live production proof.',
      selectForBrief: 'Load into Brief Builder',
      services: [
        {
          id: 'enterprise_erp',
          tag: 'Lead Specialty #1',
          title: 'Enterprise Web Apps, ERP & Business Portals',
          pitch:
            'Internal operations systems, multi-step approval workflows, safe bulk Excel import/export, and strict role-based permissions.',
          deliverables: [
            '.NET 8/10 or Python FastAPI backend with module-level access control',
            'High-density React/Next.js business interfaces and data grids',
            'Tuned SQL Server / PostgreSQL schemas with full audit trails',
          ],
          stack: ['.NET 10', 'React / Next.js', 'SQL Server', 'PostgreSQL'],
        },
        {
          id: 'document_ai',
          tag: 'Applied Production AI',
          title: 'Document AI, Extraction & Human-in-the-Loop UI',
          pitch:
            'Source-grounded PDF/document extraction, revision-safe review forms that never clobber human edits, and cost-efficient CPU scoring.',
          deliverables: [
            'Python/FastAPI extraction pipeline with source-span evidence grounding',
            'JSON Schema/RJSF review UI with 3-way merge concurrency safety',
            'Async queues (RabbitMQ), OpenSearch indexing & regression test suites',
          ],
          stack: [
            'Python FastAPI',
            '.NET 10',
            'RJSF 3-Way Merge',
            'OpenSearch',
          ],
        },
        {
          id: 'cloud_modernization',
          tag: 'Upgrade & Rescue',
          title: 'Legacy Modernization & Azure/Docker Cloud',
          pitch:
            'Migrate Microsoft Access, legacy .NET Framework, or slow SQL systems to modern web APIs, Azure cloud services, and automated CI/CD.',
          deliverables: [
            'Legacy logic reverse-engineering with zero workflow regression',
            'SQL stored-procedure optimization, Azure Functions & Data Factory',
            'Reproducible Docker containers, CI/CD pipelines & handover docs',
          ],
          stack: ['Azure', 'Azure Functions', 'Data Factory', 'Docker / AKS'],
        },
        {
          id: 'product_mvp',
          tag: 'Full 3-Dev Squad',
          title: 'Zero-to-One Product / SaaS MVP Delivery',
          pitch:
            'Hire all three engineers (Hieu · Phuoc · Nguyen) to take a product from idea to deployed production MVP in 4–8 weeks.',
          deliverables: [
            'SEO-ready Next.js web app polished for Light/Dark & mobile',
            'Fast, secure backend API (Rust Axum / .NET / TypeScript) with SSO',
            'Full production deployment, monitoring & 100% source ownership',
          ],
          stack: ['Next.js 14', 'TypeScript', 'Rust / .NET', 'PostgreSQL'],
        },
      ],
      modelsHeading: 'Engagement models',
      models: [
        {
          id: 'fixed-sprint',
          name: 'Fixed-Scope Sprint',
          tag: 'Clear budget · Clear deadline',
          fitFor:
            'Best when you have a concrete spec and need production code in 3–8 weeks.',
          highlights: [
            'Written technical spec & acceptance criteria before sprint 1',
            'Milestone payments tied to live staging demos',
            '100% Git source ownership, Docker setup & post-launch warranty',
          ],
        },
        {
          id: 'dedicated-pod',
          name: 'Dedicated 3-Dev Pod',
          tag: 'Best for ongoing roadmaps',
          fitFor:
            'Best for startups & teams wanting a cohesive embedded engineering squad.',
          highlights: [
            'Tech Lead owns architecture while all 3 engineers ship weekly',
            'Direct Slack/Teams collaboration with transparent PR cadence',
            'Zero recruiting delay — productive from week one',
          ],
        },
        {
          id: 'lead-audit',
          name: 'Architecture & Rescue Audit',
          tag: '1–2 week tactical sprint',
          fitFor:
            'Best when an existing system is slow, fragile, or stuck in technical debt.',
          highlights: [
            'Lead reviews architecture, SQL/API bottlenecks & security posture',
            'Actionable remediation roadmap plus fixes for top critical bottlenecks',
            'Seamless transition into full squad execution if desired',
          ],
        },
      ],
    },
    briefSection: {
      eyebrow: 'Interactive Scope Configurator',
      title: 'Build your outsource brief in 30 seconds',
      subtitle:
        'Pick your project shape on the left to generate a tailored tech blueprint, 3-developer allocation, and copy-ready project brief on the right.',
      categoryLabel: '1. Project type',
      squadLabel: '2. Squad setup',
      timelineLabel: '3. Delivery pace',
      marketLabel: '4. Market & timezone',
      noteLabel: '5. Optional project context',
      notePlaceholder:
        'Example: Need an internal ERP portal for 80 staff with bulk Excel validation and role-based approvals...',
      categories: {
        enterprise_erp: {
          label: 'Enterprise Web / ERP',
          hint: '.NET / FastAPI · Forms & RBAC',
        },
        document_ai: {
          label: 'Document AI & Automation',
          hint: 'Source-grounded AI · 3-Way Merge',
        },
        cloud_modernization: {
          label: 'Legacy / Cloud Upgrade',
          hint: '.NET Migration · Azure · SQL Tuning',
        },
        product_mvp: {
          label: 'Product / SaaS MVP',
          hint: 'Next.js · Rust/.NET · Fast launch',
        },
      },
      squads: {
        lead_advisory: {
          label: 'Tech Lead Audit / Architecture',
          hint: 'Luong Minh Hieu directly advises & unblocks architecture',
        },
        duo_pod: {
          label: 'Lead + 1 Engineer (2 Devs)',
          hint: 'Focused pod for module delivery or targeted sprints',
        },
        full_trio: {
          label: 'Full 3-Dev Squad (Recommended)',
          hint: 'Hieu · Phuoc · Nguyen executing end-to-end in parallel',
        },
      },
      timelines: {
        sprint_2_4w: 'Fast Sprint (2–4 weeks)',
        release_1_3m: 'Production Release (1–3 months)',
        long_term: 'Long-Term Retainer Pod',
      },
      markets: {
        vn: 'Vietnam (GMT+7 · Vietnamese)',
        jp: 'Japan (JST · Onshore Bridge)',
        us_global: 'US / Global (English · Overlap)',
      },
      blueprintTitle: 'Instant delivery blueprint',
      stackHeading: 'Recommended stack',
      allocationHeading: 'Squad ownership',
      roadmapHeading: 'Sample milestone cadence',
      noteHeading: 'Project notes',
      copyBrief: 'Copy Project Brief',
      copiedBrief: 'Brief Copied!',
      copyFailed:
        'Clipboard access was blocked — open the Lead CV to send directly.',
      contactLeadCta: 'View Lead CV & Contact (@minhhieudn98)',
      openMessengerCta: 'Message on Code & Cafe Messenger',
      signInMessengerCta: 'Sign in to Message Directly',
      privacyNote:
        'Direct contact channels for our Technical Lead are maintained live on /minhhieudn98 so details stay accurate and private.',
    },
    memberBar: {
      title: 'Your Code & Cafe Account',
      userIdLabel: 'User ID',
      publicCvLabel: 'Public CV',
      cvStudioCta: 'Open CV Studio',
      myCvCta: 'View My CV',
      backBlogCta: 'Back to Blog',
    },
  },
  ja: {
    nav: {
      overview: '概要',
      lead: 'テックリード',
      squad: '開発チーム',
      work: '開発実績',
      services: '受託メニュー',
      brief: '要件作成',
      primaryCta: '相談・要件作成',
      ariaLabel: 'Code & Cafe チーム紹介ナビゲーション',
      localeGroupAriaLabel: '表示言語を選択',
      localeCycleAriaLabel: '表示言語を切り替え（現在: JA）',
    },
    hero: {
      statusBadge: 'ダナン (GMT+7 / JST-2) · 直接受託・オフショア開発受付中',
      headlineLine1: 'エンジニア3名直結。',
      headlineAccent: '仲介ゼロ。',
      headlineLine2: '設計から本番運用まで。',
      subtitle:
        'Code & Cafe は3名の実務エンジニアによる精鋭開発チームです。米国顧客・日本オンショア連携で6年以上の実績を持つテックリード Luong Minh Hieu（ルオン・ミン・ヒエウ）を中心に、Ho Thanh Phuoc・Nguyen Dac Khoi Nguyen と一貫して設計・実装・納品を担います。',
      ctaPrimary: '30秒で案件ブリーフを作成',
      ctaSecondary: 'リードのCVを見る (@minhhieudn98)',
      scrollHint: 'スクロールで3層アーキテクチャを3D展開',
      stageBadge: 'Trio Engineering Rig · 3D Live',
      scrollDepthLabel: '3Dレイヤー展開',
      stackAriaLabel: '3層エンジニアリングアーキテクチャ',
      canvasBeacons: ['Hieu · リード', 'Phuoc · コア', 'Nguyen · UI'],
      stageLayers: [
        {
          index: '01',
          name: 'UI & 業務フォーム設計',
          tech: 'React · Next.js · TypeScript · RJSF · React Flow',
          owner: 'Khoi Nguyen · Minh Hieu',
          beat: '高速な業務画面、競合を防ぐ複雑な入力フォーム、マルチデバイス対応UIを構築。',
        },
        {
          index: '02',
          name: '業務API & Document AI コア',
          tech: '.NET 8/10 · Python FastAPI · Rust Axum · 3-Way Merge',
          owner: 'Minh Hieu (Lead) · Thanh Phuoc',
          beat: '厳格な権限制御API、手動編集を保全する3-Way Merge、根拠付き文書AIを実装。',
        },
        {
          index: '03',
          name: 'DB・Azureクラウド・CI/CD納品',
          tech: 'SQL Server · PostgreSQL · Azure AKS · Docker · CI/CD',
          owner: 'Full Squad · Code & Cafe',
          beat: 'SQL性能最適化、再現可能なDocker構成、Azure/VPSへの安定したCI/CD納品。',
        },
      ],
      stats: [
        {
          value: '3名体制',
          label: '全員が実装担当',
          detail: '営業クッションなし・設計者が直接コードを書く体制',
        },
        {
          value: '6年以上',
          label: 'リード実務経験',
          detail: '.NET・React/Next.js・Python・SQL Server・Azure',
        },
        {
          value: '8案件',
          label: '企業システム本番納品',
          detail: '文書AI・知財管理・日本保険刷新・米国医療/不動産',
        },
        {
          value: 'JST -2h',
          label: '日本オンショア連携実績',
          detail: '要件定義・品質レビュー・リリース調整を英語で直接対応',
        },
      ],
    },
    leadSection: {
      eyebrow: '技術責任者 · 公開CVベースの実績',
      title: 'Luong Minh Hieu — テックリード',
      subtitle:
        'オフショア開発の品質は「最初の設計」と「コードレビューの基準」で決まります。Minh Hieu が要件整理、DB/API設計、難易度の高いコア機能実装、全PRの品質保証まで直接責任を持ちます。',
      badge: 'Technical Lead · Full-Stack Architect',
      locationLabel: 'ベトナム・ダナン (GMT+7 / 日本との時差2時間)',
      degreeTitle: 'ソフトウェア工学学士 (2016 – 2020)',
      degreeOrg: 'ズイタン大学 · ベトナム・ダナン',
      languagesLabel:
        'ベトナム語（母語）· 英語（米国顧客・日本オンショアチームと直接連携）',
      viewCvCta: 'リードのインタラクティブCVを見る (/minhhieudn98)',
      pillars: [
        {
          eyebrow: 'コア技術',
          title: 'エンタープライズ フルスタック設計',
          metric: '6+年',
          badge: 'Lead Track',
          description:
            '.NET 8/10、Python/FastAPI、React/TypeScript、SQL Server/PostgreSQL で日常業務を支える基幹Webシステムを設計・構築。',
          size: 'wide',
          tone: 'accent',
        },
        {
          eyebrow: '本番実績',
          title: '納品済みエンタープライズ案件',
          metric: '8件',
          badge: 'Production',
          description:
            '文書AI、知財管理 (IPMS)、日本農業・畜産保険刷新、米国医療・不動産公証など。',
          size: 'square',
          tone: 'elevated',
        },
        {
          eyebrow: 'クロスボーダー',
          title: '日米オンショア直接連携',
          metric: 'US · JP',
          badge: 'JST -2h',
          description:
            '日本オンショア開発チームおよび米国クライアントと直接要件確認・リリース調整・本番保守を担当。',
          size: 'square',
          tone: 'surface',
        },
        {
          eyebrow: '最新アーキテクチャ',
          title: '3-Way Merge フォーム & 根拠付き文書AI',
          metric: '100%保全',
          badge: 'H-DP & IPMS',
          description:
            'JSON Schema/RJSF フォームとAI再抽出の競合を防ぐ3-Way Merge、さらにGPU不要のCPU NumPyリスク推論を本番構築。',
          size: 'wide',
          tone: 'elevated',
        },
      ],
      timelineHeading: 'テックリード経歴タイムライン',
      timelineSubheading:
        'Hypertek・FPT Software・Ugotechs における公開CVベースの実務経歴。',
      experiences: [
        {
          id: 'exp-hypertek',
          role: 'フルスタック・ソフトウェアエンジニア',
          company: 'Hypertek',
          period: '2026年4月 – 現在',
          location: 'ベトナム・ダナン',
          description:
            '文書デジタル化プラットフォーム H-DP および知財管理システム IPMS を .NET 10・Python/FastAPI・React/Next.js で構築。',
          highlights: [
            'H-DP: 根拠スパン付き JSON Schema/RJSF フォームと .NET 10 API を連携し、3-Way Merge で手動修正を100%保全。',
            'IPMS: 事前バリデーション付きExcel一括取込、React Flow 関連図、CPU NumPy 5指標リスク推論＋決定論ルールフォールバックを実装。',
          ],
        },
        {
          id: 'exp-fpt',
          role: 'ソフトウェアエンジニア',
          company: 'FPT Software',
          period: '2021年4月 – 2026年6月',
          location: 'ダナン · 日本・米国クライアント案件',
          description:
            '5年以上にわたり日本向け保険刷新、米国医療・不動産公証、B2Bマイクロサービスを担当。',
          highlights: [
            '日本向けレガシー保険システム刷新: Microsoft Access の業務ロジックを解析し .NET MVC へ移行、SQL Server を最適化し日本オンショアチームと直接リリース連携。',
            '米国医療アウトリーチ基盤: Azure Data Factory パイプライン構築、Azure Functions の isolated worker 移行、.NET Core + Angular 開発。',
            '米国不動産公証プラットフォーム (3.5年): 高負荷 .NET 8 / MVC API、Vue/DevExtreme、SQLストアド最適化、AWS→Azure 移行支援。',
          ],
        },
        {
          id: 'exp-ugotechs',
          role: 'ソフトウェアエンジニア',
          company: 'Ugotechs',
          period: '2020年6月 – 2021年3月',
          location: 'ベトナム・ダナン',
          description:
            '支社・組織管理Webシステム（C# .NET MVC / SQL Server）および Xamarin.Android 向け通知アプリを開発。',
          highlights: [
            '顧客ヒアリングから SQL Server 設計、.NET MVC 実装、本番障害対応まで一貫担当。',
          ],
        },
      ],
      specHeading: '本番技術スペック',
      specSubheading: 'チームが日々の本番開発で使いこなす技術スタック。',
      tierLabels: {
        core: '主力',
        proficient: '実務熟練',
        familiar: '対応可能',
      },
      techGroups: LEAD_FALLBACK_TECH_GROUPS,
      quoteEyebrow: '開発哲学',
      quoteText:
        'Clean code is not written by following a set of rules. Professionalism and craftsmanship come from values that drive disciplines.',
      quoteAuthor: 'Robert C. Martin',
      quoteRole: 'Luong Minh Hieu 公開CVより',
    },
    squadSection: {
      eyebrow: 'Code & Cafe 3名チーム',
      title: '少数精鋭で、速く確実に納品する3名体制',
      subtitle:
        '大手にありがちな管理オーバーヘッドを省き、バックエンド・フロントエンド・インフラを並列推進。3名全員の公開CVを本サイト上で確認できます。',
      viewProfile: '公開CVを見る',
      liveCvSyncedBadge: '公開CVと連携中',
      squadBuiltBadge: 'Code & Cafe メンバー',
      members: [
        {
          key: 'lead',
          displayName: 'Luong Minh Hieu',
          username: TEAM_USERNAMES.lead,
          initials: 'LH',
          badge: 'テックリード · 創設者',
          roleTitle: 'システム設計・基幹バックエンド・AI・品質統括',
          summary:
            '.NET・Python/FastAPI・React/Next.js・Azure 6年以上のフルスタックリード。要件定義から難所実装、日米チームとの進行管理まで直接担います。',
          strengths: [
            '.NET 8/10・FastAPI・Rust・SQL/PostgreSQL 設計',
            'RJSF 3-Way Merge フォーム & Document AI パイプライン',
            '日本オンショア・米国顧客との直接折衝とリリース管理',
          ],
          defaultSkills: [
            'C# / .NET 10',
            'React & Next.js',
            'Python FastAPI',
            'SQL Server / PostgreSQL',
            'Azure & Docker',
            'Rust Axum',
          ],
          isLead: true,
        },
        {
          key: 'phuoc',
          displayName: 'Ho Thanh Phuoc',
          username: TEAM_USERNAMES.phuoc,
          initials: 'TP',
          badge: 'コアエンジニア',
          roleTitle: '業務ロジック実装・API・システム設計',
          summary:
            'バックエンドの業務処理と堅牢なAPI実装を支える実務メンバー。リードと密に連携し、保守しやすいコード構造と安定したスプリント消化を担います。',
          strengths: [
            '明確な業務ロジックと安定したAPI設計・実装',
            'TypeScript モジュール設計と堅実なシステム構成',
            '相互レビュー・回帰テストによる品質維持',
          ],
          defaultSkills: [
            'TypeScript',
            'Backend & APIs',
            'System Design',
            'Rust',
            'Clean Architecture',
          ],
        },
        {
          key: 'nguyen',
          displayName: 'Nguyen Dac Khoi Nguyen',
          username: TEAM_USERNAMES.nguyen,
          initials: 'KN',
          badge: 'プロダクト・フルスタックエンジニア',
          roleTitle: 'Web UI・フルスタック連携・リリース仕上げ',
          summary:
            '設計仕様を直感的で軽快なWeb画面へ落とし込むメンバー。モダンUI構築、API結合、マルチデバイス検証までスピード感を持って仕上げます。',
          strengths: [
            'レスポンシブで操作性の高いWeb UI/UX実装',
            'フロントエンド〜API間のTypeScript一貫結合',
            '迅速な不具合改修とリリース前ポリッシュ',
          ],
          defaultSkills: [
            'TypeScript',
            'Full-Stack Web',
            'System Design',
            'Product UI',
            'API Integration',
          ],
        },
      ],
      workflowHeading: '3名体制での開発プロセス',
      workflowSteps: [
        {
          step: '01',
          title: '直接ヒアリング & 仕様・見積の明確化',
          detail:
            'テックリード Luong Minh Hieu が直接ご要件を整理し、データ設計・マイルストーン・費用感を明示します。',
          owner: 'Minh Hieu (Lead)',
        },
        {
          step: '02',
          title: '3トラック並列実装 & 毎週の動作デモ',
          detail:
            'API・画面・インフラを並列で進め、毎週末にステージング環境で実機確認いただける状態を維持します。',
          owner: 'Hieu · Phuoc · Nguyen',
        },
        {
          step: '03',
          title: '回帰検証 & Docker一式でのクリーン納品',
          detail:
            'Gitソースコード一式、再現可能なDocker/CI-CD構成、手順書を納品し、本番稼働後の安定化まで伴走します。',
          owner: 'Full Squad Handover',
        },
      ],
    },
    workSection: {
      eyebrow: '本番実績',
      title: '言葉より先に、動いているシステムで証明します',
      subtitle:
        'テックリードのエンタープライズ実績と、いま閲覧している Code & Cafe 本番プラットフォーム。',
      challengeLabel: '課題',
      architectureLabel: '設計アプローチ',
      outcomeLabel: '成果',
      readArticleLabel: '設計記事を読む',
      caseStudies: [
        {
          id: 'cs-hdp',
          eyebrow: 'Flagship · Document AI',
          title: 'H-DP — 文書デジタル化 & AIアーカイブ基盤',
          subtitle:
            '文書取込・AIメタデータ抽出・根拠付きレビュー画面・高速検索アーカイブを一貫構築。',
          period: '2026年8月 – 現在',
          role: 'Full-stack Engineer · Hypertek',
          challenge:
            '非同期AI抽出がオペレーターの手動修正を上書き・消去してしまうデータ競合問題。',
          architecture:
            '根拠スパン付き RJSF React フォーム、3-Way Merge、expected-revision 検証付き .NET 10 API、Python/FastAPI、RabbitMQ、OpenSearch。',
          outcome:
            '非同期再抽出でも手動編集を100%保全。自動回帰テストとDocker再現デモまで整備。',
          metrics: [
            { value: '3-Way', label: 'マージエンジン' },
            { value: '.NET 10', label: 'モジュラーAPI' },
            { value: '100%', label: '手動編集保全' },
          ],
          techStack: [
            'C#',
            '.NET 10',
            'React',
            'TypeScript',
            'Python FastAPI',
            'PostgreSQL',
            'RabbitMQ',
            'OpenSearch',
            'Docker',
          ],
        },
        {
          id: 'cs-ipms',
          eyebrow: 'Flagship · LegalTech & Applied ML',
          title: 'IPMS — 知的財産管理 & リスク判定システム',
          subtitle:
            '厳密な権限管理、React Flow 関連図、GPU不要のリスク推奨エンジンを搭載。',
          period: '2026年4月 – 2026年7月',
          role: 'Software Engineer · Hypertek',
          challenge:
            '大量Excel取込の安全性確保と、高価なGPUなしで説明可能なブランドリスク判定を両立する必要があった。',
          architecture:
            '事前検証型Excelジョブ、PostgreSQL pg_trgm、CPU NumPy 5指標ロジスティック推論＋決定論フォールバック、追記専用監査履歴。',
          outcome:
            '標準CPU AKSポッド上で安定稼働し、監査要件とコスト効率を両立。',
          metrics: [
            { value: '5指標', label: 'リスクモデル' },
            { value: 'CPU NumPy', label: 'GPU不要推論' },
            { value: '追記専用', label: '監査ログ' },
          ],
          techStack: [
            'Python',
            'FastAPI',
            'NumPy',
            'Next.js',
            'React Flow',
            'PostgreSQL',
            'AKS',
            'GitLab CI',
          ],
        },
        {
          id: 'cs-us-jp',
          eyebrow: '5年以上 · 日米エンタープライズ',
          title: '日本レガシー保険刷新・米国医療 & 不動産公証基盤',
          subtitle:
            'FPT Software にて日米クライアントの業務刷新・クラウド移行を長期担当。',
          period: '2021年4月 – 2026年6月',
          role: 'Software Engineer · FPT Software',
          challenge:
            'Microsoft Access などのレガシー資産や高負荷業務を無停止でモダンWeb/Azure環境へ移行。',
          architecture:
            '.NET 8 / .NET MVC、SQL Server ストアド最適化、Azure Data Factory、Isolated Azure Functions、AWS→Azure 移行。',
          outcome:
            '米国不動産公証3.5年運用、日本オンショアとの円滑なリリース連携を実現。',
          metrics: [
            { value: '3.5年', label: '米国不動産本番' },
            { value: 'AWS → Azure', label: 'クラウド移行' },
            { value: '日本連携', label: 'オンショア協業' },
          ],
          techStack: [
            '.NET 8',
            '.NET MVC',
            'SQL Server',
            'Azure Data Factory',
            'Azure Functions',
            'Vue.js',
            'Angular',
          ],
        },
        {
          id: 'cs-cnc',
          eyebrow: 'Live Proof · 本サイト自体',
          title: 'Code & Cafe — 技術ブログ・リアルタイムチャット & CV Studio',
          subtitle:
            '本サイト自身が私たちのコード品質・応答速度・セキュリティ設計の稼働デモです。',
          period: '2026年 – 本番稼働中',
          role: 'Code & Cafe Squad',
          challenge:
            '省リソースVPS上でSEO対応SSR、JSONB CVビルダー、SSEリアルタイムチャット・コメント・通知、SSO認証を高速稼働。',
          architecture:
            'Rust + Axum API、Next.js 14 App Router（SSRインライン設定注入 window.__CNC_RUNTIME_CONFIG__・描画ブロックなし）、Server-Sent Events (SSE) によるリアルタイムチャット・コメント・通知、内部ネットワーク限定 PostgreSQL 18、Rauthy OIDC + PKCE S256。',
          outcome:
            '5層の本番セキュリティ（非rootコンテナ、パラメータSQL、HTMLサニタイズ、厳格CORS、fail-fast起動）を標準装備。',
          metrics: [
            { value: 'Rust Axum', label: '単一バイナリ' },
            { value: '5層防御', label: '本番セキュリティ' },
            { value: 'OIDC PKCE', label: 'Rauthy SSO' },
          ],
          techStack: [
            'Rust',
            'Axum',
            'Next.js 14',
            'TypeScript',
            'PostgreSQL 18',
            'Rauthy SSO',
            'Docker',
            'SSE',
          ],
        },
      ],
    },
    servicesSection: {
      eyebrow: '受託開発メニュー',
      title: '私たちが最も力を発揮できる4領域',
      subtitle:
        '何でも屋ではなく、本番実績で裏付けられた4分野に特化して受託します。',
      selectForBrief: 'この領域をブリーフに反映',
      services: [
        {
          id: 'enterprise_erp',
          tag: 'リード最得意領域',
          title: '業務Webシステム・ERP・管理ポータル',
          pitch:
            '複雑な承認フロー、大量Excel事前検証取込、モジュール別権限制御を備えた基幹Webシステム。',
          deliverables: [
            '.NET 8/10 または Python FastAPI による堅牢な業務API',
            'React/Next.js の高速業務画面と監査ログ設計',
            'SQL Server / PostgreSQL 性能チューニング',
          ],
          stack: ['.NET 10', 'React / Next.js', 'SQL Server', 'PostgreSQL'],
        },
        {
          id: 'document_ai',
          tag: '実務向けAI導入',
          title: '文書デジタル化・Document AI・人手確認UI',
          pitch:
            '根拠スパン付きAI抽出と、手動修正を壊さない3-Way Mergeレビュー画面、省コストCPU推論。',
          deliverables: [
            'Python/FastAPI 根拠付き抽出パイプライン',
            'RJSF 3-Way Merge レビュー画面と自動回帰テスト',
            'RabbitMQ 非同期処理・OpenSearch 全文検索基盤',
          ],
          stack: [
            'Python FastAPI',
            '.NET 10',
            'RJSF 3-Way Merge',
            'OpenSearch',
          ],
        },
        {
          id: 'cloud_modernization',
          tag: '刷新・性能改善',
          title: 'レガシー刷新 & Azure / Docker クラウド移行',
          pitch:
            'Microsoft Access や旧 .NET Framework、ボトルネック化したSQLシステムを安全に現代化。',
          deliverables: [
            '既存業務ロジック解析と無事故マイグレーション',
            'Azure Functions / Data Factory / SQL チューニング',
            '再現可能なDocker化・CI/CD構築と運用手順書',
          ],
          stack: ['Azure', 'Azure Functions', 'Data Factory', 'Docker / AKS'],
        },
        {
          id: 'product_mvp',
          tag: '3名フル体制',
          title: '新規プロダクト / SaaS MVP の短期立ち上げ',
          pitch:
            '3名全員で4〜8週間でMVPを本番公開。SEO・認証・リアルタイム機能まで一括構築。',
          deliverables: [
            'Light/Dark・モバイル対応の Next.js 14 Webアプリ',
            'Rust Axum / .NET による高速API & OIDC SSO',
            '本番デプロイ一式と100%ソースコード納品',
          ],
          stack: ['Next.js 14', 'TypeScript', 'Rust / .NET', 'PostgreSQL'],
        },
      ],
      modelsHeading: '契約・協業形態',
      models: [
        {
          id: 'fixed-sprint',
          name: '固定スコープ・スプリント',
          tag: '予算・納期明確',
          fitFor: '要件が定まっており3〜8週間で動く成果物が必要な案件に最適。',
          highlights: [
            '着工前に技術仕様と検収条件を明文化',
            'ステージング動作デモに連動したマイルストーン精算',
            'Gitソース一式・Docker構成・リリース後安定化サポート',
          ],
        },
        {
          id: 'dedicated-pod',
          name: '専属3名ラボ型 (Dedicated Pod)',
          tag: '継続開発におすすめ',
          fitFor: '自社開発チームの延長として継続的に機能追加したい企業向け。',
          highlights: [
            'リードが設計統括し、3名で毎週リリースサイクルを回す',
            'Slack/Teams で直接やり取りしPR単位で進捗を可視化',
            '採用コスト不要で初週から稼働可能',
          ],
        },
        {
          id: 'lead-audit',
          name: '設計監査 & ボトルネック改善',
          tag: '1〜2週間スポット',
          fitFor:
            '既存システムの遅延・障害・技術負債を短期間で診断したい場合。',
          highlights: [
            'リードがコード・SQL・API・セキュリティを直接診断',
            '優先度付き改善計画と最重要ボトルネックの修正実装',
            '必要に応じてそのまま3名体制での改修へ移行可能',
          ],
        },
      ],
    },
    briefSection: {
      eyebrow: 'インタラクティブ要件ビルダー',
      title: '30秒で開発ブリーフを自動生成',
      subtitle:
        '左の条件を選ぶだけで、推奨スタック・3名の役割分担・概算ロードマップを即座に生成。コピーしてそのままリードへ送れます。',
      categoryLabel: '1. 開発カテゴリ',
      squadLabel: '2. 希望体制',
      timelineLabel: '3. スケジュール感',
      marketLabel: '4. 拠点・言語',
      noteLabel: '5. 補足メモ（任意）',
      notePlaceholder:
        '例：社員80名向けの社内ポータル刷新、Excel一括取込と3段階承認が必要...',
      categories: {
        enterprise_erp: {
          label: '業務Web / ERP',
          hint: '.NET / FastAPI · 権限 & フォーム',
        },
        document_ai: {
          label: 'Document AI・自動化',
          hint: '根拠付き抽出 · 3-Way Merge',
        },
        cloud_modernization: {
          label: 'レガシー刷新 / Azure',
          hint: 'Access/.NET移行 · SQL最適化',
        },
        product_mvp: {
          label: 'プロダクト / SaaS MVP',
          hint: 'Next.js · Rust/.NET · 短期公開',
        },
      },
      squads: {
        lead_advisory: {
          label: 'テックリード監査・設計支援',
          hint: 'Luong Minh Hieu が直接設計レビュー・課題解消',
        },
        duo_pod: {
          label: 'リード + エンジニア1名 (2名)',
          hint: '機能追加・特定モジュール改修に最適',
        },
        full_trio: {
          label: 'フル体制 3名（推奨）',
          hint: 'Hieu · Phuoc · Nguyen が並列で一気通貫開発',
        },
      },
      timelines: {
        sprint_2_4w: '短期スプリント (2〜4週間)',
        release_1_3m: '本番リリース (1〜3ヶ月)',
        long_term: '継続ラボ型パートナー',
      },
      markets: {
        vn: 'ベトナム (GMT+7 · ベトナム語)',
        jp: '日本 (JST · オンショア連携)',
        us_global: '米国・グローバル (英語)',
      },
      blueprintTitle: '自動生成ブループリント',
      stackHeading: '推奨技術スタック',
      allocationHeading: '担当アサイン案',
      roadmapHeading: '納品ステップ案',
      noteHeading: '補足メモ',
      copyBrief: '案件ブリーフをコピー',
      copiedBrief: 'コピーしました！',
      copyFailed:
        'クリップボードへの書き込みが制限されています。リードのCVからご連絡ください。',
      contactLeadCta: 'リードCV・連絡先を見る (@minhhieudn98)',
      openMessengerCta: 'Messenger で直接連絡',
      signInMessengerCta: 'ログインしてメッセージ送信',
      privacyNote:
        'テックリードの直接連絡先は常に最新かつ安全に保つため、公開CV (/minhhieudn98) 上で一元管理しています。',
    },
    memberBar: {
      title: 'あなたの Code & Cafe アカウント',
      userIdLabel: 'User ID',
      publicCvLabel: '公開CV',
      cvStudioCta: 'CV Studio を開く',
      myCvCta: '自分のCVを見る',
      backBlogCta: 'ブログ一覧へ戻る',
    },
  },
};

const BRIEF_STACK_MAP: Record<ProjectCategoryId, string[]> = {
  enterprise_erp: [
    'C# / .NET 10',
    'EF Core',
    'React / Next.js',
    'TypeScript',
    'SQL Server / PostgreSQL',
    'Docker CI/CD',
  ],
  document_ai: [
    'Python FastAPI',
    '.NET 10 API Core',
    'React + JSON Schema / RJSF',
    '3-Way Merge Engine',
    'RabbitMQ + OpenSearch',
    'PostgreSQL + Docker',
  ],
  cloud_modernization: [
    '.NET 8 / 10 Migration',
    'Microsoft Azure',
    'Azure Functions (Isolated)',
    'Azure Data Factory',
    'SQL Server Tuning',
    'AKS / GitLab CI',
  ],
  product_mvp: [
    'Next.js 14 App Router',
    'TypeScript + Tailwind',
    'Rust Axum / .NET API',
    'PostgreSQL 18 (JSONB)',
    'OIDC PKCE SSO',
    'Docker Standalone',
  ],
};

function normalizeBriefOrigin(origin?: string): string {
  const trimmed = (origin || '').trim().replace(/\/+$/, '');
  if (!trimmed) return DEFAULT_SITE_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    // Fall back to default site URL
  }
  return DEFAULT_SITE_URL;
}

export function generateOutsourceBrief(
  config: IBriefConfig,
  locale: AboutLocale,
  siteOrigin?: string,
): IGeneratedBrief {
  const copy = ABOUT_COPY[locale].briefSection;
  const categoryMeta = copy.categories[config.category];
  const squadMeta = copy.squads[config.squad];
  const timelineLabel = copy.timelines[config.timeline];
  const marketLabel = copy.markets[config.market];
  const recommendedStack = BRIEF_STACK_MAP[config.category];

  const isVi = locale === 'vi';
  const isJa = locale === 'ja';

  const leadAllocation = {
    name: isVi ? 'Lương Minh Hiếu' : 'Luong Minh Hieu',
    username: TEAM_USERNAMES.lead,
    role: 'Technical Lead',
    focus: isVi
      ? 'Chốt kiến trúc, thiết kế DB/API lõi, review toàn bộ PR và làm đầu mối kỹ thuật trực tiếp.'
      : isJa
        ? '要件整理・DB/APIアーキテクチャ設計・全PR品質レビュー・顧客窓口を統括。'
        : 'Owns technical discovery, core schema/API architecture, PR review & direct client delivery.',
  };

  const phuocAllocation = {
    name: isVi ? 'Hồ Thanh Phước' : 'Ho Thanh Phuoc',
    username: TEAM_USERNAMES.phuoc,
    role: 'Core Software Engineer',
    focus: isVi
      ? 'Triển khai module nghiệp vụ backend, API endpoints, luồng dữ liệu và test hồi quy.'
      : isJa
        ? '業務バックエンド・APIエンドポイント・データ処理および回帰テストを担当。'
        : 'Implements backend business modules, resilient APIs, data flows & regression tests.',
  };

  const nguyenAllocation = {
    name: isVi ? 'Nguyễn Đắc Khôi Nguyên' : 'Nguyen Dac Khoi Nguyen',
    username: TEAM_USERNAMES.nguyen,
    role: 'Product & Full-Stack Engineer',
    focus: isVi
      ? 'Xây giao diện sản phẩm responsive, kết nối API full-stack, tối ưu trải nghiệm và đánh bóng bản release.'
      : isJa
        ? 'Web UI構築・API結合・マルチデバイス最適化およびリリース仕上げを担当。'
        : 'Builds responsive product UI, full-stack API integration & release readiness polish.',
  };

  const allocations =
    config.squad === 'lead_advisory'
      ? [leadAllocation]
      : config.squad === 'duo_pod'
        ? [leadAllocation, phuocAllocation]
        : [leadAllocation, phuocAllocation, nguyenAllocation];

  const milestones = isVi
    ? [
        {
          phase: 'Tuần 1 · Discovery & Architecture',
          deliverable:
            'Chốt đặc tả nghiệp vụ, sơ đồ CSDL/API, kế hoạch bảo mật & bộ khung repo Docker.',
        },
        {
          phase:
            config.timeline === 'sprint_2_4w'
              ? 'Tuần 2–3 · Core Build & Staging Demo'
              : 'Sprint 2–N · Iterative Delivery',
          deliverable:
            'Code song song Backend + Frontend, demo bản chạy thật mỗi cuối tuần để chốt chỉnh sửa sớm.',
        },
        {
          phase: 'Bàn giao · QA, Docker & Handover',
          deliverable:
            'Test hồi quy, tối ưu hiệu năng, đóng gói CI/CD & chuyển giao 100% mã nguồn + tài liệu.',
        },
      ]
    : isJa
      ? [
          {
            phase: 'Week 1 · 要件整理 & 設計確定',
            deliverable:
              '仕様確定、DB/API設計、セキュリティ要件、Dockerリポジトリ初期構築。',
          },
          {
            phase:
              config.timeline === 'sprint_2_4w'
                ? 'Week 2–3 · コア実装 & 実機デモ'
                : 'Sprint 2–N · 週次インクリメンタル納品',
            deliverable:
              'バックエンド・フロントエンド並列開発、毎週末ステージング確認。',
          },
          {
            phase: '納品 · 結合検証 & 引き継ぎ',
            deliverable:
              '回帰検証、性能確認、CI/CD整備およびソースコード・手順書一式の納品。',
          },
        ]
      : [
          {
            phase: 'Week 1 · Discovery & Spec',
            deliverable:
              'Concrete scope spec, database/API contracts, security checklist & Docker repo bootstrap.',
          },
          {
            phase:
              config.timeline === 'sprint_2_4w'
                ? 'Weeks 2–3 · Core Build & Live Demo'
                : 'Sprints 2–N · Weekly Staging Releases',
            deliverable:
              'Parallel backend + frontend execution with clickable staging builds every Friday.',
          },
          {
            phase: 'Handover · QA, CI/CD & Launch',
            deliverable:
              'Regression verification, performance check, reproducible Docker deployment & full Git ownership.',
          },
        ];

  const title = `${categoryMeta.label} — ${squadMeta.label}`;
  const summary = isVi
    ? `Đề xuất cho bài toán ${categoryMeta.label} theo nhịp "${timelineLabel}", làm việc theo múi giờ ${marketLabel}.`
    : isJa
      ? `${categoryMeta.label} 向け構成案（${timelineLabel}・${marketLabel}）。`
      : `Tailored delivery setup for ${categoryMeta.label} on a ${timelineLabel} cadence (${marketLabel}).`;

  const cleanNote = config.note.trim();
  const resolvedOrigin = normalizeBriefOrigin(siteOrigin);

  const teamList = allocations
    .map((a) => `${a.name} @${a.username}`)
    .join(', ');

  const copyLines = isVi
    ? [
        `# Code & Cafe — Brief Dự Án Outsource`,
        `- Loại dự án: ${categoryMeta.label}`,
        `- Đội hình: ${squadMeta.label} (${teamList})`,
        `- Nhịp triển khai: ${timelineLabel}`,
        `- Múi giờ / Thị trường: ${marketLabel}`,
        `- Công nghệ đề xuất: ${recommendedStack.join(', ')}`,
        ...(cleanNote ? [`- Ghi chú bài toán: ${cleanNote}`] : []),
        `- Tham khảo: ${resolvedOrigin}/about | CV Tech Lead: ${resolvedOrigin}/${TEAM_USERNAMES.lead}`,
      ]
    : isJa
      ? [
          `# Code & Cafe — 受託開発プロジェクトブリーフ`,
          `- 開発カテゴリ: ${categoryMeta.label}`,
          `- 希望体制: ${squadMeta.label} (${teamList})`,
          `- スケジュール感: ${timelineLabel}`,
          `- 拠点・言語: ${marketLabel}`,
          `- 推奨スタック: ${recommendedStack.join(', ')}`,
          ...(cleanNote ? [`- 補足メモ: ${cleanNote}`] : []),
          `- 参照: ${resolvedOrigin}/about | リードCV: ${resolvedOrigin}/${TEAM_USERNAMES.lead}`,
        ]
      : [
          `# Code & Cafe — Outsource Project Brief`,
          `- Project Type: ${categoryMeta.label}`,
          `- Squad Setup: ${squadMeta.label} (${teamList})`,
          `- Timeline: ${timelineLabel}`,
          `- Market / Timezone: ${marketLabel}`,
          `- Recommended Stack: ${recommendedStack.join(', ')}`,
          ...(cleanNote ? [`- Project Notes: ${cleanNote}`] : []),
          `- Reference: ${resolvedOrigin}/about | Lead CV: ${resolvedOrigin}/${TEAM_USERNAMES.lead}`,
        ];

  return {
    title,
    summary,
    recommendedStack,
    allocations,
    milestones,
    copyText: copyLines.join('\n'),
  };
}
