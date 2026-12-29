import { resolveServerApiUrl } from '@/lib/seo/server-fetch';
import type { SeoLocale } from '@/lib/seo/site';

export type MobileAppLocale = SeoLocale;

export interface IMobileAppRelease {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  releaseDate: string;
  publishedAt: string;
  fileName: string;
  downloadUrl: string;
  latestUrl: string;
  manifestUrl: string;
  sizeBytes: number;
  sha256: string;
  signerSha256: string;
  minSdk: number;
  targetSdk: number;
  minAndroid: string;
  signingSchemes: string[];
  changelog: Record<MobileAppLocale, string[]>;
}

export const ANDROID_RELEASE_BASE_URL =
  'https://s3.codeandcafe.com/cnc-blog/releases/android';

export const ANDROID_RELEASE_MANIFEST_URL = `${ANDROID_RELEASE_BASE_URL}/latest.json`;

export const ANDROID_RELEASE_LATEST_APK_URL = `${ANDROID_RELEASE_BASE_URL}/codeandcafe-latest.apk`;

export const FALLBACK_MOBILE_RELEASE: IMobileAppRelease = {
  appName: 'Code & Cafe',
  packageId: 'com.codeandcafe.blog',
  versionName: '1.2.11',
  versionCode: 17,
  releaseDate: '2026-12-29',
  publishedAt: '2026-12-29T11:08:57Z',
  fileName: 'codeandcafe-v1.2.11-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.11-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_097_851,
  sha256: 'a56e2f35d4bd8f9b87a906d087b221008aa43ec26adbc8072e2c4586d62932fd',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Ra mắt tab thứ 5 Mini Game với siêu phẩm "Ai Là Tỷ Phú?" (Cờ Tỷ Phú Việt Nam 40 ô chuẩn đầy đủ 15 nhóm luật: kho 32 Nhà / 12 Khách sạn, đấu giá bắt buộc, xây/bán đều, thế chấp 50% / chuộc 55% / phí chuyển nhượng 10%, 3 cách ra Tù, trọn bộ 16 Cơ Hội + 16 Khí Vận, giao dịch và phá sản).',
      'Bổ sung 3 góc nhìn bàn cờ trực tiếp (3D WebGL2 thực thụ có xoay 1 ngón, chụm phóng 2 ngón & fallback Canvas2D 3D; 2.5D Studio nâng cấp; 2D Vuông Góc) cùng 22 đồ họa WebP độc bản.',
      'Hiệu ứng hình ảnh & hoạt ảnh sống động: quân cờ đứng bệ đồng nhảy từng ô quanh góc bằng GPU translate3d, xúc xắc 3D vật lý nảy trọng lực, mưa xu vàng, luồng tiền thuê đường cong Bezier, chấn song sập Nhà Tù, lật thẻ 2 mặt 3D và số tiền cuộn mượt kèm huy hiệu cộng/trừ.',
      'Hỗ trợ chơi đầy đủ cho cả Thành viên đăng ký lẫn Khách (tự đặt biệt danh, gộp thành tích khi đăng nhập), phòng Online SSE mã 6 ký tự và Bảng Xếp Hạng ELO toàn cầu, kèm tối ưu engine clone nhanh gấp 15.6 lần và kéo bàn cờ mượt 60 FPS.',
    ],
    en: [
      'Added the 5th Mini Game tab featuring "Ai La Ty Phu?" (complete 40-tile Vietnamese Monopoly with all 15 official rules: strict 32-house / 12-hotel supply, mandatory auctions, even building/selling, 50% mortgage / 55% unmortgage / 10% mortgage transfer fee, 3 Jail exits, full 16 Chance + 16 Community Chest decks, atomic trades, and bankruptcy).',
      'Delivered 3 live camera views (real-time WebGL2 3D with touch orbit, pinch-zoom, and automatic Canvas2D 3D fallback; upgraded 2.5D Studio; classic 2D) powered by 22 bespoke collector WebP artworks.',
      'Rich tabletop animations and unified Canvas VFX: GPU translate3d corner-hopping pedestal tokens, gravity-bounce 3D dice, gold coin fountains, curved Bezier rent streams, Tile 10 jail bars slam, true 2-sided 3D card flips, and rolling cash counters with delta pills.',
      'Full access for both Registered Members and Guests (editable nickname, stat claim on sign-in), 6-character Online SSE rooms, global ELO Leaderboard, 15.6x faster structural state cloning, and locked 60 FPS pan/drag performance.',
    ],
    ja: [
      '第 5 のタブ「ミニゲーム」を追加し、40 マス完全版のベトナム版モノポリー「Ai La Ty Phu?」を実装（家 32 軒・ホテル 12 軒の上限、強制オークション、均等建設/売却、抵当 50%・解除 55%・譲渡手数料 10%、刑務所 3 通りの脱出、チャンス 16 枚・共同基金 16 枚、交渉、破産まで全 15 ルールを網羅）。',
      '3 つのカメラモード（タッチ回転・ピンチ拡大・自動 Canvas2D フォールバック対応の本格 WebGL2 3D、刷新版 2.5D スタジオ、クラシック 2D）と 22 種の専用 WebP アートワークを搭載。',
      'リッチな演出と統一 Canvas VFX：GPU translate3d による角回りコマ移動、重力バウンド 3D サイコロ、金貨ファウンテン、ベジェ曲線の家賃送金エフェクト、刑務所鉄格子アニメーション、両面 3D カードめくり、残高カウントアップと増減バッジを実装。',
      '登録ユーザーとゲストの両方に対応（ニックネーム変更・ログイン時統合）、6 桁コードのオンライン SSE ルームとグローバル ELO ランキング、15.6 倍高速化した状態クローン、60 FPS の快適な操作性を実現しました。',
    ],
  },
};

