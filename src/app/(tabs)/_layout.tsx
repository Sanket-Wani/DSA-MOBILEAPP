import { Ellipsis, House, PhoneCall } from 'lucide-react-native';
import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import { APP_FONT } from '@/design/fonts';
import { theme } from '@/design/theme';
import { homeEnabled, isEnabled } from '@/features/modules/registry';
import { useModulesStore } from '@/state/modulesStore';
import { canAccess, useRoleStore } from '@/state/roleStore';

const icon = (Icon: typeof House) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={color as string} size={size} />;
  };

/**
 * Tab shell: Home · Telecalling · More (owner decision 2026-11-29: Invoices, Accounts, GST, TDS, P&L,
 * Compliance and Banking are removed from the app). Later modules add their tabs back as they are built.
 * Home hosts the Dashboard's File Logged-in screen (MOD-FL).
 */
export default function TabsLayout() {
  const disabled = useModulesStore((s) => s.disabled);
  const role = useRoleStore((s) => s.role);
  // Nobody is signed in: the login screen comes first.
  if (role === null) return <Redirect href="/login" />;
  // A role sees only the tabs it may use; with a single tab left there is no bar to show.
  const oneTab = role !== 'all';
  // A switched-off tab is hidden from the bar (`href: null`); its route also refuses to work.
  const hide = (on: boolean) => (on ? {} : { href: null });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.actionPrimary,
        tabBarInactiveTintColor: theme.colors.textTertiary,
        tabBarStyle: oneTab
          ? { display: 'none' }
          : { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
        tabBarLabelStyle: { fontSize: theme.fontSize.sm, fontFamily: APP_FONT.medium },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerShown: false,
          tabBarIcon: icon(House),
          ...hide(homeEnabled(disabled) && canAccess(role, 'home')),
        }}
      />
      <Tabs.Screen
        name="telecalling"
        options={{
          title: 'Telecalling',
          headerShown: false,
          tabBarIcon: icon(PhoneCall),
          ...hide(isEnabled(disabled, 'telecalling') && canAccess(role, 'telecalling')),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{ title: 'More', tabBarIcon: icon(Ellipsis), ...hide(role === 'all') }}
      />
    </Tabs>
  );
}
