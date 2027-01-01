import {
  type AboutLocale,
  TEAM_MEMBER_ORDER,
  TEAM_USERNAMES,
  type TeamMemberKey,
} from '@/lib/about/meta';
import { DEFAULT_SITE_URL } from '@/lib/seo/site';

import {
  getLoadedAboutCopy,
  hasAboutCopyLoaded,
  loadAboutCopy,
  registerAboutCopyLocale,
  registerAboutCopyMap,
} from './copy-store';
import { ABOUT_COPY_VI } from './copy-vi';
import type {
  BriefSquadId,
  BriefTimelineId,
  BriefTrackId,
  IAboutCopy,
  IGeneratedBrief,
} from './types';

registerAboutCopyLocale('vi', ABOUT_COPY_VI);

export { hasAboutCopyLoaded, loadAboutCopy, registerAboutCopyMap };

export function getAboutCopy(locale: AboutLocale): IAboutCopy {
  return getLoadedAboutCopy(locale) || ABOUT_COPY_VI;
}

/* ============================================================================
 * Deterministic Project Brief Generator (Balanced across all 3 engineers)
 * ========================================================================== */

const TRACK_STACKS: Record<BriefTrackId, string[]> = {
  web_product: [
    'TanStack Start',
    'React 19',
    'TypeScript',
    'Tailwind CSS 4',
    'Go 1.27',
    'PostgreSQL 18',
  ],
  realtime_platform: [
    'Go 1.27',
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
    'Go 1.27 API',
    'SeaweedFS S3',
  ],
  arch_review: [
    'Go 1.27',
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
        'Xây API Go 1.27, schema PostgreSQL 18 (UUID v7) và bảo mật phiên.',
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
        'Go 1.27 APIs, PostgreSQL 18 (UUID v7) schema, and session security.',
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
        'Go 1.27 API、PostgreSQL 18 (UUID v7) 設計、セッション保護を担当。',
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
      'Tuần 2-4: Phát triển song song giao diện, Go 1.27 API và tích hợp.',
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
      'Weeks 2-4: Build UI, Go 1.27 APIs, and integrations in parallel.',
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
      '2-4週目：UI、Go 1.27 API、結合実装を並行して進行。',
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
