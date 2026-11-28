import { AlertCircle, CheckCircle2 } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { palette } from '../palette';

const TONES = {
  error: {
    Icon: AlertCircle,
    iconColor: palette.red700,
    textColor: palette.red700,
    background: palette.red50,
    border: palette.redBorder,
  },
  success: {
    Icon: CheckCircle2,
    iconColor: palette.green600,
    textColor: palette.greenText,
    background: palette.green50,
    border: palette.greenBorder,
  },
} as const;

/** Inline message card (upload result, call could not start). One look for every notice. */
export function Banner({ tone, message }: { tone: keyof typeof TONES; message: string }) {
  const { Icon, iconColor, textColor, background, border } = TONES[tone];
  return (
    <View
      style={[styles.banner, { backgroundColor: background, borderColor: border }]}
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      <Icon size={16} color={iconColor} />
      <Text style={[styles.text, { color: textColor }]}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  text: { flex: 1, fontSize: 13, lineHeight: 18 },
});
