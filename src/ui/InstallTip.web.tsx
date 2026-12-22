import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useApp } from '../state/AppData';
import { isAppleMobile } from './actions';
import { useFs } from './kit';

const KEY = 'shfb.installTip.closed';
const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const wasClosed = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };

/** iPhones never offer to install a web app, so say how. Android browsers offer it themselves. */
export function InstallTip() {
  const { colors: c, t } = useApp(); const fs = useFs();
  const [show, setShow] = useState(() => isAppleMobile() && !installed() && !wasClosed());
  if (!show) return null;
  const close = () => { try { localStorage.setItem(KEY, '1'); } catch { /* private mode */ } setShow(false); };
  return (
    <View style={{ marginHorizontal: 18, marginBottom: 12, padding: 16, borderRadius: 16, backgroundColor: c.greenSoft, gap: 4 }}>
      <Text style={{ fontWeight: '700', fontSize: fs(16), color: c.ink }}>{t('install.title')}</Text>
      <Text style={{ fontSize: fs(14), color: c.ink }}>{t('install.body')}</Text>
      <Pressable onPress={close} accessibilityRole="button" hitSlop={10} style={{ alignSelf: 'flex-start', paddingTop: 6 }}>
        <Text style={{ fontWeight: '700', fontSize: fs(14), color: c.green }}>{t('common.close')}</Text>
      </Pressable>
    </View>
  );
}