export interface IMobileAppSeoMeta {
  title: string;
  description: string;
  keywords: string[];
}

export const MOBILE_APP_SEO_META: Record<MobileAppLocale, IMobileAppSeoMeta> = {
  vi: {
    title: 'Tải Ứng Dụng Code & Cafe Mobile (Android APK)',
    description:
      'Tải bản phát hành Android APK chính thức mới nhất của Code & Cafe: giao diện Liquid Glass đồng bộ 14 theme, chat realtime, nhãn dán Capybara, gọi video HD LiveKit và bong bóng chat Android.',
    keywords: [
      'Code & Cafe Mobile',
      'tải Code & Cafe APK',
      'ứng dụng Code & Cafe Android',
      'blog lập trình mobile',
      'chat lập trình viên',
      'LiveKit video call Android',
      'Liquid Glass Android app',
      'CNC SSO',
    ],
  },
  en: {
    title: 'Download Code & Cafe Mobile App (Android APK)',
    description:
      'Download the latest signed Code & Cafe Android APK release featuring Liquid Glass UI, 14 synced themes, instant Capybara stickers, in-chat media viewer, LiveKit HD video calls, and Android Chat Bubbles.',
    keywords: [
      'Code & Cafe Mobile',
      'Code & Cafe Android APK',
      'developer blog mobile app',
      'LiveKit HD video call',
      'Liquid Glass UI',
      'Android Chat Bubbles',
      'CNC SSO',
    ],
  },
  ja: {
    title: 'Code & Cafe モバイルアプリをダウンロード（Android APK）',
    description:
      'Code & Cafe 公式 Android APK 最新リリースをダウンロード。Liquid Glass デザイン、14テーマ同期、Capybara スタンプ即時送信、LiveKit HD ビデオ通話、Android チャットバブル対応。',
    keywords: [
      'Code & Cafe アプリ',
      'Code & Cafe Android APK',
      '技術ブログ アプリ',
      'LiveKit ビデオ通話',
      'Liquid Glass',
      'Android チャットバブル',
    ],
  },
};

export function formatApkSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '2.10 MB';
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function normalizeStringList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

const MOBILE_RELEASE_FRESH_TTL_MS = 5 * 60_000;
const MOBILE_RELEASE_STALE_TTL_MS = 24 * 60 * 60_000;
const MOBILE_RELEASE_FETCH_TIMEOUT_MS = 1500;
const MOBILE_RELEASE_S3_HEDGE_DELAY_MS = 350;

type MobileReleaseSource = 'api' | 's3';

interface IMobileReleaseCacheEntry {
  freshUntil: number;
  staleUntil: number;
  etag?: string;
  source?: MobileReleaseSource;
  release: IMobileAppRelease;
}

let mobileReleaseCache: IMobileReleaseCacheEntry | null = null;
let inflightMobileReleaseRequest: Promise<IMobileAppRelease> | null = null;

/**
 * Reset in-memory mobile release cache (intended for unit tests).
 */
export function clearMobileReleaseCache(): void {
  mobileReleaseCache = null;
  inflightMobileReleaseRequest = null;
}

