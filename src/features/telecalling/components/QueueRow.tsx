import { Check, Phone, PhoneOff } from 'lucide-react-native';
import { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { cardStyle } from '../cardStyle';
import { CARD_GAP, hitSlopFor, ROW_HEIGHT } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import type { CallLog, LeadContact } from '../types';

import { LeadAvatar } from './LeadAvatar';
import { LeadDetail } from './LeadDetail';

export interface QueueRowProps {
  contact: LeadContact;
  isSelected: boolean;
  isInCall: boolean;
  /** Every call logged for this lead, newest first. */
  logs: CallLog[];
  /** Reports the height of the opened details, so the list can place the rows after it. */
  onDetailHeight?: (height: number) => void;
  onSelect: (id: string) => void;
  onCall: (id: string) => void;
  onEnd: () => void;
}

/**
 * One lead as a card: avatar tile, name and call status, and the Call button. The phone number is
 * deliberately not shown anywhere. Tapping the card shows the lead's call history.
 */
function QueueRowBase({
  contact,
  isSelected,
  isInCall,
  logs,
  onDetailHeight,
  onSelect,
  onCall,
  onEnd,
}: QueueRowProps) {
  const last = logs[0];
  const isCompleted = contact.status === 'completed';
  const duration = formatDuration(contact.callDuration ?? 0);

  const tileBg = isInCall ? palette.greenDot : isCompleted ? palette.indigoBg : palette.slate100;
  const tileFg = isInCall ? palette.green700 : isCompleted ? palette.indigoText : palette.slate600;

  const status = isInCall ? 'in call' : isCompleted ? `called ${duration}` : 'not called yet';
  const selectLabel = `${contact.name}, ${status}`;

  return (
    <View style={styles.slot}>
      <View
        style={[
          cardStyle.surface,
          styles.card,
          isInCall && { backgroundColor: palette.green50, borderColor: palette.greenBorder },
        ]}
      >
        <Pressable
          onPress={() => onSelect(contact.id)}
          accessibilityRole="button"
          accessibilityLabel={selectLabel}
          accessibilityHint="Shows the call history for this lead"
          accessibilityState={{ selected: isSelected }}
          style={styles.selectArea}
        >
          <LeadAvatar
            name={contact.name}
            size={48}
            radius={12}
            background={tileBg}
            color={tileFg}
            fontSize={16}
          />
          <View style={styles.text}>
            <Text style={styles.name} numberOfLines={1}>
              {contact.name}
            </Text>
            {isInCall ? (
              <Text style={[styles.status, { color: palette.green600 }]}>On call</Text>
            ) : isCompleted ? (
              <View style={styles.called}>
                <Check size={12} color={palette.emerald600} />
                <Text style={[styles.status, { color: palette.emerald600 }]}>
                  Called • {duration}
                </Text>
              </View>
            ) : (
              <Text style={[styles.status, { color: palette.slate400 }]}>Not called yet</Text>
            )}
            {/* The latest call, right under the name: its outcome and when. */}
            {last ? (
              <Text style={styles.lastCall} numberOfLines={1}>
                {last.disposition} · {last.timestamp}
                {logs.length > 1 ? ` · ${logs.length} calls` : ''}
              </Text>
            ) : null}
          </View>
        </Pressable>

        {isInCall ? (
          <Pressable
            onPress={onEnd}
            hitSlop={hitSlopFor(84, 36)}
            accessibilityRole="button"
            accessibilityLabel={`End call with ${contact.name}`}
            style={({ pressed }) => [
              styles.callButton,
              { backgroundColor: palette.red600 },
              pressed && styles.pressed,
            ]}
          >
            <PhoneOff size={14} color="#ffffff" />
            <Text style={styles.callText}>In Call</Text>
          </Pressable>
        ) : (
          <Pressable
            onPress={() => onCall(contact.id)}
            hitSlop={hitSlopFor(76, 36)}
            accessibilityRole="button"
            accessibilityLabel={`Call ${contact.name}`}
            style={({ pressed }) => [
              styles.callButton,
              { backgroundColor: pressed ? palette.green700 : palette.green600 },
            ]}
          >
            <Phone size={14} color="#ffffff" />
            <Text style={styles.callText}>Call</Text>
          </Pressable>
        )}

        {isSelected ? <View pointerEvents="none" style={styles.selectedOutline} /> : null}
      </View>

      {/* Opened: all of this lead's logs, attached under it. */}
      {isSelected ? (
        <View onLayout={(e) => onDetailHeight?.(e.nativeEvent.layout.height)}>
          <LeadDetail contact={contact} logs={logs} />
        </View>
      ) : null}
    </View>
  );
}

export const QueueRow = memo(QueueRowBase);

const styles = StyleSheet.create({
  // Fixed-height slot (card + gap) so the list can be windowed.
  slot: { paddingBottom: CARD_GAP },
  card: {
    height: ROW_HEIGHT - CARD_GAP,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
    paddingRight: 12,
  },
  selectArea: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, minWidth: 0 },
  text: { flex: 1, minWidth: 0 },
  name: { color: palette.slate900, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  called: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  status: { fontSize: 12, lineHeight: 16, marginTop: 2 },
  lastCall: { color: palette.slate500, fontSize: 11, lineHeight: 15, marginTop: 1 },
  callButton: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  callText: { color: '#ffffff', fontSize: 13, lineHeight: 18, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  selectedOutline: {
    ...StyleSheet.absoluteFill,
    borderWidth: 2,
    borderColor: palette.sky400,
    borderRadius: 16,
  },
});
