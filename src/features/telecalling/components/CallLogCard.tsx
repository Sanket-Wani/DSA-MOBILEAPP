import { Clock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { MONO } from '../layout';
import { palette } from '../palette';
import { formatDuration } from '../time';
import type { CallLog } from '../types';

import { PlayRecordingButton } from './PlayRecordingButton';

export interface CallLogCardProps {
  log: CallLog;
  /** The smaller white card used under an opened lead in the queue; the call view sheet uses the larger one. */
  compact?: boolean;
}

/**
 * One call in a lead's history: when, how long, the headphones icon that plays the call (only when the server
 * has a recording of it), the outcome and the notes. The one card for every place a call log is listed.
 */
export function CallLogCard({ log, compact = false }: CallLogCardProps) {
  return (
    <View style={[styles.card, compact ? styles.cardCompact : styles.cardRoomy]}>
      <View style={styles.top}>
        <Text style={styles.time}>{log.timestamp}</Text>
        <View style={styles.right}>
          <View style={styles.duration}>
            <Clock size={12} color={palette.slate700} />
            <Text style={styles.durationText}>{formatDuration(log.duration)}</Text>
          </View>
          {log.recordingId ? (
            <PlayRecordingButton
              recordingId={log.recordingId}
              label={`Play the recording of ${log.timestamp}`}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.dispositionWrap}>
        <View style={styles.disposition}>
          <Text style={styles.dispositionText}>{log.disposition}</Text>
        </View>
      </View>
      {log.notes ? (
        <Text style={[styles.notes, { marginTop: compact ? 6 : 8 }]}>{log.notes}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: palette.slate200, borderRadius: 8 },
  cardCompact: { paddingVertical: 10, paddingHorizontal: 12, backgroundColor: '#ffffff' },
  cardRoomy: { paddingVertical: 12, paddingHorizontal: 14, backgroundColor: palette.slate50 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  time: { flexShrink: 1, color: palette.slate500, fontSize: 12, lineHeight: 16 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  duration: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  durationText: {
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
  notes: { color: palette.slate700, fontSize: 13, lineHeight: 19 },
});
