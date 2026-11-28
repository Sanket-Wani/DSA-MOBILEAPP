import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { MONO } from '../layout';
import { palette } from '../palette';
import { KEYPAD_KEYS } from '../types';

const KEY_LABELS: Record<string, string> = { '*': 'star', '#': 'pound' };

export interface KeypadProps {
  input: string;
  onKey: (key: string) => void;
  /**
   * `overlay`: the small floating pad of the in-page dialer card (default).
   * `panel`: a full-width pad that sits in the flow of the full-screen call view.
   */
  variant?: 'overlay' | 'panel';
}

/** DTMF keypad of the dialer: a display line and a 3 x 4 grid. Appearance only. */
export function Keypad({ input, onKey, variant = 'overlay' }: KeypadProps) {
  const panel = variant === 'panel';
  return (
    <View style={panel ? styles.panel : styles.overlay} accessibilityViewIsModal={false}>
      <Text
        style={styles.display}
        accessibilityLabel={input ? `Entered ${input}` : 'Nothing entered'}
      >
        {input || '—'}
      </Text>
      <View style={styles.grid}>
        {KEYPAD_KEYS.map((key) => (
          <Pressable
            key={key}
            onPress={() => onKey(key)}
            accessibilityRole="button"
            accessibilityLabel={KEY_LABELS[key] ?? key}
            style={({ pressed }) => [
              panel ? styles.keyPanel : styles.key,
              pressed && styles.keyPressed,
            ]}
          >
            <Text style={styles.keyText}>{key}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    right: 16,
    bottom: 68,
    width: 180,
    backgroundColor: palette.slate800,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: palette.slate700,
    zIndex: 5,
    elevation: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
  },
  panel: {
    backgroundColor: 'rgba(255,255,255,0.04)',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
  },
  display: {
    textAlign: 'center',
    fontFamily: MONO,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '700',
    color: palette.emerald400,
    minHeight: 22,
    marginBottom: 6,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  key: {
    width: 51,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.keyBg,
    borderWidth: 1,
    borderColor: palette.keyBorder,
    borderRadius: 6,
  },
  keyPanel: {
    flexGrow: 1,
    flexBasis: '30%',
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    borderRadius: 10,
  },
  keyPressed: { backgroundColor: palette.slate600 },
  keyText: { color: '#ffffff', fontSize: 14, lineHeight: 18, fontWeight: '700' },
});
