import { describe, it, expect } from 'vitest';
import { rows, split } from '../src/ui/sites';
import { mapResponse } from '../src/core/accessfood/mapper';
import sample from '../src/core/mock/accessfood-sample.json';

const { feed } = mapResponse(sample as any);
const santaCruz = { lat: 36.9741, lon: -122.0308 };
const watsonville = { lat: 36.9105, lon: -121.7569 };
const thu1030 = new Date('2026-12-10T10:30:00-08:00'); // 2nd Thursday

describe('find food list', () => {
  it('puts open sites first, nearest first', () => {
    const { open, later } = split(rows(feed.sites, thu1030, santaCruz, null));
    expect(open.length).toBeGreaterThan(2);
    expect(open.every(r => r.status.state === 'open')).toBe(true);
    for (let i = 1; i < open.length; i++) expect(open[i].dist).toBeGreaterThanOrEqual(open[i - 1].dist);
    expect(later.every(r => r.status.state !== 'open')).toBe(true);
  });
  it('closed sites are ordered by soonest opening', () => {
    const { later } = split(rows(feed.sites, thu1030, santaCruz, null));
    const first = later[0].status, second = later[1].status;
    expect(first.state).toBe('closed');
    if (first.state === 'closed' && second.state === 'closed')
      expect(first.daysAhead * 1440 + first.opensAt).toBeLessThanOrEqual(second.daysAhead * 1440 + second.opensAt);
  });
  it('distance changes with the chosen town', () => {
    const near = (from: typeof santaCruz) => [...rows(feed.sites, thu1030, from, null)].sort((a, b) => a.dist - b.dist)[0].site.address.city;
    expect(near(watsonville)).toBe('Watsonville');
    expect(near(santaCruz)).toBe('Santa Cruz');
  });
  it('filters match the Food Locator categories', () => {
    expect(rows(feed.sites, thu1030, santaCruz, 'meal').every(r => r.site.services.includes('meal'))).toBe(true);
    const diapers = rows(feed.sites, thu1030, santaCruz, 'diapers').map(r => r.site.name);
    expect(diapers).toContain('Soquel Diaper Bank');
    expect(rows(feed.sites, thu1030, santaCruz, 'food_distribution').map(r => r.site.name)).not.toContain('Soquel Diaper Bank');
  });
});
