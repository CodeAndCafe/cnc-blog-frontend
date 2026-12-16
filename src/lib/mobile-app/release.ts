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
  versionName: '1.1.1',
  versionCode: 3,
  releaseDate: '2026-12-16',
  fileName: 'codeandcafe-v1.1.1-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.1.1-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 2_139_053,
  sha256:
    '6b8b934ed02fb2b18eee2765c84a1770e5391aa2fe53b7fe3b6f90290446d545',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Sửa lỗi thanh công cụ và nút cuộc gọi LiveKit bị lẹm vào thanh trạng thái Android (hỗ trợ đầy đủ safe-area top/bottom trên màn hình edge-to-edge và PiP).',
      'Sửa nút kết thúc cuộc gọi ở chế độ Sáng hiển thị chuẩn màu đỏ nổi bật thay vì nền xám.',
      'Gửi nhãn dán Capybara Chill tức thì bằng Optimistic UI và tự đóng bảng chọn ngay khi chạm.',
      'Hỗ trợ xem ảnh toàn màn hình (phóng to 2x) và phát video trực tiếp trên chat với nút tải xuống trong trình xem.',
      'Ổn định cuộc gọi thoại và video HD LiveKit (codec H.264, thông báo cuộc gọi toàn màn hình Android kèm nút từ chối trực tiếp) cùng 14 bộ theme đồng bộ.',
    ],
    en: [
      'Fixed LiveKit call top bar and floating PiP overlapping the Android status bar by wiring edge-to-edge safeAreaTop and safeAreaBottom insets.',
      'Fixed the Light Mode end-call button specificity so it renders solid crimson with a white icon.',
      'Instant optimistic Capybara Chill sticker sending with automatic sticker sheet dismissal on tap.',
      'In-chat fullscreen image viewer (2x zoom) and streaming video player with built-in download control.',
      'Reliable LiveKit HD voice and video calls (H.264 adaptive codec, Android fullscreen incoming call alerts) plus 14 synchronized themes.',
    ],
    ja: [
      'Android のエッジツーエッジ表示で LiveKit 通話バーと PiP がステータスバーに重なる不具合を safeAreaTop / safeAreaBottom 連携で修正。',
      'ライトモードの通話終了ボタンが正しい赤色背景・白アイコンで表示されるよう CSS 優先度を修正。',
      'Optimistic UI による Capybara Chill スタンプの即時送信と、タップ時のピッカー自動クローズに対応。',
      'チャット内でのフルスクリーン画像ビューア（2倍ズーム）と動画ストリーミング再生、ビューア内ダウンロード機能を追加。',
      'LiveKit HD 音声・ビデオ通話の安定性強化（H.264 適応コーデック、Android 全画面着信通知）および 14 テーマ同期。',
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
