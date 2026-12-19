import {
  type AboutLocale,
  type IAboutTeamPayload,
  type ISanitizedMemberCv,
  type TeamMemberKey,
  ABOUT_METADATA,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_MEMBER_ORDER,
  TEAM_USERNAMES,
} from '@/lib/about/meta';
import { DEFAULT_SITE_URL } from '@/lib/seo/site';

export type {
  AboutLocale,
  IAboutTeamPayload,
  ISanitizedMemberCv,
  TeamMemberKey,
};
export {
  ABOUT_METADATA,
  normalizeAboutLocale,
  sanitizeCvForAbout,
  TEAM_MEMBER_ORDER,
  TEAM_USERNAMES,
};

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
            hops: [
              'Client',
              'Rauthy OIDC',
              'Go Callback + GETDEL',
              'JWT (jti)',
            ],
          },
          lynxAndroid: {
            label: 'Android ReactLynx',
            summary:
              'App Android APK v1.2.2 (ReactLynx + Kotlin) gọi thẳng Go 1.26 API và tải tệp media từ SeaweedFS S3.',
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
          emptyProbeHint:
            'Bấm nút đo để gửi yêu cầu thật tới endpoint sức khỏe.',
        },
      },
    },
    architecture: {
      kicker: 'Sản phẩm chung',
      title: 'Kiến trúc 5 tầng của Code & Cafe',
      subtitle:
        'Blog kỹ thuật, Messenger SSE kèm gọi Video LiveKit, mục phỏng vấn, CV Studio và App Android APK v1.2.2 chạy chung trên năm tầng hệ thống.',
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
            'TanStack Start SSR và App Android APK v1.2.2 (ReactLynx + Kotlin) đồng bộ 14 theme sáng/tối và 3 ngôn ngữ.',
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
      notePlaceholder:
        'Ví dụ: cần trang web quản lý nội bộ kèm chat realtime...',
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
            hops: [
              'Client',
              'Rauthy OIDC',
              'Go Callback + GETDEL',
              'JWT (jti)',
            ],
          },
          lynxAndroid: {
            label: 'Lynx Android APK',
            summary:
              'Android APK v1.2.2 (ReactLynx + Kotlin) connects directly to the shared Go 1.26 API and SeaweedFS S3.',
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
        'Technical blog, SSE Messenger with LiveKit HD calls, interview archive, CV Studio, and Android APK v1.2.2 run on one five-layer stack.',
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
            'TanStack Start SSR web app and Android APK v1.2.2 (ReactLynx + Kotlin) sharing 14 themes and 3 languages.',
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
        'Ho Thanh Phuoc が UI/UX とフロントエンド、Nguyen Dac Khoi Nguyen が Go 1.26 コアとデータ層、Luong Minh Hieu がフルスタック連携と CI/CD を担当します。3Dモデルを操作するか、各ラボで実装を試せます。',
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
        nguyen: 'Nguyen · Go・Valkey キュー',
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
          cardMeta: 'TanStack Start · Tailwind CSS · 14テーマ',
          dragHint: 'カードをドラッグして反発を確認',
          buttonLabel: 'スプリング実行',
          toggleLabel: 'ガラス効果',
          segments: ['記事', '面接記録', 'CV'],
          curveTitle: '1.2秒間のステップ応答 x(t)',
        },
      },
      nguyen: {
        title: 'Go 1.26 & Valkey 9 パイプライン検証',
        subtitle:
          '負荷 req/s、Go ワーカー数、pgx/v5 プール、Valkey 9 キャッシュ命中率を変えて p95/p99 遅延とバックプレッシャーを観察します。',
        loadLabel: '入力負荷 (req/s)',
        workersLabel: 'Go ワーカー数',
        poolLabel: 'pgx/v5 PG プール',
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
          router: 'Go ServeMux',
          cache: 'Valkey 9',
          workers: 'Go Workers',
          pgPool: 'pgx/v5 Pool',
          egress: '200 / 503 応答',
        },
      },
      hieu: {
        title: 'Code & Cafe 実稼働スタック計測プローブ',
        subtitle:
          '稼働中の TanStack Start と Go 1.26 API へ実測リクエストを送り、Valkey 9 から PostgreSQL 18 までの処理経路を確認します。',
        pingButtonLabel: '実稼働を計測',
        pingingLabel: '計測中...',
        autoPollLabel: '5秒ごとに自動計測',
        flowsLabel: 'リクエスト経路トレース',
        flows: {
          ssrBlog: {
            label: 'SSR ブログ',
            summary:
              'TanStack Start が HTML を描画（/app と /about は Nitro キャッシュ）し、Go API・Valkey 9・PostgreSQL 18 と連携します。',
            hops: [
              'ブラウザ',
              'TanStack Start SSR',
              'Go API /api/posts',
              'Valkey 9 / PG 18',
            ],
          },
          sseMessenger: {
            label: 'SSE メッセンジャー',
            summary:
              'PostgreSQL 18 へ保存したメッセージを Valkey Pub/Sub 経由の SSE で Web と Android へ即時配信します。',
            hops: [
              'チャットUI',
              'POST /api/chat',
              'Valkey Pub/Sub + SSE',
              'PostgreSQL 18',
            ],
          },
          oidcPkce: {
            label: 'Rauthy OIDC PKCE',
            summary:
              'CNC SSO で PKCE を検証し Valkey GETDEL で1度だけ消費したうえで、jti 付きの JWT を発行します。',
            hops: [
              'クライアント',
              'Rauthy OIDC',
              'Go Callback + GETDEL',
              'JWT (jti)',
            ],
          },
          lynxAndroid: {
            label: 'Android ReactLynx',
            summary:
              'Android APK v1.2.2（ReactLynx + Kotlin）が Web と共通の Go 1.26 API と SeaweedFS S3 へ接続します。',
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
          uptime: 'Go API 稼働時間',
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
        '技術ブログ、SSEメッセンジャーとLiveKit通話、面接体験記、CV Studio、Android APK v1.2.2 を共通の5層構成で運用しています。',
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
            'TanStack Start SSR と Android APK v1.2.2（ReactLynx + Kotlin）が14テーマ・3言語で動作します。',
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
            'Nitro SSR キャッシュで /app と /about を高速配信し（5分生鮮 / 24時間SWR）、Android版はReactLynxを同梱しつつKotlinでチャットバブルを動かします。',
          contributors: ['phuoc', 'hieu'],
          livePath: '/app',
          liveLabel: 'アプリページを開く',
        },
        {
          id: 'realtime',
          index: 2,
          code: 'L2',
          title: 'SSE リアルタイム・LiveKit 通話層',
          subtitle:
            'メッセンジャー、S3添付、ステッカー、通知、LiveKit SFU による HD 通話を同期します。',
          protocol: 'HTTP/1.1 SSE · Valkey Pub/Sub · WebRTC',
          stackTags: [
            'Valkey Pub/Sub',
            'EventSource SSE',
            'LiveKit SFU v1.14',
            'PresenceHub',
          ],
          decision:
            'Cloudflare 越しの SSE でテキスト・オンライン状態を配信し、音声・映像通話は LiveKit SFU でFit-to-frame表示します。',
          contributors: ['nguyen', 'phuoc'],
          livePath: '/messenger',
          liveLabel: 'メッセンジャーを開く',
        },
        {
          id: 'rust-core',
          index: 3,
          code: 'L3',
          title: 'Go 1.26 コアAPI',
          subtitle:
            'CGO 無効（CGO_ENABLED=0）の単一 Go 1.26 バイナリで 6 つの ServeMux ルートグループと 10 ハンドラを統括します。',
          protocol: 'REST JSON · Go 1.26 · CGO_ENABLED=0',
          stackTags: [
            'Go 1.26',
            'net/http ServeMux',
            '6 Route Groups',
            'Lua Rate Limit',
          ],
          decision:
            'CGOなしの単一バイナリでルートごとのボディ上限や圧縮設定を明確に制御し、低いメモリ消費で保ちやすい構造にしました。',
          contributors: ['nguyen', 'hieu'],
          livePath: '/interviews',
          liveLabel: '面接体験記を見る',
        },
        {
          id: 'security',
          index: 4,
          code: 'L4',
          title: 'CNC SSO・セキュリティ層',
          subtitle:
            'Rauthy OIDC PKCE と Valkey GETDEL、JWT jti 即時失効、パラメータ化 SQL、HTMLサニタイズを担います。',
          protocol: 'OIDC PKCE · Valkey GETDEL · JWT jti',
          stackTags: [
            'Rauthy OIDC',
            'PKCE S256',
            'JWT jti',
            'Cloudflare WAF',
            'bcrypt',
          ],
          decision:
            'CNC SSO で認証を分離し（通常登録は bcrypt ハッシュ）、PKCE を Valkey GETDEL で1回限り検証、ログアウト時は jti で即時失効させます。',
          contributors: ['nguyen', 'hieu'],
          livePath: '/cv-studio',
          liveLabel: 'CV Studio へ',
        },
        {
          id: 'data-runtime',
          index: 5,
          code: 'L5',
          title: 'データ・キャッシュ・運用基盤',
          subtitle:
            'PostgreSQL 18（UUID v7 の14テーブル）、Valkey 9 Private、SeaweedFS S3 を Coolify 上で運用します。',
          protocol: 'PostgreSQL 18 · Valkey 9 · SeaweedFS S3',
          stackTags: [
            'PostgreSQL 18',
            'UUID v7 / pgx',
            'Valkey 9',
            'SeaweedFS S3',
            'Coolify',
          ],
          decision:
            '永続データ（PostgreSQL 18 UUID v7 + SeaweedFS S3）をコンテナと fail-open の Valkey 9（記事7日・公開CV TTL 0）から分離し、Coolify と GHCR で配布します。',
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
            'TanStack Start（Tailwind CSS 3）と ReactLynx における 14 テーマ、ブログ、CV Studio、チャット画面の設計。',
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
            'Go 1.26 バックエンド、PostgreSQL 18（UUID v7）、Valkey 9 キャッシュ、SSE リアルタイム基盤を担当。低遅延、fail-open 設計、認証保護に注力します。',
          codeAndCafeFocus:
            'Go 1.26 API、pgx/v5 プール、Valkey 9 キャッシュ設計、SSE メッセンジャー配信、Rauthy OIDC PKCE 実装。',
          skills: [
            'Go',
            'PostgreSQL 18',
            'Valkey 9',
            'SSE',
            'OIDC Security',
            'Rust',
          ],
          labId: 'nguyen',
          labShortLabel: 'Go・Valkey ラボ',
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
            'TanStack Start、ReactLynx/Kotlin Android、Go 1.26 API の結合と LiveKit・SeaweedFS S3・Coolify CI/CD・進行管理を担当します。',
          codeAndCafeFocus:
            '面接体験記や CV Studio の統合、LiveKit HD 通話、SeaweedFS S3、Coolify 運用、Web/Android リリース整備。',
          skills: [
            'TypeScript',
            'TanStack Start',
            'Go',
            'ReactLynx',
            'Docker',
            'Coolify',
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
          hint: 'TanStack Start、Tailwind CSS、SEO、共通コンポーネント',
        },
        realtime_platform: {
          label: 'リアルタイム・コアAPI',
          hint: 'Go 1.26、Valkey Pub/Sub + SSE、LiveKit WebRTC、PostgreSQL',
        },
        mobile_app: {
          label: 'モバイルアプリ',
          hint: 'Android ReactLynx + Kotlin、Go API・SeaweedFS S3 連携',
        },
        arch_review: {
          label: '設計・性能レビュー',
          hint: 'API遅延計測、Valkey 9 キャッシュ最適化、Tailwind、Coolify CI/CD',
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
          hint: 'Phuoc（UI/UX）・Nguyen（コアバックエンド）・Hieu（フルスタック）',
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
    'Tailwind CSS 3',
    'Go 1.26',
    'PostgreSQL 18',
  ],
  realtime_platform: [
    'Go 1.26',
    'net/http ServeMux',
    'Valkey 9 Pub/Sub',
    'LiveKit SFU',
    'PostgreSQL 18',
    'Rauthy OIDC PKCE',
  ],
  mobile_app: [
    'ReactLynx',
    'Rspeedy',
    'Kotlin',
    'Android APK',
    'Go 1.26 API',
    'SeaweedFS S3',
  ],
  arch_review: [
    'Go 1.26',
    'TanStack Start',
    'Valkey 9',
    'PostgreSQL 18',
    'Coolify / Docker',
    'WebGL2 / Profiling',
  ],
};

const MEMBER_ALLOCATION_FOCUS: Record<
  AboutLocale,
  Record<TeamMemberKey, Record<BriefTrackId, string>>
> = {
  vi: {
    phuoc: {
      web_product:
        'Thiết kế hệ thống component Tailwind CSS, luồng UI và responsive.',
      realtime_platform:
        'Dựng giao diện chat, trạng thái realtime và khung gọi video.',
      mobile_app: 'Thiết kế màn hình ReactLynx và tối ưu thao tác cảm ứng.',
      arch_review: 'Rà bố cục, độ tương phản WCAG và hiệu năng render UI.',
    },
    nguyen: {
      web_product:
        'Xây API Go 1.26, schema PostgreSQL 18 (UUID v7) và bảo mật phiên.',
      realtime_platform:
        'Thiết kế Valkey Pub/Sub + SSE, kiểm soát tải Lua và pool pgx/v5.',
      mobile_app: 'Phát triển REST API dùng chung và xác thực OIDC PKCE.',
      arch_review: 'Đo độ trễ p95/p99, tối ưu cache Valkey 9 và truy vấn SQL.',
    },
    hieu: {
      web_product:
        'Nối frontend với Go API, giữ nhịp review code và Coolify CI/CD.',
      realtime_platform:
        'Ghép luồng LiveKit WebRTC, SSE client, kiểm thử tải và phát hành.',
      mobile_app:
        'Tích hợp bản build Android ReactLynx/Kotlin với Go API và SeaweedFS S3.',
      arch_review: 'Rà hợp đồng API, pipeline đóng gói và kế hoạch nâng cấp.',
    },
  },
  en: {
    phuoc: {
      web_product:
        'Design system Tailwind components, UX flows, and responsive layouts.',
      realtime_platform:
        'Realtime UI state, Messenger views, and video call framing.',
      mobile_app: 'ReactLynx screens, touch ergonomics, and shared UI tokens.',
      arch_review: 'Layout audit, WCAG contrast checks, and render profiling.',
    },
    nguyen: {
      web_product:
        'Go 1.26 APIs, PostgreSQL 18 (UUID v7) schema, and session security.',
      realtime_platform:
        'Valkey Pub/Sub + SSE hub, Lua rate limits, and pgx/v5 pooling.',
      mobile_app: 'Shared REST endpoints and Rauthy OIDC PKCE authentication.',
      arch_review:
        'p95/p99 latency profiling, Valkey 9 caching, and SQL indexing.',
    },
    hieu: {
      web_product: 'End-to-end Go API wiring, code reviews, and Coolify CI/CD.',
      realtime_platform:
        'LiveKit WebRTC integration, client streams, and release.',
      mobile_app:
        'Android ReactLynx/Kotlin pipeline, Go API, and SeaweedFS S3 sync.',
      arch_review: 'API contracts, container packaging, and rollout plan.',
    },
  },
  ja: {
    phuoc: {
      web_product:
        'Tailwindデザインシステム、画面遷移、レスポンシブ実装を担当。',
      realtime_platform:
        'チャットUI、リアルタイム状態表示、通話画面の操作性を担当。',
      mobile_app: 'ReactLynx 画面設計とモバイル操作性の最適化を担当。',
      arch_review: '画面構成、WCAGコントラスト、描画負荷の点検を担当。',
    },
    nguyen: {
      web_product:
        'Go 1.26 API、PostgreSQL 18 (UUID v7) 設計、セッション保護を担当。',
      realtime_platform:
        'Valkey Pub/Sub + SSE、Luaレート制限、pgx/v5プールを担当。',
      mobile_app: 'Web共通 REST API と Rauthy OIDC PKCE 認証を担当。',
      arch_review:
        'p95/p99 計測、Valkey 9 キャッシュ最適化、SQLインデックス改善を担当。',
    },
    hieu: {
      web_product:
        '画面と Go API の結合、コードレビュー、Coolify CI/CD を担当。',
      realtime_platform:
        'LiveKit WebRTC 連携、SSE統合、負荷確認、リリース整備を担当。',
      mobile_app:
        'Android ReactLynx/Kotlin ビルド連携と Go API・S3 統合を担当。',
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
      'Tuần 2-4: Phát triển song song giao diện, Go 1.26 API và tích hợp.',
      'Tuần 5-6: Kiểm thử thực tế, tối ưu độ trễ và triển khai Coolify.',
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
      'Weeks 2-4: Build UI, Go 1.26 APIs, and integrations in parallel.',
      'Weeks 5-6: Real-device QA, latency tuning, and Coolify deployment.',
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
      '2-4週目：UI、Go 1.26 API、結合実装を並行して進行。',
      '5-6週目：実機確認、遅延チューニング、Coolify デプロイ。',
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
