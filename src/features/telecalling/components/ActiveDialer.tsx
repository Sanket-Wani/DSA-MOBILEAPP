import { Disc, Grid3x3, Mic, MicOff, PhoneOff, Volume2, VolumeX } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { useReducedMotion } from '@/lib/useReducedMotion';

import type { ToggleKey } from '../callState';
import { hitSlopFor, MONO } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import { CALL_STATUS_LABEL, DISPOSITIONS, type ActiveCallState } from '../types';

import { Keypad } from './Keypad';
import { LeadAvatar } from './LeadAvatar';
import { PulseRing } from './PulseRing';
import { Waveform } from './Waveform';

export interface ActiveDialerProps {
  /** When set, tapping the card's header reopens the full-screen call view. */
  onExpand?: () => void;
  call: ActiveCallState;
  onToggle: (key: ToggleKey) => void;
  onDisposition: (value: string) => void;
  onKey: (key: string) => void;
  onEnd: () => void;
}

const TOGGLE_SIZE = 40;

/** Blinking red dot shown while recording (the web's blinkRec). */
function RecordDot({ reducedMotion }: { reducedMotion: boolean }) {
  const [opacity] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.25, duration: 500, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.recDot, { opacity }]}
    />
  );
}

/** Makes the card header tappable (to reopen the call screen) when `onExpand` is given. */
function Expandable({ onExpand, children }: { onExpand?: () => void; children: ReactNode }) {
  if (!onExpand) return <>{children}</>;
  return (
    <Pressable
      onPress={onExpand}
      accessibilityRole="button"
      accessibilityLabel="Open call screen"
      accessibilityHint="Shows the full-screen call view"
    >
      {children}
    </Pressable>
  );
}

/**
 * The dark call card shown only while a call is active. All controls are simulated (the web
 * screen places no real call): they change appearance and state, nothing else.
 */
