import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppData';
import { Btn, Header, useFs } from '../../ui/kit';
import { SiteMap } from '../../ui/SiteMap';
import { place, rows } from '../../ui/sites';
import { statusText } from '../../core/i18n';
import { directions } from '../../ui/actions';

/** iPhone app: Apple Maps. Android and web: our own offline map (src/ui/SiteMap.tsx). */
export default function MapTab() {
  const app = useApp(); const { colors: c, t, lang } = app; const fs = useFs();
  const list = useMemo(() => rows(app.feed.sites, app.now, app.originPoint, null), [app.feed, app.now, app.originPoint]);
  const [sel, setSel] = useState<string | null>(null);
  const r = list.find(x => x.site.id === sel);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <View style={{ flex: 1 }}>
        <SiteMap list={list} selected={sel} onSelect={setSel} />
        {r && (
          <View style={{ position: 'absolute', left: 12, right: 12, bottom: 12, backgroundColor: c.bg, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: c.line, gap: 4 }}>
            <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{r.site.name}</Text>
            <Text style={{ fontWeight: '700', fontSize: fs(14), color: r.status.state === 'open' ? c.green : c.mute }}>{statusText(lang, r.status)}</Text>
            <Text style={{ color: c.mute, fontSize: fs(13) }}>{place(r.site)}</Text>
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
