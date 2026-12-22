import React, { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, Text, View, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppData';
import { Banners, Chip, Header, HotlineCard, SiteRow, s, useFs } from '../../ui/kit';
import { InstallTip } from '../../ui/InstallTip';
import { LocationChoice, TownPicker } from '../../ui/LocationSheets';
import { rows, split, type Filter } from '../../ui/sites';
import type { ServiceKind } from '../../core/types';

const SERVICES: ServiceKind[] = ['food_distribution', 'meal', 'diapers'];

export default function FindFood() {
  const app = useApp(); const { colors: c, t } = app; const fs = useFs();
  const [filter, setFilter] = useState<Filter>('open');
  const [service, setService] = useState<ServiceKind | null>(null);
  const [picking, setPicking] = useState(false);

  const { open, later, all } = useMemo(() => {
    const list = rows(app.feed.sites, app.now, app.originPoint, service);
    return { ...split(list), all: [...list].sort((a, b) => a.dist - b.dist) };
  }, [app.feed, app.now, app.originPoint, service]);

  const go = (id: string) => router.push({ pathname: '/site/[id]', params: { id } });
  const Section = ({ label }: { label: string }) => <Text style={{ fontWeight: '700', fontSize: fs(13), color: c.mute, paddingHorizontal: 18, paddingTop: 16, paddingBottom: 6 }}>{label}</Text>;

  let body: React.ReactNode;
  if (!all.length) {
    body = <View style={{ margin: 18, padding: 16, borderRadius: 16, backgroundColor: c.card }}>
      <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{t('list.noneMatch')}</Text>
      <Text style={{ color: c.ink, fontSize: fs(14) }}>{t('list.noneMatchSub')}</Text></View>;
  } else if (filter === 'all') {
    body = all.map(r => <SiteRow key={r.site.id} row={r} onPress={() => go(r.site.id)} />);
  } else {
    body = <>
      {open.length ? open.map(r => <SiteRow key={r.site.id} row={r} onPress={() => go(r.site.id)} />)
        : <View style={{ marginHorizontal: 18, marginVertical: 4, padding: 16, borderRadius: 16, backgroundColor: c.card }}>
            <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{t('list.noneOpen')}</Text>
            <Text style={{ color: c.ink, fontSize: fs(14) }}>{t('list.noneOpenSub')}</Text></View>}
      {later.length > 0 && <Section label={t('list.later')} />}
      {later.slice(0, open.length ? 4 : 6).map(r => <SiteRow key={r.site.id} row={r} onPress={() => go(r.site.id)} />)}
    </>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <Banners />
      <ScrollView refreshControl={<RefreshControl refreshing={app.refreshing} onRefresh={app.refresh} accessibilityLabel={t('data.refresh')} />}>
        <View style={{ paddingHorizontal: 18 }}>
          <Text accessibilityRole="header" style={[s.h1, { color: c.ink, fontSize: fs(28) }]}>{t('list.title')}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={{ color: c.mute, fontSize: fs(14) }}>{app.originLabel} ·</Text>
            <Pressable onPress={() => setPicking(true)} accessibilityRole="button" hitSlop={10}>
              <Text style={{ color: c.green, fontWeight: '700', textDecorationLine: 'underline', fontSize: fs(14) }}>{t('list.changePlace')}</Text>
            </Pressable>
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 18, paddingVertical: 12 }}>
          <Chip label={t('filter.openNow')} on={filter === 'open'} onPress={() => setFilter('open')} />
          <Chip label={t('filter.all')} on={filter === 'all'} onPress={() => setFilter('all')} />
          {SERVICES.map(k => <Chip key={k} label={t(`filter.${k}`)} on={service === k} onPress={() => setService(service === k ? null : k)} />)}
        </ScrollView>
        <InstallTip />
        {body}
        <HotlineCard />
      </ScrollView>
      <LocationChoice visible={app.needsLocationChoice && !picking} onPickTown={() => setPicking(true)} />
      <TownPicker visible={picking} onClose={() => setPicking(false)} />
    </View>
  );
}
