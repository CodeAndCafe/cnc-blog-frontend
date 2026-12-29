import { createDefaultBlock } from './defaults';
import { type ICvProfile, uid } from './schema';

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
                period: '2023 - Present',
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
                period: '2020 - 2023',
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
