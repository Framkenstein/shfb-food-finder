/**
 * Translates Vivery API records (raw.ts) into the app's model (types.ts).
 *
 * One Site per Vivery Location (Vivery groups programs by address, so one
 * location = one place to go). Hours come from the location's food programs,
 * because program hours say when help is actually available; if a location
 * has no program hours we fall back to the location's own hours.
 *
 * Rules:
 *  - Never throw on one bad record: skip it and report it in `skipped`.
 *  - Never show raw unknown tags to people: unknown features are dropped.
 *  - Inactive or unapproved locations and programs are left out.
 *  - A site with no usable coordinates or no usable hours is skipped, because
 *    the app can't place it or say when it is open.
 */
import type { ViveryData, ViveryLocation, ViveryNetwork, ViveryProgram, ViverySchedule, ViverySpecialHours } from './raw';
import type { DateException, Feed, Requirement, ServiceKind, Session, Site, SiteType, Weekday } from '../types';

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function parseDay(d: string | number | undefined): Weekday | null {
  if (d === undefined || d === null) return null;
  if (typeof d === 'number') return d >= 0 && d <= 6 ? (d as Weekday) : null;
  const s = d.trim().toLowerCase();
  if (/^\d$/.test(s)) return parseDay(Number(s));
  if (s.length < 3) return null;
  const i = DAY_NAMES.findIndex(n => n.startsWith(s.slice(0, 3)));
  return i >= 0 ? (i as Weekday) : null;
}

