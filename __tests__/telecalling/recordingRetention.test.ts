import type { RecordingItem } from '@/features/telecalling/recording';
import { refreshRetention } from '@/features/telecalling/recording/retention';
import { collectAndUpload, uploadPending } from '@/features/telecalling/recording/upload';

import { createFakeRecorder } from '../helpers/fakeRecorder';

jest.mock('@/api/telecalling', () => ({
  uploadRecording: jest.fn(),
  fetchRecordingPolicy: jest.fn(),
}));

const CUT = Date.parse('2026-09-02T06:52:34.552Z');
const policy = async () => ({ retentionMonths: 3, deleteBeforeMs: CUT });
const item = (n: number): RecordingItem => ({
  name: `dsa_rec_${1796184907599 + n}_out_Llead-${n}_N41.ogg`,
  startedAtMs: 1796184907599 + n,
  incoming: false,
  joined: false,
  leadId: `lead-${n}`,
  leadName: `Lead ${n}`,
  sizeBytes: 100,
  durationSec: 10,
  uri: `file:///r/${n}.ogg`,
  uploaded: false,
});
const httpError = (status: number) => Object.assign(new Error('x'), { status });

describe('keeping recordings to the server retention period (MOD-REC)', () => {
  it("hands the server's own cutoff to the phone, with no month arithmetic of its own", async () => {
    const fake = createFakeRecorder();
    fake.mocks.applyRetention.mockReturnValue(2);
    expect(await refreshRetention(fake.recorder, policy)).toBe(2);
    expect(fake.mocks.applyRetention).toHaveBeenCalledWith(CUT);
  });

  it('uses the remembered cutoff (null) when the server cannot be reached, and never throws', async () => {
    const fake = createFakeRecorder();
    const down = async () => {
      throw new Error('network');
    };
    await expect(refreshRetention(fake.recorder, down)).resolves.toBe(0);
    expect(fake.mocks.applyRetention).toHaveBeenCalledWith(null);
    fake.mocks.applyRetention.mockImplementation(() => {
      throw new Error('boom');
    });
    await expect(refreshRetention(fake.recorder, policy)).resolves.toBe(0);
  });

  it('reads the policy before collecting and again after the upload run', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    const order: string[] = [];
    fake.mocks.applyRetention.mockImplementation(() => {
      order.push('retention');
      return 0;
    });
    fake.mocks.collectRecordings.mockImplementation(async () => {
      order.push('collect');
      return { saved: 0, kept: 0, failed: 0, discarded: 0 };
    });
    await collectAndUpload(
      fake.recorder,
      async () => {
        order.push('upload');
      },
      policy,
    );
    expect(order).toEqual(['retention', 'collect', 'upload', 'retention']);
  });

  it('deletes a recording the server refuses as too old (410) and does not try it again', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1), item(2)]);
    const upload = jest.fn().mockRejectedValueOnce(httpError(410)).mockResolvedValue(undefined);
    expect(await uploadPending(fake.recorder, upload)).toBe(1);
    expect(fake.mocks.discardExpiredRecording).toHaveBeenCalledWith(item(1).name);
    expect(fake.mocks.markRecordingUploaded).toHaveBeenCalledWith(item(2).name);
    expect(fake.mocks.discardExpiredRecording).toHaveBeenCalledTimes(1);
  });

  it('keeps a recording that failed for another reason', async () => {
    const fake = createFakeRecorder();
    fake.mocks.listRecordings.mockResolvedValue([item(1)]);
    await uploadPending(fake.recorder, jest.fn().mockRejectedValue(httpError(404)));
    expect(fake.mocks.discardExpiredRecording).not.toHaveBeenCalled();
  });
});
