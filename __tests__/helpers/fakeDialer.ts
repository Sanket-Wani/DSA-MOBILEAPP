import type { Dialer, DialerCallEvent, DialerMode, DialerSim } from '@/features/telecalling/dialer';

/** A controllable Dialer for tests: every method is a jest mock and events can be emitted. */
export function createFakeDialer(
  overrides: Partial<Dialer> & { mode?: DialerMode; sims?: DialerSim[] } = {},
) {
  const listeners = new Set<(event: DialerCallEvent) => void>();
  const { sims = [{ id: 'sim-a', label: 'Airtel', slot: 1 }], ...rest } = overrides;
  const dialer = {
    mode: 'native' as DialerMode,
    isDefaultDialer: jest.fn(async () => true),
    requestDefaultDialer: jest.fn(async () => true),
    openDefaultAppSettings: jest.fn(async () => undefined),
    ensurePermissions: jest.fn(async () => true),
    listSims: jest.fn(async () => sims),
    placeCall: jest.fn(async (_number: string, _simId?: string) => undefined),
    hangUp: jest.fn(),
    subscribe: jest.fn((listener: (event: DialerCallEvent) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }),
    ...rest,
  } satisfies Dialer;
  const emit = (event: Partial<DialerCallEvent> & Pick<DialerCallEvent, 'state'>) =>
    listeners.forEach((l) => l({ connectedAtMs: 0, outgoing: true, ...event }));
  return { dialer: dialer as Dialer, mocks: dialer as unknown as jest.Mocked<Dialer>, emit };
}
