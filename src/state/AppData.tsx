/**
 * App-wide state: site data (with offline cache), language, text size, dark mode, and
 * where to measure distance from. Location is held in memory only, rounded,
 * and never saved or sent. Only the town choice and settings are saved.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { getLocales } from 'expo-localization';
import { FeedCache, freshness, type Freshness, type Stored } from '../core/cache';
import { MockSource, SnapshotSource, type SiteSource } from '../core/sources';
import { TOWNS, coarsen } from '../core/geo';
import { t as translate, type Key } from '../core/i18n';
import type { Feed, Lang } from '../core/types';
import bundledJson from '../core/data/bundled.json';
import { DATA_SOURCE, SNAPSHOT_URL } from '../config';
import { light, dark, isDark, themeFor, type Colors, type Theme } from '../ui/theme';

const bundled = bundledJson as unknown as Feed;

function makeSource(): SiteSource {
  if (DATA_SOURCE === 'snapshot') return new SnapshotSource(SNAPSHOT_URL);
  return new MockSource();
}

type Origin = { kind: 'device'; lat: number; lon: number } | { kind: 'town'; townId: string } | null;

interface Prefs { lang: Lang; big: boolean; theme: Theme; townId: string | null; askedLocation: boolean }
const PREFS_KEY = 'shfb.prefs.v1';

interface Ctx {
  feed: Feed; savedAt: string; fresh: Freshness; lastRefreshFailed: boolean; refreshing: boolean;
  refresh(): Promise<void>;
  lang: Lang; setLang(l: Lang): void; t(k: Key, v?: Record<string, string | number>): string;
  big: boolean; setBig(b: boolean): void;
  dark: boolean; setDark(d: boolean): void;
  origin: Origin; originPoint: { lat: number; lon: number }; originLabel: string;
  needsLocationChoice: boolean; useDeviceLocation(): Promise<boolean>; chooseTown(id: string): void;
  /** Stop asking on open; distance falls back to Santa Cruz until a town is picked. */
  skipLocationChoice(): void;
  now: Date; colors: Colors;
}

const C = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(C); if (!c) throw new Error('useApp outside provider'); return c; };

const defaultLang: Lang = getLocales()[0]?.languageCode === 'es' ? 'es' : 'en';

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const cache = useRef(new FeedCache(AsyncStorage, makeSource(), bundled)).current;
  const [stored, setStored] = useState<Stored>({ feed: bundled, savedAt: bundled.generatedAt });
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>({ lang: defaultLang, big: false, theme: 'auto', townId: null, askedLocation: false });
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [origin, setOrigin] = useState<Origin>(null);
  const [now, setNow] = useState(new Date());
  const phoneDark = useColorScheme() === 'dark';
  const dk = isDark(prefs.theme, phoneDark);

  const savePrefs = useCallback((p: Partial<Prefs>) => {
    setPrefs(prev => { const next = { ...prev, ...p }; AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {}); return next; });
  }, []);

  const doRefresh = useCallback(async (current: Stored, force: boolean) => {
    setRefreshing(true);
    const r = await cache.refresh(current, { force });
    setRefreshing(false);
    setFailed(!r.ok);
    if (r.changed) setStored(r.stored);
  }, [cache]);

  // Start: saved data and prefs first, then a background refresh if due.
  useEffect(() => {
    (async () => {
      // Prefs come first, so the first thing drawn has the right colors and language.
      try {
        const raw = await AsyncStorage.getItem(PREFS_KEY);
        if (raw) {
          const p = { ...prefs, ...JSON.parse(raw) } as Prefs;
          setPrefs(p);
          if (p.townId) setOrigin({ kind: 'town', townId: p.townId });
        }
      } catch { /* defaults */ }
      setPrefsLoaded(true);
      const s = await cache.load();
      setStored(s);
      doRefresh(s, false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep "open now" current, and refresh when the app comes back to the front.
  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 60_000);
    const sub = AppState.addEventListener('change', st => {
      if (st === 'active') { setNow(new Date()); setStored(cur => { doRefresh(cur, false); return cur; }); }
    });
    return () => { clearInterval(tick); sub.remove(); };
  }, [doRefresh]);

  const useDeviceLocation = useCallback(async () => {
    savePrefs({ askedLocation: true });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') return false;
      const pos = (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 }))
        ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
      setOrigin({ kind: 'device', lat: coarsen(pos.coords.latitude), lon: coarsen(pos.coords.longitude) });
      savePrefs({ townId: null });
      return true;
    } catch { return false; }
  }, [savePrefs]);

  const chooseTown = useCallback((id: string) => {
    setOrigin({ kind: 'town', townId: id });
    savePrefs({ townId: id, askedLocation: true });
  }, [savePrefs]);

  const value = useMemo<Ctx>(() => {
    const town = origin?.kind === 'town' ? TOWNS.find(x => x.id === origin.townId) : undefined;
    const fallback = TOWNS.find(x => x.id === 'santa-cruz')!;
    const originPoint = origin?.kind === 'device' ? { lat: origin.lat, lon: origin.lon } : { lat: (town ?? fallback).lat, lon: (town ?? fallback).lon };
    const tr = (k: Key, v?: Record<string, string | number>) => translate(prefs.lang, k, v);
    return {
      feed: stored.feed, savedAt: stored.savedAt, fresh: freshness(stored.savedAt, now.getTime()), lastRefreshFailed: failed, refreshing,
      refresh: () => doRefresh(stored, true),
      lang: prefs.lang, setLang: l => savePrefs({ lang: l }), t: tr,
      big: prefs.big, setBig: b => savePrefs({ big: b }),
      dark: dk, setDark: d => savePrefs({ theme: themeFor(d, phoneDark) }),
      origin, originPoint,
      originLabel: origin?.kind === 'device' ? tr('list.nearMe') : `${tr('list.near')} ${(town ?? fallback).name}`,
      needsLocationChoice: prefsLoaded && !prefs.askedLocation && !origin,
      useDeviceLocation, chooseTown, skipLocationChoice: () => savePrefs({ askedLocation: true }), now,
      colors: dk ? dark : light,
    };
  }, [stored, failed, refreshing, prefs, prefsLoaded, origin, now, phoneDark, dk, doRefresh, savePrefs, useDeviceLocation, chooseTown]);

  if (!prefsLoaded) return null; // the splash screen stays up for this moment
  return <C.Provider value={value}>{children}</C.Provider>;
}
