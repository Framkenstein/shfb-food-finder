/**
 * Where site data comes from. Change DATA_SOURCE when Vivery access is sorted.
 *  - 'mock':      built-in sample data (today)
 *  - 'snapshot':  a published sites.json (recommended; see build pack doc)
 *  - 'accessfood': direct to Vivery, only if they give us a key meant for public apps
 */
export const DATA_SOURCE: 'mock' | 'snapshot' | 'accessfood' = 'mock';
export const SNAPSHOT_URL = 'https://TODO-host/sites.json';
export const ACCESSFOOD_PUBLIC_KEY = ''; // never commit a private key
export const HOTLINE = '831-662-0991';
export const SITE = 'https://www.thefoodbank.org/';
export const LINKS = {
  volunteer: SITE + 'volunteer-trial/',
  donate: SITE + 'donate/',
  events: SITE + 'events2/',
  calfresh: SITE + 'calfresh-program/',
  diapers: SITE + 'diapers/',
  privacy: SITE, // TODO: privacy policy page once the food bank publishes it
};
