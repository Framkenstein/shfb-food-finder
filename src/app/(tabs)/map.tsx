import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { router } from 'expo-router';
import { useApp } from '../../state/AppData';
import { Btn, Header, useFs } from '../../ui/kit';
import { rows } from '../../ui/sites';
import { statusText } from '../../core/i18n';
import { directions } from '../../ui/actions';

/** Uses the phone's own map (Apple Maps on iOS, Google on Android). The list tab is the main view offline. */
export default function MapTab() {
  const app = useApp(); const { colors: c, t, lang } = app; const fs = useFs();
  const list = useMemo(() => rows(app.feed.sites, app.now, app.originPoint, null), [app.feed, app.now, app.originPoint]);
  const [sel, setSel] = useState<string | null>(null);
  const r = list.find(x => x.site.id === sel);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <View style={{ flex: 1 }}>
        <MapView style={{ flex: 1 }} accessibilityLabel={t('map.label')}
          initialRegion={{ latitude: 37.0, longitude: -121.95, latitudeDelta: 0.35, longitudeDelta: 0.45 }}>
          {list.map(x => (
            <Marker key={x.site.id} coordinate={{ latitude: x.site.lat, longitude: x.site.lon }}
              pinColor={x.status.state === 'open' ? c.green : c.closedPin}
              accessibilityLabel={t('a11y.pin', { name: x.site.name, status: statusText(lang, x.status) })}
              onPress={() => setSel(x.site.id)} />
          ))}
        </MapView>
        {r && (
          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: c.bg, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.line, gap: 4 }}>
            <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{r.site.name}</Text>
            <Text style={{ fontWeight: '700', fontSize: fs(14), color: r.status.state === 'open' ? c.green : c.mute }}>{statusText(lang, r.status)}</Text>
            <Text style={{ color: c.mute, fontSize: fs(13) }}>{r.site.address.line1}, {r.site.address.city}</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <View style={{ flex: 1 }}><Btn label={t('detail.view')} onPress={() => router.push({ pathname: '/site/[id]', params: { id: r.site.id } })} /></View>
              <Btn kind="sec" label={t('detail.directions')} onPress={() => directions(r.site)} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}
