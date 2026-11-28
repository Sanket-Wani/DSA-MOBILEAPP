import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Text as RNText } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Button, Sheet, ToastProvider, useToast } from '@/design/components';

const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function ToastTrigger() {
  const toast = useToast();
  return <Button title="Show" onPress={() => toast.show('Saved', 'success')} />;
}

describe('Toast', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows a message and dismisses it automatically', async () => {
    await render(
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>
          <ToastTrigger />
        </ToastProvider>
      </SafeAreaProvider>,
    );
    expect(screen.queryByText('Saved')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Show' }));
    expect(screen.getByText('Saved')).toBeOnTheScreen();
    await act(async () => {
      jest.advanceTimersByTime(4_500);
    });
    expect(screen.queryByText('Saved')).toBeNull();
  });

  it('requires a provider', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    await expect(render(<ToastTrigger />)).rejects.toThrow('useToast must be used inside');
    spy.mockRestore();
  });
});

describe('Sheet', () => {
  it('renders its content when visible and closes via the Close button', async () => {
    const onClose = jest.fn();
    await render(
      <Sheet visible title="Filters" onClose={onClose}>
        <RNText>Sheet body</RNText>
      </Sheet>,
    );
    expect(screen.getByText('Filters')).toBeOnTheScreen();
    expect(screen.getByText('Sheet body')).toBeOnTheScreen();
    await fireEvent.press(screen.getAllByRole('button', { name: 'Close' })[0]!);
    expect(onClose).toHaveBeenCalled();
  });

  it('renders nothing when hidden', async () => {
    await render(
      <Sheet visible={false} title="Filters" onClose={() => {}}>
        <RNText>Sheet body</RNText>
      </Sheet>,
    );
    expect(screen.queryByText('Sheet body')).toBeNull();
  });
});
