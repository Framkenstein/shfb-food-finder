/**
 * "Open now" and "opens next" logic. Always in Pacific time, whatever the
 * phone's time zone, because every site is in Santa Cruz County.
 * Handles weekly hours, "2nd & 4th Thursday" style hours, date ranges,
 * and one-off closures (holidays) or changed hours.
 */
import type { DateException, Session, Site, Weekday } from './types';

export const TZ = 'America/Los_Angeles';

export interface LocalParts { ymd: string; y: number; m: number; d: number; weekday: Weekday; minutes: number }

const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const WD: Record<string, Weekday> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

export function localParts(date: Date): LocalParts {
  const p = Object.fromEntries(fmt.formatToParts(date).map(x => [x.type, x.value]));
  const y = +p.year, m = +p.month, d = +p.day;
  return { ymd: `${p.year}-${p.month}-${p.day}`, y, m, d, weekday: WD[p.weekday], minutes: +p.hour * 60 + +p.minute };
}

export const toMin = (hhmm: string) => +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5);

/** Calendar day arithmetic on Y-M-D, independent of time zone. */
export function addDays(y: number, m: number, d: number, n: number) {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  const yy = t.getUTCFullYear(), mm = t.getUTCMonth() + 1, dd = t.getUTCDate();
  return { y: yy, m: mm, d: dd, weekday: t.getUTCDay() as Weekday, ymd: `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}` };
}
const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

export function sessionOccurs(s: Session, day: { y: number; m: number; d: number; weekday: Weekday; ymd: string }): boolean {
  if (s.everyOtherWeek || !s.days.includes(day.weekday)) return false;
  if (s.validFrom && day.ymd < s.validFrom) return false;
  if (s.validTo && day.ymd > s.validTo) return false;
  if (!s.weeksOfMonth) return true;
  const nth = Math.ceil(day.d / 7);
  const isLast = day.d + 7 > daysInMonth(day.y, day.m);
  return s.weeksOfMonth.some(w => (w === -1 ? isLast : w === nth));
}

/** Opening windows [startMin, endMin) on one calendar day. */
export function windowsOn(site: Site, day: { y: number; m: number; d: number; weekday: Weekday; ymd: string }): Array<[number, number]> {
  const ex: DateException | undefined = site.exceptions.find(e => e.date === day.ymd);
  if (ex) return ex.closed || !ex.start || !ex.end ? [] : [[toMin(ex.start), toMin(ex.end)]];
  return site.sessions.filter(s => sessionOccurs(s, day)).map(s => [toMin(s.start), toMin(s.end)] as [number, number]).sort((a, b) => a[0] - b[0]);
}

export type Status =
  | { state: 'open'; closesAt: number; exception?: DateException }
  | { state: 'closed'; daysAhead: number; weekday: Weekday; opensAt: number; ymd: string; exceptionToday?: DateException }
  | { state: 'none' }; // nothing in the next 6 weeks

/** Look ahead far enough to catch "last Saturday of the month" sites. */
const LOOKAHEAD_DAYS = 42;

export function siteStatus(site: Site, now: Date): Status {
  const t = localParts(now);
  const today = addDays(t.y, t.m, t.d, 0);
  const exToday = site.exceptions.find(e => e.date === today.ymd);
  for (const [a, b] of windowsOn(site, today)) {
    if (t.minutes >= a && t.minutes < b) return { state: 'open', closesAt: b, exception: exToday };
  }
  for (let k = 0; k <= LOOKAHEAD_DAYS; k++) {
    const day = addDays(t.y, t.m, t.d, k);
    const next = windowsOn(site, day).find(([a]) => k > 0 || a > t.minutes);
    if (next) return { state: 'closed', daysAhead: k, weekday: day.weekday, opensAt: next[0], ymd: day.ymd, exceptionToday: exToday };
  }
  return { state: 'none' };
}

/** Sort key: open first, then soonest to open. Ties broken by distance by the caller. */
export function statusRank(s: Status): number {
  if (s.state === 'open') return 0;
  if (s.state === 'closed') return 1 + s.daysAhead * 1440 + s.opensAt;
  return Number.MAX_SAFE_INTEGER;
}
