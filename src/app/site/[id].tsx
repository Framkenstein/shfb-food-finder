import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../state/AppData';
import { siteStatus, localParts } from '../../core/schedule';
import { miles } from '../../core/geo';
import { sessionLines, shortDate, statusText, time } from '../../core/i18n';
import { Btn, useFs } from '../../ui/kit';
import { callNumber, directions, shareSite } from '../../ui/actions';
import { place } from '../../ui/sites';
import { HOTLINE } from '../../config';

const toMin = (x: string) => +x.slice(0, 2) * 60 + +x.slice(3, 5);

export default function SiteDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const app = useApp(); const { colors: c, t, lang } = app; const fs = useFs();
  const insets = useSafeAreaInsets();
  const site = app.feed.sites.find(x => x.id === id);
  if (!site) return null;
  const st = siteStatus(site, app.now);
  const stTxt = statusText(lang, st);
  const today = localParts(app.now).ymd;
  const upcoming = site.exceptions.filter(e => e.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const dist = miles(app.originPoint.lat, app.originPoint.lon, site.lat, site.lon);
  const H = ({ children }: { children: string }) => <Text accessibilityRole="header" style={{ fontWeight: '700', fontSize: fs(13), color: c.mute, marginBottom: 6 }}>{children}</Text>;
  const Blk = ({ children }: { children: React.ReactNode }) => <View style={{ paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: 1, borderTopColor: c.line }}>{children}</View>;
  const P = ({ children }: { children: React.ReactNode }) => <Text style={{ fontSize: fs(16), color: c.ink, lineHeight: fs(23) }}>{children}</Text>;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} accessibilityRole="button" style={{ padding: 14 }} hitSlop={8}>
        <Text style={{ color: c.green, fontWeight: '700', fontSize: fs(16) }}>‹ {t('detail.back')}</Text>
      </Pressable>
      <View style={{ paddingHorizontal: 18 }}>
        <Text style={{ alignSelf: 'flex-start', fontSize: fs(12), fontWeight: '700', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, backgroundColor: c.orangeSoft, color: c.orange }}>{t(`type.${site.type}` as any)}</Text>
        <Text accessibilityRole="header" style={{ fontSize: fs(28), fontWeight: '800', color: c.ink, marginTop: 6 }}>{site.name}</Text>
        <Text style={{ fontWeight: '700', fontSize: fs(15), color: st.state === 'open' ? c.green : c.mute, marginTop: 4 }}>{stTxt}</Text>
        <Text style={{ color: c.mute, fontSize: fs(14), marginTop: 2 }}>{t('list.distance', { n: dist.toFixed(1) })} · {place(site)}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, padding: 18 }}>
        <View style={{ flex: 1 }}><Btn label={t('detail.directions')} a11y={t('a11y.dirSite', { name: site.name })} onPress={() => directions(site)} /></View>
        {site.phone ? <View style={{ flex: 1 }}><Btn kind="sec" label={t('detail.call')} a11y={t('a11y.callSite', { name: site.name })} onPress={() => callNumber(site.phone!, t)} /></View> : null}
        <View style={{ flex: 1 }}><Btn kind="sec" label={t('detail.share')} onPress={() => shareSite(site, stTxt, t, HOTLINE)} /></View>
      </View>
      <Blk><H>{t('detail.hours')}</H>{sessionLines(lang, site).map((l, i) => <P key={i}>{l}</P>)}
        {site.hoursNote && (site.hoursNote[lang] ?? site.hoursNote.en) ? <P>{site.hoursNote[lang] ?? site.hoursNote.en}</P> : null}</Blk>
      {upcoming.length > 0 && <Blk><H>{t('detail.upcomingChanges')}</H>{upcoming.map(e => {
        const d = shortDate(lang, e.date);
        const line = e.closed ? t('detail.closedOn', { date: d }) : t('detail.changedOn', { date: d, hours: t('hours.range', { start: time(lang, toMin(e.start!)), end: time(lang, toMin(e.end!)) }) });
        const note = e.note?.[lang] ?? e.note?.en;
        return <P key={e.date}>{line}{note ? ` · ${note}` : ''}</P>;
      })}</Blk>}
      {site.requirements.length > 0 && <Blk><H>{t('detail.know')}</H>{site.requirements.map(r => <P key={r}>✓ {t(`req.${r}` as any)}</P>)}</Blk>}
      {site.note && (site.note[lang] ?? site.note.en) ? <Blk><H>{t('detail.note')}</H><P>{site.note[lang] ?? site.note.en}</P></Blk> : null}
      <Blk><H>{t('detail.address')}</H><P>{site.address.line1 ? `${site.address.line1}\n` : ''}{site.address.city}, {site.address.state} {site.address.zip}</P>
        {site.phone ? <><View style={{ height: 12 }} /><H>{t('detail.phone')}</H><P>{site.phone}</P></> : null}</Blk>
      {site.verifiedAt ? <Text style={{ paddingHorizontal: 18, color: c.mute, fontSize: fs(13) }}>{t('detail.verified', { date: shortDate(lang, site.verifiedAt), hotline: HOTLINE })}</Text> : null}
    </ScrollView>
  );
}
