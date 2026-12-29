import { TEAM_USERNAMES } from '@/lib/about/meta';

import { type IAboutCopy, MEMBER_ACCENTS } from './types';

export const ABOUT_COPY_JA: IAboutCopy = {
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
            'Android APK v1.2.10（ReactLynx + Kotlin）が Web と共通の Go 1.26 API と SeaweedFS S3 へ接続します。',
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
      '技術ブログ、SSEメッセンジャーとLiveKit通話、面接体験記、CV Studio、Android APK v1.2.10 を共通の5層構成で運用しています。',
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
          'TanStack Start SSR と Android APK v1.2.10（ReactLynx + Kotlin）が14テーマ・3言語で動作します。',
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
};
