import type { RecordingItem } from '@/features/telecalling/recording';
import { collectAndUpload, uploadPending } from '@/features/telecalling/recording/upload';

import { createFakeRecorder } from '../helpers/fakeRecorder';

jest.mock('@/api/telecalling', () => ({ uploadRecording: jest.fn() }));

const item = (n: number, over: Partial<RecordingItem> = {}): RecordingItem => ({
  name: `dsa_rec_${1796184907599 + n}_out_Llead-${n}_N41.ogg`,
  startedAtMs: 1796184907599 + n,
  incoming: false,
  joined: false,
  leadId: `lead-${n}`,
  leadName: `Lead ${n}`,
  sizeBytes: 100,
  durationSec: 62.4,
  uri: `file:///recordings/${n}.ogg`,
  uploaded: false,
  ...over,
});

const httpError = (status?: number) => Object.assign(new Error('x'), { status });

describe('uploading recordings to the server (MOD-REC)', () => {
  it('sends each saved recording with its lead, key, start and whole-second length, then remembers it', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    const upload = jest.fn(async () => undefined);
    expect(await uploadPending(fake.recorder, upload)).toBe(1);
    expect(upload).toHaveBeenCalledWith(
      { uri: 'file:///recordings/1.ogg', name: item(1).name, type: 'audio/ogg' },
      { leadId: 'lead-1', clientKey: item(1).name, startedAtMs: 1796184907600, durationSec: 62 },
    );
    expect(fake.mocks.markRecordingUploaded).toHaveBeenCalledWith(item(1).name);
  });

  it('never sends a number: only the lead id, the file name, the start and the length', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    const upload = jest.fn(async () => undefined);
    await uploadPending(fake.recorder, upload);
    const info = upload.mock.calls[0] as unknown as [unknown, Record<string, unknown>];
    expect(Object.keys(info[1]).sort()).toEqual([
      'clientKey',
      'durationSec',
      'leadId',
      'startedAtMs',
    ]);
  });

  it('leaves the length out when it is not known, and skips what the server already has', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([
      item(1, { durationSec: null }),
      item(2, { uploaded: true }),
    ]);
    const upload = jest.fn(async () => undefined);
    await uploadPending(fake.recorder, upload);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(
      (upload.mock.calls[0] as unknown as [unknown, { durationSec: unknown }])[1].durationSec,
    ).toBeNull();
  });

  it('keeps a recording that failed for its own reason for next time and carries on with the others', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1), item(2)]);
    const upload = jest.fn().mockRejectedValueOnce(httpError(404)).mockResolvedValue(undefined);
    expect(await uploadPending(fake.recorder, upload)).toBe(1);
    expect(fake.mocks.markRecordingUploaded).toHaveBeenCalledTimes(1);
    expect(fake.mocks.markRecordingUploaded).toHaveBeenCalledWith(item(2).name);
  });

  it('stops when the server cannot be reached, and tries again next time', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1), item(2)]);
    const upload = jest.fn().mockRejectedValue(httpError(undefined));
    expect(await uploadPending(fake.recorder, upload)).toBe(0);
    expect(upload).toHaveBeenCalledTimes(1);
    expect(fake.mocks.markRecordingUploaded).not.toHaveBeenCalled();
  });

  it('runs one upload at a time', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    let release: () => void = () => undefined;
    const upload = jest.fn(() => new Promise<void>((r) => (release = r)));
    const first = uploadPending(fake.recorder, upload);
    const second = uploadPending(fake.recorder, upload);
    await new Promise((r) => setTimeout(r, 0));
    release();
    await Promise.all([first, second]);
    expect(upload).toHaveBeenCalledTimes(1);
  });

  it('does nothing while a call is running, because its recording is not finished', async () => {
    const fake = createFakeRecorder({ status: { inCall: true } });
    const upload = jest.fn(async () => undefined);
    await collectAndUpload(fake.recorder, upload);
    expect(fake.mocks.collectRecordings).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('collects, then uploads, and never throws', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    const upload = jest.fn(async () => undefined);
    await collectAndUpload(fake.recorder, upload);
    expect(fake.mocks.collectRecordings).toHaveBeenCalled();
    expect(upload).toHaveBeenCalledTimes(1);
    fake.mocks.collectRecordings.mockRejectedValue(new Error('boom'));
    fake.mocks.listRecordings.mockRejectedValue(new Error('boom'));
    await expect(collectAndUpload(fake.recorder, upload)).resolves.toBeUndefined();
  });
});
