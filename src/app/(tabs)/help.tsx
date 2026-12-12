import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppData';
import { Header, HotlineCard, s, useFs } from '../../ui/kit';
import { openWeb } from '../../ui/actions';
import { LINKS } from '../../config';
import type { Key } from '../../core/i18n';

export function LinkRow({ title, sub, onPress }: { title: string; sub: string; onPress(): void }) {
  const { colors: c } = useApp(); const fs = useFs();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line, backgroundColor: pressed ? c.card : 'transparent' })}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '600', fontSize: fs(16), color: c.ink }}>{title}</Text>
        <Text style={{ color: c.mute, fontSize: fs(13) }}>{sub}</Text>
      </View>
      <Text style={{ color: c.mute, fontSize: 20 }}>›</Text>
    </Pressable>
  );
}

export default function Help() {
  const { colors: c, t } = useApp(); const fs = useFs();
  const rows: Array<[Key, Key, () => void]> = [
    ['help.calfresh', 'help.calfreshSub', () => openWeb(LINKS.calfresh)],
    ['help.volHours', 'help.volHoursSub', () => openWeb(LINKS.volunteer)],
    ['help.diapers', 'help.diapersSub', () => openWeb(LINKS.diapers)],
    ['tab.find', 'list.title', () => router.navigate('/')],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <ScrollView>
        <Text accessibilityRole="header" style={[s.h1, { color: c.ink, paddingHorizontal: 18, fontSize: fs(28) }]}>{t('help.title')}</Text>
        <HotlineCard />
        {rows.map(([a, b, f]) => <LinkRow key={a} title={t(a)} sub={t(b)} onPress={f} />)}
      </ScrollView>
    </View>
  );
}
