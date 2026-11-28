import { Stack } from 'expo-router';

import { theme } from '@/design/theme';

/** More tab: a list of modules, each opening as a screen with a back button. */
export default function MoreLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: theme.colors.textPrimary,
        headerStyle: { backgroundColor: theme.colors.surface },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'More' }} />
      <Stack.Screen name="gst" options={{ title: 'GST report' }} />
      <Stack.Screen name="tds" options={{ title: 'TDS report' }} />
      <Stack.Screen name="pnl" options={{ title: 'P&L' }} />
      <Stack.Screen name="compliance" options={{ title: 'Compliance' }} />
      <Stack.Screen name="banking" options={{ title: 'Banking' }} />
      <Stack.Screen name="banking-transactions" options={{ title: 'Transactions' }} />
      <Stack.Screen name="users" options={{ title: 'Users' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
