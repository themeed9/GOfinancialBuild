import { useFonts } from 'expo-font';
import Stack from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { SQLiteProvider } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { DATABASE_NAME, migrate } from '@/data/db';
import { registerServiceWorker } from '@/lib/registerServiceWorker';
import { installWebStyles } from '@/lib/webStyles';
import { AppDataProvider, useAppData } from '@/state/AppDataProvider';
import { useTheme } from '@/theme';
import { FONT_FILES, WAIT_FOR_FONTS } from '@/theme/fonts';

// The dashboard always sits under any other screen, so a screen opened
// directly (Safari reopening a tab, a refresh, a link) can still go back.
export const unstable_settings = { initialRouteName: 'index' };

SplashScreen.preventAutoHideAsync();
installWebStyles();

function Navigator() {
  const theme = useTheme();
  const { status } = useAppData();
  const [fontsLoaded, fontError] = useFonts(FONT_FILES);
  const ready = status !== 'loading' && (!WAIT_FOR_FONTS || fontsLoaded || fontError !== null);

  // Keep the splash screen up until data and fonts are ready, so the
  // dashboard never flashes an empty total.
  useEffect(() => {
    if (!ready) return;
    SplashScreen.hideAsync();
    registerServiceWorker();
  }, [ready]);

  if (!ready) return null;

  return (
    <>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="history" />
        <Stack.Screen name="insights" />
        {/* The sheet slides itself (see settings.tsx); the screen only fades, so the page behind dims with the sheet. */}
        <Stack.Screen name="settings" options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } }} />
        <Stack.Screen name="add" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="transaction/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="setup/welcome" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="setup/username" options={{ gestureEnabled: false, animation: 'fade' }} />
        <Stack.Screen name="setup/budget" options={{ gestureEnabled: false }} />
        <Stack.Screen name="account/create" />
        <Stack.Screen name="account/sign-in" />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={migrate}>
      <AppDataProvider>
        <Navigator />
      </AppDataProvider>
    </SQLiteProvider>
  );
}
