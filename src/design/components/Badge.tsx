import { StyleSheet, View } from 'react-native';

import { theme } from '../theme';

import { Text } from './Text';

export type BadgeVariant = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const { colors } = theme;

const palette: Record<BadgeVariant, { bg: string; fg: string }> = {
  neutral: { bg: colors.surfaceMuted, fg: colors.textSecondary },
  success: { bg: colors.successBg, fg: colors.success },
  warning: { bg: colors.warningBg, fg: colors.warning },
  danger: { bg: colors.dangerBg, fg: colors.danger },
  info: { bg: colors.infoBg, fg: colors.info },
};

/**
 * Payment-status semantics used across the app: red = pending, yellow = partial, green = complete
 * (audit 05 §5.3). Modules map their server status to these; no status is computed here.
 */
export const paymentStatusVariant = {
  pending: 'danger',
  partial: 'warning',
  complete: 'success',
} as const satisfies Record<string, BadgeVariant>;

export function Badge({
  label,
  variant = 'neutral',
  dot,
}: {
  label: string;
  variant?: BadgeVariant;
  /** A small dot before the label, in the badge's text colour. */
  dot?: boolean;
}) {
  const p = palette[variant];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg }]} accessible accessibilityLabel={label}>
      {dot ? <View style={[styles.dot, { backgroundColor: p.fg }]} /> : null}
      <Text variant="caption" style={{ color: p.fg, fontWeight: theme.fontWeight.medium }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: 6, height: 6, borderRadius: 3 },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: theme.space[2],
    paddingVertical: theme.space[1],
    borderRadius: theme.radius.pill,
  },
});
