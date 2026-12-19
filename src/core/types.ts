/**
 * The app's own data model. Screens only ever see these types.
 * Nothing here is Vivery-specific: Vivery data is translated into
 * this shape by src/accessfood/mapper.ts, so if Vivery's real API differs
 * from our assumptions, only the mapper changes.
 */

export type Lang = 'en' | 'es';

/** Matches the Food Locator's live filters. */
export type ServiceKind = 'food_distribution' | 'meal' | 'diapers';

/** Display label for the kind of site. */
export type SiteType = 'pantry' | 'mobile' | 'meal' | 'senior' | 'kids' | 'other';

/** Short facts shown under "What to know". Unknown tags are dropped, never shown raw. */
export type Requirement =
  | 'no_id' | 'bring_bags' | 'drive_through' | 'walk_up' | 'age_60_plus'
  | 'kids_under_18' | 'county_resident' | 'spanish_spoken' | 'seated_meal' | 'diapers_available'
  | 'proof_of_address' | 'appointment_needed';

/** 0 = Sunday … 6 = Saturday, local Pacific time. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/**
 * One recurring opening window.
 * weeksOfMonth: omit for "every week"; [2,4] = 2nd and 4th; -1 = last week of the month.
 */
export interface Session {
  days: Weekday[];
  start: string; // "HH:MM" 24h, Pacific
  end: string;   // "HH:MM" 24h, Pacific
  weeksOfMonth?: number[];
  validFrom?: string; // "YYYY-MM-DD"
  validTo?: string;   // "YYYY-MM-DD"
  /** Every other week. Vivery doesn't record which weeks, so these never count as "open now". */
  everyOtherWeek?: boolean;
}

/** A one-off change: closed for a holiday, or an extra/moved date. */
export interface DateException {
  date: string; // "YYYY-MM-DD"
  closed: boolean;
  start?: string;
  end?: string;
  note?: { en?: string; es?: string };
}

export interface Site {
  id: string;
  name: string;
  type: SiteType;
  services: ServiceKind[];
  address: { line1: string; city: string; state: string; zip: string };
  lat: number;
  lon: number;
  phone?: string;
  website?: string;
  /** May be empty: then the site shows "call for hours". */
  sessions: Session[];
  /** The food bank's own words about hours that aren't on a fixed schedule, e.g. "Call for hours". */
  hoursNote?: { en?: string; es?: string };
  exceptions: DateException[];
  requirements: Requirement[];
  /** Free-text note from the food bank, if any, per language. Shown as-is. */
  note?: { en?: string; es?: string };
  /** When the food bank last confirmed this listing. ISO date. */
  verifiedAt?: string;
}

/** What a data source returns. */
export interface Feed {
  sites: Site[];
  /** When the source produced this data (server time if available). ISO. */
  generatedAt: string;
  source: 'accessfood' | 'mock' | 'bundled';
}
