import { getRuntimeApiUrl } from '@/lib/runtime-config';
import type { SeoLocale } from '@/lib/seo/site';

export type MobileAppLocale = SeoLocale;

export interface IMobileAppRelease {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  releaseDate: string;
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
  versionName: '1.2.2',
  versionCode: 8,
  releaseDate: '2026-12-17',
  fileName: 'codeandcafe-v1.2.2-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.2-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_185_261,
  sha256: '24d8087c71515bccdfd0b138d4aa683867213f34eee2c01985e66304eb3e3f49',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Thiết kế lại biểu tượng và nút kết thúc cuộc gọi (ống nghe nằm ngang úp xuống sắc nét, nền đỏ nổi bật rõ ràng ở cả giao diện Sáng và Tối, áp dụng đồng bộ cho màn hình gọi chính, khung PiP thu nhỏ và màn hình cuộc gọi đến).',
      'Đồng bộ ảnh đại diện thống nhất xuyên suốt ứng dụng: trang tài khoản, thẻ bài viết, chi tiết bài viết, bình luận, thông báo, tin nhắn chat (ưu tiên avatar mới nhất của thành viên), màn hình cuộc gọi LiveKit và tự chuyển avatar Dicebear SVG sang PNG cho bong bóng chat Android.',
      'Chuyển toàn bộ định danh sinh mới phía ứng dụng và Android native sang chuẩn UUID v7 đồng bộ với backend và web.',
      'Tiếp tục hỗ trợ nhấn giữ tin nhắn để thả reaction, trạng thái Online realtime, avatar/biệt danh nhóm chat, bong bóng chat Android tối đa 3 hội thoại, 44 nhãn dán và 14 bộ theme Sáng/Tối.',
    ],
    en: [
      'Redesigned the end-call icon and hang-up button with a crisp filled horizontal downward handset and vibrant red styling across both Light and Dark themes (main call dock, PiP pill, and incoming call sheet).',
      'Unified avatar synchronization across the entire app: account profile, post cards, post details, comments, notifications, chat messages (preferring live member avatars), LiveKit call overlay, and automatic Dicebear SVG-to-PNG rendering for Android Chat Bubbles.',
      'Migrated newly generated client and Android native UUIDs to RFC 9562 UUID v7 matching the backend and web.',
      'Includes long-press floating reactions, real-time online presence, group chat avatars and nicknames, up to 3 concurrent Android Chat Bubbles, 44 shared stickers, and 14 synced Light/Dark themes.',
    ],
    ja: [
      '通話終了アイコンとボタンを刷新し、視認性の高い水平下向き受話器とライト/ダーク両テーマで映えるレッドボタンをメイン画面、PiP、着信画面に統一適用。',
      'アカウント、記事カード、記事詳細、コメント、通知、チャットメッセージ（最新のメンバーアイコン優先）、LiveKit通話画面のアバター表示を同期し、AndroidチャットバブルでのDicebear SVGのPNG変換に対応。',
      'アプリおよびAndroidネイティブで新規生成するUUIDをバックエンド・Webと統一してUUID v7へ移行。',
      '長押しリアクション、リアルタイムのオンライン状態表示、グループアイコン/ニックネーム、最大3件のAndroidチャットバブル、44種類のスタンプ、14種類の同期テーマに対応。',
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
    return '2.04 MB';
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
  timeoutMs = 2000,
): Promise<ManifestFetchOutcome> {
  const controller = new AbortController();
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
  }
}

async function revalidateMobileReleaseServer(
  existingEntry: IMobileReleaseCacheEntry | null,
): Promise<IMobileAppRelease> {
  const candidates: Array<{ source: MobileReleaseSource; url: string }> = [];
  const apiUrl = getRuntimeApiUrl();
  if (apiUrl) {
    candidates.push({
      source: 'api',
      url: `${apiUrl}/api/mobile-app/release`,
    });
  }
  candidates.push({
    source: 's3',
    url: ANDROID_RELEASE_MANIFEST_URL,
  });

  for (const candidate of candidates) {
    const outcome = await fetchManifestFromSource(
      candidate.source,
      candidate.url,
      existingEntry,
    );
    if (outcome.kind === 'not-modified' && existingEntry) {
      const now = Date.now();
      mobileReleaseCache = {
        freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
        staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
        etag: outcome.etag || existingEntry.etag,
        source: candidate.source,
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
        source: candidate.source,
        release: outcome.release,
      };
      return outcome.release;
    }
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
