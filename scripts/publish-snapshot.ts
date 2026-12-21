/**
 * Builds the public sites.json that phones download (the "snapshot" source).
 * Runs on a schedule (see .github/workflows/snapshot.yml) with the Vivery key
 * held as a repository secret, so the key never ships inside the app.
 *
 * Safety checks before publishing, so a bad day at Vivery can't blank the app:
 *  - the feed must map to at least MIN_SITES usable sites
 *  - it must not shrink by more than half compared with the last published copy
 * If a check fails the job fails and the previous sites.json stays live.
 *
 * Usage: VIVERY_API_KEY=... vite-node scripts/publish-snapshot.ts [out-dir] [previous-url]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { AccessFoodSource, ACCESSFOOD_DEFAULTS } from '../src/core/sources';

const MIN_SITES = 5;
const outDir = process.argv[2] ?? 'public';
const previousUrl = process.argv[3];

async function main() {
  const apiKey = process.env.VIVERY_API_KEY;
  if (!apiKey) throw new Error('VIVERY_API_KEY is not set');
  const feed = await new AccessFoodSource({ ...ACCESSFOOD_DEFAULTS, apiKey }).fetchFeed();
  if (feed.sites.length < MIN_SITES) throw new Error(`Only ${feed.sites.length} usable sites; not publishing`);

  if (previousUrl) {
    try {
      const prev = await (await fetch(previousUrl)).json();
      const before = prev?.sites?.length ?? 0;
      if (before && feed.sites.length < before / 2) throw new Error(`Site count fell from ${before} to ${feed.sites.length}; not publishing`);
    } catch (e) {
      if (e instanceof Error && e.message.includes('not publishing')) throw e;
      console.warn('Could not read previous snapshot; publishing anyway');
    }
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(`${outDir}/sites.json`, JSON.stringify({ ...feed, generatedAt: new Date().toISOString(), source: 'accessfood' }));
  console.log(`Published ${feed.sites.length} sites to ${outDir}/sites.json`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
