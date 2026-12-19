/**
 * Strings and formatting. Strings live in en.json / es.json, generated from
 * one table so English and Spanish can never drift apart.
 * Spanish is waiting on a fluent reviewer (see the Spanish review sheet).
 */
import en from './en.json';
import es from './es.json';
import type { Lang, Session, Site } from '../types';
import type { Status } from '../schedule';

type Pack = typeof en;
const PACKS: Record<Lang, Pack> = { en, es: es as Pack };
export type Key = keyof Pack['strings'];

export const HOTLINE = '831-662-0991';

export function t(lang: Lang, key: Key, vars: Record<string, string | number> = {}): string {
  const s = PACKS[lang].strings[key] ?? PACKS.en.strings[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** 540 → "9:00 AM" / "9:00 a. m."; 720 → "noon" / "mediodía". */
export function time(lang: Lang, min: number): string {
  if (min === 720) return t(lang, 'time.noon');
  const h24 = Math.floor(min / 60) % 24, mm = String(min % 60).padStart(2, '0');
  const h = h24 % 12 || 12;
  return `${h}:${mm} ${t(lang, h24 >= 12 ? 'time.pm' : 'time.am')}`;
}

/** "2026-12-25" → "Dec 25" / "25 de dic". */
export function shortDate(lang: Lang, ymd: string): string {
  const [, m, d] = ymd.split('-').map(Number);
  const mon = PACKS[lang].months[m - 1];
  return lang === 'en' ? `${mon} ${d}` : `${d} de ${mon}`;
}

export function statusText(lang: Lang, s: Status): string {
  // Spanish grammar: "a la 1:00", "al mediodía", but "a las 2:00".
  const fix = (x: string) => (lang === 'es' ? x.replace('a las 1:', 'a la 1:').replace('a las mediodía', 'al mediodía') : x);
  if (s.state === 'open') return fix(t(lang, 'status.closes', { time: time(lang, s.closesAt) }));
  if (s.state === 'none') return t(lang, 'status.noUpcoming');
  const tm = time(lang, s.opensAt);
  if (s.daysAhead === 0) return fix(t(lang, 'status.opensToday', { time: tm }));
  if (s.daysAhead === 1) return fix(t(lang, 'status.opensTomorrow', { time: tm }));
  if (s.daysAhead < 7) return fix(t(lang, 'status.opensOn', { day: PACKS[lang].days[s.weekday], time: tm }));
  return fix(t(lang, 'status.opensOnDate', { date: shortDate(lang, s.ymd), time: tm }));
}

/** "Every Thursday" / "2nd & 4th Thursday of the month" / "Todos los jueves" / "2.º y 4.º jueves del mes". */
export function sessionDaysText(lang: Lang, s: Session, day: number): string {
  const P = PACKS[lang];
  if (s.everyOtherWeek) return t(lang, 'hours.everyOther', { day: P.days[day] });
  if (!s.weeksOfMonth) return t(lang, 'hours.every', { day: P.days[day], dayPlural: P.daysPlural[day] });
  const ords = s.weeksOfMonth.map(w => (w === -1 ? t(lang, 'hours.last') : (P.ordinals as Record<string, string>)[String(w)] ?? String(w)));
  const weeks = ords.length > 1 ? `${ords.slice(0, -1).join(', ')} ${t(lang, 'hours.and')} ${ords[ords.length - 1]}` : ords[0];
  return t(lang, 'hours.weeks', { weeks, day: P.days[day] });
}

export function sessionLines(lang: Lang, site: Site): string[] {
  const lines: string[] = [];
  for (const s of site.sessions) for (const d of s.days) {
    let line = `${sessionDaysText(lang, s, d)}, ${t(lang, 'hours.range', { start: time(lang, toMin(s.start)), end: time(lang, toMin(s.end)) })}`;
    if (s.validTo) line += ` (${t(lang, 'hours.until', { date: shortDate(lang, s.validTo) })})`;
    if (s.validFrom) line += ` (${t(lang, 'hours.from', { date: shortDate(lang, s.validFrom) })})`;
    if (s.everyOtherWeek) line += ` (${t(lang, 'hours.confirmWeek')})`;
    lines.push(line);
  }
  if (!lines.length) lines.push(t(lang, 'hours.call'));
  return lines;
}
const toMin = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3, 5);

/** Every key in English exists in Spanish and vice versa, with the same {placeholders}. */
export function checkPacks(): string[] {
  const problems: string[] = [];
  const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for (const k of Object.keys(en.strings) as Key[]) {
    const e = en.strings[k], s = (es as Pack).strings[k];
    if (s === undefined) { problems.push(`missing es: ${k}`); continue; }
    // hours.every intentionally uses {day} in English and {dayPlural} in Spanish.
    if (k !== 'hours.every' && ph(e) !== ph(s)) problems.push(`placeholder mismatch: ${k}`);
  }
  for (const k of Object.keys((es as Pack).strings)) if (!(k in en.strings)) problems.push(`extra es: ${k}`);
  return problems;
}
