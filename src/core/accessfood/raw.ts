/**
 * Vivery API record shapes, from Vivery's docs (https://food-access.readme.io/,
 * endpoints /api/public/location and /api/public/locationservices).
 *
 * Every field is optional here on purpose: the mapper must survive missing or
 * renamed data. Only the fields the app uses are listed; the API returns more.
 * Docs quirks worth knowing:
 *  - List responses are OData: `{ "@odata.context": "...", "value": [...] }`.
 *  - Empty optional strings come back as "" rather than null.
 *  - Location times look like "9:30 AM"; program times like "9:30AM".
 *  - Networks[].ApprovedInd is the string "True"/"False", not a boolean.
 *  - FrequencyType "Every Other Week" carries no anchor week, so Vivery itself
 *    can't say which weeks those are.
 */

export interface ViverySchedule {
  /** "Friday" */
  Day?: string;
  /** "9:30 AM" (location) or "9:30AM" (program), Pacific for our sites. */
  OpenTime?: string;
  CloseTime?: string;
  /** "1st".."4th" (live data) or "" */
  Frequency?: string | number;
  /** "Every Week" | "Every Other Week" | "Week Of Month" | "Day of Month" | "Contact For Hours" (live data) */
  FrequencyType?: string;
  Notes?: string;
}

export interface ViverySpecialHours {
  /** "2026-12-25" */
  SpecialDate?: string;
  /** "Closed" | "Open" */
  ClosedInd?: string;
  OpenTime?: string;
  CloseTime?: string;
  Notes?: string;
}

export interface ViveryNetwork {
  NetworkId?: number | string;
  NetworkName?: string;
  ExternalID?: string;
  /** "True" | "False" (a string) */
  ApprovedInd?: string | boolean;
}

/** Summary of a program as nested inside a location record. */
export interface ViveryLocationService {
  LocationServiceId?: number;
  LocationServiceName?: string;
  CategoryName?: string;
  FoodCategoryName?: string;
}

export interface ViveryLocation {
  LocationId?: number | string;
  LocationName?: string;
  /** Location announcement, shown to clients. */
  Notes?: string;
  Address1?: string;
  Address2?: string;
  City?: string;
  State?: string;
  ZipCode?: string;
  Phone?: string;
  Website?: string;
  LocationFeatures?: string[];
  ActiveInd?: boolean;
  Latitude?: number | string;
  Longitude?: number | string;
  /** Last update of the location or any of its programs, "YYYY-MM-DD". */
  FreshnessDate?: string;
  LastUpdated?: string;
  LocationSchedules?: ViverySchedule[];
  LocationSpecialHours?: ViverySpecialHours[];
  LocationServices?: ViveryLocationService[];
  Networks?: ViveryNetwork[];
}

/** A program ("location service"), from /api/public/locationservices. */
export interface ViveryProgram {
  LocationServiceId?: number;
  LocationServiceName?: string;
  LocationId?: number | string;
  /** Program announcement, shown to clients. */
  Notes?: string;
  ActiveInd?: boolean;
  CategoryName?: string;
  FoodCategoryName?: string;
  LocationServiceSchedules?: ViverySchedule[];
  LocationServiceSpecialHours?: ViverySpecialHours[];
  Networks?: ViveryNetwork[];
  /** e.g. { Audience: "Only these groups", AudienceGroups: ["Children / Youth"], AudienceSpecialNote: "" } */
  ProgramAudience?: unknown;
  /** Free text, sometimes HTML, e.g. "No ID required". */
  ProgramQualifications?: string;
  /**
   * Seen in live data: LocationServiceFoodProgramFeatures, LocationServiceItemsOffered,
   * LocationServiceLanguagesSpoken, LocationServiceDietaryOptionsAvailable, ProgramTags.
   * The docs don't list field names for program features, items offered,
   * dietary options or languages. The mapper reads any string array whose
   * key mentions feature, item, offer, dietary or language, so it picks them
   * up whatever they're called.
   */
  [key: string]: unknown;
}

/** What the mapper takes: both endpoints' `value` lists. */
export interface ViveryData {
  locations?: ViveryLocation[];
  programs?: ViveryProgram[];
  /** When the data was fetched. ISO. */
  fetchedAt?: string;
}
