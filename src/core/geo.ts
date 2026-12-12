/** Distance in miles. Location is used on the phone only and never sent anywhere. */
export function miles(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const R = 3958.8, r = (x: number) => (x * Math.PI) / 180;
  const dLat = r(bLat - aLat), dLon = r(bLon - aLon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(aLat)) * Math.cos(r(bLat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Fallback when someone declines location: they pick a town.
 * Coordinates are town centers. Covers the county's main communities.
 */
export const TOWNS: Array<{ id: string; name: string; lat: number; lon: number }> = [
  { id: 'watsonville', name: 'Watsonville', lat: 36.9105, lon: -121.7569 },
  { id: 'santa-cruz', name: 'Santa Cruz', lat: 36.9741, lon: -122.0308 },
  { id: 'live-oak', name: 'Live Oak', lat: 36.9836, lon: -121.9805 },
  { id: 'capitola', name: 'Capitola', lat: 36.9752, lon: -121.9533 },
  { id: 'soquel', name: 'Soquel', lat: 36.988, lon: -121.9566 },
  { id: 'aptos', name: 'Aptos', lat: 36.9772, lon: -121.8994 },
  { id: 'freedom', name: 'Freedom', lat: 36.9352, lon: -121.7858 },
  { id: 'scotts-valley', name: 'Scotts Valley', lat: 37.0511, lon: -122.0147 },
  { id: 'felton', name: 'Felton', lat: 37.0513, lon: -122.0733 },
  { id: 'ben-lomond', name: 'Ben Lomond', lat: 37.0891, lon: -122.0864 },
  { id: 'boulder-creek', name: 'Boulder Creek', lat: 37.1261, lon: -122.122 },
  { id: 'davenport', name: 'Davenport', lat: 37.0116, lon: -122.1919 },
];

/**
 * Round a position before keeping it in memory for sorting, so even the
 * phone's own state never holds a precise location longer than needed.
 * About 1 km precision is plenty to sort sites in a county.
 */
export const coarsen = (x: number) => Math.round(x * 100) / 100;