function parseLiveManifestPayload(
  raw: Record<string, unknown>,
): IMobileAppRelease {
  const versionName =
    typeof raw.versionName === 'string' && raw.versionName.trim()
      ? raw.versionName.trim()
      : FALLBACK_MOBILE_RELEASE.versionName;
  const versionCode =
    typeof raw.versionCode === 'number' &&
    Number.isFinite(raw.versionCode) &&
    raw.versionCode > 0
      ? Math.floor(raw.versionCode)
      : FALLBACK_MOBILE_RELEASE.versionCode;
  const sizeBytes =
    typeof raw.sizeBytes === 'number' &&
    Number.isFinite(raw.sizeBytes) &&
    raw.sizeBytes > 0
      ? Math.floor(raw.sizeBytes)
      : FALLBACK_MOBILE_RELEASE.sizeBytes;
  const sha256 =
    typeof raw.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(raw.sha256.trim())
      ? raw.sha256.trim().toLowerCase()
      : FALLBACK_MOBILE_RELEASE.sha256;
  const downloadUrl = isSafeHttpsUrl(raw.downloadUrl)
    ? raw.downloadUrl.trim()
    : FALLBACK_MOBILE_RELEASE.downloadUrl;
  const latestUrl = isSafeHttpsUrl(raw.latestUrl)
    ? raw.latestUrl.trim()
    : FALLBACK_MOBILE_RELEASE.latestUrl;

  const rawChangelog =
    raw.changelog && typeof raw.changelog === 'object'
      ? (raw.changelog as Record<string, unknown>)
      : {};

  return {
    appName:
      typeof raw.appName === 'string' && raw.appName.trim()
        ? raw.appName.trim()
        : FALLBACK_MOBILE_RELEASE.appName,
    packageId:
      typeof raw.packageId === 'string' && raw.packageId.trim()
        ? raw.packageId.trim()
        : FALLBACK_MOBILE_RELEASE.packageId,
    versionName,
    versionCode,
    releaseDate:
      typeof raw.releaseDate === 'string' && raw.releaseDate.trim()
        ? raw.releaseDate.trim()
        : FALLBACK_MOBILE_RELEASE.releaseDate,
    publishedAt:
      typeof raw.publishedAt === 'string' && raw.publishedAt.trim()
        ? raw.publishedAt.trim()
        : FALLBACK_MOBILE_RELEASE.publishedAt,
    fileName:
      typeof raw.fileName === 'string' && raw.fileName.trim()
        ? raw.fileName.trim()
        : FALLBACK_MOBILE_RELEASE.fileName,
    downloadUrl,
    latestUrl,
    manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
    sizeBytes,
    sha256,
    signerSha256: FALLBACK_MOBILE_RELEASE.signerSha256,
    minSdk:
      typeof raw.minSdk === 'number' && Number.isFinite(raw.minSdk)
        ? Math.floor(raw.minSdk)
        : FALLBACK_MOBILE_RELEASE.minSdk,
    targetSdk:
      typeof raw.targetSdk === 'number' && Number.isFinite(raw.targetSdk)
        ? Math.floor(raw.targetSdk)
        : FALLBACK_MOBILE_RELEASE.targetSdk,
    minAndroid:
      typeof raw.minAndroid === 'string' && raw.minAndroid.trim()
        ? raw.minAndroid.trim()
        : FALLBACK_MOBILE_RELEASE.minAndroid,
    signingSchemes: normalizeStringList(
      raw.signingSchemes,
      FALLBACK_MOBILE_RELEASE.signingSchemes,
    ),
    changelog: {
      vi: normalizeStringList(
        rawChangelog.vi,
        FALLBACK_MOBILE_RELEASE.changelog.vi,
      ),
      en: normalizeStringList(
        rawChangelog.en,
        FALLBACK_MOBILE_RELEASE.changelog.en,
      ),
      ja: normalizeStringList(
        rawChangelog.ja,
        FALLBACK_MOBILE_RELEASE.changelog.ja,
      ),
    },
  };
}

type ManifestFetchOutcome =
  | { kind: 'not-modified'; etag?: string }
  | { kind: 'ok'; etag?: string; release: IMobileAppRelease }
  | { kind: 'error' };

async function fetchManifestFromSource(
  source: MobileReleaseSource,
  url: string,
  existingEntry: IMobileReleaseCacheEntry | null,
  timeoutMs = MOBILE_RELEASE_FETCH_TIMEOUT_MS,
  externalSignal?: AbortSignal,
): Promise<ManifestFetchOutcome> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      return { kind: 'error' };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'cnc-blog-web/1.0',
    };
    if (existingEntry?.etag && existingEntry.source === source) {
      headers['If-None-Match'] = existingEntry.etag;
    }

    const res = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      signal: controller.signal,
    });

    const etag = res.headers.get('etag')?.trim() || undefined;
    if (res.status === 304 && existingEntry) {
      return {
        kind: 'not-modified',
        etag: etag || existingEntry.etag,
      };
    }

    if (!res.ok) {
      return { kind: 'error' };
    }

    const raw = (await res.json()) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      return { kind: 'error' };
    }

    return {
      kind: 'ok',
      etag,
      release: parseLiveManifestPayload(raw),
    };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function commitManifestOutcome(
  source: MobileReleaseSource,
  outcome: ManifestFetchOutcome,
  existingEntry: IMobileReleaseCacheEntry | null,
): IMobileAppRelease | null {
  if (outcome.kind === 'not-modified' && existingEntry) {
    const now = Date.now();
    mobileReleaseCache = {
      freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
      staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
      etag: outcome.etag || existingEntry.etag,
      source,
      release: existingEntry.release,
    };
    return existingEntry.release;
  }
  if (outcome.kind === 'ok') {
    const now = Date.now();
    mobileReleaseCache = {
      freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
      staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
      etag: outcome.etag,
      source,
      release: outcome.release,
    };
    return outcome.release;
  }
  return null;
}

