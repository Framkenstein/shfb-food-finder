import React from 'react';
import { Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { useApp } from '../../state/AppData';
import { Header, s, useFs } from '../../ui/kit';
import { LinkRow } from './help';
import { openWeb } from '../../ui/actions';
import { LINKS } from '../../config';
import { time } from '../../core/i18n';
import { localParts } from '../../core/schedule';

export default function More() {
  const app = useApp(); const { colors: c, t, lang } = app; const fs = useFs();
  const saved = new Date(app.savedAt);
  const sp = localParts(saved), np = localParts(app.now);
  const when = sp.ymd === np.ymd ? `${t('data.today')} ${lang === 'es' ? 'a las' : 'at'} ${time(lang, sp.minutes)}` : saved.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
  const Toggle = ({ title, sub, on, set }: { title: string; sub: string; on: boolean; set(v: boolean): void }) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingVertical: 12, borderTopWidth: 1, borderTopColor: c.line }}>
      <View style={{ flex: 1 }}><Text style={{ fontWeight: '600', fontSize: fs(16), color: c.ink }}>{title}</Text><Text style={{ color: c.mute, fontSize: fs(13) }}>{sub}</Text></View>
      <Switch value={on} onValueChange={set} accessibilityLabel={title} trackColor={{ false: c.closedPin, true: c.green }} />
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Header />
      <ScrollView>
        <Text accessibilityRole="header" style={[s.h1, { color: c.ink, paddingHorizontal: 18, fontSize: fs(28) }]}>{t('more.title')}</Text>
        <View style={{ margin: 18, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: c.line, borderTopWidth: 6, borderTopColor: '#009861', gap: 6, backgroundColor: '#fff' }}>
          <Image source={require('../../../assets/logo.png')} accessibilityLabel={t('a11y.logo')} style={{ width: 150, height: 139, alignSelf: 'center', resizeMode: 'contain', marginBottom: 8 }} />
          <Text style={{ fontWeight: '700', color: '#2469a5', fontSize: fs(15), textAlign: 'center' }}>{t('more.tagline')}</Text>
          <Text style={{ color: '#4d5a52', fontSize: fs(14), textAlign: 'center' }}>{t('more.about')}</Text>
        </View>
        <LinkRow title={t('more.volunteer')} sub={t('more.volunteerSub')} onPress={() => openWeb(LINKS.volunteer)} />
        <LinkRow title={t('more.donate')} sub={t('more.donateSub')} onPress={() => openWeb(LINKS.donate)} />
        <LinkRow title={t('more.events')} sub={t('more.eventsSub')} onPress={() => openWeb(LINKS.events)} />
        <Toggle title={t('more.language')} sub={t('more.languageSub')} on={lang === 'es'} set={v => app.setLang(v ? 'es' : 'en')} />
        <Toggle title={t('more.largeText')} sub={t('more.largeTextSub')} on={app.big} set={app.setBig} />
        <Toggle title={t('more.darkMode')} sub={t('more.darkModeSub')} on={app.dark} set={app.setDark} />
        <View style={{ margin: 18, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: c.line, gap: 6 }}>
          <Text accessibilityRole="header" style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>🔒 {t('more.privacyTitle')}</Text>
          <Text style={{ fontSize: fs(14), color: c.ink }}>{t('more.privacy')}</Text>
          <Pressable onPress={() => openWeb(LINKS.privacy)} accessibilityRole="link"><Text style={{ color: c.green, fontWeight: '700', textDecorationLine: 'underline', fontSize: fs(14) }}>{t('more.privacyLink')}</Text></Pressable>
        </View>
        <Text style={{ paddingHorizontal: 18, paddingBottom: 24, color: c.mute, fontSize: fs(13), lineHeight: fs(19) }}>
          {t('data.updated', { date: when })}{'\n'}{t('more.dataSource')}{'\n'}{t('more.version', { v: Constants.expoConfig?.version ?? '' })}
        </Text>
      </ScrollView>
    </View>
  );
}
