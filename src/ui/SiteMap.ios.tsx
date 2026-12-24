import React from 'react';
import MapView, { Marker } from 'react-native-maps';
import { useApp } from '../state/AppData';
import { statusText } from '../core/i18n';
import type { SiteMapProps } from './SiteMap';

/** Apple Maps: built into the phone, no key and no account. */
export function SiteMap({ list, onSelect }: SiteMapProps) {
  const { colors: c, dark, t, lang } = useApp();
  return (
    <MapView style={{ flex: 1 }} userInterfaceStyle={dark ? 'dark' : 'light'} accessibilityLabel={t('map.label')}
      initialRegion={{ latitude: 37.0, longitude: -121.95, latitudeDelta: 0.35, longitudeDelta: 0.45 }}>
      {list.map(x => (
        <Marker key={x.site.id} coordinate={{ latitude: x.site.lat, longitude: x.site.lon }}
          pinColor={x.status.state === 'open' ? c.green : c.closedPin}
          accessibilityLabel={t('a11y.pin', { name: x.site.name, status: statusText(lang, x.status) })}
          onPress={() => onSelect(x.site.id)} />
      ))}
    </MapView>
  );
}
