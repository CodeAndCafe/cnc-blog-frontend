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
  versionName: '1.1.3',
  versionCode: 5,
  releaseDate: '2026-12-16',
  fileName: 'codeandcafe-v1.1.3-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.1.3-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_142_655,
  sha256:
    '7ea61197626e8d28ffe89c9824aa715890ab105c8e9d7ea74c808a8791a0ac10',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Mở rộng bộ nhãn dán lên 44 biểu cảm (3 bộ dùng link CDN chung): Capybara Chill 20 biểu cảm, Mèo Meme 12 biểu cảm và Husky Ngáo 12 biểu cảm kèm thanh chuyển bộ ngay trong khung chat.',
      'Sửa lỗi bấm sang tab Chat bị tự nhảy thẳng vào cuộc trò chuyện cũ sau khi từng mở từ cuộc gọi hoặc thông báo.',
      'Sửa lỗi thanh công cụ và nút cuộc gọi LiveKit bị lẹm vào thanh trạng thái Android (hỗ trợ đầy đủ safe-area top/bottom trên màn hình edge-to-edge và PiP).',
      'Gửi nhãn dán tức thì bằng Optimistic UI và tự đóng bảng chọn ngay khi chạm.',
      'Hỗ trợ xem ảnh toàn màn hình (phóng to 2x), phát video trực tiếp trên chat và đồng bộ 14 bộ theme Sáng/Tối.',
    ],
    en: [
      'Expanded chat stickers to 44 expressions across 3 shared-CDN packs: Capybara Chill (20), Internet Cat Meme (12), and Dramatic Husky (12) with instant pack switcher tabs.',
      'Fixed tapping the Chat tab jumping directly into a stale conversation after previously opening a chat from a call or notification.',
      'Fixed LiveKit call top bar and floating PiP overlapping the Android status bar by wiring edge-to-edge safeAreaTop and safeAreaBottom insets.',
      'Instant optimistic sticker sending with automatic sticker sheet dismissal on tap.',
      'In-chat fullscreen image viewer (2x zoom), streaming video player, and 14 synchronized Light/Dark color themes.',
    ],
    ja: [
      'スタンプを3パック計44種類に拡充（Capybara Chill 20種、猫ミーム 12種、ハスキー 12種）し、ピッカー内で素早くパック切替可能に。',
      '通話や通知からチャットを開いた後、チャットタブをタップすると以前のトーク画面へ勝手に遷移する不具合を修正。',
      'Android のエッジツーエッジ表示で LiveKit 通話バーと PiP がステータスバーに重なる不具合を safeAreaTop / safeAreaBottom 連携で修正。',
      'Optimistic UI によるスタンプの即時送信と、タップ時のピッカー自動クローズに対応。',
      'チャット内でのフルスクリーン画像ビューア（2倍ズーム）、動画ストリーミング再生、14 テーマ同期に対応。',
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

/**
 * Fetch the live Android release manifest from SeaweedFS S3 on the server
 * with a tight timeout and guaranteed fallback to `FALLBACK_MOBILE_RELEASE`.
 */
export async function fetchLatestMobileReleaseServer(): Promise<IMobileAppRelease> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(ANDROID_RELEASE_MANIFEST_URL, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'cnc-blog-web/1.0',
      },
      signal: controller.signal,
    });

    if (!res.ok) {
      return FALLBACK_MOBILE_RELEASE;
    }

    const raw = (await res.json()) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') {
      return FALLBACK_MOBILE_RELEASE;
    }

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
  } catch {
    return FALLBACK_MOBILE_RELEASE;
  } finally {
    clearTimeout(timeoutId);
  }
}
