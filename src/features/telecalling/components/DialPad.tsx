import { Delete, PhoneCall, X } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { colors } from '@/design/tokens';
import { touchTarget } from '@/design/theme';

import { MONO } from '../layout';
import { palette } from '../palette';
import { KEYPAD_KEYS } from '../types';

export interface DialPadProps {
  visible: boolean;
  onClose: () => void;
  /** The typed number; the pad closes and the call goes through the usual flow (SIM, logging). */
  onCall: (number: string) => void;
}

const MAX_DIGITS = 15;

/** A phone dial pad in a bottom sheet, to call any number that is not in the queue. */
export function DialPad({ visible, onClose, onCall }: DialPadProps) {
  const [number, setNumber] = useState('');
  const press = (key: string) => setNumber((n) => (n.length < MAX_DIGITS ? n + key : n));
  const canCall = number.length >= 3;

  const close = () => {
    setNumber('');
    onClose();
  };
  const call = () => {
    if (!canCall) return;
    const typed = number;
    setNumber('');
    onClose();
    onCall(typed);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={close}
    >
      <Pressable
        style={styles.backdrop}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel="Close dialer"
      >
        {/* A plain View stops taps on the sheet from reaching the backdrop. */}
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header">
              Dialer
            </Text>
            <Pressable
              onPress={close}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Close dialer"
            >
              <X size={20} color={palette.slate600} />
            </Pressable>
          </View>

          <View style={styles.displayRow}>
            <Text
              style={styles.display}
              numberOfLines={1}
              adjustsFontSizeToFit
              accessibilityLabel={number ? `Number ${number}` : 'No number entered'}
            >
              {number || ' '}
            </Text>
            <Pressable
              onPress={() => setNumber((n) => n.slice(0, -1))}
              onLongPress={() => setNumber('')}
              hitSlop={10}
              disabled={number.length === 0}
              accessibilityRole="button"
              accessibilityLabel="Delete last digit"
              style={[styles.backspace, number.length === 0 && styles.off]}
            >
              <Delete size={22} color={palette.slate700} />
            </Pressable>
          </View>

          <View style={styles.grid}>
            {KEYPAD_KEYS.map((key) => (
              <Pressable
                key={key}
                onPress={() => press(key)}
                accessibilityRole="button"
                accessibilityLabel={key === '*' ? 'star' : key === '#' ? 'pound' : `digit ${key}`}
                style={({ pressed }) => [styles.key, pressed && styles.keyPressed]}
              >
                <Text style={styles.keyText}>{key}</Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={call}
            disabled={!canCall}
            accessibilityRole="button"
            accessibilityLabel="Call this number"
            accessibilityState={{ disabled: !canCall }}
            style={[styles.call, !canCall && styles.off]}
          >
            <PhoneCall size={20} color="#ffffff" />
            <Text style={styles.callText}>Call</Text>
          </Pressable>
        </View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(15,23,42,0.45)' },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    paddingBottom: 24,
    gap: 12,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: palette.slate900, fontSize: 17, lineHeight: 22, fontWeight: '700' },
  displayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: palette.slate50,
    borderWidth: 1,
    borderColor: colors.border,
  },
  display: {
    flex: 1,
    fontFamily: MONO,
    color: palette.slate900,
    fontSize: 26,
    lineHeight: 34,
    fontWeight: '600',
    letterSpacing: 1,
  },
  backspace: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  key: {
    width: '31%',
    minHeight: touchTarget + 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: palette.slate100,
  },
  keyPressed: { backgroundColor: palette.slate200 },
  keyText: { color: palette.slate900, fontSize: 24, lineHeight: 30, fontWeight: '600' },
  call: {
    minHeight: touchTarget + 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    backgroundColor: palette.green700,
  },
  callText: { color: '#ffffff', fontSize: 17, lineHeight: 22, fontWeight: '700' },
  off: { opacity: 0.4 },
});
