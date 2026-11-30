import { Clock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { MONO } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import type { CallLog, LeadContact } from '../types';

export interface LeadDetailProps {
  contact: LeadContact;
  logs: CallLog[];
}

/**
 * The details attached under an opened lead: its call status and every call logged against it,
 * newest first (when, how long, the outcome and the notes taken).
 */
export function LeadDetail({ contact, logs }: LeadDetailProps) {
  const status =
    contact.status === 'in-call'
      ? 'On call'
      : contact.status === 'completed'
        ? `Called • ${formatDuration(contact.callDuration ?? 0)}`
        : 'Not called yet';
  return (
    <View style={styles.detail} accessibilityLabel={`Call history of ${contact.name}`}>
      <View style={styles.head}>
        <Text style={styles.label} accessibilityRole="header">
          CALLING HISTORY &amp; LOGS
        </Text>
        <Text style={styles.count}>{`${logs.length} ${logs.length === 1 ? 'call' : 'calls'}`}</Text>
      </View>
      <Text style={styles.status}>Status: {status}</Text>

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
  detail: {
    marginTop: -6,
    paddingTop: 14,
    paddingBottom: 12,
    paddingHorizontal: 12,
    gap: 8,
    backgroundColor: palette.slate50,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: palette.slate200,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
  },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: {
    color: palette.slate600,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  count: { color: palette.slate500, fontSize: 11, lineHeight: 15, fontWeight: '600' },
  status: { color: palette.slate700, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  noCalls: { color: palette.slate400, fontSize: 13, lineHeight: 18, paddingVertical: 8 },
  logs: { gap: 8 },
  logCard: {
    borderWidth: 1,
    borderColor: palette.slate200,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: '#ffffff',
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
  notes: { marginTop: 6, color: palette.slate700, fontSize: 13, lineHeight: 19 },
});
