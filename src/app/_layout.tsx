import { QueryClientProvider } from '@tanstack/react-query';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  EnvBanner,
  ErrorBoundary,
  ErrorState,
  OfflineBanner,
  ToastProvider,
} from '@/design/components';
import { loadAppFonts } from '@/design/fonts';
import { theme } from '@/design/theme';
import { getConfigResult } from '@/lib/config';
import { queryClient } from '@/lib/queryClient';

/**
 * Anchor route for the root navigator. Without it, a start with no path (Expo Go opens
 * `exp://<host>:8081` with none) falls back to the first route in sort order, which is `(auth)`
 * (it sorts before `(tabs)`), so the app opened on the Sign in placeholder instead of Home.
 * Expo Router SDK 58 uses `anchor`; `initialRouteName` is deprecated.
 */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Root layout: providers, configuration gate and global banners.
 * Routes stay thin (audit 07 §3); logic lives in `src/features`, `src/api`, `src/auth`, ...
 */
function Shell() {
  const insets = useSafeAreaInsets();
  const result = getConfigResult();

  if (!result.ok) {
    // Misconfigured build: show why instead of crashing or silently calling a wrong host.
    return (
      <View style={{ flex: 1, justifyContent: 'center', paddingTop: insets.top }}>
        <ErrorState title="App is not configured" error={new Error(result.error)} />
      </View>
    );
  }

  const { config } = result;
  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.canvas, paddingTop: insets.top }}>
      {config.showEnvLabel ? <EnvBanner env={config.env} apiUrl={config.apiUrl} /> : null}
      <OfflineBanner />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(auth)" />
      </Stack>
    </View>
  );
}

export default function RootLayout() {
  // Hold the first frame until Poppins is ready, so text does not flash in the system font.
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    void loadAppFonts().finally(() => setFontsReady(true));
  }, []);
  if (!fontsReady) return null;
  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <StatusBar style="dark" />
            <Shell />
          </ToastProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
