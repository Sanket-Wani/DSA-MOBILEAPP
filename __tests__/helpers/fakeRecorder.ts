import type {
  RecordingItem,
  Recorder,
  RecorderMode,
  RecorderStatus,
  SetupStep,
} from '@/features/telecalling/recording';

const STATUS_DOWN: RecorderStatus = {
  running: false,
  on: false,
  watching: false,
  looperOk: false,
  mode: -1,
  inCall: false,
};

/** A controllable Recorder for tests: every method is a jest mock and the step and status can be set. */
export function createFakeRecorder(
  overrides: Omit<Partial<Recorder>, 'status'> & {
    step?: SetupStep;
    status?: Partial<RecorderStatus>;
    mode?: RecorderMode;
  } = {},
) {
  const { step = 'READY', status = {}, ...rest } = overrides;
  const state = { step, status: { ...STATUS_DOWN, ...status } as RecorderStatus };
  const recorder = {
    mode: 'native' as RecorderMode,
    reason: null,
    setupStep: jest.fn(async () => state.step),
    ensurePermissions: jest.fn(async () => true),
    acknowledgeDebugging: jest.fn(),
    chooseKeepPaired: jest.fn(async (_keep: boolean) => 'DONE' as const),
    openAboutPhone: jest.fn(),
    openSettings: jest.fn(),
    finishSetup: jest.fn(async () => ({ ok: true, message: null })),
    startRecorder: jest.fn(async () => ({ ok: true, message: null })),
    setRecorderOn: jest.fn(async (on: boolean) => ({ on, sent: true })),
    status: jest.fn(async () => state.status),
    noteCall: jest.fn(),
    collectRecordings: jest.fn(async () => ({ saved: 0, kept: 0, failed: 0, discarded: 0 })),
    listRecordings: jest.fn(async () => [] as RecordingItem[]),
    openRecording: jest.fn((_name: string) => true),
    shareRecording: jest.fn((_name: string) => true),
    markRecordingUploaded: jest.fn((_name: string) => true),
    openDownloadedRecording: jest.fn((_fileName: string) => true),
    applyRetention: jest.fn((_cutoffMs: number | null) => 0),
    discardExpiredRecording: jest.fn((_name: string) => true),
    ...rest,
  } satisfies Recorder;
  return {
    recorder: recorder as Recorder,
    mocks: recorder as unknown as jest.Mocked<Recorder>,
    state,
  };
}
