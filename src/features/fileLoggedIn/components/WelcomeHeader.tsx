import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { useRoleStore } from '@/state/roleStore';

const LOGO = require('../../../../assets/mavin_credit_logo.png') as number;
const LOGO_RATIO = 1018 / 414;

/** Shown until login exists. Replace with the signed-in user's name then (owner, 2026-11-29). */
export const WELCOME_NAME = 'Sanket';

/** Brand logo on the right, "Welcome <name>" on the left, one row, as in the File Logged-in reference. */
export function WelcomeHeader() {
  return (
    <View style={styles.row}>
      <View style={styles.greeting}>
        <Text style={styles.welcome} accessibilityRole="header" numberOfLines={2}>
          Welcome {WELCOME_NAME},
        </Text>
        <Pressable
          onPress={() => useRoleStore.getState().signOut()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Log out"
        >
          <Text style={styles.logout}>Log out</Text>
        </Pressable>
      </View>
      <Image
        source={LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Mavin Credit"
      />
    </View>
  );
}

/**
 * The white band at the top of a screen: the greeting and the logo, from the top of the phone down.
 * It scrolls with the page. Used by File Logged-in and Telecalling. `bleed` is the padding of the
 * scroll content it sits in, so the band can run edge to edge.
 */
export function WelcomeBand({ bleed = 0 }: { bleed?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[styles.band, { paddingTop: insets.top, marginTop: -bleed, marginHorizontal: -bleed }]}
    >
      <WelcomeHeader />
    </View>
  );
}

const LOGO_HEIGHT = 40;

const styles = StyleSheet.create({
  // The same white as the logo image's own background, so the logo blends into the band.
  band: { backgroundColor: '#ffffff', paddingHorizontal: 12, paddingBottom: theme.space[3] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space[3],
  },
  greeting: { flex: 1 },
  logout: { fontSize: 12, color: theme.colors.textTertiary, marginTop: 2 },
  welcome: {
    fontSize: 26,
    fontWeight: theme.fontWeight.bold,
    color: theme.colors.textPrimary,
  },
  logo: { height: LOGO_HEIGHT, width: LOGO_HEIGHT * LOGO_RATIO },
});
