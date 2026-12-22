/**
 * Writes the site list baked into the app, shown on first launch with no signal.
 * Uses the live published list, so nobody is ever shown a made-up site.
 * Run before each release; the build workflows run it too.
 */
import { writeFileSync } from 'node:fs';
import { SnapshotSource } from '../src/core/sources';
import { SERVICE_AREA as A } from '../src/core/accessfood/mapper';
import { SNAPSHOT_URL } from '../src/config';

async function main() {
  const feed = await new SnapshotSource(SNAPSHOT_URL).fetchFeed();
  const sites = feed.sites.filter(s => s.lat >= A.minLat && s.lat <= A.maxLat && s.lon >= A.minLon && s.lon <= A.maxLon);
  if (sites.length < 20) throw new Error(`Only ${sites.length} sites in the published list; keeping the current copy`);
  writeFileSync('src/core/data/bundled.json', JSON.stringify({ ...feed, sites, source: 'bundled' }) + '\n');
  console.log(`bundled ${sites.length} sites from ${feed.generatedAt}`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
