import type { ThemePresetId } from '@/lib/theme-presets';

import type { IPostItem } from './posts';

export type CvThemePresetSelection = 'sync' | ThemePresetId;
export type CvAccentMode = 'preset' | 'custom';
export type CvVisitorPolarity = 'auto' | 'light' | 'dark';
export type CvPreviewPolarity = 'auto' | 'light' | 'dark' | 'print';

export type CvLayoutPreset =
  | 'apple'
  | 'editorial'
  | 'split'
  | 'bento'
  | 'minimal';
export type CvCoverStyle =
  | 'apple_mesh'
  | 'editorial'
  | 'aurora'
  | 'grid'
  | 'minimal';
export type CvBlockSpan = 'full' | 'half';
export type CvBlockStyleVariant =
  | 'default'
  | 'card'
  | 'bordered'
  | 'accent'
  | 'minimal';

export type CvBlockType =
  | 'apple_bento'
  | 'impact_spotlight'
  | 'tech_stack'
  | 'quote_manifesto'
  | 'credentials_bar'
  | 'rich_canvas'
  | 'experience'
  | 'projects'
  | 'skills'
  | 'education'
  | 'metrics'
  | 'gallery'
  | 'callout'
  | 'links'
  | 'custom_cards';

export interface ICvTheme {
  layout: CvLayoutPreset;
  accentColor: string;
  coverStyle: CvCoverStyle;
  coverImageUrl: string;
  showPosts: boolean;
  compactMode: boolean;
  themePreset?: CvThemePresetSelection;
  accentMode?: CvAccentMode;
  visitorPolarity?: CvVisitorPolarity;
}

export function resolveCvAccentMode(theme?: Partial<ICvTheme>): CvAccentMode {
  if (theme?.accentMode === 'preset' || theme?.accentMode === 'custom') {
    return theme.accentMode;
  }
  const hex = (theme?.accentColor || '').trim().toLowerCase();
  if (hex && hex !== '#6941c6' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) {
    return 'custom';
  }
  return 'preset';
}

