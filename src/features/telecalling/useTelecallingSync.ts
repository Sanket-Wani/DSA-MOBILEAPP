import { useEffect, useRef, useState, type Dispatch } from 'react';

import {
  fetchTelecalling,
  fetchTelecallingChanges,
  pushTelecalling,
  type PushBatch,
  type TelecallingChanges,
} from '@/api/telecalling';

import type { TelecallingAction, TelecallingState } from './callState';
import {
  diffForPush,
  emptyKnown,
  leadFromWire,
  leadKey,
  logFromWire,
  markPushed,
  type Known,
} from './sync';
import type { CallLog } from './types';

/** What the sync needs from the network; a test passes a fake. */
export interface TelecallingSyncApi {
  snapshot(): Promise<TelecallingChanges>;
  /** Long poll: resolves when something changed after `since`, or after the server's wait. */
  changes(since: number, signal: AbortSignal): Promise<TelecallingChanges>;
  push(batch: PushBatch): Promise<number>;
}

export const httpSyncApi: TelecallingSyncApi = {
  snapshot: () => fetchTelecalling(),
  changes: (since, signal) => fetchTelecallingChanges(since, signal),
  push: (batch) => pushTelecalling(batch),
};

/** Under Jest there is no server, so the screen runs without syncing unless a test gives one. */
export const defaultSyncApi: TelecallingSyncApi | null =
  process.env.NODE_ENV === 'test' ? null : httpSyncApi;

/** off: not syncing. connecting: loading. live: in step. offline: cannot reach the server. */
export type SyncStatus = 'off' | 'connecting' | 'live' | 'offline';

const PUSH_DELAY_MS = 400;
const RETRY_MS = 5_000;
const BACKOFF_MS = [2_000, 4_000, 8_000, 15_000];

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      clearTimeout(timer);
      resolve();
    });
  });

/**
 * Keeps the lead queue and every call log in step with the server, both ways, as they happen:
 *
 * - **Down:** loads the server's queue first (or, on a server that has none yet, sends this
 *   phone's), then holds a long poll that returns the moment another device changes something.
 * - **Up:** a moment after any change (a new lead, a call logged, a status updated, a reset), sends
 *   only what the server does not already have. If the server cannot be reached it tries again.
 */
export function useTelecallingSync(
  api: TelecallingSyncApi | null,
  state: TelecallingState,
  dispatch: Dispatch<TelecallingAction>,
): SyncStatus {
  const [status, setStatus] = useState<SyncStatus>(api ? 'connecting' : 'off');
  const [ready, setReady] = useState(false);
  const [retryTick, setRetryTick] = useState(0);

  const known = useRef<Known>(emptyKnown());
  const rev = useRef(0);
  const pushing = useRef(false);
  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
  });

  // ---- down: first load, then the long poll ----
  useEffect(() => {
    if (!api) return;
    const abort = new AbortController();
    const { signal } = abort;
    let step = 0;
    const backoff = async () => {
      setStatus('offline');
      await sleep(BACKOFF_MS[Math.min(step, BACKOFF_MS.length - 1)]!, signal);
      step += 1;
    };

    const apply = (changes: TelecallingChanges) => {
      const k = known.current;
      const leads = [];
      const removedLeadIds: string[] = [];
      for (const w of changes.leads) {
        if (w.deleted) {
          if (k.leads.delete(w.id)) removedLeadIds.push(w.id);
          continue;
        }
        const key = leadKey(w);
        if (k.leads.get(w.id) === key) continue; // already as it is here (our own change coming back)
        k.leads.set(w.id, key);
        leads.push(leadFromWire(w));
      }
      const logs: { leadId: string; log: CallLog }[] = [];
      const removedLogIds: string[] = [];
      for (const w of changes.logs) {
        if (w.deleted) {
          k.recordings.delete(w.id);
          if (k.logs.delete(w.id)) removedLogIds.push(w.id);
          continue;
        }
        // Already as it is here, unless the server has since tied a recording to it (that is a change).
        if (k.logs.has(w.id) && (k.recordings.get(w.id) ?? null) === (w.recording?.id ?? null))
          continue;
        k.logs.add(w.id);
        if (w.recording) k.recordings.set(w.id, w.recording.id);
        logs.push({ leadId: w.lead_id, log: logFromWire(w) });
      }
      if (leads.length || logs.length || removedLeadIds.length || removedLogIds.length) {
        dispatch({ type: 'syncMerge', leads, logs, removedLeadIds, removedLogIds });
      }
      rev.current = changes.rev;
    };

    const run = async () => {
      // First load. A server with nothing yet takes this phone's queue; otherwise the server wins.
      while (!signal.aborted) {
        try {
          const snap = await api.snapshot();
          if (signal.aborted) return;
          const k = (known.current = emptyKnown());
          // (Nothing at all on the server, whatever its rev: leads that were all deleted count too.)
          if (snap.leads.length === 0 && snap.logs.length === 0) {
            const batch = diffForPush(latest.current.contacts, latest.current.callLogs, k);
            rev.current = batch ? await api.push(batch) : snap.rev;
            if (batch) markPushed(k, batch);
          } else {
            const callLogs: Record<string, CallLog[]> = {};
            for (const w of snap.logs) {
              k.logs.add(w.id);
              if (w.recording) k.recordings.set(w.id, w.recording.id);
              (callLogs[w.lead_id] ??= []).push(logFromWire(w));
            }
            for (const w of snap.leads) k.leads.set(w.id, leadKey(w));
            dispatch({ type: 'syncReplace', contacts: snap.leads.map(leadFromWire), callLogs });
            rev.current = snap.rev;
          }
          setReady(true);
          setStatus('live');
          step = 0;
          break;
        } catch {
          await backoff();
        }
      }

      // Then follow the server: each request returns as soon as something changes.
      while (!signal.aborted) {
        try {
          const changes = await api.changes(rev.current, signal);
          if (signal.aborted) return;
          apply(changes);
          setStatus('live');
          step = 0;
        } catch {
          if (signal.aborted) return;
          await backoff();
        }
      }
    };
    void run();
    return () => {
      abort.abort();
    };
  }, [api, dispatch]);

  // ---- up: send what the server lacks ----
  useEffect(() => {
    if (!api || !ready) return;
    const timer = setTimeout(async () => {
      if (pushing.current) {
        setRetryTick((n) => n + 1);
        return;
      }
      const batch = diffForPush(latest.current.contacts, latest.current.callLogs, known.current);
      if (!batch) return;
      pushing.current = true;
      try {
        await api.push(batch);
        markPushed(known.current, batch);
        setStatus('live');
      } catch {
        setStatus('offline');
        setTimeout(() => setRetryTick((n) => n + 1), RETRY_MS);
      } finally {
        pushing.current = false;
      }
    }, PUSH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [api, ready, state.contacts, state.callLogs, retryTick]);

  return api ? status : 'off';
}
