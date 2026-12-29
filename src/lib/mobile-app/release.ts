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
  versionName: '1.2.14',
  versionCode: 20,
  releaseDate: '2026-12-29',
  publishedAt: '2026-12-29T19:31:35Z',
  fileName: 'codeandcafe-v1.2.14-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.14-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 1_753_519,
  sha256: 'f75f6c9aacbe6492f53a8cb7bcd92d9ea5dad27b6e41072be5c0cac8f866fd40',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Tách hệ thống Mini Game sang ứng dụng riêng (cnc-mini-games-mobile) và gỡ bỏ toàn bộ mã nguồn cùng tài nguyên mini-game cũ khỏi gói cài đặt Code & Cafe, giảm mạnh dung lượng APK và tăng tốc độ khởi động ứng dụng.',
      'Tối ưu thanh điều hướng dưới cùng, bộ nhớ chạy nền và host bridge Kotlin/ReactLynx để tập trung hoàn toàn vào trải nghiệm đọc blog, Messenger realtime, gọi Audio/Video HD LiveKit, phỏng vấn và tài khoản.',
      'Giữ nguyên đồng bộ 14 bảng màu Liquid Glass sáng/tối, 3 ngôn ngữ VI/EN/JA, 3 bộ nhãn dán (Capybara, Hổ Béo, Rồng Béo), bong bóng chat Android và hiệu ứng tuyết rơi mùa đông theo lịch hằng năm.',
    ],
    en: [
      'Extracted the Mini Game suite into its dedicated standalone app (cnc-mini-games-mobile) and removed legacy mini-game code and media assets from the Code & Cafe package, drastically cutting APK size and speeding up app startup.',
      'Streamlined the bottom navigation bar, runtime memory footprint, and Kotlin/ReactLynx host bridge to focus cleanly on the core technical blog, realtime Messenger, LiveKit HD Audio/Video calls, interviews, and account flows.',
      'Preserved full sync across all 14 light/dark Liquid Glass themes, VI/EN/JA localization, all 3 sticker packs (Capybara, Fat Tiger, Fat Dragon), Android Chat Bubbles, and scheduled annual winter snowfall.',
    ],
    ja: [
      'ミニゲーム群を独立アプリ（cnc-mini-games-mobile）へ分離し、Code & Cafe 本体から旧ミニゲームのコードと画像アセットを完全に整理しました。APK サイズを大幅に削減し、起動速度を向上しています。',
      '下部ナビゲーション、実行時メモリ使用量、Kotlin/ReactLynx ホストブリッジをスリム化し、技術ブログ・リアルタイム Messenger・LiveKit HD 通話・面接体験記・アカウント体験に集中できる構成へ最適化しました。',
      '14 種のライト/ダーク Liquid Glass テーマ同期、VI/EN/JA 3 言語、3 種のスタンプパック（カピバラ・太っちょトラ・太っちょドラゴン）、Android チャットバブル、冬季降雪エフェクトはそのまま維持しています。',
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
