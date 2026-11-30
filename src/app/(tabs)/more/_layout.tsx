import { Redirect, Stack } from 'expo-router';

import { theme } from '@/design/theme';
import { roleHome, useRoleStore } from '@/state/roleStore';

/** More tab: a list of modules, each opening as a screen with a back button. */
export default function MoreLayout() {
  // More (Users, Settings) is not part of either login role.
  const role = useRoleStore((s) => s.role);
  if (role !== 'all') return <Redirect href={roleHome(role)} />;
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        headerTintColor: theme.colors.textPrimary,
        headerStyle: { backgroundColor: theme.colors.surface },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'More' }} />
      <Stack.Screen name="users" options={{ title: 'Users' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
    </Stack>
  );
}
