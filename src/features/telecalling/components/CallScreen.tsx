import { StatusBar } from 'expo-status-bar';
import {
  ArrowLeft,
  Disc,
  Grid3x3,
  History,
  Mic,
  MicOff,
  PhoneOff,
  Volume2,
  VolumeX,
} from 'lucide-react-native';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, ModalSafeArea, Text } from '@/design/components';
import { useReducedMotion } from '@/lib/useReducedMotion';

import type { ToggleKey } from '../callState';
import { hitSlopFor, MONO } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import {
  CALL_STATUS_LABEL,
  DISPOSITIONS,
  type ActiveCallState,
  type CallLog,
  type LeadContact,
} from '../types';

import { HistoryPanel } from './HistoryPanel';
import { Keypad } from './Keypad';
import { LeadAvatar } from './LeadAvatar';
import { PulseRing } from './PulseRing';
import { Waveform } from './Waveform';

const GREEN = '#22c55e';
const SURFACE = 'rgba(255,255,255,0.05)';
const SURFACE_STRONG = 'rgba(255,255,255,0.08)';
const BORDER = 'rgba(255,255,255,0.12)';
const MUTED_TEXT = '#9aa4b2';

export interface CallScreenProps {
  visible: boolean;
  call: ActiveCallState;
  /** The lead on the call, for the history sheet. */
  contact: LeadContact | null;
  logs: CallLog[];
  /** Back arrow and the Android back button: hide this view, the call keeps running. */
  onMinimize: () => void;
  onToggle: (key: ToggleKey) => void;
  onDisposition: (value: string) => void;
  onKey: (key: string) => void;
  onEnd: () => void;
}

/**
 * Full-screen call view shown when a call starts. Same simulated call as the in-page dialer card
 * (same state, same controls); only the presentation differs: dark gradient, large avatar and
 * name, status pill with the timer, quick outcome, four toggles and a wide End Call button.
 */