export function ActiveDialer({
  call,
  onToggle,
  onDisposition,
  onKey,
  onEnd,
  onExpand,
}: ActiveDialerProps) {
  const reducedMotion = useReducedMotion();
  const connected = call.status === 'connected';
  const statusColor = connected
    ? palette.emerald400
    : call.status === 'ended'
      ? palette.slate400
      : palette.amber400;
  const dotColor = connected
    ? palette.emerald500
    : call.status === 'ended'
      ? palette.slate400
      : palette.amber500;

  const toggles: {
    key: ToggleKey;
    label: string;
    on: boolean;
    icon: typeof Mic;
    colors: { fg: string; bg: string; border: string };
  }[] = [
    {
      key: 'isSpeaker',
      label: 'Speaker',
      on: call.isSpeaker,
      icon: call.isSpeaker ? Volume2 : VolumeX,
      colors: palette.speakerOn,
    },
    {
      key: 'isMuted',
      label: 'Mute',
      on: call.isMuted,
      icon: call.isMuted ? MicOff : Mic,
      colors: palette.muteOn,
    },
    {
      key: 'isRecording',
      label: 'Record',
      on: call.isRecording,
      icon: Disc,
      colors: palette.recordOn,
    },
    {
      key: 'showKeypad',
      label: 'Keypad',
      on: call.showKeypad,
      icon: Grid3x3,
      colors: palette.keypadOn,
    },
  ];

  return (
    <View
      style={[styles.card, call.showKeypad && styles.cardWithKeypad]}
      accessibilityLabel={`Call with ${call.name}`}
    >
      {/* Row 1: avatar, name and phone, status and timer */}
      <Expandable onExpand={onExpand}>
        <View style={styles.topRow}>
          <View style={styles.avatarWrap}>
            {connected && !reducedMotion ? <PulseRing size={44} /> : null}
            <LeadAvatar
              name={call.name}
              size={44}
              background={palette.slate800}
              color={palette.emerald400}
              fontSize={16}
              fontWeight="800"
              borderColor={palette.emerald500}
            />
          </View>
          <View style={styles.identity}>
            <Text style={styles.name} numberOfLines={1}>
              {call.name}
            </Text>
          </View>
          <View style={styles.statusBlock}>
            <View style={styles.statusRow} accessibilityLiveRegion="polite">
              {call.isRecording ? <RecordDot reducedMotion={reducedMotion} /> : null}
              <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={[
                  styles.statusDot,
                  { backgroundColor: dotColor, boxShadow: `0 0 8px ${dotColor}` },
                ]}
              />
              <Text style={[styles.status, { color: statusColor }]}>
                {CALL_STATUS_LABEL[call.status]}
              </Text>
            </View>
            <Text
              style={styles.timer}
              accessibilityLabel={`Call time ${formatDuration(call.duration)}`}
            >
              {formatDuration(call.duration)}
            </Text>
          </View>
        </View>
      </Expandable>

      {/* Row 2: waveform */}
      <Waveform status={call.status} muted={call.isMuted} reducedMotion={reducedMotion} />

      {/* Row 3: disposition chips (single select) */}
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel="Call outcome">
        {DISPOSITIONS.map((disposition) => {
          const selected = call.disposition === disposition;
          return (
            <Pressable
              key={disposition}
              onPress={() => onDisposition(disposition)}
              hitSlop={hitSlopFor(70, 28)}
              accessibilityRole="radio"
              accessibilityLabel={disposition}
              accessibilityState={{ checked: selected }}
              style={[styles.chip, selected ? styles.chipSelected : styles.chipIdle]}
            >
              <Text
                style={[
                  styles.chipText,
                  {
                    color: selected ? '#ffffff' : palette.slate300,
                    fontWeight: selected ? '700' : '500',
                  },
                ]}
              >
                {disposition}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Row 4: toggles and End Call */}
      <View style={styles.controls}>
        {toggles.map((toggle) => {
          const Icon = toggle.icon;
          return (
            <Pressable
              key={toggle.key}
              onPress={() => onToggle(toggle.key)}
              hitSlop={hitSlopFor(TOGGLE_SIZE, TOGGLE_SIZE)}
              accessibilityRole="switch"
              accessibilityLabel={toggle.label}
              accessibilityState={{ checked: toggle.on }}
              style={[
                styles.toggle,
                toggle.on
                  ? { backgroundColor: toggle.colors.bg, borderColor: toggle.colors.border }
                  : { backgroundColor: palette.slate800, borderColor: palette.slate700 },
              ]}
            >
              <Icon size={16} color={toggle.on ? toggle.colors.fg : palette.slate400} />
            </Pressable>
          );
        })}
        <View style={styles.spacer} />
        <Pressable
          onPress={onEnd}
          hitSlop={hitSlopFor(98, TOGGLE_SIZE)}
          accessibilityRole="button"
          accessibilityLabel="End Call"
          style={({ pressed }) => [styles.endCall, pressed && { opacity: 0.85 }]}
        >
          <PhoneOff size={16} color="#ffffff" />
          <Text style={styles.endCallText}>End Call</Text>
        </Pressable>
      </View>

      {call.showKeypad ? <Keypad input={call.keypadInput} onKey={onKey} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.slate900,
    borderWidth: 1,
    borderColor: palette.slate800,
    borderRadius: 14,
    padding: 16,
    gap: 12,
    overflow: 'hidden',
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.4,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
  },
  cardWithKeypad: { minHeight: 330 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatarWrap: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  identity: { flex: 1, minWidth: 0 },
  name: { color: '#ffffff', fontSize: 15, lineHeight: 20, fontWeight: '700' },
  statusBlock: { alignItems: 'flex-end' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  recDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.red500 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  status: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  timer: {
    color: palette.slate300,
    fontFamily: MONO,
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '600',
    marginTop: 2,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, borderWidth: 1 },
  chipIdle: { backgroundColor: palette.slate800, borderColor: palette.slate700 },
  chipSelected: { backgroundColor: palette.sky600, borderColor: palette.sky400 },
  chipText: { fontSize: 11, lineHeight: 15 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  toggle: {
    width: TOGGLE_SIZE,
    height: TOGGLE_SIZE,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spacer: { flex: 1 },
  endCall: {
    height: TOGGLE_SIZE,
    paddingHorizontal: 14,
    borderRadius: 20,
    backgroundColor: palette.red600,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  endCallText: { color: '#ffffff', fontSize: 12, lineHeight: 16, fontWeight: '700' },
});
