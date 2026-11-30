import { Briefcase, PhoneCall } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/design/components';
import { theme } from '@/design/theme';
import { ROLES, roleHome, useRoleStore, type Role } from '@/state/roleStore';

const LOGO = require('../../../assets/mavin_credit_logo.png') as number;
const LOGO_RATIO = 1018 / 414;
const ICONS = { telecaller: PhoneCall, management: Briefcase } as const;

/**
 * Sign in. No id or password for now: two boxes, one per role. Tapping a box signs in as that
 * role and opens its only module (Telecaller: Telecalling; Management team: File Logged-in).
 */
export default function LoginScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const signIn = useRoleStore((s) => s.signIn);

  const choose = (role: Role) => {
    signIn(role);
    router.replace(roleHome(role));
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <Image
        source={LOGO}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="Mavin Credit"
      />
      <Text style={styles.title} accessibilityRole="header">
        Sign in
      </Text>
      <Text style={styles.subtitle}>Choose how you are signing in</Text>

      <View style={styles.boxes}>
        {(Object.keys(ROLES) as Role[]).map((role) => {
          const info = ROLES[role];
          const Icon = ICONS[role];
          return (
            <Pressable
              key={role}
              onPress={() => choose(role)}
              accessibilityRole="button"
              accessibilityLabel={`Sign in as ${info.label}`}
              style={({ pressed }) => [styles.box, pressed && styles.boxPressed]}
            >
              <View style={styles.iconTile}>
                <Icon size={30} color="#ffffff" />
              </View>
              <Text style={styles.boxTitle}>{info.label}</Text>
              <Text style={styles.boxText}>{info.sees}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const LOGO_HEIGHT = 52;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#ffffff', paddingHorizontal: 20, alignItems: 'center' },
  logo: { height: LOGO_HEIGHT, width: LOGO_HEIGHT * LOGO_RATIO, marginBottom: 28 },
  title: { fontSize: 28, fontWeight: theme.fontWeight.bold, color: theme.colors.textPrimary },
  subtitle: { fontSize: 14, color: theme.colors.textTertiary, marginTop: 4, marginBottom: 28 },
  boxes: { width: '100%', gap: 16 },
  box: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 28,
    paddingHorizontal: 16,
    borderRadius: 18,
    backgroundColor: '#eaeffa',
    borderWidth: 1,
    borderColor: '#5b8bd0',
  },
  boxPressed: { backgroundColor: '#dbe4f7' },
  iconTile: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0b4ea2',
  },
  boxTitle: {
    fontSize: 20,
    fontWeight: theme.fontWeight.semibold,
    color: theme.colors.textPrimary,
  },
  boxText: { fontSize: 13, color: theme.colors.textSecondary },
});
