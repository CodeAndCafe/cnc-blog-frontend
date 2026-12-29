import { TEAM_USERNAMES } from '@/lib/about/meta';

import { type IAboutCopy, MEMBER_ACCENTS } from './types';

export const ABOUT_COPY_VI: IAboutCopy = {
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
      'Hồ Thanh Phước phụ trách UI/UX và Frontend, Nguyễn Đắc Khôi Nguyên lo tầng lõi Go 1.26 cùng dữ liệu, Lương Minh Hiếu nối full-stack và quy trình phát hành. Xoay mô hình 3D bên dưới hoặc mở thẳng phòng thử để xem cách nhóm viết code thật.',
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
      nguyen: 'Nguyên · Hàng đợi Go & Valkey',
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
        cardMeta: 'TanStack Start · Tailwind CSS · 14 themes',
        dragHint: 'Kéo thẻ để thử phản hồi lò xo',
        buttonLabel: 'Thử độ nảy',
        toggleLabel: 'Kính mờ',
        segments: ['Bài viết', 'Phỏng vấn', 'CV'],
        curveTitle: 'Đường cong phản hồi x(t) trong 1.2s',
      },
    },
    nguyen: {
      title: 'Mô phỏng luồng xử lý Go 1.26 & Valkey 9',
      subtitle:
        'Tăng tải req/s, đổi số Go worker goroutine, kích thước pgx/v5 pool PostgreSQL và tỉ lệ trúng cache Valkey 9 để quan sát p95, p99 và hàng đợi.',
      loadLabel: 'Tải vào (req/s)',
      workersLabel: 'Goroutine worker',
      poolLabel: 'Pool pgx/v5 PostgreSQL',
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
        router: 'Go ServeMux',
        cache: 'Valkey 9 Cache',
        workers: 'Go Workers',
        pgPool: 'pgx/v5 Pool',
        egress: 'Phản hồi 200/503',
      },
    },
    hieu: {
      title: 'Kiểm tra trạng thái thực tế Code & Cafe',
      subtitle:
        'Gửi yêu cầu đo độ trễ thật tới TanStack Start và Go 1.26 API đang chạy, đồng thời lần theo đường đi yêu cầu qua Valkey 9 xuống PostgreSQL 18.',
      pingButtonLabel: 'Đo stack đang chạy',
      pingingLabel: 'Đang đo...',
      autoPollLabel: 'Tự đo mỗi 5s',
      flowsLabel: 'Luồng yêu cầu thực tế',
      flows: {
        ssrBlog: {
          label: 'Blog SSR',
          summary:
            'TanStack Start dựng HTML (cache SSR cho /app, /about) và gọi Go API qua lớp cache Valkey 9 / PostgreSQL 18.',
          hops: [
            'Trình duyệt',
            'TanStack Start SSR',
            'Go API /api/posts',
            'Valkey 9 / PG 18',
          ],
        },
        sseMessenger: {
          label: 'Messenger SSE',
          summary:
            'Tin nhắn lưu xuống PostgreSQL rồi đẩy qua Valkey Pub/Sub tới SSE hub cho mọi tab web và app Android.',
          hops: [
            'Giao diện chat',
            'POST /api/chat',
            'Valkey Pub/Sub + SSE',
            'PostgreSQL 18',
          ],
        },
        oidcPkce: {
          label: 'Rauthy OIDC PKCE',
          summary:
            'Đăng nhập qua CNC SSO (Rauthy OIDC PKCE), xác thực verifier một lần bằng GETDEL trên Valkey và cấp JWT mang mã jti.',
          hops: ['Client', 'Rauthy OIDC', 'Go Callback + GETDEL', 'JWT (jti)'],
        },
        lynxAndroid: {
          label: 'Android ReactLynx',
          summary:
            'App Android APK v1.2.11 (ReactLynx + Kotlin) gọi thẳng Go 1.26 API và tải tệp media từ SeaweedFS S3.',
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
        uptime: 'Uptime Go API',
        payloadToggle: 'Xem JSON phản hồi',
        emptyProbeHint: 'Bấm nút đo để gửi yêu cầu thật tới endpoint sức khỏe.',
      },
    },
  },
  architecture: {
    kicker: 'Sản phẩm chung',
    title: 'Kiến trúc 5 tầng của Code & Cafe',
    subtitle:
      'Blog kỹ thuật, Messenger SSE kèm gọi Video LiveKit, mục phỏng vấn, CV Studio và App Android APK v1.2.11 chạy chung trên năm tầng hệ thống.',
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
          'TanStack Start SSR và App Android APK v1.2.11 (ReactLynx + Kotlin) đồng bộ 14 theme sáng/tối và 3 ngôn ngữ.',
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
          'Cache HTML SSR ở Nitro cho /app và /about (5p fresh / 24h stale), còn bản Android gói offline ReactLynx kèm bong bóng chat Kotlin.',
        contributors: ['phuoc', 'hieu'],
        livePath: '/app',
        liveLabel: 'Mở trang tải APK',
      },
      {
        id: 'realtime',
        index: 2,
        code: 'L2',
        title: 'Realtime SSE & LiveKit Media',
        subtitle:
          'Messenger, đính kèm S3, sticker, thông báo và gọi Audio/Video HD đồng bộ qua SSE và LiveKit SFU.',
        protocol: 'HTTP/1.1 SSE · Valkey Pub/Sub · WebRTC',
        stackTags: [
          'Valkey Pub/Sub',
          'EventSource SSE',
          'LiveKit SFU v1.14',
          'PresenceHub',
        ],
        decision:
          'SSE đi qua Cloudflare lành để đẩy chat và trạng thái online, còn WebRTC gọi Video HD đi thẳng qua LiveKit SFU với khung hình Fit-to-frame.',
        contributors: ['nguyen', 'phuoc'],
        livePath: '/messenger',
        liveLabel: 'Mở Messenger',
      },
      {
        id: 'rust-core',
        index: 3,
        code: 'L3',
        title: 'API lõi Go 1.26',
        subtitle:
          'Binary Go 1.26 biên dịch tĩnh (CGO_ENABLED=0) gánh 6 nhóm route ServeMux và 10 package nghiệp vụ.',
        protocol: 'REST JSON · Go 1.26 · CGO_ENABLED=0',
        stackTags: [
          'Go 1.26',
          'net/http ServeMux',
          '6 Route Groups',
          'Lua Rate Limit',
        ],
        decision:
          'Một binary Go thuần không CGO giúp kiểm soát giới hạn body từng nhóm route, dễ bảo trì và giữ RAM gọn nhẹ.',
        contributors: ['nguyen', 'hieu'],
        livePath: '/interviews',
        liveLabel: 'Xem mục phỏng vấn',
      },
      {
        id: 'security',
        index: 4,
        code: 'L4',
        title: 'CNC SSO & bảo mật',
        subtitle:
          'Đăng nhập Rauthy OIDC PKCE qua Valkey GETDEL, thu hồi JWT jti và lọc dữ liệu đầu vào.',
        protocol: 'OIDC PKCE · Valkey GETDEL · JWT jti',
        stackTags: [
          'Rauthy OIDC',
          'PKCE S256',
          'JWT jti',
          'Cloudflare WAF',
          'bcrypt',
        ],
        decision:
          'Tách xác thực CNC SSO (không lưu mật khẩu SSO ở blog DB, dùng bcrypt cho tài khoản thường), xóa PKCE verifier 1 lần bằng GETDEL và thu hồi JWT tức thì theo jti.',
        contributors: ['nguyen', 'hieu'],
        livePath: '/cv-studio',
        liveLabel: 'Mở khu vực CV Studio',
      },
      {
        id: 'data-runtime',
        index: 5,
        code: 'L5',
        title: 'Dữ liệu, cache & vận hành',
        subtitle:
          'PostgreSQL 18 (14 bảng UUID v7), Valkey 9 Private, SeaweedFS S3 chạy gọn trong Coolify.',
        protocol: 'PostgreSQL 18 · Valkey 9 · SeaweedFS S3',
        stackTags: [
          'PostgreSQL 18',
          'UUID v7 / pgx',
          'Valkey 9',
          'SeaweedFS S3',
          'Coolify',
        ],
        decision:
          'Tách dữ liệu nguồn (PostgreSQL 18 UUID v7 + SeaweedFS S3) khỏi container và Valkey 9 fail-open (bài viết 7 ngày, CV vĩnh viễn TTL 0), deploy tự động qua Coolify và GHCR.',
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
          'Thiết kế hệ thống component 14 theme sáng/tối cho blog, CV Studio và Messenger trên TanStack Start (Tailwind CSS 3) lẫn ReactLynx.',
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
          'Xây dựng tầng lõi Go 1.26, PostgreSQL 18 (UUID v7), Valkey 9 và kênh đẩy tin realtime SSE cho Code & Cafe. Chú trọng độ trễ thấp, fail-open và an toàn phiên đăng nhập.',
        codeAndCafeFocus:
          'Phát triển API Go 1.26, pool pgx/v5, chiến lược cache Valkey 9, Pub/Sub SSE Messenger và luồng Rauthy OIDC PKCE.',
        skills: [
          'Go',
          'PostgreSQL 18',
          'Valkey 9',
          'SSE',
          'OIDC Security',
          'Rust',
        ],
        labId: 'nguyen',
        labShortLabel: 'Lab Go & Valkey',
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
          'Nối mảng web TanStack Start, app Android ReactLynx/Kotlin và Go 1.26 API thành luồng chạy thống nhất, phụ trách LiveKit, SeaweedFS S3, Coolify CI/CD và tiến độ bàn giao.',
        codeAndCafeFocus:
          'Kết nối full-stack cho mục phỏng vấn, CV Studio, gọi video LiveKit, SeaweedFS S3, Coolify và phát hành web lẫn APK Android.',
        skills: [
          'TypeScript',
          'TanStack Start',
          'Go',
          'ReactLynx',
          'Docker',
          'Coolify',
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
    notePlaceholder: 'Ví dụ: cần trang web quản lý nội bộ kèm chat realtime...',
    tracks: {
      web_product: {
        label: 'Sản phẩm web',
        hint: 'TanStack Start, Tailwind CSS, SEO và bộ component dùng lại',
      },
      realtime_platform: {
        label: 'Hệ thống realtime & API',
        hint: 'Go 1.26, Valkey Pub/Sub + SSE, LiveKit WebRTC và PostgreSQL',
      },
      mobile_app: {
        label: 'Ứng dụng di động',
        hint: 'Android ReactLynx + Kotlin nối chung Go API và SeaweedFS S3',
      },
      arch_review: {
        label: 'Rà soát kiến trúc & hiệu năng',
        hint: 'Đo độ trễ API, tối ưu cache Valkey 9, Tailwind và Coolify CI/CD',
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
        hint: 'Phước (UI/UX), Nguyên (Core Backend) và Hiếu (Full-Stack)',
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
};
