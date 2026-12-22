import { describe, it, expect } from 'vitest';
import { mapVivery, parseTime, parseFrequency, parseDay } from '../src/core/accessfood/mapper';
import { siteStatus, localParts } from '../src/core/schedule';
import { MockSource, SnapshotSource, ViverySource, VIVERY_DEFAULTS } from '../src/core/sources';
import { FeedCache, MemoryKV, freshness, HOUR } from '../src/core/cache';
import { t, time, statusText, sessionLines, checkPacks } from '../src/core/i18n';
import { miles } from '../src/core/geo';
import sample from '../src/core/mock/vivery-sample.json';
import type { Feed, Site } from '../src/core/types';

// Pacific wall-clock → Date. December is PST (UTC-8).
const pst = (ymd: string, hhmm: string) => new Date(`${ymd}T${hhmm}:00-08:00`);
const { feed, skipped } = mapVivery(sample as any);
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
    expect(parseTime('9:30AM')).toBe('09:30'); // Vivery program format
    expect(parseTime('12:00PM')).toBe('12:00');
    expect(parseFrequency('Every Week', '')).toBeUndefined();
    expect(parseFrequency('Week Of Month', '2nd')).toEqual([2]);
    expect(parseFrequency('Day of Month', '3rd')).toEqual([3]); // live data: 3rd <weekday> of the month
    expect(parseFrequency('Every Other Week', '')).toBe('every other week');
    expect(parseFrequency('Contact For Hours', '')).toBe('contact for hours');
  });
  it('maps good records and skips bad ones without throwing', () => {
    expect(feed.sites).toHaveLength(18);
    expect(skipped.map(s => s.reason).sort()).toEqual(['inactive', 'no coordinates', 'not approved for this map']);
  });
  it('merges same-time days and translates tags', () => {
    const w = byName('Watsonville Community');
    expect(w.sessions).toEqual([{ days: [1, 3, 5], start: '09:00', end: '13:00' }]);
    expect(w.services).toEqual(['food_distribution', 'diapers']);
    expect(w.requirements).toEqual(expect.arrayContaining(['walk_up', 'spanish_spoken', 'diapers_available']));
    expect(byName('Pajaro').requirements).toContain('drive_through');
    expect(byName('Pajaro').type).toBe('mobile');
    expect(byName('Pajaro').sessions).toEqual([{ days: [4], start: '10:00', end: '12:00', weeksOfMonth: [2, 4] }]);
    expect(byName('Davenport').sessions).toEqual([{ days: [4], start: '11:00', end: '13:00' }]); // location hours fallback
    expect(byName('Soquel Diaper').services).toEqual(['diapers']);
    expect(byName('Corralitos').note).toEqual({ en: 'Runs during the school year.' });
    expect(byName('Corralitos').requirements).toContain('kids_under_18');
    expect(byName('Watsonville Community').requirements).toContain('no_id'); // from "No ID required" in qualifications
    expect(byName('Watsonville Community').note).toEqual({ en: 'No ID required. All are welcome.' });
    expect(byName('Ben Lomond').note).toEqual({ en: 'Santa Cruz County residents 60+' });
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
  it('4th Saturday of the month', () => {
    const sv = byName('Scotts Valley');
    expect(siteStatus(sv, pst('2026-12-26', '10:30')).state).toBe('open');  // 4th Sat of Dec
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
    const k: Site = { ...byName('Corralitos'), sessions: [{ days: [4], start: '14:30', end: '16:00', validTo: '2027-06-10' }] };
    expect(siteStatus(k, pst('2027-06-10', '14:00')).state).toBe('open');
    expect(siteStatus(k, pst('2027-06-17', '15:00')).state).not.toBe('open');
  });
  it('call-for-hours and every-other-week sites are listed but never "open now"', () => {
    const call = byName('La Selva');
    expect(call.sessions).toEqual([]);
    expect(call.hoursNote).toEqual({ en: 'Call for Hours' });
    expect(siteStatus(call, pst('2026-12-15', '10:30')).state).toBe('none');
    expect(sessionLines('en', call)).toEqual(['Call for hours']);
    const eow = byName('Bonny Doon');
    expect(siteStatus(eow, pst('2026-12-15', '10:30')).state).toBe('none'); // a Tuesday
    expect(sessionLines('en', eow)).toEqual(['Every other Tuesday, 10:00 AM – noon (call to confirm which weeks)']);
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
    expect(sessionLines('en', byName('Scotts'))[1]).toBe('4th Saturday of the month, 10:00 AM – noon');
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
  it('Vivery source gets a token, pages through both endpoints and maps them', async () => {
    const calls: Array<{ url: string; headers: Record<string, string> }> = [];
    const data = sample as any;
    const f = (async (url: string, init: RequestInit) => {
      calls.push({ url, headers: init.headers as Record<string, string> });
      if (url.endsWith('/token')) return new Response('"jwt-123"');
      const u = new URL(url);
      const list = u.pathname.endsWith('/location') ? data.locations : data.programs;
      const top = Number(u.searchParams.get('$top')), skip = Number(u.searchParams.get('$skip'));
      return new Response(JSON.stringify({ value: list.slice(skip, skip + top) }));
    }) as any;
    const src = new ViverySource({ ...VIVERY_DEFAULTS, apiKey: 'k', pageSize: 5 }, f);
    expect((await src.fetchFeed()).sites).toHaveLength(18);
    expect(calls[0]).toMatchObject({ url: 'https://api.vivery.org/api/public/token', headers: { api_key: 'k' } });
    expect(calls[1].headers.Authorization).toBe('jwt-123');
    expect(calls.filter(c => c.url.includes('/location?')).length).toBe(5); // 21 locations, 5 per page
  });
  it('Vivery source rejects HTTP errors so the last good copy stays', async () => {
    const bad = (async () => new Response('nope', { status: 503 })) as any;
    await expect(new ViverySource({ ...VIVERY_DEFAULTS, apiKey: 'x' }, bad).fetchFeed()).rejects.toThrow('503');
  });
});

describe('Vivery edge cases', () => {
  const loc = (over: object = {}) => ({ LocationId: 1, LocationName: 'A', ActiveInd: true, Latitude: 36.9, Longitude: -122,
    Networks: [{ NetworkId: 75, ApprovedInd: 'True' }], ...over });
  const prog = (over: object = {}) => ({ LocationServiceId: 9, LocationId: 1, ActiveInd: true, CategoryName: 'Food Program',
    FoodCategoryName: 'Food Distribution', LocationServiceSchedules: [{ Day: 'Monday', OpenTime: '9:00AM', CloseTime: '11:00AM', FrequencyType: 'Every Week', Frequency: '' }], ...over });
  it('hides unapproved sites and checks our network', () => {
    expect(mapVivery({ locations: [loc({ Networks: [{ NetworkId: 75, ApprovedInd: 'False' }] })], programs: [prog()] }).skipped[0].reason).toBe('not approved for this map');
    expect(mapVivery({ locations: [loc()], programs: [prog()] }, { networkId: 12 }).feed.sites).toHaveLength(0);
    expect(mapVivery({ locations: [loc()], programs: [prog()] }, { networkId: 75 }).feed.sites).toHaveLength(1);
  });
  it('leaves out sites far outside the county (a stray Illinois record was in the live data)', () => {
    const r = mapVivery({ locations: [loc({ Latitude: 41.61, Longitude: -87.65 })], programs: [prog()] });
    expect(r.skipped[0].reason).toBe('outside Santa Cruz County');
    expect(mapVivery({ locations: [loc({ Latitude: 36.905, Longitude: -121.747 })], programs: [prog()] }).feed.sites).toHaveLength(1); // Pajaro
  });
  it('counts hours it cannot show, and skips non-food programs', () => {
    const r = mapVivery({ locations: [loc()], programs: [prog({ LocationServiceSchedules: [{ Day: 'Tuesday', OpenTime: '9:00AM', CloseTime: '10:00AM', FrequencyType: 'Every Other Week', Frequency: '' }] })] });
    expect(r.feed.sites[0].sessions[0].everyOtherWeek).toBe(true);
    const bad = mapVivery({ locations: [loc()], programs: [prog({ LocationServiceSchedules: [{ Day: 'Funday', OpenTime: 'late', CloseTime: 'later', FrequencyType: 'Every Week' }] })] });
    expect(bad.droppedHours).toEqual({ 'unreadable day': 1 });
    expect(bad.feed.sites[0].sessions).toEqual([]); // still listed, as call for hours
    const legal = mapVivery({ locations: [loc()], programs: [prog({ CategoryName: 'Legal Assistance', FoodCategoryName: '' })] });
    expect(legal.skipped[0].reason).toBe('no food programs');
  });
  it('a program closure only closes a multi-program site when all programs close', () => {
    const closed = [{ SpecialDate: '2026-12-25', ClosedInd: 'Closed', OpenTime: '', CloseTime: '', Notes: '' }];
    const one = mapVivery({ locations: [loc()], programs: [prog({ LocationServiceSpecialHours: closed }), prog({ LocationServiceId: 10 })] });
    expect(one.feed.sites[0].exceptions).toEqual([]);
    const both = mapVivery({ locations: [loc()], programs: [prog({ LocationServiceSpecialHours: closed }), prog({ LocationServiceId: 10, LocationServiceSpecialHours: closed })] });
    expect(both.feed.sites[0].exceptions).toEqual([{ date: '2026-12-25', closed: true }]);
  });
});

describe('geo', () => {
  it('distance is sane', () => {
    expect(miles(36.9741, -122.0308, 36.9105, -121.7569)).toBeGreaterThan(14);
    expect(miles(36.9741, -122.0308, 36.9105, -121.7569)).toBeLessThan(17);
  });
});
