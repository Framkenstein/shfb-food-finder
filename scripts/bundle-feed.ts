// Writes the site list baked into the app (shown on first launch with no signal).
// Today: from the mock feed. Later: from the published snapshot, run before each release.
import { writeFileSync, mkdirSync } from 'node:fs';
import sample from '../src/core/mock/vivery-sample.json';
import { mapVivery } from '../src/core/accessfood/mapper';
const { feed } = mapVivery(sample as any);
mkdirSync('src/core/data', { recursive: true });
writeFileSync('src/core/data/bundled.json', JSON.stringify({ ...feed, source: 'bundled' }));
console.log(`bundled ${feed.sites.length} sites`);
