import { describe, it, expect } from 'vitest';
import { mapResponse, parseTime, parseWeeks, parseDay } from '../src/core/accessfood/mapper';
import { siteStatus, localParts } from '../src/core/schedule';
import { MockSource, SnapshotSource, AccessFoodSource, ACCESSFOOD_DEFAULTS } from '../src/core/sources';
import { FeedCache, MemoryKV, freshness, HOUR } from '../src/core/cache';
import { t, time, statusText, sessionLines, checkPacks } from '../src/core/i18n';
import { miles } from '../src/core/geo';
import sample from '../src/core/mock/accessfood-sample.json';
import type { Feed, Site } from '../src/core/types';

// Pacific wall-clock → Date. December is PST (UTC-8).
const pst = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00-08:00`);
const { feed, skipped } = mapResponse(sample as any);
const byName = (n: string) => feed.sites.find(s => s.name.startsWith(n)) as Site;

describe('mapper', () => {
  it('parses messy times, days and week patterns', () => {
    expect(parseTime('9:00 AM')).toBe('09:00');
    expect(parseTime('12:00 PM')).toBe('12:00');
    expect(parseTime('12am')).toBe('00:00');
    expect(parseTime('1730')).toBe('17:30');
    expect(parseTime('17:30:00')).toBe('17:30');
    expect(parseTime('late')).toBeNull();
    expect(parseDay('Thu')).toBe(4);
    expect(parseDay(0)).toBe(0);
    expect(parseDay('Funday')).toBeNull();
    expect(parseWeeks('Every week')).toBeUndefined();
    expect(parseWeeks('2nd & 4th')).toEqual([2, 4]);
    expect(parseWeeks('Last')).toEqual([-1]);
    expect(parseWeeks('sometimes')).toBeNull();
  });
  it('maps good records and skips bad ones without throwing', () => {
    expect(feed.sites).toHaveLength(16);
    expect(skipped.map(s => s.reason).sort()).toEqual(['inactive', 'no coordinates', 'no usable hours']);
  });
  it('merges same-time days and translates tags', () => {
    const w = byName('Watsonville Community');
    expect(w.sessions).toEqual([{ days: [1, 3, 5], start: '09:00', end: '13:00' }]);
    expect(w.services).toEqual(['food_distribution', 'diapers']);
    expect(w.requirements).toEqual(expect.arrayContaining(['no_id', 'bring_bags', 'walk_up', 'spanish_spoken', 'diapers_available']));
    expect(byName('Ben Lomond').requirements).toContain('appointment_needed');
    expect(byName('Ben Lomond').type).toBe('senior');
  });
});

describe('schedule (Pacific time)', () => {
  it('open now, with closing time', () => {
    const s = siteStatus(byName('Watsonville Community'), pst('2026-12-14', '10:30')); // Monday
    expect(s).toMatchObject({ state: 'open', closesAt: 13 * 60 });
  });
  it('end time is exclusive', () => {
    expect(siteStatus(byName('Watsonville Community'), pst('2026-12-14', '13:00')).state).toBe('closed');
  });
  it('2nd & 4th Thursday only', () => {
    const p = byName('Pajaro');
    expect(siteStatus(p, pst('2026-12-10', '10:30')).state).toBe('open');   // 2nd Thu of Dec
    expect(siteStatus(p, pst('2026-12-17', '10:30')).state).toBe('closed'); // 3rd Thu
    expect(siteStatus(p, pst('2026-12-24', '10:30')).state).toBe('open');   // 4th Thu
    expect(siteStatus(p, pst('2026-12-17', '10:30'))).toMatchObject({ daysAhead: 7, ymd: '2026-12-24' });
  });
  it('last Saturday of the month', () => {
    const sv = byName('Scotts Valley');
    expect(siteStatus(sv, pst('2026-12-26', '10:30')).state).toBe('open');  // last Sat of Dec
    expect(siteStatus(sv, pst('2026-12-19', '10:30')).state).toBe('closed');
  });
  it('holiday closure and changed hours', () => {
    const w = byName('Watsonville Community');
    expect(siteStatus(w, pst('2026-12-25', '10:00')).state).toBe('closed'); // Friday, Christmas
    const d = byName('Downtown');
    expect(siteStatus(d, pst('2026-12-24', '12:30')).state).toBe('closed'); // early close
    expect(siteStatus(d, pst('2026-12-24', '11:15'))).toMatchObject({ state: 'open', closesAt: 720 });
  });
  it('date-limited hours stop after validTo', () => {
    const k = byName('Corralitos');
    expect(siteStatus(k, pst('2027-06-10', '14:00')).state).toBe('open');
    expect(siteStatus(k, pst('2027-06-17', '15:00')).state).not.toBe('open');
  });
  it('uses Pacific time even across DST', () => {
    expect(localParts(new Date('2027-07-01T17:00:00Z')).minutes).toBe(10 * 60); // PDT
    expect(localParts(new Date('2027-01-01T17:00:00Z')).minutes).toBe(9 * 60);  // PST
  });
});

describe('strings', () => {
  it('English and Spanish have the same keys and placeholders', () => {
    expect(checkPacks()).toEqual([]);
  });
  it('formats times and status in both languages', () => {
    expect(time('en', 9 * 60)).toBe('9:00 AM');
    expect(time('es', 16 * 60)).toBe('4:00 p. m.');
    expect(time('es', 720)).toBe('mediodía');
    expect(statusText('es', { state: 'open', closesAt: 13 * 60 })).toBe('Abierto ahora · cierra a la 1:00 p. m.');
    expect(statusText('es', { state: 'open', closesAt: 720 })).toBe('Abierto ahora · cierra al mediodía');
    expect(statusText('en', { state: 'closed', daysAhead: 1, weekday: 4, opensAt: 600, ymd: '' })).toBe('Opens tomorrow at 10:00 AM');
    expect(statusText('es', { state: 'closed', daysAhead: 3, weekday: 4, opensAt: 600, ymd: '' })).toBe('Abre el jueves a las 10:00 a. m.');
  });
  it('describes monthly hours', () => {
    expect(sessionLines('en', byName('Pajaro'))).toEqual(['2nd & 4th Thursday of the month, 10:00 AM – noon']);
    expect(sessionLines('es', byName('Pajaro'))).toEqual(['2.º y 4.º jueves del mes, 10:00 a. m. – mediodía']);
    expect(sessionLines('es', byName('Freedom'))[0]).toBe('Todos los martes, 2:00 p. m. – 5:00 p. m.');
    expect(sessionLines('en', byName('Scotts'))[1]).toBe('last Saturday of the month, 10:00 AM – noon');
  });
  it('fills placeholders', () => {
    expect(t('en', 'call.confirm', { n: '831-662-0991' })).toBe('Call 831-662-0991?');
  });
});

describe('offline cache', () => {
  const bundled: Feed = { ...feed, source: 'bundled', generatedAt: '2026-12-01T00:00:00Z' };
  it('shows bundled copy first, then saves a refresh', async () => {
    const kv = new MemoryKV();
    const c = new FeedCache(kv, new MockSource(), bundled);
    const first = await c.load();
    expect(first.feed.source).toBe('bundled');
    const r = await c.refresh(first);
    expect(r).toMatchObject({ ok: true, changed: true });
    expect((await c.load()).feed.source).toBe('mock');
  });
  it('a failed refresh keeps the last good copy', async () => {
    const kv = new MemoryKV();
    let now = Date.parse('2026-12-12T08:00:00Z');
    const good = new FeedCache(kv, new MockSource(), bundled, () => now);
    const saved = (await good.refresh(await good.load())).stored;
    now += 7 * HOUR;
    const bad = new FeedCache(kv, new MockSource(0, true), bundled, () => now);
    const r = await bad.refresh(await bad.load());
    expect(r.ok).toBe(false);
    expect(r.stored.savedAt).toBe(saved.savedAt);
  });
  it('does not refresh more often than every 6 hours', async () => {
    const kv = new MemoryKV();
    let now = Date.parse('2026-12-12T08:00:00Z');
    const c = new FeedCache(kv, new MockSource(), bundled, () => now);
    const s = (await c.refresh(await c.load())).stored;
    now += 2 * HOUR;
    expect(c.shouldRefresh(s)).toBe(false);
    now += 5 * HOUR;
    expect(c.shouldRefresh(s)).toBe(true);
  });
  it('ignores a corrupt saved copy', async () => {
    const kv = new MemoryKV();
    kv.m.set('shfb.feed.v1', '{not json');
    expect((await new FeedCache(kv, new MockSource(), bundled).load()).feed.source).toBe('bundled');
  });
  it('freshness levels', () => {
    const now = Date.parse('2026-12-12T00:00:00Z');
    expect(freshness('2026-12-11T00:00:00Z', now)).toBe('fresh');
    expect(freshness('2026-12-05T00:00:00Z', now)).toBe('stale');
    expect(freshness('2026-11-20T00:00:00Z', now)).toBe('old');
  });
});

describe('sources', () => {
  it('snapshot source sends no credentials and rejects empty data', async () => {
    let seen: RequestInit | undefined;
    const f = (async (_u: string, init: RequestInit) => { seen = init; return new Response(JSON.stringify({ sites: [] })); }) as any;
    await expect(new SnapshotSource('https://example.org/sites.json', f).fetchFeed()).rejects.toThrow();
    expect(seen?.credentials).toBe('omit');
  });
  it('AccessFood source maps the response and rejects HTTP errors', async () => {
    const ok = (async () => new Response(JSON.stringify(sample))) as any;
    const src = new AccessFoodSource({ ...ACCESSFOOD_DEFAULTS, apiKey: 'test' }, ok);
    expect((await src.fetchFeed()).sites).toHaveLength(16);
    const bad = (async () => new Response('nope', { status: 503 })) as any;
    await expect(new AccessFoodSource({ ...ACCESSFOOD_DEFAULTS, apiKey: 'x' }, bad).fetchFeed()).rejects.toThrow('503');
  });
});

describe('geo', () => {
  it('distance is sane', () => {
    expect(miles(36.9741, -122.0308, 36.9105, -121.7569)).toBeGreaterThan(14);
    expect(miles(36.9741, -122.0308, 36.9105, -121.7569)).toBeLessThan(17);
  });
});
