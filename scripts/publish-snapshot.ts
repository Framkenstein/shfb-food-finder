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
 * Usage:
 *   VIVERY_API_KEY=... vite-node scripts/publish-snapshot.ts [out-dir] [previous-url]
 *   VIVERY_API_KEY=... vite-node scripts/publish-snapshot.ts --check [out-dir]
 * --check publishes nothing: it prints a summary of the live data and writes
 * vivery-raw.json (with staff names, emails and contact fields removed) and
 * sites.json to out-dir, so we can see how the real data maps.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ViverySource, VIVERY_DEFAULTS } from '../src/core/sources';
import { mapVivery } from '../src/core/accessfood/mapper';
import type { ViveryData } from '../src/core/accessfood/raw';

const MIN_SITES = 5;
const args = process.argv.slice(2);
const check = args[0] === '--check';
if (check) args.shift();
const outDir = args[0] ?? 'public';
const previousUrl = args[1];

/** Remove fields about staff and contacts; the app never uses them. */
function scrub(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(scrub);
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).filter(([k]) => !/user|contact|email/i.test(k)).map(([k, x]) => [k, scrub(x)]));
  return v;
}

const tally = (xs: unknown[]) => xs.reduce<Record<string, number>>((m, x) => { const k = String(x ?? '(none)') || '(empty)'; m[k] = (m[k] ?? 0) + 1; return m; }, {});

function summary(raw: ViveryData) {
  const L = raw.locations ?? [], P = raw.programs ?? [];
  const { feed, skipped, droppedHours } = mapVivery(raw, { networkId: VIVERY_DEFAULTS.networkId });
  const keys = (xs: object[]) => [...new Set(xs.flatMap(x => Object.keys(x)))].sort();
  const schedules = [...L.flatMap(l => l.LocationSchedules ?? []), ...P.flatMap(p => p.LocationServiceSchedules ?? [])];
  return {
    locations: L.length,
    programs: P.length,
    mappedSites: feed.sites.length,
    skippedReasons: tally(skipped.map(s => s.reason)),
    droppedHours,
    networks: tally(L.flatMap(l => (l.Networks ?? []).map(n => `${n.NetworkId} ${n.NetworkName} approved=${n.ApprovedInd}`))),
    locationActive: tally(L.map(l => l.ActiveInd)),
    programActive: tally(P.map(p => p.ActiveInd)),
    categories: tally(P.map(p => p.CategoryName)),
    foodCategories: tally(P.map(p => p.FoodCategoryName)),
    frequencyTypes: tally(schedules.map(s => `${s.FrequencyType}/${s.Frequency}`)),
    timeSamples: [...new Set(schedules.map(s => s.OpenTime))].slice(0, 15),
    locationFeatures: tally(L.flatMap(l => l.LocationFeatures ?? [])),
    servicesMapped: tally(feed.sites.flatMap(s => s.services)),
    typesMapped: tally(feed.sites.map(s => s.type)),
    requirementsMapped: tally(feed.sites.flatMap(s => s.requirements)),
    locationKeys: keys(L),
    programKeys: keys(P),
  };
}

async function main() {
  const apiKey = process.env.VIVERY_API_KEY;
  if (!apiKey) throw new Error('VIVERY_API_KEY is not set');
  const src = new ViverySource({ ...VIVERY_DEFAULTS, apiKey });
  mkdirSync(outDir, { recursive: true });

  if (check) {
    const raw = await src.fetchRaw();
    console.log(JSON.stringify(summary(raw), null, 2));
    writeFileSync(`${outDir}/vivery-raw.json`, JSON.stringify(scrub(raw), null, 1));
    writeFileSync(`${outDir}/sites.json`, JSON.stringify(mapVivery(raw, { networkId: VIVERY_DEFAULTS.networkId }).feed, null, 1));
    return;
  }

  const feed = await src.fetchFeed();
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

  writeFileSync(`${outDir}/sites.json`, JSON.stringify({ ...feed, generatedAt: new Date().toISOString(), source: 'accessfood' }));
  console.log(`Published ${feed.sites.length} sites to ${outDir}/sites.json`);
}

main().catch(e => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
