import { getRuntimeApiUrl } from '@/lib/runtime-config';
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
  versionName: '1.2.9',
  versionCode: 15,
  releaseDate: '2026-12-28',
  publishedAt: '2026-12-28T14:06:47Z',
  fileName: 'codeandcafe-v1.2.9-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.9-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_256_268,
  sha256: '349ccc6f9778ae2d77f57fa3e839004a93af3fd0b6a3adbfcc1d787305fa9f95',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Bổ sung 2 bộ nhãn dán mới siêu bựa: 24 sticker Hổ Béo Meme và 24 sticker Rồng Béo Meme (tổng 5 bộ / 92 sticker chuẩn 512x512 trong suốt trên cả nền Sáng và Tối).',
      'Khắc phục lỗi bấm mở Emoji rồi chuyển sang tab Nhãn dán bị tự đóng khung chọn trên máy Android thật, giữ nguyên focus WebView và con trỏ sống mượt mà.',
      'Khắc phục lỗi cắt ký tự cuối trên màn hình Splash Screen ở các font đậm OEM Android (như Xiaomi HyperOS MiSans) để hiển thị trọn vẹn Code & Cafe và khẩu hiệu.',
      'Giữ nguyên trọn bộ tính năng Quote kiểu Teams, ô nhập thu gọn nút mũi tên (>), chọn tối đa 5 Ảnh & Video gốc Android và kích hoạt tài khoản qua email Resend.',
    ],
    en: [
      'Added 2 massive new sticker packs: 24 Fat Tiger Meme stickers and 24 Fat Dragon Meme stickers (5 packs / 92 crisp 512x512 transparent stickers across Light and Dark themes).',
      'Fixed the real-device Android bug where switching from Emoji to the Stickers tab dismissed the inline tray by keeping WebView focus intact when hiding the soft keyboard.',
      'Fixed trailing letter clipping on the native Android splash screen across OEM bold fonts (such as Xiaomi HyperOS MiSans) so brand wordmark and tagline render completely.',
      'Includes Teams-style message quoting, collapsible arrow (>) composer, native multi-select Photo & Video picker, live emoji caret positioning, and Resend email activation.',
    ],
    ja: [
      '新たに「おデブ虎ミーム」24種と「おデブ龍ミーム」24種のスタンプパックを追加しました（計5パック・92種の透過512x512スタンプ）。',
      '絵文字トレイからスタンプタブへ切り替えた際にトレイが閉じてしまう Android 実機特有のフォーカス不具合を修正しました。',
      'Xiaomi HyperOS などの太字システムフォントで起動画面の末尾文字が欠ける問題を解消しました。',
      'Teams 風引用返信、矢印 (>) 折りたたみ入力欄、Android 写真・動画複数選択、絵文字カーソル維持、Resend メール認証を搭載しています。',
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
