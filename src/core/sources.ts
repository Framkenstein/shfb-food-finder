/**
 * Data sources. The app depends only on the SiteSource interface.
 *
 *  - MockSource:        sample data shaped like AccessFood, for building now.
 *  - AccessFoodSource:  calls Vivery directly. Only safe if Vivery gives us a
 *                       key meant for use inside a public app.
 *  - SnapshotSource:    fetches a pre-built sites.json from static hosting.
 *                       Recommended: a scheduled job holds the Vivery key,
 *                       pulls AccessFood, maps it, and publishes sites.json.
 *                       Phones never see the key and never touch Vivery.
 *
 * Switching source is a one-line change in the app's config.
 */
import type { Feed } from './types';
import type { RawLocationsResponse } from './accessfood/raw';
import { mapResponse } from './accessfood/mapper';
import sample from './mock/accessfood-sample.json';

export interface SiteSource {
  /** Must reject (not return empty) on network or server failure, so the cache keeps the last good copy. */
  fetchFeed(signal?: AbortSignal): Promise<Feed>;
}

export class MockSource implements SiteSource {
  constructor(private delayMs = 0, private fail = false) {}
  async fetchFeed(): Promise<Feed> {
    if (this.delayMs) await new Promise(r => setTimeout(r, this.delayMs));
    if (this.fail) throw new Error('mock network failure');
    const { feed } = mapResponse(sample as RawLocationsResponse);
    return { ...feed, source: 'mock' };
  }
}

export interface AccessFoodConfig {
  /** Placeholder until Vivery confirms. Do not ship a guess. */
  baseUrl: string;
  /** Path for the region's locations. Placeholder. */
  locationsPath: string;
  apiKey: string;
  /** Food bank region in AccessFood. Confirmed from the Food Locator: 75. */
  regionId: number;
  /** Food Locator map id, from the widget. */
  mapId: string;
}

export const ACCESSFOOD_DEFAULTS: Omit<AccessFoodConfig, 'apiKey'> = {
  baseUrl: 'https://api.accessfood.org',
  locationsPath: '/TODO-confirm-with-vivery',
  regionId: 75,
  mapId: '36a7d74c-68ef-45ea-b4f4-55887d59086f',
};

export class AccessFoodSource implements SiteSource {
  constructor(private cfg: AccessFoodConfig, private fetchImpl: typeof fetch = fetch) {}
  async fetchFeed(signal?: AbortSignal): Promise<Feed> {
    const url = new URL(this.cfg.locationsPath, this.cfg.baseUrl);
    url.searchParams.set('regionId', String(this.cfg.regionId));
    const res = await this.fetchImpl(url.toString(), {
      signal,
      // Header name is a guess; confirm with Vivery.
      headers: { Accept: 'application/json', 'x-api-key': this.cfg.apiKey },
    });
    if (!res.ok) throw new Error(`AccessFood HTTP ${res.status}`);
    const raw = (await res.json()) as RawLocationsResponse;
    const { feed, skipped } = mapResponse(raw);
    if (skipped.length) console.warn(`AccessFood: skipped ${skipped.length} records`, skipped);
    if (!feed.sites.length) throw new Error('AccessFood returned no usable sites'); // keep last good copy
    return feed;
  }
}

export class SnapshotSource implements SiteSource {
  constructor(private url: string, private fetchImpl: typeof fetch = fetch) {}
  async fetchFeed(signal?: AbortSignal): Promise<Feed> {
    // No cookies, no identifiers, no query string about the person.
    const res = await this.fetchImpl(this.url, { signal, credentials: 'omit', headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
    const feed = (await res.json()) as Feed;
    if (!Array.isArray(feed.sites) || !feed.sites.length) throw new Error('Snapshot has no sites');
    return feed;
  }
}
