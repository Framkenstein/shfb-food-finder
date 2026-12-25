import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppDataProvider, useApp } from '../state/AppData';
import { usePageColors } from '../ui/pageColors';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppDataProvider>
        <Screens />
      </AppDataProvider>
    </SafeAreaProvider>
  );
}

function Screens() {
  const { colors: c, dark } = useApp();
  usePageColors(c.bg, dark);
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }} />
    </>
  );
}
