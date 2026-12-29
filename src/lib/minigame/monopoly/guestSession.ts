import type { GuestProfile } from '@/lib/minigame/monopoly/types';

export const GUEST_TOKEN_STORAGE_KEY = 'cnc_mg_guest_token';
export const GUEST_PROFILE_STORAGE_KEY = 'cnc_mg_guest_profile_v1';

const DEFAULT_GUEST_PREFIXES = [
  'Tỷ Phú',
  'Khách Quý',
  'Nhà Đầu Tư',
  'Thương Gia',
  'Triệu Phú',
] as const;

export function normalizeGuestDisplayName(raw: string): string {
  let stripped = '';
  for (let i = 0; i < (raw || '').length; i += 1) {
    const code = raw.charCodeAt(i);
    stripped += code <= 0x1f || code === 0x7f ? ' ' : raw[i];
  }
  const cleaned = stripped.replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  return cleaned.slice(0, 28);
}

export function getStoredGuestToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(GUEST_TOKEN_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredGuestToken(token: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = (token || '').trim();
  if (!trimmed) return;
  try {
    window.localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearStoredGuestToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function getStoredGuestProfile(): GuestProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(GUEST_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestProfile>;
    if (!parsed || typeof parsed.id !== 'string' || !parsed.id) {
      return null;
    }
    return {
      id: parsed.id,
      displayName: normalizeGuestDisplayName(parsed.displayName || '') || 'Khách Tỷ Phú',
      avatarSeed: typeof parsed.avatarSeed === 'string' ? parsed.avatarSeed : parsed.id.slice(0, 8),
      guestToken: typeof parsed.guestToken === 'string' ? parsed.guestToken : getStoredGuestToken() || undefined,
      claimedByUserId: parsed.claimedByUserId ?? null,
      stats: parsed.stats,
      createdAt: parsed.createdAt || new Date().toISOString(),
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function setStoredGuestProfile(profile: GuestProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GUEST_PROFILE_STORAGE_KEY,
      JSON.stringify(profile),
    );
    if (profile.guestToken) {
      setStoredGuestToken(profile.guestToken);
    }
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearStoredGuestProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(GUEST_PROFILE_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export function createLocalFallbackGuestProfile(
  preferredName?: string,
): GuestProfile {
  const existing = getStoredGuestProfile();
  const normalized = normalizeGuestDisplayName(preferredName || '');
  if (existing) {
    const updated: GuestProfile = {
      ...existing,
      displayName: normalized || existing.displayName,
      updatedAt: new Date().toISOString(),
    };
    setStoredGuestProfile(updated);
    return updated;
  }

  const randNum = Math.floor(1000 + Math.random() * 9000);
  const prefix =
    DEFAULT_GUEST_PREFIXES[randNum % DEFAULT_GUEST_PREFIXES.length];
  const id = `local_guest_${Date.now().toString(36)}_${randNum}`;
  const now = new Date().toISOString();
  const profile: GuestProfile = {
    id,
    displayName: normalized || `${prefix} #${randNum}`,
    avatarSeed: `seed_${randNum}`,
    claimedByUserId: null,
    stats: {
      elo: 1200,
      bestScore: 0,
      gamesPlayed: 0,
      wins: 0,
      rank: null,
    },
    createdAt: now,
    updatedAt: now,
  };
  setStoredGuestProfile(profile);
  return profile;
}
