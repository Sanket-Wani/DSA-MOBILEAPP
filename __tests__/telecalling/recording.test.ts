import { PermissionsAndroid, Platform } from 'react-native';

import {
  createAndroidRecorder,
  parseStep,
  type DsaRecorderNative,
} from '@/features/telecalling/recording/android';
import { judgeReadiness } from '@/features/telecalling/recording/readiness';
import { createUnavailableRecorder } from '@/features/telecalling/recording/unavailable';
import type { RecorderStatus } from '@/features/telecalling/recording';

const up: RecorderStatus = {
  running: true,
  on: true,
  watching: true,
  looperOk: true,
  mode: 1,
  inCall: false,
};

describe('judgeReadiness', () => {
  it('says it could not ask when there is no answer', () => {
    expect(judgeReadiness(null).state).toBe('unknown');
  });

  it('a recorder that is not running is not ready, whatever else is set', () => {
    expect(judgeReadiness({ ...up, running: false }).state).toBe('not-running');
  });

  it('a running recorder that does not hear calls is not ready', () => {
    expect(judgeReadiness({ ...up, watching: false }).state).toBe('not-hearing');
    expect(judgeReadiness({ ...up, looperOk: false }).state).toBe('not-hearing');
  });

  it('a recorder that hears calls but is switched off is off, in the app or in the recorder', () => {
    expect(judgeReadiness({ ...up, on: false }).state).toBe('off');
    expect(judgeReadiness({ ...up, mode: 0 }).state).toBe('off');
    expect(judgeReadiness({ ...up, mode: -1 }).state).toBe('off');
  });

  it('is ready only when it runs, hears calls and records every call', () => {
    expect(judgeReadiness(up).state).toBe('ready');
  });

  it('never claims both sides are captured (only a real call shows that)', () => {
    expect(judgeReadiness(up).text).not.toMatch(/both sides/i);
  });
});

describe('parseStep', () => {
  it('passes the known steps through', () => {
    expect(parseStep('NEEDS_PAIRING')).toBe('NEEDS_PAIRING');
    expect(parseStep('READY')).toBe('READY');
  });

  it('turns a step this build does not know into CHECKING, not a crash', () => {
    expect(parseStep('NEEDS_BACKGROUND_CHOICE')).toBe('CHECKING');
    expect(parseStep('')).toBe('CHECKING');
  });
});

describe('createAndroidRecorder', () => {
  const native = (): jest.Mocked<DsaRecorderNative> => ({
    support: jest.fn(() => 'supported'),
    setupStep: jest.fn(async () => 'NEEDS_PAIRING'),
    acknowledgeDebugging: jest.fn(),
    chooseKeepPaired: jest.fn(async (_keep: boolean) => 'DONE'),
    openAboutPhone: jest.fn(),
    openSettings: jest.fn(),
    finishSetup: jest.fn(async () => ({ ok: true, message: null })),
    startRecorder: jest.fn(async () => ({ ok: true, message: null })),
    setRecorderOn: jest.fn(async (on: boolean) => ({ on, sent: true })),
    recorderStatus: jest.fn(async () => up),
    noteCall: jest.fn(),
    collectRecordings: jest.fn(async () => ({ saved: 1, kept: 0, failed: 0, discarded: 0 })),
    listRecordings: jest.fn(async () => []),
    openRecording: jest.fn((_name: string) => true),
    shareRecording: jest.fn((_name: string) => true),
    markRecordingUploaded: jest.fn((_name: string) => true),
    openDownloadedRecording: jest.fn((_fileName: string) => true),
    applyRetention: jest.fn((_cutoffMs: number | null) => 0),
    discardExpiredRecording: jest.fn((_name: string) => true),
  });

  afterEach(() => jest.restoreAllMocks());

  it('is native and maps the setup step', async () => {
    const n = native();
    const r = createAndroidRecorder(n);
    expect(r.mode).toBe('native');
    expect(await r.setupStep()).toBe('NEEDS_PAIRING');
  });

  it('reads an unknown keep-paired outcome as waiting', async () => {
    const n = native();
    n.chooseKeepPaired.mockResolvedValue('SOMETHING_NEW');
    expect(await createAndroidRecorder(n).chooseKeepPaired(true)).toBe('WAITING');
    expect(n.chooseKeepPaired).toHaveBeenCalledWith(true);
  });

  it('forwards the switch and the status', async () => {
    const n = native();
    const r = createAndroidRecorder(n);
    expect(await r.setRecorderOn(false)).toEqual({ on: false, sent: true });
    expect(await r.status()).toEqual(up);
  });

  it('forwards the lead note and the collection, counts only', async () => {
    const n = native();
    const r = createAndroidRecorder(n);
    r.noteCall('lead-1', 'Pavan Shimpi');
    expect(n.noteCall).toHaveBeenCalledWith('lead-1', 'Pavan Shimpi');
    expect(await r.collectRecordings()).toEqual({ saved: 1, kept: 0, failed: 0, discarded: 0 });
  });

  it('asks for notifications only from Android 13', async () => {
    const request = jest
      .spyOn(PermissionsAndroid, 'request')
      .mockResolvedValue(PermissionsAndroid.RESULTS.GRANTED);
    const original = Platform.Version;
    Object.defineProperty(Platform, 'Version', { value: 32, configurable: true });
    expect(await createAndroidRecorder(native()).ensurePermissions()).toBe(true);
    expect(request).not.toHaveBeenCalled();
    Object.defineProperty(Platform, 'Version', { value: 34, configurable: true });
    expect(await createAndroidRecorder(native()).ensurePermissions()).toBe(true);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockResolvedValue(PermissionsAndroid.RESULTS.DENIED);
    expect(await createAndroidRecorder(native()).ensurePermissions()).toBe(false);
    Object.defineProperty(Platform, 'Version', { value: original, configurable: true });
  });
});

describe('createUnavailableRecorder', () => {
  it('is unavailable, says why, and refuses honestly', async () => {
    const r = createUnavailableRecorder('no-native-module');
    expect(r.mode).toBe('unavailable');
    expect(r.reason).toBe('no-native-module');
    expect((await r.startRecorder()).ok).toBe(false);
    expect((await r.finishSetup()).message).toMatch(/not available/i);
    expect(await r.ensurePermissions()).toBe(false);
    expect(judgeReadiness(await r.status()).state).toBe('not-running');
  });
});
