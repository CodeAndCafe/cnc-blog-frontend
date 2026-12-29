export const DEFAULT_CV_NOT_FOUND_TTL_MS = 45_000;
export const DEFAULT_CV_NOT_FOUND_MAX_ENTRIES = 256;

/**
 * Bounded LRU TTL cache for definitive HTTP 404 `/api/cv/:username` lookups so
 * typos and bot scans (such as `/apps`) do not hammer PostgreSQL on every hit.
 */
export class BoundedNegativeTtlCache {
  private readonly maxEntries: number;
  private readonly entries = new Map<string, number>();

  constructor(maxEntries = DEFAULT_CV_NOT_FOUND_MAX_ENTRIES) {
    this.maxEntries = Math.max(1, Math.floor(maxEntries));
  }

  get size(): number {
    return this.entries.size;
  }

  has(key: string, now = Date.now()): boolean {
    const expiresAt = this.entries.get(key);
    if (expiresAt === undefined) {
      return false;
    }
    if (now >= expiresAt) {
      this.entries.delete(key);
      return false;
    }
    // Refresh LRU recency
    this.entries.delete(key);
    this.entries.set(key, expiresAt);
    return true;
  }

  set(
    key: string,
    ttlMs = DEFAULT_CV_NOT_FOUND_TTL_MS,
    now = Date.now(),
  ): void {
    if (ttlMs <= 0) {
      return;
    }
    if (this.entries.has(key)) {
      this.entries.delete(key);
    } else if (this.entries.size >= this.maxEntries) {
      this.entries.forEach((exp, k) => {
        if (now >= exp) {
          this.entries.delete(k);
        }
      });
      while (this.entries.size >= this.maxEntries) {
        const oldest = this.entries.keys().next().value;
        if (oldest === undefined) break;
        this.entries.delete(oldest);
      }
    }
    this.entries.set(key, now + ttlMs);
  }

  delete(key: string): boolean {
    return this.entries.delete(key);
  }

  clear(): void {
    this.entries.clear();
  }
}