/** Accepts "9:30AM", "9:30 AM", "09:00", "9am", "0900", "17:30:00". Returns "HH:MM" or null. */
export function parseTime(t: string | undefined): string | null {
  if (!t) return null;
  const s = t.trim().toLowerCase().replace(/\./g, '');
  const m = s.match(/^(\d{1,2})(?::?(\d{2}))?(?::\d{2})?\s*(am|pm|a|p)?$/);
  if (!m) return null;
  let h = Number(m[1]);
  const min = Number(m[2] ?? '0');
  const ap = m[3];
  if (ap) {
    if (h < 1 || h > 12) return null;
    if (ap.startsWith('p') && h !== 12) h += 12;
    if (ap.startsWith('a') && h === 12) h = 0;
  }
  if (h > 24 || min > 59) return null;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

/**
 * Vivery's Frequency + FrequencyType → weeksOfMonth.
 * undefined = every week; [n] = nth weekday of the month ("3rd Wednesday"); [-1] = last.
 * In the live data both "Day of Month" and "Week Of Month" rows carry a weekday
 * plus "1st".."4th", meaning the nth weekday of the month.
 * Returns a string reason when the row isn't a fixed schedule:
 *  - "every other week": Vivery stores no anchor week, so nobody can say which weeks.
 *  - "contact for hours": no times; the row's note says what to do.
 */
export function parseFrequency(type: string | undefined, freq: string | number | undefined): number[] | undefined | string {
  const t = (type ?? '').trim().toLowerCase();
  if (!t || t === 'every week' || t === 'weekly') return undefined;
  if (t === 'every other week') return 'every other week';
  if (t.startsWith('contact')) return 'contact for hours';
  if (t === 'week of month' || t === 'day of month' || t.startsWith('last')) {
    const f = String(freq ?? '').trim().toLowerCase();
    if (t.startsWith('last') || f.startsWith('last')) return [-1];
    const n = Number(f.match(/^(\d)/)?.[1]);
    return n >= 1 && n <= 5 ? [n] : `bad ${t}`;
  }
  return `unknown frequency "${type}"`;
}

const FEATURE_MAP: Array<[RegExp, Requirement]> = [
  [/no id|no documentation|no paperwork/i, 'no_id'],
  [/bring.*bag/i, 'bring_bags'],
  [/drive/i, 'drive_through'],
  [/walk/i, 'walk_up'],
  [/proof of address|address verification/i, 'proof_of_address'],
  [/appointment|reservation/i, 'appointment_needed'],
  [/resident/i, 'county_resident'],
  [/seated|sit down|dine/i, 'seated_meal'],
  [/diaper/i, 'diapers_available'],
];

/** Program keys whose string arrays we read for features (names aren't documented). */
const FEATURE_KEY = /feature|item|offer|dietary|language|tag/i;

const isTrue = (v: unknown) => v === true || (typeof v === 'string' && v.trim().toLowerCase() === 'true');
const clean = (s: unknown) => (typeof s === 'string' ? s.trim() : '');
/** "Food Program", but not "Distribution of Non-Food Items". */
const isFoodCategory = (c: unknown) => /food/i.test(clean(c)) && !/non-food/i.test(clean(c));

/** Approved for the map. If networkId is given, it must be approved on that network. */
function approved(networks: ViveryNetwork[] | undefined, networkId?: number): boolean {
  if (!networks || !networks.length) return true; // not reported: don't hide the site
  return networks.some(n => isTrue(n.ApprovedInd) && (networkId === undefined || Number(n.NetworkId) === networkId));
}

/** Text with HTML tags and entities removed (Vivery's rich-text fields). */
function plain(s: unknown): string {
  return clean(s).replace(/<\/p>\s*<p>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'")
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

/** Groups a program is limited to ("Only these groups"), e.g. "Children / Youth". */
function audienceOnly(p: ViveryProgram): string[] {
  const a = p.ProgramAudience as { Audience?: string; AudienceGroups?: unknown } | undefined;
  if (!a || !/^only/i.test(clean(a.Audience)) || !Array.isArray(a.AudienceGroups)) return [];
  return a.AudienceGroups.filter((g): g is string => typeof g === 'string');
}

function stringArrays(p: ViveryProgram): string[] {
  const out: string[] = [];
  for (const [k, v] of Object.entries(p)) {
    if (!FEATURE_KEY.test(k) || !Array.isArray(v)) continue;
    for (const x of v) if (typeof x === 'string') out.push(x);
    else if (x && typeof x === 'object') for (const y of Object.values(x)) if (typeof y === 'string') out.push(y);
  }
  return out;
}

type SchedOut = { ok: Session } | { skip: string } | { call: string };

function mapSchedule(r: ViverySchedule): SchedOut {
  const weeks = parseFrequency(r.FrequencyType, r.Frequency);
  if (weeks === 'contact for hours') return { call: clean(r.Notes) };
  const day = parseDay(r.Day);
  const start = parseTime(r.OpenTime);
  const end = parseTime(r.CloseTime);
  if (day === null) return { skip: 'unreadable day' };
  if (!start || !end || end <= start) return { skip: 'unreadable time' };
  if (weeks === 'every other week') return { ok: { days: [day], start, end, everyOtherWeek: true } };
  if (typeof weeks === 'string') return { skip: weeks };
  const s: Session = { days: [day], start, end };
  if (weeks) s.weeksOfMonth = weeks;
  return { ok: s };
}

/**
 * Vivery sends one row per weekday per week ("2nd Thu", "4th Thu"). First join
 * rows for the same day and time into one week list (a weekly row wins), then
 * join days that share times and weeks into one multi-day session.
 */
function mergeSessions(list: Session[]): Session[] {
  const sameSlot = new Map<string, Session>();
  for (const s of list) for (const d of s.days) {
    const k = [d, s.start, s.end, s.validFrom ?? '', s.validTo ?? '', s.everyOtherWeek ? 'eow' : ''].join('|');
    const cur = sameSlot.get(k);
    if (!cur) { sameSlot.set(k, { ...s, days: [d], weeksOfMonth: s.weeksOfMonth && [...s.weeksOfMonth] }); continue; }
    if (!cur.weeksOfMonth || !s.weeksOfMonth) { delete cur.weeksOfMonth; continue; }
    for (const w of s.weeksOfMonth) if (!cur.weeksOfMonth.includes(w)) cur.weeksOfMonth.push(w);
    cur.weeksOfMonth.sort((a, b) => (a === -1 ? 9 : a) - (b === -1 ? 9 : b));
  }
  const byKey = new Map<string, Session>();
  for (const s of sameSlot.values()) {
    if (!s.weeksOfMonth) delete s.weeksOfMonth;
    const k = [s.start, s.end, (s.weeksOfMonth ?? []).join(','), s.validFrom ?? '', s.validTo ?? '', s.everyOtherWeek ? 'eow' : ''].join('|');
    const cur = byKey.get(k);
    if (cur) { for (const d of s.days) if (!cur.days.includes(d)) cur.days.push(d); cur.days.sort(); }
    else byKey.set(k, { ...s, days: [...s.days] });
  }
  return [...byKey.values()];
}

function mapSpecial(e: ViverySpecialHours): DateException | null {
  const date = clean(e.SpecialDate).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const x: DateException = { date, closed: clean(e.ClosedInd).toLowerCase() !== 'open' };
  const st = parseTime(e.OpenTime), en = parseTime(e.CloseTime);
  if (!x.closed) { if (st && en && en > st) { x.start = st; x.end = en; } else x.closed = true; }
  const note = clean(e.Notes);
  if (note) x.note = { en: note };
  return x;
}

function isFoodProgram(p: { CategoryName?: string; FoodCategoryName?: string; LocationServiceName?: string }, extra: string[] = []): boolean {
  if (clean(p.FoodCategoryName)) return true;
  if (isFoodCategory(p.CategoryName)) return true;
  return [p.LocationServiceName, ...extra].some(s => /diaper/i.test(clean(s)));
}

function servicesOf(p: { CategoryName?: string; FoodCategoryName?: string; LocationServiceName?: string }, extra: string[] = []): ServiceKind[] {
  const out: ServiceKind[] = [];
  const fc = clean(p.FoodCategoryName).toLowerCase();
  const name = clean(p.LocationServiceName).toLowerCase();
  if (/meal|kitchen|shelter/.test(fc) || (!fc && /meal|kitchen|lunch|dinner/.test(name))) out.push('meal');
  else if (fc || isFoodCategory(p.CategoryName)) out.push('food_distribution');
  if ([name, ...extra].some(s => /diaper/i.test(s))) out.push('diapers');
  return out;
}

const TYPE_MAP: Array<[RegExp, SiteType]> = [
  [/mobile|pop-up|produce/i, 'mobile'],
  [/senior|older adult|\b60\+/i, 'senior'],
  [/kid|child|school|youth/i, 'kids'],
];

/** Santa Cruz County plus a margin (Pajaro, just over the Monterey County line, stays in). */
export const SERVICE_AREA = { minLat: 36.8, maxLat: 37.3, minLon: -122.35, maxLon: -121.55 };

export interface MapOptions { networkId?: number; now?: Date; area?: typeof SERVICE_AREA | null }
export interface MapResult {
  feed: Feed;
  skipped: Array<{ id: string; reason: string }>;
  /** Hours rows we couldn't use, by reason (e.g. "every other week": 3). */
  droppedHours: Record<string, number>;
}

export function mapVivery(data: ViveryData, opts: MapOptions = {}): MapResult {
  const { networkId } = opts;
  const now = opts.now ?? new Date();
  const skipped: MapResult['skipped'] = [];
  const droppedHours: Record<string, number> = {};
  const drop = (why: string) => { droppedHours[why] = (droppedHours[why] ?? 0) + 1; };

  const programsByLoc = new Map<string, ViveryProgram[]>();
  for (const p of data.programs ?? []) {
    if (p.LocationId === undefined || p.LocationId === null) continue;
    if (p.ActiveInd === false || !approved(p.Networks, networkId)) continue;
    const k = String(p.LocationId);
    (programsByLoc.get(k) ?? programsByLoc.set(k, []).get(k)!).push(p);
  }

  const sites: Site[] = [];
  for (const loc of data.locations ?? []) {
    const id = String(loc.LocationId ?? loc.LocationName ?? '?');
    const area = opts.area === undefined ? SERVICE_AREA : opts.area;
    const lat = Number(loc.Latitude), lon = Number(loc.Longitude);
    if (area && Number.isFinite(lat) && Number.isFinite(lon) && (lat !== 0 || lon !== 0)
      && (lat < area.minLat || lat > area.maxLat || lon < area.minLon || lon > area.maxLon)) {
      skipped.push({ id, reason: 'outside Santa Cruz County' });
      continue;
    }
    const out = mapLocation(loc, programsByLoc.get(String(loc.LocationId)) ?? [], networkId, drop);
    if (typeof out === 'string') skipped.push({ id, reason: out });
    else sites.push(out);
  }
  return { feed: { sites, generatedAt: data.fetchedAt ?? now.toISOString(), source: 'accessfood' }, skipped, droppedHours };
}

function mapLocation(
  r: ViveryLocation,
  allPrograms: ViveryProgram[],
  networkId: number | undefined,
  drop: (why: string) => void,
): Site | string {
  const name = clean(r.LocationName);
  if (!name) return 'no name';
  if (r.ActiveInd === false) return 'inactive';
  if (!approved(r.Networks, networkId)) return 'not approved for this map';
  const lat = Number(r.Latitude), lon = Number(r.Longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return 'no coordinates';

  const programs = allPrograms.filter(p => isFoodProgram(p, stringArrays(p)));
  // If the programs endpoint gave us nothing for this location, use the summary nested in the location.
  const summaries = programs.length ? programs : (r.LocationServices ?? []).filter(s => isFoodProgram(s));
  if (!summaries.length && (allPrograms.length || r.LocationServices?.length)) return 'no food programs';

  // Hours: program hours first, else the location's own hours.
  // Sites without a fixed schedule are kept and shown as "call for hours",
  // because the Food Locator lists them too.
  const callNotes: string[] = [];
  const collect = (rows: ViverySchedule[]) => {
    const ok: Session[] = [];
    for (const row of rows) {
      const m = mapSchedule(row);
      if ('ok' in m) ok.push(m.ok);
      else if ('call' in m) { if (m.call && !callNotes.includes(m.call)) callNotes.push(m.call); }
      else drop(m.skip);
    }
    return ok;
  };
  let sessions = collect(programs.flatMap(p => p.LocationServiceSchedules ?? []));
  if (!sessions.length && !callNotes.length) sessions = collect(r.LocationSchedules ?? []);
  sessions = mergeSessions(sessions);

  // Services and type.
  const services = new Set<ServiceKind>();
  for (const p of programs) for (const s of servicesOf(p, stringArrays(p))) services.add(s);
  if (!programs.length) for (const s of summaries) for (const k of servicesOf(s)) services.add(k);
  if ((r as { LocationTags?: unknown }).LocationTags && JSON.stringify((r as { LocationTags?: unknown }).LocationTags).match(/diaper/i)) services.add('diapers');
  if (!services.size) services.add('food_distribution');
  const onlyFor = programs.flatMap(audienceOnly);
  const names = [name, ...summaries.map(s => `${clean(s.LocationServiceName)} ${clean(s.FoodCategoryName)}`), ...onlyFor].join(' | ');
  const type: SiteType = TYPE_MAP.find(([re]) => re.test(names))?.[1]
    ?? (services.has('food_distribution') ? 'pantry' : services.has('meal') ? 'meal' : 'other');

  // Requirements / facts from features, items and languages.
  const tags = [...(r.LocationFeatures ?? []), ...programs.flatMap(stringArrays)].filter(t => typeof t === 'string');
  const requirements: Requirement[] = [];
  const add = (q: Requirement) => { if (!requirements.includes(q)) requirements.push(q); };
  for (const t of tags) {
    if (/^\s*span|español/i.test(t)) { add('spanish_spoken'); continue; }
    const hit = FEATURE_MAP.find(([re]) => re.test(t));
    if (hit) add(hit[1]);
  }
  if (services.has('diapers')) add('diapers_available');
  const quals = programs.map(p => plain(p.ProgramQualifications)).filter(Boolean);
  if (quals.some(q => /no (proof|id\b|identification)|without .*\bid\b|no se requieren/i.test(q))) add('no_id');
  if (onlyFor.some(g => /child|youth/i.test(g))) add('kids_under_18');

  // Date exceptions: location-level ones apply to the whole site. Program-level
  // closures only close the site when every program with hours is closed that day;
  // program-level changed hours are used only when the site has a single program.
  const exByDate = new Map<string, DateException>();
  for (const e of r.LocationSpecialHours ?? []) { const x = mapSpecial(e); if (x) exByDate.set(x.date, x); }
  const withHours = programs.filter(p => (p.LocationServiceSchedules ?? []).length);
  if (withHours.length) {
    const perDate = new Map<string, DateException[]>();
    for (const p of withHours) for (const e of p.LocationServiceSpecialHours ?? []) {
      const x = mapSpecial(e); if (x) (perDate.get(x.date) ?? perDate.set(x.date, []).get(x.date)!).push(x);
    }
    for (const [date, list] of perDate) {
      if (exByDate.has(date)) continue;
      if (withHours.length === 1) exByDate.set(date, list[0]);
      else if (list.length >= withHours.length && list.every(x => x.closed)) exByDate.set(date, list[0]);
    }
  }
  const exceptions = [...exByDate.values()].sort((a, b) => a.date.localeCompare(b.date));

  // Announcements from the location and its food programs, shown as written.
  // plus who the program is for, in the food bank's words.
  const audienceNotes = programs.map(p => clean((p.ProgramAudience as { AudienceSpecialNote?: string } | undefined)?.AudienceSpecialNote));
  const notes = [...new Set([plain(r.Notes), ...programs.map(p => plain(p.Notes)), ...quals, ...audienceNotes]
    .filter(n => n && !/^(none|n\/a)$/i.test(n)))];

  let website = clean(r.Website);
  if (website && !/^https?:\/\//i.test(website)) website = `https://${website}`;

  return {
    id: String(r.LocationId ?? name),
    name,
    type,
    services: [...services],
    address: {
      line1: [clean(r.Address1), clean(r.Address2)].filter(Boolean).join(', '),
      city: clean(r.City),
      state: clean(r.State) || 'CA',
      zip: clean(r.ZipCode),
    },
    lat, lon,
    phone: clean(r.Phone) || undefined,
    website: website || undefined,
    sessions,
    hoursNote: callNotes.length ? { en: callNotes.join('\n') } : undefined,
    exceptions,
    requirements,
    note: notes.length ? { en: notes.join('\n') } : undefined,
    verifiedAt: (clean(r.FreshnessDate) || clean(r.LastUpdated)).slice(0, 10) || undefined,
  };
}
