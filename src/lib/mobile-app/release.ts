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
  versionName: '1.2.1',
  versionCode: 7,
  releaseDate: '2026-12-17',
  fileName: 'codeandcafe-v1.2.1-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.1-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_182_755,
  sha256:
    'cc324612bd022333d7c83c9f385eda7940b39b094cf7a46ff56c6133302f3d90',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Ẩn các nút mặt cười reaction cố định cạnh tin nhắn, thay bằng cử chỉ nhấn giữ tin nhắn để mở thanh reaction nổi sát ngay trên tin nhắn đang chọn (z-index cao, có hiệu ứng làm nổi bật tin nhắn được chọn).',
      'Thêm trạng thái hoạt động trực tuyến (Online) realtime theo thời gian thực khi tài khoản đang mở ứng dụng Mobile hoặc Web, kèm thời gian hoạt động gần nhất khi ngoại tuyến.',
      'Bao gồm tính năng đổi/xoá ảnh đại diện nhóm, đặt biệt danh thành viên nhóm và đồng bộ realtime giữa Web và Mobile.',
      'Bong bóng chat Android hỗ trợ mở đồng thời tối đa 3 đoạn chat, đồng bộ avatar thật của người chat/nhóm và trình quản lý chọn người chat mới.',
      'Trọn bộ 44 nhãn dán (Capybara Chill, Mèo Meme, Husky Ngáo), gọi video HD LiveKit và 14 bộ theme Sáng/Tối đồng bộ.',
    ],
    en: [
      'Removed permanent inline reaction smiley buttons beside messages and replaced them with long-press message selection, highlighting the chosen message with a tight high-z-index floating reaction bar.',
      'Added real-time foreground Online Presence tracking across both Mobile App and Web (live green online dots, last-seen timestamps, excluding background Android services).',
      'Includes custom group chat avatars, per-member group nicknames, and live SSE sync across Web and Mobile.',
      'Upgraded Android Native Chat Bubbles with up to 3 concurrent chats, real synced user/group avatars, and a smart Bubble Manager picker.',
      'Includes 44 shared-CDN stickers (Capybara Chill, Cat Meme, Husky), LiveKit HD video calls, and 14 synced Light/Dark themes.',
    ],
    ja: [
      'メッセージ横の常時表示リアクションボタンを廃止し、長押しで対象メッセージを強調表示しながら直上に高z-indexのリアクションバーを表示する操作へ刷新。',
      'モバイルアプリまたは Web をアクティブに開いているアカウントをリアルタイムで判定するオンライン状態表示（最終アクティブ時刻付き）を追加。',
      'グループチャットのカスタムアイコン、メンバー別ニックネーム、Web/モバイル間のリアルタイム同期に対応。',
      '最大3件の同時表示、実アイコン同期、新しいバブル管理ピッカーを備えた Android チャットバブルに対応。',
      '44種類の共有CDNスタンプ、LiveKit HDビデオ通話、14種類の同期テーマに対応。',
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

const MOBILE_RELEASE_FRESH_TTL_MS = 60_000;
const MOBILE_RELEASE_STALE_TTL_MS = 600_000;

interface IMobileReleaseCacheEntry {
  freshUntil: number;
  staleUntil: number;
  etag?: string;
  release: IMobileAppRelease;
}

let mobileReleaseCache: IMobileReleaseCacheEntry | null = null;
let inflightMobileReleaseRequest: Promise<IMobileAppRelease> | null = null;

function parseLiveManifestPayload(raw: Record<string, unknown>): IMobileAppRelease {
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

async function revalidateMobileReleaseServer(
  existingEntry: IMobileReleaseCacheEntry | null,
): Promise<IMobileAppRelease> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'cnc-blog-web/1.0',
    };
    if (existingEntry?.etag) {
      headers['If-None-Match'] = existingEntry.etag;
    }

    const res = await fetch(ANDROID_RELEASE_MANIFEST_URL, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    const etag = res.headers.get('etag')?.trim() || undefined;
    if (res.status === 304 && existingEntry) {
      const now = Date.now();
      mobileReleaseCache = {
        freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
        staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
        etag: etag || existingEntry.etag,
        release: existingEntry.release,
      };
      return existingEntry.release;
    }

    if (!res.ok) {
      if (existingEntry && Date.now() < existingEntry.staleUntil) {
        return existingEntry.release;
      }
      return FALLBACK_MOBILE_RELEASE;
    }

    const raw = (await res.json()) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      if (existingEntry && Date.now() < existingEntry.staleUntil) {
        return existingEntry.release;
      }
      return FALLBACK_MOBILE_RELEASE;
    }

    const release = parseLiveManifestPayload(raw);
    const now = Date.now();
    mobileReleaseCache = {
      freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
      staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
      etag,
      release,
    };
    return release;
  } catch {
    if (existingEntry && Date.now() < existingEntry.staleUntil) {
      return existingEntry.release;
    }
    return FALLBACK_MOBILE_RELEASE;
  } finally {
    clearTimeout(timeoutId);
  }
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
