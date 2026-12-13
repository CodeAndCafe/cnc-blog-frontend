import { DEFAULT_SITE_URL } from '@/lib/seo/site';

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

export type StackLayerId =
  | 'clients'
  | 'realtime'
  | 'rust-core'
  | 'security'
  | 'data-runtime';

export type BriefTrackId =
  | 'web_product'
  | 'realtime_platform'
  | 'mobile_app'
  | 'arch_review';

export type BriefTimelineId = 'sprint_2w' | 'mvp_4_6w' | 'ongoing';

export type BriefSquadId = 'full_trio' | 'ui_fullstack' | 'core_fullstack';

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

export interface ITeamMemberProfile {
  key: TeamMemberKey;
  username: string;
  fullName: string;
  shortName: string;
  accentHexDark: string;
  accentHexLight: string;
  roleBadge: string;
  roleTitle: string;
  summary: string;
  codeAndCafeFocus: string;
  skills: string[];
  labId: TeamMemberKey;
  labShortLabel: string;
  cvUrl: string;
}

export interface IArchitectureLayer {
  id: StackLayerId;
  index: number;
  code: string;
  title: string;
  subtitle: string;
  protocol: string;
  stackTags: string[];
  decision: string;
  contributors: TeamMemberKey[];
  livePath: string;
  liveLabel: string;
}

export interface IGeneratedBrief {
  trackLabel: string;
  timelineLabel: string;
  squadLabel: string;
  stack: string[];
  allocations: Array<{
    memberKey: TeamMemberKey;
    name: string;
    role: string;
    focus: string;
  }>;
  phases: string[];
  copyText: string;
}

export interface IAboutCopy {
  nav: {
    ariaLabel: string;
    localeGroupAriaLabel: string;
    items: {
      stage: string;
      labs: string;
      architecture: string;
      team: string;
    };
    memberLinks: {
      cvStudio: string;
      myCv: string;
      backBlog: string;
    };
  };
  hero: {
    kicker: string;
    title: string;
    subtitle: string;
    primaryCta: string;
    secondaryCta: string;
    interactionHint: string;
    memberNodeLabels: Record<TeamMemberKey, string>;
    coreNodeLabel: string;
    modeLabels: {
      solid: string;
      wireframe: string;
      points: string;
    };
    controls: {
      zoomIn: string;
      zoomOut: string;
      resetCamera: string;
      openLab: string;
      inspectArchitecture: string;
    };
    telemetryLabels: {
      fps: string;
      frameMs: string;
      tris: string;
      drawCalls: string;
      camera: string;
      renderer: string;
    };
  };
  labs: {
    kicker: string;
    title: string;
    subtitle: string;
    tabLabels: Record<TeamMemberKey, string>;
    tabSubtitles: Record<TeamMemberKey, string>;
    phuoc: {
      title: string;
      subtitle: string;
      stiffnessLabel: string;
      dampingLabel: string;
      massLabel: string;
      tiltLabel: string;
      blurLabel: string;
      alphaLabel: string;
      surfaceToggleLabel: string;
      lightSurfaceLabel: string;
      darkSurfaceLabel: string;
      presetsLabel: string;
      presets: {
        tactile: string;
        snappy: string;
        elastic: string;
        crisp: string;
      };
      metrics: {
        dampingRatio: string;
        overshoot: string;
        settlingTime: string;
        contrastRatio: string;
      };
      preview: {
        cardTitle: string;
        cardMeta: string;
        dragHint: string;
        buttonLabel: string;
        toggleLabel: string;
        segments: [string, string, string];
        curveTitle: string;
      };
    };
    nguyen: {
      title: string;
      subtitle: string;
      loadLabel: string;
      workersLabel: string;
      poolLabel: string;
      cacheHitLabel: string;
      policyLabel: string;
      policies: {
        semaphore: string;
        dropTail: string;
        adaptiveShed: string;
      };
      presetsLabel: string;
      presets: {
        blogRead: string;
        sseFanout: string;
        chatBurst: string;
        coldCache: string;
      };
      burstButtonLabel: string;
      resetButtonLabel: string;
      pauseLabel: string;
      resumeLabel: string;
      metrics: {
        throughput: string;
        p50: string;
        p95: string;
        p99: string;
        queueDepth: string;
        poolUtil: string;
        shedRate: string;
      };
      pipelineStages: {
        router: string;
        cache: string;
        workers: string;
        pgPool: string;
        egress: string;
      };
    };
    hieu: {
      title: string;
      subtitle: string;
      pingButtonLabel: string;
      pingingLabel: string;
      autoPollLabel: string;
      flowsLabel: string;
      flows: {
        ssrBlog: { label: string; summary: string; hops: string[] };
        sseMessenger: { label: string; summary: string; hops: string[] };
        oidcPkce: { label: string; summary: string; hops: string[] };
        lynxAndroid: { label: string; summary: string; hops: string[] };
      };
      endpoints: {
        webHealthLabel: string;
        apiHealthLabel: string;
      };
      statusLabels: {
        idle: string;
        checking: string;
        healthy: string;
        degraded: string;
        offline: string;
      };
      metrics: {
        rtt: string;
        minP50Max: string;
        httpStatus: string;
        uptime: string;
        payloadToggle: string;
        emptyProbeHint: string;
      };
    };
  };
  architecture: {
    kicker: string;
    title: string;
    subtitle: string;
    explodeLabel: string;
    interactionHint: string;
    presets: {
      isometric: string;
      side: string;
      top: string;
      reset: string;
    };
    inspector: {
      protocolLabel: string;
      stackLabel: string;
      decisionLabel: string;
      contributorsLabel: string;
      openLiveLabel: string;
      layerSelectAriaLabel: string;
    };
    layers: IArchitectureLayer[];
  };
  team: {
    kicker: string;
    title: string;
    subtitle: string;
    openCvLabel: string;
    openLabLabel: string;
    focusLabel: string;
    liveCvBadge: string;
    githubLabel: string;
    linkedinLabel: string;
    websiteLabel: string;
    members: ITeamMemberProfile[];
  };
  brief: {
    kicker: string;
    title: string;
    subtitle: string;
    trackLabel: string;
    timelineLabel: string;
    squadLabel: string;
    noteLabel: string;
    notePlaceholder: string;
    tracks: Record<BriefTrackId, { label: string; hint: string }>;
    timelines: Record<BriefTimelineId, string>;
    squads: Record<BriefSquadId, { label: string; hint: string }>;
    previewTitle: string;
    stackLabel: string;
    allocationLabel: string;
    phasesLabel: string;
    copyCta: string;
    copiedCta: string;
    copyFailedCta: string;
    messengerCta: string;
    signInMessengerCta: string;
    cvLinksHeading: string;
    privacyNote: string;
  };
}

export const ABOUT_METADATA: Record<
  AboutLocale,
  { title: string; description: string; keywords: string[] }
