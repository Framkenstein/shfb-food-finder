/**
 * Data sources. The app depends only on the SiteSource interface.
 *
 *  - MockSource:     sample data in Vivery's real API shape, for building and tests.
 *  - SnapshotSource: fetches the pre-built sites.json from static hosting. This is
 *                    what the app uses in production: a scheduled job holds the
 *                    Vivery key, pulls the API, maps it and publishes sites.json.
 *                    Phones never see the key and never touch Vivery.
 *  - ViverySource:   calls the Vivery API. Used only by that scheduled job
 *                    (scripts/publish-snapshot.ts), never inside the app.
 */
import type { Feed } from './types';
import type { ViveryData, ViveryLocation, ViveryProgram } from './accessfood/raw';
import { mapVivery } from './accessfood/mapper';
import sample from './mock/vivery-sample.json';

/** Wrapped because browsers refuse `fetch` when it is called as a method (this.fetchImpl(...)). */
const webFetch: typeof fetch = (...a) => fetch(...a);

export interface SiteSource {
  /** Must reject (not return empty) on network or server failure, so the cache keeps the last good copy. */
  fetchFeed(signal?: AbortSignal): Promise<Feed>;
}

export class MockSource implements SiteSource {
  constructor(private delayMs = 0, private fail = false) {}
  async fetchFeed(): Promise<Feed> {
    if (this.delayMs) await new Promise(r => setTimeout(r, this.delayMs));
    if (this.fail) throw new Error('mock network failure');
    const { feed } = mapVivery(sample as unknown as ViveryData);
    return { ...feed, source: 'mock' };
  }
}

export interface ViveryConfig {
  baseUrl: string;
  apiKey: string;
  /** If set, only list sites approved on this Vivery network (our food bank). */
  networkId?: number;
  /** Records per request ($top). */
  pageSize: number;
}

export const VIVERY_DEFAULTS: Omit<ViveryConfig, 'apiKey'> = {
  baseUrl: 'https://api.vivery.org',
  networkId: undefined, // set once the live data confirms our NetworkId
  pageSize: 500,
};

/** Vivery API client: GET /api/public/token with header api_key, then OData lists with that token. */
export class ViverySource implements SiteSource {
  private token: string | null = null;
  constructor(private cfg: ViveryConfig, private fetchImpl: typeof fetch = webFetch) {}

  private async auth(signal?: AbortSignal): Promise<string> {
    if (this.token) return this.token;
    const res = await this.fetchImpl(`${this.cfg.baseUrl}/api/public/token`, { signal, headers: { api_key: this.cfg.apiKey } });
    if (!res.ok) throw new Error(`Vivery token HTTP ${res.status}`);
    const text = (await res.text()).trim().replace(/^"|"$/g, '');
    if (!text) throw new Error('Vivery returned an empty token');
    return (this.token = text);
  }

  /** All records of one endpoint, paging with $top/$skip. */
  async list<T>(endpoint: string, signal?: AbortSignal): Promise<T[]> {
    const token = await this.auth(signal);
    const out: T[] = [];
    for (let page = 0; page < 100; page++) {
      const url = `${this.cfg.baseUrl}/api/public/${endpoint}?$top=${this.cfg.pageSize}&$skip=${page * this.cfg.pageSize}`;
      const res = await this.fetchImpl(url, { signal, headers: { Accept: 'application/json', Authorization: token } });
      if (!res.ok) throw new Error(`Vivery ${endpoint} HTTP ${res.status}`);
      const body = (await res.json()) as { value?: T[] };
      if (!Array.isArray(body.value)) throw new Error(`Vivery ${endpoint}: no value list`);
      out.push(...body.value);
      if (body.value.length < this.cfg.pageSize) return out;
    }
    throw new Error(`Vivery ${endpoint}: too many pages`);
  }

  async fetchRaw(signal?: AbortSignal): Promise<ViveryData> {
    const locations = await this.list<ViveryLocation>('location', signal);
    const programs = await this.list<ViveryProgram>('locationservices', signal);
    return { locations, programs, fetchedAt: new Date().toISOString() };
  }

  async fetchFeed(signal?: AbortSignal): Promise<Feed> {
    const { feed, skipped } = mapVivery(await this.fetchRaw(signal), { networkId: this.cfg.networkId });
    if (skipped.length) console.warn(`Vivery: skipped ${skipped.length} locations`);
    if (!feed.sites.length) throw new Error('Vivery returned no usable sites'); // keep last good copy
    return feed;
  }
}

export class SnapshotSource implements SiteSource {
  constructor(private url: string, private fetchImpl: typeof fetch = webFetch) {}
  async fetchFeed(signal?: AbortSignal): Promise<Feed> {
    // No cookies, no identifiers, no query string about the person.
    const res = await this.fetchImpl(this.url, { signal, credentials: 'omit', headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Snapshot HTTP ${res.status}`);
    const feed = (await res.json()) as Feed;
    if (!Array.isArray(feed.sites) || !feed.sites.length) throw new Error('Snapshot has no sites');
    return feed;
  }
}
