import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text as RNText } from 'react-native';

import { AppError } from '@/api/errors';
import {
  Badge,
  Button,
  EmptyState,
  ErrorBoundary,
  ErrorState,
  ListItem,
  OfflineBanner,
  StateView,
  paymentStatusVariant,
} from '@/design/components';
import { touchTarget } from '@/design/theme';

describe('Button', () => {
  it('has button semantics, a target at least the platform minimum, and fires onPress', async () => {
    const onPress = jest.fn();
    await render(<Button title="Save" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Save' });
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(touchTarget).toBeGreaterThanOrEqual(44);
  });

  it('does not fire while loading or disabled and reports its state', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <Button title="Loading" loading onPress={onPress} />
        <Button title="Disabled" disabled onPress={onPress} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Loading' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Disabled' }));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Disabled' })).toBeDisabled();
  });
});

describe('Badge', () => {
  it('exposes its label and maps payment status to red/yellow/green', async () => {
    await render(<Badge label="Pending" variant={paymentStatusVariant.pending} />);
    expect(screen.getByLabelText('Pending')).toBeOnTheScreen();
    expect(paymentStatusVariant).toEqual({
      pending: 'danger',
      partial: 'warning',
      complete: 'success',
    });
  });
});

describe('ListItem', () => {
  it('is pressable with a combined accessible label', async () => {
    const onPress = jest.fn();
    await render(<ListItem title="File 1" subtitle="Acme" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'File 1, Acme' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('EmptyState', () => {
  it('shows title, message and an optional action', async () => {
    const onAction = jest.fn();
    await render(
      <EmptyState
        title="No files"
        message="Nothing matches."
        actionLabel="Reset"
        onAction={onAction}
      />,
    );
    expect(screen.getByText('No files')).toBeOnTheScreen();
    expect(screen.getByText('Nothing matches.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Reset' }));
    expect(onAction).toHaveBeenCalled();
  });
});

describe('ErrorState', () => {
  it('shows the AppError message, never raw server text, and offers retry', async () => {
    const onRetry = jest.fn();
    await render(
      <ErrorState
        error={new AppError({ kind: 'server', message: 'Generic server problem.' })}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('Generic server problem.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('does not leak the text of an unknown error', async () => {
    await render(<ErrorState error={new Error('SELECT * FROM secrets')} />);
    expect(screen.queryByText(/SELECT/)).toBeNull();
    expect(screen.getByText('Something went wrong.')).toBeOnTheScreen();
  });
});

describe('StateView', () => {
  it('renders error first, then loading, then empty, then children', async () => {
    const { rerender } = await render(
      <StateView error={new AppError({ kind: 'network', message: 'No connection.' })} isLoading>
        <RNText>content</RNText>
      </StateView>,
    );
    expect(screen.getByText('No connection.')).toBeOnTheScreen();

    await rerender(
      <StateView isLoading>
        <RNText>content</RNText>
      </StateView>,
    );
    expect(screen.getByLabelText('Loading')).toBeOnTheScreen();

    await rerender(
      <StateView isEmpty emptyTitle="No results">
        <RNText>content</RNText>
      </StateView>,
    );
    expect(screen.getByText('No results')).toBeOnTheScreen();

    await rerender(
      <StateView>
        <RNText>content</RNText>
      </StateView>,
    );
    expect(screen.getByText('content')).toBeOnTheScreen();
  });
});

describe('OfflineBanner', () => {
  it('renders only when offline', async () => {
    const { rerender } = await render(<OfflineBanner offline={false} />);
    expect(screen.queryByLabelText('You are offline')).toBeNull();
    await rerender(<OfflineBanner offline />);
    expect(screen.getByLabelText('You are offline')).toBeOnTheScreen();
  });
});

describe('ErrorBoundary', () => {
  it('shows a recoverable screen instead of crashing', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    let shouldThrow = true;
    const Bomb = () => {
      if (shouldThrow) throw new Error('render failure');
      return <RNText>recovered</RNText>;
    };
    await render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    );
    expect(screen.getByText('The app hit a problem')).toBeOnTheScreen();
    shouldThrow = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(screen.getByText('recovered')).toBeOnTheScreen();
    spy.mockRestore();
  });
});
