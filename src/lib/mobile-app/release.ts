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
  versionName: '1.2.12',
  versionCode: 18,
  releaseDate: '2026-12-29',
  publishedAt: '2026-12-29T14:21:37Z',
  fileName: 'codeandcafe-v1.2.12-release.apk',
  downloadUrl: `${ANDROID_RELEASE_BASE_URL}/codeandcafe-v1.2.12-release.apk`,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 3_352_410,
  sha256: 'e58b05572915ef4bc93796d845514b35f2da147538d18374e62664ea1b17c0a0',
  signerSha256:
    '97ec485240d2156ff3c6ae3cbef002cc3cd5f86c9f00868ace04414db22dfa04',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Ra mắt tựa game mới Gunny II: Huyền Thoại Gà HD trong tab Mini Game đa trò chơi: vật lý đạn đạo gió 25Hz chuẩn BaseGunnyII, địa hình phá hủy 2 lớp đào hố KO cháy xém, 8 vũ khí kinh điển (Lu Gạch, Sấm Sét, Pháo, Phi Tiêu, Lựu Đạn, Tủ Lạnh, Boomerang, Rồng Lửa) cùng 22 đồ họa Studio-HD WebP.',
      'Trọn bộ 16 đạo cụ chiến đấu Gunny II (+2, +1, x3, +50%..+10%, Bay, Đạn Băng, Thiên Sứ Hồi Máu, Tàng Hình, Dẫn Đường, Xuyên Giáp, Miễn Hố, Đổi Gió), thanh lực có vạch nhớ lượt trước, nộ POW, 5 đấu trường, 3 Phó Bản Boss (Kiến Chúa, Vua Gà Gulu, Vua Bom Mathias), Solo Bot AI, phòng Online SSE và Bảng Xếp Hạng ELO riêng.',
      'Nâng cấp nhịp chơi Cờ Tỷ Phú Việt Nam (Ai Là Tỷ Phú?) chậm rãi và kịch tính hơn với nút chọn tốc độ (Chậm / Vừa / Nhanh), hiệu ứng phát sáng ô Cơ Hội/Khí Vận rồi quay roulette ngẫu nhiên trước khi lật thẻ 3D cùng hiệu ứng Lộc Phát (thẻ tốt) và Rủi Ro (thẻ xấu).',
      'Bổ sung hộp thoại xác nhận dùng thẻ Miễn Tù khi sắp bị đưa vào Tù (không tự động tiêu thẻ), xác nhận 2 bước chống bấm nhầm trong Nhà Tù và 4 bộ luật Cờ Tỷ Phú Việt Nam mở rộng (Thuế Thu Nhập 2.000K hoặc 10%, Miễn thuê khi ở Tù, Bỏ qua đấu giá, Thắng nhanh 3 độc quyền / 4 nhà ga).',
    ],
    en: [
      'Launched Gunny II: Legend of Chicken HD inside the upgraded multi-game Mini Game tab: authentic 25Hz BaseGunnyII wind ballistics, 2-layer destructible terrain with scorched craters and pit-KO, 8 iconic weapons, and 22 Studio-HD WebP artworks.',
      'Complete 16-item Gunny II combat toolkit (+2, +1, x3, +50%..+10%, Paper Airplane Fly, Frost, Heal, Stealth, Guided, Armor Pierce, No-Hole, Wind Vane), power bar with previous-shot memory marker, POW rage supers, 5 arenas, 3 Boss Raids (Ant Queen, Gulu King, Mathias), wind-aware Bot AI, Online SSE rooms, and dedicated ELO Leaderboard.',
      'Upgraded Vietnamese Monopoly (Ai La Ty Phu?) with relaxed cinematic pacing (Slow / Normal / Fast selector), Chance/Community Chest tile glow -> random roulette spin -> 3D card flip with positive Fortune burst and negative Risk storm FX.',
      'Added mandatory Get Out of Jail Free card confirmation on Jail entry (never auto-spent), 2-step Jail modal confirmation, and 4 authentic Vietnamese house-rule presets (2,000K vs 10% Income Tax choice, no rent in Jail, skip auction on decline, and quick-win 3 monopolies / 4 stations).',
    ],
    ja: [
      'マルチゲーム対応のミニゲームタブに新作「Gunny II: チキン伝説 HD」を追加。BaseGunnyII 準拠の 25Hz 風・弾道物理、2 層破壊地形と焦げ跡クレーター・落下 KO、伝説の武器 8 種、22 種の Studio-HD WebP アートを搭載しました。',
      '16 種の戦闘アイテム（+2/+1/x3/+50%〜+10%、紙飛行機、氷結、回復、透明化、誘導、防御貫通、穴防止、風向反転）、前回パワー記憶バー、POW 必殺技、5 アリーナ、3 ボスレイド（女王アリ・グル王・爆弾王マティアス）、AI 対戦、オンライン SSE、専用 ELO ランキングを実装。',
      'ベトナム版モノポリー「Ai La Ty Phu?」の演出を刷新。速度切替（ゆっくり・標準・高速）に加え、チャンス／共同基金マス発光からルーレット抽選、吉カード（祝福エフェクト）と凶カード（嵐エフェクト）の 3D カードめくりに対応。',
      '刑務所入り時の釈放カード使用確認ダイアログ（自動消費を防止）、刑務所モーダルの 2 段階確認、ベトナム定番ハウスルール 4 種とプリセット（所得税 2,000K／10% 選択、服役中家賃なし、オークション省略、3 独占／4 駅スピード勝利）を追加しました。',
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
