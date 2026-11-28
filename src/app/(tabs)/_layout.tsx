import { Ellipsis, FileText, House, PhoneCall } from 'lucide-react-native';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import { theme } from '@/design/theme';
import { homeEnabled, isEnabled } from '@/features/modules/registry';
import { useModulesStore } from '@/state/modulesStore';

const icon = (Icon: typeof House) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={color as string} size={size} />;
  };

/**
 * Tab shell: Home · Telecalling · Invoices · More (Invoices added 2026-11-27 with MOD-IN; owner decision, 2026-11-26: Telecalling replaces Files, and
 * Invoices and More are removed for now). Later modules add their tabs back as they are built.
 * Home hosts the Dashboard's File Logged-in screen (MOD-FL).
 */
export default function TabsLayout() {
  const disabled = useModulesStore((s) => s.disabled);
  // A switched-off tab is hidden from the bar (`href: null`); its route also refuses to work.
  const hide = (on: boolean) => (on ? {} : { href: null });
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.actionPrimary,
        tabBarInactiveTintColor: theme.colors.textTertiary,
        tabBarStyle: { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border },
        tabBarLabelStyle: { fontSize: theme.fontSize.sm },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          headerTitle: 'Dashboard',
          headerShown: true,
          tabBarIcon: icon(House),
          ...hide(homeEnabled(disabled)),
        }}
      />
      <Tabs.Screen
        name="telecalling"
        options={{
          title: 'Telecalling',
          headerShown: true,
          tabBarIcon: icon(PhoneCall),
          ...hide(isEnabled(disabled, 'telecalling')),
        }}
      />
      <Tabs.Screen
        name="invoices"
        options={{
          title: 'Invoices',
          headerShown: true,
          tabBarIcon: icon(FileText),
          ...hide(isEnabled(disabled, 'invoices')),
        }}
      />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: icon(Ellipsis) }} />
    </Tabs>
  );
}
