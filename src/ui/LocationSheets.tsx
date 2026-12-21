import React from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useApp } from '../state/AppData';
import { TOWNS } from '../core/geo';
import { Btn, Chip, useFs } from './kit';

/** First open: ask how to sort by distance. Location is optional; a town works just as well. */
export function LocationChoice({ visible, onPickTown }: { visible: boolean; onPickTown(): void }) {
  const { colors: c, t, useDeviceLocation, skipLocationChoice } = useApp(); const fs = useFs();
  const pick = () => { skipLocationChoice(); onPickTown(); };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={pick}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' }}>
        <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36, gap: 12 }}>
          <Text accessibilityRole="header" style={{ fontSize: fs(22), fontWeight: '800', color: c.ink }}>{t('loc.title')}</Text>
          <Text style={{ fontSize: fs(16), color: c.ink }}>{t('loc.body')}</Text>
          <Btn label={t('loc.use')} onPress={async () => { if (!(await useDeviceLocation())) pick(); }} />
          <Btn kind="sec" label={t('loc.pickTown')} onPress={pick} />
        </View>
      </View>
    </Modal>
  );
}

export function TownPicker({ visible, onClose }: { visible: boolean; onClose(): void }) {
  const { colors: c, t, chooseTown, origin, useDeviceLocation } = useApp(); const fs = useFs();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)' }} onPress={onClose} accessibilityLabel={t('common.close')} />
      <View style={{ backgroundColor: c.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 20, paddingBottom: 36, gap: 12, maxHeight: '70%' }}>
        <Text accessibilityRole="header" style={{ fontSize: fs(22), fontWeight: '800', color: c.ink }}>{t('loc.pickTitle')}</Text>
        <ScrollView contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TOWNS.map(x => (
            <Chip key={x.id} label={x.name} on={origin?.kind === 'town' && origin.townId === x.id} onPress={() => { chooseTown(x.id); onClose(); }} />
          ))}
        </ScrollView>
        <Btn kind="sec" label={t('loc.use')} onPress={async () => { if (await useDeviceLocation()) onClose(); }} />
        <Btn kind="sec" label={t('common.close')} onPress={onClose} />
      </View>
    </Modal>
  );
}
