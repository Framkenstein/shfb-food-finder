/**
 * Where site data comes from.
 *  - 'mock':     built-in sample data
 *  - 'snapshot': the published sites.json built hourly from Vivery (production)
 * The app never calls Vivery itself, so the Vivery key never ships in the app.
 */
export const DATA_SOURCE: 'mock' | 'snapshot' = 'snapshot';
export const SNAPSHOT_URL = 'https://framkenstein.github.io/shfb-food-finder/sites.json';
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
