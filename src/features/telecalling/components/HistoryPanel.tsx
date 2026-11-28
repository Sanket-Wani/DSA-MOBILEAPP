import { Clock, History } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { cardStyle } from '../cardStyle';
import { MONO } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import type { CallLog, LeadContact } from '../types';

import { CountPill } from './CountPill';
import { LeadAvatar } from './LeadAvatar';

export interface HistoryPanelProps {
  contact: LeadContact | null;
  logs: CallLog[];
}

/** "Calling History & Logs": the idle hint, or the selected lead's header and call logs. */
export function HistoryPanel({ contact, logs }: HistoryPanelProps) {
  if (!contact) {
    return (
      <View style={[styles.panel, styles.idle]}>
        <View
          style={styles.idleIcon}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <History size={32} color={palette.slate400} />
        </View>
        <Text style={styles.idleTitle} accessibilityRole="header">
          Calling History &amp; Logs
        </Text>
        <Text style={styles.idleText}>
          Click on any lead in the queue to view its call history. Press the green{' '}
          <Text style={styles.idleStrong}>Call</Text> button to start a call.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.leadRow}>
        <LeadAvatar
          name={contact.name}
          size={40}
          background={palette.indigoBg}
          color={palette.indigoText}
          fontSize={14}
        />
        <View style={styles.leadText}>
          <Text style={styles.leadName} numberOfLines={1}>
            {contact.name}
          </Text>
        </View>
        <CountPill label={`${logs.length} ${logs.length === 1 ? 'call' : 'calls'}`} />
      </View>

      <Text style={styles.sectionLabel} accessibilityRole="header">
        CALLING HISTORY &amp; LOGS
      </Text>

      {logs.length === 0 ? (
        <Text style={styles.noCalls}>No calls made to this lead yet.</Text>
      ) : (
        <View style={styles.logs}>
          {logs.map((log) => (
            <View key={log.id} style={styles.logCard}>
              <View style={styles.logTop}>
                <Text style={styles.logTime}>{log.timestamp}</Text>
                <View style={styles.logDuration}>
                  <Clock size={12} color={palette.slate700} />
                  <Text style={styles.logDurationText}>{formatDuration(log.duration)}</Text>
                </View>
              </View>
              <View style={styles.dispositionWrap}>
                <View style={styles.disposition}>
                  <Text style={styles.dispositionText}>{log.disposition}</Text>
                </View>
              </View>
              {log.notes ? <Text style={styles.notes}>{log.notes}</Text> : null}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { ...cardStyle.surface, padding: 16 },
  idle: { minHeight: 260, alignItems: 'center', justifyContent: 'center' },
  idleIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: palette.slate100,
    borderWidth: 1,
    borderColor: palette.slate200,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  idleTitle: {
    color: palette.slate600,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
    marginBottom: 6,
    textAlign: 'center',
  },
  idleText: {
    color: palette.slate400,
    fontSize: 13,
    lineHeight: 20,
    maxWidth: 300,
    textAlign: 'center',
  },
  // Nested inside the 13 dp sentence; the shared Text resets the size, so repeat it.
  idleStrong: { color: palette.green600, fontSize: 13, lineHeight: 20, fontWeight: '700' },
  leadRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  leadText: { flex: 1, minWidth: 0 },
  leadName: { color: palette.slate900, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  sectionLabel: {
    color: palette.slate600,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  noCalls: {
    color: palette.slate400,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingVertical: 40,
    paddingHorizontal: 16,
  },
  logs: { gap: 10 },
  logCard: {
    borderWidth: 1,
    borderColor: palette.slate200,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: palette.slate50,
  },
  logTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  logTime: { flexShrink: 1, color: palette.slate500, fontSize: 12, lineHeight: 16 },
  logDuration: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  logDurationText: {
    color: palette.slate700,
    fontFamily: MONO,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
  },
  dispositionWrap: { marginTop: 6, flexDirection: 'row' },
  disposition: {
    backgroundColor: palette.blueBg,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  dispositionText: { color: palette.blueText, fontSize: 11, lineHeight: 15, fontWeight: '700' },
  notes: { marginTop: 8, color: palette.slate700, fontSize: 13, lineHeight: 19 },
});
