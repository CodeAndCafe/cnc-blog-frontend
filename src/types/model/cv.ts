import type { IPostItem } from './posts';

export type CvLayoutPreset = 'editorial' | 'split' | 'bento' | 'minimal';
export type CvCoverStyle = 'editorial' | 'aurora' | 'grid' | 'minimal';
export type CvBlockSpan = 'full' | 'half';
export type CvBlockStyleVariant =
  | 'default'
  | 'card'
  | 'bordered'
  | 'accent'
  | 'minimal';

export type CvBlockType =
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
  { name: 'Royal Purple', hex: '#6941c6' },
  { name: 'Indigo Code', hex: '#3538cd' },
  { name: 'Editorial Rose', hex: '#c11574' },
  { name: 'Ocean Blue', hex: '#026aa2' },
  { name: 'Emerald Leaf', hex: '#027a48' },
  { name: 'Warm Terracotta', hex: '#c4320a' },
] as const;

export const CV_BLOCK_CATALOG: Array<{
  type: CvBlockType;
  label: string;
  shortDesc: string;
}> = [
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
    case 'rich_canvas':
      return {
        id: uid('rich'),
        type: 'rich_canvas',
        title: 'Góc Sáng Chế Tự Do',
        subtitle: 'Viết bất kỳ điều gì bạn muốn chia sẻ với nhà tuyển dụng hoặc cộng đồng',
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
              description: 'Chuyên ngành Hệ thống phân tán & Kỹ thuật phần mềm.',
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
        subtitle: 'Tự do biến tấu thành danh sách dịch vụ, thành tích, sách yêu thích hoặc gear setup',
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
    id: 'software-engineer',
    name: 'Software Engineer',
    description: 'Bố cục Split hiện đại với Metrics, Kinh nghiệm, Dự án, Kỹ năng & Học vấn',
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
    description: 'Lưới Bento mô-đun đầy sáng tạo với Rich Canvas, Dự án, Ảnh & Link-in-Bio',
    build: (current) => ({
      ...current,
      headline: current.headline || 'Product Designer & Creative Technologist',
      tagline:
        current.tagline ||
        'Crafting expressive digital products at the intersection of design and code.',
      availability: current.availability || 'Available for select collaborations',
      theme: {
        ...current.theme,
        layout: 'bento',
        accentColor: '#6941c6',
        coverStyle: 'aurora',
        showPosts: true,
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
    description: 'Phong cách báo chí tối giản, chuẩn in ấn PDF và tôn vinh bài viết cá nhân',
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
    description: 'Bắt đầu với một khung Rich Canvas trắng để bạn hoàn toàn tự sáng chế từ đầu',
    build: (current) => ({
      ...current,
      theme: {
        ...current.theme,
        layout: 'bento',
        coverStyle: 'minimal',
      },
      blocks: [createDefaultBlock('rich_canvas')],
    }),
  },
];
