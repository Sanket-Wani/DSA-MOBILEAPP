import { History } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { cardStyle } from '../cardStyle';
import { palette } from '../palette';
import type { CallLog, LeadContact } from '../types';

import { CountPill } from './CountPill';
import { LeadAvatar } from './LeadAvatar';
import { CallLogCard } from './CallLogCard';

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
            <CallLogCard key={log.id} log={log} />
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
});
