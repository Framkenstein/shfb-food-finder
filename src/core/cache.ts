/**
 * Offline cache. See docs (Offline caching plan) for the reasoning.
 *
 *  1. On open, show the saved copy at once (or the copy bundled in the app
 *     on very first launch with no signal). Never show a blank screen.
 *  2. Then refresh in the background if the copy is older than REFRESH_AFTER.
 *  3. A failed refresh never replaces a good copy.
 *  4. Tell people how old the copy is when it matters (FRESHNESS).
 *
 * Storage is injected so this works with AsyncStorage on phones and a Map in tests.
 */
import type { Feed } from './types';
import type { SiteSource } from './sources';

export interface KV { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void> }

/** Bump when the stored Feed shape changes, so old copies are ignored safely. */
export const CACHE_VERSION = 1;
const KEY = `shfb.feed.v${CACHE_VERSION}`;

export const HOUR = 3600_000;
export const REFRESH_AFTER = 6 * HOUR;     // try to refresh at most ~4 times a day
export const STALE_AFTER = 3 * 24 * HOUR;  // show "may be out of date"
export const OLD_AFTER = 14 * 24 * HOUR;   // show strong warning + hotline

export interface Stored { feed: Feed; savedAt: string }

export type Freshness = 'fresh' | 'stale' | 'old';
export function freshness(savedAt: string, now = Date.now()): Freshness {
  const age = now - Date.parse(savedAt);
  return age > OLD_AFTER ? 'old' : age > STALE_AFTER ? 'stale' : 'fresh';
}

export class FeedCache {
  constructor(private kv: KV, private source: SiteSource, private bundled: Feed, private clock = () => Date.now()) {}

  /** Instant: saved copy, else the bundled copy. */
  async load(): Promise<Stored> {
    try {
      const raw = await this.kv.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw) as Stored;
        if (s?.feed?.sites?.length && s.savedAt) return s;
      }
    } catch { /* corrupt copy: fall through to bundled */ }
    return { feed: this.bundled, savedAt: this.bundled.generatedAt };
  }

  shouldRefresh(s: Stored): boolean {
    return s.feed.source === 'bundled' || this.clock() - Date.parse(s.savedAt) > REFRESH_AFTER;
  }

  /**
   * Try the network. Returns the new copy, or the old one if anything fails.
   * `ok` tells the UI whether to show a quiet "couldn't update" note.
   */
  async refresh(current: Stored, opts: { force?: boolean; timeoutMs?: number } = {}): Promise<{ stored: Stored; ok: boolean; changed: boolean }> {
    if (!opts.force && !this.shouldRefresh(current)) return { stored: current, ok: true, changed: false };
    const ctl = typeof AbortController !== 'undefined' ? new AbortController() : undefined;
    const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeoutMs ?? 15_000) : undefined;
    try {
      const feed = await this.source.fetchFeed(ctl?.signal);
      const stored: Stored = { feed, savedAt: new Date(this.clock()).toISOString() };
      await this.kv.setItem(KEY, JSON.stringify(stored));
      return { stored, ok: true, changed: true };
    } catch {
      return { stored: current, ok: false, changed: false };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }
}

export class MemoryKV implements KV {
  m = new Map<string, string>();
  async getItem(k: string) { return this.m.get(k) ?? null; }
  async setItem(k: string, v: string) { this.m.set(k, v); }
}
