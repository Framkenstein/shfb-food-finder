import { siteStatus, statusRank, type Status } from '../core/schedule';
import { miles } from '../core/geo';
import type { ServiceKind, Site } from '../core/types';

export interface Row { site: Site; status: Status; dist: number }
export type Filter = 'open' | 'all';

export function rows(sites: Site[], now: Date, from: { lat: number; lon: number }, service: ServiceKind | null): Row[] {
  return sites
    .filter(s => !service || s.services.includes(service))
    .map(site => ({ site, status: siteStatus(site, now), dist: miles(from.lat, from.lon, site.lat, site.lon) }));
}

/** "12 Main St, Watsonville", or just the town when Vivery has no street. */
export const place = (s: Site) => [s.address.line1, s.address.city].filter(Boolean).join(', ');

/** Open sites nearest first; the rest by soonest opening, then distance. */
export function split(list: Row[]) {
  const open = list.filter(r => r.status.state === 'open').sort((a, b) => a.dist - b.dist);
  const later = list.filter(r => r.status.state !== 'open').sort((a, b) => statusRank(a.status) - statusRank(b.status) || a.dist - b.dist);
  return { open, later };
}
