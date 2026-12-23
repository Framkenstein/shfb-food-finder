import React from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../state/AppData';
import { statusText } from '../core/i18n';
import type { Row } from './sites';
import { HOTLINE } from '../config';
import { callNumber } from './actions';

/** Font size scale: large text setting bumps everything ~20%. Also respects the phone's own text size. */
export function useFs() { const { big } = useApp(); return (n: number) => Math.round(n * (big ? 1.2 : 1)); }

export function Header() {
  const { colors: c, lang, setLang, t } = useApp();
  const dark = c.bg !== '#ffffff';
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 6, backgroundColor: c.bg }]}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {/* Logo from the Second Harvest brand toolkit. White pad in dark mode so the colors read. */}
        <View style={dark && { backgroundColor: '#fff', borderRadius: 12, padding: 4 }}>
          <Image source={require('../../assets/logo.png')} accessibilityLabel={t('a11y.logo')} accessibilityRole="image" style={{ width: 62, height: 58, resizeMode: 'contain' }} />
        </View>
      </View>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('a11y.langSwitch')} style={[s.lang, { borderColor: c.line }]}>
        {(['en', 'es'] as const).map(l => (
          <Pressable key={l} onPress={() => setLang(l)} accessibilityRole="radio" accessibilityState={{ selected: lang === l }}
            style={[s.langBtn, lang === l && { backgroundColor: c.green }]} hitSlop={6}>
            <Text style={{ fontWeight: '700', color: lang === l ? c.onGreen : c.mute }}>{l.toUpperCase()}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Banners() {
  const { colors: c, t, fresh, savedAt, lastRefreshFailed, lang } = useApp();
  const d = new Date(savedAt);
  const date = d.toLocaleDateString(lang === 'es' ? 'es-US' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'America/Los_Angeles' });
  let msg: string | null = null;
  if (fresh === 'old') msg = t('data.old');
  else if (fresh === 'stale') msg = t('data.stale', { date });
  else if (lastRefreshFailed) msg = t('data.updateFailed');
  if (!msg) return null;
  return <Text accessibilityRole="alert" style={{ backgroundColor: c.orangeSoft, color: c.ink, paddingHorizontal: 18, paddingVertical: 8, fontSize: 13 }}>{msg}</Text>;
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress(): void }) {
  const { colors: c } = useApp(); const fs = useFs();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
      style={[s.chip, { borderColor: on ? c.ink : c.line, backgroundColor: on ? c.ink : 'transparent' }]}>
      <Text style={{ fontWeight: '600', fontSize: fs(14), color: on ? c.bg : c.ink }}>{label}</Text>
    </Pressable>
  );
}

export function SiteRow({ row, onPress }: { row: Row; onPress(): void }) {
  const { colors: c, t, lang } = useApp(); const fs = useFs();
  const st = statusText(lang, row.status);
  const open = row.status.state === 'open';
  const dist = t('list.distance', { n: row.dist.toFixed(1) });
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, { borderTopColor: c.line, backgroundColor: pressed ? c.card : 'transparent' }]}
      accessibilityRole="button" accessibilityLabel={t('a11y.site', { name: row.site.name, status: st, distance: dist })}>
      <View style={s.row1}>
        <Text style={{ flex: 1, fontWeight: '700', fontSize: fs(16), color: c.ink }}>{row.site.name}</Text>
        <Text style={{ color: c.mute, fontSize: fs(13) }}>{dist}</Text>
      </View>
      <Text style={{ marginTop: 3, fontWeight: open ? '700' : '600', fontSize: fs(14), color: open ? c.green : c.mute }}>{open ? '● ' : ''}{st}</Text>
      <Text style={{ marginTop: 2, color: c.mute, fontSize: fs(13) }}>{t(`type.${row.site.type}` as any)} · {row.site.address.city}</Text>
    </Pressable>
  );
}

export function HotlineCard({ style }: { style?: ViewStyle }) {
  const { colors: c, t } = useApp(); const fs = useFs();
  return (
    <View style={[s.hot, { backgroundColor: c.greenSoft }, style]}>
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{t('hotline.title')}</Text>
        <Text style={{ fontSize: fs(14), color: c.ink }}>{t('hotline.sub')}</Text>
        <Text style={{ fontSize: fs(14), color: c.ink }}>{HOTLINE}</Text>
      </View>
      <Btn label={t('detail.call')} onPress={() => callNumber(HOTLINE, t)} />
    </View>
  );
}

export function Btn({ label, onPress, kind = 'pri', a11y }: { label: string; onPress(): void; kind?: 'pri' | 'sec'; a11y?: string }) {
  const { colors: c } = useApp(); const fs = useFs();
  const pri = kind === 'pri';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? label}
      style={[s.btn, pri ? { backgroundColor: c.green } : { backgroundColor: c.card, borderWidth: 1, borderColor: c.line }]}>
      <Text style={{ fontWeight: '700', fontSize: fs(15), color: pri ? c.onGreen : c.ink }}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 10, gap: 10 },
  lang: { flexDirection: 'row', borderWidth: 1, borderRadius: 99, padding: 2 },
  langBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, minWidth: 44, alignItems: 'center' },
  chip: { borderWidth: 1, borderRadius: 99, paddingHorizontal: 13, paddingVertical: 8, minHeight: 36, justifyContent: 'center' },
  row: { paddingHorizontal: 18, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  row1: { flexDirection: 'row', gap: 10, alignItems: 'baseline' },
  hot: { margin: 18, padding: 16, borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  btn: { minHeight: 44, paddingHorizontal: 16, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  h1: { fontSize: 28, fontWeight: '800', letterSpacing: -0.5, marginTop: 6, marginBottom: 4 },
});
