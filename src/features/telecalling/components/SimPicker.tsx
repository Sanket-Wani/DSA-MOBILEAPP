import { CardSim } from 'lucide-react-native';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { colors } from '@/design/tokens';
import { touchTarget } from '@/design/theme';

import type { DialerSim } from '../dialer';
import { palette } from '../palette';

export interface SimPickerProps {
  sims: DialerSim[] | null;
  onChoose: (simId: string) => void;
  onCancel: () => void;
}

/** "Call with which SIM?" bottom sheet, shown on phones with more than one SIM. */
export function SimPicker({ sims, onChoose, onCancel }: SimPickerProps) {
  return (
    <Modal
      visible={sims !== null}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onCancel}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onCancel}
        accessibilityLabel="Close SIM selection"
        accessibilityRole="button"
      >
        {/* A plain View stops taps on the sheet from reaching the backdrop. */}
        <View style={styles.sheet} onStartShouldSetResponder={() => true}>
          <Text style={styles.title} accessibilityRole="header">
            Call with which SIM?
          </Text>
          {(sims ?? []).map((sim) => (
            <Pressable
              key={sim.id}
              onPress={() => onChoose(sim.id)}
              accessibilityRole="button"
              accessibilityLabel={`${sim.label}, SIM ${sim.slot}`}
              style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
            >
              <View style={styles.iconTile}>
                <CardSim size={22} color={palette.green700} />
              </View>
              <View style={styles.optionText}>
                <Text style={styles.label} numberOfLines={1}>
                  {sim.label}
                </Text>
                <Text style={styles.slot}>SIM {sim.slot}</Text>
              </View>
            </Pressable>
          ))}
          <Pressable
            onPress={onCancel}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
            style={styles.cancel}
          >
            <Text style={styles.cancelText}>Cancel</Text>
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
    gap: 10,
  },
  title: { color: palette.slate900, fontSize: 17, lineHeight: 22, fontWeight: '700' },
  option: {
    minHeight: touchTarget + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  optionPressed: { backgroundColor: palette.green50, borderColor: palette.greenBorder },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.greenDot,
  },
  optionText: { flex: 1, minWidth: 0 },
  label: { color: palette.slate900, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  slot: { color: palette.slate500, fontSize: 12, lineHeight: 16 },
  cancel: { minHeight: touchTarget, alignItems: 'center', justifyContent: 'center' },
  cancelText: { color: palette.slate600, fontSize: 15, lineHeight: 20, fontWeight: '600' },
});
