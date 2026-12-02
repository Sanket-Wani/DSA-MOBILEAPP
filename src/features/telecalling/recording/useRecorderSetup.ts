import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import type { Recorder, RecorderStatus, SetupStep } from './types';

/**
 * Where recorder setup stands and what the person can do about it (MOD-REC M1). It asks the recorder
 * when the screen opens and whenever the app returns to the foreground - the person leaves for
 * Android's Settings and comes back - and runs setup's automatic half (`finishSetup`) once as soon as
 * pairing has been done. A failed finish is shown and retried only when the person asks, never in a loop.
 */
export function useRecorderSetup(recorder: Recorder) {
  const native = recorder.mode === 'native';
  const [step, setStep] = useState<SetupStep>('CHECKING');
  const [status, setStatus] = useState<RecorderStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // A finish is begun once per arrival at FINISHING; the person's "Try again" begins another.
  const finishTried = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const guard = useCallback(
    <T>(work: () => Promise<T>): Promise<T | undefined> =>
      work().catch(() => {
        if (alive.current) setMessage('Something went wrong. Try again.');
        return undefined;
      }),
    [],
  );

  const refresh = useCallback(
    () =>
      guard(async () => {
        const next = await recorder.setupStep();
        if (!alive.current) return;
        setStep(next);
        if (next !== 'FINISHING') finishTried.current = false;
        if (next === 'READY') {
          const current = await recorder.status();
          if (alive.current) setStatus(current);
        }
        if (next === 'FINISHING' && !finishTried.current) {
          finishTried.current = true;
          if (alive.current) setBusy(true);
          const result = await recorder.finishSetup();
          if (!alive.current) return;
          setBusy(false);
          setMessage(result.ok ? null : result.message);
          if (result.ok) {
            const after = await recorder.setupStep();
            if (alive.current) setStep(after);
            if (after === 'READY') {
              const current = await recorder.status();
              if (alive.current) setStatus(current);
            }
          }
        }
      }),
    [recorder, guard],
  );

  useEffect(() => {
    if (!native) return;
    void refresh();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && void refresh());
    return () => sub.remove();
  }, [native, refresh]);

  /** Runs [work] as the person's action: busy while it runs, then the state is read again. */
  const act = useCallback(
    (work: () => Promise<string | null | void>) =>
      guard(async () => {
        setBusy(true);
        setMessage(null);
        try {
          const said = await work();
          if (alive.current && typeof said === 'string') setMessage(said);
        } finally {
          if (alive.current) setBusy(false);
        }
        await refresh();
      }),
    [guard, refresh],
  );

  return {
    native,
    step,
    status,
    busy,
    message,
    refresh,
    allowNotifications: () =>
      act(async () =>
        (await recorder.ensurePermissions())
          ? null
          : 'Notifications are needed to type the pairing code.',
      ),
    acknowledgeDebugging: () => act(async () => recorder.acknowledgeDebugging()),
    keepPaired: (keep: boolean) => act(async () => void (await recorder.chooseKeepPaired(keep))),
    openAboutPhone: () => recorder.openAboutPhone(),
    openSettings: () => recorder.openSettings(),
    retryFinish: () => {
      finishTried.current = false;
      return refresh();
    },
    start: () =>
      act(async () => {
        const result = await recorder.startRecorder();
        return result.ok ? null : result.message;
      }),
    setOn: (on: boolean) =>
      act(async () => {
        const result = await recorder.setRecorderOn(on);
        return result.sent
          ? null
          : 'Saved. The recorder is not running, so it will use this when started.';
      }),
  };
}
