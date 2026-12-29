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
  versionName: '1.2.13',
  versionCode: 19,
  releaseDate: '2026-12-29',
  publishedAt: '2026-12-29T16:48:44Z',
  fileName: 'codeandcafe-v1.2.13-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.13-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 4_397_587,
  sha256: '4b00ad901bdcd4c2066ea25ef62eb6110b702be055ff9587301cb27dad499840',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Ra mắt tựa game bài mới UNO Đại Chiến HD trong tab Mini Game: trọn bộ 3 chế độ Classic chuẩn Mattel 108 lá, Party Luật Nhà (7 công tắc Cộng dồn +2/+4, đổi bài 7-0, Cướp lượt Jump-In, Rút đến khi đánh được, Tố cáo Wild +4) và No Mercy 168 lá (Discard All, Skip Everyone, +6/+10, loại ngay khi cầm từ 25 lá).',
      'Ra mắt board game Mèo Nổ Đại Chiến HD (Exploding Kittens Studio-HD): đầy đủ 3 bộ mở rộng Classic 56 lá, Imploding Mèo Tự Hủy 2 pha không thể Defuse, và Chaos Pro (Streaking Kitten ôm bom, Super Skip, Bury, Catomic Bomb, Lời Nguyền Bịt Mắt), cùng chuỗi chặn đòn NOPE!/YUP! realtime và đủ 3 Special Combo x2/x3/x5.',
      'Nâng cấp tab Mini Game lên hệ Arcade 4 trò chơi với bộ chuyển lưới 2x2 sắc nét không cắt chữ (Ai Là Tỷ Phú, Gunny II, UNO HD, Mèo Nổ), 39 đồ họa Studio-HD WebP mới, âm thanh Web Audio sống động và bảng xếp hạng Pairwise ELO dùng chung cho cả User và Khách.',
      'Bảo mật chống gian lận Zero-Leak Per-Viewer SSE cho cả UNO và Mèo Nổ (tuyệt đối không rò rỉ tay bài đối thủ, thứ tự nọc, lá See/Alter Future hay vị trí cài bom Defuse) và tự động gộp hạng cả 4 trò chơi khi Khách đăng nhập.',
    ],
    en: [
      'Launched UNO Studio-HD inside the Mini Game tab with 3 full modes: Classic Official 108-card Mattel rules, House Rules Party (7 toggles: +2/+4 Stacking, 7-0 Swap/Rotate, Jump-In, Draw-to-Match, Wild +4 Bluff Challenge), and No Mercy Chaos 168-card deck (Discard All, Skip Everyone, +6/+10, instant Mercy KO at 25+ cards).',
      'Launched Exploding Kittens Studio-HD (Meo No Dai Chien HD) with all 3 expansions: Classic 56-card deck, Imploding Kittens (2-phase face-up unavoidable KO, Reverse, Draw Bottom, Feral Cat, Alter Future, Targeted Attack), and Chaos Pro (Streaking Kitten, Super Skip, Bury, Catomic Bomb, Curse of the Cat Butt) plus live NOPE!/YUP! chains and all 3 Special Combos.',
      'Upgraded the Mini Game hub to a 4-game Arcade with a crisp 2x2 zero-truncation switcher (Billionaire, Gunny II, UNO HD, Exploding Kittens), 39 new Studio-HD WebP artworks, procedural Web Audio foley, and dedicated Pairwise Multiplayer ELO Leaderboards for both Users and Guests.',
      'Hardened anti-cheat Zero-Leak Per-Viewer SSE projection for UNO and Exploding Kittens (never exposing opponent hands, draw pile order, private peek cards, or secret Defuse indices) with atomic 4-game Guest-to-User rank migration.',
    ],
    ja: [
      'ミニゲームタブに新作「UNO 大戦 HD」を追加。公式 108 枚 Classic、7 種ハウスルール切替の Party（+2/+4 積み重ね、7-0 手札交換、割り込み Jump-In、Wild +4 ブラフ宣言）、168 枚 No Mercy（全捨て、全員スキップ、+6/+10、25 枚脱落）の 3 モードを搭載しました。',
      'ボードゲーム「こねこ爆発 HD（Exploding Kittens Studio-HD）」を完全収録。Classic 56 枚、Imploding（表向き即死、リバース、底引き、未来改変）、Chaos Pro（Streaking、スーパースキップ、埋め戻し、キャトミックボム、目隠し呪い）、リアルタイム NOPE!/YUP! 連鎖、3 種スペシャルコンボに対応。',
      'ミニゲームハブを 4 タイトル対応の 2x2 グリッド切替へ刷新（モノポリー、Gunny II、UNO HD、こねこ爆発）。計 39 種の Studio-HD WebP アート、Web Audio 効果音、ログインユーザーとゲスト共通の Pairwise ELO ランキングを備えています。',
      'UNO とこねこ爆発に視聴者別 Zero-Leak SSE 投影を実装し、相手手札・山札順・未来透視・爆弾配置位置の漏洩を防止。ゲストから本アカウントへの 4 ゲーム一括ランク統合にも対応しました。',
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
