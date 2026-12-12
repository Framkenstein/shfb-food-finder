/**
 * Translates assumed AccessFood records (raw.ts) into the app's model (types.ts).
 * Rules:
 *  - Never throw on one bad record: skip it and report it in `skipped`.
 *  - Never show raw unknown tags to people: unknown features are dropped.
 *  - A site with no usable location or no usable hours is skipped, because
 *    the app can't place it or say when it is open.
 */
import type { RawLocation, RawLocationsResponse, RawSchedule } from './raw';
import type { DateException, Feed, Requirement, ServiceKind, Session, Site, SiteType, Weekday } from '../types';

const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

export function parseDay(d: string | number | undefined): Weekday | null {
  if (d === undefined || d === null) return null;
  if (typeof d === 'number') return d >= 0 && d <= 6 ? (d as Weekday) : null;
  const s = d.trim().toLowerCase();
  if (/^\d$/.test(s)) return parseDay(Number(s));
  const i = DAY_NAMES.findIndex(n => n.startsWith(s.slice(0, 3)));
  return i >= 0 ? (i as Weekday) : null;
}

/** Accepts "09:00", "9:00 AM", "9am", "0900", "17:30:00". Returns "HH:MM" or null. */
export function parseTime(t: string | undefined): string | null {
  if (!t) return null;
  const s = t.trim().toLowerCase().replace(/\./g, '');
  let m = s.match(/^(\d{1,2})(?::?(\d{2}))?(?::\d{2})?\s*(am|pm|a|p)?$/);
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

/** "Every week" → undefined; "2nd & 4th" → [2,4]; "Last" → [-1]. */
export function parseWeeks(w: string | number[] | undefined): number[] | undefined | null {
  if (w === undefined || w === null) return undefined;
  if (Array.isArray(w)) return w.length ? w : undefined;
  const s = w.toLowerCase();
  if (!s.trim() || /every|weekly|all/.test(s)) return undefined;
  const out: number[] = [];
  for (const m of s.matchAll(/(\d)(?:st|nd|rd|th)?/g)) out.push(Number(m[1]));
  if (/last/.test(s)) out.push(-1);
  return out.length ? out : null; // null = unparseable
}

const SERVICE_MAP: Record<string, ServiceKind> = {
  'food distribution': 'food_distribution',
  'hot/cold meal program': 'meal',
  'hot meal': 'meal',
  'meal program': 'meal',
  diapers: 'diapers',
};

const TYPE_MAP: Array<[RegExp, SiteType]> = [
  [/mobile|produce/i, 'mobile'],
  [/meal|kitchen/i, 'meal'],
  [/senior|60/i, 'senior'],
  [/kid|child|famil|school/i, 'kids'],
  [/pantry|distribution|market/i, 'pantry'],
];

const FEATURE_MAP: Array<[RegExp, Requirement]> = [
  [/no id|no documentation|no paperwork/i, 'no_id'],
  [/bring.*bag/i, 'bring_bags'],
  [/drive/i, 'drive_through'],
  [/walk/i, 'walk_up'],
  [/senior|60/i, 'age_60_plus'],
  [/child|kid|under 18/i, 'kids_under_18'],
  [/resident|county/i, 'county_resident'],
  [/seated|dine/i, 'seated_meal'],
  [/diaper/i, 'diapers_available'],
  [/proof of address|address verification/i, 'proof_of_address'],
  [/appointment/i, 'appointment_needed'],
];

function mapSchedule(r: RawSchedule): Session | null {
  const day = parseDay(r.dayOfWeek);
  const start = parseTime(r.startTime);
  const end = parseTime(r.endTime);
  const weeks = parseWeeks(r.weeksOfMonth);
  if (day === null || !start || !end || weeks === null || end <= start) return null;
  const s: Session = { days: [day], start, end };
  if (weeks) s.weeksOfMonth = weeks;
  if (r.effectiveStartDate) s.validFrom = r.effectiveStartDate.slice(0, 10);
  if (r.effectiveEndDate) s.validTo = r.effectiveEndDate.slice(0, 10);
  return s;
}

/** Merge sessions with identical times/weeks/validity into one multi-day session. */
function mergeSessions(list: Session[]): Session[] {
  const byKey = new Map<string, Session>();
  for (const s of list) {
    const k = [s.start, s.end, (s.weeksOfMonth ?? []).join(','), s.validFrom ?? '', s.validTo ?? ''].join('|');
    const cur = byKey.get(k);
    if (cur) { for (const d of s.days) if (!cur.days.includes(d)) cur.days.push(d); cur.days.sort(); }
    else byKey.set(k, { ...s, days: [...s.days] });
  }
  return [...byKey.values()];
}

export interface MapResult { feed: Feed; skipped: Array<{ id: string; reason: string }> }

export function mapLocation(r: RawLocation): Site | string {
  const lat = Number(r.latitude), lon = Number(r.longitude);
  if (!r.locationName?.trim()) return 'no name';
  if (r.isActive === false) return 'inactive';
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return 'no coordinates';
  const sessions = mergeSessions((r.schedules ?? []).map(mapSchedule).filter((s): s is Session => !!s));
  if (!sessions.length) return 'no usable hours';

  const services = [...new Set((r.services ?? []).map(s => SERVICE_MAP[s.trim().toLowerCase()]).filter(Boolean))] as ServiceKind[];
  const features = [...(r.features ?? []), ...(r.languages ?? []).filter(l => /span/i.test(l)).map(() => 'spanish spoken')];
  const requirements: Requirement[] = [];
  for (const f of features) {
    if (/span/i.test(f)) { if (!requirements.includes('spanish_spoken')) requirements.push('spanish_spoken'); continue; }
    const hit = FEATURE_MAP.find(([re]) => re.test(f));
    if (hit && !requirements.includes(hit[1])) requirements.push(hit[1]);
  }
  if (services.includes('diapers') && !requirements.includes('diapers_available')) requirements.push('diapers_available');

  const type = TYPE_MAP.find(([re]) => re.test(r.locationType ?? ''))?.[1]
    ?? (services.includes('meal') ? 'meal' : 'other');

  const exceptions: DateException[] = (r.exceptions ?? [])
    .filter(e => e.date)
    .map(e => {
      const x: DateException = { date: e.date!.slice(0, 10), closed: e.isClosed !== false };
      const st = parseTime(e.startTime), en = parseTime(e.endTime);
      if (!x.closed && st && en) { x.start = st; x.end = en; } else x.closed = true;
      if (e.note || e.noteEs) x.note = { en: e.note, es: e.noteEs };
      return x;
    });

  return {
    id: String(r.locationId ?? r.locationName),
    name: r.locationName.trim(),
    type,
    services: services.length ? services : ['food_distribution'],
    address: {
      line1: [r.address1, r.address2].filter(Boolean).join(', ').trim(),
      city: (r.city ?? '').trim(),
      state: (r.state ?? 'CA').trim(),
      zip: (r.zipCode ?? '').trim(),
    },
    lat, lon,
    phone: r.phone?.trim() || undefined,
    website: r.website?.trim() || undefined,
    sessions,
    exceptions,
    requirements,
    note: r.notes || r.notesEs ? { en: r.notes, es: r.notesEs } : undefined,
    verifiedAt: r.lastUpdated?.slice(0, 10),
  };
}

export function mapResponse(raw: RawLocationsResponse, now = new Date()): MapResult {
  const skipped: MapResult['skipped'] = [];
  const sites: Site[] = [];
  for (const r of raw.locations ?? []) {
    const out = mapLocation(r);
    if (typeof out === 'string') skipped.push({ id: String(r.locationId ?? r.locationName ?? '?'), reason: out });
    else sites.push(out);
  }
  return { feed: { sites, generatedAt: raw.generatedAt ?? now.toISOString(), source: 'accessfood' }, skipped };
}
