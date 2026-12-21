import { Alert, Linking, Platform, Share } from 'react-native';
import type { Key } from '../core/i18n';
import type { Site } from '../core/types';

type T = (k: Key, v?: Record<string, string | number>) => string;

export async function callNumber(n: string, t: T) {
  const url = `tel:${n.replace(/[^\d+]/g, '')}`;
  try { await Linking.openURL(url); } catch { Alert.alert(t('call.title'), t('err.cantCall', { n })); }
}

export function directions(site: Site) {
  const q = encodeURIComponent(`${site.address.line1}, ${site.address.city}, ${site.address.state} ${site.address.zip}`);
  const url = Platform.OS === 'ios' ? `https://maps.apple.com/?daddr=${q}` : `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  Linking.openURL(url).catch(() => {});
}

export function shareSite(site: Site, statusLine: string, t: T, hotline: string) {
  const msg = [site.name, `${site.address.line1}, ${site.address.city}`, statusLine, site.phone, t('share.hotline', { hotline })].filter(Boolean).join('\n');
  Share.share({ message: msg }).catch(() => {});
}

export function openWeb(url: string) { Linking.openURL(url).catch(() => {}); }
