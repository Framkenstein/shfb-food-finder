import { Tabs } from 'expo-router';
import { Text, type ColorValue } from 'react-native';
import { useApp } from '../../state/AppData';

// Simple glyph icons for now; swap for brand icons later. Labels carry the meaning.
const glyph = (g: string) => ({ color }: { color: ColorValue }) => <Text style={{ color, fontSize: 18, fontWeight: '700' }}>{g}</Text>;

export default function TabsLayout() {
  const { t, colors: c } = useApp();
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: c.green, tabBarInactiveTintColor: c.mute, tabBarStyle: { backgroundColor: c.bg, borderTopColor: c.line } }}>
      <Tabs.Screen name="index" options={{ title: t('tab.find'), tabBarIcon: glyph('≡') }} />
      <Tabs.Screen name="map" options={{ title: t('tab.map'), tabBarIcon: glyph('◎') }} />
      <Tabs.Screen name="help" options={{ title: t('tab.help'), tabBarIcon: glyph('?') }} />
      <Tabs.Screen name="more" options={{ title: t('tab.more'), tabBarIcon: glyph('•••') }} />
    </Tabs>
  );
}
