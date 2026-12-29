import { TEAM_USERNAMES } from '@/lib/about/meta';

import { type IAboutCopy, MEMBER_ACCENTS } from './types';

export const ABOUT_COPY_EN: IAboutCopy = {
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
      'Ho Thanh Phuoc owns UI/UX and Frontend, Nguyen Dac Khoi Nguyen runs the Go 1.26 core and data layer, and Luong Minh Hieu ties together full-stack delivery and CI/CD. Drag the 3D model or open each lab to test how we build.',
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
      nguyen: 'Nguyen · Go & Valkey Queue',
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
        cardMeta: 'TanStack Start · Tailwind CSS · 14 Themes',
        dragHint: 'Drag card to feel spring response',
        buttonLabel: 'Trigger spring',
        toggleLabel: 'Glass blur',
        segments: ['Blog', 'Interviews', 'CV'],
        curveTitle: 'Step response x(t) over 1.2s',
      },
    },
    nguyen: {
      title: 'Go 1.26 & Valkey 9 pipeline simulator',
      subtitle:
        'Sweep request rate, Go worker goroutines, pgx/v5 pool connections, and Valkey 9 cache hit rate to inspect p95/p99 latency and backpressure.',
      loadLabel: 'Incoming load (req/s)',
      workersLabel: 'Go workers',
      poolLabel: 'pgx/v5 PG pool',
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
        router: 'Go ServeMux',
        cache: 'Valkey 9 Cache',
        workers: 'Go Workers',
        pgPool: 'pgx/v5 Pool',
        egress: '200 / 503 Egress',
      },
    },
    hieu: {
      title: 'Code & Cafe live stack health probe',
      subtitle:
        'Fire real uncached health probes against TanStack Start and Go 1.26 API, and trace production request paths through Valkey 9 down to PostgreSQL 18.',
      pingButtonLabel: 'Ping live stack',
      pingingLabel: 'Probing...',
      autoPollLabel: 'Auto-poll (5s)',
      flowsLabel: 'Request flow tracer',
      flows: {
        ssrBlog: {
          label: 'SSR Blog',
          summary:
            'TanStack Start renders HTML (Nitro SSR cache for /app and /about) backed by Go API and Valkey 9 / PostgreSQL 18.',
          hops: [
            'Browser',
            'TanStack Start SSR',
            'Go API /api/posts',
            'Valkey 9 / PG 18',
          ],
        },
        sseMessenger: {
          label: 'SSE Messenger',
          summary:
            'Messages persist to PostgreSQL 18 and fan out via Valkey Pub/Sub + SSE to open web tabs and Android.',
          hops: [
            'Chat UI',
            'POST /api/chat',
            'Valkey Pub/Sub + SSE',
            'PostgreSQL 18',
          ],
        },
        oidcPkce: {
          label: 'Rauthy OIDC PKCE',
          summary:
            'CNC SSO runs Rauthy OIDC PKCE verified once via Valkey GETDEL and issues JWT tokens carrying a jti claim.',
          hops: ['Client', 'Rauthy OIDC', 'Go Callback + GETDEL', 'JWT (jti)'],
        },
        lynxAndroid: {
          label: 'Lynx Android APK',
          summary:
            'Android APK v1.2.15 (ReactLynx + Kotlin) connects directly to the shared Go 1.26 API and SeaweedFS S3.',
          hops: [
            'Android APK',
            'ReactLynx + Kotlin',
            'Go 1.26 API',
            'PostgreSQL 18 / S3',
          ],
        },
      },
      endpoints: {
        webHealthLabel: 'TanStack Start Web /api/health',
        apiHealthLabel: 'Go 1.26 API /health',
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
        uptime: 'Go API uptime',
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
      'Technical blog, SSE Messenger with LiveKit HD calls, interview archive, CV Studio, and Android APK v1.2.15 run on one five-layer stack.',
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
          'TanStack Start SSR web app and Android APK v1.2.15 (ReactLynx + Kotlin) sharing 14 themes and 3 languages.',
        protocol: 'HTTPS · SSR · ReactLynx',
        stackTags: [
          'TanStack Start',
          'React 18',
          'Vite 8',
          'Tailwind CSS 3',
          'ReactLynx',
          'Kotlin',
        ],
        decision:
          'Nitro SSR HTML cache serves /app and /about fast (5m fresh / 24h stale), while Android bundles ReactLynx offline with Kotlin chat bubbles.',
        contributors: ['phuoc', 'hieu'],
        livePath: '/app',
        liveLabel: 'Open Android App',
      },
      {
        id: 'realtime',
        index: 2,
        code: 'L2',
        title: 'Realtime SSE & LiveKit Media',
        subtitle:
          'Messenger, S3 media, stickers, notifications, and HD Audio/Video calls stay synced over SSE and LiveKit SFU.',
        protocol: 'HTTP/1.1 SSE · Valkey Pub/Sub · WebRTC',
        stackTags: [
          'Valkey Pub/Sub',
          'EventSource SSE',
          'LiveKit SFU v1.14',
          'PresenceHub',
        ],
        decision:
          'SSE passes cleanly through Cloudflare for chat and presence, while WebRTC HD calls stream directly through LiveKit SFU with fit-to-frame framing.',
        contributors: ['nguyen', 'phuoc'],
        livePath: '/messenger',
        liveLabel: 'Open Messenger',
      },
      {
        id: 'rust-core',
        index: 3,
        code: 'L3',
        title: 'Go 1.26 API Core',
        subtitle:
          'Single statically compiled pure-Go 1.26 binary (CGO_ENABLED=0) organizing 6 ServeMux route groups and 10 handlers.',
        protocol: 'REST JSON · Go 1.26 · CGO_ENABLED=0',
        stackTags: [
          'Go 1.26',
          'net/http ServeMux',
          '6 Route Groups',
          'Lua Rate Limit',
        ],
        decision:
          'One CGO-free Go binary keeps per-route body limits and compression explicit while remaining simple to extend and light on RAM.',
        contributors: ['nguyen', 'hieu'],
        livePath: '/interviews',
        liveLabel: 'Open Interviews',
      },
      {
        id: 'security',
        index: 4,
        code: 'L4',
        title: 'CNC SSO & Security',
        subtitle:
          'Rauthy OIDC PKCE via single-use Valkey GETDEL, JWT jti revocation, parameterized SQL, and HTML sanitization.',
        protocol: 'OIDC PKCE · Valkey GETDEL · JWT jti',
        stackTags: [
          'Rauthy OIDC',
          'PKCE S256',
          'JWT jti',
          'Cloudflare WAF',
          'bcrypt',
        ],
        decision:
          'CNC SSO keeps SSO passwords out of the blog DB (local accounts hash with bcrypt), verifies PKCE once with GETDEL, and revokes tokens by jti on logout.',
        contributors: ['nguyen', 'hieu'],
        livePath: '/cv-studio',
        liveLabel: 'Open Member Studio',
      },
      {
        id: 'data-runtime',
        index: 5,
        code: 'L5',
        title: 'Data, Cache & Runtime Ops',
        subtitle:
          'PostgreSQL 18 (14 UUID v7 tables), Valkey 9 Private, and SeaweedFS S3 managed inside Coolify.',
        protocol: 'PostgreSQL 18 · Valkey 9 · SeaweedFS S3',
        stackTags: [
          'PostgreSQL 18',
          'UUID v7 / pgx',
          'Valkey 9',
          'SeaweedFS S3',
          'Coolify',
        ],
        decision:
          'Origin data (PostgreSQL 18 UUID v7 + SeaweedFS S3) stays separated from containers and fail-open Valkey 9 (posts 7d, public CVs permanent TTL 0), deployed via Coolify and GHCR.',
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
          '14 light/dark theme system and components for the blog, CV Studio, and Messenger on TanStack Start (Tailwind CSS 3) and ReactLynx.',
        skills: [
          'UI/UX',
          'Design System',
          'TanStack Start',
          'React 18',
          'TypeScript',
          'Tailwind CSS',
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
          'Builds the Go 1.26 backend, PostgreSQL 18 (UUID v7), Valkey 9 caching, and SSE realtime hub powering Code & Cafe. Focuses on low latency, fail-open reliability, and session security.',
        codeAndCafeFocus:
          'Go 1.26 APIs, pgx/v5 pooling, Valkey 9 caching strategies, Messenger SSE fan-out, and Rauthy OIDC PKCE security.',
        skills: [
          'Go',
          'PostgreSQL 18',
          'Valkey 9',
          'SSE',
          'OIDC Security',
          'Rust',
        ],
        labId: 'nguyen',
        labShortLabel: 'Go & Valkey Lab',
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
          'Connects TanStack Start web, ReactLynx/Kotlin Android, and Go 1.26 APIs into one shipping pipeline while handling LiveKit, SeaweedFS S3, and Coolify CI/CD.',
        codeAndCafeFocus:
          'Full-stack integration for Interviews, CV Studio, LiveKit HD video calls, SeaweedFS S3 storage, Coolify, and web/Android releases.',
        skills: [
          'TypeScript',
          'TanStack Start',
          'Go',
          'ReactLynx',
          'Docker',
          'Coolify',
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
        hint: 'TanStack Start, Tailwind CSS, SEO, and reusable components',
      },
      realtime_platform: {
        label: 'Realtime & Core API',
        hint: 'Go 1.26, Valkey Pub/Sub + SSE, LiveKit WebRTC, and PostgreSQL',
      },
      mobile_app: {
        label: 'Mobile App',
        hint: 'Android ReactLynx + Kotlin sharing Go APIs and SeaweedFS S3',
      },
      arch_review: {
        label: 'Architecture Review',
        hint: 'API latency profiling, Valkey 9 caching, Tailwind, and Coolify CI/CD',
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
        hint: 'Phuoc (UI/UX), Nguyen (Core Backend), and Hieu (Full-Stack)',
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
};
