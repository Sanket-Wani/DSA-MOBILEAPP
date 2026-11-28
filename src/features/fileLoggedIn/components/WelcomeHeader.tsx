import { Image, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';

const LOGO = require('../../../../assets/mavin_credit_logo.png') as number;
const LOGO_RATIO = 1018 / 414;

/** Shown until login exists. Replace with the signed-in user's name then (owner, 2026-11-29). */
export const WELCOME_NAME = 'Sanket';

/** Brand logo on the right, "Welcome <name>" on the left, as in the File Logged-in reference. */
export function WelcomeHeader() {
  return (
    <View style={styles.row}>
      <Text style={styles.welcome} accessibilityRole="header" numberOfLines={2}>
        Welcome {WELCOME_NAME}
      </Text>
      <Image
        source={LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Mavin Credit"
      />
    </View>
  );
}

const LOGO_HEIGHT = 40;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space[3],
  },
  welcome: {
    flex: 1,
    fontSize: theme.fontSize.xl,
    fontWeight: theme.fontWeight.medium,
    color: theme.colors.textPrimary,
  },
  logo: { height: LOGO_HEIGHT, width: LOGO_HEIGHT * LOGO_RATIO },
});