> = {
  vi: {
    title: 'Nhóm kỹ sư Code & Cafe - Rust, .NET, React & Mobile',
    description:
      'Ba kỹ sư sáng lập Code & Cafe: Hồ Thanh Phước (UI/UX Frontend), Nguyễn Đắc Khôi Nguyên (Rust Core) và Lương Minh Hiếu (Full-Stack & Tech Lead).',
    keywords: [
      'Code & Cafe',
      'nhóm kỹ sư phần mềm Việt Nam',
      'Hồ Thanh Phước',
      'Nguyễn Đắc Khôi Nguyên',
      'Lương Minh Hiếu',
      'lập trình Rust',
      'Rust Axum',
      'lập trình .NET',
      'TanStack Start',
      'PostgreSQL 18',
      'ReactLynx',
      'UI/UX Frontend',
    ],
  },
  en: {
    title: 'Code & Cafe Engineering Team - Rust, .NET & Full-Stack',
    description:
      'Meet the three engineers behind Code & Cafe: Ho Thanh Phuoc (UI/UX Frontend), Nguyen Dac Khoi Nguyen (Rust Core), and Luong Minh Hieu (Full-Stack Lead).',
    keywords: [
      'Code & Cafe',
      'software engineering team Vietnam',
      'Ho Thanh Phuoc',
      'Nguyen Dac Khoi Nguyen',
      'Luong Minh Hieu',
      'Rust Axum',
      '.NET',
      'TanStack Start',
      'PostgreSQL 18',
      'ReactLynx',
      'WebGL2',
    ],
  },
  ja: {
    title: 'Code & Cafe 開発チーム - Rust・.NET・フルスタック',
    description:
      'Code & Cafe を構築するエンジニア3名（Ho Thanh Phuoc、Nguyen Dac Khoi Nguyen、Luong Minh Hieu）と5層アーキテクチャ、技術ラボを紹介します。',
    keywords: [
      'Code & Cafe',
      'ベトナム開発チーム',
      'Ho Thanh Phuoc',
      'Nguyen Dac Khoi Nguyen',
      'Luong Minh Hieu',
      'Rust Axum',
      '.NET',
      'TanStack Start',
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

/* ============================================================================
 * Balanced 3-Engineer Team Copy & Code & Cafe 5-Layer Architecture
 * ========================================================================== */

const MEMBER_ACCENTS: Record<TeamMemberKey, { light: string; dark: string }> = {
  phuoc: { light: '#6941c6', dark: '#b692f6' },
  nguyen: { light: '#026aa2', dark: '#38bdf8' },
  hieu: { light: '#b82d08', dark: '#fb923c' },
};

const ABOUT_COPY: Record<AboutLocale, IAboutCopy> = {
  vi: {
    nav: {
      ariaLabel: 'Điều hướng trang giới thiệu',
      localeGroupAriaLabel: 'Chọn ngôn ngữ',
      items: {
        stage: 'Mô hình 3D',
        labs: 'Phòng thử',
        architecture: 'Code & Cafe',
        team: 'Nhóm & phạm vi',
      },
      memberLinks: {
        cvStudio: 'CV Studio',
        myCv: 'CV cá nhân',
        backBlog: 'Về trang blog',
      },
    },
    hero: {
      kicker: 'Code & Cafe · 3 kỹ sư',
      title: 'Ba kỹ sư trực tiếp xây dựng Code\u00A0&\u00A0Cafe',
      subtitle:
        'Hồ Thanh Phước phụ trách UI/UX và Frontend, Nguyễn Đắc Khôi Nguyên lo tầng lõi Rust cùng dữ liệu, Lương Minh Hiếu nối full-stack và quy trình phát hành. Xoay mô hình 3D bên dưới hoặc mở thẳng phòng thử để xem cách nhóm viết code thật.',
      primaryCta: 'Mở phòng thử kỹ thuật',
      secondaryCta: 'Xem kiến trúc 5 tầng',
      interactionHint:
        'Kéo để xoay 360°, bấm vào từng kỹ sư để nhảy sang lab tương ứng',
      memberNodeLabels: {
        phuoc: 'Phước · UI/UX',
        nguyen: 'Nguyên · Core',
        hieu: 'Hiếu · Full-Stack',
      },
      coreNodeLabel: 'Lõi Code & Cafe',
      modeLabels: {
        solid: 'Khối PBR',
        wireframe: 'Khung CAD',
        points: 'Đám mây điểm',
      },
      controls: {
        zoomIn: 'Phóng to',
        zoomOut: 'Thu nhỏ',
        resetCamera: 'Đặt lại góc nhìn',
        openLab: 'Mở lab',
        inspectArchitecture: 'Xem 5 tầng',
      },
      telemetryLabels: {
        fps: 'FPS',
        frameMs: 'Khung hình',
        tris: 'Tam giác',
        drawCalls: 'Draw call',
        camera: 'Góc máy',
        renderer: 'Bộ dựng',
      },
    },
    labs: {
      kicker: 'Phòng thử kỹ thuật',
      title: 'Thử trực tiếp ba mảng kỹ thuật chính',
      subtitle:
        'Mỗi tab gắn với chuyên môn của từng người trong nhóm. Chỉnh thông số để thấy phản hồi tính toán trực tiếp trên trình duyệt.',
      tabLabels: {
        phuoc: 'Phước · Spring & kính quang học',
        nguyen: 'Nguyên · Hàng đợi Rust/Tokio',
        hieu: 'Hiếu · Kiểm tra stack sống',
      },
      tabSubtitles: {
        phuoc: 'UI/UX & Frontend',
        nguyen: 'Core & Systems',
        hieu: 'Full-Stack & Tech Lead',
      },
      phuoc: {
        title: 'Mô phỏng lò xo, kính mờ và độ tương phản',
        subtitle:
          'Chỉnh độ cứng, độ cản, góc nghiêng 3D và độ mờ nền trên thẻ giao diện Code & Cafe, theo dõi đường cong dao động và chuẩn WCAG.',
        stiffnessLabel: 'Độ cứng (k)',
        dampingLabel: 'Độ cản (c)',
        massLabel: 'Khối lượng (m)',
        tiltLabel: 'Góc nghiêng 3D',
        blurLabel: 'Độ mờ nền',
        alphaLabel: 'Độ đục bề mặt',
        surfaceToggleLabel: 'Nền thử nghiệm',
        lightSurfaceLabel: 'Nền sáng',
        darkSurfaceLabel: 'Nền tối',
        presetsLabel: 'Mẫu thông số',
        presets: {
          tactile: 'Chắc tay',
          snappy: 'Dứt khoát',
          elastic: 'Đàn hồi',
          crisp: 'Gọn nét',
        },
        metrics: {
          dampingRatio: 'Hệ số cản ζ',
          overshoot: 'Độ vọt lố',
          settlingTime: 'Thời gian ổn định',
          contrastRatio: 'Tương phản WCAG',
        },
        preview: {
          cardTitle: 'Thẻ bài viết Code & Cafe',
          cardMeta: 'TanStack Start · SCSS · Sáng/Tối',
          dragHint: 'Kéo thẻ để thử phản hồi lò xo',
          buttonLabel: 'Thử độ nảy',
          toggleLabel: 'Kính mờ',
          segments: ['Bài viết', 'Phỏng vấn', 'CV'],
          curveTitle: 'Đường cong phản hồi x(t) trong 1.2s',
        },
      },
      nguyen: {
        title: 'Mô phỏng luồng xử lý Rust Axum & Tokio',
        subtitle:
          'Tăng tải req/s, đổi số worker Tokio, kích thước pool PostgreSQL và tỉ lệ trúng cache để quan sát p95, p99 và hàng đợi.',
        loadLabel: 'Tải vào (req/s)',
        workersLabel: 'Worker Tokio',
        poolLabel: 'Pool PostgreSQL',
        cacheHitLabel: 'Tỉ lệ trúng cache',
        policyLabel: 'Chính sách quá tải',
        policies: {
          semaphore: 'Chờ Semaphore',
          dropTail: 'Cắt đuôi 503',
          adaptiveShed: 'Xả tải thích ứng',
        },
        presetsLabel: 'Kịch bản tải',
        presets: {
          blogRead: 'Đọc blog',
          sseFanout: 'Đẩy SSE',
          chatBurst: 'Bùng nổ chat',
          coldCache: 'Cache nguội',
        },
        burstButtonLabel: 'Đẩy đột biến 3x',
        resetButtonLabel: 'Đặt lại',
        pauseLabel: 'Tạm dừng',
        resumeLabel: 'Chạy tiếp',
        metrics: {
          throughput: 'Thông lượng',
          p50: 'p50',
          p95: 'p95',
          p99: 'p99',
          queueDepth: 'Hàng đợi',
          poolUtil: 'Dùng PG pool',
          shedRate: 'Tỉ lệ xả 503',
        },
        pipelineStages: {
          router: 'Axum Router',
          cache: 'Cache nhanh',
          workers: 'Tokio Workers',
          pgPool: 'PG Pool',
          egress: 'Phản hồi 200/503',
        },
      },
      hieu: {
        title: 'Kiểm tra trạng thái thực tế Code & Cafe',
        subtitle:
          'Gửi yêu cầu đo độ trễ thật tới TanStack Start và API Rust Axum đang chạy, đồng thời lần theo đường đi yêu cầu từ client xuống PostgreSQL.',
        pingButtonLabel: 'Đo stack đang chạy',
        pingingLabel: 'Đang đo...',
        autoPollLabel: 'Tự đo mỗi 5s',
        flowsLabel: 'Luồng yêu cầu thực tế',
        flows: {
          ssrBlog: {
            label: 'Blog SSR',
            summary:
              'Trang chủ và bài viết dựng HTML trên TanStack Start rồi lấy dữ liệu từ API Rust.',
            hops: [
              'Trình duyệt',
              'TanStack Start SSR',
              'Rust Axum /api/posts',
              'PostgreSQL 18',
            ],
          },
          sseMessenger: {
            label: 'Messenger SSE',
            summary:
              'Tin nhắn gửi qua REST rồi đẩy tức thời tới mọi tab đang mở bằng kênh broadcast Tokio.',
            hops: [
              'Giao diện chat',
              'POST /api/chat',
              'Tokio SSE Hub',
              'PostgreSQL 18',
            ],
          },
          oidcPkce: {
            label: 'Rauthy OIDC PKCE',
            summary:
              'Đăng nhập qua mã hóa PKCE, đổi token ở backend Rust và cấp cookie HttpOnly.',
            hops: ['Client', 'Rauthy OIDC', 'Axum Callback', 'Cookie HttpOnly'],
          },
          lynxAndroid: {
            label: 'Android ReactLynx',
            summary:
              'App Android biên dịch bằng Rspeedy gọi thẳng REST API Rust dùng chung với bản web.',
            hops: [
              'Android APK',
              'ReactLynx',
              'Rust Axum API',
              'PostgreSQL 18',
            ],
          },
        },
        endpoints: {
          webHealthLabel: 'TanStack Start Web /api/health',
          apiHealthLabel: 'Rust Axum /health',
        },
        statusLabels: {
          idle: 'Chưa đo',
          checking: 'Đang kiểm tra',
          healthy: 'Ổn định',
          degraded: 'Chậm hoặc lỗi một phần',
          offline: 'Mất kết nối',
        },
        metrics: {
          rtt: 'Độ trễ RTT',
          minP50Max: 'Min / p50 / Max',
          httpStatus: 'Mã HTTP',
          uptime: 'Uptime Rust',
          payloadToggle: 'Xem JSON phản hồi',
          emptyProbeHint:
            'Bấm nút đo để gửi yêu cầu thật tới endpoint sức khỏe.',
        },
      },
    },
    architecture: {
      kicker: 'Sản phẩm chung',
      title: 'Kiến trúc 5 tầng của Code & Cafe',
      subtitle:
        'Blog kỹ thuật, Messenger SSE, mục phỏng vấn, CV Studio và app Android ReactLynx chạy chung trên kiến trúc năm tầng. Kéo thanh tách lớp hoặc bấm thẳng vào từng tầng 3D để xem chi tiết.',
      explodeLabel: 'Độ tách tầng',
      interactionHint: 'Kéo để xoay mô hình, bấm từng tấm để xem thông số',
      presets: {
        isometric: 'Góc chéo',
        side: 'Mặt ngang',
        top: 'Từ trên',
        reset: 'Đặt lại',
      },
      inspector: {
        protocolLabel: 'Giao thức',
        stackLabel: 'Công nghệ',
        decisionLabel: 'Lý do chọn',
        contributorsLabel: 'Phụ trách',
        openLiveLabel: 'Mở tính năng thật',
        layerSelectAriaLabel: 'Chọn tầng kiến trúc',
      },
      layers: [
        {
          id: 'clients',
          index: 1,
          code: 'L1',
          title: 'Giao diện web & Android',
          subtitle:
            'TanStack Start SSR và app Android ReactLynx dùng chung ngôn ngữ giao diện.',
          protocol: 'HTTPS · SSR · ReactLynx',
          stackTags: [
            'TanStack Start',
            'React 18',
            'TypeScript',
            'SCSS',
            'ReactLynx',
            'Rspeedy',
          ],
          decision:
            'Dựng SSR cho blog và CV để tải trang đầu nhanh, còn bản Android đóng gói riêng bằng ReactLynx thành APK.',
          contributors: ['phuoc', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'Mở CV Studio',
        },
        {
          id: 'realtime',
          index: 2,
          code: 'L2',
          title: 'Luồng realtime SSE',
          subtitle:
            'Messenger, trạng thái trực tuyến và thanh chat bên phải đồng bộ qua Server-Sent Events.',
          protocol: 'HTTP/1.1 SSE · Tokio Broadcast',
          stackTags: ['Axum SSE', 'Tokio Sync', 'EventSource', 'Redux Toolkit'],
          decision:
            'Chọn SSE để dễ đi qua reverse proxy, tự nối lại phiên và giữ mức dùng RAM gọn trên từng kết nối mở.',
          contributors: ['nguyen', 'phuoc'],
          livePath: '/messenger',
          liveLabel: 'Mở Messenger',
        },
        {
          id: 'rust-core',
          index: 3,
          code: 'L3',
          title: 'API lõi Rust Axum',
          subtitle:
            'Phục vụ bài viết, bình luận, mục phỏng vấn và hồ sơ CV qua router bất đồng bộ.',
          protocol: 'REST JSON · Tokio Multi-Thread',
          stackTags: ['Rust', 'Axum 0.8', 'Tokio', 'Tower HTTP', 'Serde'],
          decision:
            'Chạy binary Rust biên dịch tĩnh với kiểm tra kiểu chặt, giữ độ trễ ổn định và tốn ít tài nguyên trong container.',
          contributors: ['nguyen', 'hieu'],
          livePath: '/interviews',
          liveLabel: 'Xem mục phỏng vấn',
        },
        {
          id: 'security',
          index: 4,
          code: 'L4',
          title: 'Xác thực & bảo mật',
          subtitle:
            'Đăng nhập tập trung qua Rauthy OIDC PKCE, phiên cookie ký và lọc dữ liệu đầu vào.',
          protocol: 'OIDC PKCE · HttpOnly Cookie · JWT',
          stackTags: [
            'Rauthy OIDC',
            'PKCE S256',
            'axum-extra',
            'jsonwebtoken',
            'bcrypt',
          ],
          decision:
            'Tách xác thực sang Rauthy OIDC kèm PKCE, không lưu token phiên trong localStorage để giảm rủi ro XSS.',
          contributors: ['nguyen', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'Mở khu vực CV Studio',
        },
        {
          id: 'data-runtime',
          index: 5,
          code: 'L5',
          title: 'Dữ liệu & vận hành',
          subtitle:
            'PostgreSQL 18 nối qua pool bất đồng bộ và chạy đồng bộ bằng Docker Compose.',
          protocol: 'PostgreSQL 18 · Deadpool · Docker',
          stackTags: [
            'PostgreSQL 18',
            'tokio-postgres',
            'deadpool-postgres',
            'Docker Compose',
            'GitHub CI',
          ],
          decision:
            'Dùng pool kết nối cố định và chỉ mục SQL rõ ràng, đóng gói web cùng backend thành image độc lập để dễ cập nhật.',
          contributors: ['phuoc', 'nguyen', 'hieu'],
          livePath: '/',
          liveLabel: 'Về trang blog',
        },
      ],
    },
    team: {
      kicker: 'Ba thành viên',
      title: 'Ba người, ba mảng phụ trách rõ ràng',
      subtitle:
        'Hồ sơ CV công khai cập nhật thẳng từ CV Studio trên Code & Cafe.',
      openCvLabel: 'Xem CV công khai',
      openLabLabel: 'Mở lab',
      focusLabel: 'Đóng góp tại Code & Cafe',
      liveCvBadge: 'Đồng bộ CV',
      githubLabel: 'GitHub',
      linkedinLabel: 'LinkedIn',
      websiteLabel: 'Website',
      members: [
        {
          key: 'phuoc',
          username: TEAM_USERNAMES.phuoc,
          fullName: 'Hồ Thanh Phước',
          shortName: 'Phước',
          accentHexDark: MEMBER_ACCENTS.phuoc.dark,
          accentHexLight: MEMBER_ACCENTS.phuoc.light,
          roleBadge: 'UI/UX & Frontend',
          roleTitle: 'Thiết kế giao diện & Frontend',
          summary:
            'Phụ trách hệ thống giao diện, chuyển động và bố cục đáp ứng trên web lẫn app Android Code & Cafe. Tập trung vào khả năng đọc rõ, độ tương phản và thao tác gọn trên màn hình nhỏ.',
          codeAndCafeFocus:
            'Thiết kế hệ thống component cho blog, CV Studio và giao diện chat trên TanStack Start lẫn ReactLynx.',
          skills: [
            'UI/UX',
            'Design System',
            'Next.js',
            'React',
            'TypeScript',
            'SCSS',
            'ReactLynx',
          ],
          labId: 'phuoc',
          labShortLabel: 'Lab UI & chuyển động',
          cvUrl: `/${TEAM_USERNAMES.phuoc}`,
        },
        {
          key: 'nguyen',
          username: TEAM_USERNAMES.nguyen,
          fullName: 'Nguyễn Đắc Khôi Nguyên',
          shortName: 'Nguyên',
          accentHexDark: MEMBER_ACCENTS.nguyen.dark,
          accentHexLight: MEMBER_ACCENTS.nguyen.light,
          roleBadge: 'Core & Systems',
          roleTitle: 'Hệ thống lõi & Backend',
          summary:
            'Xây dựng tầng lõi Rust Axum, PostgreSQL 18 và kênh đẩy tin realtime SSE cho Code & Cafe. Chú trọng độ trễ thấp, kiểm soát tải đồng thời và an toàn phiên đăng nhập.',
          codeAndCafeFocus:
            'Phát triển API Rust Axum, pool PostgreSQL, hàng đợi SSE Messenger và luồng Rauthy OIDC PKCE.',
          skills: [
            'Rust',
            'Axum',
            'Tokio',
            'PostgreSQL 18',
            'SSE',
            'OIDC Security',
          ],
          labId: 'nguyen',
          labShortLabel: 'Lab Rust & Tokio',
          cvUrl: `/${TEAM_USERNAMES.nguyen}`,
        },
        {
          key: 'hieu',
          username: TEAM_USERNAMES.hieu,
          fullName: 'Lương Minh Hiếu',
          shortName: 'Hiếu',
          accentHexDark: MEMBER_ACCENTS.hieu.dark,
          accentHexLight: MEMBER_ACCENTS.hieu.light,
          roleBadge: 'Full-Stack & Tech Lead',
          roleTitle: 'Full-Stack & điều phối kỹ thuật',
          summary:
            'Nối mảng web TanStack Start, app Android ReactLynx và API Rust thành luồng chạy thống nhất, giữ nhịp review code, Docker CI/CD và tiến độ bàn giao cùng nhóm.',
          codeAndCafeFocus:
            'Kết nối full-stack cho mục phỏng vấn, CV Studio, đóng gói Docker và quy trình phát hành web lẫn Android.',
          skills: [
            'TypeScript',
            'Next.js',
            'Rust',
            'ReactLynx',
            'Docker',
            'CI/CD',
          ],
          labId: 'hieu',
          labShortLabel: 'Kiểm tra stack sống',
          cvUrl: `/${TEAM_USERNAMES.hieu}`,
        },
      ],
    },
    brief: {
      kicker: 'Trao đổi kỹ thuật',
      title: 'Tạo nhanh bản tóm tắt phạm vi dự án',
      subtitle:
        'Chọn loại sản phẩm, thời gian dự kiến và nhóm phụ trách để xuất bản mô tả ngắn trước khi trao đổi qua Messenger.',
      trackLabel: 'Loại sản phẩm',
      timelineLabel: 'Thời gian dự kiến',
      squadLabel: 'Thành phần nhóm',
      noteLabel: 'Ghi chú ngắn (tùy chọn)',
      notePlaceholder:
        'Ví dụ: cần trang web quản lý nội bộ kèm chat realtime...',
      tracks: {
        web_product: {
          label: 'Sản phẩm web',
          hint: 'TanStack Start, giao diện đáp ứng, SEO và bộ component dùng lại',
        },
        realtime_platform: {
          label: 'Hệ thống realtime & API',
          hint: 'Rust Axum, SSE/WebSocket, PostgreSQL và kiểm soát tải',
        },
        mobile_app: {
          label: 'Ứng dụng di động',
          hint: 'Android ReactLynx nối chung API backend và hệ thống thiết kế',
        },
        arch_review: {
          label: 'Rà soát kiến trúc & hiệu năng',
          hint: 'Đo độ trễ API, tổ chức lại frontend và quy trình Docker CI/CD',
        },
      },
      timelines: {
        sprint_2w: 'Sprint 2 tuần',
        mvp_4_6w: 'Bản MVP 4-6 tuần',
        ongoing: 'Phát triển theo tháng',
      },
      squads: {
        full_trio: {
          label: 'Cả 3 kỹ sư',
          hint: 'Phước (UI/UX), Nguyên (Core Rust) và Hiếu (Full-Stack)',
        },
        ui_fullstack: {
          label: 'UI/UX + Full-Stack',
          hint: 'Phước phụ trách giao diện, Hiếu nối API và phát hành',
        },
        core_fullstack: {
          label: 'Core Backend + Full-Stack',
          hint: 'Nguyên xây tầng lõi, Hiếu ghép giao diện và CI/CD',
        },
      },
      previewTitle: 'Bản tóm tắt phạm vi',
      stackLabel: 'Stack đề xuất',
      allocationLabel: 'Phân công nhóm',
      phasesLabel: 'Mốc công việc',
      copyCta: 'Chép bản tóm tắt',
      copiedCta: 'Đã chép',
      copyFailedCta: 'Chép thủ công từ khung trên',
      messengerCta: 'Mở Messenger Code & Cafe',
      signInMessengerCta: 'Đăng nhập để nhắn qua Messenger',
      cvLinksHeading: 'Xem CV công khai của từng kỹ sư',
      privacyNote:
        'Thông tin liên hệ cá nhân không hiển thị tại đây. Xem trực tiếp trên từng trang CV công khai hoặc nhắn qua Messenger.',
    },
  },

  en: {
    nav: {
      ariaLabel: 'About page navigation',
      localeGroupAriaLabel: 'Select language',
      items: {
        stage: '3D Stage',
        labs: 'Tech Labs',
        architecture: 'Code & Cafe',
        team: 'Team & Scope',
      },
      memberLinks: {
        cvStudio: 'CV Studio',
        myCv: 'My CV',
        backBlog: 'Back to blog',
      },
    },
    hero: {
      kicker: 'Code & Cafe · 3 Engineers',
      title: 'Three engineers building Code\u00A0&\u00A0Cafe together',
      subtitle:
        'Ho Thanh Phuoc owns UI/UX and Frontend, Nguyen Dac Khoi Nguyen runs the Rust core and data layer, and Luong Minh Hieu ties together full-stack delivery and CI/CD. Drag the 3D model or open each lab to test how we build.',
      primaryCta: 'Open tech labs',
      secondaryCta: 'Inspect 5-layer stack',
      interactionHint:
        'Drag to orbit 360°, click any engineer node to jump into their lab',
      memberNodeLabels: {
        phuoc: 'Phuoc · UI/UX',
        nguyen: 'Nguyen · Core',
        hieu: 'Hieu · Full-Stack',
      },
      coreNodeLabel: 'Code & Cafe Core',
      modeLabels: {
        solid: 'PBR Solid',
        wireframe: 'CAD Wire',
        points: 'Point Cloud',
      },
      controls: {
        zoomIn: 'Zoom in',
        zoomOut: 'Zoom out',
        resetCamera: 'Reset camera',
        openLab: 'Open lab',
        inspectArchitecture: 'Inspect 5 layers',
      },
      telemetryLabels: {
        fps: 'FPS',
        frameMs: 'Frame',
        tris: 'Tris',
        drawCalls: 'Draws',
        camera: 'Orbit',
        renderer: 'Renderer',
      },
    },
    labs: {
      kicker: 'Interactive Tech Labs',
      title: 'Test all three engineering tracks live',
      subtitle:
        'Each tab maps directly to one engineer discipline. Adjust parameters and inspect live browser calculations.',
      tabLabels: {
        phuoc: 'Phuoc · Spring & Optical Glass',
        nguyen: 'Nguyen · Rust/Tokio Queue',
        hieu: 'Hieu · Live Stack Probe',
      },
      tabSubtitles: {
        phuoc: 'UI/UX & Frontend',
        nguyen: 'Core & Systems',
        hieu: 'Full-Stack & Tech Lead',
      },
      phuoc: {
        title: 'Spring physics, optical glass & WCAG contrast lab',
        subtitle:
          'Tune stiffness, damping, 3D tilt, and surface alpha on a live Code & Cafe card while tracking the harmonic curve and contrast ratio.',
        stiffnessLabel: 'Stiffness (k)',
        dampingLabel: 'Damping (c)',
        massLabel: 'Mass (m)',
        tiltLabel: '3D tilt',
        blurLabel: 'Glass blur',
        alphaLabel: 'Surface alpha',
        surfaceToggleLabel: 'Preview surface',
        lightSurfaceLabel: 'Light',
        darkSurfaceLabel: 'Dark',
        presetsLabel: 'Presets',
        presets: {
          tactile: 'Tactile',
          snappy: 'Snappy CAD',
          elastic: 'Elastic',
          crisp: 'Crisp',
        },
        metrics: {
          dampingRatio: 'Damping ratio ζ',
          overshoot: 'Overshoot',
          settlingTime: 'Settling time',
          contrastRatio: 'WCAG contrast',
        },
        preview: {
          cardTitle: 'Code & Cafe Article Card',
          cardMeta: 'TanStack Start · SCSS · Light/Dark',
          dragHint: 'Drag card to feel spring response',
          buttonLabel: 'Trigger spring',
          toggleLabel: 'Glass blur',
          segments: ['Blog', 'Interviews', 'CV'],
          curveTitle: 'Step response x(t) over 1.2s',
        },
      },
      nguyen: {
        title: 'Rust Axum & Tokio async pipeline simulator',
        subtitle:
          'Sweep request rate, Tokio workers, deadpool-postgres connections, and cache hit ratio to inspect p95/p99 latency and backpressure.',
        loadLabel: 'Incoming load (req/s)',
        workersLabel: 'Tokio workers',
        poolLabel: 'PG pool size',
        cacheHitLabel: 'Cache hit rate',
        policyLabel: 'Backpressure policy',
        policies: {
          semaphore: 'Semaphore Wait',
          dropTail: 'Drop-Tail 503',
          adaptiveShed: 'Adaptive Shed',
        },
        presetsLabel: 'Workload presets',
        presets: {
          blogRead: 'Blog Read',
          sseFanout: 'SSE Fan-Out',
          chatBurst: 'Chat Burst',
          coldCache: 'Cold Cache',
        },
        burstButtonLabel: '+3x Burst',
        resetButtonLabel: 'Reset',
        pauseLabel: 'Pause',
        resumeLabel: 'Resume',
        metrics: {
          throughput: 'Throughput',
          p50: 'p50',
          p95: 'p95',
          p99: 'p99',
          queueDepth: 'Queue depth',
          poolUtil: 'PG pool util',
          shedRate: '503 shed rate',
        },
        pipelineStages: {
          router: 'Axum Router',
          cache: 'Cache Fast-Path',
          workers: 'Tokio Workers',
          pgPool: 'PG Pool',
          egress: '200 / 503 Egress',
        },
      },
      hieu: {
        title: 'Code & Cafe live stack health probe',
        subtitle:
          'Fire real uncached health probes against TanStack Start and Rust Axum, and trace production request paths down to PostgreSQL.',
        pingButtonLabel: 'Ping live stack',
        pingingLabel: 'Probing...',
        autoPollLabel: 'Auto-poll (5s)',
        flowsLabel: 'Request flow tracer',
        flows: {
          ssrBlog: {
            label: 'SSR Blog',
            summary:
              'TanStack Start renders blog HTML on the server using typed responses from Rust Axum.',
            hops: [
              'Browser',
              'TanStack Start SSR',
              'Rust Axum /api/posts',
              'PostgreSQL 18',
            ],
          },
          sseMessenger: {
            label: 'SSE Messenger',
            summary:
              'Messages persist over REST and fan out immediately to active tabs via Tokio broadcast.',
            hops: [
              'Chat UI',
              'POST /api/chat',
              'Tokio SSE Hub',
              'PostgreSQL 18',
            ],
          },
          oidcPkce: {
            label: 'Rauthy OIDC PKCE',
            summary:
              'PKCE code exchange runs on the Rust backend and issues signed HttpOnly session cookies.',
            hops: ['Client', 'Rauthy OIDC', 'Axum Callback', 'HttpOnly Cookie'],
          },
          lynxAndroid: {
            label: 'Lynx Android APK',
            summary:
              'ReactLynx Android app bundled with Rspeedy talks directly to the shared Rust API.',
            hops: [
              'Android APK',
              'ReactLynx',
              'Rust Axum API',
              'PostgreSQL 18',
            ],
          },
        },
        endpoints: {
          webHealthLabel: 'TanStack Start Web /api/health',
          apiHealthLabel: 'Rust Axum /health',
        },
        statusLabels: {
          idle: 'Idle',
          checking: 'Checking',
          healthy: 'Healthy',
          degraded: 'Degraded',
          offline: 'Offline',
        },
        metrics: {
          rtt: 'Measured RTT',
          minP50Max: 'Min / p50 / Max',
          httpStatus: 'HTTP status',
          uptime: 'Rust uptime',
          payloadToggle: 'Inspect JSON payload',
          emptyProbeHint:
            'Run a live probe to measure real endpoint round-trip time.',
        },
      },
    },
    architecture: {
      kicker: 'Shared Product',
      title: 'Code & Cafe 5-layer architecture',
      subtitle:
        'Technical blog, SSE Messenger, interview archive, CV Studio, and ReactLynx Android APK run on one five-layer stack. Slide explode depth or click any 3D plate.',
      explodeLabel: 'Explode depth',
      interactionHint: 'Drag to orbit, click any plate to isolate layer specs',
      presets: {
        isometric: 'Isometric',
        side: 'Side',
        top: 'Top',
        reset: 'Reset',
      },
      inspector: {
        protocolLabel: 'Protocol',
        stackLabel: 'Stack',
        decisionLabel: 'Design choice',
        contributorsLabel: 'Owners',
        openLiveLabel: 'Open live route',
        layerSelectAriaLabel: 'Select architecture layer',
      },
      layers: [
        {
          id: 'clients',
          index: 1,
          code: 'L1',
          title: 'Web & Android Clients',
          subtitle:
            'TanStack Start SSR web app and ReactLynx Android APK sharing one UI language.',
          protocol: 'HTTPS · SSR · ReactLynx',
          stackTags: [
            'TanStack Start',
            'React 18',
            'TypeScript',
            'SCSS',
            'ReactLynx',
            'Rspeedy',
          ],
          decision:
            'SSR keeps blog articles and public CVs fast on initial paint, while ReactLynx packages the Android client cleanly.',
          contributors: ['phuoc', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'Open CV Studio',
        },
        {
          id: 'realtime',
          index: 2,
          code: 'L2',
          title: 'SSE Realtime Bus',
          subtitle:
            'Messenger, online presence, and the right-hand chat dock stay synced over Server-Sent Events.',
          protocol: 'HTTP/1.1 SSE · Tokio Broadcast',
          stackTags: ['Axum SSE', 'Tokio Sync', 'EventSource', 'Redux Toolkit'],
          decision:
            'SSE passes cleanly through reverse proxies, reconnects automatically, and keeps per-connection memory tight.',
          contributors: ['nguyen', 'phuoc'],
          livePath: '/messenger',
          liveLabel: 'Open Messenger',
        },
        {
          id: 'rust-core',
          index: 3,
          code: 'L3',
          title: 'Rust Axum API Core',
          subtitle:
            'Serves posts, comments, interview notes, and public CV envelopes over an async router.',
          protocol: 'REST JSON · Tokio Multi-Thread',
          stackTags: ['Rust', 'Axum 0.8', 'Tokio', 'Tower HTTP', 'Serde'],
          decision:
            'A single statically compiled Rust binary gives predictable latency, strict typing, and low container memory overhead.',
          contributors: ['nguyen', 'hieu'],
          livePath: '/interviews',
          liveLabel: 'Open Interviews',
        },
        {
          id: 'security',
          index: 4,
          code: 'L4',
          title: 'Identity & Security',
          subtitle:
            'Centralized Rauthy OIDC PKCE sign-in, signed cookies, and strict input sanitization.',
          protocol: 'OIDC PKCE · HttpOnly Cookie · JWT',
          stackTags: [
            'Rauthy OIDC',
            'PKCE S256',
            'axum-extra',
            'jsonwebtoken',
            'bcrypt',
          ],
          decision:
            'Moving auth to Rauthy OIDC with PKCE keeps session tokens out of localStorage and limits XSS exposure.',
          contributors: ['nguyen', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'Open Member Studio',
        },
        {
          id: 'data-runtime',
          index: 5,
          code: 'L5',
          title: 'Data & Runtime Ops',
          subtitle:
            'PostgreSQL 18 behind an async connection pool, packaged with Docker Compose.',
          protocol: 'PostgreSQL 18 · Deadpool · Docker',
          stackTags: [
            'PostgreSQL 18',
            'tokio-postgres',
            'deadpool-postgres',
            'Docker Compose',
            'GitHub CI',
          ],
          decision:
            'Bounded connection pooling, explicit SQL indexes, and separate web/API images keep deployments repeatable.',
          contributors: ['phuoc', 'nguyen', 'hieu'],
          livePath: '/',
          liveLabel: 'Open Blog Home',
        },
      ],
    },
    team: {
      kicker: 'The Trio',
      title: 'Three engineers, three clear domains',
      subtitle:
        'Public developer profiles sync directly from Code & Cafe CV Studio.',
      openCvLabel: 'View public CV',
      openLabLabel: 'Open lab',
      focusLabel: 'Code & Cafe ownership',
      liveCvBadge: 'Live CV',
      githubLabel: 'GitHub',
      linkedinLabel: 'LinkedIn',
      websiteLabel: 'Website',
      members: [
        {
          key: 'phuoc',
          username: TEAM_USERNAMES.phuoc,
          fullName: 'Ho Thanh Phuoc',
          shortName: 'Phuoc',
          accentHexDark: MEMBER_ACCENTS.phuoc.dark,
          accentHexLight: MEMBER_ACCENTS.phuoc.light,
          roleBadge: 'UI/UX & Frontend',
          roleTitle: 'UI/UX & Frontend Engineer',
          summary:
            'Owns the design system, motion language, and responsive layouts across Code & Cafe web and Android screens. Focuses on typography, contrast, and clean mobile ergonomics.',
          codeAndCafeFocus:
            'Component architecture for the blog, CV Studio, and Messenger UI on TanStack Start and ReactLynx.',
          skills: [
            'UI/UX',
            'Design System',
            'Next.js',
            'React',
            'TypeScript',
            'SCSS',
            'ReactLynx',
          ],
          labId: 'phuoc',
          labShortLabel: 'Motion & Glass Lab',
          cvUrl: `/${TEAM_USERNAMES.phuoc}`,
        },
        {
          key: 'nguyen',
          username: TEAM_USERNAMES.nguyen,
          fullName: 'Nguyen Dac Khoi Nguyen',
          shortName: 'Nguyen',
          accentHexDark: MEMBER_ACCENTS.nguyen.dark,
          accentHexLight: MEMBER_ACCENTS.nguyen.light,
          roleBadge: 'Core & Systems',
          roleTitle: 'Core & Backend Systems Engineer',
          summary:
            'Builds the Rust Axum backend, PostgreSQL 18 schema, and SSE realtime hub powering Code & Cafe. Focuses on low tail latency, safe concurrency, and session security.',
          codeAndCafeFocus:
            'Rust Axum APIs, PostgreSQL pooling, Messenger SSE fan-out, and Rauthy OIDC PKCE security.',
          skills: [
            'Rust',
            'Axum',
            'Tokio',
            'PostgreSQL 18',
            'SSE',
            'OIDC Security',
          ],
          labId: 'nguyen',
          labShortLabel: 'Rust & Tokio Lab',
          cvUrl: `/${TEAM_USERNAMES.nguyen}`,
        },
        {
          key: 'hieu',
          username: TEAM_USERNAMES.hieu,
          fullName: 'Luong Minh Hieu',
          shortName: 'Hieu',
          accentHexDark: MEMBER_ACCENTS.hieu.dark,
          accentHexLight: MEMBER_ACCENTS.hieu.light,
          roleBadge: 'Full-Stack & Tech Lead',
          roleTitle: 'Full-Stack Engineer & Tech Lead',
          summary:
            'Connects TanStack Start web, ReactLynx Android, and Rust APIs into one shipping pipeline while coordinating reviews, Docker CI/CD, and delivery scope with the team.',
          codeAndCafeFocus:
            'Full-stack integration for Interviews, CV Studio, Docker builds, and web/Android release flow.',
          skills: [
            'TypeScript',
            'Next.js',
            'Rust',
            'ReactLynx',
            'Docker',
            'CI/CD',
          ],
          labId: 'hieu',
          labShortLabel: 'Live Stack Probe',
          cvUrl: `/${TEAM_USERNAMES.hieu}`,
        },
      ],
    },
    brief: {
      kicker: 'Technical Scope',
      title: 'Draft a quick project brief',
      subtitle:
        'Pick a product track, target timeline, and squad split to generate a concise technical brief before messaging the team.',
      trackLabel: 'Product track',
      timelineLabel: 'Target timeline',
      squadLabel: 'Squad split',
      noteLabel: 'Short note (optional)',
      notePlaceholder:
        'Example: internal web workspace with live SSE notifications...',
      tracks: {
        web_product: {
          label: 'Web Product',
          hint: 'TanStack Start, responsive UI system, SEO, and reusable components',
        },
        realtime_platform: {
          label: 'Realtime & Core API',
          hint: 'Rust Axum, SSE/WebSocket hub, PostgreSQL, and load control',
        },
        mobile_app: {
          label: 'Mobile App',
          hint: 'Android ReactLynx sharing APIs and visual tokens with web',
        },
        arch_review: {
          label: 'Architecture Review',
          hint: 'API latency profiling, frontend cleanup, and Docker CI/CD',
        },
      },
      timelines: {
        sprint_2w: '2-week sprint',
        mvp_4_6w: '4-6 week MVP',
        ongoing: 'Monthly cadence',
      },
      squads: {
        full_trio: {
          label: 'Full Trio (3 engineers)',
          hint: 'Phuoc (UI/UX), Nguyen (Rust Core), and Hieu (Full-Stack)',
        },
        ui_fullstack: {
          label: 'UI/UX + Full-Stack',
          hint: 'Phuoc leads interface work, Hieu integrates APIs and delivery',
        },
        core_fullstack: {
          label: 'Core Backend + Full-Stack',
          hint: 'Nguyen builds core services, Hieu handles web and CI/CD',
        },
      },
      previewTitle: 'Scope Preview',
      stackLabel: 'Suggested stack',
      allocationLabel: 'Team split',
      phasesLabel: 'Milestones',
      copyCta: 'Copy brief',
      copiedCta: 'Copied',
      copyFailedCta: 'Copy manually from preview',
      messengerCta: 'Open Code & Cafe Messenger',
      signInMessengerCta: 'Sign in to use Messenger',
      cvLinksHeading: 'Public CVs for all three engineers',
      privacyNote:
        'Personal contact details stay private here. Check each public CV or reach out via Messenger.',
    },
  },

  ja: {
    nav: {
      ariaLabel: 'チーム紹介ナビゲーション',
      localeGroupAriaLabel: '言語を切り替え',
      items: {
        stage: '3Dステージ',
        labs: '技術ラボ',
        architecture: 'Code & Cafe',
        team: 'メンバーと相談',
      },
      memberLinks: {
        cvStudio: 'CV Studio',
        myCv: '自分のCV',
        backBlog: 'ブログへ戻る',
      },
    },
    hero: {
      kicker: 'Code & Cafe · エンジニア3名',
      title: 'Code\u00A0&\u00A0Cafe を開発する3名のエンジニア',
      subtitle:
        'Ho Thanh Phuoc が UI/UX とフロントエンド、Nguyen Dac Khoi Nguyen が Rust コアとデータ層、Luong Minh Hieu がフルスタック連携と CI/CD を担当します。3Dモデルを操作するか、各ラボで実装を試せます。',
      primaryCta: '技術ラボを開く',
      secondaryCta: '5層アーキテクチャを見る',
      interactionHint:
        'ドラッグで360°回転、各メンバーをクリックして対応ラボへ移動',
      memberNodeLabels: {
        phuoc: 'Phuoc · UI/UX',
        nguyen: 'Nguyen · Core',
        hieu: 'Hieu · Full-Stack',
      },
      coreNodeLabel: 'Code & Cafe コア',
      modeLabels: {
        solid: 'PBRソリッド',
        wireframe: 'CADワイヤー',
        points: 'ポイントクラウド',
      },
      controls: {
        zoomIn: '拡大',
        zoomOut: '縮小',
        resetCamera: '視点リセット',
        openLab: 'ラボを開く',
        inspectArchitecture: '5層を見る',
      },
      telemetryLabels: {
        fps: 'FPS',
        frameMs: 'フレーム',
        tris: 'ポリゴン',
        drawCalls: '描画回数',
        camera: '角度',
        renderer: '描画方式',
      },
    },
    labs: {
      kicker: 'インタラクティブ技術ラボ',
      title: '3つの専門領域をブラウザで試す',
      subtitle:
        '各タブは3名それぞれの担当領域に対応しています。パラメータを変えて挙動をその場で確認できます。',
      tabLabels: {
        phuoc: 'Phuoc · スプリング＆光学ガラス',
        nguyen: 'Nguyen · Rust/Tokio キュー',
        hieu: 'Hieu · 稼働スタック計測',
      },
      tabSubtitles: {
        phuoc: 'UI/UX・フロントエンド',
        nguyen: 'コア・システム',
        hieu: 'フルスタック・テックリード',
      },
      phuoc: {
        title: 'スプリング物理・ガラス表現・WCAGコントラスト検証',
        subtitle:
          'Code & Cafe のUIカード上で剛性・減衰・3Dチルト・透過率を調整し、応答曲線とコントラスト比をリアルタイム確認します。',
        stiffnessLabel: '剛性 (k)',
        dampingLabel: '減衰 (c)',
        massLabel: '質量 (m)',
        tiltLabel: '3Dチルト',
        blurLabel: 'ぼかし量',
        alphaLabel: '不透明度',
        surfaceToggleLabel: '背景モード',
        lightSurfaceLabel: 'ライト',
        darkSurfaceLabel: 'ダーク',
        presetsLabel: 'プリセット',
        presets: {
          tactile: 'タクタイル',
          snappy: 'キビキビ',
          elastic: '弾性',
          crisp: 'シャープ',
        },
        metrics: {
          dampingRatio: '減衰比 ζ',
          overshoot: 'オーバーシュート',
          settlingTime: '整定時間',
          contrastRatio: 'WCAGコントラスト',
        },
        preview: {
          cardTitle: 'Code & Cafe 記事カード',
          cardMeta: 'TanStack Start · SCSS · ライト/ダーク',
          dragHint: 'カードをドラッグして反発を確認',
          buttonLabel: 'スプリング実行',
          toggleLabel: 'ガラス効果',
          segments: ['記事', '面接記録', 'CV'],
          curveTitle: '1.2秒間のステップ応答 x(t)',
        },
      },
      nguyen: {
        title: 'Rust Axum & Tokio 非同期パイプライン検証',
        subtitle:
          '負荷 req/s、Tokioワーカー数、PostgreSQL接続プール、キャッシュ命中率を変えて p95/p99 遅延とバックプレッシャーを観察します。',
        loadLabel: '入力負荷 (req/s)',
        workersLabel: 'Tokio ワーカー数',
        poolLabel: 'PG プール数',
        cacheHitLabel: 'キャッシュ命中率',
        policyLabel: '過負荷制御',
        policies: {
          semaphore: 'Semaphore 待機',
          dropTail: 'Drop-Tail 503',
          adaptiveShed: '適応ロードシェッド',
        },
        presetsLabel: '負荷プリセット',
        presets: {
          blogRead: 'ブログ閲覧',
          sseFanout: 'SSE 配信',
          chatBurst: 'チャット急増',
          coldCache: 'コールドキャッシュ',
        },
        burstButtonLabel: '3倍バースト',
        resetButtonLabel: 'リセット',
        pauseLabel: '一時停止',
        resumeLabel: '再開',
        metrics: {
          throughput: 'スループット',
          p50: 'p50',
          p95: 'p95',
          p99: 'p99',
          queueDepth: 'キュー長',
          poolUtil: 'PG使用率',
          shedRate: '503制御率',
        },
        pipelineStages: {
          router: 'Axum Router',
          cache: '高速キャッシュ',
          workers: 'Tokio Workers',
          pgPool: 'PG Pool',
          egress: '200 / 503 応答',
        },
      },
      hieu: {
        title: 'Code & Cafe 実稼働スタック計測プローブ',
        subtitle:
          '稼働中の TanStack Start と Rust Axum へ実測リクエストを送り、クライアントから PostgreSQL までの処理経路を確認します。',
        pingButtonLabel: '実稼働を計測',
        pingingLabel: '計測中...',
        autoPollLabel: '5秒ごとに自動計測',
        flowsLabel: 'リクエスト経路トレース',
        flows: {
          ssrBlog: {
            label: 'SSR ブログ',
            summary:
              'TanStack Start が Rust Axum の型付き応答を受け取りサーバー側でHTMLを描画します。',
            hops: [
              'ブラウザ',
              'TanStack Start SSR',
              'Rust Axum /api/posts',
              'PostgreSQL 18',
            ],
          },
          sseMessenger: {
            label: 'SSE メッセンジャー',
            summary:
              'REST で保存したメッセージを Tokio broadcast 経由で全タブへ即時配信します。',
            hops: [
              'チャットUI',
              'POST /api/chat',
              'Tokio SSE Hub',
              'PostgreSQL 18',
            ],
          },
          oidcPkce: {
            label: 'Rauthy OIDC PKCE',
            summary:
              'PKCE 認可コードを Rust バックエンドで検証し、署名付き HttpOnly Cookie を発行します。',
            hops: [
              'クライアント',
              'Rauthy OIDC',
              'Axum Callback',
              'HttpOnly Cookie',
            ],
          },
          lynxAndroid: {
            label: 'Android ReactLynx',
            summary:
              'Rspeedy でビルドした Android APK が Web と共通の Rust API へ直接接続します。',
            hops: [
              'Android APK',
              'ReactLynx',
              'Rust Axum API',
              'PostgreSQL 18',
            ],
          },
        },
        endpoints: {
          webHealthLabel: 'TanStack Start Web /api/health',
          apiHealthLabel: 'Rust Axum /health',
        },
        statusLabels: {
          idle: '未計測',
          checking: '確認中',
          healthy: '正常',
          degraded: '遅延または一部エラー',
          offline: 'オフライン',
        },
        metrics: {
          rtt: '実測 RTT',
          minP50Max: 'Min / p50 / Max',
          httpStatus: 'HTTP ステータス',
          uptime: 'Rust 稼働時間',
          payloadToggle: 'JSON応答を表示',
          emptyProbeHint:
            '計測ボタンを押すと実エンドポイントの応答時間を取得します。',
        },
      },
    },
    architecture: {
      kicker: '共通プロダクト',
      title: 'Code & Cafe の5層アーキテクチャ',
      subtitle:
        '技術ブログ、SSEメッセンジャー、面接体験記、CV Studio、ReactLynx Android アプリを共通の5層構成で運用しています。分解スライダーまたは各3Dプレートをクリックして確認できます。',
      explodeLabel: '層の展開度',
      interactionHint: 'ドラッグで回転、各プレートをクリックして詳細を表示',
      presets: {
        isometric: '斜め視点',
        side: '側面',
        top: '上面',
        reset: 'リセット',
      },
      inspector: {
        protocolLabel: 'プロトコル',
        stackLabel: '使用技術',
        decisionLabel: '設計理由',
        contributorsLabel: '担当',
        openLiveLabel: '実画面を開く',
        layerSelectAriaLabel: 'アーキテクチャ層を選択',
      },
      layers: [
        {
          id: 'clients',
          index: 1,
          code: 'L1',
          title: 'Web・Android クライアント',
          subtitle:
            'TanStack Start SSR と ReactLynx Android APK が共通デザイン言語で動作します。',
          protocol: 'HTTPS · SSR · ReactLynx',
          stackTags: [
            'TanStack Start',
            'React 18',
            'TypeScript',
            'SCSS',
            'ReactLynx',
            'Rspeedy',
          ],
          decision:
            'ブログと公開CVはSSRで初期表示を速く保ち、Android版はReactLynxで専用APKとして配布します。',
          contributors: ['phuoc', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'CV Studio を開く',
        },
        {
          id: 'realtime',
          index: 2,
          code: 'L2',
          title: 'SSE リアルタイム配信層',
          subtitle:
            'メッセンジャー、オンライン状態、右ドックのチャットを Server-Sent Events で同期します。',
          protocol: 'HTTP/1.1 SSE · Tokio Broadcast',
          stackTags: ['Axum SSE', 'Tokio Sync', 'EventSource', 'Redux Toolkit'],
          decision:
            'リバースプロキシ越えや自動再接続が扱いやすく、接続あたりのメモリ消費も抑えられるためSSEを採用しました。',
          contributors: ['nguyen', 'phuoc'],
          livePath: '/messenger',
          liveLabel: 'メッセンジャーを開く',
        },
        {
          id: 'rust-core',
          index: 3,
          code: 'L3',
          title: 'Rust Axum コアAPI',
          subtitle:
            '記事、コメント、面接記録、公開CVを非同期ルーターで一貫処理します。',
          protocol: 'REST JSON · Tokio Multi-Thread',
          stackTags: ['Rust', 'Axum 0.8', 'Tokio', 'Tower HTTP', 'Serde'],
          decision:
            '静的リンクされた単一Rustバイナリにより、厳格な型検証と安定したレイテンシ、省メモリ運用を両立しています。',
          contributors: ['nguyen', 'hieu'],
          livePath: '/interviews',
          liveLabel: '面接体験記を見る',
        },
        {
          id: 'security',
          index: 4,
          code: 'L4',
          title: '認証・セキュリティ層',
          subtitle:
            'Rauthy OIDC PKCE ログイン、署名付きCookieセッション、入力サニタイズを担います。',
          protocol: 'OIDC PKCE · HttpOnly Cookie · JWT',
          stackTags: [
            'Rauthy OIDC',
            'PKCE S256',
            'axum-extra',
            'jsonwebtoken',
            'bcrypt',
          ],
          decision:
            'PKCE付きOIDCで認証を分離し、トークンを localStorage に保存しない構成でXSSリスクを抑えています。',
          contributors: ['nguyen', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'CV Studio へ',
        },
        {
          id: 'data-runtime',
          index: 5,
          code: 'L5',
          title: 'データ基盤・運用',
          subtitle:
            'PostgreSQL 18 を非同期プールで接続し、Docker Compose で一貫デプロイします。',
          protocol: 'PostgreSQL 18 · Deadpool · Docker',
          stackTags: [
            'PostgreSQL 18',
            'tokio-postgres',
            'deadpool-postgres',
            'Docker Compose',
            'GitHub CI',
          ],
          decision:
            '上限付き接続プールと明示的なSQLインデックス、分離されたDockerイメージで更新時の再現性を保ちます。',
          contributors: ['phuoc', 'nguyen', 'hieu'],
          livePath: '/',
          liveLabel: 'ブログトップへ',
        },
      ],
    },
    team: {
      kicker: 'メンバー3名',
      title: '3名それぞれが明確な領域を担当',
      subtitle:
        '公開プロフィールは Code & Cafe の CV Studio から自動同期されます。',
      openCvLabel: '公開CVを見る',
      openLabLabel: 'ラボを開く',
      focusLabel: 'Code & Cafe での担当',
      liveCvBadge: 'CV同期済み',
      githubLabel: 'GitHub',
      linkedinLabel: 'LinkedIn',
      websiteLabel: 'Webサイト',
      members: [
        {
          key: 'phuoc',
          username: TEAM_USERNAMES.phuoc,
          fullName: 'Ho Thanh Phuoc',
          shortName: 'Phuoc',
          accentHexDark: MEMBER_ACCENTS.phuoc.dark,
          accentHexLight: MEMBER_ACCENTS.phuoc.light,
          roleBadge: 'UI/UX・フロントエンド',
          roleTitle: 'UI/UX・フロントエンドエンジニア',
          summary:
            'Code & Cafe の Web と Android 全体でデザインシステム、モーション、レスポンシブ設計を担当。可読性、コントラスト、モバイル操作性を重視します。',
          codeAndCafeFocus:
            'TanStack Start と ReactLynx 上のブログ、CV Studio、チャット画面のコンポーネント設計。',
          skills: [
            'UI/UX',
            'Design System',
            'Next.js',
            'React',
            'TypeScript',
            'SCSS',
            'ReactLynx',
          ],
          labId: 'phuoc',
          labShortLabel: 'UI・モーションラボ',
          cvUrl: `/${TEAM_USERNAMES.phuoc}`,
        },
        {
          key: 'nguyen',
          username: TEAM_USERNAMES.nguyen,
          fullName: 'Nguyen Dac Khoi Nguyen',
          shortName: 'Nguyen',
          accentHexDark: MEMBER_ACCENTS.nguyen.dark,
          accentHexLight: MEMBER_ACCENTS.nguyen.light,
          roleBadge: 'コア・システム',
          roleTitle: 'コア・バックエンドシステムエンジニア',
          summary:
            'Rust Axum バックエンド、PostgreSQL 18 設計、SSE リアルタイム基盤を担当。低遅延、安全な並行処理、認証セッション保護に注力します。',
          codeAndCafeFocus:
            'Rust Axum API、PostgreSQL プール、SSE メッセンジャー基盤、Rauthy OIDC PKCE 実装。',
          skills: [
            'Rust',
            'Axum',
            'Tokio',
            'PostgreSQL 18',
            'SSE',
            'OIDC Security',
          ],
          labId: 'nguyen',
          labShortLabel: 'Rust・Tokioラボ',
          cvUrl: `/${TEAM_USERNAMES.nguyen}`,
        },
        {
          key: 'hieu',
          username: TEAM_USERNAMES.hieu,
          fullName: 'Luong Minh Hieu',
          shortName: 'Hieu',
          accentHexDark: MEMBER_ACCENTS.hieu.dark,
          accentHexLight: MEMBER_ACCENTS.hieu.light,
          roleBadge: 'フルスタック・テックリード',
          roleTitle: 'フルスタックエンジニア・テックリード',
          summary:
            'TanStack Start、ReactLynx Android、Rust API の結合と Docker CI/CD、コードレビュー、進行管理をチームと並走して担当します。',
          codeAndCafeFocus:
            '面接体験記や CV Studio のフルスタック統合、Docker ビルド、Web/Android リリース整備。',
          skills: [
            'TypeScript',
            'Next.js',
            'Rust',
            'ReactLynx',
            'Docker',
            'CI/CD',
          ],
          labId: 'hieu',
          labShortLabel: '実稼働スタック計測',
          cvUrl: `/${TEAM_USERNAMES.hieu}`,
        },
      ],
    },
    brief: {
      kicker: 'スコープ整理',
      title: '技術相談の簡易ブリーフを作成',
      subtitle:
        '対象領域・期間・体制を選ぶと、メッセンジャー相談前に共有できる短い技術メモを作成します。',
      trackLabel: '対象領域',
      timelineLabel: '想定期間',
      squadLabel: '参加体制',
      noteLabel: '補足メモ（任意）',
      notePlaceholder: '例：リアルタイム通知付きのWeb管理ツールを作りたい...',
      tracks: {
        web_product: {
          label: 'Webプロダクト',
          hint: 'TanStack Start、レスポンシブUI設計、SEO、共通コンポーネント',
        },
        realtime_platform: {
          label: 'リアルタイム・コアAPI',
          hint: 'Rust Axum、SSE/WebSocket、PostgreSQL、負荷制御',
        },
        mobile_app: {
          label: 'モバイルアプリ',
          hint: 'Android ReactLynx と Web 共通API・デザイン連携',
        },
        arch_review: {
          label: '設計・性能レビュー',
          hint: 'API遅延計測、フロント整理、Docker CI/CD 改善',
        },
      },
      timelines: {
        sprint_2w: '2週間スプリント',
        mvp_4_6w: '4-6週間 MVP',
        ongoing: '月次継続開発',
      },
      squads: {
        full_trio: {
          label: 'エンジニア3名全員',
          hint: 'Phuoc（UI/UX）・Nguyen（Rustコア）・Hieu（フルスタック）',
        },
        ui_fullstack: {
          label: 'UI/UX + フルスタック',
          hint: 'Phuoc が画面設計、Hieu がAPI結合とリリースを担当',
        },
        core_fullstack: {
          label: 'コアバックエンド + フルスタック',
          hint: 'Nguyen が基盤実装、Hieu が画面統合と CI/CD を担当',
        },
      },
      previewTitle: 'ブリーフプレビュー',
      stackLabel: '想定スタック',
      allocationLabel: '担当分担',
      phasesLabel: '進行ステップ',
      copyCta: 'ブリーフをコピー',
      copiedCta: 'コピー済み',
      copyFailedCta: 'プレビューから手動コピーしてください',
      messengerCta: 'Code & Cafe メッセンジャーを開く',
      signInMessengerCta: 'ログインしてメッセンジャーで相談',
      cvLinksHeading: 'メンバー3名の公開CV',
      privacyNote:
        '個人連絡先はここには表示しません。各メンバーの公開CVまたはメッセンジャーからご連絡ください。',
    },
  },
};

export function getAboutCopy(locale: AboutLocale): IAboutCopy {
  return ABOUT_COPY[locale] || ABOUT_COPY.vi;
}

/* ============================================================================
 * Deterministic Project Brief Generator (Balanced across all 3 engineers)
 * ========================================================================== */

const TRACK_STACKS: Record<BriefTrackId, string[]> = {
  web_product: [
    'TanStack Start',
    'React 18',
    'TypeScript',
    'SCSS',
    'Rust Axum',
    'PostgreSQL 18',
  ],
  realtime_platform: [
    'Rust',
    'Axum 0.8',
    'Tokio SSE',
    'PostgreSQL 18',
    'deadpool-postgres',
    'Rauthy OIDC PKCE',
  ],
  mobile_app: [
    'ReactLynx',
    'Rspeedy',
    'TypeScript',
    'Android APK',
    'Rust Axum API',
    'PostgreSQL 18',
  ],
  arch_review: [
    'Rust Axum',
    'TanStack Start',
    'PostgreSQL 18',
    'Docker Compose',
    'GitHub CI',
    'WebGL2 / Profiling',
  ],
};

const MEMBER_ALLOCATION_FOCUS: Record<
  AboutLocale,
  Record<TeamMemberKey, Record<BriefTrackId, string>>
> = {
  vi: {
    phuoc: {
      web_product: 'Thiết kế hệ thống component, luồng UI và responsive.',
      realtime_platform:
        'Dựng giao diện chat, trạng thái realtime và cảnh báo.',
      mobile_app: 'Thiết kế màn hình ReactLynx và tối ưu thao tác cảm ứng.',
      arch_review: 'Rà bố cục, độ tương phản WCAG và hiệu năng render UI.',
    },
    nguyen: {
      web_product: 'Xây API Rust Axum, schema PostgreSQL và bảo mật phiên.',
      realtime_platform: 'Thiết kế kênh SSE Tokio, kiểm soát tải và pool DB.',
      mobile_app: 'Phát triển REST API dùng chung và xác thực OIDC PKCE.',
      arch_review: 'Đo độ trễ p95/p99, tối ưu truy vấn SQL và concurrency.',
    },
    hieu: {
      web_product:
        'Nối frontend với API, giữ nhịp review code và Docker CI/CD.',
      realtime_platform:
        'Ghép luồng client realtime, kiểm thử tải và phát hành.',
      mobile_app: 'Tích hợp bản build Android ReactLynx với backend và CI.',
      arch_review: 'Rà hợp đồng API, pipeline đóng gói và kế hoạch nâng cấp.',
    },
  },
  en: {
    phuoc: {
      web_product:
        'Design system components, UX flows, and responsive layouts.',
      realtime_platform:
        'Realtime UI state, chat views, and connection status.',
      mobile_app: 'ReactLynx screens, touch ergonomics, and shared UI tokens.',
      arch_review: 'Layout audit, WCAG contrast checks, and render profiling.',
    },
    nguyen: {
      web_product: 'Rust Axum APIs, PostgreSQL schema, and session security.',
      realtime_platform: 'Tokio SSE hub, backpressure limits, and DB pooling.',
      mobile_app: 'Shared REST endpoints and Rauthy OIDC PKCE authentication.',
      arch_review: 'p95/p99 latency profiling, SQL indexing, and concurrency.',
    },
    hieu: {
      web_product: 'End-to-end API wiring, code reviews, and Docker CI/CD.',
      realtime_platform: 'Client stream integration, load checks, and release.',
      mobile_app: 'Android ReactLynx build pipeline and backend integration.',
      arch_review: 'API contracts, container packaging, and rollout plan.',
    },
  },
  ja: {
    phuoc: {
      web_product: 'デザインシステム、画面遷移、レスポンシブ実装を担当。',
      realtime_platform: 'チャットUI、リアルタイム状態表示、操作性を担当。',
      mobile_app: 'ReactLynx 画面設計とモバイル操作性の最適化を担当。',
      arch_review: '画面構成、WCAGコントラスト、描画負荷の点検を担当。',
    },
    nguyen: {
      web_product: 'Rust Axum API、PostgreSQL 設計、セッション保護を担当。',
      realtime_platform: 'Tokio SSE 配信基盤、過負荷制御、DBプールを担当。',
      mobile_app: 'Web共通 REST API と Rauthy OIDC PKCE 認証を担当。',
      arch_review: 'p95/p99 計測、SQLインデックス、並行処理の改善を担当。',
    },
    hieu: {
      web_product: '画面とAPIの結合、コードレビュー、Docker CI/CD を担当。',
      realtime_platform: 'クライアント接続統合、負荷確認、リリース整備を担当。',
      mobile_app: 'Android ReactLynx ビルド連携とバックエンド統合を担当。',
      arch_review: 'API契約整理、コンテナ構成、段階リリース計画を担当。',
    },
  },
};

const TIMELINE_PHASES: Record<
  AboutLocale,
  Record<BriefTimelineId, string[]>
> = {
  vi: {
    sprint_2w: [
      'Tuần 1: Chốt phạm vi, hợp đồng API và giao diện chính.',
      'Tuần 2: Ghép end-to-end, kiểm thử và đóng gói bàn giao.',
    ],
    mvp_4_6w: [
      'Tuần 1: Chốt luồng người dùng, schema PostgreSQL và cấu trúc repo.',
      'Tuần 2-4: Phát triển song song giao diện, API Rust và tích hợp.',
      'Tuần 5-6: Kiểm thử thực tế, tối ưu độ trễ và triển khai Docker.',
    ],
    ongoing: [
      'Chu kỳ 1: Rà codebase hiện tại, lập danh sách ưu tiên kỹ thuật.',
      'Chu kỳ 2+: Triển khai từng sprint hai tuần, review và phát hành đều.',
    ],
  },
  en: {
    sprint_2w: [
      'Week 1: Lock scope, API contracts, and core UI layout.',
      'Week 2: End-to-end wiring, verification, and release handoff.',
    ],
    mvp_4_6w: [
      'Week 1: Finalize user flows, PostgreSQL schema, and repo setup.',
      'Weeks 2-4: Build UI, Rust APIs, and integrations in parallel.',
      'Weeks 5-6: Real-device QA, latency tuning, and Docker deployment.',
    ],
    ongoing: [
      'Cycle 1: Audit existing codebase and align technical priorities.',
      'Cycle 2+: Ship in 2-week sprints with reviews and steady releases.',
    ],
  },
  ja: {
    sprint_2w: [
      '1週目：要件・API契約・主要画面の構成を確定。',
      '2週目：結合実装、動作検証、リリース引き渡し。',
    ],
    mvp_4_6w: [
      '1週目：画面フロー、PostgreSQL スキーマ、リポジトリ構成を確定。',
      '2-4週目：UI、Rust API、結合実装を並行して進行。',
      '5-6週目：実機確認、遅延チューニング、Docker デプロイ。',
    ],
    ongoing: [
      '第1期：既存コードベースの点検と優先課題の整理。',
      '第2期以降：2週間スプリントでレビューと継続リリースを実施。',
    ],
  },
};

const SQUAD_MEMBERS: Record<BriefSquadId, TeamMemberKey[]> = {
  full_trio: ['phuoc', 'nguyen', 'hieu'],
  ui_fullstack: ['phuoc', 'hieu'],
  core_fullstack: ['nguyen', 'hieu'],
};

export function generateProjectBrief(
  locale: AboutLocale,
  track: BriefTrackId,
  timeline: BriefTimelineId,
  squad: BriefSquadId,
  note?: string,
): IGeneratedBrief {
  const copy = getAboutCopy(locale);
  const trackLabel = copy.brief.tracks[track].label;
  const timelineLabel = copy.brief.timelines[timeline];
  const squadLabel = copy.brief.squads[squad].label;
  const stack = TRACK_STACKS[track];
  const memberKeys = SQUAD_MEMBERS[squad];
  const phases = TIMELINE_PHASES[locale][timeline];

  const allocations = memberKeys.map((memberKey) => {
    const profile = copy.team.members.find((m) => m.key === memberKey);
    return {
      memberKey,
      name: profile?.fullName || memberKey,
      role: profile?.roleBadge || '',
      focus: MEMBER_ALLOCATION_FOCUS[locale][memberKey][track],
    };
  });

  const cleanNote = (note || '').trim();
  const baseUrl = DEFAULT_SITE_URL.replace(/\/+$/, '');
  const cvLine = TEAM_MEMBER_ORDER.map(
    (key) => `${baseUrl}/${TEAM_USERNAMES[key]}`,
  ).join(' | ');

  const lines: string[] = [];

  if (locale === 'vi') {
    lines.push('[Code & Cafe - Tóm tắt phạm vi kỹ thuật]');
    lines.push(`- Loại sản phẩm: ${trackLabel}`);
    lines.push(`- Thời gian dự kiến: ${timelineLabel}`);
    lines.push(`- Thành phần nhóm: ${squadLabel}`);
    lines.push(`- Stack đề xuất: ${stack.join(', ')}`);
    lines.push('- Phân công:');
    for (const item of allocations) {
      lines.push(`  * ${item.name} (${item.role}): ${item.focus}`);
    }
    lines.push('- Mốc công việc:');
    phases.forEach((phase, idx) => {
      lines.push(`  ${idx + 1}. ${phase}`);
    });
    if (cleanNote) {
      lines.push(`- Ghi chú: ${cleanNote}`);
    }
    lines.push(`- Trang giới thiệu: ${baseUrl}/about`);
    lines.push(`- CV công khai nhóm: ${cvLine}`);
  } else if (locale === 'ja') {
    lines.push('[Code & Cafe - 技術スコープメモ]');
    lines.push(`- 対象領域: ${trackLabel}`);
    lines.push(`- 想定期間: ${timelineLabel}`);
    lines.push(`- 参加体制: ${squadLabel}`);
    lines.push(`- 想定スタック: ${stack.join(', ')}`);
    lines.push('- 担当分担:');
    for (const item of allocations) {
      lines.push(`  * ${item.name} (${item.role}): ${item.focus}`);
    }
    lines.push('- 進行ステップ:');
    phases.forEach((phase, idx) => {
      lines.push(`  ${idx + 1}. ${phase}`);
    });
    if (cleanNote) {
      lines.push(`- 補足メモ: ${cleanNote}`);
    }
    lines.push(`- チーム紹介: ${baseUrl}/about`);
    lines.push(`- 公開CV: ${cvLine}`);
  } else {
    lines.push('[Code & Cafe - Technical Scope Brief]');
    lines.push(`- Product track: ${trackLabel}`);
    lines.push(`- Timeline: ${timelineLabel}`);
    lines.push(`- Squad split: ${squadLabel}`);
    lines.push(`- Suggested stack: ${stack.join(', ')}`);
    lines.push('- Team split:');
    for (const item of allocations) {
      lines.push(`  * ${item.name} (${item.role}): ${item.focus}`);
    }
    lines.push('- Milestones:');
    phases.forEach((phase, idx) => {
      lines.push(`  ${idx + 1}. ${phase}`);
    });
    if (cleanNote) {
      lines.push(`- Note: ${cleanNote}`);
    }
    lines.push(`- Team page: ${baseUrl}/about`);
    lines.push(`- Public CVs: ${cvLine}`);
  }

  return {
    trackLabel,
    timelineLabel,
    squadLabel,
    stack,
    allocations,
    phases,
    copyText: lines.join('\n'),
  };
}
