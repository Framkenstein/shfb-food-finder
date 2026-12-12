/**
 * ASSUMED shape of an AccessFood (Vivery) location record.
 *
 * Vivery does not publish API docs, so this is our best guess, written so
 * we can build and test everything else now. When Vivery shares the real
 * schema, update this file and mapper.ts; nothing else should change.
 * Every field is optional on purpose: the mapper must survive missing data.
 *
 * Questions we need Vivery to answer about these fields are in
 * docs/vivery-questions.md.
 */

export interface RawSchedule {
  /** e.g. "Monday" or 1. We accept both. */
  dayOfWeek?: string | number;
  /** e.g. "09:00", "9:00 AM", "0900". We accept all three. */
  startTime?: string;
  endTime?: string;
  /** e.g. "Every week", "1st", "2nd & 4th", "Last". Or a numeric array. */
  weeksOfMonth?: string | number[];
  effectiveStartDate?: string;
  effectiveEndDate?: string;
}

export interface RawException {
  date?: string;
  isClosed?: boolean;
  startTime?: string;
  endTime?: string;
  note?: string;
  noteEs?: string;
}

export interface RawLocation {
  locationId?: number | string;
  locationName?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  latitude?: number | string;
  longitude?: number | string;
  phone?: string;
  website?: string;
  /** Labels as the Food Locator shows them, e.g. "Food Distribution", "Hot/Cold Meal Program", "Diapers". */
  services?: string[];
  /** Program or site category, e.g. "Pantry", "Mobile Produce", "Senior", "Kids", "Meal Site". */
  locationType?: string;
  /** Requirement / feature tags, e.g. "No ID Required", "Drive Through". */
  features?: string[];
  languages?: string[];
  schedules?: RawSchedule[];
  exceptions?: RawException[];
  notes?: string;
  notesEs?: string;
  lastUpdated?: string;
  /** Some listings may be hidden or inactive. */
  isActive?: boolean;
}

export interface RawLocationsResponse {
  regionId?: number;
  generatedAt?: string;
  locations?: RawLocation[];
}
