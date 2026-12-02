import { act, render, screen } from '@testing-library/react-native';

import { RecorderSetupScreen } from '@/features/telecalling/components/RecorderSetupScreen';
import { createUnavailableRecorder } from '@/features/telecalling/recording/unavailable';

import { createFakeRecorder } from '../helpers/fakeRecorder';

describe('RecorderSetupScreen (hidden route dsa://recorder-setup)', () => {
  it('shows the setup card for a native recorder', async () => {
    const fake = createFakeRecorder({ step: 'NEEDS_PERMISSIONS' });
    await render(<RecorderSetupScreen recorder={fake.recorder} />);
    await act(async () => {});
    expect(screen.getByRole('button', { name: 'Allow notifications' })).toBeTruthy();
    expect(screen.queryByText('Call recording is not available on this device.')).toBeNull();
  });

  it('says plainly that recording is unavailable otherwise', async () => {
    await render(<RecorderSetupScreen recorder={createUnavailableRecorder('not-android')} />);
    expect(screen.getByText('Call recording is not available on this device.')).toBeTruthy();
  });
});
