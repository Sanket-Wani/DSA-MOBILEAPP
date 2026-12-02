import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { RecorderSetupCard } from '@/features/telecalling/components/RecorderSetupCard';
import type { SetupStep } from '@/features/telecalling/recording';
import { createUnavailableRecorder } from '@/features/telecalling/recording/unavailable';

import { createFakeRecorder } from '../helpers/fakeRecorder';

type Fake = ReturnType<typeof createFakeRecorder>;

const flush = () => act(async () => {});

async function show(fake: Fake) {
  await render(<RecorderSetupCard recorder={fake.recorder} />);
  await flush();
}

const press = async (name: string) => {
  await fireEvent.press(screen.getByRole('button', { name }));
  await flush();
};

describe('RecorderSetupCard', () => {
  it('draws nothing where the recorder cannot exist, and never asks it', async () => {
    const r = createUnavailableRecorder('not-android');
    const spy = jest.spyOn(r, 'setupStep');
    await render(<RecorderSetupCard recorder={r} />);
    await flush();
    expect(screen.toJSON()).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it('asks for notifications first, then reads the state again', async () => {
    const fake = createFakeRecorder({ step: 'NEEDS_PERMISSIONS' });
    await show(fake);
    expect(screen.getByRole('button', { name: 'Allow notifications' })).toBeTruthy();
    const before = fake.mocks.setupStep.mock.calls.length;
    await press('Allow notifications');
    expect(fake.mocks.ensurePermissions).toHaveBeenCalledTimes(1);
    expect(fake.mocks.setupStep.mock.calls.length).toBeGreaterThan(before);
  });

  it('says what setup leaves on before anything is switched on, and records the yes', async () => {
    const fake = createFakeRecorder({ step: 'NEEDS_DEBUGGING_CHOICE' });
    await show(fake);
    expect(screen.getByText(/USB debugging/)).toBeTruthy();
    expect(screen.getByText(/banking apps/i)).toBeTruthy();
    await press('I understand, continue');
    expect(fake.mocks.acknowledgeDebugging).toHaveBeenCalledTimes(1);
  });

  it('offers both answers to keep-paired and sends the one chosen', async () => {
    const fake = createFakeRecorder({ step: 'NEEDS_KEEP_PAIRED_CHOICE' });
    await show(fake);
    await press('Keep it paired');
    expect(fake.mocks.chooseKeepPaired).toHaveBeenLastCalledWith(true);
    await press('No, pair again later');
    expect(fake.mocks.chooseKeepPaired).toHaveBeenLastCalledWith(false);
  });

  it('sends the person to About phone for Developer options', async () => {
    const fake = createFakeRecorder({ step: 'NEEDS_DEVELOPER_OPTIONS' });
    await show(fake);
    await press('Open About phone');
    expect(fake.mocks.openAboutPhone).toHaveBeenCalledTimes(1);
  });

  it.each<SetupStep>(['NEEDS_PAIRING', 'NEEDS_CONNECTION'])(
    'opens Settings at %s',
    async (step) => {
      const fake = createFakeRecorder({ step });
      await show(fake);
      await press('Open Settings');
      expect(fake.mocks.openSettings).toHaveBeenCalledTimes(1);
    },
  );

  it('runs setup’s automatic half once when pairing is done, and moves on when it works', async () => {
    const fake = createFakeRecorder({ step: 'FINISHING' });
    fake.mocks.finishSetup.mockImplementation(async () => {
      fake.state.step = 'READY';
      fake.state.status = {
        running: true,
        on: true,
        watching: true,
        looperOk: true,
        mode: 1,
        inCall: false,
      };
      return { ok: true, message: null };
    });
    await show(fake);
    expect(fake.mocks.finishSetup).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ready: calls will be recorded.')).toBeTruthy();
  });

  it('shows why a finish failed and retries only when asked, never in a loop', async () => {
    const fake = createFakeRecorder({ step: 'FINISHING' });
    fake.mocks.finishSetup.mockResolvedValue({
      ok: false,
      message: 'This phone refused the grant.',
    });
    await show(fake);
    expect(screen.getByText('This phone refused the grant.')).toBeTruthy();
    expect(fake.mocks.finishSetup).toHaveBeenCalledTimes(1);
    await flush();
    expect(fake.mocks.finishSetup).toHaveBeenCalledTimes(1);
    await press('Try again');
    expect(fake.mocks.finishSetup).toHaveBeenCalledTimes(2);
  });

  describe('when set up', () => {
    const up = { running: true, on: true, watching: true, looperOk: true, mode: 1 };

    it('says ready and offers to stop', async () => {
      const fake = createFakeRecorder({ step: 'READY', status: up });
      await show(fake);
      expect(screen.getByText('Ready: calls will be recorded.')).toBeTruthy();
      await press('Stop recording');
      expect(fake.mocks.setRecorderOn).toHaveBeenCalledWith(false);
    });

    it('says so, and offers to start, when the recorder is down', async () => {
      const fake = createFakeRecorder({ step: 'READY', status: { running: false } });
      await show(fake);
      expect(screen.getByText(/not running/i)).toBeTruthy();
      await press('Start recorder');
      expect(fake.mocks.startRecorder).toHaveBeenCalledTimes(1);
    });

    it('shows a failed start with its reason', async () => {
      const fake = createFakeRecorder({ step: 'READY', status: { running: false } });
      fake.mocks.startRecorder.mockResolvedValue({ ok: false, message: 'No Wi-Fi.' });
      await show(fake);
      await press('Start recorder');
      expect(screen.getByText('No Wi-Fi.')).toBeTruthy();
    });

    it('offers to switch recording on when it hears calls but is off', async () => {
      const fake = createFakeRecorder({ step: 'READY', status: { ...up, on: false, mode: 0 } });
      await show(fake);
      expect(screen.getByText(/switched off/i)).toBeTruthy();
      await press('Switch recording on');
      expect(fake.mocks.setRecorderOn).toHaveBeenCalledWith(true);
    });

    it('says the setting is saved when no running recorder heard it', async () => {
      const fake = createFakeRecorder({ step: 'READY', status: up });
      fake.mocks.setRecorderOn.mockResolvedValue({ on: false, sent: false });
      await show(fake);
      await press('Stop recording');
      expect(screen.getByText(/Saved\./)).toBeTruthy();
    });
  });

  it('survives the recorder failing to answer', async () => {
    const fake = createFakeRecorder({ step: 'READY' });
    fake.mocks.setupStep.mockRejectedValue(new Error('boom'));
    await show(fake);
    expect(screen.getByText('Something went wrong. Try again.')).toBeTruthy();
  });
});
