import { Alert, Linking, Platform, Share } from 'react-native';
import type { Key } from '../core/i18n';
import type { Site } from '../core/types';
import { place } from './sites';

type T = (k: Key, v?: Record<string, string | number>) => string;

export async function callNumber(n: string, t: T) {
  const url = `tel:${n.replace(/[^\d+]/g, '')}`;
  // In the web version, openURL would leave an empty tab behind.
  if (Platform.OS === 'web') { window.location.href = url; return; }
  try { await Linking.openURL(url); } catch { Alert.alert(t('call.title'), t('err.cantCall', { n })); }
}

/** iPhone or iPad browser. iPads report themselves as Macs, but Macs have no touch screen. */
export const isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function directions(site: Site) {
  const q = encodeURIComponent(site.address.line1 ? `${place(site)}, ${site.address.state} ${site.address.zip}` : `${site.lat},${site.lon}`);
  const apple = Platform.OS === 'ios' || (Platform.OS === 'web' && isAppleMobile());
  const url = apple ? `https://maps.apple.com/?daddr=${q}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  Linking.openURL(url).catch(() => {});
}

export function shareSite(site: Site, statusLine: string, t: T, hotline: string) {
  const msg = [site.name, place(site), statusLine, site.phone, t('share.hotline', { hotline })].filter(Boolean).join('\n');
  Share.share({ message: msg }).catch(() => {});
}

export function openWeb(url: string) { Linking.openURL(url).catch(() => {}); }