export function CallScreen({
  visible,
  call,
  contact,
  logs,
  onMinimize,
  onToggle,
  onDisposition,
  onKey,
  onEnd,
}: CallScreenProps) {
  const reducedMotion = useReducedMotion();
  const [showHistory, setShowHistory] = useState(false);

  const connected = call.status === 'connected';
  const statusColor = connected
    ? GREEN
    : call.status === 'ended'
      ? palette.slate400
      : palette.amber400;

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
    <Modal
      visible={visible}
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => (showHistory ? setShowHistory(false) : onMinimize())}
    >
      <ModalSafeArea>
        {(insets) => (
          <View style={styles.root} accessibilityViewIsModal>
            <StatusBar style="light" />

            {/* Top bar: back, status pill with timer, history */}
            <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
              <Pressable
                onPress={onMinimize}
                hitSlop={hitSlopFor(40, 40)}
                accessibilityRole="button"
                accessibilityLabel="Back to queue"
                accessibilityHint="The call keeps running"
                style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
              >
                <ArrowLeft size={18} color="#e5e7eb" />
              </Pressable>

              <View style={styles.pill}>
                {call.isRecording ? (
                  <View
                    accessibilityElementsHidden
                    importantForAccessibility="no-hide-descendants"
                    style={styles.recDot}
                  />
                ) : null}
                <View
                  accessibilityElementsHidden
                  importantForAccessibility="no-hide-descendants"
                  style={[styles.statusDot, { backgroundColor: statusColor }]}
                />
                <Text
                  style={[styles.status, { color: statusColor }]}
                  accessibilityLiveRegion="polite"
                >
                  {CALL_STATUS_LABEL[call.status]}
                </Text>
                <Text style={styles.dot} accessibilityElementsHidden>
                  ·
                </Text>
                <Text
                  style={styles.timer}
                  accessibilityLabel={`Call time ${formatDuration(call.duration)}`}
                >
                  {formatDuration(call.duration)}
                </Text>
              </View>

              <Pressable
                onPress={() => setShowHistory(true)}
                hitSlop={hitSlopFor(40, 40)}
                accessibilityRole="button"
                accessibilityLabel="Call history"
                style={({ pressed }) => [styles.circle, pressed && styles.pressed]}
              >
                <History size={18} color="#e5e7eb" />
              </Pressable>
            </View>

            {/* Who is on the call */}
            <View style={styles.center}>
              <View style={styles.avatarWrap}>
                {connected && !reducedMotion ? <PulseRing size={104} maxScale={1.35} /> : null}
                <LeadAvatar
                  name={call.name}
                  size={104}
                  background="rgba(34,197,94,0.08)"
                  color={GREEN}
                  fontSize={34}
                  borderColor={GREEN}
                />
              </View>
              <Text style={styles.name} numberOfLines={2} accessibilityRole="header">
                {call.name}
              </Text>
              <View style={styles.wave}>
                <Waveform
                  status={call.status}
                  muted={call.isMuted}
                  reducedMotion={reducedMotion}
                  count={13}
                  barWidth={4}
                  gap={8}
                  maxHeight={36}
                />
              </View>
            </View>

            {/* Outcome (or keypad), toggles, End Call */}
            <View style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}>
              {call.showKeypad ? (
                <Keypad variant="panel" input={call.keypadInput} onKey={onKey} />
              ) : (
                <View style={styles.outcome}>
                  <Text style={styles.outcomeTitle}>Quick Call Outcome</Text>
                  <View
                    style={styles.chips}
                    accessibilityRole="radiogroup"
                    accessibilityLabel="Call outcome"
                  >
                    {DISPOSITIONS.map((disposition) => {
                      const selected = call.disposition === disposition;
                      return (
                        <Pressable
                          key={disposition}
                          onPress={() => onDisposition(disposition)}
                          accessibilityRole="radio"
                          accessibilityLabel={disposition}
                          accessibilityState={{ checked: selected }}
                          style={({ pressed }) => [
                            styles.chip,
                            selected && styles.chipSelected,
                            pressed && styles.pressed,
                          ]}
                        >
                          <Text
                            style={[
                              styles.chipText,
                              {
                                fontWeight: selected ? '700' : '500',
                                color: selected ? '#ffffff' : '#e5e7eb',
                              },
                            ]}
                          >
                            {disposition}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              <View style={styles.actions}>
                {toggles.map((toggle) => {
                  const Icon = toggle.icon;
                  const color = toggle.on ? toggle.colors.fg : '#e5e7eb';
                  return (
                    <Pressable
                      key={toggle.key}
                      onPress={() => onToggle(toggle.key)}
                      accessibilityRole="switch"
                      accessibilityLabel={toggle.label}
                      accessibilityState={{ checked: toggle.on }}
                      style={({ pressed }) => [
                        styles.action,
                        toggle.on
                          ? { backgroundColor: toggle.colors.bg, borderColor: toggle.colors.border }
                          : { backgroundColor: SURFACE, borderColor: BORDER },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Icon size={18} color={color} />
                      <Text style={[styles.actionLabel, { color }]}>{toggle.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                onPress={onEnd}
                accessibilityRole="button"
                accessibilityLabel="End Call"
                style={({ pressed }) => [styles.endCall, pressed && styles.pressed]}
              >
                <PhoneOff size={20} color="#ffffff" />
                <Text style={styles.endCallText}>End Call</Text>
              </Pressable>
            </View>

            {/* Call history for this lead, over the call view */}
            {showHistory ? (
              <View style={styles.historyLayer}>
                <Pressable
                  style={styles.backdrop}
                  onPress={() => setShowHistory(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close call history"
                />
                <View
                  testID="call-history-sheet"
                  style={[styles.historySheet, { paddingBottom: insets.bottom + 16 }]}
                >
                  <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.historyBody}
                  >
                    <HistoryPanel contact={contact} logs={logs} />
                  </ScrollView>
                  <Button title="Close" variant="secondary" onPress={() => setShowHistory(false)} />
                </View>
              </View>
            ) : null}
          </View>
        )}
      </ModalSafeArea>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#05070d',
    // Dark navy fading to near-black, as in the design (drawn natively, no extra package).
    backgroundImage: 'linear-gradient(to bottom, #0c2a52, #08111f 45%, #05070d)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  circle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: SURFACE_STRONG,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 36,
    borderRadius: 18,
    backgroundColor: SURFACE_STRONG,
    borderWidth: 1,
    borderColor: BORDER,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  recDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: palette.red500 },
  status: { fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 0.6 },
  dot: { color: MUTED_TEXT, fontSize: 13, lineHeight: 16 },
  timer: {
    color: '#ffffff',
    fontFamily: MONO,
    fontSize: 13,
    lineHeight: 16,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    gap: 8,
  },
  avatarWrap: {
    width: 104,
    height: 104,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  name: {
    color: '#ffffff',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    textAlign: 'center',
  },
  wave: { marginTop: 16 },
  bottom: { paddingHorizontal: 16, gap: 12 },
  outcome: {
    backgroundColor: SURFACE,
    borderWidth: 1,
    borderColor: BORDER,
    borderRadius: 16,
    padding: 12,
    gap: 8,
  },
  outcomeTitle: { color: MUTED_TEXT, fontSize: 12, lineHeight: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: SURFACE_STRONG,
    borderWidth: 1,
    borderColor: BORDER,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: { backgroundColor: palette.sky600, borderColor: palette.sky400 },
  chipText: { fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1,
    minHeight: 64,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  actionLabel: { fontSize: 11, lineHeight: 14, fontWeight: '700' },
  endCall: {
    height: 56,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#dc2626',
    backgroundImage: 'linear-gradient(to bottom, #e11d2e, #b91c1c)',
    boxShadow: '0 8px 24px rgba(220, 38, 38, 0.45)',
  },
  endCallText: { color: '#ffffff', fontSize: 16, lineHeight: 22, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  historyLayer: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.6)' },
  historySheet: {
    maxHeight: '75%',
    backgroundColor: '#0f1623',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 16,
    gap: 12,
  },
  historyBody: { paddingBottom: 4 },
});
