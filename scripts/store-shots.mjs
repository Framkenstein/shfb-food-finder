// Makes the store listing pictures in store/ from the screenshots the test runs publish
// (the `android-test` and `ios-test` GitHub releases).
//   node scripts/store-shots.mjs <android|ios> <folder with the downloaded screenshots>
// Needs Playwright with Chromium, which is not one of the app's own dependencies.
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

const CAPTIONS = {
  list: { en: 'Find open food sites near you', es: 'Encuentre comida cerca de usted' },
  map: { en: 'See every food site on the map', es: 'Vea todos los lugares en el mapa' },
  site: { en: 'Hours, directions and what to know', es: 'Horarios, cómo llegar y qué debe saber' },
  help: { en: 'Call for help finding food', es: 'Llame para encontrar comida' },
  offline: { en: 'Works even without a signal', es: 'Funciona aun sin señal' },
};

const SETS = {
  android: {
    // Google Play refuses pictures more than twice as tall as they are wide.
    size: [1080, 1920],
    phone: 690,
    out: 'store/google-play',
    shots: {
      en: { list: '2-list', map: '3-map', site: '5-site', offline: '6-no-signal' },
      es: { list: 'es-1-list', map: 'es-2-map', site: 'es-3-site' },
    },
  },
  ios: {
    size: [1320, 2868],
    phone: 1080,
    out: 'store/app-store',
    shots: {
      en: { list: 'en-1-list', map: 'en-3-map', site: 'en-2-site', help: 'en-4-help' },
      es: { list: 'es-1-list', map: 'es-3-map', help: 'es-4-help' },
    },
  },
};

const [kind, folder] = process.argv.slice(2);
const set = SETS[kind];
if (!set || !folder) throw new Error('Usage: node scripts/store-shots.mjs <android|ios> <folder>');

const [width, height] = set.size;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width, height } });
for (const [lang, shots] of Object.entries(set.shots)) {
  mkdirSync(join(set.out, lang), { recursive: true });
  for (const [i, [screen, file]] of Object.entries(shots).entries()) {
    const src = readFileSync(join(folder, `${file}.png`)).toString('base64');
    await page.setContent(`<html lang="${lang}"><style>
      body { margin: 0; height: ${height}px; background: #00804f; display: flex; flex-direction: column; align-items: center; }
      h1 { flex: 1; display: flex; align-items: center; margin: 0; padding: 0 ${width * 0.08}px; text-align: center;
        text-wrap: balance; color: #fff; font: 700 ${width * 0.068}px/1.2 'Open Sans', 'Liberation Sans', sans-serif; }
      img { width: ${set.phone}px; border-radius: ${set.phone * 0.07}px; margin-bottom: ${height * 0.025}px; }
      </style><h1>${CAPTIONS[screen][lang]}</h1><img src="data:image/png;base64,${src}"></html>`);
    await page.locator('img').evaluate((img) => img.decode());
    // Page screenshots have no transparency, which both stores ask for.
    await page.screenshot({ path: join(set.out, lang, `${i + 1}-${screen}.png`) });
  }
}
await browser.close();
