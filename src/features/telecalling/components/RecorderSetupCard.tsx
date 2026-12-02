import { Mic } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/design/components';

import { cardStyle } from '../cardStyle';
import { hitSlopFor } from '../layout';
import { palette } from '../palette';
import { judgeReadiness, type Recorder, type SetupStep } from '../recording';
import { useRecorderSetup } from '../recording/useRecorderSetup';

/** What each step tells the person, and the label of its main button. */
const COPY: Partial<Record<SetupStep, { title: string; body: string }>> = {
  NEEDS_PERMISSIONS: {
    title: 'Allow notifications',
    body: 'The six-digit pairing code is typed into a DSA notification, so DSA needs to show one.',
  },
  NEEDS_DEBUGGING_CHOICE: {
    title: 'What setup leaves switched on',
    body:
      'To record calls DSA needs Android’s USB debugging, and it stays on while DSA is installed. ' +
      'Wireless debugging is on only while DSA starts the recorder. Android shows a debugging ' +
      'notification while it is connected. Use company phones only: banking apps may refuse to open ' +
      'while debugging is on.',
  },
  NEEDS_KEEP_PAIRED_CHOICE: {
    title: 'Keep this phone paired?',
    body:
      'Android forgets the pairing after 7 days, and the recorder then cannot be started until you ' +
      'pair again. Keeping it paired switches that timeout off.',
  },
  NEEDS_DEVELOPER_OPTIONS: {
    title: 'Turn on Developer options',
    body: 'Settings → About phone → tap Build number seven times. Then come back here.',
  },
  NEEDS_PAIRING: {
    title: 'Pair this phone',
    body:
      'In Settings → Developer options turn on USB debugging and Wireless debugging, tap ' +
      '“Pair device with pairing code”, then pull down the notification shade and type the ' +
      'six-digit code into DSA’s notification.',
  },
  NEEDS_CONNECTION: {
    title: 'Turn Wireless debugging on',
    body: 'This phone is paired already. Turn Wireless debugging on (and stay on Wi-Fi) and DSA connects by itself.',
  },
  FINISHING: {
    title: 'Finishing setup',
    body: 'Granting the permission and starting the recorder. This takes a few seconds.',
  },
};

/**
 * Recorder setup and status for Telecalling (MOD-REC M1): the steps to get a phone ready, then the
 * recorder's own report and the switch. Shown only where the recorder can exist (an Android
 * development build on Android 12+); elsewhere nothing is drawn and Telecalling is unchanged.
 */
export function RecorderSetupCard({ recorder }: { recorder: Recorder }) {
  const s = useRecorderSetup(recorder);
  if (!s.native) return null;

  const copy = COPY[s.step];
  const ready = s.step === 'READY';
  const readiness = ready ? judgeReadiness(s.status) : null;

  return (
    <View style={[cardStyle.surface, styles.card]}>
      <View style={styles.head}>
        <View style={styles.icon}>
          <Mic
            size={18}
            color={readiness?.state === 'ready' ? palette.green700 : palette.slate500}
          />
        </View>
        <Text style={styles.title}>
          {ready ? 'Call recording' : (copy?.title ?? 'Checking the recorder…')}
        </Text>
      </View>

      {ready ? <Text style={styles.body}>{readiness?.text}</Text> : null}
      {!ready && copy ? <Text style={styles.body}>{copy.body}</Text> : null}
      {s.message ? (
        <Text style={styles.error} accessibilityRole="alert">
          {s.message}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {s.step === 'NEEDS_PERMISSIONS' ? (
          <Action label="Allow notifications" onPress={s.allowNotifications} disabled={s.busy} />
        ) : null}
        {s.step === 'NEEDS_DEBUGGING_CHOICE' ? (
          <Action
            label="I understand, continue"
            onPress={s.acknowledgeDebugging}
            disabled={s.busy}
          />
        ) : null}
        {s.step === 'NEEDS_KEEP_PAIRED_CHOICE' ? (
          <>
            <Action label="Keep it paired" onPress={() => s.keepPaired(true)} disabled={s.busy} />
            <Action
              label="No, pair again later"
              onPress={() => s.keepPaired(false)}
              disabled={s.busy}
              secondary
            />
          </>
        ) : null}
        {s.step === 'NEEDS_DEVELOPER_OPTIONS' ? (
          <Action label="Open About phone" onPress={s.openAboutPhone} />
        ) : null}
        {s.step === 'NEEDS_PAIRING' || s.step === 'NEEDS_CONNECTION' ? (
          <Action label="Open Settings" onPress={s.openSettings} />
        ) : null}
        {s.step === 'FINISHING' && !s.busy && s.message ? (
          <Action label="Try again" onPress={s.retryFinish} />
        ) : null}
        {ready && readiness && readiness.state !== 'ready' && readiness.state !== 'off' ? (
          <Action label="Start recorder" onPress={s.start} disabled={s.busy} />
        ) : null}
        {ready && readiness?.state === 'off' ? (
          <Action label="Switch recording on" onPress={() => s.setOn(true)} disabled={s.busy} />
        ) : null}
        {ready && readiness?.state === 'ready' ? (
          <Action
            label="Stop recording"
            onPress={() => s.setOn(false)}
            disabled={s.busy}
            secondary
          />
        ) : null}
        {ready ? (
          <Action label="Check again" onPress={s.refresh} disabled={s.busy} secondary />
        ) : null}
      </View>
    </View>
  );
}

function Action({
  label,
  onPress,
  disabled,
  secondary,
}: {
  label: string;
  onPress: () => unknown;
  disabled?: boolean;
  secondary?: boolean;
}) {
  return (
    <Pressable
      onPress={() => void onPress()}
      disabled={disabled}
      hitSlop={hitSlopFor(120, 36)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.button,
        secondary ? styles.buttonSecondary : styles.buttonPrimary,
        disabled && styles.disabled,
      ]}
    >
      <Text
        style={[
          styles.buttonText,
          secondary ? styles.buttonTextSecondary : styles.buttonTextPrimary,
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.slate100,
  },
  title: { flex: 1, color: palette.slate900, fontSize: 14, lineHeight: 20, fontWeight: '700' },
  body: { color: palette.slate700, fontSize: 13, lineHeight: 18 },
  error: { color: palette.red700, fontSize: 13, lineHeight: 18, fontWeight: '600' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  button: {
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPrimary: { backgroundColor: palette.slate900 },
  buttonSecondary: { backgroundColor: palette.slate100 },
  disabled: { opacity: 0.5 },
  buttonText: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  buttonTextPrimary: { color: '#ffffff' },
  buttonTextSecondary: { color: palette.slate900 },
});
