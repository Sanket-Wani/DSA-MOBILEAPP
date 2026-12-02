import { Headphones } from 'lucide-react-native';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';
import { colors } from '@/design/tokens';

import { hitSlopFor } from '../layout';
import { palette } from '../palette';
import {
  playServerRecording,
  recorder as defaultRecorder,
  type DownloadFn,
  type Recorder,
} from '../recording';

export interface PlayRecordingButtonProps {
  /** The recording the server holds for this call log. */
  recordingId: string;
  /** Said to screen readers, e.g. "Play the recording of 02 Dec 2026, 12:05 PM". */
  label: string;
  recorder?: Recorder;
  download?: DownloadFn;
}

/**
 * A small headphones icon on a call log that has a recording: fetches the audio from the server and plays it
 * in the phone's own player. Drawn only where the recorder exists (an Android development build), so nothing
 * else on the screen changes.
 */
export function PlayRecordingButton({
  recordingId,
  label,
  recorder = defaultRecorder,
  download,
}: PlayRecordingButtonProps) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  if (recorder.mode !== 'native') return null;

  const play = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(null);
    const result = await playServerRecording(recorder, recordingId, download);
    setBusy(false);
    if (!result.ok) setFailed(result.message);
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => void play()}
        hitSlop={hitSlopFor(32, 32)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ busy }}
        style={({ pressed }) => [styles.button, pressed && { backgroundColor: palette.slate200 }]}
      >
        {busy ? (
          <ActivityIndicator size="small" color={palette.slate700} />
        ) : (
          <Headphones size={14} color={palette.slate700} />
        )}
      </Pressable>
      {failed ? (
        <Text style={styles.failed} accessibilityRole="alert">
          {failed}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'flex-end' },
  button: {
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.slate100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
  },
  failed: { marginTop: 4, color: palette.red600, fontSize: 11, lineHeight: 15, maxWidth: 220 },
});
