import { ArrowLeft, PhoneOutgoing, Play, Share2 } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button, ModalSafeArea, Text } from '@/design/components';
import { colors } from '@/design/tokens';

import { cardStyle } from '../cardStyle';
import { hitSlopFor } from '../layout';
import { palette } from '../palette';
import { collectAndUpload, type Recorder, type RecordingItem } from '../recording';
import { formatDuration } from '../time';

import { Banner } from './Banner';
import { CountPill } from './CountPill';
import { LeadAvatar } from './LeadAvatar';

const WHEN = new Intl.DateTimeFormat('en-IN', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** "02:05", or "Unknown length" for a file whose length could not be read. */
export const lengthText = (item: RecordingItem): string =>
  item.durationSec === null ? 'Unknown length' : formatDuration(Math.round(item.durationSec));

export interface RecordingsSheetProps {
  visible: boolean;
  recorder: Recorder;
  onClose: () => void;
}

/**
 * The calls the recorder has saved, newest first, as the same soft cards as the queue. It first asks the
 * recorder to collect anything it still holds, so a call that just ended is here. Each row can be played in
 * the phone's own player or shared. Only calls placed from Telecalling are here, each under the lead's name
 * exactly as Telecalling had it when the call was placed; no other recording is kept or listed, and no phone
 * number is shown or known here. A recording is never deleted from this screen.
 */
export function RecordingsSheet({ visible, recorder, onClose }: RecordingsSheetProps) {
  const [items, setItems] = useState<RecordingItem[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Bumped to read the list again (Refresh); each bump runs the effect below once.
  const [tick, setTick] = useState(0);
  const reload = () => setTick((n) => n + 1);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    // Pick up what the recorder holds and send what the server lacks, so a call that just ended is here and
    // uploaded; if that fails, what was saved earlier is still listed.
    collectAndUpload(recorder)
      .then(() => recorder.listRecordings())
      .then((list) => {
        if (!alive) return;
        setNotice(null);
        setItems(list);
      })
      .catch(() => {
        if (!alive) return;
        setItems([]);
        setNotice('The recordings could not be read.');
      });
    return () => {
      alive = false;
    };
  }, [visible, recorder, tick]);

  const act = (ok: boolean, failure: string) => setNotice(ok ? null : failure);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ModalSafeArea>
        {(insets) => (
          <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
            <View style={styles.bar}>
              <Pressable
                onPress={onClose}
                hitSlop={hitSlopFor(40, 40)}
                accessibilityRole="button"
                accessibilityLabel="Back to Telecalling"
                style={styles.back}
              >
                <ArrowLeft size={20} color={colors.textPrimary} />
              </Pressable>
              <Text style={styles.title} accessibilityRole="header">
                Call Recordings
              </Text>
              {items ? (
                <CountPill
                  label={String(items.length)}
                  accessibilityLabel={`${items.length} recordings`}
                />
              ) : null}
            </View>

            <ScrollView contentContainerStyle={styles.list}>
              {notice ? <Banner tone="error" message={notice} /> : null}
              {items === null ? (
                <Text style={styles.muted}>Loading recordings…</Text>
              ) : items.length === 0 ? (
                <View style={[cardStyle.surface, styles.empty]}>
                  <Text style={styles.name}>No recordings yet</Text>
                  <Text style={styles.muted}>
                    Calls you place from Telecalling are recorded automatically once recording is
                    set up on this phone, and appear here a few seconds after the call ends.
                  </Text>
                </View>
              ) : (
                items.map((item) => {
                  const name = item.leadName ?? 'Telecalling call';
                  return (
                    <View key={item.name} style={[cardStyle.surface, styles.row]}>
                      <View style={styles.rowTop}>
                        <LeadAvatar
                          name={name}
                          size={44}
                          radius={12}
                          background={palette.indigoBg}
                          color={palette.indigoText}
                          fontSize={15}
                        />
                        <View style={styles.text}>
                          <Text style={styles.name} numberOfLines={1}>
                            {name}
                          </Text>
                          <View style={styles.meta}>
                            <PhoneOutgoing size={12} color={palette.slate500} />
                            <Text style={styles.muted}>Outgoing · {lengthText(item)}</Text>
                          </View>
                          <Text style={styles.muted}>
                            {WHEN.format(new Date(item.startedAtMs))}
                          </Text>
                          <Text style={item.uploaded ? styles.sent : styles.muted}>
                            {item.uploaded ? 'Saved on the server' : 'Waiting to upload'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.actions}>
                        <ActionButton
                          label="Play"
                          icon={Play}
                          onPress={() =>
                            act(
                              recorder.openRecording(item.name),
                              'The recording could not be opened.',
                            )
                          }
                        />
                        <ActionButton
                          label="Share"
                          icon={Share2}
                          onPress={() =>
                            act(
                              recorder.shareRecording(item.name),
                              'The recording could not be shared.',
                            )
                          }
                        />
                      </View>
                    </View>
                  );
                })
              )}
              <Button title="Refresh" variant="secondary" onPress={reload} />
            </ScrollView>
          </View>
        )}
      </ModalSafeArea>
    </Modal>
  );
}

function ActionButton({
  label,
  icon: Icon,
  onPress,
  color = colors.textPrimary,
}: {
  label: string;
  icon: typeof Play;
  onPress: () => void;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.action,
        pressed && { backgroundColor: colors.actionSecondaryHover },
      ]}
    >
      <Icon size={16} color={color} />
      <Text style={[styles.actionText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  title: { color: palette.slate900, fontSize: 17, lineHeight: 22, fontWeight: '700' },
  list: { padding: 12, gap: 12 },
  empty: { padding: 16, gap: 6 },
  row: { padding: 12, gap: 10 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  text: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: palette.slate900, fontSize: 15, lineHeight: 20, fontWeight: '700' },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  muted: { color: palette.slate500, fontSize: 12, lineHeight: 16 },
  sent: { color: palette.green700, fontSize: 12, lineHeight: 16, fontWeight: '600' },
  actions: { flexDirection: 'row', gap: 8 },
  action: {
    flex: 1,
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.actionSecondary,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
  },
  actionText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
});
