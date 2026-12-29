import { type CvBlockType, type ICvBlock, uid } from './schema';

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
              period: '2024 - Present',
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
              period: '2016 - 2020',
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
              period: '2023 - Hiện tại',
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
              period: '2016 - 2021',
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