export function computeHexRelativeLuminance(hex: string): number {
  const cleaned = hex.trim().replace(/^#/, '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : cleaned;
  if (!/^[0-9a-f]{6}$/i.test(full)) return 0;
  const toLinear = (channel: number) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(full.slice(0, 2), 16));
  const g = toLinear(parseInt(full.slice(2, 4), 16));
  const b = toLinear(parseInt(full.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastingAccentFg(hex: string): '#0a0a0a' | '#ffffff' {
  return computeHexRelativeLuminance(hex) > 0.36 ? '#0a0a0a' : '#ffffff';
}

export interface ICvSocialLink {
  id: string;
  platform: string;
  label: string;
  url: string;
}

export interface IRichCanvasData {
  html: string;
}

export interface IExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  location: string;
  description: string;
  highlights: string[];
  link: string;
}

export interface IExperienceData {
  items: IExperienceItem[];
}

export interface IProjectItem {
  id: string;
  name: string;
  role: string;
  period: string;
  description: string;
  imageUrl: string;
  techStack: string[];
  liveUrl: string;
  repoUrl: string;
  featured: boolean;
}

export interface IProjectsData {
  items: IProjectItem[];
}

export interface ISkillEntry {
  name: string;
  level: number;
}

export interface ISkillGroup {
  id: string;
  category: string;
  items: ISkillEntry[];
}

export interface ISkillsData {
  displayMode: 'tags' | 'bars' | 'groups';
  groups: ISkillGroup[];
}

export interface IEducationItem {
  id: string;
  school: string;
  degree: string;
  period: string;
  description: string;
  gpa: string;
}

export interface IEducationData {
  items: IEducationItem[];
}

export interface IMetricItem {
  id: string;
  value: string;
  label: string;
  detail: string;
}

export interface IMetricsData {
  items: IMetricItem[];
}

export interface IGalleryItem {
  id: string;
  imageUrl: string;
  caption: string;
  linkUrl: string;
}

export interface IGalleryData {
  columns: 2 | 3;
  items: IGalleryItem[];
}

export interface ICalloutData {
  emoji: string;
  heading: string;
  text: string;
  buttonLabel: string;
  buttonUrl: string;
}

export interface ILinkCardItem {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  badge: string;
}

export interface ILinksData {
  items: ILinkCardItem[];
}

export interface ICustomCardItem {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  body: string;
  linkText: string;
  linkUrl: string;
}

export interface ICustomCardsData {
  columns: 1 | 2 | 3;
  items: ICustomCardItem[];
}

export type AppleBentoSize = 'wide' | 'square' | 'third';
export type AppleBentoTone = 'surface' | 'elevated' | 'accent';
export type AppleBentoIcon =
  | 'cpu'
  | 'layers'
  | 'shield'
  | 'globe'
  | 'sparkles'
  | 'code'
  | 'cloud'
  | 'award'
  | 'zap'
  | 'compass';

export interface IAppleBentoItem {
  id: string;
  eyebrow: string;
  title: string;
  metric: string;
  description: string;
  size: AppleBentoSize;
  tone: AppleBentoTone;
  icon: AppleBentoIcon;
  badge: string;
}

export interface IAppleBentoData {
  items: IAppleBentoItem[];
}

export interface IImpactMetric {
  value: string;
  label: string;
}

export interface IImpactSpotlightItem {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  role: string;
  period: string;
  challenge: string;
  architecture: string;
  outcome: string;
  metrics: IImpactMetric[];
  techStack: string[];
  liveUrl: string;
  repoUrl: string;
}

export interface IImpactSpotlightData {
  items: IImpactSpotlightItem[];
}

export type TechStackTier = 'core' | 'proficient' | 'familiar';

export interface ITechStackItem {
  name: string;
  tier: TechStackTier;
  note?: string;
}

export interface ITechStackGroup {
  id: string;
  category: string;
  summary: string;
  items: ITechStackItem[];
}

export interface ITechStackData {
  columns: 2 | 3;
  groups: ITechStackGroup[];
}

export interface IQuoteManifestoData {
  quote: string;
  author: string;
  role: string;
  eyebrow: string;
  align: 'center' | 'left';
}

export type CredentialKind =
  | 'education'
  | 'language'
  | 'certification'
  | 'award';

export interface ICredentialItem {
  id: string;
  kind: CredentialKind;
  title: string;
  organization: string;
  period: string;
  detail: string;
  proficiency?: number | string;
}

export interface ICredentialsBarData {
  items: ICredentialItem[];
}

export interface ICvBlock {
  id: string;
  type: CvBlockType;
  title: string;
  subtitle: string;
  visible: boolean;
  span: CvBlockSpan;
  styleVariant: CvBlockStyleVariant;
  data: Record<string, unknown>;
}

export interface ICvProfile {
  isPublished: boolean;
  fullName: string;
  headline: string;
  tagline: string;
  bio: string;
  location: string;
  availability: string;
  avatarUrl: string;
  publicEmail: string;
  phone: string;
  website: string;
  resumePdfUrl: string;
  theme: ICvTheme;
  socialLinks: ICvSocialLink[];
  blocks: ICvBlock[];
}

export interface IPublicUserSummary {
  id: string;
  username: string;
  fullName: string;
  avatarImageUrl: string;
  createdAt: string;
}

export interface ICvEnvelopeResponse {
  user: IPublicUserSummary;
  cv: ICvProfile;
  posts: IPostItem[];
  isCustomized: boolean;
  isOwner: boolean;
  updatedAt: string;
}

export interface ICvSaveResponse extends ICvEnvelopeResponse {
  message: string;
}

export interface ICvUpdatePayload extends ICvProfile {
  syncAccountProfile?: boolean;
}

export const CV_ACCENT_PRESETS = [
  { name: 'Apple Blue', hex: '#0071e3' },
  { name: 'Graphite Titanium', hex: '#4b5563' },
  { name: 'Royal Purple', hex: '#6941c6' },
  { name: 'Indigo Code', hex: '#3538cd' },
  { name: 'Editorial Rose', hex: '#c11574' },
  { name: 'Ocean Blue', hex: '#026aa2' },
  { name: 'Emerald Leaf', hex: '#027a48' },
  { name: 'Warm Terracotta', hex: '#c4320a' },
  { name: 'Catppuccin Mauve', hex: '#8839ef' },
  { name: 'Tokyo Night Blue', hex: '#2260c4' },
  { name: 'Dracula Purple', hex: '#644ac9' },
  { name: 'Gruvbox Ochre', hex: '#af3a03' },
  { name: 'Solarized Teal', hex: '#1a6fa8' },
  { name: 'Kanagawa Indigo', hex: '#445f91' },
  { name: 'Monokai Coral', hex: '#c72857' },
  { name: 'Geist Mono', hex: '#171717' },
] as const;

export const CV_BLOCK_CATALOG: Array<{
  type: CvBlockType;
  label: string;
  shortDesc: string;
  badge?: string;
}> = [
  {
    type: 'apple_bento',
    label: 'Apple Bento Grid',
    shortDesc: 'Lưới Bento 12 cột bất đối xứng chuẩn Keynote với chỉ số & icon',
    badge: 'Apple',
  },
  {
    type: 'impact_spotlight',
    label: 'Impact Case Study',
    shortDesc:
      'Thẻ dự án flagship theo cấu trúc Challenge → Architecture → Impact',
    badge: 'Apple',
  },
  {
    type: 'tech_stack',
    label: 'Tech Specs Ecosystem',
    shortDesc:
      'Ma trận năng lực chuẩn Apple Spec Sheet (Core / Proficient / Familiar)',
    badge: 'Apple',
  },
  {
    type: 'quote_manifesto',
    label: 'Keynote Quote / Philosophy',
    shortDesc: 'Tuyên ngôn & triết lý làm việc tối giản, giàu khoảng thở',
    badge: 'Apple',
  },
  {
    type: 'credentials_bar',
    label: 'Credentials & Spec Strip',
    shortDesc: 'Học vấn, ngoại ngữ (thang 5 nấc), chứng chỉ & giải thưởng',
    badge: 'Apple',
  },
  {
    type: 'rich_canvas',
    label: 'Khối Tự Do (Rich Canvas)',
    shortDesc: 'Trình soạn thảo tự do: văn bản, ảnh, code, trích dẫn',
  },
  {
    type: 'experience',
    label: 'Kinh Nghiệm (Timeline)',
    shortDesc: 'Chức danh, công ty, mốc thời gian & thành tựu',
  },
  {
    type: 'projects',
    label: 'Dự Án Nổi Bật',
    shortDesc: 'Showcase dự án kèm ảnh cover, tech stack & link',
  },
  {
    type: 'skills',
    label: 'Kỹ Năng & Công Nghệ',
    shortDesc: 'Hiển thị dạng thẻ tag, thanh mức độ hoặc nhóm',
  },
  {
    type: 'metrics',
    label: 'Con Số Ấn Tượng',
    shortDesc: 'Các chỉ số nổi bật (năm KN, dự án, độc giả...)',
  },
  {
    type: 'custom_cards',
    label: 'Lưới Thẻ Tự Chế',
    shortDesc: 'Sáng chế thẻ giải thưởng, dịch vụ, sách, setup...',
  },
  {
    type: 'education',
    label: 'Học Vấn & Chứng Chỉ',
    shortDesc: 'Trường học, bằng cấp, chứng chỉ chuyên môn',
  },
  {
    type: 'gallery',
    label: 'Bộ Sưu Tập Ảnh',
    shortDesc: 'Lưới hình ảnh moodboard, sản phẩm hoặc khoảnh khắc',
  },
  {
    type: 'callout',
    label: 'Trích Dẫn / CTA Banner',
    shortDesc: 'Khối kêu gọi hợp tác hoặc tuyên ngôn cá nhân',
  },
  {
    type: 'links',
    label: 'Liên Kết (Link-in-Bio)',
    shortDesc: 'Danh sách liên kết tương tác đẹp mắt',
  },
];

export function uid(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createDefaultBlock(type: CvBlockType): ICvBlock {
  switch (type) {
    case 'apple_bento':
      return {
        id: uid('bento'),
        type: 'apple_bento',
        title: 'Engineering Highlights',
        subtitle: 'Key impact pillars distilled into a Keynote-style overview',
        visible: true,
        span: 'full',
        styleVariant: 'minimal',
        data: {
          items: [
            {
              id: uid('bt-1'),
              eyebrow: 'Systems Architecture',
              title: 'Sub-20ms Core APIs at Scale',
              metric: '99.98%',
              description:
                'Designed resilient distributed services with predictable tail latency, automated failover, and zero-downtime rollouts.',
              size: 'wide',
              tone: 'accent',
              icon: 'cpu',
              badge: 'Flagship',
            },
            {
              id: uid('bt-2'),
              eyebrow: 'Delivery Velocity',
              title: 'Production Launches',
              metric: '30+',
              description:
                'Shipped web, API, and mobile initiatives from architecture spec through global rollout.',
              size: 'square',
              tone: 'elevated',
              icon: 'zap',
              badge: 'End-to-End',
            },
            {
              id: uid('bt-3'),
              eyebrow: 'Design Systems',
              title: 'Cross-Platform UI Craft',
              metric: '60 fps',
              description:
                'Built accessible component libraries spanning Light and Dark appearances with strict typography discipline.',
              size: 'third',
              tone: 'surface',
              icon: 'layers',
              badge: 'UI / UX',
            },
            {
              id: uid('bt-4'),
              eyebrow: 'Security & Quality',
              title: 'Zero Critical CVEs',
              metric: '100%',
              description:
                'Enforced strict typing, automated contract tests, and defense-in-depth input validation across services.',
              size: 'third',
              tone: 'surface',
              icon: 'shield',
              badge: 'Hardened',
            },
            {
              id: uid('bt-5'),
              eyebrow: 'Leadership',
              title: 'Cross-Functional Mentorship',
              metric: '8+',
              description:
                'Partnered with product, design, and platform squads to raise code review and architecture standards.',
              size: 'third',
              tone: 'surface',
              icon: 'compass',
              badge: 'Mentoring',
            },
          ],
        },
      };
    case 'impact_spotlight':
      return {
        id: uid('spotlight'),
        type: 'impact_spotlight',
        title: 'Selected Case Studies',
        subtitle:
          'Deep dives into problem framing, architecture, and measurable outcomes',
        visible: true,
        span: 'full',
        styleVariant: 'minimal',
        data: {
          items: [
            {
              id: uid('sp-1'),
              eyebrow: 'Flagship Platform',
              title: 'Realtime Collaboration & Publishing Engine',
              subtitle:
                'Unified web and edge publishing pipeline engineered for instant authoring and zero-jank reading.',
              role: 'Staff Software Engineer',
              period: '2024 — Present',
              challenge:
                'Legacy services suffered from 450ms p95 API spikes and fragmented UI patterns across desktop and mobile clients.',
              architecture:
                'Re-architected the API tier in Rust (Axum) with typed DTO contracts, edge caching, and a token-driven Next.js design system.',
              outcome:
                'Cut p95 latency by 72%, improved Core Web Vitals to 98/100, and doubled weekly publishing throughput.',
              metrics: [
                { value: '-72%', label: 'p95 API Latency' },
                { value: '98/100', label: 'Performance Score' },
                { value: '2.1x', label: 'Publishing Velocity' },
              ],
              techStack: [
                'Rust',
                'Axum',
                'TypeScript',
                'Next.js',
                'PostgreSQL',
                'Redis',
              ],
              liveUrl: 'https://example.com',
              repoUrl: 'https://github.com/example/platform',
            },
          ],
        },
      };
    case 'tech_stack':
      return {
        id: uid('specs'),
        type: 'tech_stack',
        title: 'Technical Specifications',
        subtitle: 'Core competencies and daily production ecosystem',
        visible: true,
        span: 'full',
        styleVariant: 'minimal',
        data: {
          columns: 3,
          groups: [
            {
              id: uid('ts-1'),
              category: 'Languages & Runtime',
              summary: 'Strongly typed systems and modern web foundations',
              items: [
                { name: 'TypeScript', tier: 'core', note: '5+ yrs' },
                { name: 'Rust', tier: 'core', note: 'Systems & APIs' },
                { name: 'Go', tier: 'proficient' },
                { name: 'Python', tier: 'proficient' },
                { name: 'SQL', tier: 'core' },
                { name: 'Swift', tier: 'familiar' },
              ],
            },
            {
              id: uid('ts-2'),
              category: 'Product & Interface',
              summary: 'Accessible interfaces with native-level polish',
              items: [
                { name: 'React / Next.js', tier: 'core' },
                { name: 'Design Systems', tier: 'core' },
                { name: 'Tailwind & SCSS', tier: 'core' },
                { name: 'Web Performance', tier: 'proficient' },
                { name: 'Accessibility (WCAG)', tier: 'proficient' },
                { name: 'WebGL / Motion', tier: 'familiar' },
              ],
            },
            {
              id: uid('ts-3'),
              category: 'Infrastructure & Data',
              summary: 'Observable, resilient cloud deployments',
              items: [
                { name: 'PostgreSQL', tier: 'core' },
                { name: 'MongoDB', tier: 'proficient' },
                { name: 'Docker & CI/CD', tier: 'core' },
                { name: 'Redis', tier: 'proficient' },
                { name: 'OpenTelemetry', tier: 'proficient' },
                { name: 'Kubernetes', tier: 'familiar' },
              ],
            },
          ],
        },
      };
    case 'quote_manifesto':
      return {
        id: uid('quote'),
        type: 'quote_manifesto',
        title: '',
        subtitle: '',
        visible: true,
        span: 'full',
        styleVariant: 'minimal',
        data: {
          eyebrow: 'Engineering Philosophy',
          quote:
            'Simplicity is earned through ruthless clarity in architecture and deep empathy for the person using what we build.',
          author: 'Alex Morgan',
          role: 'Principal Product Engineer',
          align: 'center',
        },
      };
    case 'credentials_bar':
      return {
        id: uid('creds'),
        type: 'credentials_bar',
        title: 'Credentials & Specs',
        subtitle:
          'Academic foundation, languages, certifications, and recognition',
        visible: true,
        span: 'full',
        styleVariant: 'minimal',
        data: {
          items: [
            {
              id: uid('cr-1'),
              kind: 'education',
              title: 'B.S. in Computer Science',
              organization: 'State University of Technology',
              period: '2016 — 2020',
              detail:
                'Distributed Systems & Human-Computer Interaction · First Class Honours',
            },
            {
              id: uid('cr-2'),
              kind: 'language',
              title: 'English',
              organization: 'Full Professional Proficiency',
              period: 'C1 / IELTS 7.5',
              detail:
                'Technical writing, architecture reviews, and keynote presentations',
              proficiency: 5,
            },
            {
              id: uid('cr-3'),
              kind: 'certification',
              title: 'Cloud Solutions Architect',
              organization: 'Cloud Native Certification Board',
              period: '2024',
              detail:
                'High-availability systems, zero-trust security, and FinOps',
            },
            {
              id: uid('cr-4'),
              kind: 'award',
              title: 'Engineering Excellence Award',
              organization: 'Annual Product Summit',
              period: '2025',
              detail:
                'Recognized for cross-platform latency reduction and UX craft',
            },
          ],
        },
      };
    case 'rich_canvas':
      return {
        id: uid('rich'),
        type: 'rich_canvas',
        title: 'Góc Sáng Chế Tự Do',
        subtitle:
          'Viết bất kỳ điều gì bạn muốn chia sẻ với nhà tuyển dụng hoặc cộng đồng',
        visible: true,
        span: 'full',
        styleVariant: 'card',
        data: {
          html: '<h3>Triết lý làm việc của mình</h3><p>Mình tin rằng sản phẩm tuyệt vời đến từ sự kết hợp giữa <strong>kiến trúc kỹ thuật vững chắc</strong> và <em>trải nghiệm người dùng tinh tế</em>.</p><blockquote>“Build things people genuinely love using.”</blockquote>',
        },
      };
    case 'experience':
      return {
        id: uid('exp'),
        type: 'experience',
        title: 'Kinh Nghiệm Làm Việc',
        subtitle: 'Hành trình xây dựng sản phẩm và đóng góp kỹ thuật',
        visible: true,
        span: 'full',
        styleVariant: 'card',
        data: {
          items: [
            {
              id: uid('exp-item'),
              role: 'Senior Full-Stack Engineer',
              company: 'CNC Studio',
              period: '2023 — Hiện tại',
              location: 'Hà Nội / Remote',
              description:
                'Thiết kế và phát triển hệ thống web hiệu năng cao bằng Rust (Axum) & Next.js TypeScript.',
              highlights: [
                'Chuyển đổi API backend sang Rust giúp giảm 70% độ trễ p95.',
                'Xây dựng hệ thống thiết kế UI dùng chung cho Web & Lynx Mobile.',
              ],
              link: '',
            },
          ],
        },
      };
    case 'projects':
      return {
        id: uid('proj'),
        type: 'projects',
        title: 'Dự Án Nổi Bật',
        subtitle: 'Những sản phẩm tâm huyết đã ra mắt',
        visible: true,
        span: 'full',
        styleVariant: 'card',
        data: {
          items: [
            {
              id: uid('proj-item'),
              name: 'CNC Blog & Interactive CV Platform',
              role: 'Creator & Lead Engineer',
              period: '2026',
              description:
                'Nền tảng blog kết hợp studio sáng chế CV cá nhân với API thuần Rust, Next.js và ứng dụng LynxJS.',
              imageUrl: '',
              techStack: ['Rust', 'Axum', 'Next.js', 'MongoDB', 'TypeScript'],
              liveUrl: 'http://localhost:3000',
              repoUrl: '',
              featured: true,
            },
          ],
        },
      };
    case 'skills':
      return {
        id: uid('skills'),
        type: 'skills',
        title: 'Kỹ Năng & Công Nghệ',
        subtitle: 'Hệ sinh thái công nghệ sử dụng hàng ngày',
        visible: true,
        span: 'half',
        styleVariant: 'bordered',
        data: {
          displayMode: 'tags',
          groups: [
            {
              id: uid('sg'),
              category: 'Backend & Systems',
              items: [
                { name: 'Rust / Axum', level: 92 },
                { name: 'Node.js', level: 88 },
                { name: 'MongoDB', level: 85 },
              ],
            },
            {
              id: uid('sg'),
              category: 'Frontend & UI',
              items: [
                { name: 'TypeScript', level: 95 },
                { name: 'Next.js / React', level: 93 },
                { name: 'Tailwind & SCSS', level: 90 },
              ],
            },
          ],
        },
      };
    case 'education':
      return {
        id: uid('edu'),
        type: 'education',
        title: 'Học Vấn & Chứng Chỉ',
        subtitle: 'Nền tảng học thuật và đào tạo',
        visible: true,
        span: 'half',
        styleVariant: 'bordered',
        data: {
          items: [
            {
              id: uid('edu-item'),
              school: 'Đại học Bách Khoa',
              degree: 'Kỹ sư Khoa học Máy tính',
              period: '2016 — 2021',
              description:
                'Chuyên ngành Hệ thống phân tán & Kỹ thuật phần mềm.',
              gpa: '3.6 / 4.0',
            },
          ],
        },
      };
    case 'metrics':
      return {
        id: uid('metrics'),
        type: 'metrics',
        title: 'Con Số Ấn Tượng',
        subtitle: 'Tóm tắt tác động qua các con số',
        visible: true,
        span: 'full',
        styleVariant: 'accent',
        data: {
          items: [
            {
              id: uid('m1'),
              value: '5+',
              label: 'Năm kinh nghiệm',
              detail: 'Full-stack & Systems',
            },
            {
              id: uid('m2'),
              value: '25+',
              label: 'Sản phẩm ra mắt',
              detail: 'Web, API & Mobile',
            },
            {
              id: uid('m3'),
              value: '99.9%',
              label: 'Uptime hệ thống',
              detail: 'Production Rust services',
            },
          ],
        },
      };
    case 'gallery':
      return {
        id: uid('gallery'),
        type: 'gallery',
        title: 'Bộ Sưu Tập & Khoảnh Khắc',
        subtitle: 'Ảnh sản phẩm, thiết kế hoặc góc làm việc',
        visible: true,
        span: 'full',
        styleVariant: 'card',
        data: {
          columns: 2,
          items: [
            {
              id: uid('gal-1'),
              imageUrl:
                'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=80',
              caption: 'Không gian sáng tạo & lập trình mỗi ngày',
              linkUrl: '',
            },
            {
              id: uid('gal-2'),
              imageUrl:
                'https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=900&q=80',
              caption: 'Kiến trúc mã nguồn sạch và tối ưu hiệu năng',
              linkUrl: '',
            },
          ],
        },
      };
    case 'callout':
      return {
        id: uid('callout'),
        type: 'callout',
        title: 'Cùng Tạo Nên Điều Tuyệt Vời',
        subtitle: '',
        visible: true,
        span: 'full',
        styleVariant: 'accent',
        data: {
          emoji: '✨',
          heading: 'Sẵn sàng cho các cơ hội hợp tác & dự án đột phá',
          text: 'Nếu bạn đang tìm một người đồng hành tâm huyết cho sản phẩm tiếp theo hoặc muốn trao đổi về công nghệ, đừng ngại gửi lời nhắn nhé.',
          buttonLabel: 'Liên hệ ngay',
          buttonUrl: 'mailto:hello@example.com',
        },
      };
    case 'links':
      return {
        id: uid('links'),
        type: 'links',
        title: 'Liên Kết Quan Trọng',
        subtitle: 'Nơi bạn có thể khám phá thêm về mình',
        visible: true,
        span: 'half',
        styleVariant: 'card',
        data: {
          items: [
            {
              id: uid('lnk-1'),
              title: 'GitHub Open Source',
              subtitle: 'Mã nguồn mở, thư viện Rust & TypeScript',
              url: 'https://github.com',
              badge: 'Code',
            },
            {
              id: uid('lnk-2'),
              title: 'Bài viết kỹ thuật trên CNC Blog',
              subtitle: 'Chia sẻ kinh nghiệm thiết kế hệ thống',
              url: '/',
              badge: 'Blog',
            },
          ],
        },
      };
    case 'custom_cards':
      return {
        id: uid('cards'),
        type: 'custom_cards',
        title: 'Góc Tự Chế: Giải Thưởng & Sở Thích',
        subtitle:
          'Tự do biến tấu thành danh sách dịch vụ, thành tích, sách yêu thích hoặc gear setup',
        visible: true,
        span: 'full',
        styleVariant: 'card',
        data: {
          columns: 3,
          items: [
            {
              id: uid('cc-1'),
              badge: 'Open Source',
              title: 'Contributor & Maintainer',
              subtitle: 'Rust & Web Tooling',
              body: 'Đóng góp công cụ tự động hoá build và tối ưu hóa runtime cho cộng đồng developer.',
              linkText: 'Xem thêm',
              linkUrl: '',
            },
            {
              id: uid('cc-2'),
              badge: 'Speaking',
              title: 'Tech Meetup Speaker',
              subtitle: 'Architecture & Performance',
              body: 'Chia sẻ thực chiến về hành trình chuyển đổi backend sang Rust và trải nghiệm LynxJS.',
              linkText: '',
              linkUrl: '',
            },
            {
              id: uid('cc-3'),
              badge: 'Now Reading',
              title: 'Designing Data-Intensive Applications',
              subtitle: 'Martin Kleppmann',
              body: 'Cuốn sách gối đầu giường về hệ thống phân tán và lưu trữ bền vững.',
              linkText: '',
              linkUrl: '',
            },
          ],
        },
      };
  }
}

export interface ICvTemplatePreset {
  id: string;
  name: string;
  description: string;
  build: (current: ICvProfile) => ICvProfile;
}

export const CV_TEMPLATES: ICvTemplatePreset[] = [
  {
    id: 'apple-keynote',
    name: 'Apple Keynote Engineer',
    description:
      'Bố cục Apple Showcase với Keynote Hero, Floating Liquid Glass bar, Bento Grid, Case Study & Tech Specs',
    build: (current) => ({
      ...current,
      headline: current.headline || 'Staff Software & Product Engineer',
      tagline:
        current.tagline ||
        'Crafting fast, resilient systems and unmistakable user experiences.',
      bio:
        current.bio ||
        'Systems-minded product engineer focused on sub-20ms backend architectures, refined design systems, and end-to-end delivery from first sketch to production telemetry.',
      availability:
        current.availability || 'Open to Staff / Principal roles & advisory',
      theme: {
        ...current.theme,
        layout: 'apple',
        accentColor: '#0071e3',
        coverStyle: 'apple_mesh',
        showPosts: true,
        compactMode: false,
        themePreset: 'sync',
        accentMode: 'preset',
        visitorPolarity: 'auto',
      },
      blocks: [
        createDefaultBlock('apple_bento'),
        createDefaultBlock('impact_spotlight'),
        {
          ...createDefaultBlock('experience'),
          title: 'Experience',
          subtitle: 'Leadership roles and technical milestones',
          styleVariant: 'card',
          data: {
            items: [
              {
                id: uid('exp-apple-1'),
                role: 'Staff Full-Stack Engineer',
                company: 'Northstar Systems',
                period: '2023 — Present',
                location: 'Remote / Global',
                description:
                  'Lead architecture across high-throughput APIs and unified cross-platform UI foundations.',
                highlights: [
                  'Reduced p95 API latency by 72% after migrating core hot paths to Rust (Axum).',
                  'Established an Apple-HIG-inspired semantic token system supporting Light, Dark, and High Contrast modes.',
                ],
                link: 'https://example.com',
              },
              {
                id: uid('exp-apple-2'),
                role: 'Senior Product Engineer',
                company: 'Meridian Labs',
                period: '2020 — 2023',
                location: 'San Francisco / Hybrid',
                description:
                  'Owned collaborative authoring tools and real-time analytics dashboards for 120k+ monthly creators.',
                highlights: [
                  'Designed modular block studio architecture adopted across 4 product surfaces.',
                  'Mentored 6 engineers on TypeScript rigor, performance profiling, and automated testing.',
                ],
                link: '',
              },
            ],
          },
        },
        createDefaultBlock('tech_stack'),
        createDefaultBlock('quote_manifesto'),
        createDefaultBlock('credentials_bar'),
        {
          ...createDefaultBlock('callout'),
          title: '',
          subtitle: '',
          styleVariant: 'accent',
          data: {
            emoji: '✦',
            heading: 'Let’s build something remarkable together',
            text: 'Available for staff engineering roles, technical architecture reviews, and select product collaborations.',
            buttonLabel: 'Get in touch',
            buttonUrl: 'mailto:hello@example.com',
          },
        },
      ],
    }),
  },
  {
    id: 'software-engineer',
    name: 'Software Engineer',
    description:
      'Bố cục Split hiện đại với Metrics, Kinh nghiệm, Dự án, Kỹ năng & Học vấn',
    build: (current) => ({
      ...current,
      headline: current.headline || 'Full-Stack Rust & TypeScript Engineer',
      tagline:
        current.tagline ||
        'Building resilient systems, fast APIs, and thoughtful web experiences.',
      availability: current.availability || 'Open to senior roles & advisory',
      theme: {
        ...current.theme,
        layout: 'split',
        accentColor: '#3538cd',
        coverStyle: 'grid',
        showPosts: true,
        themePreset: 'sync',
        accentMode: 'preset',
        visitorPolarity: 'auto',
      },
      blocks: [
        createDefaultBlock('metrics'),
        createDefaultBlock('experience'),
        createDefaultBlock('projects'),
        createDefaultBlock('skills'),
        createDefaultBlock('education'),
        createDefaultBlock('callout'),
      ],
    }),
  },
  {
    id: 'creative-bento',
    name: 'Creative Builder (Bento)',
    description:
      'Lưới Bento mô-đun đầy sáng tạo với Rich Canvas, Dự án, Ảnh & Link-in-Bio',
    build: (current) => ({
      ...current,
      headline: current.headline || 'Product Designer & Creative Technologist',
      tagline:
        current.tagline ||
        'Crafting expressive digital products at the intersection of design and code.',
      availability:
        current.availability || 'Available for select collaborations',
      theme: {
        ...current.theme,
        layout: 'bento',
        accentColor: '#6941c6',
        coverStyle: 'aurora',
        showPosts: true,
        themePreset: 'sync',
        accentMode: 'preset',
        visitorPolarity: 'auto',
      },
      blocks: [
        { ...createDefaultBlock('metrics'), span: 'full' },
        { ...createDefaultBlock('rich_canvas'), span: 'half' },
        { ...createDefaultBlock('links'), span: 'half' },
        { ...createDefaultBlock('projects'), span: 'full' },
        { ...createDefaultBlock('gallery'), span: 'full' },
        { ...createDefaultBlock('custom_cards'), span: 'full' },
        { ...createDefaultBlock('callout'), span: 'full' },
      ],
    }),
  },
  {
    id: 'editorial-writer',
    name: 'Editorial & Minimal CV',
    description:
      'Phong cách báo chí tối giản, chuẩn in ấn PDF và tôn vinh bài viết cá nhân',
    build: (current) => ({
      ...current,
      headline: current.headline || 'Technical Writer & Software Architect',
      tagline:
        current.tagline ||
        'Turning complex engineering lessons into clear stories and lasting software.',
      availability: current.availability || 'Open to speaking & consulting',
      theme: {
        ...current.theme,
        layout: 'editorial',
        accentColor: '#c11574',
        coverStyle: 'editorial',
        showPosts: true,
        themePreset: 'sync',
        accentMode: 'preset',
        visitorPolarity: 'auto',
      },
      blocks: [
        createDefaultBlock('rich_canvas'),
        createDefaultBlock('experience'),
        createDefaultBlock('custom_cards'),
        createDefaultBlock('skills'),
        createDefaultBlock('education'),
      ],
    }),
  },
  {
    id: 'blank-canvas',
    name: 'Trang Trắng Tự Do',
    description:
      'Bắt đầu với một khung Rich Canvas trắng để bạn hoàn toàn tự sáng chế từ đầu',
    build: (current) => ({
      ...current,
      theme: {
        ...current.theme,
        layout: 'bento',
        accentColor: current.theme.accentColor || '#0071e3',
        coverStyle: 'minimal',
        themePreset: 'sync',
        accentMode: 'preset',
        visitorPolarity: 'auto',
      },
      blocks: [createDefaultBlock('rich_canvas')],
    }),
  },
];
