import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Settings that differ per build. Everything else is in app.json.
 *  - APP_VARIANT=test: a separate "Food Finder Test" app, so it can sit on a phone
 *    next to the store version and never blocks installing it.
 *  - BUILD_NUMBER: Android versionCode and iOS build number; the stores need it to go up every time.
 *  - WEB_BASE_URL: path the web version is served from, e.g. /shfb-food-finder
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const test = process.env.APP_VARIANT === 'test';
  return {
    ...config,
    name: test ? 'Food Finder Test' : config.name!,
    slug: config.slug!,
    ios: { ...config.ios, ...(process.env.BUILD_NUMBER ? { buildNumber: process.env.BUILD_NUMBER } : {}) },
    android: {
      ...config.android,
      package: config.android!.package + (test ? '.test' : ''),
      ...(process.env.BUILD_NUMBER ? { versionCode: Number(process.env.BUILD_NUMBER) } : {}),
    },
    ...(process.env.WEB_BASE_URL ? { experiments: { baseUrl: process.env.WEB_BASE_URL } } : {}),
  };
};