async function revalidateMobileReleaseServer(
  existingEntry: IMobileReleaseCacheEntry | null,
): Promise<IMobileAppRelease> {
  const apiUrl = resolveServerApiUrl();

  if (!apiUrl) {
    const s3Outcome = await fetchManifestFromSource(
      's3',
      ANDROID_RELEASE_MANIFEST_URL,
      existingEntry,
    );
    const committed = commitManifestOutcome('s3', s3Outcome, existingEntry);
    if (committed) return committed;
    if (existingEntry && Date.now() < existingEntry.staleUntil) {
      return existingEntry.release;
    }
    return FALLBACK_MOBILE_RELEASE;
  }

  // Hedged non-serial fetch: hit INTERNAL_API_URL first; if API errors quickly
  // or takes > 350ms, start S3 in parallel so total worst-case latency stays
  // bounded by a single timeout window instead of 2x serial timeouts.
  const raceController = new AbortController();
  const resolved = await new Promise<IMobileAppRelease | null>((resolve) => {
    let settled = false;
    let remaining = 2;
    let s3Started = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (release: IMobileAppRelease | null) => {
      if (settled) return;
      settled = true;
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      raceController.abort();
      resolve(release);
    };

    const startS3 = () => {
      if (s3Started || settled) return;
      s3Started = true;
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      void fetchManifestFromSource(
        's3',
        ANDROID_RELEASE_MANIFEST_URL,
        existingEntry,
        MOBILE_RELEASE_FETCH_TIMEOUT_MS,
        raceController.signal,
      ).then((outcome) => {
        const committed = commitManifestOutcome('s3', outcome, existingEntry);
        if (committed) {
          finish(committed);
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          finish(null);
        }
      });
    };

    hedgeTimer = setTimeout(startS3, MOBILE_RELEASE_S3_HEDGE_DELAY_MS);

    void fetchManifestFromSource(
      'api',
      `${apiUrl}/api/mobile-app/release`,
      existingEntry,
      MOBILE_RELEASE_FETCH_TIMEOUT_MS,
      raceController.signal,
    ).then((outcome) => {
      const committed = commitManifestOutcome('api', outcome, existingEntry);
      if (committed) {
        finish(committed);
        return;
      }
      remaining -= 1;
      if (!s3Started) {
        startS3();
      } else if (remaining <= 0) {
        finish(null);
      }
    });
  });

  if (resolved) {
    return resolved;
  }
  if (existingEntry && Date.now() < existingEntry.staleUntil) {
    return existingEntry.release;
  }
  return FALLBACK_MOBILE_RELEASE;
}

/**
 * Fetch the live Android release manifest from SeaweedFS S3 on the server
 * using an in-memory SWR cache with ETag revalidation and fallback to `FALLBACK_MOBILE_RELEASE`.
 */
export async function fetchLatestMobileReleaseServer(): Promise<IMobileAppRelease> {
  const now = Date.now();
  if (mobileReleaseCache) {
    if (now < mobileReleaseCache.freshUntil) {
      return mobileReleaseCache.release;
    }
    if (now < mobileReleaseCache.staleUntil) {
      const staleRelease = mobileReleaseCache.release;
      if (!inflightMobileReleaseRequest) {
        inflightMobileReleaseRequest = revalidateMobileReleaseServer(
          mobileReleaseCache,
        )
          .catch(() => staleRelease)
          .finally(() => {
            inflightMobileReleaseRequest = null;
          });
      }
      return staleRelease;
    }
  }

  if (inflightMobileReleaseRequest) {
    return inflightMobileReleaseRequest;
  }

  const promise = revalidateMobileReleaseServer(mobileReleaseCache).finally(
    () => {
      inflightMobileReleaseRequest = null;
    },
  );
  inflightMobileReleaseRequest = promise;
  return promise;
}
